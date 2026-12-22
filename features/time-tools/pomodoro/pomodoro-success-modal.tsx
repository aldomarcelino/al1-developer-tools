"use client";

import Image from "next/image";
import { useSyncExternalStore } from "react";
import { isPomodoroAlarmActive, subscribePomodoroAlarm } from "../services/audio-manager";
import { ArrowRight, CheckCircle2, Clock, Target } from "lucide-react";
import { ActionButton } from "@/components/ui/action-button";
import { ModalDialog } from "@/components/ui/modal-dialog";
import { useI18n } from "@/lib/i18n/context";
import type { PomodoroPhase, PomodoroTask } from "../types";
import styles from "./pomodoro-success-modal.module.css";

export interface PomodoroSuccessModalProps {
  nextPhase: PomodoroPhase;
  nextLabel: string;
  nextTime: string;
  startLabel: string;
  running: boolean;
  onSkip: () => void;
  pendingTask?: PomodoroTask;
  onCompleteTask: (taskId: string) => void;
  onContinueTask: () => void;
  phase: PomodoroPhase;
  durationMs: number;
  completedFocusSessions: number;
  completedCycle: boolean;
  filledDots: number;
  longBreakInterval: number;
  activeTaskTitle?: string | null;
  recoveredCompleted?: boolean;
  onClose: () => void;
  onStartNext: () => void;
  onStopAlarm: () => void;
}

