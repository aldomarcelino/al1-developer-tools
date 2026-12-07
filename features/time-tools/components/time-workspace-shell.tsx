"use client";

import Link from "next/link";
import { useCallback, useEffect, useRef, useState, type ReactNode } from "react";
import {
  Bell,
  Clock,
  Hourglass,
  Maximize2,
  Minimize2,
  Settings,
  Timer,
  Volume2,
  VolumeX,
  X,
} from "lucide-react";
import { ToolHeader } from "@/components/cummon/tool-header";
import { Checkbox } from "@/components/ui/checkbox";
import { RangeInput } from "@/components/ui/range-input";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { CustomSelect } from "@/components/ui/custom-select";
import { NumberInput } from "@/components/ui/number-input";
import { useI18n } from "@/lib/i18n/context";
import type { AlarmSoundId, TimeToolKind } from "../types";
import { useTimeTools } from "../context/time-tools-context";
import { playAlarmSound, unlockAudioOnGesture } from "../services/audio-manager";
import {
  getNotificationStatus,
  requestNotificationPermission,
  type NotificationSupportStatus,
} from "../services/notification-manager";
import { isWakeLockSupported } from "../services/wake-lock";
import styles from "../styles.module.css";

interface TimeWorkspaceShellProps {
  activeTool: TimeToolKind;
  title: string;
  description?: string;
  onShortcutStartPause?: () => void;
  onShortcutReset?: () => void;
  onShortcutLap?: () => void;
  children: ReactNode;
}

