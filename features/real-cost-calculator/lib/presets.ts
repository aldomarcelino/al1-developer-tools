import type { CostScenario, ProductCategoryId, SubscriptionEntry } from "./types.ts";

export function createScenarioId(prefix = "rc"): string {
  if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
    return `${prefix}-${crypto.randomUUID().slice(0, 8)}`;
  }
  return `${prefix}-${Math.random().toString(36).slice(2, 10)}`;
}

export interface CategoryPresetMeta {
  id: ProductCategoryId;
  label: string;
  suggestedFields: string[];
}

export const CATEGORY_PRESETS: readonly CategoryPresetMeta[] = [
  {
    id: "smartphone",
    label: "Smartphone",
    suggestedFields: [
      "Case & Screen Protector",
      "Charger",
      "Battery Replacement",
      "Insurance",
    ],
  },
  {
    id: "laptop",
    label: "Laptop & Computer",
    suggestedFields: [
      "Accessories",
      "Software Licenses",
      "Electricity",
      "Upgrades & Repairs",
    ],
  },
  {
    id: "motorcycle",
    label: "Motorcycle",
    suggestedFields: [
      "Registration & Tax",
      "Insurance",
      "Fuel",
      "Maintenance & Tires",
      "Parking",
    ],
  },
  {
    id: "car",
    label: "Car",
    suggestedFields: [
      "Registration",
      "Insurance",
      "Fuel / EV Charging",
      "Maintenance",
      "Parking & Tolls",
    ],
  },
  {
    id: "clothing",
    label: "Clothing & Shoes",
    suggestedFields: ["Cleaning", "Repairs", "Expected Wears"],
  },
  {
    id: "appliances",
    label: "Home Appliances",
    suggestedFields: ["Installation", "Electricity", "Water", "Consumables & Repairs"],
  },
  {
    id: "printer",
    label: "Printer",
    suggestedFields: ["Ink / Toner", "Paper", "Maintenance", "Pages Printed"],
  },
  {
    id: "coffee-machine",
    label: "Coffee Machine",
    suggestedFields: ["Coffee Beans", "Filters", "Milk", "Cleaning & Electricity"],
  },
  {
    id: "subscription",
    label: "Subscription & Software",
    suggestedFields: ["Billing Interval", "Setup Fee", "Add-ons", "Price Increases"],
  },
  {
    id: "custom",
    label: "Custom Product / Service",
    suggestedFields: ["Any custom one-time or recurring items"],
  },
] as const;

export function createDefaultScenario(name = "My Purchase"): CostScenario {
  const now = Date.now();
  return {
    id: createScenarioId(),
    name,
    category: "smartphone",
    currency: "IDR",
    purchasePrice: 0,
    durationMonths: 36,
    quickRecurringMonthly: 0,
    resaleValue: 0,
    usage: { quantity: 1, unit: "day" },
    costItems: [],
    financing: {
      enabled: false,
      downPayment: 0,
      durationMonths: 12,
      interestMethod: "flat",
      interestRateAnnual: 12,
      knownMonthlyPayment: 0,
      adminFee: 0,
      serviceFee: 0,
      insuranceFee: 0,
      balloonPayment: 0,
    },
    income: {
      takeHomeIncome: 0,
      incomeFrequency: "monthly",
      workingDaysPerWeek: 5,
      workingHoursPerDay: 8,
      monthlyEssentialExpenses: 0,
      existingSavings: 0,
      monthlySavingsAllocation: 0,
      persistIncome: false,
    },
    energy: {
      enabled: false,
      watts: 65,
      hoursPerDay: 6,
      daysPerMonth: 26,
      pricePerKwh: 1444,
      standbyWatts: 1,
    },
    transport: {
      enabled: false,
      distancePerTripKm: 12,
      tripsPerWeek: 10,
      fuelEfficiencyKmPerUnit: 45,
      fuelPricePerUnit: 10000,
      alternativeCostPerTrip: 25000,
    },
    opportunity: {
      enabled: false,
      annualReturnRate: 6,
      compoundingPerYear: 12,
    },
    createdAt: now,
    updatedAt: now,
  };
}

export interface ExampleScenarioEntry {
  id: string;
  label: string;
  note: string;
  build: () => CostScenario;
}

