import type {
  CountdownState,
  PomodoroConfig,
  PomodoroPhase,
  PomodoroState,
  StopwatchLap,
  StopwatchState,
} from "../types";

function makeCompletionId(prefix: string, now: number): string {
  return `${prefix}-${now}-${Math.random().toString(36).slice(2, 8)}`;
}

// ============================================================================
// Countdown Engine
// ============================================================================

export function getCountdownRemainingMs(state: CountdownState, now: number): number {
  if (state.status === "running" && state.targetEndAt !== null) {
    return Math.min(state.remainingMs, Math.max(0, state.targetEndAt - now));
  }
  return Math.max(0, state.remainingMs);
}

export function startCountdown(state: CountdownState, now: number): CountdownState {
  const baseMs = state.status === "paused" ? state.remainingMs : state.durationMs;
  if (baseMs <= 0) return state;
  return {
    ...state,
    status: "running",
    remainingMs: baseMs,
    targetEndAt: now + baseMs,
    completionId: null,
    recoveredCompleted: false,
  };
}

export function pauseCountdown(state: CountdownState, now: number): CountdownState {
  if (state.status !== "running") return state;
  const remaining = getCountdownRemainingMs(state, now);
  // Let reconciliation deliver the alarm and repeat instead of pausing at zero.
  if (remaining === 0) return state;
  return {
    ...state,
    status: "paused",
    remainingMs: remaining,
    targetEndAt: null,
  };
}

export function resetCountdown(state: CountdownState): CountdownState {
  return {
    ...state,
    status: "idle",
    remainingMs: state.durationMs,
    targetEndAt: null,
    completionId: null,
    recoveredCompleted: false,
  };
}

export function addCountdownTime(
  state: CountdownState,
  deltaMs: number,
  now: number
): CountdownState {
  if (deltaMs <= 0) return state;
  if (state.status === "running" && state.targetEndAt !== null) {
    const remaining = getCountdownRemainingMs(state, now) + deltaMs;
    return {
      ...state,
      durationMs: Math.max(state.durationMs, remaining),
      remainingMs: remaining,
      targetEndAt: now + remaining,
    };
  }
  const nextRemaining = Math.max(0, state.remainingMs) + deltaMs;
  return {
    ...state,
    durationMs:
      state.status === "idle" ? nextRemaining : Math.max(state.durationMs, nextRemaining),
    remainingMs: nextRemaining,
    status: state.status === "completed" ? "paused" : state.status,
  };
}

export function resumeRepeatingCountdown(
  state: CountdownState,
  now: number
): CountdownState {
  if (
    !state.repeat ||
    state.targetEndAt === null ||
    state.durationMs <= 0 ||
    now < state.targetEndAt
  )
    return state;
  // Keep the original cadence even after multiple missed intervals.
  const remainingMs = state.durationMs - ((now - state.targetEndAt) % state.durationMs);
  return {
    ...resetCountdown(state),
    status: "running",
    remainingMs,
    targetEndAt: now + remainingMs,
  };
}

export function reconcileCountdown(
  state: CountdownState,
  now: number,
  fromReload = false
): { state: CountdownState; completedNow: boolean } {
  if (state.status !== "running" || state.targetEndAt === null) {
    return { state, completedNow: false };
  }
  const remaining = state.targetEndAt - now;
  if (remaining > 0) {
    return { state, completedNow: false };
  }
  const completionId = state.completionId ?? makeCompletionId("cd", now);
  return {
    state: {
      ...state,
      status: "completed",
      remainingMs: 0,
      targetEndAt: null,
      completionId,
      recoveredCompleted: fromReload,
    },
    completedNow: true,
  };
}

// ============================================================================
// Stopwatch Engine
// ============================================================================

export function getStopwatchElapsedMs(state: StopwatchState, now: number): number {
  if (state.status === "running" && state.startedAt !== null) {
    // Clamp negative wall-clock drift safely
    return Math.max(0, state.accumulatedMs + Math.max(0, now - state.startedAt));
  }
  return Math.max(0, state.accumulatedMs);
}

export function startStopwatch(state: StopwatchState, now: number): StopwatchState {
  if (state.status === "running") return state;
  return {
    ...state,
    status: "running",
    startedAt: now,
  };
}

export function pauseStopwatch(state: StopwatchState, now: number): StopwatchState {
  if (state.status !== "running") return state;
  const elapsed = getStopwatchElapsedMs(state, now);
  return {
    ...state,
    status: "paused",
    accumulatedMs: elapsed,
    startedAt: null,
  };
}

export function resetStopwatch(): StopwatchState {
  return {
    status: "idle",
    accumulatedMs: 0,
    startedAt: null,
    laps: [],
  };
}

export function getLapStats(laps: StopwatchLap[]) {
  let min = Infinity;
  let max = -Infinity;
  let sum = 0;
  for (const { splitMs } of laps) {
    min = Math.min(min, splitMs);
    max = Math.max(max, splitMs);
    sum += splitMs;
  }
  return {
    fastestMs: min < max ? min : null,
    slowestMs: min < max ? max : null,
    avgMs: laps.length ? sum / laps.length : 0,
  };
}