export function TimeWorkspaceShell({
  activeTool,
  title,
  description,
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
    resetAllTimeTools,
  } = useTimeTools();

  const [settingsOpen, setSettingsOpen] = useState(false);
  const [confirmResetAll, setConfirmResetAll] = useState(false);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [notifStatus, setNotifStatus] = useState<NotificationSupportStatus>("default");

  const workspaceRef = useRef<HTMLDivElement>(null);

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

  // Keyboard shortcuts (Space, R, L, F, M, Escape) — ignore inputs/textareas
  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      const target = event.target as HTMLElement | null;
      if (
        target &&
        (target.tagName === "INPUT" ||
          target.tagName === "TEXTAREA" ||
          target.tagName === "SELECT" ||
          target.isContentEditable)
      ) {
        return;
      }
      if (event.metaKey || event.ctrlKey || event.altKey) return;

      if (event.key === " ") {
        event.preventDefault();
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
        updateSettings({ muted: !state.settings.muted });
      } else if (event.key === "Escape") {
        if (settingsOpen) {
          setSettingsOpen(false);
        } else if (isFullscreen) {
          toggleFullscreen();
        }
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
    state.settings.muted,
    toggleFullscreen,
    updateSettings,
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
      label: isIndonesian ? "Pomodoro" : "Pomodoro",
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
      label: isIndonesian ? "Timer" : "Timer",
      Icon: Hourglass,
      running: state.countdown.status === "running",
    },
  ];

  const ToolIcon =
    activeTool === "pomodoro" ? Timer : activeTool === "stopwatch" ? Clock : Hourglass;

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
        <div>
          <ToolHeader title={title} icon={<ToolIcon size={24} />} />
          {description ? <p className={styles.toolDesc}>{description}</p> : null}
        </div>

        <div className={styles.controlsBar}>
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
                  className={`${styles.toolNavTab} ${active ? styles.toolNavTabActive : ""}`}
                >
                  <Icon size={15} aria-hidden="true" />
                  <span>{label}</span>
                  {running && (
                    <span
                      className={styles.runningDot}
                      title={isIndonesian ? "Sedang berjalan" : "Running"}
                      aria-label={isIndonesian ? "Sedang berjalan" : "Running"}
                    />
                  )}
                </Link>
              );
            })}
          </nav>

          <div className={styles.headerActions}>
            <button
              type="button"
              className={styles.iconActionBtn}
              onClick={() => updateSettings({ muted: !state.settings.muted })}
              aria-label={
                state.settings.muted
                  ? isIndonesian
                    ? "Aktifkan suara"
                    : "Unmute sound"
                  : isIndonesian
                    ? "Bisukan suara"
                    : "Mute sound"
              }
              title={state.settings.muted ? "Unmute (M)" : "Mute (M)"}
            >
              {state.settings.muted ? <VolumeX size={16} /> : <Volume2 size={16} />}
            </button>
            <button
              type="button"
              className={styles.iconActionBtn}
              onClick={() => setSettingsOpen(true)}
              aria-label={isIndonesian ? "Pengaturan timer" : "Timer settings"}
              title={isIndonesian ? "Pengaturan" : "Settings"}
            >
              <Settings size={16} />
            </button>
            <button
              type="button"
              className={styles.iconActionBtn}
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
              title={isFullscreen ? "Exit Fullscreen (F)" : "Fullscreen (F)"}
            >
              {isFullscreen ? <Minimize2 size={16} /> : <Maximize2 size={16} />}
            </button>
          </div>
        </div>
      </div>

      {isFullscreen && (
        <button
          type="button"
          className={`${styles.iconActionBtn} ${styles.fullscreenExitBtn}`}
          onClick={toggleFullscreen}
          aria-label={isIndonesian ? "Keluar layar penuh" : "Exit fullscreen"}
          title={isIndonesian ? "Keluar layar penuh (Esc / F)" : "Exit Fullscreen (Esc / F)"}
        >
          <Minimize2 size={18} />
        </button>
      )}

      {children}

      {/* Settings Modal/Drawer */}
      {settingsOpen && (
        <div
          className={styles.modalBackdrop}
          role="dialog"
          aria-modal="true"
          aria-label={isIndonesian ? "Pengaturan Waktu & Fokus" : "Time & Focus Settings"}
          onClick={(e) => {
            if (e.target === e.currentTarget) setSettingsOpen(false);
          }}
        >
          <div className={styles.settingsCard}>
            <div className={styles.settingsHeader}>
              <h2>{isIndonesian ? "Pengaturan Timer" : "Timer Settings"}</h2>
              <button
                type="button"
                className={styles.closeBtn}
                onClick={() => setSettingsOpen(false)}
                aria-label={isIndonesian ? "Tutup" : "Close"}
              >
                <X size={16} />
              </button>
            </div>

            <div className={styles.settingsBody}>
              {/* General */}
              <div className={styles.settingsGroup}>
                <h3>{isIndonesian ? "Umum" : "General"}</h3>
                <label className={styles.checkRow}>
                  <Checkbox
                    checked={state.settings.updateTabTitle}
                    onChange={(e) =>
                      updateSettings({ updateTabTitle: e.target.checked })
                    }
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
                    onChange={(e) =>
                      updateSettings({ showGlobalIndicator: e.target.checked })
                    }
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
                      checked={state.settings.keepScreenAwake}
                      onChange={(e) =>
                        updateSettings({ keepScreenAwake: e.target.checked })
                      }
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
                <div className={styles.audioRow}>
                  <div className={styles.fieldCol}>
                    <CustomSelect
                      label={isIndonesian ? "Suara alarm" : "Alarm sound"}
                      layout="stacked"
                      value={state.settings.alarmSound}
                      onChange={(val) =>
                        updateSettings({ alarmSound: val as AlarmSoundId })
                      }
                      options={[
                        { value: "chime", label: "Soft Chime" },
                        { value: "beep", label: "Digital Beep" },
                        { value: "bell", label: "Bell" },
                        { value: "melody", label: "Gentle Melody" },
                        { value: "ping", label: "Minimal Ping" },
                      ]}
                    />
                  </div>
                  <button
                    type="button"
                    className={styles.pillBtn}
                    onClick={() => {
                      unlockAudioOnGesture();
                      playAlarmSound(
                        state.settings.alarmSound,
                        state.settings.alarmVolume,
                        false
                      );
                    }}
                  >
                    {isIndonesian ? "Coba suara" : "Preview"}
                  </button>
                </div>
                <label className={styles.fieldCol}>
                  <span>
                    {isIndonesian ? "Volume" : "Volume"} ·{" "}
                    {Math.round(state.settings.alarmVolume * 100)}%
                  </span>
                  <RangeInput
                    min={0}
                    max={1}
                    step={0.05}
                    value={state.settings.alarmVolume}
                    onChange={(e) =>
                      updateSettings({ alarmVolume: Number(e.target.value) })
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
                    checked={
                      state.settings.notificationsEnabled && notifStatus === "granted"
                    }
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
                          focusMinutes: Math.max(1, Math.min(180, Number(e.target.value) || 25)),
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
                          shortBreakMinutes: Math.max(1, Math.min(60, Number(e.target.value) || 5)),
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
                          longBreakMinutes: Math.max(1, Math.min(90, Number(e.target.value) || 15)),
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
                          longBreakInterval: Math.max(2, Math.min(10, Number(e.target.value) || 4)),
                        })
                      }
                    />
                  </label>
                </div>
                <label className={styles.checkRow}>
                  <Checkbox
                    checked={state.pomodoroConfig.autoStartBreaks}
                    onChange={(e) =>
                      pomodoroApplyConfig({ autoStartBreaks: e.target.checked })
                    }
                  />
                  <span>
                    {isIndonesian ? "Mulai istirahat otomatis" : "Auto-start breaks"}
                  </span>
                </label>
                <label className={styles.checkRow}>
                  <Checkbox
                    checked={state.pomodoroConfig.autoStartFocus}
                    onChange={(e) =>
                      pomodoroApplyConfig({ autoStartFocus: e.target.checked })
                    }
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
                  <code>R</code> {isIndonesian ? "Reset" : "Reset"} ·{" "}
                  <code>L</code> {isIndonesian ? "Putaran (Stopwatch)" : "Lap"} ·{" "}
                  <code>F</code> {isIndonesian ? "Layar penuh" : "Fullscreen"} ·{" "}
                  <code>M</code> {isIndonesian ? "Bisukan" : "Mute"}
                </p>
              </div>

              <div className={styles.settingsDangerRow}>
                <button
                  type="button"
                  className={styles.dangerPillBtn}
                  onClick={() => setConfirmResetAll(true)}
                >
                  {isIndonesian ? "Reset semua data timer" : "Reset all timer data"}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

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
