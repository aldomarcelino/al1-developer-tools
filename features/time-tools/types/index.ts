import type { AmbientSoundId } from "../services/ambient-sound";

export type TimeToolKind = "pomodoro" | "stopwatch" | "timer";

export type TimerStatus = "idle" | "running" | "paused" | "completed";

export type PomodoroPhase = "focus" | "short-break" | "long-break";

export type AlarmSoundId = "chime" | "beep" | "bell" | "melody" | "ping";

export type PomodoroAlarmSound = AlarmSoundId | "none";

export type FullscreenStyle = "minimal" | "geometric" | "digital" | "flip";

export interface PomodoroConfig {
  focusMinutes: number;
  shortBreakMinutes: number;
  longBreakMinutes: number;
  longBreakInterval: number;
  autoStartBreaks: boolean;
  autoStartFocus: boolean;
  activePresetId: string;
}

export interface PomodoroTask {
  id: string;
  title: string;
  estimatedSessions: number;
  completedSessions: number;
  completed: boolean;
  completedAt?: number;
}

export interface FocusSessionRecord {
  id: string;
  completedAt: number;
  /** Local YYYY-MM-DD date key */
  dateKey: string;
  durationMs: number;
  taskId?: string | null;
  taskTitle?: string | null;
}

export interface PomodoroState {
  phase: PomodoroPhase;
  status: TimerStatus;
  durationMs: number;
  remainingMs: number;
  targetEndAt: number | null;
  cycleIndex: number; // 1..longBreakInterval
  completedFocusSessions: number;
  completionId: string | null;
  recoveredCompleted: boolean;
  activeTaskId: string | null;
  startedWithTaskId: string | null;
  cycleComplete?: boolean;
  lastCompletion?: {
    phase: PomodoroPhase;
    durationMs: number;
    taskId: string | null;
    recovered: boolean;
    alarmStopped?: boolean;
    completedCycleSize?: number;
  };
  pendingTaskId?: string;
}

export interface StopwatchLap {
  id: string;
  lapNumber: number;
  splitMs: number;
  totalMs: number;
  label?: string;
}

export interface StopwatchState {
  status: "idle" | "running" | "paused";
  accumulatedMs: number;
  startedAt: number | null;
  laps: StopwatchLap[];
}

export interface CountdownPreset {
  id: string;
  labelEn: string;
  labelId: string;
  durationMs: number;
  accent: "lime" | "orange" | "lilac" | "mint";
}

export interface StopwatchSessionRecord {
  id: string;
  name: string;
  savedAt: number;
  totalMs: number;
  laps: StopwatchLap[];
}

export interface CountdownState {
  id: string;
  label: string;
  status: TimerStatus;
  durationMs: number;
  remainingMs: number;
  targetEndAt: number | null;
  completionId: string | null;
  recoveredCompleted: boolean;
  repeat?: boolean;
}

export interface TimeToolsSettings {
  alarmSound: AlarmSoundId;
  focusAlarmSound: PomodoroAlarmSound;
  breakAlarmSound: PomodoroAlarmSound;
  alarmVolume: number; // 0..1
  startSoundEnabled: boolean;
  tickVolume: number; // 0..1
  pomodoroTickEnabled: boolean;
  stopwatchTickEnabled: boolean;
  timerTickEnabled: boolean;
  muted: boolean;
  notificationsEnabled: boolean;
  updateTabTitle: boolean;
  showGlobalIndicator: boolean;
  keepScreenAwake: boolean;
  keepPomodoroScreenAwake: boolean;
  fullscreenStyle: FullscreenStyle;
  stopwatchCentiseconds: boolean;
  stopwatchLapOrder: "latest-first" | "oldest-first";
  stopwatchShowDial: boolean;
  ambientSound: AmbientSoundId;
  ambientVolume: number;
  ambientContinueInBreaks: boolean;
}

export interface PersistedTimeToolsState {
  version: 1;
  updatedAt: number;
  pomodoroConfig: PomodoroConfig;
  pomodoro: PomodoroState;
  pomodoroTasks: PomodoroTask[];
  completedTaskHistory: PomodoroTask[];
  focusHistory: FocusSessionRecord[];
  stopwatch: StopwatchState;
  stopwatchHistory: StopwatchSessionRecord[];
  countdown: CountdownState;
  extraCountdowns: CountdownState[];
  settings: TimeToolsSettings;
}
