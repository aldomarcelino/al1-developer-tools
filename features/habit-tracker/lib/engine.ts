import { dayKey, monthStart, ordinal, weekday, weekStart } from "./dates.ts";
import type { Habit, Plan, Records, Workspace } from "./model.ts";

export type Status =
  | "done"
  | "exceeded"
  | "partial"
  | "progressed"
  | "pending"
  | "missed"
  | "skipped"
  | "rest"
  | "future";
export const success = (status: Status) => status === "done" || status === "exceeded";
export const flexible = (plan: Plan) =>
  plan.schedule.kind === "weekly" || plan.schedule.kind === "monthly";
export const measured = (metric: Plan["metric"]) => "target" in metric;

export function planOn(habit: Habit, date: string) {
  for (let i = habit.plans.length - 1; i >= 0; i--) {
    const plan = habit.plans[i];
    if (plan.from <= date) return plan;
  }
}

export function eligible(
  plan: Plan | undefined,
  date: string,
  vacations: Workspace["vacations"]
) {
  return (
    !!plan &&
    plan.state === "active" &&
    date >= plan.start &&
    (!plan.end || date <= plan.end) &&
    !vacations.some(({ from, to }) => date >= from && date <= to)
  );
}

export function scheduled(plan: Plan, date: string, day = ordinal(date)) {
  switch (plan.schedule.kind) {
    case "days":
      return plan.schedule.days.includes(weekday(day));
    case "interval":
      return (day - ordinal(plan.start)) % plan.schedule.interval === 0;
    case "dates":
      return plan.schedule.dates.includes(date);
    default:
      return true;
  }
}

export function statusOn(
  habit: Habit,
  records: Records,
  date: string,
  today: string,
  vacations: Workspace["vacations"],
  day = ordinal(date)
): Status {
  if (date > today) return "future";
  const plan = planOn(habit, date);
  if (!plan || !eligible(plan, date, vacations) || !scheduled(plan, date, day))
    return "rest";
  const entry = records[date];
  if (!entry || entry.status === "note")
    return date === today || flexible(plan) ? "pending" : "missed";
  if (entry.status === "skipped") return "skipped";
  if (entry.status === "missed" || entry.status === "lapse") return "missed";
  if (!measured(plan.metric)) return entry.status === "done" ? "done" : "pending";
  if (entry.status !== "value" || entry.value === undefined) return "pending";
  if (plan.metric.kind === "limit")
    return entry.value <= plan.metric.target ? "done" : "missed";
  return entry.value > plan.metric.target
    ? "exceeded"
    : entry.value === plan.metric.target
      ? "done"
      : date < today
        ? "progressed"
        : "partial";
}

export function periodBounds(plan: Plan, day: number) {
  if (plan.schedule.kind === "weekly") {
    const start = weekStart(day, plan.schedule.weekStart);
    return [start, start + 6] as const;
  }
  return [monthStart(day), monthStart(day, 1) - 1] as const;
}

export function periodProgress(
  habit: Habit,
  records: Records,
  plan: Plan,
  day: number,
  today: string,
  vacations: Workspace["vacations"]
) {
  const [start, end] = periodBounds(plan, day);
  const target = "target" in plan.schedule ? plan.schedule.target : 0;
  let count = 0,
    opportunities = 0,
    applicable = 0,
    skipped = 0;
  for (let current = start; current <= end; current++) {
    const date = dayKey(current);
    if (planOn(habit, date) !== plan) continue;
    applicable++;
    if (!eligible(plan, date, vacations)) continue;
    opportunities++;
    const value = statusOn(habit, records, date, today, vacations, current);
    if (success(value)) count++;
    if (value === "skipped") skipped++;
  }
  return {
    start,
    end,
    count,
    target,
    scored:
      count >= target ||
      (end < ordinal(today) &&
        applicable === end - start + 1 &&
        opportunities - skipped >= target),
  };
}

export function metrics(
  habit: Habit,
  records: Records,
  today: string,
  vacations: Workspace["vacations"],
  from = "",
  to = today
) {
  let current = 0,
    longest = 0,
    previous = 0,
    finished = 0,
    possible = 0,
    completed = 0,
    achievedPeriods = 0,
    totalPeriods = 0;
  const end = Math.min(ordinal(today), ordinal(to));
  const start = Math.max(ordinal(habit.plans[0].from), from ? ordinal(from) : -Infinity);
  let lastMode = "";
  let periodId = "";
  const add = (won: boolean, mode: string) => {
    if (mode !== lastMode) {
      current = 0;
      previous = 0;
      lastMode = mode;
    }
    if (won) {
      current++;
      longest = Math.max(longest, current);
    } else if (current) {
      previous = current;
      current = 0;
    }
  };
  for (let day = start; day <= end; day++) {
    const date = dayKey(day);
    const plan = planOn(habit, date);
    if (!plan || !eligible(plan, date, vacations) || !scheduled(plan, date, day))
      continue;
    const status = statusOn(habit, records, date, today, vacations, day);
    const won = success(status);
    if (won) completed++;
    if (flexible(plan)) {
      const [periodStart] = periodBounds(plan, day);
      const id = plan.from + ":" + periodStart;
      if (id === periodId) continue;
      periodId = id;
      const period = periodProgress(habit, records, plan, day, dayKey(end), vacations);
      if (!period.scored || (from && dayKey(period.end) < from)) continue;
      totalPeriods++;
      const met = period.count >= period.target;
      if (met) achievedPeriods++;
      add(met, plan.schedule.kind);
      continue;
    }
    if (status === "skipped" || (date === today && !won && status !== "missed")) continue;
    possible++;
    if (won) finished++;
    add(won, "fixed");
  }
  return {
    current,
    longest,
    previous,
    completed,
    finished,
    possible,
    achievedPeriods,
    totalPeriods,
    rate: possible ? finished / possible : null,
    periodRate: totalPeriods ? achievedPeriods / totalPeriods : null,
  };
}

export function dailySummary(
  habits: Habit[],
  workspace: Workspace,
  date: string,
  today: string,
  { includeFlexibleCheckIns = false } = {}
) {
  let completed = 0,
    scheduledCount = 0,
    partial = 0,
    missed = 0,
    skipped = 0,
    exceeded = 0;
  for (const habit of habits) {
    const status = statusOn(
      habit,
      workspace.records[habit.id] ?? {},
      date,
      today,
      workspace.vacations
    );
    if (status === "rest" || status === "future") continue;
    const plan = planOn(habit, date)!;
    if (flexible(plan) && (!includeFlexibleCheckIns || status === "pending")) continue;
    if (status === "skipped") {
      skipped++;
      continue;
    }
    scheduledCount++;
    if (success(status)) completed++;
    if (status === "exceeded") exceeded++;
    if (status === "partial" || status === "progressed") partial++;
    if (status === "missed") missed++;
  }
  return {
    completed,
    scheduled: scheduledCount,
    partial,
    missed,
    skipped,
    exceeded,
    rate: scheduledCount ? completed / scheduledCount : null,
  };
}
