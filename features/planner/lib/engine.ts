import { BRAND_COLORS } from "../../../lib/brand-colors.ts";
import { Temporal } from "@js-temporal/polyfill";
import {
  addDays,
  addMonths,
  addYears,
  diffDays,
  isOverdueTask,
  startOfWeek,
  weekdayOf,
} from "./dates.ts";
import type {
  Category,
  PlannerTask,
  PlannerWorkspaceData,
  RecurrenceException,
  RecurrenceRule,
  TaskStatus,
  TimeBlock,
} from "./model.ts";

export interface BlockOccurrence {
  occurrenceKey: string;
  blockId: string;
  taskId?: string;
  kind: TimeBlock["kind"];
  title: string;
  notes: string;
  date: string;
  originalDate: string;
  startMinutes: number | null;
  endMinutes: number | null;
  allDay: boolean;
  categoryId: string;
  customColor?: string;
  timeZone: string;
  isRecurring: boolean;
  isCompleted: boolean;
  isModified: boolean;
}

export interface PositionedBlock extends BlockOccurrence {
  lane: number;
  laneCount: number;
  hasConflict: boolean;
}

export interface DayWorkloadSummary {
  availableMinutes: number;
  occupiedMinutes: number;
  totalScheduledMinutes: number;
  overlappingMinutes: number;
  remainingMinutes: number;
  isOverloaded: boolean;
  unscheduledEstimatedMinutes: number;
  byCategory: Array<{ categoryId: string; minutes: number }>;
}

function generateOccurrenceDates(
  anchorDate: string,
  rule: RecurrenceRule | null,
  rangeStart: string,
  rangeEnd: string
): string[] {
  if (!rule) {
    return anchorDate >= rangeStart && anchorDate <= rangeEnd ? [anchorDate] : [];
  }

  const effectiveEnd =
    rule.endType === "on_date" && rule.endDate && rule.endDate < rangeEnd
      ? rule.endDate
      : rangeEnd;

  if (anchorDate > effectiveEnd) return [];

  const maxCount =
    rule.endType === "after_count" && rule.count ? rule.count : Number.POSITIVE_INFINITY;
  const interval = Math.max(1, rule.interval || 1);
  const results: string[] = [];

  if (rule.freq === "daily") {
    let emitted = 0;
    let cursor = anchorDate;
    if (cursor < rangeStart) {
      const gap = diffDays(cursor, rangeStart);
      const steps = Math.floor(gap / interval);
      cursor = addDays(cursor, steps * interval);
      emitted += steps;
    }
    while (cursor <= effectiveEnd && emitted < maxCount) {
      if (cursor >= rangeStart) results.push(cursor);
      emitted++;
      cursor = addDays(cursor, interval);
    }
    return results;
  }

  if (rule.freq === "weekdays") {
    let emitted = 0;
    let cursor = anchorDate;
    while (cursor <= effectiveEnd && emitted < maxCount) {
      const wd = weekdayOf(cursor);
      if (wd >= 1 && wd <= 5) {
        if (cursor >= rangeStart) results.push(cursor);
        emitted++;
      }
      cursor = addDays(cursor, 1);
    }
    return results;
  }

  if (rule.freq === "weekly" || rule.freq === "custom_days") {
    const weekdays =
      rule.byWeekdays && rule.byWeekdays.length > 0
        ? [...new Set(rule.byWeekdays)].sort((a, b) => a - b)
        : [weekdayOf(anchorDate)];
    const weekdaySet = new Set(weekdays);
    let emitted = 0;
    // Walk week-by-week from anchorDate's Sunday-based week
    const anchorWeekStart = startOfWeek(anchorDate, 0);
    let weekOffset = 0;
    while (emitted < maxCount) {
      const wkStart = addDays(anchorWeekStart, weekOffset * 7 * interval);
      if (wkStart > effectiveEnd) break;
      for (let d = 0; d < 7; d++) {
        const candidate = addDays(wkStart, d);
        if (candidate < anchorDate) continue;
        if (candidate > effectiveEnd) return results;
        if (weekdaySet.has(weekdayOf(candidate))) {
          if (candidate >= rangeStart) results.push(candidate);
          emitted++;
          if (emitted >= maxCount) return results;
        }
      }
      weekOffset++;
    }
    return results;
  }

  if (rule.freq === "monthly") {
    const anchorPd = Temporal.PlainDate.from(anchorDate);
    const desiredDay = rule.monthDay ?? anchorPd.day;
    let step = 0;
    let emitted = 0;
    while (emitted < maxCount) {
      const shifted = anchorPd.add(
        { months: step * interval },
        { overflow: "constrain" }
      );
      const clampedDay = Math.min(desiredDay, shifted.daysInMonth);
      const candidate = shifted.with({ day: clampedDay }).toString();
      if (candidate > effectiveEnd) break;
      if (candidate >= anchorDate) {
        if (candidate >= rangeStart) results.push(candidate);
        emitted++;
      }
      step++;
    }
    return results;
  }

  if (rule.freq === "yearly") {
    let step = 0;
    let emitted = 0;
    while (emitted < maxCount) {
      const candidate = addYears(anchorDate, step * interval);
      if (candidate > effectiveEnd) break;
      if (candidate >= rangeStart) results.push(candidate);
      emitted++;
      step++;
    }
    return results;
  }

  return results;
}

