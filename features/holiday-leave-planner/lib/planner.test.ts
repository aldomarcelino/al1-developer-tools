import assert from "node:assert/strict";
import { test } from "node:test";
import { createHolidayService } from "../../../lib/holidays/service.ts";
import { HolidayDataError, type Holiday } from "../../../lib/holidays/types.ts";
import { exportCalendar } from "./calendar-export.ts";
import {
  candidateRange,
  compareCalendars,
  generateCandidates,
  inspectPlan,
  nonOverlappingAlternatives,
  optimizeCombined,
  planningDays,
  rangesOverlap,
  vacationLength,
  type Candidate,
  type Constraints,
  type PlanningDay,
} from "./planning.ts";
import {
  DEFAULT_PLAN_SETTINGS,
  DEFAULT_PREFERENCES,
  readPlanner,
  writePlanner,
} from "./storage.ts";

const base: Constraints = {
  maxLeave: 3,
  minimumDays: 3,
  crossMonth: true,
  crossYear: true,
  blackouts: [],
};

function event(
  date: string,
  type: Holiday["type"] = "public",
  countryCode = "ID",
  name = date
): Holiday {
  return {
    date,
    type,
    countryCode,
    name,
    id: [countryCode, date, name, type].join(":"),
    nationwide: type !== "regional",
    source: "https://example.test/source",
  };
}

const fixture = [
  event("2026-12-25"),
  event("2026-12-26"),
  event("2026-12-24", "collective-leave"),
  event("2027-01-01"),
  event("2027-01-02", "regional"),
  event("2027-01-02", "regional", "ID", "Second holiday"),
];
const range = { start: "2026-12-21", end: "2027-01-06" };
const policy = {
  excludePublicHolidays: true,
  excludeCollectiveLeave: true,
  holidays: fixture,
};

test("finds zero-, one- and multiple-leave vacations without double-counting holidays", () => {
  const days = planningDays(range, policy);
  const candidates = generateCandidates(days, base);
  const check = (start: string, end: string, leave: number) =>
    assert(
      candidates.some((candidate) => {
        const range = candidateRange(days, candidate);
        return range.start === start && range.end === end && candidate.leave === leave;
      })
    );
  check("2026-12-24", "2026-12-27", 0);
  check("2026-12-23", "2026-12-27", 1);
  check("2026-12-22", "2026-12-27", 2);
});

test("two weekday holidays and two weekends yield nine days for three leave days", () => {
  const dates = { start: "2026-11-07", end: "2026-11-15" };
  const days = planningDays(dates, {
    ...policy,
    holidays: [event("2026-11-12"), event("2026-11-13")],
  });
  const [best] = nonOverlappingAlternatives(generateCandidates(days, base), "longest", 1);
  assert.deepEqual(candidateRange(days, best), dates);
  assert.equal(best.leave, 3);
  assert.equal(vacationLength(best), 9);
});

test("treats relief from collective leave and a non-standard workweek independently", () => {
  const standard = planningDays(range, { ...policy, excludeCollectiveLeave: false });
  assert.equal(standard.find(({ date }) => date === "2026-12-24")?.kind, "working");
  const custom = planningDays(range, { ...policy, workingWeekdays: [7, 1, 2, 3, 4] });
  assert.equal(custom.find(({ date }) => date === "2026-12-27")?.kind, "working");
  assert.equal(custom.find(({ date }) => date === "2026-12-26")?.kind, "weekend");
  assert.equal(custom.find(({ date }) => date === "2027-01-02")?.holidays.length, 2);
});

test("consecutive holidays and leap day form one date-only break", () => {
  const days = planningDays(
    { start: "2024-02-28", end: "2024-03-03" },
    {
      ...policy,
      holidays: [event("2024-02-29"), event("2024-03-01")],
    }
  );
  const [match] = generateCandidates(days, { ...base, maxLeave: 0 });
  assert.deepEqual(candidateRange(days, match), {
    start: "2024-02-29",
    end: "2024-03-03",
  });
  assert.equal(vacationLength(match), 4);
});

test("blackout, month, and year boundaries constrain the candidate generator", () => {
  const days = planningDays(range, policy);
  const constraints = { ...base, maxLeave: 4 };
  const crossing = (candidate: Candidate) =>
    days[candidate.start].date.startsWith("2026") &&
    days[candidate.end].date.startsWith("2027");
  assert(generateCandidates(days, constraints).some(crossing));
  assert(!generateCandidates(days, { ...constraints, crossYear: false }).some(crossing));
  assert(!generateCandidates(days, { ...constraints, crossMonth: false }).some(crossing));
  assert(
    !generateCandidates(days, {
      ...constraints,
      blackouts: [{ start: "2026-12-29", end: "2026-12-31" }],
    }).some(crossing)
  );
});

test("individual alternatives avoid duplicate or overlapping recommendations", () => {
  const days = planningDays(range, policy);
  const picks = nonOverlappingAlternatives(
    generateCandidates(days, base),
    "efficient",
    8
  );
  assert(picks.length > 1);
  for (const [index, a] of picks.entries()) {
    for (const b of picks.slice(index + 1))
      assert(!rangesOverlap(candidateRange(days, a), candidateRange(days, b)));
  }
});

test("combined scheduling beats selecting the longest overlapping alternative", () => {
  const candidates = [
    { start: 0, end: 5, leave: 2 },
    { start: 0, end: 2, leave: 1 },
    { start: 4, end: 7, leave: 1 },
  ];
  assert.deepEqual(optimizeCombined(candidates, 8, 2), candidates.slice(1));
  assert.deepEqual(optimizeCombined(candidates, 8, 1), [candidates[2]]);
  assert.deepEqual(optimizeCombined(candidates, 8, 0), []);
});

