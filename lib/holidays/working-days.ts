import { Temporal } from "@js-temporal/polyfill";
import { parseDate, validateDayOffset } from "./date-utils.ts";
import { HolidayDataError, type Holiday } from "./types.ts";

export const DEFAULT_WORKING_WEEKDAYS = [1, 2, 3, 4, 5] as const;
export type ExclusionReason = "weekend" | "public" | "collective-leave";

export interface WorkingDayOptions {
  workingWeekdays?: readonly number[];
  excludeWeekends?: boolean;
  excludePublicHolidays?: boolean;
  excludeCollectiveLeave?: boolean;
  /** Supply all applicable years when enabling holiday exclusions. */
  holidays?: readonly Holiday[];
}

export interface RangeOptions extends WorkingDayOptions {
  includeStart?: boolean;
  includeEnd?: boolean;
}

export interface ExcludedDate {
  date: string;
  weekday: number;
  reason: ExclusionReason;
  holidays: Holiday[];
}

const { compare } = Temporal.PlainDate;

function schedule(options: WorkingDayOptions, requireCoverage = true) {
  if (
    requireCoverage &&
    !options.holidays &&
    (options.excludePublicHolidays || options.excludeCollectiveLeave)
  ) {
    throw new HolidayDataError("incomplete");
  }
  const weekdays = new Set(options.workingWeekdays ?? DEFAULT_WORKING_WEEKDAYS);
  if ([...weekdays].some((day) => !Number.isInteger(day) || day < 1 || day > 7)) {
    throw new RangeError("Use ISO weekdays from 1 to 7.");
  }
  if (!weekdays.size && options.excludeWeekends !== false) {
    throw new RangeError("Choose at least one working weekday.");
  }
  const byDate = new Map<string, Holiday[]>();
  for (const holiday of options.holidays ?? []) {
    const events = byDate.get(holiday.date);
    if (events) events.push(holiday);
    else byDate.set(holiday.date, [holiday]);
  }
  return { weekdays, byDate };
}

function publicHoliday(holiday: Holiday) {
  return holiday.type === "public" || holiday.type === "regional";
}

export function isPublicHoliday(
  date: string,
  { holidays }: { holidays: readonly Holiday[] }
) {
  const value = parseDate(date).toString();
  return holidays.some((holiday) => holiday.date === value && publicHoliday(holiday));
}

function holidayReason(holidays: Holiday[], options: WorkingDayOptions) {
  if (options.excludePublicHolidays && holidays.some(publicHoliday)) return "public";
  if (
    options.excludeCollectiveLeave &&
    holidays.some((holiday) => holiday.type === "collective-leave")
  ) {
    return "collective-leave";
  }
}

export function isWorkingDay(date: string, options: WorkingDayOptions = {}) {
  const day = parseDate(date);
  const { weekdays, byDate } = schedule(options);
  return (
    (options.excludeWeekends === false || weekdays.has(day.dayOfWeek)) &&
    !holidayReason(byDate.get(date) ?? [], options)
  );
}

export function getRangeBounds(
  start: string,
  end: string,
  options: Pick<RangeOptions, "includeStart" | "includeEnd">
) {
  const a = parseDate(start);
  const b = parseDate(end);
  const reverse = compare(a, b) > 0;
  const includeStart = options.includeStart ?? reverse;
  const includeEnd = options.includeEnd ?? !reverse;
  const first = reverse
    ? b.add({ days: includeEnd ? 0 : 1 })
    : a.add({ days: includeStart ? 0 : 1 });
  const last = reverse
    ? a.subtract({ days: includeStart ? 0 : 1 })
    : b.subtract({ days: includeEnd ? 0 : 1 });
  return { first, last, direction: reverse ? -1 : 1 };
}

