import type { ContentItem, ContentWorkspace, PlatformId } from "../types";

export type ScheduleNoticeKind =
  "overlap" | "overload" | "gap" | "missed_target" | "slot_suggestion";

export interface ScheduleNotice {
  id: string;
  kind: ScheduleNoticeKind;
  severity: "info" | "warning";
  date?: string;
  platform?: PlatformId;
  itemIds?: string[];
  suggestedTime?: string;
  meta?: Record<string, string | number>;
}

export function formatIsoDate(date: Date): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, "0");
  const d = String(date.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

export function addDaysIso(isoDate: string, deltaDays: number): string {
  const [y, m, d] = isoDate.split("-").map(Number);
  const dt = new Date(y, (m || 1) - 1, (d || 1) + deltaDays);
  return formatIsoDate(dt);
}

export function getWeekStartIso(isoDate: string): string {
  const [y, m, d] = isoDate.split("-").map(Number);
  const dt = new Date(y, (m || 1) - 1, d || 1);
  // Monday as start of week (0=Sun -> offset 6, 1=Mon -> offset 0)
  const day = dt.getDay();
  const diff = day === 0 ? -6 : 1 - day;
  dt.setDate(dt.getDate() + diff);
  return formatIsoDate(dt);
}

function timeToMinutes(hhmm: string | null): number | null {
  if (!hhmm || !/^\d{2}:\d{2}$/.test(hhmm)) return null;
  const [h, m] = hhmm.split(":").map(Number);
  return h * 60 + m;
}

/**
 * Deterministic scheduling diagnostics derived solely from user-entered workspace
 * dates, times, estimated effort, and publishing preferences.
 */
export function analyzeSchedule(
  workspace: ContentWorkspace,
  referenceDateIso: string,
  options?: { overloadMinutesThreshold?: number; maxGapDays?: number }
): ScheduleNotice[] {
  const notices: ScheduleNotice[] = [];
  const overloadThreshold = options?.overloadMinutesThreshold ?? 180;
  const maxGapDays = options?.maxGapDays ?? 5;
  const activeItems = workspace.items.filter((item) => !item.archived);

  // 1. Overlapping posts on same date & platform within 90 minutes (or same date without time)
  const byDatePlatform = new Map<string, ContentItem[]>();
  for (const item of activeItems) {
    if (!item.plannedDate) continue;
    const key = `${item.plannedDate}__${item.platform}`;
    const list = byDatePlatform.get(key) ?? [];
    list.push(item);
    byDatePlatform.set(key, list);
  }

  for (const [key, group] of byDatePlatform.entries()) {
    if (group.length < 2) continue;
    const [date, platform] = key.split("__") as [string, PlatformId];
    const sorted = [...group].sort((a, b) =>
      (a.plannedTime ?? "09:00").localeCompare(b.plannedTime ?? "09:00")
    );

    let hasOverlap = false;
    for (let i = 0; i < sorted.length - 1; i++) {
      const m1 = timeToMinutes(sorted[i].plannedTime);
      const m2 = timeToMinutes(sorted[i + 1].plannedTime);
      if (m1 === null || m2 === null || Math.abs(m2 - m1) <= 90) {
        hasOverlap = true;
        break;
      }
    }

    if (hasOverlap) {
      notices.push({
        id: `overlap-${date}-${platform}`,
        kind: "overlap",
        severity: "warning",
        date,
        platform,
        itemIds: sorted.map((i) => i.id),
        meta: { count: sorted.length, date, platform },
      });
    }
  }

  // 2. Overloaded production days (sum of estimatedMinutes on productionDeadline or plannedDate)
  const loadByDate = new Map<string, { minutes: number; itemIds: string[] }>();
  for (const item of activeItems) {
    const loadDate = item.productionDeadline || item.plannedDate;
    if (!loadDate) continue;
    const entry = loadByDate.get(loadDate) ?? { minutes: 0, itemIds: [] };
    entry.minutes += item.estimatedMinutes || 30;
    entry.itemIds.push(item.id);
    loadByDate.set(loadDate, entry);
  }

  for (const [date, load] of loadByDate.entries()) {
    if (load.minutes > overloadThreshold) {
      notices.push({
        id: `overload-${date}`,
        kind: "overload",
        severity: "warning",
        date,
        itemIds: load.itemIds,
        meta: {
          date,
          minutes: load.minutes,
          count: load.itemIds.length,
        },
      });
    }
  }

  // 3. Schedule gaps in upcoming 14 days
  const upcomingDates = new Set<string>();
  const horizonEnd = addDaysIso(referenceDateIso, 14);
  for (const item of activeItems) {
    if (
      item.plannedDate &&
      item.plannedDate >= referenceDateIso &&
      item.plannedDate <= horizonEnd
    ) {
      upcomingDates.add(item.plannedDate);
    }
  }

  let consecutiveEmpty = 0;
  let gapStart: string | null = null;
  for (let i = 0; i <= 14; i++) {
    const d = addDaysIso(referenceDateIso, i);
    if (!upcomingDates.has(d)) {
      if (consecutiveEmpty === 0) gapStart = d;
      consecutiveEmpty++;
    } else {
      if (consecutiveEmpty >= maxGapDays && gapStart) {
        notices.push({
          id: `gap-${gapStart}`,
          kind: "gap",
          severity: "info",
          date: gapStart,
          meta: {
            startDate: gapStart,
            endDate: addDaysIso(d, -1),
            days: consecutiveEmpty,
          },
        });
      }
      consecutiveEmpty = 0;
      gapStart = null;
    }
  }
  if (consecutiveEmpty >= maxGapDays && gapStart) {
    notices.push({
      id: `gap-${gapStart}`,
      kind: "gap",
      severity: "info",
      date: gapStart,
      meta: {
        startDate: gapStart,
        endDate: horizonEnd,
        days: consecutiveEmpty,
      },
    });
  }

  // 4. Weekly publishing target check for current week
  const weekStart = getWeekStartIso(referenceDateIso);
  const weekEnd = addDaysIso(weekStart, 6);
  const weekItems = activeItems.filter(
    (item) =>
      (item.plannedDate &&
        item.plannedDate >= weekStart &&
        item.plannedDate <= weekEnd) ||
      (item.actualPublishedDate &&
        item.actualPublishedDate >= weekStart &&
        item.actualPublishedDate <= weekEnd)
  );
  if (
    workspace.publishingFrequencyPerWeek > 0 &&
    weekItems.length < workspace.publishingFrequencyPerWeek
  ) {
    notices.push({
      id: `missed-target-${weekStart}`,
      kind: "missed_target",
      severity: "info",
      date: weekStart,
      meta: {
        scheduled: weekItems.length,
        target: workspace.publishingFrequencyPerWeek,
        remaining: workspace.publishingFrequencyPerWeek - weekItems.length,
      },
    });
  }

  // 5. Available preferred-day slots in the next 7 days
  const preferredDays =
    workspace.preferredDays.length > 0 ? workspace.preferredDays : [1, 3, 5];
  for (let offset = 0; offset < 7; offset++) {
    const dateStr = addDaysIso(referenceDateIso, offset);
    const [y, m, d] = dateStr.split("-").map(Number);
    const weekday = new Date(y, m - 1, d).getDay();
    if (!preferredDays.includes(weekday)) continue;
    const countOnDate = activeItems.filter((i) => i.plannedDate === dateStr).length;
    if (countOnDate === 0) {
      notices.push({
        id: `slot-${dateStr}`,
        kind: "slot_suggestion",
        severity: "info",
        date: dateStr,
        suggestedTime: "09:00",
        meta: { date: dateStr, time: "09:00" },
      });
    }
  }

  return notices;
}
