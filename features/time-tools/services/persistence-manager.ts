import type {
  CountdownPreset,
  CountdownState,
  PersistedTimeToolsState,
  PomodoroConfig,
  PomodoroState,
  StopwatchState,
  TimeToolsSettings,
} from "../types";

export const TIME_TOOLS_STORAGE_KEY = "ramupod-time-tools-v1";
const COMPLETION_CLAIM_PREFIX = "ramupod-time-claim-";

export const POMODORO_PRESETS: ReadonlyArray<{
  id: string;
  labelEn: string;
  labelId: string;
  focusMinutes: number;
  shortBreakMinutes: number;
  longBreakMinutes: number;
}> = [
  {
    id: "classic",
    labelEn: "Classic Pomodoro",
    labelId: "Pomodoro Klasik",
    focusMinutes: 25,
    shortBreakMinutes: 5,
    longBreakMinutes: 15,
  },
  {
    id: "deep-work",
    labelEn: "Deep Work",
    labelId: "Fokus Mendalam",
    focusMinutes: 50,
    shortBreakMinutes: 10,
    longBreakMinutes: 20,
  },
  {
    id: "extended",
    labelEn: "Extended Focus",
    labelId: "Fokus Panjang",
    focusMinutes: 90,
    shortBreakMinutes: 20,
    longBreakMinutes: 20,
  },
  {
    id: "quick",
    labelEn: "Quick Focus",
    labelId: "Fokus Cepat",
    focusMinutes: 15,
    shortBreakMinutes: 3,
    longBreakMinutes: 10,
  },
];

export const COUNTDOWN_PRESETS: readonly CountdownPreset[] = [
  { id: "1m", labelEn: "1 min", labelId: "1 mnt", durationMs: 60_000, accent: "lime" },
  { id: "3m", labelEn: "3 min", labelId: "3 mnt", durationMs: 180_000, accent: "mint" },
  { id: "5m", labelEn: "5 min", labelId: "5 mnt", durationMs: 300_000, accent: "orange" },
  {
    id: "10m",
    labelEn: "10 min",
    labelId: "10 mnt",
    durationMs: 600_000,
    accent: "lilac",
  },
  {
    id: "15m",
    labelEn: "15 min",
    labelId: "15 mnt",
    durationMs: 900_000,
    accent: "lime",
  },
  {
    id: "30m",
    labelEn: "30 min",
    labelId: "30 mnt",
    durationMs: 1_800_000,
    accent: "mint",
  },
  {
    id: "45m",
    labelEn: "45 min",
    labelId: "45 mnt",
    durationMs: 2_700_000,
    accent: "orange",
  },
  {
    id: "1h",
    labelEn: "1 hour",
    labelId: "1 jam",
    durationMs: 3_600_000,
    accent: "lilac",
  },
];

export function createDefaultPomodoroConfig(): PomodoroConfig {
  return {
    focusMinutes: 25,
    shortBreakMinutes: 5,
    longBreakMinutes: 15,
    longBreakInterval: 4,
    autoStartBreaks: false,
    autoStartFocus: false,
    activePresetId: "classic",
  };
}

export function createDefaultPomodoroState(
  config = createDefaultPomodoroConfig()
): PomodoroState {
  const durationMs = config.focusMinutes * 60_000;
  return {
    phase: "focus",
    status: "idle",
    durationMs,
    remainingMs: durationMs,
    targetEndAt: null,
    cycleIndex: 1,
    completedFocusSessions: 0,
    completionId: null,
    recoveredCompleted: false,
    activeTaskId: null,
    startedWithTaskId: null,
  };
}

export function createDefaultStopwatchState(): StopwatchState {
  return {
    status: "idle",
    accumulatedMs: 0,
    startedAt: null,
    laps: [],
  };
}

export function createDefaultCountdownState(): CountdownState {
  return {
    id: "primary-timer",
    label: "Timer",
    status: "idle",
    durationMs: 5 * 60_000,
    remainingMs: 5 * 60_000,
    targetEndAt: null,
    completionId: null,
    recoveredCompleted: false,
  };
}

export function createDefaultSettings(): TimeToolsSettings {
  return {
    alarmSound: "chime",
    focusAlarmSound: "chime",
    breakAlarmSound: "bell",
    alarmVolume: 0.7,
    startSoundEnabled: true,
    tickVolume: 0.4,
    pomodoroTickEnabled: false,
    stopwatchTickEnabled: false,
    timerTickEnabled: false,
    muted: false,
    notificationsEnabled: false,
    updateTabTitle: true,
    showGlobalIndicator: true,
    keepScreenAwake: false,
    keepPomodoroScreenAwake: true,
    fullscreenStyle: "minimal",
    stopwatchCentiseconds: true,
    stopwatchLapOrder: "latest-first",
    stopwatchShowDial: true,
    ambientSound: "none",
    ambientVolume: 0.5,
    ambientContinueInBreaks: false,
  };
}

