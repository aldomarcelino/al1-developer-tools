import type { FocusSessionRecord, PomodoroTask } from "../types";

export type StatsPeriod = "today" | "week" | "month" | "custom";

export function localDateKey(date: Date): string {
  const year = String(date.getFullYear()).padStart(4, "0");
  const month = String(date.getMonth() + 1).padStart(2, "0");
  return `${year}-${month}-${String(date.getDate()).padStart(2, "0")}`;
}

// Use UTC only for arithmetic on calendar dates, so DST never changes the day count.
const dayNumber = (key: string) => Date.parse(key + "T00:00:00Z") / 86400000;
const dateAt = (day: number) => new Date(day * 86400000).toISOString().slice(0, 10);

export function periodStart(today: string, period: Exclude<StatsPeriod, "custom">) {
  return dateAt(dayNumber(today) - (period === "week" ? 6 : period === "month" ? 29 : 0));
}

export function focusStats(
  history: FocusSessionRecord[],
  completed: PomodoroTask[],
  start: string,
  end: string,
  locale: string
) {
  const first = dayNumber(start);
  const count = dayNumber(end) - first + 1;
  if (!Number.isInteger(count) || count < 1) return null;

  const includes = (key: string) => key >= start && key <= end;
  const sessions = history.filter((record) => includes(record.dateKey));
  const tasks = completed.filter(
    (task) =>
      task.completedAt != null && includes(localDateKey(new Date(task.completedAt)))
  );
  const dateLabel = new Intl.DateTimeFormat(locale, {
    day: "numeric",
    month: "short",
    timeZone: "UTC",
  });
  const weekday = new Intl.DateTimeFormat(locale, { weekday: "short", timeZone: "UTC" });
  const label = (key: string) => dateLabel.format(new Date(key));
  const hourly = count === 1;
  // Bound the graph independently of the number of dates in a custom range.
  const step = Math.ceil(count / 7);
  const bars = Array.from({ length: hourly ? 6 : Math.ceil(count / step) }, (_, i) => {
    const from = dateAt(first + i * step);
    const to = dateAt(first + Math.min(count - 1, (i + 1) * step - 1));
    const time = (hour: number) => String(hour).padStart(2, "0") + ":00";
    return {
      label: hourly
        ? time(i * 4)
        : step === 1
          ? weekday.format(new Date(from))
          : from.slice(5).split("-").reverse().join("/"),
      detail: hourly
        ? `${time(i * 4)}–${time((i + 1) * 4)}`
        : from === to
          ? label(from)
          : `${label(from)}–${label(to)}`,
      durationMs: 0,
      sessions: 0,
    };
  });
  let durationMs = 0;
  for (const record of sessions) {
    const index = hourly
      ? Math.floor(new Date(record.completedAt).getHours() / 4)
      : Math.floor((dayNumber(record.dateKey) - first) / step);
    bars[index].durationMs += record.durationMs;
    bars[index].sessions++;
    durationMs += record.durationMs;
  }
  return {
    start,
    end,
    count,
    step,
    bars,
    durationMs,
    sessions,
    tasks,
    activeDays: new Set(sessions.map((record) => record.dateKey)).size,
    maxMs: Math.max(1, ...bars.map((bar) => bar.durationMs)),
  };
}

export type FocusStats = NonNullable<ReturnType<typeof focusStats>>;
