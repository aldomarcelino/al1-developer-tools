import assert from "node:assert/strict";
import test from "node:test";
import { dayKey, ordinal, trackingDay, validDay, weekStart } from "./dates.ts";
import { dailySummary, metrics, periodProgress, planOn, statusOn } from "./engine.ts";
import {
  emptyWorkspace,
  latestPlan,
  newHabit,
  restoreWorkspace,
  reviseHabit,
  type CheckIn,
  type Habit,
  type Plan,
  type Records,
} from "./model.ts";

const stamp = "2026-01-01T00:00:00.000Z";
const entry = (status: CheckIn["status"], value?: number): CheckIn => ({
  status,
  value,
  note: "",
  createdAt: stamp,
  updatedAt: stamp,
});
function fixture(start: string, patch: Partial<Plan> = {}): Habit {
  const habit = newHabit(start);
  return { ...habit, name: "Read", plans: [{ ...latestPlan(habit), ...patch }] };
}

test("civil dates survive leap days, daylight saving time and timezone changes", () => {
  assert.ok(validDay("2024-02-29"));
  assert.ok(!validDay("2025-02-29"));
  assert.equal(dayKey(ordinal("2024-02-28") + 1), "2024-02-29");
  const instant = new Date("2026-03-08T06:59:00Z");
  assert.equal(trackingDay("America/New_York", instant), "2026-03-08");
  assert.equal(
    trackingDay("America/New_York", new Date("2026-03-08T07:01:00Z")),
    "2026-03-08"
  );
  const boundary = new Date("2026-12-31T18:00:00Z");
  assert.equal(trackingDay("Asia/Jakarta", boundary), "2027-01-01");
  assert.equal(trackingDay("America/New_York", boundary), "2026-12-31");
  assert.equal(dayKey(weekStart(ordinal("2027-01-01"), 1)), "2026-12-28");
});

test("scheduled days, skips and rest affect streaks without penalizing an open day", () => {
  const habit = fixture("2026-01-05", { schedule: { kind: "days", days: [1, 3, 5] } });
  const records = {
    "2026-01-05": entry("done"),
    "2026-01-07": entry("skipped"),
    "2026-01-09": entry("done"),
  };
  const result = metrics(habit, records, "2026-01-12", []);
  assert.equal(result.current, 2);
  assert.equal(result.possible, 2);
  assert.equal(result.rate, 1);
  assert.equal(statusOn(habit, records, "2026-01-10", "2026-01-12", []), "rest");
  assert.equal(statusOn(habit, records, "2026-01-13", "2026-01-12", []), "future");
  const changed = metrics(
    habit,
    { ...records, "2026-01-05": entry("missed") },
    "2026-01-12",
    []
  );
  assert.equal(changed.current, 1);
  assert.equal(changed.rate, 0.5);
  assert.equal(metrics(habit, records, "2026-01-14", []).previous, 2);
});

test("interval, specific dates, changed targets and paused days keep their historical rules", () => {
  const old = fixture("2026-01-01", {
    schedule: { kind: "interval", interval: 2 },
    metric: { kind: "quantity", unit: "pages", target: 5 },
  });
  const edited = reviseHabit(
    old,
    old,
    {
      ...latestPlan(old),
      schedule: { kind: "dates", dates: ["2026-01-05", "2026-01-10"] },
      metric: { kind: "quantity", unit: "pages", target: 7 },
    },
    "2026-01-05"
  );
  const paused = reviseHabit(
    edited,
    edited,
    { ...latestPlan(edited), state: "paused" },
    "2026-01-08"
  );
  const records = { "2026-01-03": entry("value", 5), "2026-01-05": entry("value", 5) };
  assert.equal(statusOn(paused, records, "2026-01-02", "2026-01-10", []), "rest");
  assert.equal(statusOn(paused, records, "2026-01-03", "2026-01-10", []), "done");
  assert.equal(statusOn(paused, records, "2026-01-05", "2026-01-10", []), "partial");
  assert.equal(
    statusOn(paused, records, "2026-01-05", "2026-01-10", [
      { from: "2026-01-05", to: "2026-01-06" },
    ]),
    "rest"
  );
  assert.equal(statusOn(paused, records, "2026-01-10", "2026-01-10", []), "rest");
});

