import assert from "node:assert/strict";
import { test } from "node:test";
import { dateDifference, shiftDate } from "../../features/date-calculator/lib/date.ts";
import { bundledHolidayProvider } from "./providers/bundled.ts";
import { createHolidayService } from "./service.ts";
import { HolidayDataError, type Holiday, type HolidayProvider } from "./types.ts";
import {
  addWorkingDays,
  countWorkingDays,
  isPublicHoliday,
  isWorkingDay,
  listExcludedDates,
  subtractWorkingDays,
} from "./working-days.ts";

const inclusive = { includeStart: true, includeEnd: true };
const indonesia = { countryCode: "ID" };
const source = {
  name: "Fixture",
  url: "https://example.test",
  kind: "official",
} as const;

function holiday(date: string, type: Holiday["type"] = "public", name = date): Holiday {
  return {
    id: `${date}-${type}-${name}`,
    date,
    name,
    countryCode: "ID",
    type,
    nationwide: true,
    source: source.url,
  };
}

function fixture(overrides: Partial<HolidayProvider> = {}): HolidayProvider {
  return {
    async getSupportedCountries() {
      return [
        {
          code: "ID",
          name: "Indonesia",
          firstYear: 2025,
          lastYear: 2027,
          collectiveLeave: true,
        },
      ];
    },
    async getSubdivisions() {
      return [];
    },
    async getHolidays({ year }) {
      return { source, holidays: [holiday(`${year}-01-01`)] };
    },
    ...overrides,
  };
}

test("legacy calendar difference, inclusivity, leap days and signed offsets", () => {
  assert.deepEqual(dateDifference("2026-10-23", "2026-10-26"), {
    days: 3,
    businessDays: 1,
    weekendDays: 2,
    weeks: 0,
    remainder: 3,
  });
  assert.deepEqual(dateDifference("2026-10-26", "2026-10-23"), {
    days: -3,
    businessDays: -1,
    weekendDays: -2,
    weeks: 0,
    remainder: 3,
  });
  assert.equal(dateDifference("2024-02-28", "2024-03-01", true).days, 3);
  assert.equal(shiftDate("2024-03-01", -1), "2024-02-29");
  assert.equal(shiftDate("2026-12-31", 1), "2027-01-01");
  assert.throws(() => shiftDate("9999-12-31", 1), /between years/);
});

test("each endpoint can be set independently and same-day ranges count at most once", () => {
  const a = "2026-12-25";
  const b = "2026-12-27";
  assert.equal(countWorkingDays(a, a).days, 0);
  assert.equal(countWorkingDays(a, a, inclusive).days, 1);
  assert.equal(
    countWorkingDays(a, b, { includeStart: true, includeEnd: false }).businessDays,
    1
  );
  assert.equal(
    countWorkingDays(b, a, { includeStart: true, includeEnd: false }).businessDays,
    0
  );
  assert.equal(
    countWorkingDays(b, a, { includeStart: false, includeEnd: false }).days,
    -1
  );
});

test("coincident holidays and weekends are deducted at most once", () => {
  const start = "2026-12-24";
  const end = "2026-12-28";
  const holidays = [
    holiday(start, "collective-leave"),
    holiday("2026-12-25"),
    holiday("2026-12-25", "regional", "Local event"),
    holiday("2026-12-25", "collective-leave"),
    holiday("2026-12-26"),
  ];
  const options = {
    ...inclusive,
    holidays,
    excludePublicHolidays: true,
    excludeCollectiveLeave: true,
  };
  const result = countWorkingDays(start, end, options);
  assert.equal(result.publicHolidayDays, 2);
  assert.equal(result.collectiveLeaveDays, 2);
  assert.equal(result.excludedWeekends, 2);
  assert.equal(result.excludedPublicHolidays, 1);
  assert.equal(result.excludedCollectiveLeave, 1);
  assert.equal(result.businessDays, 1);
  const excluded = [...listExcludedDates(start, end, options)];
  assert.deepEqual(
    excluded.map(({ reason }) => reason),
    ["collective-leave", "public", "weekend", "weekend"]
  );
  assert.equal(excluded[1].holidays.length, 3);
  assert.equal(excluded[2].holidays.length, 1);
  assert.equal(
    countWorkingDays(start, end, { ...options, excludeCollectiveLeave: false })
      .businessDays,
    2
  );
  assert.equal(
    countWorkingDays(start, end, { ...options, excludeWeekends: false }).businessDays,
    2
  );
  assert.equal(isPublicHoliday(start, options), false);
  assert.equal(isPublicHoliday("2026-12-25", options), true);
  assert.equal(isWorkingDay(start, options), false);
});

