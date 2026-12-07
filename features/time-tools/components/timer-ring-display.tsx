"use client";

import type { ReactNode } from "react";
import { CheckCircle2 } from "lucide-react";
import { ActionButton } from "@/components/ui/action-button";
import { ProgressRing } from "./progress-ring";
import styles from "../styles.module.css";

interface TimerRingDisplayProps {
  progress: number;
  accent: "orange" | "lime" | "mint" | "lilac";
  phaseLabel: string;
  formattedTime: string;
  subtitle: string;
}

/**
 * Shared circular progress ring + centered phase badge, tabular digits, and subtitle
 * used by Pomodoro and Countdown Timer.
 */
export function TimerRingDisplay({
  progress,
  accent,
  phaseLabel,
  formattedTime,
  subtitle,
}: TimerRingDisplayProps) {
  return (
    <div className={styles.ringWrap}>
      <ProgressRing
        progress={progress}
        accent={accent}
        label={`${phaseLabel} ${formattedTime}`}
      />
      <div className={styles.ringCenter}>
        <span className={styles.phasePill} data-accent={accent}>
          {phaseLabel}
        </span>
        <div
          className={`${styles.bigDigits} ${
            formattedTime.length > 5 ? styles.bigDigitsLong : ""
          }`}
          aria-live="off"
        >
          {formattedTime}
        </div>
        <span className={styles.cycleText}>{subtitle}</span>
      </div>
    </div>
  );
}

interface TimerAlarmBannerProps {
  title: string;
  recoveredMessage?: string;
  primaryActionLabel: ReactNode;
  onPrimaryAction: () => void;
  stopAlarmLabel: string;
  onDismissAlarm: () => void;
}

/**
 * Shared completion / recovered-alarm banner for Pomodoro and Countdown Timer.
 */
export function TimerAlarmBanner({
  title,
  recoveredMessage,
  primaryActionLabel,
  onPrimaryAction,
  stopAlarmLabel,
  onDismissAlarm,
}: TimerAlarmBannerProps) {
  return (
    <div className={styles.completionBanner} role="status" aria-live="polite">
      <div className={styles.completionText}>
        <CheckCircle2 size={18} />
        <div>
          <strong>{title}</strong>
          {recoveredMessage ? <p>{recoveredMessage}</p> : null}
        </div>
      </div>
      <div className={styles.completionActions}>
        <ActionButton variant="primary" onClick={onPrimaryAction}>
          {primaryActionLabel}
        </ActionButton>
        <ActionButton variant="ghost" onClick={onDismissAlarm}>
          {stopAlarmLabel}
        </ActionButton>
      </div>
    </div>
  );
}
