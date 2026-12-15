import { INACTIVE_STATUSES, SUBMITTED_STATUSES } from "../constants/index.ts";
import type { AssignmentWorkspace } from "../types/index.ts";
import {
  addDaysIso,
  formatIsoDate,
  getRemainingEffortMinutes,
} from "./priority-engine.ts";

export type WorkloadCategory = "light" | "balanced" | "busy" | "overloaded";

export interface DailyWorkloadCell {
  date: string;
  weekday: number;
  capacityMinutes: number;
  scheduledSessionMinutes: number;
  estimatedPressureMinutes: number;
  combinedMinutes: number;
  dueCount: number;
  utilizationRatio: number;
  category: WorkloadCategory;
}

export interface ClassBusyWindow {
  day: number; // 0-6
  startMin: number;
  endMin: number;
}

export function classifyWorkload(
  combinedMinutes: number,
  capacityMinutes: number
): WorkloadCategory {
  if (capacityMinutes <= 0) {
    return combinedMinutes > 0 ? "overloaded" : "light";
  }
  const ratio = combinedMinutes / capacityMinutes;
  if (ratio > 1.05) return "overloaded";
  if (ratio >= 0.75) return "busy";
  if (ratio >= 0.35) return "balanced";
  return "light";
}

/**
 * Builds a daily workload heatmap over `horizonDays` combining:
 * - Planned study session blocks (`scheduledSessionMinutes`)
 * - Estimated remaining assignment effort spread cleanly across eligible days until deadline (`estimatedPressureMinutes`)
 * Keeps scheduled sessions and estimated deadline pressure distinct, never relying solely on assignment count.
 */
export function buildWorkloadHeatmap(
  workspace: AssignmentWorkspace,
  options: {
    startDateIso?: string;
    horizonDays?: number;
    classBusyWindows?: ClassBusyWindow[];
  } = {}
): {
  days: DailyWorkloadCell[];
  totalRequiredMinutes: number;
  totalCapacityMinutes: number;
  overloadedDaysCount: number;
  unscheduledEffortMinutes: number;
} {
  const startIso = options.startDateIso ?? formatIsoDate(new Date());
  const horizonDays = options.horizonDays ?? 14;
  const endIso = addDaysIso(startIso, horizonDays - 1);

  const studyDaySet = new Set(
    workspace.studyPreferences.studyDays.length > 0
      ? workspace.studyPreferences.studyDays
      : [1, 2, 3, 4, 5]
  );
  const dailyBase = workspace.studyPreferences.dailyStudyMinutes;

  const cellMap = new Map<string, DailyWorkloadCell>();
  for (let i = 0; i < horizonDays; i++) {
    const iso = addDaysIso(startIso, i);
    const [y, m, d] = iso.split("-").map(Number);
    const dow = new Date(y, (m || 1) - 1, d || 1).getDay();
    const classBusyMins = (options.classBusyWindows ?? [])
      .filter((w) => w.day === dow)
      .reduce((acc, w) => acc + Math.max(0, w.endMin - w.startMin), 0);

    // Note: class hours reduce waking study headroom when respectClassSchedule is enabled
    const capacityMinutes = studyDaySet.has(dow)
      ? Math.max(0, dailyBase - Math.round(classBusyMins * 0.25))
      : 0;

    cellMap.set(iso, {
      date: iso,
      weekday: dow,
      capacityMinutes,
      scheduledSessionMinutes: 0,
      estimatedPressureMinutes: 0,
      combinedMinutes: 0,
      dueCount: 0,
      utilizationRatio: 0,
      category: "light",
    });
  }

  // 1. Add actual planned study blocks
  for (const block of workspace.plannedBlocks) {
    if (block.done) continue;
    const cell = cellMap.get(block.date);
    if (cell) {
      cell.scheduledSessionMinutes += block.durationMinutes;
    }
  }

  // 2. Spread unscheduled remaining effort across eligible study days before deadline
  const activeAssignments = workspace.assignments.filter(
    (a) =>
      !a.archived && !SUBMITTED_STATUSES.has(a.status) && !INACTIVE_STATUSES.has(a.status)
  );

  let totalRequiredMinutes = 0;
  let unscheduledEffortMinutes = 0;

  for (const assignment of activeAssignments) {
    if (assignment.hasDeadline && assignment.dueDate) {
      const dueCell = cellMap.get(assignment.dueDate);
      if (dueCell) dueCell.dueCount++;
    }

    const rem = getRemainingEffortMinutes(assignment);
    if (rem === null || rem <= 0) continue;
    totalRequiredMinutes += rem;

    // Subtract minutes already covered by planned study blocks for this assignment
    const alreadyPlannedForItem = workspace.plannedBlocks
      .filter((b) => !b.done && b.assignmentId === assignment.id)
      .reduce((acc, b) => acc + b.durationMinutes, 0);
    const uncovered = Math.max(0, rem - alreadyPlannedForItem);
    unscheduledEffortMinutes += uncovered;

    if (uncovered <= 0) continue;

    const targetEnd =
      assignment.hasDeadline && assignment.dueDate && assignment.dueDate >= startIso
        ? assignment.dueDate <= endIso
          ? assignment.dueDate
          : endIso
        : endIso;

    const eligibleCells = Array.from(cellMap.values()).filter(
      (c) => c.date >= startIso && c.date <= targetEnd && c.capacityMinutes > 0
    );

    if (eligibleCells.length > 0) {
      const perDay = uncovered / eligibleCells.length;
      for (const c of eligibleCells) {
        c.estimatedPressureMinutes += perDay;
      }
    } else if (cellMap.has(startIso)) {
      cellMap.get(startIso)!.estimatedPressureMinutes += uncovered;
    }
  }

  const days = Array.from(cellMap.values()).map((cell) => {
    const estimatedRounded = Math.round(cell.estimatedPressureMinutes);
    const combined = cell.scheduledSessionMinutes + estimatedRounded;
    const utilizationRatio =
      cell.capacityMinutes > 0
        ? Number((combined / cell.capacityMinutes).toFixed(2))
        : combined > 0
          ? 2
          : 0;
    return {
      ...cell,
      estimatedPressureMinutes: estimatedRounded,
      combinedMinutes: combined,
      utilizationRatio,
      category: classifyWorkload(combined, cell.capacityMinutes),
    };
  });

  const totalCapacityMinutes = days.reduce((sum, d) => sum + d.capacityMinutes, 0);
  const overloadedDaysCount = days.filter((d) => d.category === "overloaded").length;

  return {
    days,
    totalRequiredMinutes,
    totalCapacityMinutes,
    overloadedDaysCount,
    unscheduledEffortMinutes,
  };
}
