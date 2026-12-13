import Holidays from "date-holidays";
import { parseDate } from "../date-utils.ts";
import {
  HolidayDataError,
  type Holiday,
  type HolidayProvider,
  type HolidayQuery,
  type HolidaySubdivision,
  type HolidayYear,
} from "../types.ts";
import { indonesiaHolidays, indonesiaYears } from "./indonesia.ts";

const catalog = new Holidays();
const names = catalog.getCountries("en");
const firstYear = 2020;
const lastYear = 2027;
const source = {
  name: "date-holidays contributors (CC BY-SA 4.0)",
  url: "https://github.com/commenthol/date-holidays",
  kind: "rules",
} as const;

function checkCountry(countryCode: string) {
  if (countryCode !== "ID" && !Object.hasOwn(names, countryCode)) {
    throw new HolidayDataError("unsupported-country");
  }
}

function subdivisions(countryCode: string): HolidaySubdivision[] {
  if (countryCode === "ID") return [];
  return Object.entries(catalog.getStates(countryCode, "en") ?? {}).flatMap(
    ([state, name]) => {
      const code = `${countryCode}-${state}`;
      const regions = Object.entries(catalog.getRegions(countryCode, state, "en") ?? {});
      return [
        { code, name },
        ...regions.map(([region, label]) => ({
          code: `${code}-${region}`,
          name: `${name} · ${label}`,
        })),
      ];
    }
  );
}

function libraryHolidays(
  country: string,
  state: string | undefined,
  region: string | undefined,
  year: number,
  language?: string
) {
  const calendar = new Holidays({ country, state, region });
  const records = new Map<string, { date: string; name: string }>();
  // Observed occurrences can fall in the preceding or following civil year.
  for (const ruleYear of [year - 1, year, year + 1]) {
    for (const holiday of calendar.getHolidays(ruleYear, language)) {
      if (holiday.type !== "public") continue;
      const durationHours = (holiday.end.getTime() - holiday.start.getTime()) / 3_600_000;
      if (
        !Number.isFinite(durationHours) ||
        durationHours > 366 * 24 ||
        !holiday.name.trim() ||
        !holiday.rule
      ) {
        throw new HolidayDataError("incomplete", year);
      }
      if (durationHours < 23 || holiday.date.slice(11, 19) !== "00:00:00") continue;
      const first = parseDate(holiday.date.slice(0, 10));
      // Local midnight-to-midnight dates can vary by an hour over DST.
      for (let offset = 0; offset < Math.round(durationHours / 24); offset++) {
        const day = first.add({ days: offset });
        if (day.year !== year) continue;
        const date = day.toString();
        records.set(`${date}:${holiday.rule}`, { date, name: holiday.name });
      }
    }
  }
  return records;
}

export const bundledHolidayProvider: HolidayProvider = {
  async getSupportedCountries() {
    return Object.entries({ ...names, ID: "Indonesia" }).map(([code, name]) => ({
      code,
      name,
      firstYear: code === "ID" ? indonesiaYears[0] : firstYear,
      lastYear: code === "ID" ? indonesiaYears[indonesiaYears.length - 1] : lastYear,
      collectiveLeave: code === "ID",
    }));
  },
  async getSubdivisions(countryCode) {
    checkCountry(countryCode);
    return subdivisions(countryCode);
  },
  async getHolidays({
    countryCode,
    subdivisionCode,
    year,
  }: HolidayQuery): Promise<HolidayYear> {
    checkCountry(countryCode);
    if (
      subdivisionCode &&
      !subdivisions(countryCode).some(({ code }) => code === subdivisionCode)
    ) {
      throw new HolidayDataError("unsupported-subdivision", year);
    }
    if (!Number.isInteger(year)) throw new HolidayDataError("unsupported-year", year);
    if (countryCode === "ID") {
      const calendar = indonesiaHolidays(year);
      if (!calendar) throw new HolidayDataError("unsupported-year", year);
      return calendar;
    }
    if (year < firstYear || year > lastYear)
      throw new HolidayDataError("unsupported-year", year);

    const [, state, region] = subdivisionCode?.split("-") ?? [];
    const national = subdivisionCode
      ? libraryHolidays(countryCode, undefined, undefined, year, "en")
      : undefined;
    const selected = libraryHolidays(countryCode, state, region, year, "en");
    const local = libraryHolidays(countryCode, state, region, year);
    if (selected.size === 0) throw new HolidayDataError("incomplete", year);
    return {
      holidays: [...selected]
        .map(([key, holiday]): Holiday => {
          const nationwide = !national || national.has(key);
          const localName = local.get(key)?.name;
          return {
            ...holiday,
            id: `${countryCode}:${key}`,
            ...(localName && localName !== holiday.name ? { localName } : {}),
            countryCode,
            subdivisionCodes:
              !nationwide && subdivisionCode ? [subdivisionCode] : undefined,
            type: nationwide ? "public" : "regional",
            nationwide,
            source: source.url,
          };
        })
        .sort((a, b) => a.date.localeCompare(b.date)),
      source,
    };
  },
};
