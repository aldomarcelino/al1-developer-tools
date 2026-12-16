import { formatCurrency } from "./currency.ts";
import type {
  CalculationResult,
  CategoryTotals,
  CostItem,
  CostScenario,
  FinancingPlan,
  SubscriptionEntry,
  UsageProfile,
} from "./types.ts";

const DAYS_PER_YEAR = 365;
const MONTHS_PER_YEAR = 12;
const WEEKS_PER_YEAR = 52;

export interface FinancingSummary {
  principal: number;
  monthlyPayment: number;
  totalPayments: number;
  totalFees: number;
  totalInterest: number;
  totalFinancingCharges: number; // interest + fees (excludes principal to prevent double counting)
  totalInstallmentOutlay: number; // downPayment + totalPayments + totalFees + balloon
}

export function calculateFinancingSummary(
  purchasePrice: number,
  plan: FinancingPlan
): FinancingSummary {
  if (!plan.enabled || purchasePrice <= 0) {
    return {
      principal: 0,
      monthlyPayment: 0,
      totalPayments: 0,
      totalFees: 0,
      totalInterest: 0,
      totalFinancingCharges: 0,
      totalInstallmentOutlay: purchasePrice,
    };
  }

  const down = Math.max(0, Math.min(purchasePrice, plan.downPayment));
  const principal = Math.max(0, purchasePrice - down);
  const months = Math.max(1, Math.round(plan.durationMonths));
  const fees =
    Math.max(0, plan.adminFee) +
    Math.max(0, plan.serviceFee) +
    Math.max(0, plan.insuranceFee);
  const balloon = Math.max(0, plan.balloonPayment);

  let monthlyPayment = 0;
  let totalPayments = 0;

  if (plan.interestMethod === "known-payment") {
    monthlyPayment = Math.max(0, plan.knownMonthlyPayment);
    totalPayments = monthlyPayment * months;
  } else if (plan.interestMethod === "zero-interest" || plan.interestRateAnnual <= 0) {
    monthlyPayment = Math.max(0, (principal - balloon) / months);
    totalPayments = monthlyPayment * months;
  } else if (plan.interestMethod === "flat") {
    const years = months / MONTHS_PER_YEAR;
    const flatInterest = principal * (plan.interestRateAnnual / 100) * years;
    totalPayments = Math.max(0, principal - balloon + flatInterest);
    monthlyPayment = totalPayments / months;
  } else {
    // Reducing-balance amortization
    const r = plan.interestRateAnnual / 100 / MONTHS_PER_YEAR;
    const amortizedPrincipal = Math.max(0, principal - balloon / Math.pow(1 + r, months));
    monthlyPayment =
      (amortizedPrincipal * r * Math.pow(1 + r, months)) / (Math.pow(1 + r, months) - 1);
    totalPayments = monthlyPayment * months;
  }

  const totalOutlay = down + totalPayments + fees + balloon;
  const totalInterest = Math.max(0, totalPayments + balloon - principal);
  const totalFinancingCharges = Math.max(0, totalOutlay - purchasePrice);

  return {
    principal,
    monthlyPayment,
    totalPayments,
    totalFees: fees,
    totalInterest,
    totalFinancingCharges,
    totalInstallmentOutlay: totalOutlay,
  };
}

export function calculateTotalUses(usage: UsageProfile, durationMonths: number): number {
  const q = Math.max(0, usage.quantity);
  if (q === 0 || durationMonths <= 0) return 0;
  const years = durationMonths / MONTHS_PER_YEAR;
  switch (usage.unit) {
    case "day":
      return q * DAYS_PER_YEAR * years;
    case "week":
      return q * WEEKS_PER_YEAR * years;
    case "month":
      return q * durationMonths;
    case "year":
      return q * years;
    case "total":
      return q;
  }
}

/**
 * Computes the cost of a single CostItem in month `m` (1-based) of the ownership timeline.
 */
