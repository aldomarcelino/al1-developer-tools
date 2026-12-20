import type { JobOffer, PriorityCategory, PriorityPresetId } from "./types.ts";

export const BENEFIT_KEYS = [
  "healthInsurance",
  "familyHealthInsurance",
  "dentalVision",
  "retirement",
  "pension",
  "paidAnnualLeave",
  "sickLeave",
  "parentalLeave",
  "flexibleHours",
  "remoteFlexibility",
  "learningBudget",
  "certificationReimbursement",
  "equipmentAllowance",
  "gymWellness",
  "stockBenefits",
] as const;

export type BenefitKey = (typeof BENEFIT_KEYS)[number];

export function createDefaultBenefits(): Record<
  string,
  { status: "unknown"; estimatedAnnualValue: null }
> {
  const map: Record<string, { status: "unknown"; estimatedAnnualValue: null }> = {};
  for (const key of BENEFIT_KEYS) {
    map[key] = { status: "unknown", estimatedAnnualValue: null };
  }
  return map;
}

export function createDefaultPriorities(): PriorityCategory[] {
  return [
    {
      id: "compensation",
      labelKey: "prioCompensation",
      weight: 8,
      enabled: true,
      autoCalculated: "compensation",
    },
    {
      id: "work-life",
      labelKey: "prioWorkLife",
      weight: 8,
      enabled: true,
      autoCalculated: "work-life",
    },
    { id: "career-growth", labelKey: "prioCareerGrowth", weight: 7, enabled: true },
    { id: "job-stability", labelKey: "prioJobStability", weight: 6, enabled: true },
    {
      id: "benefits",
      labelKey: "prioBenefits",
      weight: 6,
      enabled: true,
      autoCalculated: "benefits",
    },
    { id: "flexibility", labelKey: "prioFlexibility", weight: 7, enabled: true },
    { id: "culture", labelKey: "prioCulture", weight: 6, enabled: true },
    { id: "learning", labelKey: "prioLearning", weight: 6, enabled: true },
    {
      id: "commute",
      labelKey: "prioCommute",
      weight: 7,
      enabled: true,
      autoCalculated: "commute",
    },
    { id: "interest", labelKey: "prioInterest", weight: 6, enabled: true },
  ];
}

export const PRIORITY_PRESET_WEIGHTS: Record<PriorityPresetId, Record<string, number>> = {
  balanced: {
    compensation: 7,
    "work-life": 7,
    "career-growth": 7,
    "job-stability": 7,
    benefits: 6,
    flexibility: 7,
    culture: 6,
    learning: 6,
    commute: 7,
    interest: 6,
  },
  "maximize-income": {
    compensation: 10,
    "work-life": 5,
    "career-growth": 8,
    "job-stability": 6,
    benefits: 7,
    flexibility: 4,
    culture: 4,
    learning: 6,
    commute: 4,
    interest: 5,
  },
  "career-growth": {
    compensation: 7,
    "work-life": 5,
    "career-growth": 10,
    "job-stability": 5,
    benefits: 5,
    flexibility: 6,
    culture: 8,
    learning: 10,
    commute: 4,
    interest: 9,
  },
  "work-life-balance": {
    compensation: 6,
    "work-life": 10,
    "career-growth": 5,
    "job-stability": 7,
    benefits: 7,
    flexibility: 10,
    culture: 8,
    learning: 5,
    commute: 9,
    interest: 6,
  },
  "family-stability": {
    compensation: 8,
    "work-life": 9,
    "career-growth": 5,
    "job-stability": 10,
    benefits: 10,
    flexibility: 7,
    culture: 7,
    learning: 4,
    commute: 8,
    interest: 5,
  },
  "remote-first": {
    compensation: 7,
    "work-life": 9,
    "career-growth": 6,
    "job-stability": 6,
    benefits: 6,
    flexibility: 10,
    culture: 7,
    learning: 6,
    commute: 10,
    interest: 7,
  },
};

