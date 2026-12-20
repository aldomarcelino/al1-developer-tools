import type { CurrencyCode } from "../../../lib/format/currency.ts";
import type {
  ExchangeRatesConfig,
  JobOffer,
  OfferMetrics,
  PriorityCategory,
} from "./types.ts";

export interface CalculationOptions {
  comparisonCurrency: CurrencyCode;
  exchangeRates: ExchangeRatesConfig;
  includeCommuteInHourly: boolean;
}

export function resolveExchangeRate(
  offerCurrency: CurrencyCode,
  comparisonCurrency: CurrencyCode,
  rates: ExchangeRatesConfig
): number | null {
  if (offerCurrency === comparisonCurrency) return 1;
  const offerToBase =
    offerCurrency === rates.baseCurrency ? 1 : rates.ratesToBase[offerCurrency];
  const compToBase =
    comparisonCurrency === rates.baseCurrency ? 1 : rates.ratesToBase[comparisonCurrency];

  if (!offerToBase || !compToBase || offerToBase <= 0 || compToBase <= 0) {
    return null;
  }
  return offerToBase / compToBase;
}

export function computeAnnualWorkingDays(offer: JobOffer): {
  annualWorkingDays: number;
  annualOfficeDays: number;
} {
  const daysPerWeek = Math.max(0, Math.min(7, offer.workingDaysPerWeek));
  const computedWorkingDays = Math.max(
    0,
    daysPerWeek * 52 -
      Math.max(0, offer.annualPaidLeaveDays) -
      Math.max(0, offer.publicHolidaysPerYear)
  );
  const annualWorkingDays =
    offer.overrideAnnualWorkingDays && offer.overrideAnnualWorkingDays > 0
      ? offer.overrideAnnualWorkingDays
      : computedWorkingDays;

  let annualOfficeDays = 0;
  if (offer.workArrangement === "onsite") {
    annualOfficeDays = annualWorkingDays;
  } else if (offer.workArrangement === "hybrid" && daysPerWeek > 0) {
    const officeRatio = Math.max(0, Math.min(1, offer.officeDaysPerWeek / daysPerWeek));
    annualOfficeDays = Math.round(annualWorkingDays * officeRatio);
  }

  return { annualWorkingDays, annualOfficeDays };
}

export function normalizeBaseSalaryToAnnual(
  offer: JobOffer,
  annualWorkingDays: number
): number {
  const amount = Math.max(0, offer.baseSalary);
  switch (offer.salaryPeriod) {
    case "hourly":
      return amount * Math.max(0, offer.workingHoursPerWeek) * 52;
    case "daily":
      return amount * annualWorkingDays;
    case "weekly":
      return amount * 52;
    case "monthly":
      return amount * Math.max(1, offer.paymentsPerYear || 12);
    case "annual":
      return amount;
  }
}

