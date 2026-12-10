import test from "node:test";
import assert from "node:assert/strict";
import { formatCurrency, parseCurrencyInput } from "./currency.ts";
import { createDefaultScenario } from "./presets.ts";
import { parseRealCostBackupJson } from "./storage.ts";
import {
  calculateBuyVsRentVsSubscribe,
  calculateFinancingSummary,
  calculateLinearBreakEven,
  calculateRealCost,
  calculateSubscriptionsLifetime,
} from "./tco-engine.ts";
import tools from "../../../config/tools.json" with { type: "json" };
import { toolSeo } from "../../../lib/seo/tool-metadata.ts";
import { toolGuides } from "../../../lib/seo/tool-guides.ts";

test("parses Indonesian and English currency formats accurately", () => {
  assert.equal(parseCurrencyInput("Rp 15.000.000", "IDR"), 15_000_000);
  assert.equal(parseCurrencyInput("15.000.000,50", "IDR"), 15_000_000.5);
  assert.equal(parseCurrencyInput("$1,250.75", "USD"), 1250.75);
  assert.match(formatCurrency(15_000_000, "IDR"), /15\.000\.000/);
});

test("calculates TCO with one-time, scheduled future, recurring, annual increase, and resale", () => {
  const s = createDefaultScenario("Test Phone");
  s.purchasePrice = 10_000_000;
  s.durationMonths = 24;
  s.resaleValue = 3_000_000;
  s.usage = { quantity: 1, unit: "day" };
  s.costItems = [
    { id: "1", name: "Case", category: "accessories", amount: 500_000, frequency: "one-time", startMonth: 1 },
    { id: "2", name: "Battery Y2", category: "maintenance", amount: 800_000, frequency: "one-time", startMonth: 13 },
    { id: "3", name: "Cloud", category: "subscription", amount: 50_000, frequency: "monthly", annualIncreaseRate: 10 },
  ];

  const res = calculateRealCost(s);
  // Year 1 cloud: 12 * 50,000 = 600,000; Year 2 cloud: 12 * 55,000 = 660,000 -> total 1,260,000
  assert.equal(Math.round(res.categoryTotals.subscriptions), 1_260_000);
  assert.equal(Math.round(res.totalAdditionalExpenses), 2_560_000);
  assert.equal(Math.round(res.netOwnershipCost), 9_560_000);
  assert.ok(res.costPerUse !== null && res.costPerUse > 0);
});

test("handles zero usage and resale exceeding purchase price gracefully", () => {
  const s = createDefaultScenario("Collector Item");
  s.purchasePrice = 1_000_000;
  s.resaleValue = 1_500_000;
  s.usage = { quantity: 0, unit: "day" };

  const res = calculateRealCost(s);
  assert.equal(res.costPerUse, null);
  assert.equal(res.netOwnershipCost, -500_000);
});

test("annualizes income for work hours and detects non-viable savings timeline", () => {
  const s = createDefaultScenario("Laptop");
  s.purchasePrice = 12_000_000;
  s.durationMonths = 12;
  s.income = {
    takeHomeIncome: 10_000_000,
    incomeFrequency: "monthly",
    workingDaysPerWeek: 5,
    workingHoursPerDay: 8,
    monthlyEssentialExpenses: 11_000_000,
    existingSavings: 0,
    monthlySavingsAllocation: 0,
  };

  const res = calculateRealCost(s);
  assert.ok(res.hourlyTakeHomeIncome !== null && res.hourlyTakeHomeIncome > 0);
  assert.ok(res.workHoursRequired !== null && res.workHoursRequired > 0);
  assert.equal(res.monthsToSave, null);
  assert.ok(res.savingsWarning);
});

