import { Temporal } from "@js-temporal/polyfill";
import type { PlannerTask } from "./model.ts";

export function parsePlainDate(dateStr: string): Temporal.PlainDate {
  return Temporal.PlainDate.from(dateStr);
}

export function isValidDateString(dateStr: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(dateStr)) return false;
  try {
    Temporal.PlainDate.from(dateStr);
    return true;
  } catch {
    return false;
  }
}

export function todayPlainDate(timeZone?: string): string {
  try {
    if (timeZone) {
      return Temporal.Now.plainDateISO(timeZone).toString();
    }
    return Temporal.Now.plainDateISO().toString();
  } catch {
    return Temporal.Now.plainDateISO().toString();
  }
}

export function nowMinutesInZone(timeZone?: string): number {
  try {
    const time = timeZone
      ? Temporal.Now.plainTimeISO(timeZone)
      : Temporal.Now.plainTimeISO();
    return time.hour * 60 + time.minute;
  } catch {
    const now = new Date();
    return now.getHours() * 60 + now.getMinutes();
  }
}

export function addDays(dateStr: string, days: number): string {
  return Temporal.PlainDate.from(dateStr).add({ days }).toString();
}

/**
 * Adds months with overflow: "constrain" (e.g., Jan 31 + 1 month -> Feb 28/29).
 */
export function addMonths(dateStr: string, months: number): string {
  return Temporal.PlainDate.from(dateStr)
    .add({ months }, { overflow: "constrain" })
    .toString();
}

/**
 * Adds years with overflow: "constrain" (e.g., Feb 29 2024 + 1 year -> Feb 28 2025).
 */
export function addYears(dateStr: string, years: number): string {
  return Temporal.PlainDate.from(dateStr)
    .add({ years }, { overflow: "constrain" })
    .toString();
}

export function diffDays(startStr: string, endStr: string): number {
  const start = Temporal.PlainDate.from(startStr);
  const end = Temporal.PlainDate.from(endStr);
  return start.until(end, { largestUnit: "days" }).days;
}

/**
 * Returns 0 = Sunday, 1 = Monday, ..., 6 = Saturday.
 * Temporal.PlainDate.dayOfWeek uses 1 = Monday .. 7 = Sunday.
 */
export function weekdayOf(dateStr: string): number {
  const dow = Temporal.PlainDate.from(dateStr).dayOfWeek;
  return dow === 7 ? 0 : dow;
}

export function startOfWeek(dateStr: string, weekStartsOn: 0 | 1): string {
  const wd = weekdayOf(dateStr);
  const delta = (wd - weekStartsOn + 7) % 7;
  return addDays(dateStr, -delta);
}

export function weekDates(
  anchorDate: string,
  weekStartsOn: 0 | 1,
  showWeekends = true
): string[] {
  const start = startOfWeek(anchorDate, weekStartsOn);
  const all = Array.from({ length: 7 }, (_, i) => addDays(start, i));
  if (showWeekends) return all;
  return all.filter((d) => {
    const wd = weekdayOf(d);
    return wd !== 0 && wd !== 6;
  });
}

export interface MonthCell {
  date: string;
  inCurrentMonth: boolean;
  day: number;
}

export function monthGridDates(
  year: number,
  month: number,
  weekStartsOn: 0 | 1
): MonthCell[] {
  const first = Temporal.PlainDate.from({ year, month, day: 1 });
  const gridStart = startOfWeek(first.toString(), weekStartsOn);
  const cells: MonthCell[] = [];
  for (let i = 0; i < 42; i++) {
    const dStr = addDays(gridStart, i);
    const pd = Temporal.PlainDate.from(dStr);
    cells.push({
      date: dStr,
      inCurrentMonth: pd.year === year && pd.month === month,
      day: pd.day,
    });
  }
  return cells;
}

export function formatMinutes(minutes: number, format: "12h" | "24h"): string {
  const clamped = Math.max(0, Math.min(1440, Math.round(minutes)));
  const h = Math.floor(clamped / 60) % 24;
  const m = clamped % 60;
  if (format === "24h") {
    return `${String(h).padStart(2, "0")}:${String(m).padStart(2, "0")}`;
  }
  const period = h >= 12 ? "PM" : "AM";
  const h12 = h % 12 === 0 ? 12 : h % 12;
  return `${h12}:${String(m).padStart(2, "0")} ${period}`;
}

export function formatHourLabel(hour: number, format: "12h" | "24h"): string {
  const h = ((hour % 24) + 24) % 24;
  if (format === "24h") {
    return `${String(h).padStart(2, "0")}:00`;
  }
  const period = h >= 12 ? "PM" : "AM";
  const h12 = h % 12 === 0 ? 12 : h % 12;
  return `${h12} ${period}`;
}

export function formatDuration(minutes: number, locale: "en" | "id" = "en"): string {
  const mins = Math.max(0, Math.round(minutes));
  const h = Math.floor(mins / 60);
  const m = mins % 60;
  if (h === 0) return locale === "id" ? `${m} mnt` : `${m}m`;
  if (m === 0) return locale === "id" ? `${h} jam` : `${h}h`;
  return locale === "id" ? `${h}j ${m}m` : `${h}h ${m}m`;
}

export function formatDateLabel(
  dateStr: string,
  locale: "en" | "id",
  options: Intl.DateTimeFormatOptions = {
    weekday: "short",
    month: "short",
    day: "numeric",
  }
): string {
  const pd = Temporal.PlainDate.from(dateStr);
  const tag = locale === "id" ? "id-ID" : "en-US";
  return pd.toLocaleString(tag, options);
}

/**
 * Overdue is strictly a derived state, never a manually stored status.
 */
export function isOverdueTask(task: PlannerTask, todayStr: string): boolean {
  if (task.archived) return false;
  if (task.status === "completed" || task.status === "cancelled") return false;
  if (!task.dueDate) return false;
  return task.dueDate < todayStr;
}

/**
 * Checks whether a local wall-clock date+time in a given IANA time zone
 * falls in a DST gap/overlap and resolves it safely with Temporal.ZonedDateTime.
 */
export function resolveZonedDateTime(
  dateStr: string,
  minutes: number,
  timeZone: string
): {
  zoned: Temporal.ZonedDateTime;
  hasDstAmbiguity: boolean;
  resolvedMinutes: number;
} {
  const h = Math.floor(Math.max(0, Math.min(1439, minutes)) / 60);
  const m = Math.max(0, Math.min(1439, minutes)) % 60;
  const iso = `${dateStr}T${String(h).padStart(2, "0")}:${String(m).padStart(2, "0")}:00[${timeZone}]`;
  let hasDstAmbiguity = false;
  try {
    Temporal.ZonedDateTime.from(iso, { disambiguation: "reject" });
  } catch (err) {
    if (err instanceof RangeError) {
      hasDstAmbiguity = true;
    }
  }
  const zoned = Temporal.ZonedDateTime.from(iso, { disambiguation: "compatible" });
  return {
    zoned,
    hasDstAmbiguity,
    resolvedMinutes: zoned.hour * 60 + zoned.minute,
  };
}