function itemCostInMonth(item: CostItem, month: number, totalMonths: number): number {
  const amt = Math.max(0, item.amount);
  if (amt === 0) return 0;
  const start = Math.max(1, Math.round(item.startMonth ?? 1));
  const end = Math.min(totalMonths, Math.round(item.endMonth ?? totalMonths));
  if (month < start || month > end) return 0;

  const yearIndex = Math.floor((month - 1) / MONTHS_PER_YEAR);
  const growth = item.annualIncreaseRate
    ? Math.pow(1 + item.annualIncreaseRate / 100, yearIndex)
    : 1;
  const inflated = amt * growth;

  switch (item.frequency) {
    case "one-time":
      return month === start ? inflated : 0;
    case "daily":
      return inflated * (DAYS_PER_YEAR / MONTHS_PER_YEAR);
    case "weekly":
      return inflated * (WEEKS_PER_YEAR / MONTHS_PER_YEAR);
    case "monthly":
      return inflated;
    case "quarterly":
      return (month - start) % 3 === 0 ? inflated : 0;
    case "annual":
      return (month - start) % 12 === 0 ? inflated : 0;
    case "custom-months": {
      const interval = Math.max(1, Math.round(item.customIntervalMonths ?? 1));
      return (month - start) % interval === 0 ? inflated : 0;
    }
  }
}