export function countWorkingDays(start: string, end: string, options: RangeOptions = {}) {
  const { first, last, direction } = getRangeBounds(start, end, options);
  const length = Math.max(0, first.until(last, { largestUnit: "day" }).days + 1);
  const { weekdays, byDate } = schedule(options, length > 0);
  let scheduled = Math.floor(length / 7) * weekdays.size;
  for (let i = 0; i < length % 7; i++) {
    if (weekdays.has(((first.dayOfWeek - 1 + i) % 7) + 1)) scheduled++;
  }

  const weekends = length - scheduled;
  const excludedWeekends = options.excludeWeekends === false ? 0 : weekends;
  let publicHolidayDays = 0;
  let collectiveLeaveDays = 0;
  let excludedPublicHolidays = 0;
  let excludedCollectiveLeave = 0;

  for (const [date, events] of byDate) {
    const day = parseDate(date);
    if (compare(day, first) < 0 || compare(day, last) > 0) continue;
    if (events.some(publicHoliday)) publicHolidayDays++;
    if (events.some((holiday) => holiday.type === "collective-leave"))
      collectiveLeaveDays++;
    if (!weekdays.has(day.dayOfWeek) && options.excludeWeekends !== false) continue;
    const reason = holidayReason(events, options);
    if (reason === "public") excludedPublicHolidays++;
    if (reason === "collective-leave") excludedCollectiveLeave++;
  }

  const signed = (days: number) => (days === 0 ? 0 : direction * days);
  return {
    days: signed(length),
    weeks: Math.floor(length / 7),
    remainder: length % 7,
    weekendDays: signed(weekends),
    publicHolidayDays: signed(publicHolidayDays),
    collectiveLeaveDays: signed(collectiveLeaveDays),
    excludedWeekends: signed(excludedWeekends),
    excludedPublicHolidays: signed(excludedPublicHolidays),
    excludedCollectiveLeave: signed(excludedCollectiveLeave),
    businessDays: signed(
      length - excludedWeekends - excludedPublicHolidays - excludedCollectiveLeave
    ),
  };
}

export function* listExcludedDates(
  start: string,
  end: string,
  options: RangeOptions = {}
): Generator<ExcludedDate> {
  const { first, last } = getRangeBounds(start, end, options);
  if (compare(first, last) > 0) return;
  const { weekdays, byDate } = schedule(options);
  for (let day = first; compare(day, last) <= 0; day = day.add({ days: 1 })) {
    const date = day.toString();
    const holidays = byDate.get(date) ?? [];
    const reason =
      options.excludeWeekends !== false && !weekdays.has(day.dayOfWeek)
        ? "weekend"
        : holidayReason(holidays, options);
    if (reason) yield { date, weekday: day.dayOfWeek, reason, holidays };
  }
}

/** Find the offset within a known calendar interval, including both interval endpoints. */
export function findWorkingDate(
  first: Temporal.PlainDate,
  last: Temporal.PlainDate,
  direction: number,
  amount: number,
  options: WorkingDayOptions
) {
  let low = 0;
  let high = Math.abs(first.until(last).days);
  while (low < high) {
    const middle = Math.floor((low + high) / 2);
    const date = first.add({ days: direction * middle }).toString();
    const count = countWorkingDays(first.toString(), date, {
      ...options,
      includeStart: true,
      includeEnd: true,
    });
    if (Math.abs(count.businessDays) < amount) low = middle + 1;
    else high = middle;
  }
  return first.add({ days: direction * low }).toString();
}

export function addWorkingDays(
  start: string,
  amount: number,
  options: WorkingDayOptions = {}
) {
  validateDayOffset(amount);
  const date = parseDate(start);
  if (!amount) return start;
  const direction = Math.sign(amount);
  const first = date.add({ days: direction });
  const last = parseDate(direction > 0 ? "9999-12-31" : "0001-01-01");
  if (
    first.year < 1 ||
    first.year > 9999 ||
    Math.abs(
      countWorkingDays(first.toString(), last.toString(), {
        ...options,
        includeStart: true,
        includeEnd: true,
      }).businessDays
    ) < Math.abs(amount)
  ) {
    throw new RangeError("The result must be between years 0001 and 9999.");
  }
  return findWorkingDate(first, last, direction, Math.abs(amount), options);
}

export function subtractWorkingDays(
  start: string,
  amount: number,
  options: WorkingDayOptions = {}
) {
  return addWorkingDays(start, -amount, options);
}