test("custom weekdays, calendar overrides and calculations across DST", () => {
  assert.equal(addWorkingDays("2026-03-06", 1), "2026-03-09");
  assert.equal(subtractWorkingDays("2026-03-09", 1), "2026-03-06");
  assert.equal(
    addWorkingDays("2026-03-06", 1, { workingWeekdays: [7, 1, 2, 3, 4] }),
    "2026-03-08"
  );
  assert.equal(addWorkingDays("2026-03-06", 1, { excludeWeekends: false }), "2026-03-07");
  assert.equal(addWorkingDays("2024-02-28", 1), "2024-02-29");
  assert.equal(addWorkingDays("2026-01-01", 0), "2026-01-01");
  assert.throws(
    () => addWorkingDays("2026-01-01", 1, { workingWeekdays: [] }),
    /working weekday/
  );
});

test("ranges load every spanned year and shifts load only the years they reach", async () => {
  const calls: number[] = [];
  const service = createHolidayService(
    fixture({
      async getHolidays({ year }) {
        calls.push(year);
        if (year === 2025) throw new HolidayDataError("unsupported-year", year);
        return { source, holidays: [holiday(`${year}-01-01`)] };
      },
    })
  );
  const options = { excludePublicHolidays: true };
  const shifted = await service.shiftWorkingDate("2027-01-01", -1, options, indonesia);
  assert.equal(shifted.date, "2026-12-31");
  assert.deepEqual(calls, [2026]);
  const forwards = await service.shiftWorkingDate("2026-12-31", 1, options, indonesia);
  assert.equal(forwards.date, "2027-01-04");
  assert.deepEqual(calls, [2026, 2027]);
  const range = await service.getHolidaysForDateRange({
    ...indonesia,
    start: "2027-01-02",
    end: "2026-12-31",
  });
  assert.deepEqual(
    range.holidays.map(({ date }) => date),
    ["2027-01-01"]
  );
  assert.equal(range.sources.length, 1);
  await assert.rejects(
    service.getHolidaysForDateRange({
      ...indonesia,
      start: "2026-01-01",
      end: "2028-01-02",
    }),
    { code: "unsupported-year", year: 2028 }
  );
});

test("cache coalesces requests, keys by subdivision and year, and bounds stale fallback", async () => {
  let now = 1000;
  let calls = 0;
  let failure: "unavailable" | "unsupported-year" | undefined;
  const service = createHolidayService(
    fixture({
      async getHolidays({ year }) {
        calls++;
        if (failure) throw new HolidayDataError(failure, year);
        return { source, holidays: [holiday(`${year}-01-01`)] };
      },
    }),
    { now: () => now, freshFor: 10, staleFor: 100 }
  );
  const query = { ...indonesia, year: 2026 };
  const [first, second] = await Promise.all([
    service.getHolidays(query),
    service.getHolidays(query),
  ]);
  assert.equal(first, second);
  assert.equal(calls, 1);
  await service.getHolidays({ ...query, subdivisionCode: "ID-XX" });
  await service.getHolidays({ ...query, year: 2027 });
  assert.equal(calls, 3);
  await service.getHolidays(query);
  assert.equal(calls, 3);
  now += 20;
  failure = "unavailable";
  const stale = await service.getHolidays(query);
  assert.equal(stale.freshness, "stale");
  assert.equal(stale.checkedAt, first.checkedAt);
  failure = "unsupported-year";
  await assert.rejects(service.getHolidays(query), { code: "unsupported-year" });
  failure = "unavailable";
  now += 100;
  await assert.rejects(service.getHolidays(query), { code: "unavailable" });
});

