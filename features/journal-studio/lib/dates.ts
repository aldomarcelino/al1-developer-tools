import { Temporal } from "@js-temporal/polyfill";
import type { Locale } from "../../../lib/i18n/config.ts";

export type GreetingPeriod = "morning" | "afternoon" | "evening" | "night";

const DATE_KEY_RE = /^(\d{4})-(\d{2})-(\d{2})$/;
const TIME_KEY_RE = /^(\d{2}):(\d{2})$/;

export function todayDateKey(): string {
  return Temporal.Now.plainDateISO().toString();
}

export function currentTimeKey(): string {
  const now = Temporal.Now.plainTimeISO();
  return `${String(now.hour).padStart(2, "0")}:${String(now.minute).padStart(2, "0")}`;
}

export function getGreetingPeriod(hour?: number): GreetingPeriod {
  const h = hour ?? Temporal.Now.plainTimeISO().hour;
  if (h >= 5 && h < 12) return "morning";
  if (h >= 12 && h < 17) return "afternoon";
  if (h >= 17 && h < 22) return "evening";
  return "night";
}

export function isValidDateKey(value: unknown): value is string {
  if (typeof value !== "string") return false;
  const match = DATE_KEY_RE.exec(value);
  if (!match) return false;
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  try {
    const pd = Temporal.PlainDate.from({ year, month, day }, { overflow: "reject" });
    return pd.year === year && pd.month === month && pd.day === day;
  } catch {
    return false;
  }
}

export function isValidTimeKey(value: unknown): value is string {
  if (typeof value !== "string") return false;
  const match = TIME_KEY_RE.exec(value);
  if (!match) return false;
  const hour = Number(match[1]);
  const minute = Number(match[2]);
  return hour >= 0 && hour <= 23 && minute >= 0 && minute <= 59;
}

export function parsePlainDate(dateKey: string): Temporal.PlainDate {
  return Temporal.PlainDate.from(dateKey);
}

export function isLeapYear(year: number): boolean {
  return Temporal.PlainDate.from({ year, month: 1, day: 1 }).inLeapYear;
}

export function daysInMonth(year: number, month: number): number {
  return Temporal.PlainYearMonth.from({ year, month }).daysInMonth;
}

export function makeDateKey(year: number, month: number, day: number): string | null {
  try {
    const pd = Temporal.PlainDate.from({ year, month, day }, { overflow: "reject" });
    return pd.toString();
  } catch {
    return null;
  }
}

export function addDaysToKey(dateKey: string, delta: number): string {
  return parsePlainDate(dateKey).add({ days: delta }).toString();
}

export function compareDateKeys(a: string, b: string): number {
  return Temporal.PlainDate.compare(parsePlainDate(a), parsePlainDate(b));
}

export function daysBetweenKeys(startKey: string, endKey: string): number {
  const start = parsePlainDate(startKey);
  const end = parsePlainDate(endKey);
  return start.until(end, { largestUnit: "days" }).days;
}

export function monthKeyFromDate(dateKey: string): string {
  return dateKey.slice(0, 7);
}

export function shiftYearMonth(
  year: number,
  month: number,
  deltaMonths: number
): { year: number; month: number } {
  const ym = Temporal.PlainYearMonth.from({ year, month }).add({
    months: deltaMonths,
  });
  return { year: ym.year, month: ym.month };
}

export interface CalendarCell {
  dateKey: string;
  day: number;
  inCurrentMonth: boolean;
}

/**
 * Generates a 6-week (42-cell) or 5-week (35-cell) local calendar grid for a month
 * without any UTC timezone conversion drift.
 */
