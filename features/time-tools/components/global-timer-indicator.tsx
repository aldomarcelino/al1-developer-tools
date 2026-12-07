"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState } from "react";
import { Pause, Play, Timer, X } from "lucide-react";
import { useDisplayNow, useTimeTools } from "../context/time-tools-context";
import {
  getCountdownRemainingMs,
  getPomodoroRemainingMs,
  getStopwatchElapsedMs,
} from "../core/time-engine";
import { formatCountdownMs, formatStopwatchMs } from "../core/time-formatting";
import styles from "../styles.module.css";

/**
 * Non-intrusive global active-timer indicator shown when a timer is running
 * while the user is browsing other Ramupod pages.
 */
export function GlobalTimerIndicator() {
  const pathname = usePathname();
  const {
    state,
    hydrated,
    pomodoroStartPause,
    stopwatchStartPause,
    countdownStartPause,
  } = useTimeTools();
  const [dismissed, setDismissed] = useState(false);

  const pomoRunning = state.pomodoro.status === "running" && pathname !== "/tools/pomodoro";
  const swRunning = state.stopwatch.status === "running" && pathname !== "/tools/stopwatch";
  const cdRunning = state.countdown.status === "running" && pathname !== "/tools/timer";

  const activeKind = pomoRunning
    ? "pomodoro"
    : cdRunning
      ? "timer"
      : swRunning
        ? "stopwatch"
        : null;

  const now = useDisplayNow(Boolean(activeKind) && !dismissed, false);

  if (!hydrated || !state.settings.showGlobalIndicator || !activeKind || dismissed) {
    return null;
  }

  let href = "/tools/pomodoro";
  let label = "Pomodoro";
  let display = "";
  let onToggle = pomodoroStartPause;

  if (activeKind === "pomodoro") {
    href = "/tools/pomodoro";
    label = state.pomodoro.phase === "focus" ? "Focus" : "Break";
    display = formatCountdownMs(getPomodoroRemainingMs(state.pomodoro, now));
    onToggle = pomodoroStartPause;
  } else if (activeKind === "timer") {
    href = "/tools/timer";
    label = state.countdown.label || "Timer";
    display = formatCountdownMs(getCountdownRemainingMs(state.countdown, now));
    onToggle = countdownStartPause;
  } else {
    href = "/tools/stopwatch";
    label = "Stopwatch";
    display = formatStopwatchMs(getStopwatchElapsedMs(state.stopwatch, now), false);
    onToggle = stopwatchStartPause;
  }

  const isRunning =
    (activeKind === "pomodoro" && state.pomodoro.status === "running") ||
    (activeKind === "timer" && state.countdown.status === "running") ||
    (activeKind === "stopwatch" && state.stopwatch.status === "running");

  return (
    <aside className={styles.globalIndicator} aria-label="Active timer">
      <Link href={href} className={styles.globalLink}>
        <Timer size={14} aria-hidden="true" />
        <span className={styles.globalLabel}>{label}</span>
        <strong className={styles.globalDigits}>{display}</strong>
      </Link>
      <button
        type="button"
        className={styles.globalIconBtn}
        onClick={onToggle}
        aria-label={isRunning ? "Pause timer" : "Resume timer"}
      >
        {isRunning ? <Pause size={13} /> : <Play size={13} />}
      </button>
      <button
        type="button"
        className={styles.globalIconBtn}
        onClick={() => setDismissed(true)}
        aria-label="Dismiss indicator"
      >
        <X size={13} />
      </button>
    </aside>
  );
}