export const ILLUSTRATIVE_EXAMPLES: readonly ExampleScenarioEntry[] = [
  {
    id: "ex-smartphone",
    label: "Smartphone (Illustrative)",
    note: "Illustrative 3-year smartphone ownership with accessories, battery, and resale.",
    build: () => {
      const base = createDefaultScenario("Flagship Smartphone (Illustrative)");
      return {
        ...base,
        category: "smartphone",
        currency: "IDR",
        purchasePrice: 15_000_000,
        durationMonths: 36,
        resaleValue: 4_500_000,
        usage: { quantity: 1, unit: "day" },
        costItems: [
          {
            id: "i1",
            name: "Case & Screen Protector",
            category: "accessories",
            amount: 450_000,
            frequency: "one-time",
            startMonth: 1,
          },
          {
            id: "i2",
            name: "Fast Charger & Cable",
            category: "accessories",
            amount: 350_000,
            frequency: "one-time",
            startMonth: 1,
          },
          {
            id: "i3",
            name: "Battery Replacement (Year 2)",
            category: "maintenance",
            amount: 900_000,
            frequency: "one-time",
            startMonth: 24,
          },
          {
            id: "i4",
            name: "Cloud Backup Storage",
            category: "subscription",
            amount: 45_000,
            frequency: "monthly",
          },
        ],
      };
    },
  },
  {
    id: "ex-laptop",
    label: "Work Laptop (Illustrative)",
    note: "Illustrative 4-year laptop ownership with software and care.",
    build: () => {
      const base = createDefaultScenario("Work Laptop (Illustrative)");
      return {
        ...base,
        category: "laptop",
        currency: "IDR",
        purchasePrice: 18_500_000,
        durationMonths: 48,
        resaleValue: 6_000_000,
        usage: { quantity: 5, unit: "week" },
        costItems: [
          {
            id: "l1",
            name: "Sleeve, Hub & Stand",
            category: "accessories",
            amount: 850_000,
            frequency: "one-time",
            startMonth: 1,
          },
          {
            id: "l2",
            name: "Thermal Paste & Cleaning",
            category: "maintenance",
            amount: 300_000,
            frequency: "annual",
          },
          {
            id: "l3",
            name: "Productivity Suite",
            category: "subscription",
            amount: 120_000,
            frequency: "monthly",
          },
        ],
        energy: {
          enabled: true,
          watts: 50,
          hoursPerDay: 7,
          daysPerMonth: 22,
          pricePerKwh: 1444,
          standbyWatts: 1,
        },
      };
    },
  },
  {
    id: "ex-coffee",
    label: "Coffee Machine (Illustrative)",
    note: "Illustrative home espresso setup with beans, milk, and cleaning.",
    build: () => {
      const base = createDefaultScenario("Home Espresso Machine (Illustrative)");
      return {
        ...base,
        category: "coffee-machine",
        currency: "IDR",
        purchasePrice: 4_500_000,
        durationMonths: 36,
        resaleValue: 1_200_000,
        usage: { quantity: 2, unit: "day" },
        costItems: [
          {
            id: "c1",
            name: "Coffee Beans & Milk",
            category: "consumables",
            amount: 350_000,
            frequency: "monthly",
          },
          {
            id: "c2",
            name: "Descaler & Filters",
            category: "maintenance",
            amount: 150_000,
            frequency: "quarterly",
          },
        ],
      };
    },
  },
  {
    id: "ex-motorcycle",
    label: "Commuter Motorcycle (Illustrative)",
    note: "Illustrative 5-year motorcycle ownership with fuel, tax, and service.",
    build: () => {
      const base = createDefaultScenario("Commuter Motorcycle (Illustrative)");
      return {
        ...base,
        category: "motorcycle",
        currency: "IDR",
        purchasePrice: 22_000_000,
        durationMonths: 60,
        resaleValue: 11_000_000,
        usage: { quantity: 10, unit: "week" },
        costItems: [
          {
            id: "m1",
            name: "Annual Tax (PKB)",
            category: "one-time",
            amount: 380_000,
            frequency: "annual",
          },
          {
            id: "m2",
            name: "Routine Service & Oil",
            category: "maintenance",
            amount: 180_000,
            frequency: "quarterly",
          },
          {
            id: "m3",
            name: "Tires & Brakes",
            category: "maintenance",
            amount: 650_000,
            frequency: "annual",
            startMonth: 18,
          },
        ],
        transport: {
          enabled: true,
          distancePerTripKm: 12,
          tripsPerWeek: 10,
          fuelEfficiencyKmPerUnit: 45,
          fuelPricePerUnit: 10000,
          alternativeCostPerTrip: 25000,
        },
      };
    },
  },
];

export const DEFAULT_SUBSCRIPTIONS: SubscriptionEntry[] = [
  {
    id: "sub-1",
    name: "Streaming Video",
    category: "Entertainment",
    price: 120_000,
    billing: "monthly",
    annualIncreasePct: 5,
    usesPerMonth: 12,
    enabled: true,
  },
  {
    id: "sub-2",
    name: "Music Streaming",
    category: "Entertainment",
    price: 55_000,
    billing: "monthly",
    annualIncreasePct: 0,
    usesPerMonth: 25,
    enabled: true,
  },
  {
    id: "sub-3",
    name: "Cloud Storage",
    category: "Productivity",
    price: 320_000,
    billing: "annual",
    annualIncreasePct: 0,
    usesPerMonth: 30,
    enabled: true,
  },
  {
    id: "sub-4",
    name: "AI Assistant Pro",
    category: "AI & Dev Tools",
    price: 320_000,
    billing: "monthly",
    annualIncreasePct: 0,
    usesPerMonth: 40,
    enabled: false,
  },
];