export function PomodoroSuccessModal({
  nextPhase,
  nextLabel,
  nextTime,
  startLabel,
  running,
  onSkip,
  pendingTask,
  onCompleteTask,
  onContinueTask,
  phase,
  durationMs,
  completedFocusSessions,
  completedCycle,
  filledDots,
  longBreakInterval,
  activeTaskTitle,
  recoveredCompleted = false,
  onClose,
  onStartNext,
  onStopAlarm,
}: PomodoroSuccessModalProps) {
  const alarmActive = useSyncExternalStore(
    subscribePomodoroAlarm,
    isPomodoroAlarmActive,
    () => false
  );
  const { locale } = useI18n();
  const isIndonesian = locale === "id";

  const isFocus = phase === "focus";
  const isLongBreak = phase === "long-break";
  const accent = isFocus ? "orange" : isLongBreak ? "lilac" : "mint";

  const title = completedCycle
    ? isIndonesian
      ? "Siklus selesai!"
      : "Cycle completed!"
    : nextPhase === "long-break"
      ? isIndonesian
        ? "Sesi fokus terakhir selesai!"
        : "Final focus session complete!"
      : isFocus
        ? isIndonesian
          ? "Sesi fokus selesai!"
          : "Focus session completed!"
        : isLongBreak
          ? isIndonesian
            ? "Istirahat panjang selesai!"
            : "Long break finished!"
          : isIndonesian
            ? "Waktu istirahat selesai!"
            : "Break finished!";

  const primaryLabel = running
    ? isIndonesian
      ? "Lihat timer"
      : "View timer"
    : completedCycle
      ? isIndonesian
        ? "Mulai siklus berikutnya"
        : "Start next cycle"
      : startLabel;

  const durationLabel =
    durationMs < 60_000
      ? `${Math.max(1, Math.round(durationMs / 1000))} ${isIndonesian ? "dtk" : "sec"}`
      : `${Math.max(1, Math.round(durationMs / 60_000))} ${isIndonesian ? "mnt" : "min"}`;

  const cycleDots = Array.from({ length: longBreakInterval }, (_, i) => i + 1);

  return (
    <ModalDialog
      open
      onClose={onClose}
      title={title}
      maxWidth={460}
      className={styles.modal}
      bodyClassName={styles.body}
      footer={
        <>
          {alarmActive && (
            <ActionButton variant="ghost" onClick={onStopAlarm}>
              {isIndonesian ? "Matikan Alarm" : "Stop Alarm"}
            </ActionButton>
          )}
          <ActionButton
            className={styles.nextAction}
            variant="primary"
            autoFocus
            onClick={running ? onClose : onStartNext}
          >
            {primaryLabel}
            <ArrowRight size={15} aria-hidden="true" />
          </ActionButton>
        </>
      }
    >
      <div className={styles.stage} data-accent={accent}>
        <div className={styles.stageHalo} aria-hidden="true" />

        <div className={styles.confettiLayer} aria-hidden="true">
          <span className={`${styles.particle} ${styles.p1}`} />
          <span className={`${styles.particle} ${styles.p2}`} />
          <span className={`${styles.particle} ${styles.p3}`} />
          <span className={`${styles.particle} ${styles.p4}`} />
          <span className={`${styles.particle} ${styles.p5}`} />
          <span className={`${styles.particle} ${styles.p6}`} />
        </div>

        <div className={styles.mascotEntrance}>
          <Image
            src={
              isFocus
                ? "/mascot/ramu-pomodoro-complete.webp"
                : "/mascot/ramu-pomodoro-break.webp"
            }
            alt={
              isFocus
                ? isIndonesian
                  ? "Ramu merayakan sesi fokus yang selesai"
                  : "Ramu celebrating a completed focus session"
                : isIndonesian
                  ? "Ramu setelah istirahat"
                  : "Ramu after a break"
            }
            width={2048}
            height={2048}
            sizes="(max-width: 640px) 180px, 212px"
            loading="eager"
            className={styles.mascot}
          />
        </div>

        <div className={styles.groundShadow} aria-hidden="true" />
      </div>

      <div className={styles.summary}>
        <p className={styles.message}>
          {completedCycle ? (
            running ? (
              isIndonesian ? (
                `Siklus berikutnya sudah berjalan. Sisa waktu fokus ${nextTime}.`
              ) : (
                `Your next cycle has started. Focus time left: ${nextTime}.`
              )
            ) : isIndonesian ? (
              "Istirahat panjang selesai. Mulai siklus berikutnya saat kamu siap."
            ) : (
              "Your long break is over. Start the next cycle whenever you’re ready."
            )
          ) : (
            <>
              {nextLabel} · {nextTime}{" "}
              {running && (isIndonesian ? "(berjalan)" : "(running)")}
            </>
          )}
        </p>
        {pendingTask && (
          <div className={styles.taskPrompt}>
            <p>
              {pendingTask.title} · {pendingTask.completedSessions}/
              {pendingTask.estimatedSessions}{" "}
              {isIndonesian
                ? "sesi. Tugas sudah selesai?"
                : "sessions. Is this task done?"}
            </p>
            <div className={styles.chips}>
              <ActionButton size="sm" onClick={() => onCompleteTask(pendingTask.id)}>
                {isIndonesian ? "Tandai selesai" : "Mark done"}
              </ActionButton>
              <ActionButton variant="ghost" size="sm" onClick={onContinueTask}>
                {isIndonesian ? "Lanjutkan tugas" : "Keep working"}
              </ActionButton>
            </div>
          </div>
        )}
        {nextPhase !== "focus" && (
          <ActionButton variant="ghost" size="sm" onClick={onSkip}>
            {isIndonesian ? "Lewati istirahat" : "Skip break"}
          </ActionButton>
        )}

        {recoveredCompleted ? (
          <p className={styles.recoveredNote}>
            {isIndonesian
              ? "Sesi ini selesai saat tab sedang tidak aktif atau perangkat tidur."
              : "This session finished while the browser was inactive or asleep."}
          </p>
        ) : null}

        {!completedCycle && (
          <div className={styles.chips}>
            <span className={styles.chip}>
              <Clock size={13} aria-hidden="true" />
              {durationLabel}
            </span>
            <span className={`${styles.chip} ${styles.chipHighlight}`}>
              <CheckCircle2 size={13} aria-hidden="true" />
              {completedFocusSessions}{" "}
              {isIndonesian
                ? "sesi selesai"
                : completedFocusSessions === 1
                  ? "session completed"
                  : "sessions completed"}
            </span>
            {isFocus && activeTaskTitle && !pendingTask ? (
              <span
                className={`${styles.chip} ${styles.chipTask}`}
                title={activeTaskTitle}
              >
                <Target size={13} aria-hidden="true" />
                <span className={styles.chipTaskText}>{activeTaskTitle}</span>
              </span>
            ) : null}
          </div>
        )}

        {(!isLongBreak || completedCycle) && (
          <div
            className={styles.cycleRow}
            aria-label={
              isIndonesian
                ? `${filledDots} dari ${longBreakInterval} sesi selesai`
                : `${filledDots} of ${longBreakInterval} sessions done`
            }
          >
            {cycleDots.map((dot) => {
              const filled = dot <= filledDots;
              return (
                <span
                  key={dot}
                  className={`${styles.cycleDot} ${filled ? styles.cycleDotFilled : ""}`}
                />
              );
            })}
            <span className={styles.cycleLabel}>
              {isIndonesian
                ? `${filledDots} dari ${longBreakInterval} sesi selesai`
                : `${filledDots} of ${longBreakInterval} sessions done`}
            </span>
          </div>
        )}
      </div>
    </ModalDialog>
  );
}