export function calculateRealCost(
  scenario: CostScenario,
  savingsWarningInsufficient?: string
): CalculationResult {
  const purchasePrice = Math.max(0, scenario.purchasePrice);
  const durationMonths = Math.max(1, Math.round(scenario.durationMonths));
  const resaleRecovery = Math.max(0, scenario.resaleValue);

  const categoryTotals: CategoryTotals = {
    purchasePrice,
    oneTimeCosts: 0,
    accessories: 0,
    maintenance: 0,
    energy: 0,
    consumables: 0,
    subscriptions: 0,
    financingFeesAndInterest: 0,
    other: 0,
  };

  const financing = calculateFinancingSummary(purchasePrice, scenario.financing);
  categoryTotals.financingFeesAndInterest = financing.totalFinancingCharges;

  // Optional Energy module
  let energyMonthlyCost = 0;
  let energySummary: CalculationResult["energySummary"];
  if (scenario.energy.enabled) {
    const activeKwhDay =
      (Math.max(0, scenario.energy.watts) / 1000) *
      Math.max(0, scenario.energy.hoursPerDay);
    const standbyHours = Math.max(0, 24 - Math.max(0, scenario.energy.hoursPerDay));
    const standbyKwhDay =
      (Math.max(0, scenario.energy.standbyWatts) / 1000) * standbyHours;
    const dailyKwh = activeKwhDay + standbyKwhDay;
    const daysPerMonth = Math.max(0, Math.min(31, scenario.energy.daysPerMonth));
    energyMonthlyCost =
      dailyKwh * daysPerMonth * Math.max(0, scenario.energy.pricePerKwh);
    energySummary = {
      dailyKwh,
      monthlyCost: energyMonthlyCost,
      annualCost: energyMonthlyCost * MONTHS_PER_YEAR,
      lifetimeCost: energyMonthlyCost * durationMonths,
    };
    categoryTotals.energy += energySummary.lifetimeCost;
  }

  // Optional Transportation module
  let transportMonthlyFuel = 0;
  let transportSummary: CalculationResult["transportSummary"];
  if (scenario.transport.enabled) {
    const tripsPerMonth =
      Math.max(0, scenario.transport.tripsPerWeek) * (WEEKS_PER_YEAR / MONTHS_PER_YEAR);
    const monthlyKm = Math.max(0, scenario.transport.distancePerTripKm) * tripsPerMonth;
    const eff = Math.max(0.01, scenario.transport.fuelEfficiencyKmPerUnit);
    transportMonthlyFuel =
      (monthlyKm / eff) * Math.max(0, scenario.transport.fuelPricePerUnit);
    categoryTotals.consumables += transportMonthlyFuel * durationMonths;

    const totalMonthlyTransport =
      transportMonthlyFuel + Math.max(0, scenario.quickRecurringMonthly);
    transportSummary = {
      monthlyKm,
      costPerKm: monthlyKm > 0 ? totalMonthlyTransport / monthlyKm : null,
      costPerTrip: tripsPerMonth > 0 ? totalMonthlyTransport / tripsPerMonth : null,
      monthlyFuelCost: transportMonthlyFuel,
      alternativeMonthlyCost:
        tripsPerMonth * Math.max(0, scenario.transport.alternativeCostPerTrip),
    };
  }

  // Quick recurring monthly cost
  const quickRecurringMonthly = Math.max(0, scenario.quickRecurringMonthly);
  categoryTotals.other += quickRecurringMonthly * durationMonths;

  // Build month-by-month cumulative cash flows
  const cumulativeTimeline: CalculationResult["cumulativeTimeline"] = [];
  let runningGross = scenario.financing.enabled
    ? Math.min(purchasePrice, Math.max(0, scenario.financing.downPayment)) +
      financing.totalFees
    : purchasePrice;

  for (let m = 1; m <= durationMonths; m++) {
    let monthExpenses = quickRecurringMonthly + energyMonthlyCost + transportMonthlyFuel;

    if (scenario.financing.enabled && m <= scenario.financing.durationMonths) {
      monthExpenses += financing.monthlyPayment;
      if (m === scenario.financing.durationMonths) {
        monthExpenses += Math.max(0, scenario.financing.balloonPayment);
      }
    }

    for (const item of scenario.costItems) {
      const c = itemCostInMonth(item, m, durationMonths);
      monthExpenses += c;
      if (item.category === "one-time") categoryTotals.oneTimeCosts += c;
      else if (item.category === "accessories") categoryTotals.accessories += c;
      else if (item.category === "maintenance") categoryTotals.maintenance += c;
      else if (item.category === "energy") categoryTotals.energy += c;
      else if (item.category === "consumables") categoryTotals.consumables += c;
      else if (item.category === "subscription") categoryTotals.subscriptions += c;
      else if (item.category === "financing")
        categoryTotals.financingFeesAndInterest += c;
      else categoryTotals.other += c;
    }

    runningGross += monthExpenses;
    const netAtMonth =
      m === durationMonths ? runningGross - resaleRecovery : runningGross;
    cumulativeTimeline.push({
      month: m,
      cumulativeGross: runningGross,
      cumulativeNet: netAtMonth,
    });
  }

  const totalAdditionalExpenses =
    categoryTotals.oneTimeCosts +
    categoryTotals.accessories +
    categoryTotals.maintenance +
    categoryTotals.energy +
    categoryTotals.consumables +
    categoryTotals.subscriptions +
    categoryTotals.financingFeesAndInterest +
    categoryTotals.other;

  const grossSpending = purchasePrice + totalAdditionalExpenses;
  const netOwnershipCost = grossSpending - resaleRecovery;
  const additionalNetCost = netOwnershipCost - purchasePrice;
  const additionalCostPercent =
    purchasePrice > 0 ? (additionalNetCost / purchasePrice) * 100 : 0;

  const years = durationMonths / MONTHS_PER_YEAR;
  const monthlyEquivalent = netOwnershipCost / durationMonths;
  const annualEquivalent = netOwnershipCost / years;
  const dailyEquivalent = netOwnershipCost / (years * DAYS_PER_YEAR);

  const totalExpectedUses = calculateTotalUses(scenario.usage, durationMonths);
  const costPerUse = totalExpectedUses > 0 ? netOwnershipCost / totalExpectedUses : null;

  // Work Hours calculation: annualize income first before dividing by annual working hours
  let hourlyTakeHomeIncome: number | null = null;
  let workHoursRequired: number | null = null;
  let workDaysRequired: number | null = null;
  let workWeeksRequired: number | null = null;
  let percentOfMonthlyIncome: number | null = null;
  let monthsToSave: number | null = null;
  let savingsWarning: string | undefined;

  const inc = scenario.income;
  if (
    inc.takeHomeIncome > 0 &&
    inc.workingDaysPerWeek > 0 &&
    inc.workingHoursPerDay > 0
  ) {
    const annualHours = inc.workingDaysPerWeek * inc.workingHoursPerDay * WEEKS_PER_YEAR;
    let annualIncome = 0;
    if (inc.incomeFrequency === "hourly") annualIncome = inc.takeHomeIncome * annualHours;
    else if (inc.incomeFrequency === "weekly")
      annualIncome = inc.takeHomeIncome * WEEKS_PER_YEAR;
    else if (inc.incomeFrequency === "monthly")
      annualIncome = inc.takeHomeIncome * MONTHS_PER_YEAR;
    else annualIncome = inc.takeHomeIncome;

    const monthlyIncome = annualIncome / MONTHS_PER_YEAR;
    hourlyTakeHomeIncome = annualIncome / annualHours;
    if (hourlyTakeHomeIncome > 0) {
      workHoursRequired = netOwnershipCost / hourlyTakeHomeIncome;
      workDaysRequired = workHoursRequired / inc.workingHoursPerDay;
      workWeeksRequired = workDaysRequired / inc.workingDaysPerWeek;
    }
    if (monthlyIncome > 0) {
      percentOfMonthlyIncome = (netOwnershipCost / monthlyIncome) * 100;
    }

    const availableMonthlySavings =
      monthlyIncome - Math.max(0, inc.monthlyEssentialExpenses);
    const remainingToSave = Math.max(0, purchasePrice - Math.max(0, inc.existingSavings));
    const allocated =
      inc.monthlySavingsAllocation > 0
        ? Math.min(availableMonthlySavings, inc.monthlySavingsAllocation)
        : availableMonthlySavings;

    if (availableMonthlySavings <= 0) {
      savingsWarning =
        savingsWarningInsufficient ??
        "Monthly essential expenses equal or exceed take-home income, so a savings timeline cannot be projected.";
    } else if (allocated > 0) {
      monthsToSave = remainingToSave / allocated;
    }
  }

  // Optional Opportunity Cost (hypothetical, never added to netOwnershipCost)
  let opportunitySummary: CalculationResult["opportunitySummary"];
  if (scenario.opportunity.enabled && purchasePrice > 0) {
    const r = Math.max(0, scenario.opportunity.annualReturnRate) / 100;
    const n = Math.max(1, Math.round(scenario.opportunity.compoundingPerYear));
    const fv = purchasePrice * Math.pow(1 + r / n, n * years);
    opportunitySummary = {
      futureValue: fv,
      forgoneGrowth: fv - purchasePrice,
    };
  }

  return {
    purchasePrice,
    totalAdditionalExpenses,
    grossSpending,
    resaleRecovery,
    netOwnershipCost,
    additionalNetCost,
    additionalCostPercent,
    monthlyEquivalent,
    annualEquivalent,
    dailyEquivalent,
    totalExpectedUses,
    costPerUse,
    hourlyTakeHomeIncome,
    workHoursRequired,
    workDaysRequired,
    workWeeksRequired,
    percentOfMonthlyIncome,
    monthsToSave,
    savingsWarning,
    categoryTotals,
    cumulativeTimeline,
    energySummary,
    transportSummary,
    opportunitySummary,
  };
}

