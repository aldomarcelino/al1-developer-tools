import assert from "node:assert/strict";
import {
  advancePomodoroAfterSession,
  reconcilePomodoro,
  pausePomodoro,
  resetPomodoro,
  switchPomodoroPhase,
  startPomodoro,
} from "../features/time-tools/core/time-engine.ts";
import { createDefaultPersistedState } from "../features/time-tools/services/persistence-manager.ts";

const { pomodoro, pomodoroConfig } = createDefaultPersistedState();
const focus = startPomodoro(pomodoro, 0);
const now = focus.targetEndAt;
assert.equal(reconcilePomodoro(focus, now - 1).state.completedFocusSessions, 0);
assert.equal(
  advancePomodoroAfterSession(focus, pomodoroConfig, { skipped: true, now })
    .completedFocusSessions,
  0
);

for (const fromReload of [false, true]) {
  const { state } = reconcilePomodoro(focus, now, fromReload);
  assert.equal(state.completedFocusSessions, 1);
  assert.equal(reconcilePomodoro(state, now + 1).state.completedFocusSessions, 1);
  const rest = advancePomodoroAfterSession(state, pomodoroConfig, {
    skipped: false,
    now,
  });
  assert.equal(rest.completedFocusSessions, 1);
  assert.equal(rest.status, "idle");
  assert.equal(rest.targetEndAt, null);
  const running = startPomodoro(rest, now);
  assert.equal(
    reconcilePomodoro(running, running.targetEndAt).state.completedFocusSessions,
    1
  );
}

assert.equal(pomodoroConfig.autoStartBreaks, false);
assert.equal(pomodoroConfig.autoStartFocus, false);
const startWithTask = startPomodoro({ ...pomodoro, activeTaskId: "draft" }, 0);
const paused = pausePomodoro(startWithTask, 1000);
const resumed = startPomodoro({ ...paused, activeTaskId: "review" }, 2000);
assert.equal(resumed.startedWithTaskId, "draft");
assert.equal(resumed.targetEndAt, now + 1000);
assert.equal(reconcilePomodoro(pausePomodoro(focus, now), now).completedNow, true);

const skip = (state) =>
  advancePomodoroAfterSession(state, pomodoroConfig, { skipped: true, now });
const skipped = skip(focus);
assert.equal(skipped.phase, "short-break");
assert.equal(skipped.cycleIndex, 1);
assert.equal(skipped.lastCompletion, undefined);
assert.equal(skip(skipped).phase, "focus");
assert.equal(skip(skipped).cycleIndex, 1);

for (const autoStartBreaks of [true, false]) {
  for (const autoStartFocus of [true, false]) {
    const config = { ...pomodoroConfig, autoStartBreaks, autoStartFocus };
    function finish(state) {
      const running = state.status === "running" ? state : startPomodoro(state, 0);
      const end = running.targetEndAt;
      const result = reconcilePomodoro(running, end);
      assert.equal(result.completedNow, true);
      const next = advancePomodoroAfterSession(result.state, config, {
        skipped: false,
        now: end,
      });
      const auto = next.phase === "focus" ? autoStartFocus : autoStartBreaks;
      assert.equal(next.status, auto ? "running" : "idle");
      assert.equal(next.targetEndAt, auto ? end + next.durationMs : null);
      assert.equal(next.lastCompletion.phase, state.phase);
      return next;
    }
    let current = startWithTask;
    for (let n = 1; n <= 4; n++) {
      const rest = finish(current);
      assert.equal(rest.phase, n === 4 ? "long-break" : "short-break");
      assert.equal(rest.durationMs, (n === 4 ? 15 : 5) * 60000);
      assert.equal(rest.lastCompletion.taskId, "draft");
      assert.equal(rest.cycleComplete, n === 4);
      assert.equal(resetPomodoro(rest, config).cycleComplete, n === 4);
      assert.equal(rest.completedFocusSessions, n);
      assert.equal(skip(rest).cycleIndex, (n % 4) + 1);
      if (n === 4) assert.equal(switchPomodoroPhase(rest, "focus", config).cycleIndex, 1);
      current = finish(rest);
      assert.equal(current.lastCompletion.completedCycleSize, n === 4 ? 4 : undefined);
      assert.equal(current.phase, "focus");
      assert.equal(current.cycleIndex, (n % 4) + 1);
      assert.equal(current.completedFocusSessions, n);
      assert.equal(current.startedWithTaskId, autoStartFocus ? "draft" : null);
      assert.equal(current.cycleComplete, false);
    }
  }
}
