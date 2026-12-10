const dayMs = 86_400_000;
export const firstDay = "2000-01-01";
export const lastDay = "2100-12-31";

export function ordinal(date: string) {
  return Date.parse(date + "T00:00:00Z") / dayMs;
}

export function dayKey(day: number) {
  return new Date(day * dayMs).toISOString().slice(0, 10);
}

export function validDay(value: string) {
  return (
    /^\d{4}-\d{2}-\d{2}$/.test(value) &&
    value >= firstDay &&
    value <= lastDay &&
    Number.isFinite(ordinal(value)) &&
    dayKey(ordinal(value)) === value
  );
}

export function trackingDay(zone = "", instant = new Date()) {
  const parts = new Intl.DateTimeFormat("en", {
    timeZone: zone || undefined,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(instant);
  const values = Object.fromEntries(parts.map(({ type, value }) => [type, value]));
  return [values.year, values.month, values.day].join("-");
}

export function validZone(zone: string) {
  if (!zone) return true;
  try {
    new Intl.DateTimeFormat("en", { timeZone: zone });
    return true;
  } catch {
    return false;
  }
}

export const weekday = (day: number) => (((day + 4) % 7) + 7) % 7;
export const weekStart = (day: number, startsOn: number) =>
  day - ((weekday(day) - startsOn + 7) % 7);

export function monthStart(day: number, offset = 0) {
  const value = new Date(day * dayMs);
  value.setUTCDate(1);
  value.setUTCMonth(value.getUTCMonth() + offset);
  return value.getTime() / dayMs;
}

export function displayDate(
  day: string,
  locale: string,
  options: Intl.DateTimeFormatOptions
) {
  return new Intl.DateTimeFormat(locale, { ...options, timeZone: "UTC" }).format(
    ordinal(day) * dayMs
  );
}
