"use client";

import Link from "next/link";
import { useCallback, useEffect, useRef, useState, type ReactNode } from "react";
import {
  Bell,
  Clock,
  Hourglass,
  Maximize2,
  Minimize2,
  Play,
  Settings,
  Timer,
  Volume2,
  VolumeX,
} from "lucide-react";
import { ToolHeader } from "@/components/cummon/tool-header";
import { ActionButton } from "@/components/ui/action-button";
import { ModalDialog } from "@/components/ui/modal-dialog";
import { Checkbox } from "@/components/ui/checkbox";
import { RangeInput } from "@/components/ui/range-input";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { CustomSelect } from "@/components/ui/custom-select";
import { NumberInput } from "@/components/ui/number-input";
import { useI18n } from "@/lib/i18n/context";
import type { PomodoroAlarmSound, TimeToolKind } from "../types";
import { useTimeTools } from "../context/time-tools-context";
import {
  playAlarmSound,
  playTickSound,
  stopAlarm,
  type PomodoroCue,
  unlockAudioOnGesture,
} from "../services/audio-manager";
import {
  getNotificationStatus,
  requestNotificationPermission,
  type NotificationSupportStatus,
} from "../services/notification-manager";
import { isWakeLockSupported } from "../services/wake-lock";
import styles from "../styles.module.css";

const ALARM_SOUNDS = [
  { value: "chime", label: "Soft Chime" },
  { value: "beep", label: "Digital Beep" },
  { value: "bell", label: "Bell" },
  { value: "melody", label: "Gentle Melody" },
  { value: "ping", label: "Minimal Ping" },
] as const;

const TICK_SETTINGS = {
  pomodoro: "pomodoroTickEnabled",
  stopwatch: "stopwatchTickEnabled",
  timer: "timerTickEnabled",
} as const;

interface TimeWorkspaceShellProps {
  activeTool: TimeToolKind;
  title: string;
  onShortcutStartPause?: () => void;
  onShortcutReset?: () => void;
  onShortcutLap?: () => void;
  children: ReactNode;
}

