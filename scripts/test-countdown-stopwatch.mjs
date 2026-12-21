import assert from "node:assert/strict";
import { parseDurationInput } from "../features/time-tools/core/time-formatting.ts";
import {
  getLapStats,
  pauseCountdown,
  reconcileCountdown,
  resumeRepeatingCountdown,
  startCountdown,
  pauseStopwatch,
  recordStopwatchLap,
  startStopwatch,
} from "../features/time-tools/core/time-engine.ts";
import { createDefaultPersistedState } from "../features/time-tools/services/persistence-manager.ts";

for (const [input, seconds] of Object.entries({
  "1h30m": 5400,
  "1m30s": 90,
  "1 hr 20 mins 3 secs": 4803,
  "1.5m": 90,
  "10:00": 600,
  90: 90,
}))
  assert.equal(parseDurationInput(input), seconds * 1000, input);
for (const input of ["5m typo", "hello 5m", "1h-2m", "0s", "5m10", ""]) {
  assert.equal(parseDurationInput(input), null, input);
}

const { countdown, stopwatch } = createDefaultPersistedState();
const timer = startCountdown({ ...countdown, durationMs: 5000 }, 0);
const paused = pauseCountdown(timer, 4999);
assert.equal(startCountdown(paused, 7000).targetEndAt, 7001);
const result = reconcileCountdown(pauseCountdown(timer, 5000), 5100);
assert.equal(result.completedNow, true);
assert.equal(reconcileCountdown(result.state, 5200).completedNow, false);
const restarted = startCountdown(result.state, 6000);
assert.equal(restarted.status, "running");
assert.equal(restarted.targetEndAt, 11000);
assert.equal(restarted.completionId, null);
for (const now of [5000, 5100, 12000, 15000]) {
  const restored = resumeRepeatingCountdown({ ...timer, repeat: true }, now);
  assert.equal(restored.status, "running");
  assert.equal(restored.targetEndAt, now + 5000 - (now % 5000));
  assert.equal(restored.remainingMs, restored.targetEndAt - now);
}

const first = recordStopwatchLap(startStopwatch(stopwatch, 0), 1000);
const resumed = startStopwatch(pauseStopwatch(first, 1500), 3500);
const tied = recordStopwatchLap(resumed, 4000);
assert.deepEqual(getLapStats(tied.laps), {
  fastestMs: null,
  slowestMs: null,
  avgMs: 1000,
});
const third = recordStopwatchLap(tied, 5600);
assert.deepEqual(getLapStats(third.laps), {
  fastestMs: 1000,
  slowestMs: 1600,
  avgMs: 1200,
});
