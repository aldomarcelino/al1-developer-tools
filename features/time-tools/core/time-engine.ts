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
  if (phase === "focus") return Math.max(1, config.focusMinutes) * 60_000;
  if (phase === "short-break") return Math.max(1, config.shortBreakMinutes) * 60_000;
  return Math.max(1, config.longBreakMinutes) * 60_000;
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
  return {
    ...state,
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
  const durationMs = phaseDurationMs(nextPhase, config);
  return {
    ...state,
    phase: nextPhase,
    status: "idle",
    durationMs,
    remainingMs: durationMs,
    targetEndAt: null,
    completionId: null,
    recoveredCompleted: false,
  };
}

export function advancePomodoroAfterSession(
  state: PomodoroState,
  config: PomodoroConfig,
  options: { skipped: boolean; now: number }
): PomodoroState {
  let nextCycle = state.cycleIndex;
  let nextPhase: PomodoroPhase = "focus";

  if (state.phase === "focus") {
    if (!options.skipped) {
      if (state.cycleIndex >= config.longBreakInterval) {
        nextPhase = "long-break";
        nextCycle = 1;
      } else {
        nextPhase = "short-break";
        nextCycle = state.cycleIndex + 1;
      }
    } else {
      // Skipped focus does NOT count as completed
      nextPhase = "short-break";
    }
  } else {
    nextPhase = "focus";
  }

  const durationMs = phaseDurationMs(nextPhase, config);
  const shouldAutoStart =
    !options.skipped &&
    ((nextPhase === "focus" && config.autoStartFocus) ||
      (nextPhase !== "focus" && config.autoStartBreaks));

  return {
    phase: nextPhase,
    status: shouldAutoStart ? "running" : "idle",
    durationMs,
    remainingMs: durationMs,
    targetEndAt: shouldAutoStart ? options.now + durationMs : null,
    cycleIndex: nextCycle,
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
  const completionId = state.completionId ?? makeCompletionId("pomo", now);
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