export function calculateRawOfferMetrics(
  offer: JobOffer,
  options: CalculationOptions
): OfferMetrics {
  const rate =
    resolveExchangeRate(
      offer.currency,
      options.comparisonCurrency,
      options.exchangeRates
    ) ?? 1;
  const exchangeRateToComparison = resolveExchangeRate(
    offer.currency,
    options.comparisonCurrency,
    options.exchangeRates
  );

  const { annualWorkingDays, annualOfficeDays } = computeAnnualWorkingDays(offer);
  const annualBaseNative = normalizeBaseSalaryToAnnual(offer, annualWorkingDays);

  let annualGuaranteedAddNative = 0;
  let annualVariableExpectedNative = Math.max(0, offer.quickAnnualBonus);
  let annualVariableOptimisticNative = Math.max(0, offer.quickAnnualBonus);
  let netOneTimeCompNative = 0;

  for (const item of offer.additionalComp) {
    if (item.includedInBase) continue;
    const amt = Math.max(0, item.amount);
    if (item.frequency === "one-time") {
      const pct = item.guaranteed
        ? 100
        : Math.max(0, Math.min(100, item.expectedPayoutPct));
      netOneTimeCompNative += amt * (pct / 100);
      continue;
    }
    const annualized = item.frequency === "monthly" ? amt * 12 : amt;
    if (item.guaranteed) {
      annualGuaranteedAddNative += annualized;
    } else {
      const pct = Math.max(0, Math.min(100, item.expectedPayoutPct));
      annualVariableExpectedNative += annualized * (pct / 100);
      annualVariableOptimisticNative += annualized;
    }
  }

  const annualGuaranteedCashNative = annualBaseNative + annualGuaranteedAddNative;
  const annualExpectedCashNative =
    annualGuaranteedCashNative + annualVariableExpectedNative;
  const annualOptimisticCashNative =
    annualGuaranteedCashNative + annualVariableOptimisticNative;

  // Never subtract deductions twice from a salary already entered as net
  let annualTaxesAndDeductionsNative = 0;
  if (offer.salaryGrossNet === "gross" && offer.taxMethod !== "net-direct") {
    if (offer.taxMethod === "effective-percent") {
      const pct = Math.max(0, Math.min(99, offer.effectiveDeductionPct));
      annualTaxesAndDeductionsNative = annualExpectedCashNative * (pct / 100);
    } else {
      const d = offer.manualDeductions;
      annualTaxesAndDeductionsNative =
        (Math.max(0, d.pph21Monthly) +
          Math.max(0, d.bpjsKesehatanMonthly) +
          Math.max(0, d.bpjsKetenagakerjaanMonthly) +
          Math.max(0, d.otherDeductionsMonthly)) *
        12;
    }
  }

  const estimatedAnnualTakeHomeNative =
    annualExpectedCashNative - annualTaxesAndDeductionsNative;

  // Recurring work-related expenses
  let annualRecurringExpensesNative = 0;
  if (!offer.useDetailedExpenses) {
    annualRecurringExpensesNative = Math.max(0, offer.quickMonthlyExpenses) * 12;
  } else {
    for (const exp of offer.detailedExpenses) {
      const amt = Math.max(0, exp.amount);
      switch (exp.frequency) {
        case "per-office-day":
          annualRecurringExpensesNative += amt * annualOfficeDays;
          break;
        case "per-working-day":
          annualRecurringExpensesNative += amt * annualWorkingDays;
          break;
        case "weekly":
          annualRecurringExpensesNative += amt * 52;
          break;
        case "monthly":
          annualRecurringExpensesNative += amt * 12;
          break;
        case "annual":
          annualRecurringExpensesNative += amt;
          break;
      }
    }
  }

  const realAnnualIncomeNative =
    estimatedAnnualTakeHomeNative - annualRecurringExpensesNative;

  let netSwitchingCostsNative = 0;
  for (const cost of offer.oneTimeSwitchingCosts) {
    netSwitchingCostsNative += Math.max(0, cost.amount - cost.reimbursement);
  }

  const firstYearRealIncomeNative =
    realAnnualIncomeNative + netOneTimeCompNative - netSwitchingCostsNative;

  let employerBenefitsValueNative = 0;
  for (const entry of Object.values(offer.benefits)) {
    if (
      entry.status === "available" &&
      entry.estimatedAnnualValue &&
      entry.estimatedAnnualValue > 0
    ) {
      employerBenefitsValueNative += entry.estimatedAnnualValue;
    }
  }

  const annualVestedEquityNative = Math.max(0, offer.equity.annualVestedValue);
  const totalEstimatedCompensationNative =
    annualExpectedCashNative + employerBenefitsValueNative + annualVestedEquityNative;

  // Time cost calculations
  const daysPerWeek = Math.max(1, offer.workingDaysPerWeek);
  const effectiveWorkingWeeks = annualWorkingDays / daysPerWeek;
  const weeklyWorkHours =
    Math.max(0, offer.workingHoursPerWeek) +
    Math.max(0, offer.expectedUnpaidOvertimeWeekly) +
    Math.max(0, offer.otherUnpaidWorkHoursWeekly);
  const annualWorkingHours = weeklyWorkHours * effectiveWorkingWeeks;
  const annualCommutingHours =
    (Math.max(0, offer.commuteMinutesPerDay) / 60) * annualOfficeDays;
  const totalWorkRelatedHours = annualWorkingHours + annualCommutingHours;
  const equivalentCommuteDays = annualCommutingHours / 24;

  // Convert monetary outputs to comparison currency
  const annualBaseCash = annualBaseNative * rate;
  const annualGuaranteedAdditional = annualGuaranteedAddNative * rate;
  const annualVariableExpected = annualVariableExpectedNative * rate;
  const annualVariableOptimistic = annualVariableOptimisticNative * rate;
  const annualGuaranteedCash = annualGuaranteedCashNative * rate;
  const annualExpectedCash = annualExpectedCashNative * rate;
  const annualOptimisticCash = annualOptimisticCashNative * rate;
  const annualTaxesAndDeductions = annualTaxesAndDeductionsNative * rate;
  const estimatedAnnualTakeHome = estimatedAnnualTakeHomeNative * rate;
  const estimatedMonthlyTakeHome = estimatedAnnualTakeHome / 12;
  const annualRecurringExpenses = annualRecurringExpensesNative * rate;
  const monthlyRecurringExpenses = annualRecurringExpenses / 12;
  const realAnnualIncome = realAnnualIncomeNative * rate;
  const realMonthlyIncome = realAnnualIncome / 12;
  const netOneTimeComp = netOneTimeCompNative * rate;
  const netSwitchingCosts = netSwitchingCostsNative * rate;
  const firstYearRealIncome = firstYearRealIncomeNative * rate;
  const employerBenefitsValue = employerBenefitsValueNative * rate;
  const annualVestedEquity = annualVestedEquityNative * rate;
  const totalEstimatedCompensation = totalEstimatedCompensationNative * rate;

  const standardHourlyIncome =
    annualWorkingHours > 0 ? realAnnualIncome / annualWorkingHours : null;
  const hourlyDenominator = options.includeCommuteInHourly
    ? totalWorkRelatedHours
    : annualWorkingHours;
  const effectiveHourlyIncome =
    hourlyDenominator > 0 ? realAnnualIncome / hourlyDenominator : null;

  return {
    offerId: offer.id,
    currency: offer.currency,
    exchangeRateToComparison,
    annualBaseCash,
    annualGuaranteedAdditional,
    annualVariableExpected,
    annualVariableOptimistic,
    annualGuaranteedCash,
    annualExpectedCash,
    annualOptimisticCash,
    annualTaxesAndDeductions,
    estimatedAnnualTakeHome,
    estimatedMonthlyTakeHome,
    annualRecurringExpenses,
    monthlyRecurringExpenses,
    realAnnualIncome,
    realMonthlyIncome,
    netOneTimeComp,
    netSwitchingCosts,
    firstYearRealIncome,
    employerBenefitsValue,
    annualVestedEquity,
    totalEstimatedCompensation,
    annualWorkingDays,
    annualWorkingHours,
    annualCommutingHours,
    totalWorkRelatedHours,
    equivalentCommuteDays,
    standardHourlyIncome,
    effectiveHourlyIncome,
    weightedScore: null,
    scoreCompletenessPct: 0,
    categoryScores: {},
    diffMonthlyReal: 0,
    diffAnnualReal: 0,
    diffExpensesAnnual: 0,
    diffWorkingHoursAnnual: 0,
    diffCommuteHoursAnnual: 0,
  };
}

