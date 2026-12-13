import { createHolidayService } from "./service.ts";
import {
  HolidayDataError,
  holidayErrorCodes,
  type HolidayCountry,
  type HolidayErrorCode,
  type HolidaySubdivision,
  type HolidayYear,
} from "./types.ts";

async function request<T>(
  parameters: Record<string, string>,
  validate: (value: unknown) => boolean
): Promise<T> {
  try {
    const query = new URLSearchParams(parameters);
    const response = await fetch(`/api/holidays?${query}`, {
      signal: AbortSignal.timeout(10_000),
    });
    const data: unknown = await response.json().catch(() => undefined);
    if (!response.ok) {
      const code = (data as { error?: HolidayErrorCode } | null)?.error;
      throw new HolidayDataError(
        code && holidayErrorCodes.includes(code) ? code : "unavailable",
        parameters.year ? Number(parameters.year) : undefined
      );
    }
    if (!validate(data))
      throw new HolidayDataError(
        "incomplete",
        parameters.year ? Number(parameters.year) : undefined
      );
    return data as T;
  } catch (error) {
    if (error instanceof HolidayDataError) throw error;
    throw new HolidayDataError(
      "unavailable",
      parameters.year ? Number(parameters.year) : undefined
    );
  }
}

function object(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null;
}

function option(value: unknown): value is Record<string, unknown> {
  return (
    object(value) && typeof value.code === "string" && typeof value.name === "string"
  );
}

export const {
  getSupportedCountries,
  getSubdivisions,
  getHolidays,
  getHolidaysForDateRange,
  shiftWorkingDate,
} = createHolidayService({
  getSupportedCountries: () =>
    request<HolidayCountry[]>(
      {},
      (data) =>
        Array.isArray(data) &&
        data.length > 0 &&
        data.every(
          (entry: unknown) =>
            option(entry) &&
            Number.isInteger(entry.firstYear) &&
            Number.isInteger(entry.lastYear) &&
            typeof entry.collectiveLeave === "boolean"
        )
    ),
  getSubdivisions: (country) =>
    request<HolidaySubdivision[]>(
      { country },
      (data) => Array.isArray(data) && data.every(option)
    ),
  getHolidays: ({ countryCode, subdivisionCode, year }) =>
    request<HolidayYear>(
      {
        country: countryCode,
        year: String(year),
        ...(subdivisionCode ? { subdivision: subdivisionCode } : {}),
      },
      (data) =>
        object(data) &&
        Array.isArray(data.holidays) &&
        data.holidays.length > 0 &&
        data.holidays.every(
          (entry: unknown) =>
            object(entry) &&
            typeof entry.date === "string" &&
            new RegExp(`^${year}-\\d{2}-\\d{2}$`).test(entry.date) &&
            typeof entry.name === "string" &&
            typeof entry.id === "string" &&
            ["public", "regional", "collective-leave", "observance", "other"].includes(
              String(entry.type)
            ) &&
            entry.countryCode === countryCode &&
            typeof entry.nationwide === "boolean" &&
            typeof entry.source === "string"
        ) &&
        object(data.source) &&
        typeof data.source.name === "string" &&
        typeof data.source.url === "string" &&
        data.source.url.startsWith("https://") &&
        (data.source.kind === "official" || data.source.kind === "rules")
    ),
});
