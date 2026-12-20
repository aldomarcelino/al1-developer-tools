export type CurrencyCode = "IDR" | "USD" | "EUR" | "GBP" | "SGD" | "MYR" | "JPY";

export type CalculationMode =
  | "ownership"
  | "cost-per-use"
  | "work-hours"
  | "buy-rent-sub"
  | "installment"
  | "subscription";

export type ProductCategoryId =
  | "smartphone"
  | "laptop"
  | "motorcycle"
  | "car"
  | "clothing"
  | "appliances"
  | "printer"
  | "coffee-machine"
  | "subscription"
  | "custom";

export type CostItemCategory =
  | "one-time"
  | "accessories"
  | "maintenance"
  | "energy"
  | "consumables"
  | "subscription"
  | "financing"
  | "other";

export type CostFrequency =
  "one-time" | "daily" | "weekly" | "monthly" | "quarterly" | "annual" | "custom-months";

export interface CostItem {
  id: string;
  name: string;
  category: CostItemCategory;
  amount: number;
  frequency: CostFrequency;
  customIntervalMonths?: number;
  startMonth?: number; // 1-based month in ownership timeline
  endMonth?: number; // inclusive
  annualIncreaseRate?: number; // percentage, e.g. 5 = 5%
  notes?: string;
}

export type InterestMethod =
  "known-payment" | "zero-interest" | "flat" | "reducing-balance";

export interface FinancingPlan {
  enabled: boolean;
  downPayment: number;
  durationMonths: number;
  interestMethod: InterestMethod;
  interestRateAnnual: number; // %
  knownMonthlyPayment: number;
  adminFee: number;
  serviceFee: number;
  insuranceFee: number;
  balloonPayment: number;
}

export type UsageFrequencyUnit = "day" | "week" | "month" | "year" | "total";

export interface UsageProfile {
  quantity: number;
  unit: UsageFrequencyUnit;
}

export type IncomeFrequency = "hourly" | "weekly" | "monthly" | "annual";

export interface IncomeContext {
  takeHomeIncome: number;
  incomeFrequency: IncomeFrequency;
  workingDaysPerWeek: number;
  workingHoursPerDay: number;
  monthlyEssentialExpenses: number;
  existingSavings: number;
  monthlySavingsAllocation: number;
  persistIncome?: boolean;
}

export interface EnergyConfig {
  enabled: boolean;
  watts: number;
  hoursPerDay: number;
  daysPerMonth: number;
  pricePerKwh: number;
  standbyWatts: number;
}

export interface TransportConfig {
  enabled: boolean;
  distancePerTripKm: number;
  tripsPerWeek: number;
  fuelEfficiencyKmPerUnit: number; // km/L or km/kWh
  fuelPricePerUnit: number;
  alternativeCostPerTrip: number;
}

export interface OpportunityCostConfig {
  enabled: boolean;
  annualReturnRate: number; // %
  compoundingPerYear: number;
}

export interface CostScenario {
  id: string;
  name: string;
  category: ProductCategoryId;
  currency: CurrencyCode;
  purchasePrice: number;
  durationMonths: number;
  quickRecurringMonthly: number;
  resaleValue: number;
  usage: UsageProfile;
  costItems: CostItem[];
  financing: FinancingPlan;
  income: IncomeContext;
  energy: EnergyConfig;
  transport: TransportConfig;
  opportunity: OpportunityCostConfig;
  createdAt: number;
  updatedAt: number;
}

export interface CategoryTotals {
  purchasePrice: number;
  oneTimeCosts: number;
  accessories: number;
  maintenance: number;
  energy: number;
  consumables: number;
  subscriptions: number;
  financingFeesAndInterest: number;
  other: number;
}

export interface CalculationResult {
  purchasePrice: number;
  totalAdditionalExpenses: number;
  grossSpending: number;
  resaleRecovery: number;
  netOwnershipCost: number;
  additionalNetCost: number;
  additionalCostPercent: number;
  monthlyEquivalent: number;
  annualEquivalent: number;
  dailyEquivalent: number;
  totalExpectedUses: number;
  costPerUse: number | null;
  hourlyTakeHomeIncome: number | null;
  workHoursRequired: number | null;
  workDaysRequired: number | null;
  workWeeksRequired: number | null;
  percentOfMonthlyIncome: number | null;
  monthsToSave: number | null;
  savingsWarning?: string;
  categoryTotals: CategoryTotals;
  cumulativeTimeline: Array<{
    month: number;
    cumulativeGross: number;
    cumulativeNet: number;
  }>;
  energySummary?: {
    dailyKwh: number;
    monthlyCost: number;
    annualCost: number;
    lifetimeCost: number;
  };
  transportSummary?: {
    monthlyKm: number;
    costPerKm: number | null;
    costPerTrip: number | null;
    monthlyFuelCost: number;
    alternativeMonthlyCost: number;
  };
  opportunitySummary?: {
    futureValue: number;
    forgoneGrowth: number;
  };
}

export interface SubscriptionEntry {
  id: string;
  name: string;
  category: string;
  price: number;
  billing: "monthly" | "annual" | "weekly" | "quarterly";
  annualIncreasePct: number;
  usesPerMonth: number;
  enabled: boolean;
}
