import { parseDate } from "../../../lib/holidays/date-utils.ts";
import {
  listExcludedDates,
  type WorkingDayOptions,
} from "../../../lib/holidays/working-days.ts";
import type { Holiday } from "../../../lib/holidays/types.ts";

export interface DateRange {
  start: string;
  end: string;
}

export type DayKind = "working" | "weekend" | "public" | "collective-leave";
export interface PlanningDay {
  date: string;
  weekday: number;
  kind: DayKind;
  holidays: Holiday[];
}

export interface Candidate {
  start: number;
  end: number;
  leave: number;
}

export interface Constraints {
  maxLeave: number;
  minimumDays: number;
  crossMonth: boolean;
  crossYear: boolean;
  blackouts: readonly DateRange[];
}

export type Strategy = "longest" | "efficient" | "combined" | "least";
export type Sort = Strategy | "nearest";

export function holidaysByDate(holidays: readonly Holiday[]) {
  const dates = new Map<string, Holiday[]>();
  for (const holiday of holidays) {
    const events = dates.get(holiday.date);
    if (events) events.push(holiday);
    else dates.set(holiday.date, [holiday]);
  }
  return dates;
}

export function planningDays(
  range: DateRange,
  options: WorkingDayOptions
): PlanningDay[] {
  const inclusivity = { ...options, includeStart: true, includeEnd: true };
  const exclusions = new Map(
    Array.from(
      listExcludedDates(range.start, range.end, inclusivity),
      ({ date, reason }) => [date, reason]
    )
  );
  const holidays = holidaysByDate(options.holidays ?? []);
  const end = parseDate(range.end);
  const days: PlanningDay[] = [];
  for (
    let day = parseDate(range.start);
    day.until(end).days >= 0;
    day = day.add({ days: 1 })
  ) {
    const date = day.toString();
    days.push({
      date,
      weekday: day.dayOfWeek,
      kind: exclusions.get(date) ?? "working",
      holidays: holidays.get(date) ?? [],
    });
  }
  return days;
}

export function yearRange(year: number): DateRange {
  return { start: `${year}-01-01`, end: `${year}-12-31` };
}

export function validRange(range: DateRange) {
  try {
    parseDate(range.start);
    parseDate(range.end);
    return range.start <= range.end;
  } catch {
    return false;
  }
}

function segments(days: readonly PlanningDay[], constraints: Constraints) {
  const result: Array<{ start: number; end: number }> = [];
  let start = 0;
  for (let index = 0; index < days.length; index++) {
    const { date } = days[index];
    const previous = days[index - 1]?.date;
    const boundary =
      previous &&
      ((!constraints.crossMonth && previous.slice(0, 7) !== date.slice(0, 7)) ||
        (!constraints.crossYear && previous.slice(0, 4) !== date.slice(0, 4)));
    const blackout = constraints.blackouts.some(
      (range) => range.start <= date && date <= range.end
    );
    if (!boundary && !blackout) continue;
    if (index > start) result.push({ start, end: index - 1 });
    start = index + Number(blackout);
  }
  if (start < days.length) result.push({ start, end: days.length - 1 });
  return result;
}

export function vacationLength(candidate: Candidate) {
  return candidate.end - candidate.start + 1;
}

export function generateCandidates(
  days: readonly PlanningDay[],
  constraints: Constraints,
  earliestDate?: string
): Candidate[] {
  const candidates: Candidate[] = [];
  // Keep indices relative to the full plan, even when today splits a run of days off.
  const first = earliestDate ? days.findIndex((day) => day.date >= earliestDate) : 0;
  if (first < 0) return [];
  for (const segment of segments(days, constraints)) {
    const firstStart = Math.max(first, segment.start);
    for (let start = firstStart; start <= segment.end; start++) {
      if (
        start > firstStart &&
        days[start].kind !== "working" &&
        days[start - 1].kind !== "working"
      )
        continue;
      let leave = 0;
      for (let end = start; end <= segment.end; end++) {
        if (days[end].kind === "working") leave++;
        if (leave > constraints.maxLeave) break;
        if (end - start + 1 < constraints.minimumDays) continue;
        if (
          end < segment.end &&
          days[end].kind !== "working" &&
          days[end + 1].kind !== "working"
        )
          continue;
        candidates.push({ start, end, leave });
      }
    }
  }
  return candidates;
}

