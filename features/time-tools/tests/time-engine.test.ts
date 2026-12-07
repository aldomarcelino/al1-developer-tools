import test from "node:test";
import assert from "node:assert/strict";
import {
  addCountdownTime,
  advancePomodoroAfterSession,
  getCountdownRemainingMs,
  getPomodoroRemainingMs,
  getStopwatchElapsedMs,
  pauseCountdown,
  pauseStopwatch,
  reconcileCountdown,
  reconcilePomodoro,
  recordStopwatchLap,
  resetCountdown,
  resetPomodoro,
  resetStopwatch,
  startCountdown,
  startPomodoro,
  startStopwatch,
} from "../core/time-engine.ts";
import {
  formatCountdownMs,
  formatStopwatchMs,
  parseDurationInput,
} from "../core/time-formatting.ts";
import type { CountdownState, PomodoroConfig, PomodoroState, StopwatchState } from "../types/index.ts";

const DEFAULT_CONFIG: PomodoroConfig = {
  focusMinutes: 25,
  shortBreakMinutes: 5,
  longBreakMinutes: 15,
  longBreakInterval: 4,
  autoStartBreaks: false,
  autoStartFocus: false,
  activePresetId: "classic",
};

test("time formatting handles MM:SS, HH:MM:SS, 24h+ stopwatch, and duration parsing", () => {
  assert.equal(formatCountdownMs(25 * 60_000), "25:00");
  assert.equal(formatCountdownMs(3_661_000), "01:01:01");
  assert.equal(formatStopwatchMs(12_340, true), "00:12.34");
  // > 24 hours without wrapping
  assert.equal(formatStopwatchMs(25 * 3_600_000 + 45_120, true), "25:00:45.12");

  assert.equal(parseDurationInput("10:00"), 600_000);
  assert.equal(parseDurationInput("01:30:00"), 5_400_000);
  assert.equal(parseDurationInput("5m"), 300_000);
  assert.equal(parseDurationInput("1h 20m"), 4_800_000);
  assert.equal(parseDurationInput("0"), null);
  assert.equal(parseDurationInput("-5m"), null);
});

test("countdown engine handles start, pause, resume, add time, sleep reconciliation, and idempotent completion", () => {
  let state: CountdownState = {
    id: "cd-1",
    label: "Timer",
    status: "idle",
    durationMs: 60_000,
    remainingMs: 60_000,
    targetEndAt: null,
    completionId: null,
    recoveredCompleted: false,
  };

  state = startCountdown(state, 1_000_000);
  assert.equal(state.status, "running");
  assert.equal(getCountdownRemainingMs(state, 1_020_000), 40_000);

  state = pauseCountdown(state, 1_020_000);
  assert.equal(state.status, "paused");
  assert.equal(state.remainingMs, 40_000);

  state = startCountdown(state, 2_000_000);
  state = addCountdownTime(state, 30_000, 2_010_000);
  assert.equal(getCountdownRemainingMs(state, 2_010_000), 60_000);

  // Simulate device sleep past targetEndAt
  const rec1 = reconcileCountdown(state, 3_000_000, true);
  assert.equal(rec1.completedNow, true);
  assert.equal(rec1.state.status, "completed");
  assert.equal(rec1.state.recoveredCompleted, true);
  assert.ok(rec1.state.completionId);

  // Reconciling again must NOT fire a duplicate completion
  const rec2 = reconcileCountdown(rec1.state, 3_005_000, true);
  assert.equal(rec2.completedNow, false);

  state = resetCountdown(state);
  assert.equal(state.status, "idle");
  assert.equal(state.remainingMs, 60_000);
});

test("stopwatch engine handles timestamp elapsed time, pause/resume, laps, and clock drift", () => {
  let sw: StopwatchState = resetStopwatch();
  sw = startStopwatch(sw, 10_000);
  assert.equal(getStopwatchElapsedMs(sw, 25_420), 15_420);

  sw = recordStopwatchLap(sw, 25_420);
  assert.equal(sw.laps.length, 1);
  assert.equal(sw.laps[0].splitMs, 15_420);

  sw = pauseStopwatch(sw, 37_600);
  assert.equal(sw.status, "paused");
  assert.equal(sw.accumulatedMs, 27_600);

  // Resume later and record second lap
  sw = startStopwatch(sw, 100_000);
  sw = recordStopwatchLap(sw, 118_240);
  assert.equal(sw.laps[1].totalMs, 27_600 + 18_240);
  assert.equal(sw.laps[1].splitMs, 27_600 + 18_240 - 15_420);

  // Negative wall-clock jump does not produce negative elapsed time
  assert.equal(getStopwatchElapsedMs(sw, 90_000), 27_600);
});

test("pomodoro engine handles 4-session cycle, skipped sessions, reset, and sleep recovery", () => {
  let pomo: PomodoroState = {
    phase: "focus",
    status: "idle",
    durationMs: 25 * 60_000,
    remainingMs: 25 * 60_000,
    targetEndAt: null,
    cycleIndex: 1,
    completedFocusSessions: 0,
    completionId: null,
    recoveredCompleted: false,
    activeTaskId: null,
    startedWithTaskId: null,
  };

  pomo = startPomodoro(pomo, 1_000);
  assert.equal(getPomodoroRemainingMs(pomo, 61_000), 24 * 60_000);

  // Skipped focus does NOT count toward completed sessions
  const afterSkip = advancePomodoroAfterSession(pomo, DEFAULT_CONFIG, {
    skipped: true,
    now: 61_000,
  });
  assert.equal(afterSkip.completedFocusSessions, 0);
  assert.equal(afterSkip.phase, "short-break");

  // Complete 4 focus sessions -> transitions to long-break on 4th
  let cycleState: PomodoroState = { ...pomo, cycleIndex: 4, completedFocusSessions: 3 };
  const rec = reconcilePomodoro(cycleState, 1_000 + 25 * 60_000, false);
  assert.equal(rec.completedNow, true);
  cycleState = advancePomodoroAfterSession(rec.state, DEFAULT_CONFIG, {
    skipped: false,
    now: 2_000_000,
  });
  assert.equal(cycleState.phase, "long-break");
  assert.equal(cycleState.completedFocusSessions, 4);
  assert.equal(cycleState.cycleIndex, 1);

  const reset = resetPomodoro(cycleState, DEFAULT_CONFIG);
  assert.equal(reset.status, "idle");
  assert.equal(reset.remainingMs, 15 * 60_000);
});
