import assert from "node:assert/strict";
import { focusStats, periodStart } from "../features/time-tools/core/pomodoro-stats.ts";

const today = "2024-03-12";
assert.equal(periodStart(today, "today"), today);
assert.equal(periodStart(today, "week"), "2024-03-06");
assert.equal(periodStart(today, "month"), "2024-02-12");
assert.equal(periodStart("2025-01-02", "week"), "2024-12-27");

const records = [
  "2024-02-11",
  "2024-02-12",
  "2024-02-29",
  "2024-03-06",
  "2024-03-12",
  "2024-03-13",
].map((dateKey, i) => ({
  dateKey,
  completedAt: +new Date(dateKey + (i % 2 ? "T00:00:00" : "T23:59:59")),
  durationMs: 3000,
}));
const tasks = [...records, { completed: true }];
for (const [start, end, count] of [
  [today, today, 1],
  ["2024-03-06", today, 2],
  ["2024-02-12", today, 4],
  ["2024-02-29", "2024-03-06", 2],
  ["2024-01-01", "2024-01-31", 0],
  ["2023-01-01", "2025-01-01", 6],
]) {
  const stats = focusStats(records, tasks, start, end, "id-ID");
  assert.equal(stats.sessions.length, count);
  assert.equal(stats.tasks.length, count);
  assert.equal(stats.durationMs, 3000 * count);
  assert.equal(stats.activeDays, count);
  assert.equal(
    stats.bars.reduce((n, bar) => n + bar.durationMs, 0),
    stats.durationMs
  );
  assert.ok(stats.bars.length <= 7);
}
assert.equal(focusStats(records, tasks, today, "2024-03-11", "en-GB"), null);
assert.equal(focusStats(records, tasks, "", today, "en-GB"), null);