export function calculateAllOffers(
  offers: JobOffer[],
  priorities: PriorityCategory[],
  baselineOfferId: string,
  options: CalculationOptions
): OfferMetrics[] {
  const rawList = offers.map((offer) => calculateRawOfferMetrics(offer, options));
  const maxRealIncome = Math.max(
    1,
    ...rawList.map((m) => Math.max(0, m.realAnnualIncome))
  );
  const maxBenefitsCount = Math.max(
    1,
    ...offers.map(
      (o) => Object.values(o.benefits).filter((b) => b.status === "available").length
    )
  );

  // Compute auto-calculated & weighted scores
  const withScores = rawList.map((metrics, idx) => {
    const offer = offers[idx];
    const categoryScores: Record<string, number | null> = {};
    let totalEnabledWeight = 0;
    let applicableWeight = 0;
    let weightedSum = 0;

    for (const cat of priorities) {
      if (!cat.enabled || cat.weight <= 0) continue;
      totalEnabledWeight += cat.weight;

      let score: number | null = null;
      if (cat.autoCalculated === "compensation") {
        score =
          metrics.realAnnualIncome <= 0
            ? 1
            : Math.max(1, Math.min(10, (metrics.realAnnualIncome / maxRealIncome) * 10));
      } else if (cat.autoCalculated === "work-life") {
        // 40h/week ~ 8, 50h/week ~ 5, 35h/week ~ 9.5
        const weeklyTotal =
          offer.workingHoursPerWeek +
          offer.expectedUnpaidOvertimeWeekly +
          offer.otherUnpaidWorkHoursWeekly;
        score = Math.max(1, Math.min(10, 10 - Math.max(0, weeklyTotal - 32) * 0.25));
      } else if (cat.autoCalculated === "commute") {
        if (offer.workArrangement === "remote" || offer.commuteMinutesPerDay <= 0) {
          score = 10;
        } else {
          // 120 min/day onsite ~ 2, 30 min/day hybrid ~ 8
          const effectiveDaily =
            offer.workArrangement === "hybrid"
              ? offer.commuteMinutesPerDay *
                (offer.officeDaysPerWeek / Math.max(1, offer.workingDaysPerWeek))
              : offer.commuteMinutesPerDay;
          score = Math.max(1, Math.min(10, 10 - effectiveDaily / 15));
        }
      } else if (cat.autoCalculated === "benefits") {
        const availCount = Object.values(offer.benefits).filter(
          (b) => b.status === "available"
        ).length;
        const unknownCount = Object.values(offer.benefits).filter(
          (b) => b.status === "unknown"
        ).length;
        if (availCount === 0 && unknownCount === Object.keys(offer.benefits).length) {
          score = null;
        } else {
          score = Math.max(1, Math.min(10, (availCount / maxBenefitsCount) * 10));
        }
      } else {
        const userRating = offer.priorityRatings[cat.id];
        score =
          typeof userRating === "number" && Number.isFinite(userRating)
            ? Math.max(1, Math.min(10, userRating))
            : null;
      }

      categoryScores[cat.id] = score !== null ? Math.round(score * 10) / 10 : null;
      if (score !== null) {
        applicableWeight += cat.weight;
        weightedSum += score * cat.weight;
      }
    }

    const weightedScore =
      applicableWeight > 0
        ? Math.round((weightedSum / applicableWeight) * 10 * 10) / 10
        : null;
    const scoreCompletenessPct =
      totalEnabledWeight > 0
        ? Math.round((applicableWeight / totalEnabledWeight) * 100)
        : 0;

    return {
      ...metrics,
      categoryScores,
      weightedScore,
      scoreCompletenessPct,
    };
  });

  const baseline = withScores.find((m) => m.offerId === baselineOfferId) ?? withScores[0];
  if (!baseline) return withScores;

  return withScores.map((m) => ({
    ...m,
    diffMonthlyReal: m.realMonthlyIncome - baseline.realMonthlyIncome,
    diffAnnualReal: m.realAnnualIncome - baseline.realAnnualIncome,
    diffExpensesAnnual: m.annualRecurringExpenses - baseline.annualRecurringExpenses,
    diffWorkingHoursAnnual: m.annualWorkingHours - baseline.annualWorkingHours,
    diffCommuteHoursAnnual: m.annualCommutingHours - baseline.annualCommutingHours,
  }));
}