export function expandBlocksInRange(
  blocks: TimeBlock[],
  exceptions: RecurrenceException[],
  tasksById: Map<string, PlannerTask>,
  rangeStart: string,
  rangeEnd: string
): BlockOccurrence[] {
  const excMap = new Map<string, RecurrenceException>();
  for (const exc of exceptions) {
    if (exc.targetType === "block") {
      excMap.set(`${exc.parentId}::${exc.occurrenceDate}`, exc);
    }
  }

  const out: BlockOccurrence[] = [];

  for (const block of blocks) {
    const linkedTask = block.taskId ? tasksById.get(block.taskId) : undefined;
    const dates = generateOccurrenceDates(
      block.date,
      block.recurrence,
      rangeStart,
      rangeEnd
    );

    for (const origDate of dates) {
      const exc = excMap.get(`${block.id}::${origDate}`);
      if (exc?.action === "skip") continue;

      const actualDate = exc?.overrideDate ?? origDate;
      if (actualDate < rangeStart || actualDate > rangeEnd) continue;

      const isCompleted =
        exc?.action === "completed" ||
        exc?.overrideStatus === "completed" ||
        (linkedTask ? linkedTask.status === "completed" : false);

      out.push({
        occurrenceKey: `${block.id}::${origDate}`,
        blockId: block.id,
        taskId: block.taskId,
        kind: block.kind,
        title: exc?.overrideTitle ?? linkedTask?.title ?? block.title,
        notes: exc?.overrideNotes ?? block.notes,
        date: actualDate,
        originalDate: origDate,
        startMinutes:
          exc?.overrideStartMinutes !== undefined
            ? exc.overrideStartMinutes
            : block.startMinutes,
        endMinutes:
          exc?.overrideEndMinutes !== undefined
            ? exc.overrideEndMinutes
            : block.endMinutes,
        allDay: exc?.overrideAllDay !== undefined ? exc.overrideAllDay : block.allDay,
        categoryId: exc?.overrideCategoryId ?? linkedTask?.categoryId ?? block.categoryId,
        customColor: linkedTask?.customColor ?? block.customColor,
        timeZone: block.timeZone,
        isRecurring: Boolean(block.recurrence),
        isCompleted,
        isModified: exc?.action === "modified",
      });
    }
  }

  // Also include modified exceptions whose originalDate fell outside [rangeStart, rangeEnd]
  // but whose overrideDate was moved INTO [rangeStart, rangeEnd].
  const seenKeys = new Set(out.map((o) => o.occurrenceKey));
  for (const exc of exceptions) {
    if (
      exc.targetType !== "block" ||
      exc.action !== "modified" ||
      !exc.overrideDate ||
      exc.overrideDate < rangeStart ||
      exc.overrideDate > rangeEnd
    ) {
      continue;
    }
    const key = `${exc.parentId}::${exc.occurrenceDate}`;
    if (seenKeys.has(key)) continue;
    const block = blocks.find((b) => b.id === exc.parentId);
    if (!block) continue;
    const linkedTask = block.taskId ? tasksById.get(block.taskId) : undefined;
    out.push({
      occurrenceKey: key,
      blockId: block.id,
      taskId: block.taskId,
      kind: block.kind,
      title: exc.overrideTitle ?? linkedTask?.title ?? block.title,
      notes: exc.overrideNotes ?? block.notes,
      date: exc.overrideDate,
      originalDate: exc.occurrenceDate,
      startMinutes:
        exc.overrideStartMinutes !== undefined
          ? exc.overrideStartMinutes
          : block.startMinutes,
      endMinutes:
        exc.overrideEndMinutes !== undefined ? exc.overrideEndMinutes : block.endMinutes,
      allDay: exc.overrideAllDay !== undefined ? exc.overrideAllDay : block.allDay,
      categoryId: exc.overrideCategoryId ?? linkedTask?.categoryId ?? block.categoryId,
      customColor: linkedTask?.customColor ?? block.customColor,
      timeZone: block.timeZone,
      isRecurring: Boolean(block.recurrence),
      isCompleted:
        exc.overrideStatus === "completed" ||
        (linkedTask ? linkedTask.status === "completed" : false),
      isModified: true,
    });
  }

  return out.sort((a, b) => {
    if (a.date !== b.date) return a.date.localeCompare(b.date);
    if (a.allDay !== b.allDay) return a.allDay ? -1 : 1;
    return (a.startMinutes ?? 0) - (b.startMinutes ?? 0);
  });
}