export interface BuyRentSubInput {
  durationMonths: number;
  usesPerMonth: number;
  buyPrice: number;
  buyMonthlyMaintenance: number;
  buyResaleValue: number;
  rentPricePerPeriod: number;
  rentPeriod: "day" | "week" | "month";
  rentDeposit: number;
  rentDepositRefundablePct: number;
  rentSetupFee: number;
  subMonthlyPrice: number;
  subSetupFee: number;
  subAnnualIncreasePct: number;
  subCancellationFee: number;
}

export interface BuyRentSubOptionSummary {
  label: "Buy" | "Rent" | "Subscribe";
  totalPermanentCost: number;
  monthlyEquivalent: number;
  costPerUse: number | null;
  upfrontCash: number;
  refundableDepositHeld: number;
}

export function calculateBuyVsRentVsSubscribe(input: BuyRentSubInput): {
  buy: BuyRentSubOptionSummary;
  rent: BuyRentSubOptionSummary;
  subscribe: BuyRentSubOptionSummary;
} {
  const m = Math.max(1, Math.round(input.durationMonths));
  const totalUses = Math.max(0, input.usesPerMonth) * m;

  // Buy
  const buyNet =
    Math.max(0, input.buyPrice) +
    Math.max(0, input.buyMonthlyMaintenance) * m -
    Math.max(0, input.buyResaleValue);
  // Rent
  const periods =
    input.rentPeriod === "day"
      ? m * (DAYS_PER_YEAR / MONTHS_PER_YEAR)
      : input.rentPeriod === "week"
        ? m * (WEEKS_PER_YEAR / MONTHS_PER_YEAR)
        : m;
  const nonRefundableDeposit =
    Math.max(0, input.rentDeposit) *
    (1 - Math.max(0, Math.min(100, input.rentDepositRefundablePct)) / 100);
  const refundableDepositHeld = Math.max(0, input.rentDeposit) - nonRefundableDeposit;
  const rentTotal =
    Math.max(0, input.rentPricePerPeriod) * periods +
    Math.max(0, input.rentSetupFee) +
    nonRefundableDeposit;

  // Subscribe
  let subTotal = Math.max(0, input.subSetupFee) + Math.max(0, input.subCancellationFee);
  for (let month = 1; month <= m; month++) {
    const yr = Math.floor((month - 1) / MONTHS_PER_YEAR);
    subTotal +=
      Math.max(0, input.subMonthlyPrice) *
      Math.pow(1 + Math.max(0, input.subAnnualIncreasePct) / 100, yr);
  }

  return {
    buy: {
      label: "Buy",
      totalPermanentCost: buyNet,
      monthlyEquivalent: buyNet / m,
      costPerUse: totalUses > 0 ? buyNet / totalUses : null,
      upfrontCash: Math.max(0, input.buyPrice),
      refundableDepositHeld: 0,
    },
    rent: {
      label: "Rent",
      totalPermanentCost: rentTotal,
      monthlyEquivalent: rentTotal / m,
      costPerUse: totalUses > 0 ? rentTotal / totalUses : null,
      upfrontCash:
        Math.max(0, input.rentSetupFee) +
        Math.max(0, input.rentDeposit) +
        Math.max(0, input.rentPricePerPeriod),
      refundableDepositHeld,
    },
    subscribe: {
      label: "Subscribe",
      totalPermanentCost: subTotal,
      monthlyEquivalent: subTotal / m,
      costPerUse: totalUses > 0 ? subTotal / totalUses : null,
      upfrontCash: Math.max(0, input.subSetupFee) + Math.max(0, input.subMonthlyPrice),
      refundableDepositHeld: 0,
    },
  };
}