test("frequency streaks use successful periods and defer an incomplete current period", () => {
  const weekly = fixture("2026-01-05", {
    schedule: { kind: "weekly", target: 2, weekStart: 1 },
    metric: { kind: "frequency" },
  });
  const records = Object.fromEntries(
    ["2026-01-05", "2026-01-08", "2026-01-12", "2026-01-17", "2026-01-19"].map((d) => [
      d,
      entry("done"),
    ])
  );
  const stats = metrics(weekly, records, "2026-01-20", []);
  assert.equal(stats.current, 2);
  assert.equal(stats.achievedPeriods, 2);
  assert.equal(stats.totalPeriods, 2);
  const period = periodProgress(
    weekly,
    records,
    planOn(weekly, "2026-01-20")!,
    ordinal("2026-01-20"),
    "2026-01-20",
    []
  );
  assert.equal(period.count, 1);
  assert.equal(period.scored, false);
  const editedDate = "2026-01-19";
  const daily = fixture("2026-01-05");
  const workspace = {
    ...emptyWorkspace,
    records: { [weekly.id]: records, [daily.id]: { [editedDate]: entry("done") } },
  };
  const summary = dailySummary([weekly, daily], workspace, editedDate, "2026-01-20");
  assert.equal(summary.scheduled, 1);
  assert.equal(summary.completed, 1);
  const calendarOptions = { includeFlexibleCheckIns: true };
  assert.equal(
    dailySummary([weekly, daily], workspace, editedDate, "2026-01-20", calendarOptions)
      .completed,
    2
  );
  assert.equal(
    dailySummary([weekly], workspace, "2026-01-18", "2026-01-20", calendarOptions)
      .scheduled,
    0
  );
  assert.equal(
    dailySummary(
      [weekly],
      { ...workspace, records: { [weekly.id]: { [editedDate]: entry("skipped") } } },
      editedDate,
      "2026-01-20"
    ).skipped,
    0
  );
  const monthly = fixture("2024-01-01", {
    schedule: { kind: "monthly", target: 2 },
    metric: { kind: "frequency" },
  });
  const monthlyRecords = Object.fromEntries(
    ["2024-01-05", "2024-01-31", "2024-02-14", "2024-02-29"].map((d) => [
      d,
      entry("done"),
    ])
  );
  assert.equal(metrics(monthly, monthlyRecords, "2024-03-01", []).current, 2);
});

test("measured, limit and avoidance habits require an explicit successful check-in", () => {
  const limit = fixture("2026-12-01", {
    metric: { kind: "limit", target: 0, unit: "cups" },
  });
  assert.equal(statusOn(limit, {}, "2026-12-01", "2026-12-02", []), "missed");
  assert.equal(
    statusOn(limit, { "2026-12-02": entry("value", 0) }, "2026-12-02", "2026-12-02", []),
    "done"
  );
  assert.equal(
    statusOn(limit, { "2026-12-02": entry("value", 1) }, "2026-12-02", "2026-12-02", []),
    "missed"
  );
  const duration = fixture("2026-12-01", { metric: { kind: "duration", target: 30 } });
  assert.equal(
    statusOn(
      duration,
      { "2026-12-02": entry("value", 45) },
      "2026-12-02",
      "2026-12-02",
      []
    ),
    "exceeded"
  );
  const avoidance = fixture("2026-12-01", { metric: { kind: "avoidance" } });
  assert.equal(
    statusOn(avoidance, { "2026-12-02": entry("lapse") }, "2026-12-02", "2026-12-02", []),
    "missed"
  );
  assert.equal(
    dailySummary([limit], emptyWorkspace, "2026-12-02", "2026-12-02").completed,
    0
  );
});

test("validates a backup, migrates version zero, and rejects invalid dates or references", () => {
  const habit = fixture("2026-12-01");
  const data = {
    ...emptyWorkspace,
    habits: [habit],
    records: { [habit.id]: { "2026-12-02": entry("done") } },
  };
  assert.deepEqual(
    restoreWorkspace(JSON.parse(JSON.stringify(data))).habits,
    data.habits
  );
  assert.equal(restoreWorkspace({ version: 0, habits: [], records: {} }).version, 1);
  assert.throws(() =>
    restoreWorkspace({ ...data, records: { other: { "2026-12-02": entry("done") } } })
  );
  assert.throws(() =>
    restoreWorkspace({
      ...data,
      records: { [habit.id]: { "2026-11-31": entry("done") } },
    })
  );
  assert.throws(() => restoreWorkspace({ ...data, version: 9 }));
});

test("aggregates years of records across dozens of habits", () => {
  const records: Records = Object.fromEntries(
    Array.from({ length: 1461 }, (_, i) => [
      dayKey(ordinal("2023-01-01") + i),
      entry(i % 2 ? "done" : "missed"),
    ])
  );
  const habits = Array.from({ length: 45 }, () => fixture("2023-01-01"));
  const results = habits.map((h) => metrics(h, records, "2027-01-01", []));
  assert.equal(
    results.reduce((sum, m) => sum + m.completed, 0),
    45 * 730
  );
});
