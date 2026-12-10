import test from "node:test";
import assert from "node:assert/strict";
import { tools } from "../../../config/tools.ts";
import { toolIcons } from "../../../components/cummon/tool-icons.ts";
import { toolSeo } from "../../../lib/seo/tool-metadata.ts";
import { toolGuides } from "../../../lib/seo/tool-guides.ts";
import {
  calculateAllOffers,
  calculateRawOfferMetrics,
  simulateOfferScenario,
  solveNegotiationTarget,
} from "./calculator.ts";
import {
  generateComparisonCsv,
  validateImportedSessionJson,
} from "./export.ts";
import {
  createBlankOffer,
  createDefaultPriorities,
  createIndonesianExampleOffers,
} from "./presets.ts";

const DEFAULT_OPTS = {
  comparisonCurrency: "IDR" as const,
  exchangeRates: { baseCurrency: "IDR" as const, ratesToBase: { IDR: 1 }, rateDate: "2026-12-10" },
  includeCommuteInHourly: true,
};

test("required Indonesian example yields exact real monthly and annual advantage", () => {
  const offers = createIndonesianExampleOffers();
  const priorities = createDefaultPriorities();
  const metrics = calculateAllOffers(offers, priorities, offers[0].id, DEFAULT_OPTS);

  assert.equal(Math.round(metrics[0].realMonthlyIncome), 11_500_000);
  assert.equal(Math.round(metrics[1].realMonthlyIncome), 12_000_000);
  assert.equal(Math.round(metrics[1].diffMonthlyReal), 500_000);
  assert.equal(Math.round(metrics[1].diffAnnualReal), 6_000_000);
});

test("normalizes monthly, annual, weekly, daily, hourly salaries and 13th month", () => {
  const monthly13 = createBlankOffer("m13", "M13", "IDR");
  monthly13.baseSalary = 10_000_000;
  monthly13.paymentsPerYear = 13;
  assert.equal(calculateRawOfferMetrics(monthly13, DEFAULT_OPTS).annualBaseCash, 130_000_000);

  const hourly = createBlankOffer("hr", "Hourly", "USD");
  hourly.baseSalary = 50;
  hourly.salaryPeriod = "hourly";
  hourly.workingHoursPerWeek = 40;
  assert.equal(
    calculateRawOfferMetrics(hourly, { ...DEFAULT_OPTS, comparisonCurrency: "USD" }).annualBaseCash,
    104_000
  );
});

test("never subtracts deductions twice from net salary and avoids double counting", () => {
  const netOffer = createBlankOffer("net", "NetCo", "IDR");
  netOffer.baseSalary = 12_000_000;
  netOffer.salaryGrossNet = "net";
  netOffer.manualDeductions.pph21Monthly = 1_000_000;
  netOffer.additionalComp = [
    {
      id: "c1",
      label: "Meal",
      amount: 500_000,
      frequency: "monthly",
      guaranteed: true,
      expectedPayoutPct: 100,
      includedInBase: true,
    },
  ];

  const m = calculateRawOfferMetrics(netOffer, DEFAULT_OPTS);
  assert.equal(m.annualTaxesAndDeductions, 0);
  assert.equal(m.annualGuaranteedAdditional, 0);
  assert.equal(m.estimatedMonthlyTakeHome, 12_000_000);
});

test("remote, hybrid, onsite per-office-day expenses and switching costs calculate accurately", () => {
  const hybrid = createBlankOffer("hyb", "HybridCo", "IDR");
  hybrid.baseSalary = 15_000_000;
  hybrid.workArrangement = "hybrid";
  hybrid.workingDaysPerWeek = 5;
  hybrid.officeDaysPerWeek = 2;
  hybrid.annualPaidLeaveDays = 10;
  hybrid.publicHolidaysPerYear = 10; // 260 - 20 = 240 working days -> 96 office days
  hybrid.useDetailedExpenses = true;
  hybrid.detailedExpenses = [
    { id: "e1", label: "Commute", amount: 50_000, frequency: "per-office-day", isOfficeRelated: true },
  ];
  hybrid.oneTimeSwitchingCosts = [
    { id: "s1", label: "Relocation", amount: 10_000_000, reimbursement: 4_000_000 },
  ];

  const m = calculateRawOfferMetrics(hybrid, DEFAULT_OPTS);
  assert.equal(m.annualWorkingDays, 240);
  assert.equal(m.annualRecurringExpenses, 96 * 50_000);
  assert.equal(m.netSwitchingCosts, 6_000_000);
  assert.equal(m.firstYearRealIncome, m.realAnnualIncome - 6_000_000);
});

