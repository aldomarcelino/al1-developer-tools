import type { CurrencyCode } from "../../../lib/format/currency.ts";

export type ComparisonMode = "current-vs-new" | "multi-offer";
export type InputDepthMode = "quick" | "advanced";

export type EmploymentType =
  | "permanent"
  | "contract"
  | "freelance"
  | "contractor"
  | "internship"
  | "other";

export type WorkArrangement = "remote" | "hybrid" | "onsite";
export type SalaryPeriod = "hourly" | "daily" | "weekly" | "monthly" | "annual";
export type SalaryGrossNet = "gross" | "net";
export type TaxMethod = "net-direct" | "effective-percent" | "manual-deductions";

export interface AdditionalCompItem {
  id: string;
  label: string;
  amount: number;
  frequency: "monthly" | "annual" | "one-time";
  guaranteed: boolean;
  expectedPayoutPct: number; // 0..100
  includedInBase?: boolean;
}

export interface EquityGrant {
  type: "rsu" | "options" | "other";
  annualVestedValue: number;
  vestingYears: number;
  liquidity: "liquid" | "illiquid" | "unknown";
}

export type ExpenseFrequency =
  | "per-office-day"
  | "per-working-day"
  | "weekly"
  | "monthly"
  | "annual";

export interface WorkExpenseItem {
  id: string;
  label: string;
  amount: number;
  frequency: ExpenseFrequency;
  isOfficeRelated: boolean;
}

export interface OneTimeCostItem {
  id: string;
  label: string;
  amount: number;
  reimbursement: number;
}

export type BenefitStatus = "available" | "unavailable" | "unknown";

export interface BenefitEntry {
  status: BenefitStatus;
  estimatedAnnualValue: number | null;
  notes?: string;
}

export interface ManualDeductions {
  pph21Monthly: number;
  bpjsKesehatanMonthly: number;
  bpjsKetenagakerjaanMonthly: number;
  otherDeductionsMonthly: number;
}

export interface JobOffer {
  id: string;
  companyName: string;
  jobTitle: string;
  location: string;
  employmentType: EmploymentType;
  workArrangement: WorkArrangement;
  officeDaysPerWeek: number;
  currency: CurrencyCode;
  offerDeadline?: string;
  notes?: string;

  // Compensation
  baseSalary: number;
  salaryPeriod: SalaryPeriod;
  salaryGrossNet: SalaryGrossNet;
  paymentsPerYear: number;
  quickAnnualBonus: number;
  additionalComp: AdditionalCompItem[];
  equity: EquityGrant;

  // Taxes & Deductions
  taxMethod: TaxMethod;
  effectiveDeductionPct: number;
  manualDeductions: ManualDeductions;

  // Work-related Expenses
  quickMonthlyExpenses: number;
  useDetailedExpenses: boolean;
  detailedExpenses: WorkExpenseItem[];
  oneTimeSwitchingCosts: OneTimeCostItem[];

  // Working Hours & Calendar
  workingDaysPerWeek: number;
  workingHoursPerWeek: number;
  expectedUnpaidOvertimeWeekly: number;
  commuteMinutesPerDay: number;
  annualPaidLeaveDays: number;
  publicHolidaysPerYear: number;
  otherUnpaidWorkHoursWeekly: number;
  overrideAnnualWorkingDays: number | null;

  // Benefits & Priorities
  benefits: Record<string, BenefitEntry>;
  priorityRatings: Record<string, number | null>; // 1..10 or null (unknown)
  clarifiedRedFlags: Record<string, boolean>;
  redFlagNotes: Record<string, string>;
}

export interface PriorityCategory {
  id: string;
  labelKey?: string;
  customLabel?: string;
  weight: number; // 1..10
  enabled: boolean;
  autoCalculated?: "compensation" | "work-life" | "commute" | "benefits";
}

export type PriorityPresetId =
  | "balanced"
  | "maximize-income"
  | "career-growth"
  | "work-life-balance"
  | "family-stability"
  | "remote-first";

export interface ExchangeRatesConfig {
  baseCurrency: CurrencyCode;
  ratesToBase: Partial<Record<CurrencyCode, number>>;
  rateDate: string;
}

export interface OfferMetrics {
  offerId: string;
  currency: CurrencyCode;
  exchangeRateToComparison: number | null;

  // Cash compensation (in comparison currency)
  annualBaseCash: number;
  annualGuaranteedAdditional: number;
  annualVariableExpected: number;
  annualVariableOptimistic: number;
  annualGuaranteedCash: number;
  annualExpectedCash: number;
  annualOptimisticCash: number;

  // Take-home & real income (in comparison currency)
  annualTaxesAndDeductions: number;
  estimatedAnnualTakeHome: number;
  estimatedMonthlyTakeHome: number;
  annualRecurringExpenses: number;
  monthlyRecurringExpenses: number;
  realAnnualIncome: number;
  realMonthlyIncome: number;

  // First-year & total comp
  netOneTimeComp: number;
  netSwitchingCosts: number;
  firstYearRealIncome: number;
  employerBenefitsValue: number;
  annualVestedEquity: number;
  totalEstimatedCompensation: number;

  // Time & hourly
  annualWorkingDays: number;
  annualWorkingHours: number;
  annualCommutingHours: number;
  totalWorkRelatedHours: number;
  equivalentCommuteDays: number;
  standardHourlyIncome: number | null;
  effectiveHourlyIncome: number | null;

  // Decision score
  weightedScore: number | null;
  scoreCompletenessPct: number;
  categoryScores: Record<string, number | null>;

  // Baseline differences (comparison currency)
  diffMonthlyReal: number;
  diffAnnualReal: number;
  diffExpensesAnnual: number;
  diffWorkingHoursAnnual: number;
  diffCommuteHoursAnnual: number;
}

export interface SavedComparisonSession {
  id: string;
  name: string;
  updatedAt: string;
  mode: ComparisonMode;
  comparisonCurrency: CurrencyCode;
  exchangeRates: ExchangeRatesConfig;
  baselineOfferId: string;
  includeCommuteInHourly: boolean;
  offers: JobOffer[];
  priorities: PriorityCategory[];
}
