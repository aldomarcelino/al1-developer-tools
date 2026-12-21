"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { trackToolUsed } from "@/lib/browser/analytics";
import type {
  CountdownState,
  PersistedTimeToolsState,
  PomodoroConfig,
  PomodoroPhase,
  PomodoroState,
  StopwatchState,
  TimeToolsSettings,
} from "../types";
import {
  addCountdownTime,
  advancePomodoroAfterSession,
  getCountdownRemainingMs,
  getPomodoroRemainingMs,
  getStopwatchElapsedMs,
  pauseCountdown,
  pausePomodoro,
  pauseStopwatch,
  phaseDurationMs,
  reconcileCountdown,
  reconcilePomodoro,
  recordStopwatchLap,
  resetCountdown,
  resetPomodoro,
  resetStopwatch,
  resumeRepeatingCountdown,
  startCountdown,
  startPomodoro,
  startStopwatch,
  switchPomodoroPhase,
} from "../core/time-engine";
import { formatCountdownMs } from "../core/time-formatting";
import {
  playAlarmSound,
  playStartSound,
  stopAlarm,
  unlockAudioOnGesture,
} from "../services/audio-manager";
import { stopAmbientSound } from "../services/ambient-sound";
import { sendTimerNotification } from "../services/notification-manager";
import {
  claimCompletionAcrossTabs,
  createDefaultPersistedState,
  loadTimeToolsState,
  saveTimeToolsState,
} from "../services/persistence-manager";
import { subscribeCrossTabSync } from "../services/synchronization-manager";
import { releaseWakeLock, requestWakeLock } from "../services/wake-lock";

function localDateKey(ts: number): string {
  const d = new Date(ts);
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
}

function startsNewTimedSession({
  status,
  durationMs,
}: Pick<CountdownState, "status" | "durationMs">): boolean {
  return (status === "idle" || status === "completed") && durationMs > 0;
}

interface TimeToolsContextValue {
  state: PersistedTimeToolsState;
  hydrated: boolean;
  // Pomodoro actions
  pomodoroStartPause: () => void;
  pomodoroReset: () => void;
  pomodoroSkip: () => void;
  pomodoroSwitchPhase: (phase: PomodoroPhase) => void;
  pomodoroApplyConfig: (
    nextConfig: Partial<PomodoroConfig>,
    resetCurrent?: boolean
  ) => void;
  pomodoroNextAfterComplete: () => void;
  // Pomodoro tasks & stats
  addPomodoroTask: (title: string, estimatedSessions?: number) => void;
  togglePomodoroTask: (taskId: string) => void;
  deletePomodoroTask: (taskId: string) => void;
  selectPomodoroTask: (taskId: string | null) => void;
  clearCompletedPomodoroTasks: () => void;
  clearFocusHistory: () => void;
  // Stopwatch actions & history
  stopwatchStartPause: () => void;
  stopwatchReset: () => void;
  stopwatchLap: () => void;
  stopwatchRenameLap: (lapId: string, label: string) => void;
  saveStopwatchSession: (name?: string) => void;
  renameStopwatchSession: (sessionId: string, name: string) => void;
  deleteStopwatchSession: (sessionId: string) => void;
  clearStopwatchHistory: () => void;
  // Countdown actions & multi-timer
  countdownStartPause: () => void;
  countdownReset: () => void;
  countdownSetDuration: (durationMs: number, label?: string) => void;
  countdownAddTime: (deltaMs: number) => void;
  toggleCountdownRepeat: () => void;
  addExtraCountdown: (label: string, durationMs: number) => void;
  toggleExtraCountdown: (id: string) => void;
  resetExtraCountdown: (id: string) => void;
  deleteExtraCountdown: (id: string) => void;
  pauseAllCountdowns: () => void;
  resumeAllCountdowns: () => void;
  clearCompletedCountdowns: () => void;
  // Shared settings & reset
  updateSettings: (patch: Partial<TimeToolsSettings>) => void;
  resetAllTimeTools: () => void;
  dismissAlarm: () => void;
}

const DEFAULT_STATE = createDefaultPersistedState();

const TimeToolsContext = createContext<TimeToolsContextValue | null>(null);

