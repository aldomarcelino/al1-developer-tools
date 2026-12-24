import assert from "node:assert/strict";
import test from "node:test";
import {
  candidateRange,
  generateCandidates,
  inspectPlan,
  optimizeCombined,
  planningDays,
} from "../features/holiday-leave-planner/lib/planning.ts";

const days = planningDays(
  { start: "2026-12-24", end: "2027-01-10" },
  { workingWeekdays: [1, 2, 3, 4, 5] }
);
const constraints = {
  maxLeave: 3,
  minimumDays: 3,
  crossMonth: true,
  crossYear: true,
  blackouts: [],
};

test("today can start a break even on the second day of a weekend", () => {
  const today = "2026-12-27";
  const candidates = generateCandidates(days, constraints, today);
  assert.equal(candidateRange(days, candidates[0]).start, today);
  const combined = optimizeCombined(candidates, days.length, 5);
  assert.ok(combined.length);
  for (const option of [...candidates, ...combined]) {
    assert.ok(candidateRange(days, option).start >= today);
  }
});

test("past periods have no suggestions while past saved leave still counts", () => {
  assert.deepEqual(generateCandidates(days, constraints, "2027-01-11"), []);
  const saved = inspectPlan(
    days,
    [{ start: "2026-12-25", end: "2026-12-27" }],
    constraints
  );
  assert.equal(saved.used, 1);
  assert.equal(saved.total, 3);
});

test("future ranges stay intact and unavailable dates still split suggestions", () => {
  assert.deepEqual(
    generateCandidates(days, constraints, "2026-01-01"),
    generateCandidates(days, constraints)
  );
  const options = generateCandidates(
    days,
    { ...constraints, blackouts: [{ start: "2026-12-30", end: "2027-01-04" }] },
    "2026-12-30"
  );
  assert.equal(candidateRange(days, options[0]).start, "2027-01-05");
});