test("calculates flat, zero-interest, reducing-balance, and known installment plans without double counting", () => {
  const flat = calculateFinancingSummary(12_000_000, {
    enabled: true,
    downPayment: 2_000_000,
    durationMonths: 10,
    interestMethod: "flat",
    interestRateAnnual: 12,
    knownMonthlyPayment: 0,
    adminFee: 100_000,
    serviceFee: 0,
    insuranceFee: 0,
    balloonPayment: 0,
  });
  // Principal = 10M, 10mo @ 12%/yr flat = 1M interest, total outlay = 2M + 11M + 100k = 13.1M
  assert.equal(Math.round(flat.totalInterest), 1_000_000);
  assert.equal(Math.round(flat.totalFinancingCharges), 1_100_000);

  const reducing = calculateFinancingSummary(12_000_000, {
    enabled: true,
    downPayment: 0,
    durationMonths: 12,
    interestMethod: "reducing-balance",
    interestRateAnnual: 12,
    knownMonthlyPayment: 0,
    adminFee: 0,
    serviceFee: 0,
    insuranceFee: 0,
    balloonPayment: 0,
  });
  // Effective reducing balance total interest on 12M @ 12% for 12m is ~794,225 (< 1,440,000 flat)
  assert.ok(reducing.totalInterest > 700_000 && reducing.totalInterest < 900_000);
});

test("buy vs rent vs subscribe excludes refundable deposits from permanent cost", () => {
  const res = calculateBuyVsRentVsSubscribe({
    durationMonths: 12,
    usesPerMonth: 10,
    buyPrice: 10_000_000,
    buyMonthlyMaintenance: 0,
    buyResaleValue: 4_000_000,
    rentPricePerPeriod: 500_000,
    rentPeriod: "month",
    rentDeposit: 2_000_000,
    rentDepositRefundablePct: 100,
    rentSetupFee: 0,
    subMonthlyPrice: 400_000,
    subSetupFee: 0,
    subAnnualIncreasePct: 0,
    subCancellationFee: 0,
  });
  assert.equal(res.buy.totalPermanentCost, 6_000_000);
  assert.equal(res.rent.totalPermanentCost, 6_000_000);
  assert.equal(res.rent.refundableDepositHeld, 2_000_000);
  assert.equal(res.subscribe.totalPermanentCost, 4_800_000);
});

test("break-even engine detects crossover and no-break-even scenarios", () => {
  const be = calculateLinearBreakEven({
    fixedCostA: 4_500_000,
    variablePerUseA: 10_000,
    fixedCostB: 0,
    variablePerUseB: 35_000,
    usesPerMonth: 30,
    maxMonths: 12,
  });
  assert.equal(be.exists, true);
  assert.equal(be.breakEvenUses, 180);

  const parallel = calculateLinearBreakEven({
    fixedCostA: 100,
    variablePerUseA: 10,
    fixedCostB: 50,
    variablePerUseB: 10,
    usesPerMonth: 10,
    maxMonths: 12,
  });
  assert.equal(parallel.exists, false);
});

test("calculates subscription lifetime cost and parses JSON backups", () => {
  const sub = calculateSubscriptionsLifetime(
    [
      { id: "1", name: "App", category: "Work", price: 100, billing: "monthly", annualIncreasePct: 0, usesPerMonth: 10, enabled: true },
      { id: "2", name: "Off", category: "Fun", price: 500, billing: "monthly", annualIncreasePct: 0, usesPerMonth: 1, enabled: false },
    ],
    12
  );
  assert.equal(sub.totalProjected, 1200);

  const valid = parseRealCostBackupJson(JSON.stringify([createDefaultScenario()]));
  assert.equal(valid.scenarios.length, 1);
  const invalid = parseRealCostBackupJson("not-json");
  assert.ok(invalid.error);
});

test("real-cost-calculator is registered with SEO metadata and guide without em-dashes", () => {
  const tool = tools.find((t) => t.slug === "real-cost-calculator");
  assert.ok(tool);
  assert.equal(tool.status, "available");
  const seo = toolSeo["real-cost-calculator"];
  assert.ok(seo);
  assert.ok(!seo.title.includes("\u2014"));
  assert.ok(!seo.description.includes("\u2014"));
  const guide = toolGuides["real-cost-calculator"];
  assert.ok(guide);
  assert.ok(guide.steps.length >= 3);
});