export function recordStopwatchLap(state: StopwatchState, now: number): StopwatchState {
  if (state.status !== "running") return state;
  const totalMs = getStopwatchElapsedMs(state, now);
  const prevTotal = state.laps.length > 0 ? state.laps[state.laps.length - 1].totalMs : 0;
  const splitMs = Math.max(0, totalMs - prevTotal);
  const lap: StopwatchLap = {
    id: `lap-${now}-${state.laps.length + 1}`,
    lapNumber: state.laps.length + 1,
    splitMs,
    totalMs,
  };
  return {
    ...state,
    laps: [...state.laps, lap],
  };
}

// ============================================================================
// Pomodoro Engine
// ============================================================================

export function phaseDurationMs(phase: PomodoroPhase, config: PomodoroConfig): number {
  const rawMinutes =
    phase === "focus"
      ? config.focusMinutes
      : phase === "short-break"
        ? config.shortBreakMinutes
        : config.longBreakMinutes;
  const minMinutes =
    process.env.NODE_ENV === "development" && config.activePresetId === "dev-test-fast"
      ? 1 / 60
      : 1;
  return Math.round(Math.max(minMinutes, rawMinutes) * 60_000);
}

export function getPomodoroRemainingMs(state: PomodoroState, now: number): number {
  if (state.status === "running" && state.targetEndAt !== null) {
    return Math.min(state.remainingMs, Math.max(0, state.targetEndAt - now));
  }
  return Math.max(0, state.remainingMs);
}

export function startPomodoro(state: PomodoroState, now: number): PomodoroState {
  const baseMs = state.status === "paused" ? state.remainingMs : state.durationMs;
  if (baseMs <= 0) return state;
  return {
    ...state,
    lastCompletion: undefined,
    startedWithTaskId:
      state.status === "paused"
        ? state.startedWithTaskId
        : state.phase === "focus"
          ? state.activeTaskId
          : null,
    status: "running",
    remainingMs: baseMs,
    targetEndAt: now + baseMs,
    completionId: null,
    recoveredCompleted: false,
  };
}

export function pausePomodoro(state: PomodoroState, now: number): PomodoroState {
  if (state.status !== "running") return state;
  const remaining = getPomodoroRemainingMs(state, now);
  if (remaining === 0) return state;
  return {
    ...state,
    lastCompletion: undefined,
    status: "paused",
    remainingMs: remaining,
    targetEndAt: null,
  };
}

export function resetPomodoro(
  state: PomodoroState,
  config: PomodoroConfig
): PomodoroState {
  const durationMs = phaseDurationMs(state.phase, config);
  return {
    ...state,
    lastCompletion: undefined,
    startedWithTaskId: null,
    status: "idle",
    durationMs,
    remainingMs: durationMs,
    targetEndAt: null,
    completionId: null,
    recoveredCompleted: false,
  };
}

export function switchPomodoroPhase(
  state: PomodoroState,
  nextPhase: PomodoroPhase,
  config: PomodoroConfig
): PomodoroState {
  return resetPomodoro(
    {
      ...state,
      phase: nextPhase,
      cycleComplete: false,
      cycleIndex: state.phase === "long-break" ? 1 : state.cycleIndex,
    },
    config
  );
}

export function advancePomodoroAfterSession(
  state: PomodoroState,
  config: PomodoroConfig,
  options: { skipped: boolean; now: number }
): PomodoroState {
  const finishedFocus = state.phase === "focus" && !options.skipped;
  const cycleComplete = finishedFocus && state.cycleIndex >= config.longBreakInterval;
  const nextPhase: PomodoroPhase =
    state.phase !== "focus" ? "focus" : cycleComplete ? "long-break" : "short-break";
  const nextCycle =
    state.phase === "long-break"
      ? 1
      : finishedFocus
        ? Math.min(state.cycleIndex + 1, config.longBreakInterval)
        : state.cycleIndex;
  const durationMs = phaseDurationMs(nextPhase, config);
  const shouldAutoStart =
    nextPhase === "focus" ? config.autoStartFocus : config.autoStartBreaks;

  return {
    phase: nextPhase,
    lastCompletion: options.skipped
      ? undefined
      : {
          phase: state.phase,
          durationMs: state.durationMs,
          taskId: state.startedWithTaskId,
          recovered: state.recoveredCompleted,
          completedCycleSize:
            state.phase === "long-break" && state.cycleComplete
              ? state.cycleIndex
              : undefined,
        },
    pendingTaskId: state.pendingTaskId,
    status: shouldAutoStart ? "running" : "idle",
    durationMs,
    remainingMs: durationMs,
    targetEndAt: shouldAutoStart ? options.now + durationMs : null,
    cycleIndex: nextCycle,
    cycleComplete,
    completedFocusSessions: state.completedFocusSessions,
    completionId: null,
    recoveredCompleted: false,
    activeTaskId: state.activeTaskId,
    startedWithTaskId:
      shouldAutoStart && nextPhase === "focus" ? state.activeTaskId : null,
  };
}

export function reconcilePomodoro(
  state: PomodoroState,
  now: number,
  fromReload = false
): { state: PomodoroState; completedNow: boolean } {
  if (state.status !== "running" || state.targetEndAt === null) {
    return { state, completedNow: false };
  }
  if (state.targetEndAt - now > 0) {
    return { state, completedNow: false };
  }
  const completionId = state.completionId ?? `pomo-${state.phase}-${state.targetEndAt}`;
  return {
    state: {
      ...state,
      status: "completed",
      completedFocusSessions:
        state.completedFocusSessions + (state.phase === "focus" ? 1 : 0),
      remainingMs: 0,
      targetEndAt: null,
      completionId,
      recoveredCompleted: fromReload,
    },
    completedNow: true,
  };
}
