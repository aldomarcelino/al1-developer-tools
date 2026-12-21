"use client";

import { useState } from "react";
import { Pause, Play, Plus, Repeat, RotateCcw, Trash2 } from "lucide-react";
import { ActionButton } from "@/components/ui/action-button";
import { NumberInput } from "@/components/ui/number-input";
import { TextField } from "@/components/ui/text-field";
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
  const progress = countdown.durationMs > 0 ? 1 - remainingMs / countdown.durationMs : 0;

  type HmsField = "hours" | "minutes" | "seconds";
  const hms = splitMsToHms(countdown.durationMs);
  const [focusedField, setFocusedField] = useState<HmsField | null>(null);
  const [fieldDraft, setFieldDraft] = useState("");
  const [quickInput, setQuickInput] = useState("");
  const [durationError, setDurationError] = useState("");

  function commitHmsValues(nextHours: number, nextMinutes: number, nextSeconds: number) {
    const h = Math.max(0, Math.min(99, Math.floor(nextHours)));
    const m = Math.max(0, Math.floor(nextMinutes));
    const s = Math.max(0, Math.floor(nextSeconds));
    const totalMs = (h * 3600 + m * 60 + s) * 1000;
    if (totalMs <= 0) return false;
    setDurationError("");
    countdownSetDuration(totalMs);
    return true;
  }

  function handleHmsFocus(field: HmsField, e: React.FocusEvent<HTMLInputElement>) {
    setFocusedField(field);
    const current = hms[field];
    if (current === 0) {
      setFieldDraft("");
    } else {
      setFieldDraft(String(current));
      requestAnimationFrame(() => e.target.select());
    }
  }

  function handleHmsChange(field: HmsField, raw: string) {
    const digits = raw.replace(/\D/g, "").slice(0, 2);
    const clean = digits.length > 1 ? String(Number(digits)) : digits;
    setFieldDraft(clean);

    const parsed = clean === "" ? 0 : Number(clean);
    const nextH = field === "hours" ? parsed : hms.hours;
    const nextM = field === "minutes" ? parsed : hms.minutes;
    const nextS = field === "seconds" ? parsed : hms.seconds;
    commitHmsValues(nextH, nextM, nextS);
  }

  function handleHmsBlur(field: HmsField) {
    const parsed = fieldDraft === "" ? 0 : Number(fieldDraft);
    const nextH = field === "hours" ? parsed : hms.hours;
    const nextM = field === "minutes" ? parsed : hms.minutes;
    const nextS = field === "seconds" ? parsed : hms.seconds;
    const totalMs = (nextH * 3600 + nextM * 60 + nextS) * 1000;

    if (fieldDraft !== "" && totalMs <= 0) {
      setDurationError(
        isIndonesian
          ? "Durasi harus lebih dari 0 detik."
          : "Duration must be greater than 0 seconds."
      );
    } else {
      setDurationError("");
    }
    setFocusedField(null);
  }

  function handleHmsKeyDown(
    field: HmsField,
    maxVal: number,
    e: React.KeyboardEvent<HTMLInputElement>
  ) {
    if (e.key !== "ArrowUp" && e.key !== "ArrowDown") return;
    e.preventDefault();
    const current = fieldDraft === "" ? 0 : Number(fieldDraft);
    const delta = e.key === "ArrowUp" ? 1 : -1;
    const next = Math.max(0, Math.min(maxVal, current + delta));
    handleHmsChange(field, String(next));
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
      <div className={`${styles.centerStage} ${styles.splitStage}`}>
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
              onPrimaryAction={countdownStartPause}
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
              <ActionButton
                key={item.label}
                size="sm"
                onClick={() => countdownAddTime(item.ms)}
              >
                <Plus size={12} /> {item.label.slice(1)}
              </ActionButton>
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

            <ActionButton
              active={Boolean(countdown.repeat)}
              aria-pressed={Boolean(countdown.repeat)}
              onClick={toggleCountdownRepeat}
            >
              <Repeat size={15} /> {isIndonesian ? "Ulangi" : "Repeat"}
            </ActionButton>
          </div>
        </div>

        {/* Duration Editor & Presets */}
        <section
          className={styles.supportCard}
          aria-label={isIndonesian ? "Atur durasi" : "Set duration"}
        >
          <div className={styles.supportHead}>
            <h2>{isIndonesian ? "Atur Durasi & Preset" : "Set Duration & Presets"}</h2>
          </div>

          <div className={styles.hmsRow}>
            {(
              [
                { field: "hours", label: isIndonesian ? "Jam" : "Hours", max: 99 },
                { field: "minutes", label: isIndonesian ? "Menit" : "Minutes", max: 59 },
                { field: "seconds", label: isIndonesian ? "Detik" : "Seconds", max: 59 },
              ] as const
            ).map(({ field, label, max }) => (
              <label key={field} className={styles.fieldCol}>
                <span>{label}</span>
                <NumberInput
                  type="text"
                  inputMode="numeric"
                  pattern="[0-9]*"
                  placeholder="0"
                  value={focusedField === field ? fieldDraft : String(hms[field])}
                  onFocus={(e) => handleHmsFocus(field, e)}
                  onBlur={() => handleHmsBlur(field)}
                  onChange={(e) => handleHmsChange(field, e.target.value)}
                  onKeyDown={(e) => handleHmsKeyDown(field, max, e)}
                />
              </label>
            ))}
          </div>

          <div className={styles.quickParseRow}>
            <TextField
              type="text"
              variant="basic"
              mono
              value={quickInput}
              aria-label={
                isIndonesian ? "Durasi timer dalam teks" : "Timer duration as text"
              }
              placeholder={
                isIndonesian
                  ? "Tempel durasi: 10:00, 5m, 1h 20m…"
                  : "Paste duration: 10:00, 5m, 1h 20m…"
              }
              onChange={(e) => setQuickInput(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter") handleQuickParse();
              }}
            />
            <ActionButton onClick={handleQuickParse}>
              {isIndonesian ? "Terapkan" : "Set"}
            </ActionButton>
          </div>

          {durationError && (
            <p className={styles.errorText} role="alert">
              {durationError}
            </p>
          )}

          <div className={`${styles.presetGrid} ${styles.durationPresets}`}>
            {COUNTDOWN_PRESETS.map((preset) => {
              const active = countdown.durationMs === preset.durationMs;
              return (
                <ActionButton
                  key={preset.id}
                  aria-pressed={active}
                  className={styles.presetCard}
                  onClick={() => {
                    setDurationError("");
                    countdownSetDuration(
                      preset.durationMs,
                      isIndonesian ? preset.labelId : preset.labelEn
                    );
                  }}
                >
                  <strong>{isIndonesian ? preset.labelId : preset.labelEn}</strong>
                </ActionButton>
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
              {isIndonesian ? "Multi-Timer" : "Additional Timers"} (
              {extraCountdowns.length}/5)
            </h2>
            {extraCountdowns.length > 0 && (
              <div className={styles.lapHeadActions}>
                <ActionButton size="sm" onClick={pauseAllCountdowns}>
                  {isIndonesian ? "Jeda semua" : "Pause all"}
                </ActionButton>
                <ActionButton size="sm" onClick={resumeAllCountdowns}>
                  {isIndonesian ? "Lanjut semua" : "Resume all"}
                </ActionButton>
                {extraCountdowns.some((c) => c.status === "completed") && (
                  <ActionButton size="sm" onClick={clearCompletedCountdowns}>
                    {isIndonesian ? "Hapus selesai" : "Clear done"}
                  </ActionButton>
                )}
              </div>
            )}
          </div>

          {extraCountdowns.length < 5 && (
            <div className={styles.taskForm}>
              <TextField
                type="text"
                variant="basic"
                value={extraLabel}
                onChange={(e) => setExtraLabel(e.target.value)}
                aria-label={
                  isIndonesian ? "Nama timer tambahan" : "Additional timer name"
                }
                placeholder={
                  isIndonesian ? "Nama timer (mis. Kopi)…" : "Timer label (e.g. Tea)…"
                }
                fieldClassName={styles.taskNameField}
              />
              <TextField
                type="text"
                variant="basic"
                mono
                value={extraDuration}
                onChange={(e) => setExtraDuration(e.target.value)}
                placeholder="5m"
                fieldClassName={styles.taskEstimateField}
                aria-label={
                  isIndonesian ? "Durasi timer tambahan" : "Additional timer duration"
                }
              />
              <ActionButton
                size="sm"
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
              </ActionButton>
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
                    <div className={styles.extraTimerDigits}>
                      {formatCountdownMs(rem)}
                      {item.status === "completed" && (
                        <span role="status" className={styles.completedBadge}>
                          {isIndonesian ? "Selesai" : "Completed"}
                        </span>
                      )}
                    </div>
                    <div className={styles.extraTimerActions}>
                      <ActionButton
                        size="sm"
                        onClick={() => toggleExtraCountdown(item.id)}
                      >
                        {item.status === "running"
                          ? isIndonesian
                            ? "Jeda"
                            : "Pause"
                          : item.status === "paused"
                            ? isIndonesian
                              ? "Lanjutkan"
                              : "Resume"
                            : isIndonesian
                              ? "Mulai"
                              : "Start"}
                      </ActionButton>
                      <ActionButton
                        size="sm"
                        onClick={() => resetExtraCountdown(item.id)}
                      >
                        Reset
                      </ActionButton>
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