export interface NegotiationResult {
  targetMonthlyReal: number;
  requiredAnnualTakeHome: number;
  requiredGrossBaseSalary: number | null;
  requiredGrossMonthlySalary: number | null;
  grossIncreaseNeeded: number | null;
  breakEvenMonths: number | null;
  canRecoverSwitchingCosts: boolean;
}

/**
 * Numerical solver (bisection) for required gross base salary under any tax method.
 */
export function solveNegotiationTarget(
  targetOffer: JobOffer,
  targetMonthlyRealIncome: number,
  options: CalculationOptions
): NegotiationResult {
  const currentMetrics = calculateRawOfferMetrics(targetOffer, options);
  const targetAnnualReal = targetMonthlyRealIncome * 12;
  const requiredAnnualTakeHome =
    targetAnnualReal + currentMetrics.annualRecurringExpenses;

  let requiredGrossBaseSalary: number | null = null;
  let requiredGrossMonthlySalary: number | null = null;
  let grossIncreaseNeeded: number | null = null;

  if (targetOffer.salaryGrossNet === "net" || targetOffer.taxMethod === "net-direct") {
    // Under net-direct mode, gross is unknown unless deductions are modeled
    requiredGrossBaseSalary = null;
  } else {
    // Solve f(baseSalary) = realAnnualIncome(baseSalary) - targetAnnualReal = 0
    let low = 0;
    let high = Math.max(targetOffer.baseSalary * 4, targetAnnualReal * 3, 1_000_000_000);
    for (let i = 0; i < 56; i++) {
      const mid = (low + high) / 2;
      const probe = calculateRawOfferMetrics(
        { ...targetOffer, baseSalary: mid },
        options
      );
      if (probe.realAnnualIncome < targetAnnualReal) {
        low = mid;
      } else {
        high = mid;
      }
    }
    const solvedBase = (low + high) / 2;
    const { annualWorkingDays } = computeAnnualWorkingDays(targetOffer);
    const solvedAnnualBase = normalizeBaseSalaryToAnnual(
      { ...targetOffer, baseSalary: solvedBase },
      annualWorkingDays
    );
    requiredGrossBaseSalary = solvedBase;
    requiredGrossMonthlySalary = solvedAnnualBase / 12;
    grossIncreaseNeeded = solvedBase - targetOffer.baseSalary;
  }

  const monthlyGain = targetMonthlyRealIncome - currentMetrics.realMonthlyIncome;
  const canRecover = currentMetrics.netSwitchingCosts <= 0 || monthlyGain > 0;
  const breakEvenMonths =
    currentMetrics.netSwitchingCosts > 0 && monthlyGain > 0
      ? currentMetrics.netSwitchingCosts / monthlyGain
      : null;

  return {
    targetMonthlyReal: targetMonthlyRealIncome,
    requiredAnnualTakeHome,
    requiredGrossBaseSalary,
    requiredGrossMonthlySalary,
    grossIncreaseNeeded,
    breakEvenMonths,
    canRecoverSwitchingCosts: canRecover,
  };
}

