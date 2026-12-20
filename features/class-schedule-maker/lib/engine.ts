import { BRAND_COLORS } from "../../../lib/brand-colors.ts";
import {
  formatMinutes,
  getOrderedWeekdays,
  mergeIntervals,
  sessionEffectiveRange,
  WEEKDAY_NAMES_EN,
} from "./time.ts";
import type {
  AcademicInsights,
  ClassSession,
  Course,
  ScheduleConflict,
  ScheduleDocument,
  Weekday,
} from "./types.ts";

export function contrastTextColor(bgHex: string): string {
  const clean = bgHex.replace(/^#/, "").trim();
  if (!/^[0-9a-fA-F]{6}$/.test(clean)) return BRAND_COLORS.ink;
  const r = parseInt(clean.slice(0, 2), 16);
  const g = parseInt(clean.slice(2, 4), 16);
  const b = parseInt(clean.slice(4, 6), 16);
  // Relative luminance YIQ check tuned for bold card backgrounds
  const yiq = (r * 299 + g * 587 + b * 114) / 1000;
  return yiq >= 145 ? BRAND_COLORS.ink : BRAND_COLORS.surface;
}

export function detectScheduleConflicts(schedule: ScheduleDocument): ScheduleConflict[] {
  const conflicts: ScheduleConflict[] = [];
  const courseMap = new Map<string, Course>(schedule.courses.map((c) => [c.id, c]));
  const {
    startMin: visStart,
    endMin: visEnd,
    minBreakMin,
    timeFormat,
  } = schedule.settings;

  const byDay = new Map<Weekday, ClassSession[]>();
  for (const session of schedule.sessions) {
    const course = courseMap.get(session.courseId);
    const courseName = course?.name || "Untitled Course";

    if (
      session.startMin === session.endMin ||
      (!session.overnight && session.endMin < session.startMin)
    ) {
      conflicts.push({
        id: `invalid-${session.id}`,
        kind: "invalid_time",
        day: session.day,
        sessionIds: [session.id],
        startMin: session.startMin,
        endMin: session.endMin,
        message: `${courseName} on ${WEEKDAY_NAMES_EN[session.day]} has an invalid time range (${formatMinutes(
          session.startMin,
          timeFormat
        )} - ${formatMinutes(session.endMin, timeFormat)}).`,
      });
    }

    const [effStart, effEnd] = sessionEffectiveRange(session);
    if (effStart < visStart || (!session.overnight && effEnd > visEnd)) {
      conflicts.push({
        id: `range-${session.id}`,
        kind: "out_of_range",
        day: session.day,
        sessionIds: [session.id],
        startMin: session.startMin,
        endMin: session.endMin,
        message: `${courseName} (${formatMinutes(session.startMin, timeFormat)} - ${formatMinutes(
          session.endMin,
          timeFormat
        )}) falls outside visible hours (${formatMinutes(visStart, timeFormat)} - ${formatMinutes(
          visEnd,
          timeFormat
        )}).`,
      });
    }

    const list = byDay.get(session.day) ?? [];
    list.push(session);
    byDay.set(session.day, list);
  }

  for (const [day, list] of byDay.entries()) {
    const sorted = [...list].sort(
      (a, b) => a.startMin - b.startMin || a.endMin - b.endMin
    );
    for (let i = 0; i < sorted.length; i++) {
      const a = sorted[i];
      const [aStart, aEnd] = sessionEffectiveRange(a);
      const aName = courseMap.get(a.courseId)?.name || "Class A";

      for (let j = i + 1; j < sorted.length; j++) {
        const b = sorted[j];
        const [bStart, bEnd] = sessionEffectiveRange(b);
        const bName = courseMap.get(b.courseId)?.name || "Class B";

        if (a.courseId === b.courseId && aStart === bStart && aEnd === bEnd) {
          conflicts.push({
            id: `dup-${a.id}-${b.id}`,
            kind: "duplicate",
            day,
            sessionIds: [a.id, b.id],
            startMin: aStart,
            endMin: aEnd,
            message: `Duplicate session for ${aName} on ${WEEKDAY_NAMES_EN[day]} at ${formatMinutes(
              aStart,
              timeFormat
            )}.`,
          });
          continue;
        }

        const overlapStart = Math.max(aStart, bStart);
        const overlapEnd = Math.min(aEnd, bEnd);
        if (overlapStart < overlapEnd) {
          const retained = Boolean(a.allowOverlap || b.allowOverlap);
          conflicts.push({
            id: `ov-${a.id}-${b.id}`,
            kind: retained ? "retained_overlap" : "overlap",
            day,
            sessionIds: [a.id, b.id],
            startMin: overlapStart,
            endMin: overlapEnd,
            message: `${aName} overlaps with ${bName} on ${WEEKDAY_NAMES_EN[day]} from ${formatMinutes(
              overlapStart,
              timeFormat
            )} to ${formatMinutes(overlapEnd, timeFormat)}.`,
          });
        } else if (minBreakMin > 0 && bStart >= aEnd) {
          const gap = bStart - aEnd;
          if (gap > 0 && gap < minBreakMin) {
            conflicts.push({
              id: `brk-${a.id}-${b.id}`,
              kind: "short_break",
              day,
              sessionIds: [a.id, b.id],
              startMin: aEnd,
              endMin: bStart,
              message: `Short break (${gap}m) between ${aName} and ${bName} on ${WEEKDAY_NAMES_EN[day]} (preferred minimum: ${minBreakMin}m).`,
            });
          }
        }
      }
    }
  }

  return conflicts;
}

export function computeAcademicInsights(schedule: ScheduleDocument): AcademicInsights {
  const conflicts = detectScheduleConflicts(schedule);
  const conflictCount = conflicts.filter(
    (c) => c.kind === "overlap" || c.kind === "invalid_time" || c.kind === "duplicate"
  ).length;
  const shortBreakCount = conflicts.filter((c) => c.kind === "short_break").length;

  const activeCourseIds = new Set(schedule.sessions.map((s) => s.courseId));
  const totalSubjects = activeCourseIds.size;
  const totalSessions = schedule.sessions.length;

  // Count each course's credits ONCE even when it has multiple weekly sessions
  let totalCredits = 0;
  for (const course of schedule.courses) {
    if (
      activeCourseIds.has(course.id) &&
      typeof course.credits === "number" &&
      course.credits > 0
    ) {
      totalCredits += course.credits;
    }
  }

  const orderedDays = getOrderedWeekdays(
    schedule.settings.firstDayOfWeek,
    schedule.settings.visibleDays
  );

  const minutesByDay: Record<Weekday, number> = {
    0: 0,
    1: 0,
    2: 0,
    3: 0,
    4: 0,
    5: 0,
    6: 0,
  };
  const freeTimeByDay: Record<Weekday, Array<{ startMin: number; endMin: number }>> = {
    0: [],
    1: [],
    2: [],
    3: [],
    4: [],
    5: [],
    6: [],
  };

  let totalScheduledMinutes = 0;
  let earliestStartMin: number | null = null;
  let latestEndMin: number | null = null;
  let busiestDay: Weekday | null = null;
  let busiestMinutes = 0;
  let longestBreakMin = 0;

  const ftStart = schedule.settings.freeTimeStartMin;
  const ftEnd = schedule.settings.freeTimeEndMin;

  for (let d = 0; d < 7; d++) {
    const day = d as Weekday;
    const daySessions = schedule.sessions.filter((s) => s.day === day);
    const intervals = daySessions.map((s) => sessionEffectiveRange(s));
    const merged = mergeIntervals(intervals);

    let dayMinutes = 0;
    for (const [s, e] of merged) {
      dayMinutes += Math.max(0, e - s);
      if (earliestStartMin === null || s < earliestStartMin) earliestStartMin = s;
      if (latestEndMin === null || e > latestEndMin) latestEndMin = e;
    }
    minutesByDay[day] = dayMinutes;
    totalScheduledMinutes += dayMinutes;

    if (dayMinutes > busiestMinutes) {
      busiestMinutes = dayMinutes;
      busiestDay = day;
    }

    // Break between consecutive merged blocks
    for (let i = 1; i < merged.length; i++) {
      const gap = merged[i][0] - merged[i - 1][1];
      if (gap > longestBreakMin) longestBreakMin = gap;
    }

    // Free time within user-configured freeTimeStartMin..freeTimeEndMin
    if (ftEnd > ftStart) {
      let cursor = ftStart;
      for (const [s, e] of merged) {
        const clampedStart = Math.max(ftStart, s);
        const clampedEnd = Math.min(ftEnd, e);
        if (clampedEnd <= clampedStart) continue;
        if (clampedStart > cursor) {
          freeTimeByDay[day].push({ startMin: cursor, endMin: clampedStart });
        }
        cursor = Math.max(cursor, clampedEnd);
      }
      if (cursor < ftEnd) {
        freeTimeByDay[day].push({ startMin: cursor, endMin: ftEnd });
      }
    }
  }

  const activeDays = orderedDays.filter((d) => minutesByDay[d] > 0).length;
  const freeDays = Math.max(0, orderedDays.length - activeDays);

  return {
    totalSubjects,
    totalSessions,
    totalCredits,
    totalScheduledMinutes,
    activeDays,
    freeDays,
    earliestStartMin,
    latestEndMin,
    busiestDay,
    longestBreakMin,
    conflictCount,
    shortBreakCount,
    minutesByDay,
    freeTimeByDay,
  };
}

export interface PositionedSession {
  session: ClassSession;
  lane: number;
  laneCount: number;
  startMin: number;
  endMin: number;
}

/**
 * Computes horizontal lanes for overlapping sessions on a single day so cards
 * render cleanly side-by-side without overlapping text.
 */
export function computeDayOverlapLanes(sessions: ClassSession[]): PositionedSession[] {
  if (sessions.length === 0) return [];
  const sorted = [...sessions]
    .map((session) => {
      const [startMin, endMin] = sessionEffectiveRange(session);
      return { session, startMin, endMin };
    })
    .sort((a, b) => a.startMin - b.startMin || a.endMin - b.endMin);

  // Group into connected overlap clusters
  const clusters: Array<typeof sorted> = [];
  let currentCluster: typeof sorted = [];
  let clusterEnd = -1;

  for (const item of sorted) {
    if (currentCluster.length === 0 || item.startMin < clusterEnd) {
      currentCluster.push(item);
      clusterEnd = Math.max(clusterEnd, item.endMin);
    } else {
      clusters.push(currentCluster);
      currentCluster = [item];
      clusterEnd = item.endMin;
    }
  }
  if (currentCluster.length > 0) clusters.push(currentCluster);

  const output: PositionedSession[] = [];
  for (const cluster of clusters) {
    const laneEnds: number[] = [];
    const assigned: Array<{ item: (typeof sorted)[number]; lane: number }> = [];

    for (const item of cluster) {
      let lane = laneEnds.findIndex((end) => end <= item.startMin);
      if (lane === -1) {
        lane = laneEnds.length;
        laneEnds.push(item.endMin);
      } else {
        laneEnds[lane] = item.endMin;
      }
      assigned.push({ item, lane });
    }

    const laneCount = Math.max(1, laneEnds.length);
    for (const entry of assigned) {
      output.push({
        session: entry.item.session,
        lane: entry.lane,
        laneCount,
        startMin: entry.item.startMin,
        endMin: entry.item.endMin,
      });
    }
  }

  return output;
}

export interface ScheduleComparisonRow {
  scheduleId: string;
  name: string;
  semester?: string;
  insights: AcademicInsights;
}

export function compareSchedules(schedules: ScheduleDocument[]): ScheduleComparisonRow[] {
  return schedules.map((s) => ({
    scheduleId: s.id,
    name: s.settings.name,
    semester: s.settings.semester,
    insights: computeAcademicInsights(s),
  }));
}