/**
 * Assigns overlap lanes to timed block occurrences for a single day.
 * Guarantees deterministic, non-overlapping visual columns for overlapping events.
 */
export function assignOverlapLanes(dayBlocks: BlockOccurrence[]): PositionedBlock[] {
  const timed = dayBlocks
    .filter((b) => !b.allDay && b.startMinutes !== null && b.endMinutes !== null)
    .sort((a, b) => {
      const startDiff = (a.startMinutes ?? 0) - (b.startMinutes ?? 0);
      if (startDiff !== 0) return startDiff;
      return (b.endMinutes ?? 0) - (a.endMinutes ?? 0);
    });

  if (timed.length === 0) return [];

  // Cluster connected overlapping intervals
  const clusters: BlockOccurrence[][] = [];
  let currentCluster: BlockOccurrence[] = [];
  let clusterEnd = -1;

  for (const item of timed) {
    const s = item.startMinutes ?? 0;
    const e = item.endMinutes ?? s + 30;
    if (currentCluster.length === 0 || s < clusterEnd) {
      currentCluster.push(item);
      clusterEnd = Math.max(clusterEnd, e);
    } else {
      clusters.push(currentCluster);
      currentCluster = [item];
      clusterEnd = e;
    }
  }
  if (currentCluster.length > 0) clusters.push(currentCluster);

  const positioned: PositionedBlock[] = [];
  for (const cluster of clusters) {
    const laneEnds: number[] = [];
    const assigned: Array<{ item: BlockOccurrence; lane: number }> = [];

    for (const item of cluster) {
      const s = item.startMinutes ?? 0;
      const e = item.endMinutes ?? s + 30;
      let lane = laneEnds.findIndex((end) => end <= s);
      if (lane === -1) {
        lane = laneEnds.length;
        laneEnds.push(e);
      } else {
        laneEnds[lane] = e;
      }
      assigned.push({ item, lane });
    }

    const laneCount = Math.max(1, laneEnds.length);
    const hasConflict = laneCount > 1;
    for (const { item, lane } of assigned) {
      positioned.push({
        ...item,
        lane,
        laneCount,
        hasConflict,
      });
    }
  }

  return positioned;
}

/**
 * Computes day workload using the union of overlapping time intervals
 * so overlapping events do not inflate occupied calendar time.
 */
export function computeDayWorkload(
  dayOccurrences: BlockOccurrence[],
  unscheduledTasks: PlannerTask[],
  workStartHour: number,
  workEndHour: number
): DayWorkloadSummary {
  const availableMinutes = Math.max(60, (workEndHour - workStartHour) * 60);
  const intervals: Array<[number, number]> = [];
  let totalScheduledMinutes = 0;
  const catMap = new Map<string, number>();

  for (const occ of dayOccurrences) {
    if (occ.allDay || occ.startMinutes === null || occ.endMinutes === null) continue;
    const s = Math.max(0, occ.startMinutes);
    const e = Math.min(1440, Math.max(s + 5, occ.endMinutes));
    const dur = e - s;
    totalScheduledMinutes += dur;
    intervals.push([s, e]);
    catMap.set(occ.categoryId, (catMap.get(occ.categoryId) ?? 0) + dur);
  }

  // Merge intervals for true occupied calendar time
  intervals.sort((a, b) => a[0] - b[0] || a[1] - b[1]);
  let occupiedMinutes = 0;
  let curStart = -1;
  let curEnd = -1;
  for (const [s, e] of intervals) {
    if (curStart === -1) {
      curStart = s;
      curEnd = e;
    } else if (s <= curEnd) {
      curEnd = Math.max(curEnd, e);
    } else {
      occupiedMinutes += curEnd - curStart;
      curStart = s;
      curEnd = e;
    }
  }
  if (curStart !== -1) {
    occupiedMinutes += curEnd - curStart;
  }

  const overlappingMinutes = Math.max(0, totalScheduledMinutes - occupiedMinutes);
  const remainingMinutes = Math.max(0, availableMinutes - occupiedMinutes);
  const unscheduledEstimatedMinutes = unscheduledTasks
    .filter((t) => !t.archived && t.status !== "completed" && t.status !== "cancelled")
    .reduce((sum, t) => sum + t.estimatedMinutes, 0);

  const byCategory = [...catMap.entries()]
    .map(([categoryId, minutes]) => ({ categoryId, minutes }))
    .sort((a, b) => b.minutes - a.minutes);

  return {
    availableMinutes,
    occupiedMinutes,
    totalScheduledMinutes,
    overlappingMinutes,
    remainingMinutes,
    isOverloaded: occupiedMinutes > availableMinutes,
    unscheduledEstimatedMinutes,
    byCategory,
  };
}

