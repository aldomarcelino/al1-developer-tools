import { createDefaultScenario } from "./presets.ts";
import type { CostScenario } from "./types.ts";

export const REAL_COST_STORAGE_KEY = "ramupod-real-cost-v1";

export interface RealCostStore {
  version: 1;
  activeId: string;
  scenarios: CostScenario[];
}

function stripSensitiveIncomeIfUnopted(scenario: CostScenario): CostScenario {
  if (scenario.income.persistIncome) return scenario;
  return {
    ...scenario,
    income: {
      ...scenario.income,
      takeHomeIncome: 0,
      monthlyEssentialExpenses: 0,
      existingSavings: 0,
      monthlySavingsAllocation: 0,
    },
  };
}

export function loadRealCostStore(): RealCostStore {
  if (typeof window === "undefined") {
    const def = createDefaultScenario();
    return { version: 1, activeId: def.id, scenarios: [def] };
  }

  try {
    const raw = localStorage.getItem(REAL_COST_STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<RealCostStore>;
      if (Array.isArray(parsed.scenarios) && parsed.scenarios.length > 0) {
        const activeId = parsed.scenarios.some((s) => s.id === parsed.activeId)
          ? String(parsed.activeId)
          : parsed.scenarios[0].id;
        return { version: 1, activeId, scenarios: parsed.scenarios };
      }
    }
  } catch {
    // Ignore malformed storage
  }

  const def = createDefaultScenario();
  return { version: 1, activeId: def.id, scenarios: [def] };
}

export function saveRealCostStore(store: RealCostStore): boolean {
  if (typeof window === "undefined") return false;
  try {
    const sanitized: RealCostStore = {
      ...store,
      scenarios: store.scenarios.map(stripSensitiveIncomeIfUnopted),
    };
    localStorage.setItem(REAL_COST_STORAGE_KEY, JSON.stringify(sanitized));
    return true;
  } catch {
    return false;
  }
}

export function clearRealCostStore(): void {
  if (typeof window === "undefined") return;
  try {
    localStorage.removeItem(REAL_COST_STORAGE_KEY);
  } catch {
    // Ignore
  }
}

export function parseRealCostBackupJson(jsonText: string): {
  scenarios: CostScenario[];
  error?: string;
} {
  try {
    const parsed = JSON.parse(jsonText) as unknown;
    const list = Array.isArray(parsed)
      ? parsed
      : parsed && typeof parsed === "object" && "scenarios" in parsed
        ? (parsed as { scenarios: unknown[] }).scenarios
        : [parsed];

    const valid = list.filter(
      (item): item is CostScenario =>
        Boolean(
          item &&
            typeof item === "object" &&
            "id" in item &&
            "name" in item &&
            "purchasePrice" in item &&
            "durationMonths" in item
        )
    );

    if (valid.length === 0) {
      return { scenarios: [], error: "No valid Real Cost scenarios found in JSON." };
    }
    return { scenarios: valid };
  } catch {
    return { scenarios: [], error: "Invalid JSON backup file." };
  }
}
