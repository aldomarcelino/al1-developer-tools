import { DEFAULT_WORKING_WEEKDAYS } from "../../../lib/holidays/working-days.ts";
import { rangesOverlap, validRange, type DateRange } from "./planning.ts";

export const STORAGE_KEY = "ramupod-holiday-leave-planner-v1";

export interface Preferences {
  countryCode: string;
  subdivisionCode: string;
  workingWeekdays: number[];
  collectiveLeave: boolean;
  annualBalance?: number;
}

export interface PlanSettings {
  perVacation: number;
  minimumDays: number;
  crossMonth: boolean;
  crossYear: boolean;
  blackouts: DateRange[];
  custom: boolean;
  customRange?: DateRange;
}

export const DEFAULT_PLAN_SETTINGS: PlanSettings = {
  perVacation: 3,
  minimumDays: 4,
  crossMonth: true,
  crossYear: false,
  blackouts: [],
  custom: false,
};

const planScope = /^[A-Z]{2}\|[A-Z0-9-]*\|\d{4}$/;

function isDateRange(value: unknown): value is DateRange {
  if (!value || typeof value !== "object") return false;
  const { start, end } = value as Partial<DateRange>;
  return (
    typeof start === "string" && typeof end === "string" && validRange({ start, end })
  );
}

function readSettings(value: unknown): Record<string, PlanSettings> {
  if (!value || typeof value !== "object") return {};
  const settings: Record<string, PlanSettings> = {};
  for (const [key, input] of Object.entries(value)) {
    if (!planScope.test(key) || !input || typeof input !== "object") continue;
    const customRange = isDateRange(input.customRange) ? input.customRange : undefined;
    settings[key] = {
      perVacation:
        Number.isInteger(input.perVacation) &&
        input.perVacation >= 0 &&
        input.perVacation <= 365
          ? input.perVacation
          : DEFAULT_PLAN_SETTINGS.perVacation,
      minimumDays:
        Number.isInteger(input.minimumDays) &&
        input.minimumDays >= 1 &&
        input.minimumDays <= 731
          ? input.minimumDays
          : DEFAULT_PLAN_SETTINGS.minimumDays,
      crossMonth: input.crossMonth !== false,
      crossYear: input.crossYear === true,
      blackouts: Array.isArray(input.blackouts)
        ? input.blackouts.filter(isDateRange)
        : [],
      custom: Boolean(input.custom && customRange),
      customRange,
    };
  }
  return settings;
}

export interface SavedPlanner {
  preferences: Preferences;
  plans: Record<string, DateRange[]>;
  settings?: Record<string, PlanSettings>;
}

export const DEFAULT_PREFERENCES: Preferences = {
  countryCode: "ID",
  subdivisionCode: "",
  workingWeekdays: [...DEFAULT_WORKING_WEEKDAYS],
  collectiveLeave: true,
};

export function readPlanner(storage: Pick<Storage, "getItem">): SavedPlanner {
  const fallback = { preferences: DEFAULT_PREFERENCES, plans: {} };
  try {
    const value = JSON.parse(storage.getItem(STORAGE_KEY) ?? "null");
    if (!value || typeof value !== "object") return fallback;
    const stored = value.preferences;
    const weekdays: unknown = stored?.workingWeekdays;
    const preferences = {
      countryCode:
        typeof stored?.countryCode === "string" && /^[A-Z]{2}$/.test(stored.countryCode)
          ? stored.countryCode
          : DEFAULT_PREFERENCES.countryCode,
      subdivisionCode:
        typeof stored?.subdivisionCode === "string" &&
        /^[A-Z]{2}(?:-[A-Z0-9]{1,12}){1,2}$/.test(stored.subdivisionCode)
          ? stored.subdivisionCode
          : "",
      workingWeekdays:
        Array.isArray(weekdays) &&
        weekdays.length &&
        weekdays.every((day) => Number.isInteger(day) && day >= 1 && day <= 7)
          ? [...new Set<number>(weekdays)]
          : DEFAULT_PREFERENCES.workingWeekdays,
      annualBalance:
        Number.isInteger(stored?.annualBalance) &&
        stored.annualBalance >= 0 &&
        stored.annualBalance <= 365
          ? stored.annualBalance
          : undefined,
      collectiveLeave:
        typeof stored?.collectiveLeave === "boolean"
          ? stored.collectiveLeave
          : DEFAULT_PREFERENCES.collectiveLeave,
    };
    const plans: Record<string, DateRange[]> = {};
    for (const [key, ranges] of Object.entries(value.plans ?? {})) {
      if (!planScope.test(key) || !Array.isArray(ranges)) continue;
      const plan: DateRange[] = [];
      for (const range of ranges) {
        if (isDateRange(range) && !plan.some((entry) => rangesOverlap(entry, range))) {
          plan.push({ start: range.start, end: range.end });
        }
      }
      plans[key] = plan;
    }
    return {
      preferences,
      plans,
      ...(value.settings ? { settings: readSettings(value.settings) } : {}),
    };
  } catch {
    return fallback;
  }
}

export function writePlanner(storage: Pick<Storage, "setItem">, planner: SavedPlanner) {
  try {
    storage.setItem(STORAGE_KEY, JSON.stringify(planner));
    return true;
  } catch {
    return false;
  }
}