export interface PlannerInsights {
  completedToday: number;
  completedThisWeek: number;
  dailyCompletionRate: number | null;
  weeklyCompletionRate: number | null;
  completedPrioritiesToday: number;
  totalPrioritiesToday: number;
  overdueCount: number;
  plannedMinutesByCategory: Array<{ categoryId: string; minutes: number }>;
  totalPlannedMinutesWeek: number;
  busiestDay: { date: string; minutes: number } | null;
  dailyBarData: Array<{ date: string; plannedMinutes: number; completedTasks: number }>;
}

/**
 * Computes transparent productivity insights.
 * Cancelled tasks are excluded from completion rate denominators.
 */
export function computeInsights(
  data: PlannerWorkspaceData,
  todayStr: string,
  anchorDate: string,
  weekStartsOn: 0 | 1
): PlannerInsights {
  const weekStart = startOfWeek(anchorDate, weekStartsOn);
  const weekEnd = addDays(weekStart, 6);
  const weekDays = Array.from({ length: 7 }, (_, i) => addDays(weekStart, i));

  const tasksById = new Map(data.tasks.map((t) => [t.id, t]));
  const weekBlocks = expandBlocksInRange(
    data.blocks,
    data.exceptions,
    tasksById,
    weekStart,
    weekEnd
  );

  // Eligible tasks (exclude cancelled & archived)
  const eligibleTasks = data.tasks.filter((t) => !t.archived && t.status !== "cancelled");

  const todayBlockTaskIds = new Set(
    weekBlocks
      .filter((b) => b.date === todayStr && b.taskId)
      .map((b) => b.taskId as string)
  );
  const todayEligible = eligibleTasks.filter(
    (t) =>
      t.dueDate === todayStr ||
      todayBlockTaskIds.has(t.id) ||
      (data.dailyPriorities[todayStr]?.includes(t.id) ?? false)
  );
  const completedToday = todayEligible.filter((t) => t.status === "completed").length;
  const dailyCompletionRate =
    todayEligible.length > 0 ? completedToday / todayEligible.length : null;

  const weekBlockTaskIds = new Set(
    weekBlocks.filter((b) => b.taskId).map((b) => b.taskId as string)
  );
  const weekEligible = eligibleTasks.filter(
    (t) =>
      (t.dueDate !== null && t.dueDate >= weekStart && t.dueDate <= weekEnd) ||
      weekBlockTaskIds.has(t.id) ||
      weekDays.some((d) => data.dailyPriorities[d]?.includes(t.id))
  );
  const completedThisWeek = weekEligible.filter((t) => t.status === "completed").length;
  const weeklyCompletionRate =
    weekEligible.length > 0 ? completedThisWeek / weekEligible.length : null;

  const todayPriorities = (data.dailyPriorities[todayStr] ?? [])
    .map((id) => tasksById.get(id))
    .filter((t): t is PlannerTask => Boolean(t));
  const completedPrioritiesToday = todayPriorities.filter(
    (t) => t.status === "completed"
  ).length;

  const overdueCount = data.tasks.filter((t) => isOverdueTask(t, todayStr)).length;

  const catMinutes = new Map<string, number>();
  const dayMinutes = new Map<string, number>();
  let totalPlannedMinutesWeek = 0;

  for (const occ of weekBlocks) {
    if (occ.allDay || occ.startMinutes === null || occ.endMinutes === null) continue;
    const dur = Math.max(0, occ.endMinutes - occ.startMinutes);
    totalPlannedMinutesWeek += dur;
    catMinutes.set(occ.categoryId, (catMinutes.get(occ.categoryId) ?? 0) + dur);
    dayMinutes.set(occ.date, (dayMinutes.get(occ.date) ?? 0) + dur);
  }

  const dailyBarData = weekDays.map((date) => {
    const mins = dayMinutes.get(date) ?? 0;
    const completedOnDay = eligibleTasks.filter(
      (t) => t.status === "completed" && t.dueDate === date
    ).length;
    return { date, plannedMinutes: mins, completedTasks: completedOnDay };
  });

  let busiestDay: { date: string; minutes: number } | null = null;
  for (const d of dailyBarData) {
    if (d.plannedMinutes > 0 && (!busiestDay || d.plannedMinutes > busiestDay.minutes)) {
      busiestDay = { date: d.date, minutes: d.plannedMinutes };
    }
  }

  return {
    completedToday,
    completedThisWeek,
    dailyCompletionRate,
    weeklyCompletionRate,
    completedPrioritiesToday,
    totalPrioritiesToday: todayPriorities.length,
    overdueCount,
    plannedMinutesByCategory: [...catMinutes.entries()]
      .map(([categoryId, minutes]) => ({ categoryId, minutes }))
      .sort((a, b) => b.minutes - a.minutes),
    totalPlannedMinutesWeek,
    busiestDay,
    dailyBarData,
  };
}

