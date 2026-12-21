import assert from "node:assert/strict";
import {
  advancePomodoroAfterSession,
  reconcilePomodoro,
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
  const running = startPomodoro(rest, now);
  assert.equal(
    reconcilePomodoro(running, running.targetEndAt).state.completedFocusSessions,
    1
  );
}
