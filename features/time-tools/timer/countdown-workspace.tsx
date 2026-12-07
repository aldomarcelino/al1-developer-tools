"use client";

import { useEffect, useState } from "react";
import { Pause, Play, Plus, Repeat, RotateCcw, Trash2 } from "lucide-react";
import { ActionButton } from "@/components/ui/action-button";
import { NumberInput } from "@/components/ui/number-input";
import { useI18n } from "@/lib/i18n/context";
import { useDisplayNow, useTimeTools } from "../context/time-tools-context";
import { getCountdownRemainingMs } from "../core/time-engine";
import {
  formatCountdownMs,
  parseDurationInput,
  splitMsToHms,
} from "../core/time-formatting";
import { COUNTDOWN_PRESETS } from "../services/persistence-manager";
import { TimerAlarmBanner, TimerRingDisplay } from "../components/timer-ring-display";
import { TimeWorkspaceShell } from "../components/time-workspace-shell";
import styles from "../styles.module.css";

export function CountdownWorkspace() {
  const { locale } = useI18n();
  const isIndonesian = locale === "id";
  const {
    state,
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
    dismissAlarm,
  } = useTimeTools();

  const { countdown, extraCountdowns } = state;
  const anyExtraRunning = extraCountdowns.some((c) => c.status === "running");
  const now = useDisplayNow(countdown.status === "running" || anyExtraRunning, false);
  const [extraLabel, setExtraLabel] = useState("");
  const [extraDuration, setExtraDuration] = useState("5m");
  const remainingMs = getCountdownRemainingMs(countdown, now);
  const progress =
    countdown.durationMs > 0 ? 1 - remainingMs / countdown.durationMs : 0;

  const initialHms = splitMsToHms(countdown.durationMs);
  const [hours, setHours] = useState(String(initialHms.hours));
  const [minutes, setMinutes] = useState(String(initialHms.minutes));
  const [seconds, setSeconds] = useState(String(initialHms.seconds));
  const [quickInput, setQuickInput] = useState("");
  const [durationError, setDurationError] = useState("");

  useEffect(() => {
    const hms = splitMsToHms(countdown.durationMs);
    setHours(String(hms.hours));
    setMinutes(String(hms.minutes));
    setSeconds(String(hms.seconds));
  }, [countdown.durationMs]);

  function applyHms(hStr: string, mStr: string, sStr: string) {
    setHours(hStr);
    setMinutes(mStr);
    setSeconds(sStr);
    const h = Math.max(0, Math.floor(Number(hStr) || 0));
    const m = Math.max(0, Math.floor(Number(mStr) || 0));
    const s = Math.max(0, Math.floor(Number(sStr) || 0));
    const totalMs = (h * 3600 + m * 60 + s) * 1000;
    if (totalMs <= 0) {
      setDurationError(
        isIndonesian ? "Durasi harus lebih dari 0 detik." : "Duration must be greater than 0 seconds."
      );
      return;
    }
    setDurationError("");
    countdownSetDuration(totalMs);
  }

  function handleQuickParse() {
    const ms = parseDurationInput(quickInput);
    if (!ms) {
      setDurationError(
        isIndonesian
          ? "Format tidak valid. Contoh: 10:00, 5m, atau 1h 20m."
          : "Invalid format. Try 10:00, 5m, or 1h 20m."
      );
      return;
    }
    setDurationError("");
    setQuickInput("");
    countdownSetDuration(ms);
  }

  return (
    <TimeWorkspaceShell
      activeTool="timer"
      title={isIndonesian ? "Timer Hitung Mundur" : "Countdown Timer"}
      onShortcutStartPause={countdownStartPause}
      onShortcutReset={countdownReset}
    >
      <div className={styles.centerStage}>
        <div className={styles.ringCard}>
          <TimerRingDisplay
            progress={progress}
            accent={countdown.status === "completed" ? "orange" : "lime"}
            phaseLabel={
              countdown.status === "running"
                ? isIndonesian
                  ? "Berjalan"
                  : "Running"
                : countdown.status === "paused"
                  ? isIndonesian
                    ? "Dijeda"
                    : "Paused"
                  : countdown.status === "completed"
                    ? isIndonesian
                      ? "Selesai"
                      : "Completed"
                    : isIndonesian
                      ? "Siap"
                      : "Ready"
            }
            formattedTime={formatCountdownMs(remainingMs)}
            subtitle={`${isIndonesian ? "Target:" : "Duration:"} ${formatCountdownMs(
              countdown.durationMs
            )}`}
          />

          {countdown.status === "completed" && (
            <TimerAlarmBanner
              title={isIndonesian ? "Waktu habis!" : "Time is up!"}
              recoveredMessage={
                countdown.recoveredCompleted
                  ? isIndonesian
                    ? "Timer selesai saat tab sedang tidak aktif."
                    : "The timer finished while this page was inactive."
                  : undefined
              }
              primaryActionLabel={
                <>
                  <RotateCcw size={14} /> {isIndonesian ? "Ulangi" : "Restart"}
                </>
              }
              onPrimaryAction={countdownReset}
              stopAlarmLabel={isIndonesian ? "Matikan Alarm" : "Stop Alarm"}
              onDismissAlarm={dismissAlarm}
            />
          )}

          {/* Quick Add Time */}
          <div className={styles.quickAddRow}>
            {[
              { label: "+10s", ms: 10_000 },
              { label: "+30s", ms: 30_000 },
              { label: "+1m", ms: 60_000 },
              { label: "+5m", ms: 300_000 },
            ].map((item) => (
              <button
                key={item.label}
                type="button"
                className={styles.pillBtn}
                onClick={() => countdownAddTime(item.ms)}
              >
                <Plus size={12} /> {item.label.slice(1)}
              </button>
            ))}
          </div>

          {/* Primary Controls */}
          <div className={styles.primaryControls}>
            <ActionButton
              variant="primary"
              disabled={remainingMs <= 0 && countdown.status !== "completed"}
              onClick={countdownStartPause}
              className={styles.mainCtaBtn}
            >
              {countdown.status === "running" ? (
                <>
                  <Pause size={17} /> {isIndonesian ? "Jeda" : "Pause"}
                </>
              ) : countdown.status === "paused" ? (
                <>
                  <Play size={17} /> {isIndonesian ? "Lanjutkan" : "Resume"}
                </>
              ) : (
                <>
                  <Play size={17} /> {isIndonesian ? "Mulai" : "Start"}
                </>
              )}
            </ActionButton>

            <ActionButton variant="secondary" onClick={countdownReset}>
              <RotateCcw size={15} /> {isIndonesian ? "Reset" : "Reset"}
            </ActionButton>

            <button
              type="button"
              className={`${styles.pillBtn} ${countdown.repeat ? styles.presetCardActive : ""}`}
              aria-pressed={Boolean(countdown.repeat)}
              onClick={toggleCountdownRepeat}
            >
              <Repeat size={13} /> {isIndonesian ? "Ulangi" : "Repeat"}
            </button>
          </div>
        </div>

        {/* Duration Editor & Presets */}
        <section className={styles.supportCard} aria-label={isIndonesian ? "Atur durasi" : "Set duration"}>
          <div className={styles.supportHead}>
            <h2>{isIndonesian ? "Atur Durasi & Preset" : "Set Duration & Presets"}</h2>
          </div>

          <div className={styles.hmsRow}>
            <label className={styles.fieldCol}>
              <span>{isIndonesian ? "Jam" : "Hours"}</span>
              <NumberInput
                inputMode="numeric"
                min={0}
                max={99}
                value={hours}
                onChange={(e) => applyHms(e.target.value, minutes, seconds)}
              />
            </label>
            <label className={styles.fieldCol}>
              <span>{isIndonesian ? "Menit" : "Minutes"}</span>
              <NumberInput
                inputMode="numeric"
                min={0}
                max={59}
                value={minutes}
                onChange={(e) => applyHms(hours, e.target.value, seconds)}
              />
            </label>
            <label className={styles.fieldCol}>
              <span>{isIndonesian ? "Detik" : "Seconds"}</span>
              <NumberInput
                inputMode="numeric"
                min={0}
                max={59}
                value={seconds}
                onChange={(e) => applyHms(hours, minutes, e.target.value)}
              />
            </label>
          </div>

          <div className={styles.quickParseRow}>
            <input
              type="text"
              value={quickInput}
              placeholder={
                isIndonesian ? "Tempel durasi: 10:00, 5m, 1h 20m…" : "Paste duration: 10:00, 5m, 1h 20m…"
              }
              onChange={(e) => setQuickInput(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter") handleQuickParse();
              }}
            />
            <button type="button" className={styles.pillBtn} onClick={handleQuickParse}>
              {isIndonesian ? "Terapkan" : "Set"}
            </button>
          </div>

          {durationError && (
            <p className={styles.errorText} role="alert">
              {durationError}
            </p>
          )}

          <div className={styles.presetGrid}>
            {COUNTDOWN_PRESETS.map((preset) => {
              const active = countdown.durationMs === preset.durationMs;
              return (
                <button
                  key={preset.id}
                  type="button"
                  className={`${styles.presetCard} ${active ? styles.presetCardActive : ""}`}
                  onClick={() => {
                    setDurationError("");
                    countdownSetDuration(
                      preset.durationMs,
                      isIndonesian ? preset.labelId : preset.labelEn
                    );
                  }}
                >
                  <strong>{isIndonesian ? preset.labelId : preset.labelEn}</strong>
                  <span>{formatCountdownMs(preset.durationMs)}</span>
                </button>
              );
            })}
          </div>
        </section>

        {/* Multiple Independent Timers */}
        <section
          className={styles.supportCard}
          aria-label={isIndonesian ? "Timer tambahan" : "Additional timers"}
        >
          <div className={styles.supportHead}>
            <h2>
              {isIndonesian ? "Multi-Timer" : "Additional Timers"} ({extraCountdowns.length}/5)
            </h2>
            {extraCountdowns.length > 0 && (
              <div className={styles.lapHeadActions}>
                <button type="button" className={styles.pillBtn} onClick={pauseAllCountdowns}>
                  {isIndonesian ? "Jeda semua" : "Pause all"}
                </button>
                <button type="button" className={styles.pillBtn} onClick={resumeAllCountdowns}>
                  {isIndonesian ? "Lanjut semua" : "Resume all"}
                </button>
                {extraCountdowns.some((c) => c.status === "completed") && (
                  <button
                    type="button"
                    className={styles.pillBtn}
                    onClick={clearCompletedCountdowns}
                  >
                    {isIndonesian ? "Hapus selesai" : "Clear done"}
                  </button>
                )}
              </div>
            )}
          </div>

          {extraCountdowns.length < 5 && (
            <div className={styles.taskForm}>
              <input
                type="text"
                value={extraLabel}
                onChange={(e) => setExtraLabel(e.target.value)}
                placeholder={isIndonesian ? "Nama timer (mis. Kopi)…" : "Timer label (e.g. Tea)…"}
                className={styles.taskInput}
              />
              <input
                type="text"
                value={extraDuration}
                onChange={(e) => setExtraDuration(e.target.value)}
                placeholder="5m"
                className={styles.taskEstInput}
                aria-label="Duration"
              />
              <button
                type="button"
                className={styles.pillBtn}
                onClick={() => {
                  const ms = parseDurationInput(extraDuration);
                  if (!ms) {
                    setDurationError(
                      isIndonesian
                        ? "Durasi multi-timer tidak valid (contoh: 5m, 10:00)."
                        : "Invalid timer duration (e.g. 5m, 10:00)."
                    );
                    return;
                  }
                  setDurationError("");
                  addExtraCountdown(extraLabel, ms);
                  setExtraLabel("");
                }}
              >
                <Plus size={14} /> {isIndonesian ? "Tambah" : "Add"}
              </button>
            </div>
          )}

          {extraCountdowns.length > 0 && (
            <div className={styles.extraTimerGrid}>
              {extraCountdowns.map((item) => {
                const rem = getCountdownRemainingMs(item, now);
                return (
                  <div key={item.id} className={styles.extraTimerCard}>
                    <div className={styles.extraTimerTop}>
                      <strong>{item.label}</strong>
                      <button
                        type="button"
                        className={styles.globalIconBtn}
                        onClick={() => deleteExtraCountdown(item.id)}
                        aria-label="Delete timer"
                      >
                        <Trash2 size={13} />
                      </button>
                    </div>
                    <div className={styles.extraTimerDigits}>{formatCountdownMs(rem)}</div>
                    <div className={styles.extraTimerActions}>
                      <button
                        type="button"
                        className={styles.pillBtn}
                        onClick={() => toggleExtraCountdown(item.id)}
                      >
                        {item.status === "running"
                          ? isIndonesian
                            ? "Jeda"
                            : "Pause"
                          : isIndonesian
                            ? "Mulai"
                            : "Start"}
                      </button>
                      <button
                        type="button"
                        className={styles.pillBtn}
                        onClick={() => resetExtraCountdown(item.id)}
                      >
                        Reset
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </section>
      </div>
    </TimeWorkspaceShell>
  );
}