export interface ParsedQuickAdd {
  title: string;
  date: string | null;
  startMinutes: number | null;
  durationMinutes: number;
  recurrence: RecurrenceRule | null;
  matchedHints: string[];
}

const WEEKDAY_TOKENS: Array<[RegExp, number]> = [
  [/\b(sun|sunday|minggu|ahad)\b/i, 0],
  [/\b(mon|monday|senin)\b/i, 1],
  [/\b(tue|tuesday|selasa)\b/i, 2],
  [/\b(wed|wednesday|rabu)\b/i, 3],
  [/\b(thu|thursday|kamis)\b/i, 4],
  [/\b(fri|friday|jumat)\b/i, 5],
  [/\b(sat|saturday|sabtu)\b/i, 6],
];

/**
 * Deterministic natural-language quick-add parser (no AI required).
 * Supports English and Indonesian date, time, duration, and weekly recurrence tokens.
 */
export function parseQuickAdd(input: string, todayStr: string): ParsedQuickAdd {
  let working = input.trim();
  const matchedHints: string[] = [];
  let date: string | null = null;
  let startMinutes: number | null = null;
  let durationMinutes = 60;
  let recurrence: RecurrenceRule | null = null;

  // 1. Recurrence: "every Tuesday", "setiap Selasa", "every day", "setiap hari", "weekdays"
  const everyDayMatch = working.match(
    /\b(every\s+day|daily|setiap\s+hari|tiap\s+hari)\b/i
  );
  if (everyDayMatch) {
    recurrence = { freq: "daily", interval: 1, endType: "never" };
    matchedHints.push(everyDayMatch[0]);
    working = working.replace(everyDayMatch[0], " ");
  } else {
    const weekdayMatch = working.match(/\b(weekdays|hari\s+kerja)\b/i);
    if (weekdayMatch) {
      recurrence = { freq: "weekdays", interval: 1, endType: "never" };
      matchedHints.push(weekdayMatch[0]);
      working = working.replace(weekdayMatch[0], " ");
    } else {
      const everyWdMatch = working.match(
        /\b(?:every|setiap|tiap)\s+(sun|sunday|minggu|mon|monday|senin|tue|tuesday|selasa|wed|wednesday|rabu|thu|thursday|kamis|fri|friday|jumat|sat|saturday|sabtu)\b/i
      );
      if (everyWdMatch) {
        const found = WEEKDAY_TOKENS.find(([re]) => re.test(everyWdMatch[1]));
        if (found) {
          recurrence = {
            freq: "weekly",
            interval: 1,
            byWeekdays: [found[1]],
            endType: "never",
          };
          const currentWd = weekdayOf(todayStr);
          const delta = (found[1] - currentWd + 7) % 7;
          date = addDays(todayStr, delta);
          matchedHints.push(everyWdMatch[0]);
          working = working.replace(everyWdMatch[0], " ");
        }
      }
    }
  }

  // 2. Relative dates: today/hari ini, tomorrow/besok, next <weekday>, <weekday>
  const todayMatch = working.match(/\b(today|hari\s+ini)\b/i);
  if (todayMatch) {
    date = todayStr;
    matchedHints.push(todayMatch[0]);
    working = working.replace(todayMatch[0], " ");
  } else {
    const tomorrowMatch = working.match(/\b(tomorrow|tmr|besok)\b/i);
    if (tomorrowMatch) {
      date = addDays(todayStr, 1);
      matchedHints.push(tomorrowMatch[0]);
      working = working.replace(tomorrowMatch[0], " ");
    } else if (!date) {
      const nextWdMatch = working.match(
        /\b(?:next\s+)?(sun|sunday|minggu|mon|monday|senin|tue|tuesday|selasa|wed|wednesday|rabu|thu|thursday|kamis|fri|friday|jumat|sat|saturday|sabtu)(?:\s+depan)?\b/i
      );
      if (nextWdMatch) {
        const found = WEEKDAY_TOKENS.find(([re]) => re.test(nextWdMatch[1]));
        if (found) {
          const currentWd = weekdayOf(todayStr);
          let delta = (found[1] - currentWd + 7) % 7;
          if (delta === 0 || /\b(next|depan)\b/i.test(nextWdMatch[0])) {
            delta = delta === 0 ? 7 : delta;
          }
          date = addDays(todayStr, delta);
          matchedHints.push(nextWdMatch[0]);
          working = working.replace(nextWdMatch[0], " ");
        }
      }
    }
  }

  // 3. Duration: "for 1 hour", "for 90 min", "selama 2 jam", "selama 45 menit"
  const durMatch = working.match(
    /\b(?:for|selama)\s+(\d+(?:\.\d+)?)\s*(hours?|hrs?|h|jam|minutes?|mins?|m|menit|mnt)\b/i
  );
  if (durMatch) {
    const val = parseFloat(durMatch[1]);
    const unit = durMatch[2].toLowerCase();
    if (unit.startsWith("h") || unit === "jam") {
      durationMinutes = Math.max(5, Math.min(720, Math.round(val * 60)));
    } else {
      durationMinutes = Math.max(5, Math.min(720, Math.round(val)));
    }
    matchedHints.push(durMatch[0]);
    working = working.replace(durMatch[0], " ");
  }

  // 4. Time: "at 10am", "at 2:30 pm", "jam 14:00", "pukul 09.30", "2pm", "14:00"
  const timeMatch = working.match(
    /\b(?:at|jam|pukul)?\s*(\d{1,2})(?:[:.](\d{2}))?\s*(am|pm)?\b/i
  );
  if (timeMatch) {
    const rawHour = parseInt(timeMatch[1], 10);
    const rawMin = timeMatch[2] ? parseInt(timeMatch[2], 10) : 0;
    const meridiem = timeMatch[3]?.toLowerCase();
    const hasPrefixOrSuffix =
      /^(at|jam|pukul)/i.test(timeMatch[0].trim()) ||
      Boolean(meridiem) ||
      Boolean(timeMatch[2]);

    if (
      hasPrefixOrSuffix &&
      rawHour >= 0 &&
      rawHour <= 23 &&
      rawMin >= 0 &&
      rawMin <= 59
    ) {
      let hour = rawHour;
      if (meridiem === "pm" && hour < 12) hour += 12;
      if (meridiem === "am" && hour === 12) hour = 0;
      startMinutes = hour * 60 + rawMin;
      matchedHints.push(timeMatch[0].trim());
      working = working.replace(timeMatch[0], " ");
    }
  }

  const title = working.replace(/\s+/g, " ").trim() || input.trim();

  return {
    title,
    date,
    startMinutes,
    durationMinutes,
    recurrence,
    matchedHints,
  };
}

export function categoryColor(
  categories: Category[],
  categoryId: string,
  customColor?: string
): string {
  if (customColor) return customColor;
  return categories.find((c) => c.id === categoryId)?.color ?? BRAND_COLORS.orange;
}

export function isTaskActive(status: TaskStatus): boolean {
  return status === "todo" || status === "in_progress";
}

export function stepRecurrenceEndCheck(
  rule: RecurrenceRule | null,
  nextDate: string
): boolean {
  if (!rule) return false;
  if (rule.endType === "on_date" && rule.endDate) {
    return nextDate <= rule.endDate;
  }
  return true;
}

export function nextMonthDate(dateStr: string): string {
  return addMonths(dateStr, 1);
}