export function createBlankOffer(
  id: string,
  companyName: string,
  currency: JobOffer["currency"] = "IDR"
): JobOffer {
  return {
    id,
    companyName,
    jobTitle: "",
    location: "",
    employmentType: "permanent",
    workArrangement: "hybrid",
    officeDaysPerWeek: 3,
    currency,
    baseSalary: 0,
    salaryPeriod: "monthly",
    salaryGrossNet: "gross",
    paymentsPerYear: 12,
    quickAnnualBonus: 0,
    additionalComp: [],
    equity: {
      type: "rsu",
      annualVestedValue: 0,
      vestingYears: 4,
      liquidity: "unknown",
    },
    taxMethod: "manual-deductions",
    effectiveDeductionPct: 0,
    manualDeductions: {
      pph21Monthly: 0,
      bpjsKesehatanMonthly: 0,
      bpjsKetenagakerjaanMonthly: 0,
      otherDeductionsMonthly: 0,
    },
    quickMonthlyExpenses: 0,
    useDetailedExpenses: false,
    detailedExpenses: [],
    oneTimeSwitchingCosts: [],
    workingDaysPerWeek: 5,
    workingHoursPerWeek: 40,
    expectedUnpaidOvertimeWeekly: 0,
    commuteMinutesPerDay: 60,
    annualPaidLeaveDays: 12,
    publicHolidaysPerYear: 15,
    otherUnpaidWorkHoursWeekly: 0,
    overrideAnnualWorkingDays: null,
    benefits: createDefaultBenefits(),
    priorityRatings: {},
    clarifiedRedFlags: {},
    redFlagNotes: {},
  };
}

/**
 * Realistic Indonesian example demonstrating why a higher advertised salary
 * does not always yield higher real monthly income after deductions & commuting costs.
 */
export function createIndonesianExampleOffers(): JobOffer[] {
  const offerA = createBlankOffer("offer-a", "PT Nusantara Digital (On-Site)", "IDR");
  offerA.jobTitle = "Product Designer";
  offerA.location = "Jakarta Selatan";
  offerA.workArrangement = "onsite";
  offerA.officeDaysPerWeek = 5;
  offerA.baseSalary = 15_000_000;
  offerA.manualDeductions = {
    pph21Monthly: 650_000,
    bpjsKesehatanMonthly: 150_000,
    bpjsKetenagakerjaanMonthly: 200_000,
    otherDeductionsMonthly: 0,
  };
  offerA.quickMonthlyExpenses = 2_500_000;
  offerA.commuteMinutesPerDay = 90;
  offerA.workingHoursPerWeek = 42;
  offerA.benefits.healthInsurance = {
    status: "available",
    estimatedAnnualValue: 6_000_000,
  };
  offerA.benefits.remoteFlexibility = { status: "unavailable", estimatedAnnualValue: 0 };
  offerA.benefits.learningBudget = {
    status: "available",
    estimatedAnnualValue: 3_000_000,
  };
  offerA.priorityRatings = {
    "career-growth": 8,
    "job-stability": 8,
    flexibility: 4,
    culture: 7,
    learning: 8,
    interest: 8,
  };

  const offerB = createBlankOffer("offer-b", "Studio Karya Remote (Remote)", "IDR");
  offerB.jobTitle = "Senior UI Designer";
  offerB.location = "Remote (Indonesia)";
  offerB.workArrangement = "remote";
  offerB.officeDaysPerWeek = 0;
  offerB.baseSalary = 13_000_000;
  offerB.manualDeductions = {
    pph21Monthly: 420_000,
    bpjsKesehatanMonthly: 130_000,
    bpjsKetenagakerjaanMonthly: 150_000,
    otherDeductionsMonthly: 0,
  };
  offerB.quickMonthlyExpenses = 300_000;
  offerB.commuteMinutesPerDay = 0;
  offerB.workingHoursPerWeek = 40;
  offerB.benefits.healthInsurance = {
    status: "available",
    estimatedAnnualValue: 4_500_000,
  };
  offerB.benefits.remoteFlexibility = { status: "available", estimatedAnnualValue: 0 };
  offerB.benefits.learningBudget = {
    status: "available",
    estimatedAnnualValue: 5_000_000,
  };
  offerB.priorityRatings = {
    "career-growth": 8,
    "job-stability": 7,
    flexibility: 10,
    culture: 8,
    learning: 9,
    interest: 9,
  };

  return [offerA, offerB];
}