export function buildMonthGrid(
  year: number,
  month: number,
  weekStartsOn: 0 | 1 = 1
): CalendarCell[] {
  const first = Temporal.PlainDate.from({ year, month, day: 1 });
  // Temporal dayOfWeek: 1 = Monday ... 7 = Sunday
  const jsDow = first.dayOfWeek % 7; // 0 = Sunday ... 6 = Saturday
  const leadingOffset = (jsDow - weekStartsOn + 7) % 7;
  const totalDays = first.daysInMonth;
  const totalCells = leadingOffset + totalDays <= 35 ? 35 : 42;
  const startDate = first.subtract({ days: leadingOffset });

  const cells: CalendarCell[] = [];
  for (let i = 0; i < totalCells; i++) {
    const d = startDate.add({ days: i });
    cells.push({
      dateKey: d.toString(),
      day: d.day,
      inCurrentMonth: d.year === year && d.month === month,
    });
  }
  return cells;
}

function intlLocale(locale: Locale): string {
  return locale === "id" ? "id-ID" : "en-US";
}

function plainDateToUtcNoonDate(dateKey: string): Date {
  const { year, month, day } = parsePlainDate(dateKey);
  return new Date(Date.UTC(year, month - 1, day, 12, 0, 0));
}

export function formatLongDate(dateKey: string, locale: Locale): string {
  if (!isValidDateKey(dateKey)) return dateKey;
  return new Intl.DateTimeFormat(intlLocale(locale), {
    weekday: "long",
    day: "numeric",
    month: "long",
    year: "numeric",
    timeZone: "UTC",
  }).format(plainDateToUtcNoonDate(dateKey));
}

export function formatMediumDate(dateKey: string, locale: Locale): string {
  if (!isValidDateKey(dateKey)) return dateKey;
  return new Intl.DateTimeFormat(intlLocale(locale), {
    day: "numeric",
    month: "short",
    year: "numeric",
    timeZone: "UTC",
  }).format(plainDateToUtcNoonDate(dateKey));
}

export function formatMonthYear(year: number, month: number, locale: Locale): string {
  const d = new Date(Date.UTC(year, month - 1, 15, 12, 0, 0));
  return new Intl.DateTimeFormat(intlLocale(locale), {
    month: "long",
    year: "numeric",
    timeZone: "UTC",
  }).format(d);
}

export function formatShortMonth(month: number, locale: Locale): string {
  const d = new Date(Date.UTC(2024, month - 1, 15, 12, 0, 0));
  return new Intl.DateTimeFormat(intlLocale(locale), {
    month: "short",
    timeZone: "UTC",
  }).format(d);
}

export function formatWeekdayHeaders(locale: Locale, weekStartsOn: 0 | 1 = 1): string[] {
  // 2024-01-07 is Sunday, 2024-01-08 is Monday
  const baseSundayDay = 7;
  const fmt = new Intl.DateTimeFormat(intlLocale(locale), {
    weekday: "short",
    timeZone: "UTC",
  });
  const labels: string[] = [];
  for (let i = 0; i < 7; i++) {
    const offset = (weekStartsOn + i) % 7;
    const d = new Date(Date.UTC(2024, 0, baseSundayDay + offset, 12, 0, 0));
    labels.push(fmt.format(d));
  }
  return labels;
}

export function formatMonthGroupLabel(monthKey: string, locale: Locale): string {
  const [yStr, mStr] = monthKey.split("-");
  const y = Number(yStr);
  const m = Number(mStr);
  if (!Number.isInteger(y) || !Number.isInteger(m) || m < 1 || m > 12) return monthKey;
  return formatMonthYear(y, m, locale);
}

export function getRangeStartDateKey(
  range: "7d" | "30d" | "90d" | "year" | "all",
  today = todayDateKey()
): string | null {
  const pd = parsePlainDate(today);
  switch (range) {
    case "7d":
      return pd.subtract({ days: 6 }).toString();
    case "30d":
      return pd.subtract({ days: 29 }).toString();
    case "90d":
      return pd.subtract({ days: 89 }).toString();
    case "year":
      return Temporal.PlainDate.from({ year: pd.year, month: 1, day: 1 }).toString();
    case "all":
      return null;
  }
}

export function daysSinceIso(isoString: string | null): number | null {
  if (!isoString) return null;
  const ms = Date.parse(isoString);
  if (Number.isNaN(ms)) return null;
  return Math.max(0, Math.floor((Date.now() - ms) / 86_400_000));
}