export function compareCandidates(a: Candidate, b: Candidate, sort: Sort) {
  const longest = vacationLength(b) - vacationLength(a);
  const fewest = a.leave - b.leave;
  const nearest = a.start - b.start;
  if (sort === "nearest") return nearest || fewest || longest;
  if (sort === "least") return fewest || longest || nearest;
  if (sort === "efficient") {
    if (!a.leave || !b.leave)
      return Number(Boolean(a.leave)) - Number(Boolean(b.leave)) || longest || nearest;
    return (
      vacationLength(b) * a.leave - vacationLength(a) * b.leave ||
      longest ||
      fewest ||
      nearest
    );
  }
  return longest || fewest || nearest;
}

export function nonOverlappingAlternatives(
  candidates: readonly Candidate[],
  sort: Sort,
  limit: number
) {
  const result: Candidate[] = [];
  for (const candidate of [...candidates].sort((a, b) => compareCandidates(a, b, sort))) {
    if (result.some(({ start, end }) => start <= candidate.end && candidate.start <= end))
      continue;
    result.push(candidate);
    if (result.length === limit) break;
  }
  return result;
}

/** Exact budgeted scheduling. Keep one unscheduled date between separate vacations. */
export function optimizeCombined(
  candidates: readonly Candidate[],
  dayCount: number,
  budget: number
) {
  const eligible = candidates.filter(({ leave }) => leave > 0 && leave <= budget);
  if (!eligible.length) return [];
  const ending: Candidate[][] = Array.from({ length: dayCount }, () => []);
  for (const candidate of eligible) ending[candidate.end].push(candidate);
  const width = budget + 1;
  const scale = dayCount + 1;
  // One more vacation day beats any difference in the number of separate vacations.
  const score = new Int32Array((dayCount + 1) * width);
  const take: Array<Candidate | undefined> = new Array(score.length);
  for (let count = 1; count <= dayCount; count++) {
    for (let capacity = 0; capacity <= budget; capacity++) {
      const index = count * width + capacity;
      score[index] = score[index - width];
      for (const candidate of ending[count - 1]) {
        if (candidate.leave > capacity) continue;
        const prefix = Math.max(0, candidate.start - 1);
        const value =
          score[prefix * width + capacity - candidate.leave] +
          vacationLength(candidate) * scale -
          1;
        if (value > score[index]) {
          score[index] = value;
          take[index] = candidate;
        }
      }
    }
  }
  let capacity = budget;
  const bestDays = Math.ceil(score[dayCount * width + budget] / scale);
  while (
    capacity &&
    Math.ceil(score[dayCount * width + capacity - 1] / scale) === bestDays
  )
    capacity--;
  const plan: Candidate[] = [];
  let count = dayCount;
  while (count > 0) {
    const candidate = take[count * width + capacity];
    if (!candidate) {
      count--;
      continue;
    }
    plan.push(candidate);
    capacity -= candidate.leave;
    count = Math.max(0, candidate.start - 1);
  }
  return plan.reverse();
}

export function candidateRange(
  days: readonly PlanningDay[],
  candidate: Candidate
): DateRange {
  return { start: days[candidate.start].date, end: days[candidate.end].date };
}

export function rangesOverlap(a: DateRange, b: DateRange) {
  return a.start <= b.end && b.start <= a.end;
}

export function inspectPlan(
  days: readonly PlanningDay[],
  ranges: readonly DateRange[],
  constraints: Constraints
) {
  const index = new Map(days.map(({ date }, position) => [date, position]));
  const sections = segments(days, constraints);
  let used = 0;
  let total = 0;
  const entries = ranges.map((range) => {
    const start = index.get(range.start);
    const end = index.get(range.end);
    if (
      start === undefined ||
      end === undefined ||
      !sections.some((segment) => start >= segment.start && end <= segment.end)
    ) {
      return { range, candidate: null };
    }
    const leave = days
      .slice(start, end + 1)
      .filter(({ kind }) => kind === "working").length;
    if (leave > constraints.maxLeave || end - start + 1 < constraints.minimumDays) {
      return { range, candidate: null };
    }
    used += leave;
    total += end - start + 1;
    return { range, candidate: { start, end, leave } };
  });
  return { entries, used, total };
}

export const isPublic = ({ type }: Holiday) => type === "public" || type === "regional";

export function compareCalendars(calendars: readonly (readonly Holiday[])[]) {
  const indexes = calendars.map(holidaysByDate);
  const dates = [...new Set(indexes.flatMap((index) => [...index.keys()]))].sort();
  return dates.map((date) => {
    const cells = indexes.map((index) => index.get(date) ?? []);
    return { date, cells, count: cells.filter((cell) => cell.length).length };
  });
}