export interface BreakEvenResult {
  exists: boolean;
  breakEvenUses: number | null;
  breakEvenMonths: number | null;
  reason?: string;
  series: Array<{ useCount: number; costA: number; costB: number }>;
}

export interface BreakEvenReasonTemplates {
  identical: string;
  parallelLines: string;
  cheaperFromZero: string;
  beyondHorizon: string;
}

export function calculateLinearBreakEven(params: {
  fixedCostA: number;
  variablePerUseA: number;
  fixedCostB: number;
  variablePerUseB: number;
  usesPerMonth: number;
  maxMonths: number;
  reasons?: BreakEvenReasonTemplates;
}): BreakEvenResult {
  const maxUses = Math.max(
    10,
    Math.round(Math.max(1, params.usesPerMonth) * Math.max(1, params.maxMonths))
  );
  const step = Math.max(1, Math.floor(maxUses / 12));

  const series: BreakEvenResult["series"] = [];
  for (let u = 0; u <= maxUses; u += step) {
    series.push({
      useCount: u,
      costA: params.fixedCostA + params.variablePerUseA * u,
      costB: params.fixedCostB + params.variablePerUseB * u,
    });
  }

  const fixedDiff = params.fixedCostA - params.fixedCostB;
  const varDiff = params.variablePerUseB - params.variablePerUseA;

  if (Math.abs(varDiff) < 1e-9) {
    return {
      exists: false,
      breakEvenUses: null,
      breakEvenMonths: null,
      reason:
        Math.abs(fixedDiff) < 1e-9
          ? (params.reasons?.identical ??
            "Both options have identical fixed and per-use costs.")
          : (params.reasons?.parallelLines ??
            "Both options have identical variable cost per use, so their cost lines never cross."),
      series,
    };
  }

  const uses = fixedDiff / varDiff;
  if (uses <= 0) {
    return {
      exists: false,
      breakEvenUses: null,
      breakEvenMonths: null,
      reason:
        params.reasons?.cheaperFromZero ??
        "One option is already cheaper from zero uses.",
      series,
    };
  }

  const months = params.usesPerMonth > 0 ? uses / params.usesPerMonth : null;
  const beyondTemplate =
    params.reasons?.beyondHorizon ??
    "Break-even occurs at {uses} uses, which is beyond the {months}-month analysis window.";
  return {
    exists: true,
    breakEvenUses: Math.ceil(uses),
    breakEvenMonths: months,
    ...(uses > maxUses
      ? {
          reason: beyondTemplate
            .replace("{uses}", String(Math.ceil(uses)))
            .replace("{months}", String(params.maxMonths)),
        }
      : {}),
    series,
  };
}