export function createDefaultPersistedState(): PersistedTimeToolsState {
  const pomodoroConfig = createDefaultPomodoroConfig();
  return {
    version: 1,
    updatedAt: Date.now(),
    pomodoroConfig,
    pomodoro: createDefaultPomodoroState(pomodoroConfig),
    pomodoroTasks: [],
    completedTaskHistory: [],
    focusHistory: [],
    stopwatch: createDefaultStopwatchState(),
    stopwatchHistory: [],
    countdown: createDefaultCountdownState(),
    extraCountdowns: [],
    settings: createDefaultSettings(),
  };
}

export function loadTimeToolsState(): PersistedTimeToolsState {
  const fallback = createDefaultPersistedState();
  if (typeof window === "undefined") return fallback;
  try {
    const raw = localStorage.getItem(TIME_TOOLS_STORAGE_KEY);
    if (!raw) return fallback;
    const parsed = JSON.parse(raw) as Partial<PersistedTimeToolsState>;
    if (!parsed || parsed.version !== 1) return fallback;

    // Retire old development timers without dropping history or user preferences.
    if (parsed.pomodoroConfig?.activePresetId?.startsWith("dev-test-")) {
      const { focusMinutes, shortBreakMinutes, longBreakMinutes, activePresetId } =
        fallback.pomodoroConfig;
      Object.assign(parsed.pomodoroConfig, {
        focusMinutes,
        shortBreakMinutes,
        longBreakMinutes,
        activePresetId,
      });
      parsed.pomodoro = {
        ...fallback.pomodoro,
        activeTaskId: parsed.pomodoro?.activeTaskId ?? null,
        completedFocusSessions: parsed.pomodoro?.completedFocusSessions ?? 0,
      };
    }

    const tasks = Array.isArray(parsed.pomodoroTasks) ? parsed.pomodoroTasks : [];
    return {
      version: 1,
      updatedAt: typeof parsed.updatedAt === "number" ? parsed.updatedAt : Date.now(),
      pomodoroConfig: { ...fallback.pomodoroConfig, ...parsed.pomodoroConfig },
      pomodoro: { ...fallback.pomodoro, ...parsed.pomodoro },
      pomodoroTasks: tasks,
      completedTaskHistory: Array.isArray(parsed.completedTaskHistory)
        ? parsed.completedTaskHistory
        : tasks.filter((task) => task.completed),
      focusHistory: Array.isArray(parsed.focusHistory) ? parsed.focusHistory : [],
      stopwatch: {
        ...fallback.stopwatch,
        ...parsed.stopwatch,
        laps: Array.isArray(parsed.stopwatch?.laps) ? parsed.stopwatch.laps : [],
      },
      stopwatchHistory: Array.isArray(parsed.stopwatchHistory)
        ? parsed.stopwatchHistory
        : [],
      countdown: { ...fallback.countdown, ...parsed.countdown },
      extraCountdowns: Array.isArray(parsed.extraCountdowns)
        ? parsed.extraCountdowns.slice(0, 5)
        : [],
      settings: {
        ...fallback.settings,
        ...parsed.settings,
        focusAlarmSound:
          parsed.settings?.focusAlarmSound ??
          parsed.settings?.alarmSound ??
          fallback.settings.focusAlarmSound,
      },
    };
  } catch {
    return fallback;
  }
}

export function saveTimeToolsState(state: PersistedTimeToolsState): void {
  if (typeof window === "undefined") return;
  try {
    localStorage.setItem(TIME_TOOLS_STORAGE_KEY, JSON.stringify(state));
  } catch {
    /* ignore quota errors */
  }
}

/**
 * Claims a completionId across tabs so only one tab plays the alarm & sends a notification.
 */
export function claimCompletionAcrossTabs(completionId: string): boolean {
  if (typeof window === "undefined" || !completionId) return true;
  const key = `${COMPLETION_CLAIM_PREFIX}${completionId}`;
  try {
    if (localStorage.getItem(key)) return false;
    localStorage.setItem(key, String(Date.now()));
    // Clean up old claims opportunistically
    for (let i = 0; i < localStorage.length; i++) {
      const k = localStorage.key(i);
      if (k && k.startsWith(COMPLETION_CLAIM_PREFIX) && k !== key) {
        const ts = Number(localStorage.getItem(k) || 0);
        if (Date.now() - ts > 600_000) localStorage.removeItem(k);
      }
    }
    return true;
  } catch {
    return true;
  }
}
