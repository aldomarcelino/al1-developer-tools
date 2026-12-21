"use client";

import Image from "next/image";
import { useState } from "react";
import { ArrowRight, Pause, Play, RotateCcw, SkipForward } from "lucide-react";
import { ActionButton } from "@/components/ui/action-button";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { SegmentedTabs } from "@/components/ui/segmented-tabs";
import { useI18n } from "@/lib/i18n/context";
import type { PomodoroPhase } from "../types";
import { useDisplayNow, useTimeTools } from "../context/time-tools-context";
import { getPomodoroRemainingMs } from "../core/time-engine";
import { formatCountdownMs } from "../core/time-formatting";
import { POMODORO_PRESETS } from "../services/persistence-manager";
import { TimerAlarmBanner, TimerRingDisplay } from "../components/timer-ring-display";
import { TimeWorkspaceShell } from "../components/time-workspace-shell";
import { PomodoroTasksStats } from "./pomodoro-tasks-stats";
import styles from "../styles.module.css";

export function PomodoroWorkspace() {
  const { locale } = useI18n();
  const isIndonesian = locale === "id";
  const {
    state,
    pomodoroStartPause,
    pomodoroReset,
    pomodoroSkip,
    pomodoroSwitchPhase,
    pomodoroApplyConfig,
    pomodoroNextAfterComplete,
    dismissAlarm,
  } = useTimeTools();

  const { pomodoro, pomodoroConfig } = state;
  const now = useDisplayNow(pomodoro.status === "running", false);
  const remainingMs = getPomodoroRemainingMs(pomodoro, now);
  const progress = pomodoro.durationMs > 0 ? 1 - remainingMs / pomodoro.durationMs : 0;

  const [pendingPhase, setPendingPhase] = useState<PomodoroPhase | null>(null);
  const [pendingPresetId, setPendingPresetId] = useState<string | null>(null);

  const phaseLabel =
    pomodoro.phase === "focus"
      ? isIndonesian
        ? "Sesi Fokus"
        : "Focus Session"
      : pomodoro.phase === "short-break"
        ? isIndonesian
          ? "Istirahat Singkat"
          : "Short Break"
        : isIndonesian
          ? "Istirahat Panjang"
          : "Long Break";

  const accent =
    pomodoro.phase === "focus"
      ? "orange"
      : pomodoro.phase === "short-break"
        ? "mint"
        : "lilac";

  function handlePhaseClick(nextPhase: PomodoroPhase) {
    if (nextPhase === pomodoro.phase) return;
    if (pomodoro.status === "running") {
      setPendingPhase(nextPhase);
      return;
    }
    pomodoroSwitchPhase(nextPhase);
  }

  function applyPreset(presetId: string) {
    const preset = POMODORO_PRESETS.find((p) => p.id === presetId);
    if (!preset) return;
    if (pomodoro.status === "running") {
      setPendingPresetId(presetId);
      return;
    }
    pomodoroApplyConfig(
      {
        focusMinutes: preset.focusMinutes,
        shortBreakMinutes: preset.shortBreakMinutes,
        longBreakMinutes: preset.longBreakMinutes,
        activePresetId: preset.id,
      },
      true
    );
  }

  const cycleDots = Array.from(
    { length: pomodoroConfig.longBreakInterval },
    (_, i) => i + 1
  );

  return (
    <TimeWorkspaceShell
      activeTool="pomodoro"
      title={isIndonesian ? "Timer Pomodoro" : "Pomodoro Timer"}
      onShortcutStartPause={pomodoroStartPause}
      onShortcutReset={pomodoroReset}
    >
      <div className={`${styles.centerStage} ${styles.splitStage}`}>
        <div className={styles.ringCard}>
          <SegmentedTabs
            value={pomodoro.phase}
            onChange={handlePhaseClick}
            size="sm"
            mobileSize="xs"
            className={styles.phaseTabs}
            ariaLabel={isIndonesian ? "Mode sesi Pomodoro" : "Pomodoro session mode"}
            options={[
              { value: "focus", label: isIndonesian ? "Fokus" : "Focus" },
              {
                value: "short-break",
                label: isIndonesian ? "Istirahat Singkat" : "Short Break",
              },
              {
                value: "long-break",
                label: isIndonesian ? "Istirahat Panjang" : "Long Break",
              },
            ]}
          />

          <TimerRingDisplay
            progress={progress}
            accent={accent}
            phaseLabel={phaseLabel}
            formattedTime={formatCountdownMs(remainingMs)}
            subtitle={
              isIndonesian
                ? `Sesi ${pomodoro.cycleIndex} dari ${pomodoroConfig.longBreakInterval}`
                : `Session ${pomodoro.cycleIndex} of ${pomodoroConfig.longBreakInterval}`
            }
          />

          {/* Geometric cycle dots */}
          <div
            className={styles.cycleDots}
            aria-label={
              isIndonesian
                ? `${pomodoro.completedFocusSessions} sesi fokus selesai`
                : `${pomodoro.completedFocusSessions} completed focus sessions`
            }
          >
            {cycleDots.map((dot) => {
              const filled =
                dot < pomodoro.cycleIndex ||
                (pomodoro.phase === "focus" &&
                  pomodoro.status === "completed" &&
                  dot === pomodoro.cycleIndex);
              return (
                <span
                  key={dot}
                  className={`${styles.cycleDot} ${filled ? styles.cycleDotFilled : ""}`}
                />
              );
            })}
            <span className={styles.completedCountText}>
              {pomodoro.completedFocusSessions}{" "}
              {isIndonesian ? "sesi fokus selesai" : "focus sessions completed"}
            </span>
          </div>

          {/* Completion Banner */}
          {pomodoro.status === "completed" && (
            <TimerAlarmBanner
              title={
                pomodoro.phase === "focus"
                  ? isIndonesian
                    ? "Sesi fokus selesai!"
                    : "Focus session completed!"
                  : isIndonesian
                    ? "Waktu istirahat selesai!"
                    : "Break finished!"
              }
              recoveredMessage={
                pomodoro.recoveredCompleted
                  ? isIndonesian
                    ? "Sesi ini selesai saat tab sedang tidak aktif atau perangkat tidur."
                    : "This session finished while the browser was inactive or asleep."
                  : undefined
              }
              primaryActionLabel={
                <>
                  {pomodoro.phase === "focus"
                    ? isIndonesian
                      ? "Lanjut Istirahat"
                      : "Start Break"
                    : isIndonesian
                      ? "Lanjut Fokus"
                      : "Next Focus"}
                  <ArrowRight size={14} />
                </>
              }
              onPrimaryAction={pomodoroNextAfterComplete}
              stopAlarmLabel={isIndonesian ? "Matikan Alarm" : "Stop Alarm"}
              onDismissAlarm={dismissAlarm}
            />
          )}

          {/* Primary Controls */}
          <div className={styles.primaryControls}>
            <ActionButton
              variant="primary"
              onClick={pomodoroStartPause}
              className={styles.mainCtaBtn}
            >
              {pomodoro.status === "running" ? (
                <>
                  <Pause size={17} /> {isIndonesian ? "Jeda" : "Pause"}
                </>
              ) : pomodoro.status === "paused" ? (
                <>
                  <Play size={17} /> {isIndonesian ? "Lanjutkan" : "Resume"}
                </>
              ) : (
                <>
                  <Play size={17} /> {isIndonesian ? "Mulai" : "Start"}
                </>
              )}
            </ActionButton>

            <ActionButton variant="secondary" onClick={pomodoroReset}>
              <RotateCcw size={15} /> {isIndonesian ? "Reset" : "Reset"}
            </ActionButton>

            <ActionButton variant="ghost" onClick={pomodoroSkip}>
              <SkipForward size={15} /> {isIndonesian ? "Lewati" : "Skip"}
            </ActionButton>
          </div>
        </div>

        {/* Presets */}
        <section
          className={`${styles.supportCard} ${styles.focusPresets}`}
          aria-label={isIndonesian ? "Preset fokus" : "Focus presets"}
        >
          <div className={styles.supportHead}>
            <h2>{isIndonesian ? "Preset Rutinitas Fokus" : "Focus Routine Presets"}</h2>
            <span className={styles.mutedText}>
              {isIndonesian
                ? "Preset dapat disesuaikan di Pengaturan"
                : "Adjust durations in Settings"}
            </span>
          </div>
          <div className={styles.presetGrid}>
            {POMODORO_PRESETS.map((preset) => {
              const active = pomodoroConfig.activePresetId === preset.id;
              return (
                <ActionButton
                  key={preset.id}
                  aria-pressed={active}
                  className={styles.presetCard}
                  onClick={() => applyPreset(preset.id)}
                >
                  <strong>{isIndonesian ? preset.labelId : preset.labelEn}</strong>
                  <span>
                    {preset.focusMinutes} / {preset.shortBreakMinutes} /{" "}
                    {preset.longBreakMinutes} {isIndonesian ? "mnt" : "min"}
                  </span>
                </ActionButton>
              );
            })}
          </div>
          <Image
            src="/mascot/ramu-pomodoro.webp"
            alt=""
            width={1728}
            height={2361}
            sizes="(min-width: 1220px) 146px, (min-width: 860px) 12vw, 80px"
            className={styles.pomodoroMascot}
          />
        </section>

        <PomodoroTasksStats />
      </div>

      <ConfirmDialog
        open={pendingPhase !== null}
        onClose={() => setPendingPhase(null)}
        onConfirm={() => {
          if (pendingPhase) pomodoroSwitchPhase(pendingPhase);
          setPendingPhase(null);
        }}
        eyebrow="Pomodoro"
        title={
          isIndonesian ? "Ganti sesi yang sedang berjalan?" : "Switch active session?"
        }
        description={
          isIndonesian
            ? "Timer yang sedang berjalan akan direset ke durasi sesi baru."
            : "Your currently running session will be reset to the new phase duration."
        }
        confirmLabel={isIndonesian ? "Ganti Sesi" : "Switch"}
        tone="danger"
      />

      <ConfirmDialog
        open={pendingPresetId !== null}
        onClose={() => setPendingPresetId(null)}
        onConfirm={() => {
          const preset = POMODORO_PRESETS.find((p) => p.id === pendingPresetId);
          if (preset) {
            pomodoroApplyConfig(
              {
                focusMinutes: preset.focusMinutes,
                shortBreakMinutes: preset.shortBreakMinutes,
                longBreakMinutes: preset.longBreakMinutes,
                activePresetId: preset.id,
              },
              true
            );
          }
          setPendingPresetId(null);
        }}
        eyebrow="Pomodoro"
        title={isIndonesian ? "Terapkan preset baru?" : "Apply new preset?"}
        description={
          isIndonesian
            ? "Menerapkan preset ini akan mereset sesi yang sedang berjalan."
            : "Applying this preset will reset your currently running session."
        }
        confirmLabel={isIndonesian ? "Terapkan" : "Apply"}
        tone="danger"
      />
    </TimeWorkspaceShell>
  );
}