test("combined scheduling matches exhaustive interval search on a known small calendar", () => {
  const days: PlanningDay[] = Array.from({ length: 8 }, (_, index) => ({
    date: `2026-12-0${index + 1}`,
    weekday: (index % 7) + 1,
    kind: [1, 2, 6].includes(index) ? "weekend" : "working",
    holidays: [],
  }));
  const candidates = generateCandidates(days, {
    ...base,
    minimumDays: 2,
    maxLeave: 2,
  }).filter(({ leave }) => leave > 0);
  function exhaustive(earliest: number, budget: number): number {
    return Math.max(
      0,
      ...candidates
        .filter((entry) => entry.start >= earliest && entry.leave <= budget)
        .map(
          (entry) =>
            vacationLength(entry) + exhaustive(entry.end + 2, budget - entry.leave)
        )
    );
  }
  for (let available = 0; available <= 4; available++) {
    const plan = optimizeCombined(candidates, days.length, available);
    assert(plan.reduce((sum, entry) => sum + entry.leave, 0) <= available);
    assert.equal(
      plan.reduce((sum, entry) => sum + vacationLength(entry), 0),
      exhaustive(0, available)
    );
  }
});

test("saved dates are revalidated when rules or blackout periods change", () => {
  const days = planningDays(range, policy);
  const plan = [{ start: "2026-12-23", end: "2026-12-27" }];
  assert.equal(inspectPlan(days, plan, base).used, 1);
  assert.equal(
    inspectPlan(days, plan, {
      ...base,
      blackouts: [{ start: "2026-12-25", end: "2026-12-25" }],
    }).entries[0].candidate,
    null
  );
});

test("comparison counts unique dates and retains every holiday in each cell", () => {
  const rows = compareCalendars([
    [event("2026-12-25"), event("2026-12-25", "regional"), event("2026-12-26")],
    [event("2026-12-25", "public", "DE")],
    [event("2026-12-27", "public", "AU")],
  ]);
  assert.deepEqual(
    rows.map(({ date, count }) => [date, count]),
    [
      ["2026-12-25", 2],
      ["2026-12-26", 1],
      ["2026-12-27", 1],
    ]
  );
  assert.equal(rows[0].cells[0].length, 2);
});

test("all-day exports have the exclusive next-date end and fold UTF-8 correctly", () => {
  const title = "Libur, cuti; bersama " + "祭".repeat(40);
  const ics = exportCalendar(
    [
      { id: "leap", title, start: "2024-02-29", end: "2024-02-29" },
      { id: "year-end", title, start: "2026-12-31", end: "2027-01-02" },
    ],
    "Fixture",
    new Date("2026-01-01T00:00:00Z")
  );
  assert.match(ics, /DTSTART;VALUE=DATE:20240229\r\nDTEND;VALUE=DATE:20240301/);
  assert.match(ics, /DTSTART;VALUE=DATE:20261231\r\nDTEND;VALUE=DATE:20270103/);
  assert(ics.includes("DTSTAMP:20260101T000000Z"));
  assert(ics.split("\r\n").every((line) => Buffer.byteLength(line, "utf8") <= 75));
  assert(
    ics
      .replaceAll("\r\n ", "")
      .includes("SUMMARY:Libur\\, cuti\\; bersama " + "祭".repeat(40))
  );
});

test("storage round-trips preferences and plans, with safe fallbacks on invalid data", () => {
  let raw = "";
  const storage = {
    getItem: () => raw,
    setItem: (_: string, value: string) => {
      raw = value;
    },
  };
  const saved = {
    preferences: { ...DEFAULT_PREFERENCES, annualBalance: 10 },
    plans: { "ID||2026": [{ start: "2026-12-23", end: "2026-12-27" }] },
    settings: {
      "ID||2026": {
        ...DEFAULT_PLAN_SETTINGS,
        crossYear: true,
        custom: true,
        customRange: { start: "2026-12-20", end: "2027-01-05" },
        blackouts: [{ start: "2026-12-30", end: "2026-12-31" }],
      },
    },
  };
  assert(writePlanner(storage, saved));
  assert.deepEqual(readPlanner(storage), saved);
  raw = "{invalid";
  assert.deepEqual(readPlanner(storage).plans, {});
  assert.equal(
    writePlanner(
      {
        setItem() {
          throw new Error("storage failure");
        },
      },
      saved
    ),
    false
  );
});

test("missing coverage and provider failures never produce an empty holiday plan", async () => {
  const service = createHolidayService({
    async getSupportedCountries() {
      return [
        {
          code: "ID",
          name: "Indonesia",
          firstYear: 2026,
          lastYear: 2026,
          collectiveLeave: true,
        },
      ];
    },
    async getSubdivisions() {
      return [];
    },
    async getHolidays() {
      throw new Error("provider failure");
    },
  });
  await assert.rejects(
    service.getHolidaysForDateRange({
      countryCode: "ID",
      start: "2026-12-22",
      end: "2027-01-01",
    }),
    { code: "unsupported-year" }
  );
  await assert.rejects(
    service.getHolidaysForDateRange({
      countryCode: "ID",
      start: "2026-12-22",
      end: "2026-12-26",
    }),
    { code: "unavailable" }
  );
  assert.throws(
    () => planningDays(range, { excludePublicHolidays: true }),
    HolidayDataError
  );
});