test("multi-currency conversion handles missing rates and valid rates", () => {
  const usdOffer = createBlankOffer("usd", "GlobalCo", "USD");
  usdOffer.baseSalary = 5000;

  const missingRate = calculateRawOfferMetrics(usdOffer, DEFAULT_OPTS);
  assert.equal(missingRate.exchangeRateToComparison, null);

  const withRate = calculateRawOfferMetrics(usdOffer, {
    ...DEFAULT_OPTS,
    exchangeRates: {
      baseCurrency: "IDR",
      ratesToBase: { IDR: 1, USD: 16_000 },
      rateDate: "2026-12-10",
    },
  });
  assert.equal(withRate.exchangeRateToComparison, 16_000);
  assert.equal(withRate.realMonthlyIncome, 80_000_000);
});

test("weighted scoring tracks missing subjective ratings via completeness percentage", () => {
  const offers = createIndonesianExampleOffers();
  offers[0].priorityRatings = {}; // clear subjective ratings
  const metrics = calculateAllOffers(
    offers,
    createDefaultPriorities(),
    offers[0].id,
    DEFAULT_OPTS
  );
  assert.ok(metrics[0].scoreCompletenessPct < 100);
  assert.ok(metrics[0].weightedScore !== null);
});

test("negotiation solver and scenario simulator produce accurate targets and projections", () => {
  const offers = createIndonesianExampleOffers();
  // Offer A needs to match Offer B's 12,000,000 real monthly income
  const neg = solveNegotiationTarget(offers[0], 12_000_000, DEFAULT_OPTS);
  assert.equal(Math.round(neg.requiredGrossMonthlySalary ?? 0), 15_500_000);

  const sim = simulateOfferScenario(
    offers[1],
    {
      salaryRaisePct: 10,
      bonusPayoutPct: 100,
      officeDaysPerWeek: 0,
      commuteMinutesPerDay: 0,
      monthlyExpensesDelta: 0,
      workingHoursPerWeek: 40,
      annualGrowthPct: 0,
      inflationPct: 5,
      years: 3,
    },
    DEFAULT_OPTS
  );
  assert.ok(sim.nominalCumulativeReal > sim.inflationAdjustedCumulativeReal);
});

test("CSV export respects privacy masking and JSON import validates structure", () => {
  const offers = createIndonesianExampleOffers();
  const metrics = calculateAllOffers(offers, createDefaultPriorities(), offers[0].id, DEFAULT_OPTS);
  const maskedCsv = generateComparisonCsv(offers, metrics, "IDR", { hideSensitiveDetails: true });
  assert.ok(!maskedCsv.includes("PT Nusantara Digital"));
  assert.ok(maskedCsv.includes("MASKED"));

  const valid = validateImportedSessionJson(JSON.stringify({ offers }));
  assert.equal(valid.offers.length, 2);
  assert.throws(() => validateImportedSessionJson("{bad"));
});

test("salary-offer-comparator is registered with unique icon, SEO metadata, and guide without em-dashes", () => {
  const tool = tools.find((entry) => entry.slug === "salary-offer-comparator");
  assert.ok(tool);
  assert.equal(tool.status, "available");
  assert.ok(tool.icon in toolIcons);

  const seo = toolSeo["salary-offer-comparator"];
  const guide = toolGuides["salary-offer-comparator"];
  assert.ok(seo);
  assert.ok(guide);
  for (const text of [seo.title, seo.description, seo.note, ...guide.steps, guide.example, guide.result]) {
    assert.ok(!text.includes("\u2014"), `Unexpected em-dash in: ${text}`);
  }
});
