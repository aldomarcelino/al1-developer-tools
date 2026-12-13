import { Temporal } from "@js-temporal/polyfill";

export function parseDate(value: string) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) throw new Error("Choose a complete date.");
  const date = Temporal.PlainDate.from(value, { overflow: "reject" });
  if (date.year < 1 || date.year > 9999)
    throw new Error("Use dates from year 0001 to 9999.");
  return date;
}

export function validateDayOffset(days: number) {
  if (!Number.isSafeInteger(days) || Math.abs(days) > 100_000)
    throw new Error("Enter a whole number of days from −100,000 to 100,000.");
}
