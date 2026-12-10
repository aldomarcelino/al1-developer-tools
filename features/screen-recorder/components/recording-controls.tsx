"use client";

import React from "react";
import { Play, Pause, Square, CircleDot, Loader2, Video } from "lucide-react";
import { useI18n } from "@/lib/i18n/context";
import type { RecordingStatus } from "../hooks/use-screen-recorder";
import { formatDuration } from "../lib/format-time";
import styles from "../styles.module.css";

const copyByLocale = {
  en: {
    rec: "REC",
    paused: "PAUSED",
    startRecording: "Start Recording",
    selectScreen: "Select a screen, window, or tab in your browser...",
    packaging: "Packaging recording locally...",
    pauseTitle: "Pause recording",
    pause: "Pause",
    resumeTitle: "Resume recording",
    resume: "Resume",
    stopTitle: "Stop recording and preview",
    stop: "Stop Recording",
  },
  id: {
    rec: "MEREKAM",
    paused: "JEDA",
    startRecording: "Mulai Rekam",
    selectScreen: "Pilih layar, jendela, atau tab di browser Anda...",
    packaging: "Menyimpan rekaman secara lokal...",
    pauseTitle: "Jeda rekaman",
    pause: "Jeda",
    resumeTitle: "Lanjutkan rekaman",
    resume: "Lanjutkan",
    stopTitle: "Hentikan rekaman & lihat pratinjau",
    stop: "Hentikan Rekaman",
  },
} as const;

interface RecordingControlsProps {
  status: RecordingStatus;
  duration: number;
  onStart: () => void;
  onPause: () => void;
  onResume: () => void;
  onStop: () => void;
  disabled?: boolean;
}

export function RecordingControls({
  status,
  duration,
  onStart,
  onPause,
  onResume,
  onStop,
  disabled = false,
}: RecordingControlsProps) {
  const { locale } = useI18n();
  const copy = copyByLocale[locale];
  const isRecording = status === "recording";
  const isPaused = status === "paused";
  const isRequesting = status === "requesting";
  const isProcessing = status === "processing";
  const isActive = isRecording || isPaused;

  return (
    <div className={styles.controlsBar}>
      {/* Timer and Active State Badge */}
      {isActive && (
        <div className={styles.timerBadgeContainer}>
          <div
            className={`${styles.statusPill} ${
              isRecording ? styles.statusPillRecording : styles.statusPillPaused
            }`}
          >
            <CircleDot
              size={14}
              className={isRecording ? styles.pulsingDot : styles.pausedDot}
            />
            <span>{isRecording ? copy.rec : copy.paused}</span>
          </div>
          <div className={styles.timerDisplay} aria-live="polite">
            {formatDuration(duration)}
          </div>
        </div>
      )}

      {/* Main Buttons */}
      <div className={styles.buttonsGroup}>
        {status === "idle" && (
          <button
            type="button"
            className={`${styles.recordButton} ${styles.recordButtonStart}`}
            onClick={onStart}
            disabled={disabled}
          >
            <Video size={17} />
            <span>{copy.startRecording}</span>
          </button>
        )}

        {isRequesting && (
          <div className={styles.requestingState}>
            <Loader2 size={20} className={styles.spinner} />
            <span>{copy.selectScreen}</span>
          </div>
        )}

        {isProcessing && (
          <div className={styles.requestingState}>
            <Loader2 size={20} className={styles.spinner} />
            <span>{copy.packaging}</span>
          </div>
        )}

        {isActive && (
          <>
            {isRecording ? (
              <button
                type="button"
                className={styles.controlBtnSecondary}
                onClick={onPause}
                title={copy.pauseTitle}
              >
                <Pause size={18} />
                <span>{copy.pause}</span>
              </button>
            ) : (
              <button
                type="button"
                className={styles.controlBtnSecondary}
                onClick={onResume}
                title={copy.resumeTitle}
              >
                <Play size={18} />
                <span>{copy.resume}</span>
              </button>
            )}

            <button
              type="button"
              className={styles.controlBtnStop}
              onClick={onStop}
              title={copy.stopTitle}
            >
              <Square size={18} fill="currentColor" />
              <span>{copy.stop}</span>
            </button>
          </>
        )}
      </div>
    </div>
  );
}