export function TimeWorkspaceShell({
  activeTool,
  title,
  onShortcutStartPause,
  onShortcutReset,
  onShortcutLap,
  children,
}: TimeWorkspaceShellProps) {
  const { locale } = useI18n();
  const isIndonesian = locale === "id";
  const {
    state,
    pomodoroApplyConfig,
    updateSettings,
    clearFocusHistory,
    resetAllTimeTools,
  } = useTimeTools();

  const [settingsOpen, setSettingsOpen] = useState(false);
  const [confirmClearStats, setConfirmClearStats] = useState(false);
  const [confirmResetAll, setConfirmResetAll] = useState(false);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [notifStatus, setNotifStatus] = useState<NotificationSupportStatus>("default");

  const workspaceRef = useRef<HTMLDivElement>(null);

  const { settings, pomodoro, stopwatch, countdown, extraCountdowns } = state;
  const soundRows: {
    setting: "focusAlarmSound" | "breakAlarmSound" | "alarmSound";
    label: string;
    previews: { cue?: PomodoroCue; label: string }[];
  }[] =
    activeTool === "pomodoro"
      ? [
          {
            setting: "focusAlarmSound",
            label: isIndonesian ? "Alarm selesai fokus" : "Focus completion sound",
            previews: [
              { cue: "focus", label: isIndonesian ? "Fokus" : "Focus" },
              { cue: "cycle", label: isIndonesian ? "Siklus penuh" : "Full cycle" },
            ],
          },
          {
            setting: "breakAlarmSound",
            label: isIndonesian ? "Alarm selesai istirahat" : "Break completion sound",
            previews: [
              { cue: "short-break", label: isIndonesian ? "Singkat" : "Short break" },
              { cue: "long-break", label: isIndonesian ? "Panjang" : "Long break" },
            ],
          },
        ]
      : [
          {
            setting: "alarmSound",
            label: isIndonesian ? "Suara alarm" : "Alarm sound",
            previews: [{ label: isIndonesian ? "Coba suara" : "Preview" }],
          },
        ];

  useEffect(() => {
    if (settingsOpen) return () => stopAlarm("preview");
  }, [settingsOpen]);

  const wakeLockSetting =
    activeTool === "pomodoro" ? "keepPomodoroScreenAwake" : "keepScreenAwake";
  const tickVolume =
    settings[TICK_SETTINGS[activeTool]] && !settings.muted ? settings.tickVolume : 0;
  const tickEnd =
    activeTool === "pomodoro" && pomodoro.status === "running"
      ? pomodoro.targetEndAt
      : activeTool === "timer"
        ? ((countdown.status === "running" ? countdown.targetEndAt : null) ??
          extraCountdowns.reduce<number | null>((closest, timer) => {
            if (timer.status !== "running" || timer.targetEndAt === null) return closest;
            return Math.min(closest ?? Infinity, timer.targetEndAt);
          }, null))
        : null;
  const tickOrigin =
    activeTool === "stopwatch" &&
    stopwatch.status === "running" &&
    stopwatch.startedAt !== null
      ? stopwatch.startedAt - stopwatch.accumulatedMs
      : tickEnd;

  useEffect(() => {
    if (tickOrigin === null || tickVolume <= 0) return;
    let timeout: number;

    function scheduleTick(origin: number) {
      window.clearTimeout(timeout);
      if (document.hidden) return;
      const now = Date.now();
      const nextTickAt = origin + (Math.floor((now - origin) / 1000) + 1) * 1000;
      if (tickEnd !== null && nextTickAt >= tickEnd) return;

      timeout = window.setTimeout(() => {
        if (
          !document.hidden &&
          document.hasFocus() &&
          (tickEnd === null || Date.now() < tickEnd)
        ) {
          playTickSound(tickVolume);
        }
        scheduleTick(origin);
      }, nextTickAt - now);
    }

    const handleVisibilityChange = () => scheduleTick(tickOrigin);
    handleVisibilityChange();
    document.addEventListener("visibilitychange", handleVisibilityChange);
    document.addEventListener("click", unlockAudioOnGesture, { once: true });
    document.addEventListener("keydown", unlockAudioOnGesture, { once: true });
    return () => {
      window.clearTimeout(timeout);
      document.removeEventListener("visibilitychange", handleVisibilityChange);
      document.removeEventListener("click", unlockAudioOnGesture);
      document.removeEventListener("keydown", unlockAudioOnGesture);
    };
  }, [tickEnd, tickOrigin, tickVolume]);

  useEffect(() => {
    setNotifStatus(getNotificationStatus());
  }, [settingsOpen]);

  useEffect(() => {
    const onFsChange = () => {
      setIsFullscreen(Boolean(document.fullscreenElement));
    };
    document.addEventListener("fullscreenchange", onFsChange);
    return () => document.removeEventListener("fullscreenchange", onFsChange);
  }, []);

  const toggleFullscreen = useCallback(() => {
    const el = workspaceRef.current;
    if (!isFullscreen) {
      setIsFullscreen(true);
      if (el?.requestFullscreen) {
        el.requestFullscreen().catch(() => {});
      }
    } else {
      setIsFullscreen(false);
      if (document.fullscreenElement) {
        document.exitFullscreen?.().catch(() => {});
      }
    }
  }, [isFullscreen]);

  const toggleMute = useCallback(() => {
    if (settings.muted && settings[TICK_SETTINGS[activeTool]]) unlockAudioOnGesture();
    updateSettings({ muted: !settings.muted });
  }, [activeTool, settings, updateSettings]);

  // Leave native control activation and modal keyboard handling intact.
  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      const target = event.target as HTMLElement | null;
      if (event.defaultPrevented || event.metaKey || event.ctrlKey || event.altKey)
        return;
      if (event.key === "Escape") {
        if (isFullscreen && !document.querySelector("dialog[open]")) toggleFullscreen();
        return;
      }
      if (
        settingsOpen ||
        document.querySelector("dialog[open]") ||
        target?.isContentEditable ||
        target?.closest("input, textarea, select, [role='combobox']")
      ) {
        return;
      }

      if (event.key === " ") {
        if (target?.closest("button, a[href], [role='button'], [role='tab']")) return;
        event.preventDefault();
        if (event.repeat) return;
        onShortcutStartPause?.();
      } else if (event.key.toLowerCase() === "r") {
        event.preventDefault();
        onShortcutReset?.();
      } else if (event.key.toLowerCase() === "l" && activeTool === "stopwatch") {
        event.preventDefault();
        onShortcutLap?.();
      } else if (event.key.toLowerCase() === "f") {
        event.preventDefault();
        toggleFullscreen();
      } else if (event.key.toLowerCase() === "m") {
        event.preventDefault();
        toggleMute();
      }
    };

    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [
    activeTool,
    isFullscreen,
    onShortcutStartPause,
    onShortcutReset,
    onShortcutLap,
    settingsOpen,
    toggleFullscreen,
    toggleMute,
  ]);

  const navItems: Array<{
    id: TimeToolKind;
    href: string;
    label: string;
    Icon: typeof Timer;
    running: boolean;
  }> = [
    {
      id: "pomodoro",
      href: "/tools/pomodoro",
      label: "Pomodoro",
      Icon: Timer,
      running: state.pomodoro.status === "running",
    },
    {
      id: "stopwatch",
      href: "/tools/stopwatch",
      label: "Stopwatch",
      Icon: Clock,
      running: state.stopwatch.status === "running",
    },
    {
      id: "timer",
      href: "/tools/timer",
      label: "Timer",
      Icon: Hourglass,
      running:
        state.countdown.status === "running" ||
        state.extraCountdowns.some((countdown) => countdown.status === "running"),
    },
  ];

  const ToolIcon =
    activeTool === "pomodoro" ? Timer : activeTool === "stopwatch" ? Clock : Hourglass;
  const muteLabel = state.settings.muted
    ? isIndonesian
      ? "Aktifkan suara"
      : "Unmute sound"
    : isIndonesian
      ? "Bisukan suara"
      : "Mute sound";

  async function handleEnableNotifications(checked: boolean) {
    if (!checked) {
      updateSettings({ notificationsEnabled: false });
      return;
    }
    const status = await requestNotificationPermission();
    setNotifStatus(status);
    updateSettings({ notificationsEnabled: status === "granted" });
  }

  return (
    <div
      ref={workspaceRef}
      className={`workspace-page page-width ${styles.page} ${
        isFullscreen ? styles.fullscreenActive : ""
      }`}
    >
      <div className={styles.headerBlock}>
        <div className={styles.headerTitle}>
          <ToolHeader title={title} icon={<ToolIcon size={24} />} />
        </div>

        <nav
          className={styles.toolNav}
          aria-label={isIndonesian ? "Navigasi alat waktu" : "Time tools navigation"}
        >
          {navItems.map(({ id, href, label, Icon, running }) => {
            const active = activeTool === id;
            return (
              <Link
                key={id}
                href={href}
                aria-current={active ? "page" : undefined}
                aria-description={
                  running ? (isIndonesian ? "Sedang berjalan" : "Running") : undefined
                }
                className={styles.toolNavTab}
              >
                <span className={styles.toolNavIcon} aria-hidden="true">
                  <Icon size={16} />
                  {running && <span className={styles.runningDot} />}
                </span>
                <span>{label}</span>
              </Link>
            );
          })}
        </nav>

        <div className={styles.headerActions}>
          <ActionButton
            iconOnly
            onClick={toggleMute}
            aria-label={muteLabel}
            tooltip={`${muteLabel} (M)`}
          >
            {state.settings.muted ? <VolumeX size={16} /> : <Volume2 size={16} />}
          </ActionButton>
          <ActionButton
            iconOnly
            onClick={() => setSettingsOpen(true)}
            aria-label={isIndonesian ? "Pengaturan timer" : "Timer settings"}
            aria-haspopup="dialog"
          >
            <Settings size={16} />
          </ActionButton>
          <ActionButton
            iconOnly
            onClick={toggleFullscreen}
            aria-label={
              isFullscreen
                ? isIndonesian
                  ? "Keluar layar penuh"
                  : "Exit fullscreen"
                : isIndonesian
                  ? "Layar penuh"
                  : "Fullscreen"
            }
            tooltip={isIndonesian ? "Layar penuh (F)" : "Fullscreen (F)"}
          >
            {isFullscreen ? <Minimize2 size={16} /> : <Maximize2 size={16} />}
          </ActionButton>
        </div>
      </div>

      {isFullscreen && (
        <ActionButton
          iconOnly
          className={styles.fullscreenExitBtn}
          onClick={toggleFullscreen}
          aria-label={isIndonesian ? "Keluar layar penuh" : "Exit fullscreen"}
          tooltip={
            isIndonesian ? "Keluar layar penuh (Esc / F)" : "Exit Fullscreen (Esc / F)"
          }
        >
          <Minimize2 size={18} />
        </ActionButton>
      )}

      {children}

      <ModalDialog
        open={settingsOpen}
        onClose={() => setSettingsOpen(false)}
        title={isIndonesian ? "Pengaturan Timer" : "Timer Settings"}
        maxWidth={560}
      >
        {/* General */}
        <div className={styles.settingsGroup}>
          <h3>{isIndonesian ? "Umum" : "General"}</h3>
          <label className={styles.checkRow}>
            <Checkbox
              checked={state.settings.updateTabTitle}
              onChange={(e) => updateSettings({ updateTabTitle: e.target.checked })}
            />
            <span>
              {isIndonesian
                ? "Tampilkan timer di judul tab browser"
                : "Show running time in browser tab title"}
            </span>
          </label>
          <label className={styles.checkRow}>
            <Checkbox
              checked={state.settings.showGlobalIndicator}
              onChange={(e) => updateSettings({ showGlobalIndicator: e.target.checked })}
            />
            <span>
              {isIndonesian
                ? "Tampilkan indikator timer aktif di halaman lain"
                : "Show active timer indicator on other pages"}
            </span>
          </label>
          {isWakeLockSupported() && (
            <label className={styles.checkRow}>
              <Checkbox
                checked={settings[wakeLockSetting]}
                onChange={(e) => updateSettings({ [wakeLockSetting]: e.target.checked })}
              />
              <span>
                {isIndonesian
                  ? "Jaga layar tetap menyala saat timer berjalan"
                  : "Keep screen awake while timer is running"}
              </span>
            </label>
          )}
        </div>

        {/* Audio */}
        <div className={styles.settingsGroup}>
          <h3>{isIndonesian ? "Audio & Alarm" : "Audio & Alarm"}</h3>
          <label className={styles.checkRow}>
            <Checkbox
              checked={settings.startSoundEnabled}
              onChange={(event) =>
                updateSettings({ startSoundEnabled: event.target.checked })
              }
            />
            <span>
              {isIndonesian ? "Bunyikan suara saat Mulai" : "Play sound on Start"}
            </span>
          </label>
          {soundRows.map(({ setting, label, previews }) => (
            <div key={setting} className={styles.audioRow}>
              <div className={styles.fieldCol}>
                <CustomSelect
                  label={label}
                  layout="stacked"
                  value={settings[setting]}
                  onChange={(val) => {
                    stopAlarm("preview");
                    updateSettings({ [setting]: val as PomodoroAlarmSound });
                  }}
                  options={
                    setting === "alarmSound"
                      ? ALARM_SOUNDS
                      : [
                          {
                            value: "none",
                            label: isIndonesian ? "Tanpa alarm" : "No Alarm",
                          },
                          ...ALARM_SOUNDS,
                        ]
                  }
                />
              </div>
              {settings[setting] !== "none" && (
                <div className={styles.alarmPreviews}>
                  {previews.map(({ cue, label }) => (
                    <ActionButton
                      key={cue ?? "countdown"}
                      size="sm"
                      disabled={settings.muted || settings.alarmVolume === 0}
                      aria-label={
                        cue
                          ? `${isIndonesian ? "Coba suara" : "Preview"} ${label}`
                          : label
                      }
                      onClick={() => {
                        unlockAudioOnGesture();
                        playAlarmSound(
                          settings[setting],
                          settings.alarmVolume,
                          settings.muted,
                          { cue, preview: true }
                        );
                      }}
                    >
                      <Play size={13} aria-hidden="true" /> {label}
                    </ActionButton>
                  ))}
                </div>
              )}
            </div>
          ))}
          {settings.muted &&
            soundRows.some(({ setting }) => settings[setting] !== "none") && (
              <p className={styles.mutedText}>
                {isIndonesian
                  ? "Aktifkan suara di bilah timer untuk mencoba alarm."
                  : "Unmute the timer to preview alarms."}
              </p>
            )}
          <label className={styles.fieldCol}>
            <span>
              {isIndonesian ? "Volume mulai & alarm" : "Start & alarm volume"} ·{" "}
              {Math.round(state.settings.alarmVolume * 100)}%
            </span>
            <RangeInput
              min={0}
              max={1}
              step={0.05}
              value={state.settings.alarmVolume}
              onChange={(e) => updateSettings({ alarmVolume: Number(e.target.value) })}
            />
          </label>
        </div>

        <div className={styles.settingsGroup}>
          <h3>{isIndonesian ? "Bunyi detik" : "Tick sound"}</h3>
          {navItems.map(({ id, label }) => {
            const setting = TICK_SETTINGS[id];
            return (
              <label key={id} className={styles.checkRow}>
                <Checkbox
                  checked={settings[setting]}
                  onChange={(event) => {
                    if (event.target.checked) unlockAudioOnGesture();
                    updateSettings({ [setting]: event.target.checked });
                  }}
                />
                <span>{label}</span>
              </label>
            );
          })}
          <label className={styles.fieldCol}>
            <span>
              {isIndonesian ? "Volume bunyi detik" : "Tick volume"} ·{" "}
              {Math.round(settings.tickVolume * 100)}%
            </span>
            <RangeInput
              min={0}
              max={1}
              step={0.05}
              value={settings.tickVolume}
              onChange={(event) =>
                updateSettings({ tickVolume: Number(event.target.value) })
              }
            />
          </label>
        </div>

        {/* Notifications */}
        <div className={styles.settingsGroup}>
          <h3>
            <Bell size={13} /> {isIndonesian ? "Notifikasi Browser" : "Notifications"}
          </h3>
          <label className={styles.checkRow}>
            <Checkbox
              disabled={notifStatus === "unsupported"}
              checked={state.settings.notificationsEnabled && notifStatus === "granted"}
              onChange={(e) => void handleEnableNotifications(e.target.checked)}
            />
            <span>
              {isIndonesian
                ? "Kirim notifikasi saat timer selesai"
                : "Send browser notification when timer completes"}
            </span>
          </label>
          <p className={styles.mutedText}>
            {isIndonesian ? "Status izin:" : "Permission status:"}{" "}
            <strong>{notifStatus}</strong>
            {notifStatus === "denied" &&
              (isIndonesian
                ? " (aktifkan melalui pengaturan situs browser Anda)"
                : " (enable in your browser site settings)")}
          </p>
        </div>

        {/* Pomodoro Durations */}
        <div className={styles.settingsGroup}>
          <h3>Pomodoro</h3>
          <div className={styles.numGrid}>
            <label className={styles.fieldCol}>
              <span>{isIndonesian ? "Fokus (mnt)" : "Focus (min)"}</span>
              <NumberInput
                min={1}
                max={180}
                value={state.pomodoroConfig.focusMinutes}
                onChange={(e) =>
                  pomodoroApplyConfig({
                    focusMinutes: Math.max(
                      1,
                      Math.min(180, Number(e.target.value) || 25)
                    ),
                    activePresetId: "custom",
                  })
                }
              />
            </label>
            <label className={styles.fieldCol}>
              <span>{isIndonesian ? "Istirahat (mnt)" : "Short break"}</span>
              <NumberInput
                min={1}
                max={60}
                value={state.pomodoroConfig.shortBreakMinutes}
                onChange={(e) =>
                  pomodoroApplyConfig({
                    shortBreakMinutes: Math.max(
                      1,
                      Math.min(60, Number(e.target.value) || 5)
                    ),
                    activePresetId: "custom",
                  })
                }
              />
            </label>
            <label className={styles.fieldCol}>
              <span>{isIndonesian ? "Istirahat panjang" : "Long break"}</span>
              <NumberInput
                min={1}
                max={90}
                value={state.pomodoroConfig.longBreakMinutes}
                onChange={(e) =>
                  pomodoroApplyConfig({
                    longBreakMinutes: Math.max(
                      1,
                      Math.min(90, Number(e.target.value) || 15)
                    ),
                    activePresetId: "custom",
                  })
                }
              />
            </label>
            <label className={styles.fieldCol}>
              <span>{isIndonesian ? "Interval" : "Interval"}</span>
              <NumberInput
                min={2}
                max={10}
                value={state.pomodoroConfig.longBreakInterval}
                onChange={(e) =>
                  pomodoroApplyConfig({
                    longBreakInterval: Math.max(
                      2,
                      Math.min(10, Number(e.target.value) || 4)
                    ),
                  })
                }
              />
            </label>
          </div>
          <label className={styles.checkRow}>
            <Checkbox
              checked={state.pomodoroConfig.autoStartBreaks}
              onChange={(e) => pomodoroApplyConfig({ autoStartBreaks: e.target.checked })}
            />
            <span>{isIndonesian ? "Mulai istirahat otomatis" : "Auto-start breaks"}</span>
          </label>
          <label className={styles.checkRow}>
            <Checkbox
              checked={state.pomodoroConfig.autoStartFocus}
              onChange={(e) => pomodoroApplyConfig({ autoStartFocus: e.target.checked })}
            />
            <span>
              {isIndonesian ? "Mulai sesi fokus otomatis" : "Auto-start focus sessions"}
            </span>
          </label>
        </div>

        {/* Stopwatch */}
        <div className={styles.settingsGroup}>
          <h3>Stopwatch</h3>
          <label className={styles.checkRow}>
            <Checkbox
              checked={state.settings.stopwatchCentiseconds}
              onChange={(e) =>
                updateSettings({ stopwatchCentiseconds: e.target.checked })
              }
            />
            <span>
              {isIndonesian
                ? "Tampilkan seperseratus detik (.cc)"
                : "Show hundredths of a second (.cc)"}
            </span>
          </label>
        </div>

        {/* Keyboard shortcuts */}
        <div className={styles.settingsGroup}>
          <h3>{isIndonesian ? "Pintasan Keyboard" : "Keyboard Shortcuts"}</h3>
          <p className={styles.mutedText}>
            <code>Space</code> {isIndonesian ? "Mulai/Jeda" : "Start/Pause"} ·{" "}
            <code>R</code> {isIndonesian ? "Reset" : "Reset"} · <code>L</code>{" "}
            {isIndonesian ? "Putaran (Stopwatch)" : "Lap"} · <code>F</code>{" "}
            {isIndonesian ? "Layar penuh" : "Fullscreen"} · <code>M</code>{" "}
            {isIndonesian ? "Bisukan" : "Mute"}
          </p>
        </div>

        <div className={styles.settingsDangerRow}>
          <ActionButton variant="danger" onClick={() => setConfirmResetAll(true)}>
            {isIndonesian ? "Reset semua data timer" : "Reset all timer data"}
          </ActionButton>
          {activeTool === "pomodoro" && (
            <ActionButton variant="danger" onClick={() => setConfirmClearStats(true)}>
              {isIndonesian ? "Reset statistik Pomodoro" : "Reset Pomodoro stats"}
            </ActionButton>
          )}
        </div>
      </ModalDialog>

      <ConfirmDialog
        open={confirmClearStats}
        onClose={() => setConfirmClearStats(false)}
        onConfirm={() => {
          clearFocusHistory();
          setConfirmClearStats(false);
        }}
        eyebrow="Pomodoro"
        title={isIndonesian ? "Reset statistik Pomodoro?" : "Reset Pomodoro stats?"}
        description={
          isIndonesian
            ? "Semua riwayat sesi fokus dan tugas selesai di browser ini akan dihapus permanen. Daftar tugas, progres, dan pengaturan timer tetap tersimpan."
            : "This permanently deletes focus and completed task history in this browser. Your task list, progress and timer settings are kept."
        }
        confirmLabel={isIndonesian ? "Hapus" : "Reset"}
        tone="danger"
      />

      <ConfirmDialog
        open={confirmResetAll}
        onClose={() => setConfirmResetAll(false)}
        onConfirm={() => {
          resetAllTimeTools();
          setConfirmResetAll(false);
          setSettingsOpen(false);
        }}
        eyebrow={isIndonesian ? "Data Timer" : "Timer Data"}
        title={isIndonesian ? "Reset semua data timer?" : "Reset all timer data?"}
        description={
          isIndonesian
            ? "Ini akan mengembalikan pengaturan Pomodoro, Stopwatch, dan Timer ke bawaan."
            : "This will reset all Pomodoro, Stopwatch, and Countdown settings and states to defaults."
        }
        confirmLabel={isIndonesian ? "Reset semua" : "Reset all"}
        tone="danger"
      />
    </div>
  );
}