export function calculateSubscriptionsLifetime(
  entries: SubscriptionEntry[],
  months: number
): {
  monthlyEquivalent: number;
  annualEquivalent: number;
  totalProjected: number;
  byCategory: Record<string, number>;
  mostExpensive: SubscriptionEntry | null;
} {
  const m = Math.max(1, Math.round(months));
  const enabled = entries.filter((e) => e.enabled);
  const byCategory: Record<string, number> = {};
  let totalProjected = 0;
  let mostExpensive: SubscriptionEntry | null = null;
  let highestSubTotal = -1;

  for (const sub of enabled) {
    const monthlyBase =
      sub.billing === "annual"
        ? sub.price / MONTHS_PER_YEAR
        : sub.billing === "quarterly"
          ? sub.price / 3
          : sub.billing === "weekly"
            ? sub.price * (WEEKS_PER_YEAR / MONTHS_PER_YEAR)
            : sub.price;

    let subTotal = 0;
    for (let i = 1; i <= m; i++) {
      const yr = Math.floor((i - 1) / MONTHS_PER_YEAR);
      subTotal +=
        monthlyBase * Math.pow(1 + Math.max(0, sub.annualIncreasePct) / 100, yr);
    }

    totalProjected += subTotal;
    byCategory[sub.category] = (byCategory[sub.category] ?? 0) + subTotal;
    if (subTotal > highestSubTotal) {
      highestSubTotal = subTotal;
      mostExpensive = sub;
    }
  }

  return {
    monthlyEquivalent: totalProjected / m,
    annualEquivalent: (totalProjected / m) * MONTHS_PER_YEAR,
    totalProjected,
    byCategory,
    mostExpensive,
  };
}

export interface InsightTemplates {
  extraCostAbove: string;
  resaleOffsets: string;
  maintenanceShare: string;
  costPerUse: string;
  workEquivalent: string;
}

const DEFAULT_INSIGHT_TEMPLATES: InsightTemplates = {
  extraCostAbove:
    "Additional ownership costs add {amount} (+{pct}%) beyond the {price} purchase price.",
  resaleOffsets:
    "Estimated resale recovery ({resale}) offsets all additional expenses, lowering net ownership cost below the initial price.",
  maintenanceShare: "Maintenance accounts for approximately {pct}% of gross spending.",
  costPerUse: "Based on {uses} estimated uses, each use costs {cost}.",
  workEquivalent:
    "At your entered take-home rate, this net cost equals roughly {days} working days ({hrs} hours).",
};

export function generateCalculationInsights(
  scenario: CostScenario,
  result: CalculationResult,
  templates: InsightTemplates = DEFAULT_INSIGHT_TEMPLATES
): string[] {
  const insights: string[] = [];
  const cur = scenario.currency;

  if (result.additionalNetCost > 0 && result.purchasePrice > 0) {
    insights.push(
      templates.extraCostAbove
        .replace("{amount}", formatCurrency(result.additionalNetCost, cur))
        .replace("{pct}", result.additionalCostPercent.toFixed(1))
        .replace("{price}", formatCurrency(result.purchasePrice, cur))
    );
  } else if (
    result.resaleRecovery > result.totalAdditionalExpenses &&
    result.purchasePrice > 0
  ) {
    insights.push(
      templates.resaleOffsets.replace(
        "{resale}",
        formatCurrency(result.resaleRecovery, cur)
      )
    );
  }

  if (result.categoryTotals.maintenance > 0 && result.grossSpending > 0) {
    const pct = Math.round(
      (result.categoryTotals.maintenance / result.grossSpending) * 100
    );
    if (pct >= 5) {
      insights.push(templates.maintenanceShare.replace("{pct}", String(pct)));
    }
  }

  if (result.costPerUse !== null) {
    insights.push(
      templates.costPerUse
        .replace("{uses}", Math.round(result.totalExpectedUses).toLocaleString())
        .replace("{cost}", formatCurrency(result.costPerUse, cur))
    );
  }

  if (result.workDaysRequired !== null) {
    insights.push(
      templates.workEquivalent
        .replace("{days}", result.workDaysRequired.toFixed(1))
        .replace("{hrs}", result.workHoursRequired?.toFixed(1) ?? "0.0")
    );
  }

  return insights;
}
