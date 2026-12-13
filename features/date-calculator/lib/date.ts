import { parseDate, validateDayOffset } from "../../../lib/holidays/date-utils.ts";

import { countWorkingDays } from "../../../lib/holidays/working-days.ts";

export { parseDate };

/** Count weekdays after the earlier date, through the later date; reverse is negative. */
export function dateDifference(start: string, end: string, includeBoth = false) {
  const { days, businessDays, weekendDays, weeks, remainder } = countWorkingDays(
    start,
    end,
    includeBoth ? { includeStart: true, includeEnd: true } : {}
  );
  return { days, businessDays, weekendDays, weeks, remainder };
}

export function shiftDate(start: string, days: number): string {
  validateDayOffset(days);
  const result = parseDate(start).add({ days });
  if (result.year < 1 || result.year > 9999)
    throw new Error("The result must be between years 0001 and 9999.");
  return result.toString();
}