export function TimeToolsProvider({ children }: { children: ReactNode }) {
  const [state, setState] = useState<PersistedTimeToolsState>(DEFAULT_STATE);
  const [hydrated, setHydrated] = useState(false);
  const syncRef = useRef<ReturnType<typeof subscribeCrossTabSync> | null>(null);
  const originalTitleRef = useRef<string | null>(null);

  const commit = useCallback(
    (updater: (prev: PersistedTimeToolsState) => PersistedTimeToolsState) => {
      setState((prev) => {
        const next = { ...updater(prev), updatedAt: Date.now() };
        saveTimeToolsState(next);
        syncRef.current?.broadcast(next);
        return next;
      });
    },
    []
  );

  const triggerCompletionEffects = useCallback(
    (
      kind: "pomodoro" | "countdown",
      completionId: string,
      label: string,
      settings: TimeToolsSettings
    ) => {
      if (!claimCompletionAcrossTabs(completionId)) return;
      playAlarmSound(settings.alarmSound, settings.alarmVolume, settings.muted);
      if (kind === "pomodoro" && !settings.ambientContinueInBreaks) {
        stopAmbientSound();
      }
      if (settings.notificationsEnabled) {
        const title =
          kind === "pomodoro" ? "Pomodoro Session Complete" : `${label} Finished`;
        const body =
          kind === "pomodoro"
            ? "Your focus/break session has ended."
            : "Countdown timer has reached 00:00.";
        sendTimerNotification(title, body, completionId);
      }
    },
    []
  );

  const applyPomodoroCompletionToTasksAndHistory = useCallback(
    (
      prev: PersistedTimeToolsState,
      completedPomo: PomodoroState,
      now: number
    ): PersistedTimeToolsState => {
      if (completedPomo.phase !== "focus") return prev;
      const taskId = completedPomo.startedWithTaskId;
      const matchedTask = taskId
        ? prev.pomodoroTasks.find((t) => t.id === taskId)
        : undefined;

      const nextTasks = taskId
        ? prev.pomodoroTasks.map((t) =>
            t.id === taskId ? { ...t, completedSessions: t.completedSessions + 1 } : t
          )
        : prev.pomodoroTasks;

      const record = {
        id: completedPomo.completionId || `fs-${now}`,
        completedAt: now,
        dateKey: localDateKey(now),
        durationMs: completedPomo.durationMs,
        taskId: matchedTask?.id ?? null,
        taskTitle: matchedTask?.title ?? null,
      };

      return {
        ...prev,
        pomodoroTasks: nextTasks,
        focusHistory: [record, ...prev.focusHistory].slice(0, 500),
      };
    },
    []
  );

  // Hydrate & reconcile on mount + subscribe cross-tab sync
  useEffect(() => {
    const loaded = loadTimeToolsState();
    const now = Date.now();
    const pomoRec = reconcilePomodoro(loaded.pomodoro, now, true);
    const cdRec = reconcileCountdown(loaded.countdown, now, true);
    const extraRecs = loaded.extraCountdowns.map((c) => reconcileCountdown(c, now, true));

    let reconciled: PersistedTimeToolsState = {
      ...loaded,
      pomodoro: pomoRec.state,
      countdown:
        cdRec.completedNow && cdRec.state.repeat
          ? resumeRepeatingCountdown(loaded.countdown, now)
          : cdRec.state,
      extraCountdowns: extraRecs.map((r) => r.state),
    };

    if (pomoRec.completedNow) {
      reconciled = applyPomodoroCompletionToTasksAndHistory(
        reconciled,
        pomoRec.state,
        now
      );
    }

    setState(reconciled);
    setHydrated(true);
    if (
      pomoRec.completedNow ||
      cdRec.completedNow ||
      extraRecs.some((r) => r.completedNow)
    ) {
      saveTimeToolsState(reconciled);
    }

    syncRef.current = subscribeCrossTabSync((remote) => {
      setState((local) => (remote.updatedAt > local.updatedAt ? remote : local));
    });
    return () => {
      syncRef.current?.cleanup();
      syncRef.current = null;
    };
  }, [applyPomodoroCompletionToTasksAndHistory]);

  const pomodoroRunning = state.pomodoro.status === "running";
  const countdownRunning =
    state.countdown.status === "running" ||
    state.extraCountdowns.some((c) => c.status === "running");
  const hasRunningCountdown = pomodoroRunning || countdownRunning;
  const shouldKeepScreenAwake =
    (pomodoroRunning && state.settings.keepPomodoroScreenAwake) ||
    (state.settings.keepScreenAwake &&
      (countdownRunning || state.stopwatch.status === "running"));

  useEffect(() => {
    if (!hydrated || !shouldKeepScreenAwake) return;
    const onVisibilityChange = () => {
      if (!document.hidden) void requestWakeLock();
    };
    onVisibilityChange();
    document.addEventListener("visibilitychange", onVisibilityChange);
    return () => {
      document.removeEventListener("visibilitychange", onVisibilityChange);
      void releaseWakeLock();
    };
  }, [hydrated, shouldKeepScreenAwake]);

  // Reconcile running timers every 500ms & on visibility change
  useEffect(() => {
    if (!hydrated || !hasRunningCountdown) return;

    const check = () => {
      const now = Date.now();
      setState((prev) => {
        const pomoRec = reconcilePomodoro(prev.pomodoro, now, false);
        let cdRec = reconcileCountdown(prev.countdown, now, false);
        const extraRecs = prev.extraCountdowns.map((c) =>
          reconcileCountdown(c, now, false)
        );

        const anyExtraCompleted = extraRecs.some((r) => r.completedNow);
        if (!pomoRec.completedNow && !cdRec.completedNow && !anyExtraCompleted) {
          return prev;
        }

        // Handle repeat for primary countdown
        if (cdRec.completedNow && cdRec.state.repeat) {
          if (cdRec.state.completionId) {
            triggerCompletionEffects(
              "countdown",
              cdRec.state.completionId,
              cdRec.state.label,
              prev.settings
            );
          }
          cdRec = {
            state: resumeRepeatingCountdown(prev.countdown, now),
            completedNow: false,
          };
        }

        let next: PersistedTimeToolsState = {
          ...prev,
          updatedAt: now,
          pomodoro: pomoRec.state,
          countdown: cdRec.state,
          extraCountdowns: extraRecs.map((r) => r.state),
        };

        if (pomoRec.completedNow) {
          next = applyPomodoroCompletionToTasksAndHistory(next, pomoRec.state, now);
        }

        saveTimeToolsState(next);
        syncRef.current?.broadcast(next);

        if (pomoRec.completedNow && pomoRec.state.completionId) {
          triggerCompletionEffects(
            "pomodoro",
            pomoRec.state.completionId,
            pomoRec.state.phase,
            prev.settings
          );
        }
        if (cdRec.completedNow && cdRec.state.completionId) {
          triggerCompletionEffects(
            "countdown",
            cdRec.state.completionId,
            cdRec.state.label,
            prev.settings
          );
        }
        for (const r of extraRecs) {
          if (r.completedNow && r.state.completionId) {
            triggerCompletionEffects(
              "countdown",
              r.state.completionId,
              r.state.label,
              prev.settings
            );
          }
        }
        return next;
      });
    };

    const id = window.setInterval(check, 500);
    const onVis = () => {
      if (!document.hidden) check();
    };
    document.addEventListener("visibilitychange", onVis);
    return () => {
      window.clearInterval(id);
      document.removeEventListener("visibilitychange", onVis);
    };
  }, [
    hydrated,
    hasRunningCountdown,
    triggerCompletionEffects,
    applyPomodoroCompletionToTasksAndHistory,
  ]);

  // Document title update for active timers
  useEffect(() => {
    if (!hydrated) return;
    const anyRunning =
      state.pomodoro.status === "running" || state.countdown.status === "running";

    if (!state.settings.updateTabTitle || !anyRunning) {
      if (originalTitleRef.current !== null) {
        document.title = originalTitleRef.current;
        originalTitleRef.current = null;
      }
      return;
    }

    if (originalTitleRef.current === null) {
      originalTitleRef.current = document.title;
    }

    const updateTitle = () => {
      const now = Date.now();
      if (state.pomodoro.status === "running") {
        const rem = formatCountdownMs(getPomodoroRemainingMs(state.pomodoro, now));
        const label = state.pomodoro.phase === "focus" ? "Focus" : "Break";
        document.title = `${rem} | ${label} | Ramupod`;
      } else if (state.countdown.status === "running") {
        const rem = formatCountdownMs(getCountdownRemainingMs(state.countdown, now));
        document.title = `${rem} | ${state.countdown.label} | Ramupod`;
      }
    };

    updateTitle();
    const id = window.setInterval(updateTitle, 1000);
    return () => window.clearInterval(id);
  }, [hydrated, state.settings.updateTabTitle, state.pomodoro, state.countdown]);

  const { startSoundEnabled, muted, alarmVolume } = state.settings;
  const playStartCue = useCallback(() => {
    if (startSoundEnabled && !muted && alarmVolume > 0) playStartSound(alarmVolume);
    else unlockAudioOnGesture();
  }, [startSoundEnabled, muted, alarmVolume]);

  const pomodoroStartPause = useCallback(() => {
    const now = Date.now();
    stopAlarm();
    if (startsNewTimedSession(state.pomodoro)) {
      playStartCue();
      trackToolUsed("pomodoro");
    } else unlockAudioOnGesture();
    commit((prev) => {
      if (prev.pomodoro.status === "running") {
        return { ...prev, pomodoro: pausePomodoro(prev.pomodoro, now) };
      }
      const started = startPomodoro(prev.pomodoro, now);
      return {
        ...prev,
        pomodoro: {
          ...started,
          startedWithTaskId:
            started.phase === "focus" ? prev.pomodoro.activeTaskId : null,
        },
      };
    });
  }, [commit, playStartCue, state.pomodoro]);

  const pomodoroReset = useCallback(() => {
    stopAlarm();
    commit((prev) => ({
      ...prev,
      pomodoro: {
        ...resetPomodoro(prev.pomodoro, prev.pomodoroConfig),
        startedWithTaskId: null,
      },
    }));
  }, [commit]);

  const pomodoroSkip = useCallback(() => {
    stopAlarm();
    const now = Date.now();
    commit((prev) => ({
      ...prev,
      pomodoro: advancePomodoroAfterSession(prev.pomodoro, prev.pomodoroConfig, {
        skipped: true,
        now,
      }),
    }));
  }, [commit]);

  const pomodoroNextAfterComplete = useCallback(() => {
    unlockAudioOnGesture();
    stopAlarm();
    const now = Date.now();
    commit((prev) => ({
      ...prev,
      pomodoro: advancePomodoroAfterSession(prev.pomodoro, prev.pomodoroConfig, {
        skipped: false,
        now,
      }),
    }));
  }, [commit]);

  const pomodoroSwitchPhase = useCallback(
    (phase: PomodoroPhase) => {
      stopAlarm();
      commit((prev) => ({
        ...prev,
        pomodoro: switchPomodoroPhase(prev.pomodoro, phase, prev.pomodoroConfig),
      }));
    },
    [commit]
  );

  const pomodoroApplyConfig = useCallback(
    (nextConfig: Partial<PomodoroConfig>, resetCurrent = false) => {
      commit((prev) => {
        const merged = { ...prev.pomodoroConfig, ...nextConfig };
        if (!resetCurrent && prev.pomodoro.status === "running") {
          return { ...prev, pomodoroConfig: merged };
        }
        const durationMs = phaseDurationMs(prev.pomodoro.phase, merged);
        return {
          ...prev,
          pomodoroConfig: merged,
          pomodoro: {
            ...prev.pomodoro,
            status: "idle",
            durationMs,
            remainingMs: durationMs,
            targetEndAt: null,
            completionId: null,
            recoveredCompleted: false,
          },
        };
      });
    },
    [commit]
  );

  // Tasks & Stats
  const addPomodoroTask = useCallback(
    (title: string, estimatedSessions = 1) => {
      const clean = title.trim().slice(0, 120);
      if (!clean) return;
      const id = `task-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
      commit((prev) => ({
        ...prev,
        pomodoroTasks: [
          ...prev.pomodoroTasks,
          {
            id,
            title: clean,
            estimatedSessions: Math.max(1, Math.min(20, estimatedSessions)),
            completedSessions: 0,
            completed: false,
          },
        ],
        pomodoro: {
          ...prev.pomodoro,
          activeTaskId: prev.pomodoro.activeTaskId ?? id,
        },
      }));
    },
    [commit]
  );

  const togglePomodoroTask = useCallback(
    (taskId: string) => {
      commit((prev) => ({
        ...prev,
        pomodoroTasks: prev.pomodoroTasks.map((t) =>
          t.id === taskId ? { ...t, completed: !t.completed } : t
        ),
      }));
    },
    [commit]
  );

  const deletePomodoroTask = useCallback(
    (taskId: string) => {
      commit((prev) => ({
        ...prev,
        pomodoroTasks: prev.pomodoroTasks.filter((t) => t.id !== taskId),
        pomodoro: {
          ...prev.pomodoro,
          activeTaskId:
            prev.pomodoro.activeTaskId === taskId ? null : prev.pomodoro.activeTaskId,
        },
      }));
    },
    [commit]
  );

  const selectPomodoroTask = useCallback(
    (taskId: string | null) => {
      commit((prev) => ({
        ...prev,
        pomodoro: { ...prev.pomodoro, activeTaskId: taskId },
      }));
    },
    [commit]
  );

  const clearCompletedPomodoroTasks = useCallback(() => {
    commit((prev) => ({
      ...prev,
      pomodoroTasks: prev.pomodoroTasks.filter((t) => !t.completed),
    }));
  }, [commit]);

  const clearFocusHistory = useCallback(() => {
    commit((prev) => ({
      ...prev,
      focusHistory: [],
      pomodoro: { ...prev.pomodoro, completedFocusSessions: 0 },
    }));
  }, [commit]);

  // Stopwatch
  const stopwatchStartPause = useCallback(() => {
    const now = Date.now();
    if (state.stopwatch.status === "idle") {
      playStartCue();
      trackToolUsed("stopwatch");
    } else if (state.settings.stopwatchTickEnabled) unlockAudioOnGesture();
    commit((prev) => ({
      ...prev,
      stopwatch:
        prev.stopwatch.status === "running"
          ? pauseStopwatch(prev.stopwatch, now)
          : startStopwatch(prev.stopwatch, now),
    }));
  }, [commit, playStartCue, state.settings.stopwatchTickEnabled, state.stopwatch.status]);

  const stopwatchReset = useCallback(() => {
    commit((prev) => ({
      ...prev,
      stopwatch: resetStopwatch(),
    }));
  }, [commit]);

  const stopwatchLap = useCallback(() => {
    const now = Date.now();
    commit((prev) => ({
      ...prev,
      stopwatch: recordStopwatchLap(prev.stopwatch, now),
    }));
  }, [commit]);

  const stopwatchRenameLap = useCallback(
    (lapId: string, label: string) => {
      commit((prev) => ({
        ...prev,
        stopwatch: {
          ...prev.stopwatch,
          laps: prev.stopwatch.laps.map((l) =>
            l.id === lapId ? { ...l, label: label.slice(0, 48) } : l
          ),
        },
      }));
    },
    [commit]
  );

  const saveStopwatchSession = useCallback(
    (name?: string) => {
      const now = Date.now();
      commit((prev) => {
        const totalMs = getStopwatchElapsedMs(prev.stopwatch, now);
        if (totalMs <= 0) return prev;
        const record = {
          id: `sw-${now}`,
          name:
            name?.trim() ||
            `Session ${new Date(now).toLocaleTimeString([], {
              hour: "2-digit",
              minute: "2-digit",
            })}`,
          savedAt: now,
          totalMs,
          laps: prev.stopwatch.laps,
        };
        return {
          ...prev,
          stopwatchHistory: [record, ...prev.stopwatchHistory].slice(0, 50),
        };
      });
    },
    [commit]
  );

  const renameStopwatchSession = useCallback(
    (sessionId: string, name: string) => {
      commit((prev) => ({
        ...prev,
        stopwatchHistory: prev.stopwatchHistory.map((s) =>
          s.id === sessionId ? { ...s, name: name.slice(0, 60) } : s
        ),
      }));
    },
    [commit]
  );

  const deleteStopwatchSession = useCallback(
    (sessionId: string) => {
      commit((prev) => ({
        ...prev,
        stopwatchHistory: prev.stopwatchHistory.filter((s) => s.id !== sessionId),
      }));
    },
    [commit]
  );

  const clearStopwatchHistory = useCallback(() => {
    commit((prev) => ({ ...prev, stopwatchHistory: [] }));
  }, [commit]);

  // Countdown + Multi-timer
  const countdownStartPause = useCallback(() => {
    const now = Date.now();
    stopAlarm();
    if (startsNewTimedSession(state.countdown)) {
      playStartCue();
      trackToolUsed("timer");
    } else unlockAudioOnGesture();
    commit((prev) => ({
      ...prev,
      countdown:
        prev.countdown.status === "running"
          ? pauseCountdown(prev.countdown, now)
          : startCountdown(prev.countdown, now),
    }));
  }, [commit, playStartCue, state.countdown]);

  const countdownReset = useCallback(() => {
    stopAlarm();
    commit((prev) => ({
      ...prev,
      countdown: resetCountdown(prev.countdown),
    }));
  }, [commit]);

  const countdownSetDuration = useCallback(
    (durationMs: number, label?: string) => {
      if (durationMs <= 0) return;
      stopAlarm();
      commit((prev) => ({
        ...prev,
        countdown: {
          ...prev.countdown,
          label: label ?? prev.countdown.label,
          status: "idle",
          durationMs,
          remainingMs: durationMs,
          targetEndAt: null,
          completionId: null,
          recoveredCompleted: false,
        },
      }));
    },
    [commit]
  );

  const countdownAddTime = useCallback(
    (deltaMs: number) => {
      const now = Date.now();
      commit((prev) => ({
        ...prev,
        countdown: addCountdownTime(prev.countdown, deltaMs, now),
      }));
    },
    [commit]
  );

  const toggleCountdownRepeat = useCallback(() => {
    commit((prev) => ({
      ...prev,
      countdown: { ...prev.countdown, repeat: !prev.countdown.repeat },
    }));
  }, [commit]);

  const addExtraCountdown = useCallback(
    (label: string, durationMs: number) => {
      if (durationMs <= 0 || state.extraCountdowns.length >= 5) return;
      const now = Date.now();
      unlockAudioOnGesture();
      trackToolUsed("timer");
      commit((prev) => {
        if (prev.extraCountdowns.length >= 5) return prev;
        const item: CountdownState = {
          id: `cd-${now}-${Math.random().toString(36).slice(2, 6)}`,
          label: label.trim() || `Timer ${prev.extraCountdowns.length + 2}`,
          status: "running",
          durationMs,
          remainingMs: durationMs,
          targetEndAt: now + durationMs,
          completionId: null,
          recoveredCompleted: false,
        };
        return {
          ...prev,
          extraCountdowns: [...prev.extraCountdowns, item],
        };
      });
    },
    [commit, state.extraCountdowns.length]
  );

  const toggleExtraCountdown = useCallback(
    (id: string) => {
      const now = Date.now();
      stopAlarm();
      const timer = state.extraCountdowns.find((item) => item.id === id);
      if (timer && startsNewTimedSession(timer)) {
        playStartCue();
        trackToolUsed("timer");
      } else unlockAudioOnGesture();
      commit((prev) => ({
        ...prev,
        extraCountdowns: prev.extraCountdowns.map((c) =>
          c.id === id
            ? c.status === "running"
              ? pauseCountdown(c, now)
              : startCountdown(c, now)
            : c
        ),
      }));
    },
    [commit, playStartCue, state.extraCountdowns]
  );

  const resetExtraCountdown = useCallback(
    (id: string) => {
      stopAlarm();
      commit((prev) => ({
        ...prev,
        extraCountdowns: prev.extraCountdowns.map((c) =>
          c.id === id ? resetCountdown(c) : c
        ),
      }));
    },
    [commit]
  );

  const deleteExtraCountdown = useCallback(
    (id: string) => {
      commit((prev) => ({
        ...prev,
        extraCountdowns: prev.extraCountdowns.filter((c) => c.id !== id),
      }));
    },
    [commit]
  );

  const pauseAllCountdowns = useCallback(() => {
    const now = Date.now();
    commit((prev) => ({
      ...prev,
      countdown: pauseCountdown(prev.countdown, now),
      extraCountdowns: prev.extraCountdowns.map((c) => pauseCountdown(c, now)),
    }));
  }, [commit]);

  const resumeAllCountdowns = useCallback(() => {
    unlockAudioOnGesture();
    const now = Date.now();
    commit((prev) => ({
      ...prev,
      countdown:
        prev.countdown.status === "paused" || prev.countdown.status === "idle"
          ? startCountdown(prev.countdown, now)
          : prev.countdown,
      extraCountdowns: prev.extraCountdowns.map((c) =>
        c.status === "paused" || c.status === "idle" ? startCountdown(c, now) : c
      ),
    }));
  }, [commit]);

  const clearCompletedCountdowns = useCallback(() => {
    commit((prev) => ({
      ...prev,
      extraCountdowns: prev.extraCountdowns.filter((c) => c.status !== "completed"),
    }));
  }, [commit]);

  const updateSettings = useCallback(
    (patch: Partial<TimeToolsSettings>) => {
      commit((prev) => ({
        ...prev,
        settings: { ...prev.settings, ...patch },
      }));
    },
    [commit]
  );

  const resetAllTimeTools = useCallback(() => {
    stopAlarm();
    stopAmbientSound();
    commit(() => createDefaultPersistedState());
  }, [commit]);

  const value = useMemo<TimeToolsContextValue>(
    () => ({
      state,
      hydrated,
      pomodoroStartPause,
      pomodoroReset,
      pomodoroSkip,
      pomodoroSwitchPhase,
      pomodoroApplyConfig,
      pomodoroNextAfterComplete,
      addPomodoroTask,
      togglePomodoroTask,
      deletePomodoroTask,
      selectPomodoroTask,
      clearCompletedPomodoroTasks,
      clearFocusHistory,
      stopwatchStartPause,
      stopwatchReset,
      stopwatchLap,
      stopwatchRenameLap,
      saveStopwatchSession,
      renameStopwatchSession,
      deleteStopwatchSession,
      clearStopwatchHistory,
      countdownStartPause,
      countdownReset,
      countdownSetDuration,
      countdownAddTime,
      toggleCountdownRepeat,
      addExtraCountdown,
      toggleExtraCountdown,
      resetExtraCountdown,
      deleteExtraCountdown,
      pauseAllCountdowns,
      resumeAllCountdowns,
      clearCompletedCountdowns,
      updateSettings,
      resetAllTimeTools,
      dismissAlarm: stopAlarm,
    }),
    [
      state,
      hydrated,
      pomodoroStartPause,
      pomodoroReset,
      pomodoroSkip,
      pomodoroSwitchPhase,
      pomodoroApplyConfig,
      pomodoroNextAfterComplete,
      addPomodoroTask,
      togglePomodoroTask,
      deletePomodoroTask,
      selectPomodoroTask,
      clearCompletedPomodoroTasks,
      clearFocusHistory,
      stopwatchStartPause,
      stopwatchReset,
      stopwatchLap,
      stopwatchRenameLap,
      saveStopwatchSession,
      renameStopwatchSession,
      deleteStopwatchSession,
      clearStopwatchHistory,
      countdownStartPause,
      countdownReset,
      countdownSetDuration,
      countdownAddTime,
      toggleCountdownRepeat,
      addExtraCountdown,
      toggleExtraCountdown,
      resetExtraCountdown,
      deleteExtraCountdown,
      pauseAllCountdowns,
      resumeAllCountdowns,
      clearCompletedCountdowns,
      updateSettings,
      resetAllTimeTools,
    ]
  );

  return <TimeToolsContext value={value}>{children}</TimeToolsContext>;
}

export function useTimeTools(): TimeToolsContextValue {
  const ctx = useContext(TimeToolsContext);
  if (!ctx) throw new Error("useTimeTools must be used within TimeToolsProvider");
  return ctx;
}

export function useDisplayNow(active: boolean, highFrequency = false): number {
  const ctx = useContext(TimeToolsContext);
  const [now, setNow] = useState(() => Date.now());

  useEffect(() => {
    if (!active) return;

    if (highFrequency) {
      let rafId = 0;
      const tick = () => {
        if (!document.hidden) setNow(Date.now());
        rafId = requestAnimationFrame(tick);
      };
      rafId = requestAnimationFrame(tick);
      return () => cancelAnimationFrame(rafId);
    }

    const rafId = requestAnimationFrame(() => {
      if (!document.hidden) setNow(Date.now());
    });
    const id = window.setInterval(() => {
      if (!document.hidden) setNow(Date.now());
    }, 250);
    return () => {
      cancelAnimationFrame(rafId);
      window.clearInterval(id);
    };
  }, [active, highFrequency]);

  return ctx ? Math.max(now, ctx.state.updatedAt) : now;
}

export type { PomodoroState, StopwatchState, CountdownState };
