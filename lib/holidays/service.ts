import { Temporal } from "@js-temporal/polyfill";
import { createHolidayCache } from "./cache.ts";
import { parseDate, validateDayOffset } from "./date-utils.ts";
import {
  HolidayDataError,
  type Cached,
  type HolidayLocation,
  type HolidayProvider,
  type HolidayQuery,
  type HolidayYear,
} from "./types.ts";
import {
  addWorkingDays,
  countWorkingDays,
  findWorkingDate,
  type WorkingDayOptions,
} from "./working-days.ts";

type Calendar = Cached<HolidayYear>;

function collect(calendars: Calendar[]) {
  return {
    holidays: calendars.flatMap(({ data }) => data.holidays),
    sources: [
      ...new Map(calendars.map(({ data }) => [data.source.url, data.source])).values(),
    ],
    staleSince: calendars.reduce<number | undefined>(
      (oldest, entry) =>
        entry.freshness === "stale"
          ? Math.min(oldest ?? entry.checkedAt, entry.checkedAt)
          : oldest,
      undefined
    ),
  };
}

export function createHolidayService(
  provider: HolidayProvider,
  cacheOptions?: Parameters<typeof createHolidayCache>[0]
) {
  const read = createHolidayCache(cacheOptions);
  const getSupportedCountries = () =>
    read("countries", () => provider.getSupportedCountries());
  const getSubdivisions = (countryCode: string) =>
    read(`subdivisions:${countryCode}`, () => provider.getSubdivisions(countryCode));

  async function getHolidays(query: HolidayQuery) {
    const key = JSON.stringify([
      query.countryCode,
      query.subdivisionCode ?? "",
      query.year,
    ]);
    return read(key, async () => {
      try {
        return await provider.getHolidays(query);
      } catch (error) {
        if (error instanceof HolidayDataError) throw error;
        throw new HolidayDataError("unavailable", query.year);
      }
    });
  }

  async function getHolidaysForDateRange({
    start,
    end,
    ...location
  }: HolidayLocation & { start: string; end: string }) {
    const first = parseDate(start <= end ? start : end);
    const last = parseDate(start <= end ? end : start);
    const { data: countries } = await getSupportedCountries();
    const country = countries.find(({ code }) => code === location.countryCode);
    if (!country) throw new HolidayDataError("unsupported-country");
    if (first.year < country.firstYear)
      throw new HolidayDataError("unsupported-year", first.year);
    if (last.year > country.lastYear)
      throw new HolidayDataError("unsupported-year", last.year);
    if (location.subdivisionCode) {
      const { data: subdivisions } = await getSubdivisions(location.countryCode);
      if (!subdivisions.some(({ code }) => code === location.subdivisionCode)) {
        throw new HolidayDataError("unsupported-subdivision");
      }
    }
    const years = Array.from(
      { length: last.year - first.year + 1 },
      (_, i) => first.year + i
    );
    const result = collect(
      await Promise.all(years.map((year) => getHolidays({ ...location, year })))
    );
    return {
      ...result,
      holidays: result.holidays.filter(
        ({ date }) => date >= first.toString() && date <= last.toString()
      ),
    };
  }

  async function shiftWorkingDate(
    start: string,
    amount: number,
    options: WorkingDayOptions,
    location: HolidayLocation,
    signal?: AbortSignal
  ) {
    validateDayOffset(amount);
    const base = parseDate(start);
    if (!amount || (!options.excludePublicHolidays && !options.excludeCollectiveLeave)) {
      return { date: addWorkingDays(start, amount, options), ...collect([]) };
    }
    const direction = Math.sign(amount);
    let date = base.add({ days: direction });
    let remaining = Math.abs(amount);
    const calendars: Calendar[] = [];
    while (date.year >= 1 && date.year <= 9999) {
      signal?.throwIfAborted();
      const calendar = await getHolidays({ ...location, year: date.year });
      signal?.throwIfAborted();
      calendars.push(calendar);
      const segmentOptions = { ...options, holidays: calendar.data.holidays };
      const boundary = Temporal.PlainDate.from({
        year: date.year,
        month: direction > 0 ? 12 : 1,
        day: direction > 0 ? 31 : 1,
      });
      const count = Math.abs(
        countWorkingDays(date.toString(), boundary.toString(), {
          ...segmentOptions,
          includeStart: true,
          includeEnd: true,
        }).businessDays
      );
      if (remaining <= count) {
        return {
          date: findWorkingDate(date, boundary, direction, remaining, segmentOptions),
          ...collect(calendars),
        };
      }
      remaining -= count;
      date = boundary.add({ days: direction });
    }
    throw new RangeError("The result must be between years 0001 and 9999.");
  }

  return {
    getSupportedCountries,
    getSubdivisions,
    getHolidays,
    getHolidaysForDateRange,
    shiftWorkingDate,
  };
}