test("pure calculations reject a missing calendar when holiday exclusions are enabled", () => {
  const options = { excludePublicHolidays: true };
  assert.throws(() => countWorkingDays("2026-01-01", "2026-01-02", options), {
    code: "incomplete",
  });
  assert.throws(() => addWorkingDays("2026-01-01", 1, options), { code: "incomplete" });
  assert.equal(countWorkingDays("2026-01-01", "2026-01-01", options).days, 0);
});

test("provider failure and incomplete data remain distinct from an empty range", async () => {
  let errors = true;
  const service = createHolidayService(
    fixture({
      async getHolidays({ year }) {
        if (errors) throw new TypeError("network error");
        throw new HolidayDataError("incomplete", year);
      },
    })
  );
  const query = { ...indonesia, year: 2026 };
  await assert.rejects(service.getHolidays(query), { code: "unavailable", year: 2026 });
  errors = false;
  await assert.rejects(service.getHolidays(query), { code: "incomplete", year: 2026 });
  await assert.rejects(
    bundledHolidayProvider.getHolidays({ countryCode: "ZZ", year: 2026 }),
    { code: "unsupported-country" }
  );
  await assert.rejects(
    bundledHolidayProvider.getHolidays({
      countryCode: "DE",
      subdivisionCode: "DE-ZZ",
      year: 2026,
    }),
    { code: "unsupported-subdivision" }
  );
  await assert.rejects(bundledHolidayProvider.getHolidays({ ...indonesia, year: 2028 }), {
    code: "unsupported-year",
  });
});

test("published Indonesia calendars have the announced counts and observe Cuti Bersama independently", async () => {
  for (const [year, national, leave] of [
    [2025, 17, 11],
    [2026, 17, 8],
    [2027, 18, 8],
  ]) {
    const calendar = await bundledHolidayProvider.getHolidays({ ...indonesia, year });
    assert.equal(calendar.source.kind, "official");
    assert.equal(
      calendar.holidays.filter(({ type }) => type === "public").length,
      national
    );
    assert.equal(
      calendar.holidays.filter(({ type }) => type === "collective-leave").length,
      leave
    );
    assert.equal(new Set(calendar.holidays.map(({ id }) => id)).size, national + leave);
  }
  const service = createHolidayService(bundledHolidayProvider);
  const start = "2026-12-23";
  assert.equal(
    (await service.shiftWorkingDate(start, 1, { excludePublicHolidays: true }, indonesia))
      .date,
    "2026-12-24"
  );
  assert.equal(
    (
      await service.shiftWorkingDate(
        start,
        1,
        { excludePublicHolidays: true, excludeCollectiveLeave: true },
        indonesia
      )
    ).date,
    "2026-12-28"
  );
});

test("bundled regional holidays are distinct from national holidays", async () => {
  const national = await bundledHolidayProvider.getHolidays({
    countryCode: "DE",
    year: 2026,
  });
  const bavaria = await bundledHolidayProvider.getHolidays({
    countryCode: "DE",
    subdivisionCode: "DE-BY",
    year: 2026,
  });
  assert.equal(isPublicHoliday("2026-01-06", national), false);
  assert.equal(isPublicHoliday("2026-01-06", bavaria), true);
  const epiphany = bavaria.holidays.find(({ date }) => date === "2026-01-06");
  assert.equal(epiphany?.type, "regional");
  assert.deepEqual(epiphany?.subdivisionCodes, ["DE-BY"]);
  const us = await bundledHolidayProvider.getHolidays({ countryCode: "US", year: 2021 });
  assert.equal(isPublicHoliday("2021-12-31", us), true);
});