export interface ScenarioProjection {
  years: 1 | 3 | 5;
  nominalCumulativeReal: number;
  inflationAdjustedCumulativeReal: number;
  simulatedMonthlyReal: number;
  simulatedEffectiveHourly: number | null;
  simulatedAnnualCommuteHours: number;
}

export function simulateOfferScenario(
  offer: JobOffer,
  overrides: {
    salaryRaisePct: number;
    bonusPayoutPct: number;
    officeDaysPerWeek: number;
    commuteMinutesPerDay: number;
    monthlyExpensesDelta: number;
    workingHoursPerWeek: number;
    annualGrowthPct: number;
    inflationPct: number;
    years: 1 | 3 | 5;
  },
  options: CalculationOptions
): ScenarioProjection {
  const modified: JobOffer = {
    ...offer,
    baseSalary: offer.baseSalary * (1 + overrides.salaryRaisePct / 100),
    quickAnnualBonus: offer.quickAnnualBonus * (overrides.bonusPayoutPct / 100),
    officeDaysPerWeek: overrides.officeDaysPerWeek,
    commuteMinutesPerDay: overrides.commuteMinutesPerDay,
    quickMonthlyExpenses: Math.max(
      0,
      offer.quickMonthlyExpenses + overrides.monthlyExpensesDelta
    ),
    workingHoursPerWeek: overrides.workingHoursPerWeek,
  };

  const baseMetrics = calculateRawOfferMetrics(modified, options);
  let nominalTotal = 0;
  let realTotal = 0;

  for (let y = 0; y < overrides.years; y++) {
    const growthFactor = Math.pow(1 + overrides.annualGrowthPct / 100, y);
    const inflationFactor = Math.pow(1 + overrides.inflationPct / 100, y);
    const yearIncome =
      (y === 0 ? baseMetrics.firstYearRealIncome : baseMetrics.realAnnualIncome) *
      growthFactor;
    nominalTotal += yearIncome;
    realTotal += yearIncome / inflationFactor;
  }

  return {
    years: overrides.years,
    nominalCumulativeReal: nominalTotal,
    inflationAdjustedCumulativeReal: realTotal,
    simulatedMonthlyReal: baseMetrics.realMonthlyIncome,
    simulatedEffectiveHourly: baseMetrics.effectiveHourlyIncome,
    simulatedAnnualCommuteHours: baseMetrics.annualCommutingHours,
  };
}

export interface RedFlagItem {
  id: string;
  labelKey: string;
}

export function evaluateOfferRedFlags(offer: JobOffer): RedFlagItem[] {
  const flags: RedFlagItem[] = [];
  if (offer.baseSalary <= 0)
    flags.push({ id: "missing-salary", labelKey: "flagMissingSalary" });
  if (offer.quickAnnualBonus > 0 || offer.additionalComp.some((c) => !c.guaranteed)) {
    flags.push({ id: "bonus-conditions", labelKey: "flagBonusConditions" });
  }
  if (offer.employmentType === "contract") {
    flags.push({ id: "contract-duration", labelKey: "flagContractDuration" });
  }
  if (offer.workingHoursPerWeek <= 0) {
    flags.push({ id: "working-hours", labelKey: "flagWorkingHours" });
  }
  if (offer.expectedUnpaidOvertimeWeekly === 0 && offer.employmentType === "permanent") {
    flags.push({ id: "overtime-policy", labelKey: "flagOvertimePolicy" });
  }
  if (offer.benefits.healthInsurance?.status === "unknown") {
    flags.push({ id: "health-insurance", labelKey: "flagHealthInsurance" });
  }
  if (offer.workArrangement === "hybrid" || offer.workArrangement === "remote") {
    flags.push({ id: "remote-policy", labelKey: "flagRemotePolicy" });
  }
  if (offer.equity.annualVestedValue > 0 && offer.equity.liquidity === "unknown") {
    flags.push({ id: "equity-vesting", labelKey: "flagEquityVesting" });
  }
  return flags;
}
