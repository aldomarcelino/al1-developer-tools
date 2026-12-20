/**
 * Formats countdown milliseconds as MM:SS or HH:MM:SS.
 */
export function formatCountdownMs(ms: number): string {
  const clamped = Math.max(0, Math.ceil(ms / 1000));
  const hours = Math.floor(clamped / 3600);
  const minutes = Math.floor((clamped % 3600) / 60);
  const seconds = clamped % 60;

  const pad = (n: number) => String(n).padStart(2, "0");
  if (hours > 0) {
    return `${pad(hours)}:${pad(minutes)}:${pad(seconds)}`;
  }
  return `${pad(minutes)}:${pad(seconds)}`;
}

/**
 * Formats stopwatch elapsed milliseconds as MM:SS.cc or HH:MM:SS.cc (or without .cc).
 * Handles durations exceeding 24 hours without wrapping.
 */
export function formatStopwatchMs(ms: number, showCentiseconds = true): string {
  const safe = Math.max(0, Math.floor(ms));
  const totalSeconds = Math.floor(safe / 1000);
  const hours = Math.floor(totalSeconds / 3600);
  const minutes = Math.floor((totalSeconds % 3600) / 60);
  const seconds = totalSeconds % 60;
  const centiseconds = Math.floor((safe % 1000) / 10);

  const pad = (n: number) => String(n).padStart(2, "0");
  const base =
    hours > 0
      ? `${pad(hours)}:${pad(minutes)}:${pad(seconds)}`
      : `${pad(minutes)}:${pad(seconds)}`;
  return showCentiseconds ? `${base}.${pad(centiseconds)}` : base;
}

/**
 * Parses common duration inputs like "5m", "1h 20m", "01:30:00", "10:00", or "90" (seconds).
 * Returns duration in milliseconds, or null if invalid or <= 0.
 */
export function parseDurationInput(raw: string): number | null {
  const s = raw.trim().toLowerCase();
  if (!s || s.startsWith("-")) return null;

  // Colon format: MM:SS or HH:MM:SS
  if (/^\d{1,3}:\d{1,2}(:\d{1,2})?$/.test(s)) {
    const parts = s.split(":").map(Number);
    if (parts.some((n) => !Number.isFinite(n) || n < 0)) return null;
    let totalSec = 0;
    if (parts.length === 2) {
      totalSec = parts[0] * 60 + parts[1];
    } else {
      totalSec = parts[0] * 3600 + parts[1] * 60 + parts[2];
    }
    return totalSec > 0 ? totalSec * 1000 : null;
  }

  // Unit tokens: 1h 20m 30s
  const unitMatches = Array.from(
    s.matchAll(/(\d+(?:\.\d+)?)\s*(h|hr|hrs|m|min|mins|s|sec|secs)\b/g)
  );
  if (unitMatches.length > 0) {
    let totalMs = 0;
    for (const match of unitMatches) {
      const val = Number(match[1]);
      const unit = match[2];
      if (!Number.isFinite(val) || val < 0) return null;
      if (unit.startsWith("h")) totalMs += val * 3_600_000;
      else if (unit.startsWith("m")) totalMs += val * 60_000;
      else totalMs += val * 1000;
    }
    const rounded = Math.round(totalMs);
    return rounded > 0 ? rounded : null;
  }

  // Plain number = seconds
  if (/^\d+$/.test(s)) {
    const sec = Number(s);
    return sec > 0 ? sec * 1000 : null;
  }

  return null;
}

export function splitMsToHms(ms: number): {
  hours: number;
  minutes: number;
  seconds: number;
} {
  const totalSec = Math.max(0, Math.round(ms / 1000));
  return {
    hours: Math.floor(totalSec / 3600),
    minutes: Math.floor((totalSec % 3600) / 60),
    seconds: totalSec % 60,
  };
}
