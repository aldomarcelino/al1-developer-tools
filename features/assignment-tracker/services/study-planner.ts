import { INACTIVE_STATUSES, SUBMITTED_STATUSES } from "../constants/index.ts";
import type { AssignmentWorkspace, PlannedStudyBlock } from "../types/index.ts";
import {
  addDaysIso,
  evaluateAssignmentPriority,
  formatIsoDate,
  getRemainingEffortMinutes,
} from "./priority-engine.ts";
import type { ClassBusyWindow } from "./workload-heatmap.ts";

export interface StudyPlanPreviewResult {
  preservedManualBlocks: PlannedStudyBlock[];
  suggestedBlocks: PlannedStudyBlock[];
  unscheduledAssignments: Array<{
    assignmentId: string;
    title: string;
    unscheduledMinutes: number;
    reason: "insufficient_capacity" | "deadline_passed_or_missing_effort";
  }>;
  totalRequiredMinutes: number;
  totalScheduledMinutes: number;
  totalCapacityMinutes: number;
  insufficientCapacity: boolean;
}

function preferredBaseStartMin(
  window: AssignmentWorkspace["studyPreferences"]["preferredTimeWindow"]
): number {
  if (window === "morning") return 8 * 60;
  if (window === "afternoon") return 14 * 60;
  return 19 * 60;
}

function minToHhMm(mins: number): string {
  const clamped = Math.max(0, Math.min(23 * 60 + 59, Math.round(mins)));
  const h = Math.floor(clamped / 60);
  const m = clamped % 60;
  return `${String(h).padStart(2, "0")}:${String(m).padStart(2, "0")}`;
}

function findNonConflictingSlot(
  dayOfWeek: number,
  desiredStartMin: number,
  durationMin: number,
  busyOnDay: ClassBusyWindow[],
  takenOnDate: Array<{ startMin: number; endMin: number }>,
  breakMin: number
): number | null {
  const allBlocked = [
    ...busyOnDay.map((b) => ({ startMin: b.startMin, endMin: b.endMin })),
    ...takenOnDate,
  ].sort((a, b) => a.startMin - b.startMin);

  let cursor = desiredStartMin;
  // Scan forward up to 22:30 same day, then try morning fallback if window was evening
  for (let pass = 0; pass < 2; pass++) {
    if (pass === 1) cursor = 8 * 60;
    while (cursor + durationMin <= 22 * 60 + 30) {
      const end = cursor + durationMin;
      const conflict = allBlocked.find(
        (b) => cursor < b.endMin + breakMin && end + breakMin > b.startMin
      );
      if (!conflict) return cursor;
      cursor = conflict.endMin + breakMin;
    }
  }
  return null;
}

/**
 * Deterministic Smart Study Planner.
 * Preserves existing manual PlannedStudyBlock entries, avoids Class Schedule intervals,
 * respects daily study hour limits, and explicitly reports unscheduled workload if insufficient time exists.
 */
export function generateStudyPlan(
  workspace: AssignmentWorkspace,
  options: {
    startDateIso?: string;
    horizonDays?: number;
    classBusyWindows?: ClassBusyWindow[];
  } = {}
): StudyPlanPreviewResult {
  const startIso = options.startDateIso ?? formatIsoDate(new Date());
  const horizonDays = options.horizonDays ?? 7;
  const endIso = addDaysIso(startIso, horizonDays - 1);
  const prefs = workspace.studyPreferences;
  const studyDaySet = new Set(
    prefs.studyDays.length > 0 ? prefs.studyDays : [1, 2, 3, 4, 5]
  );

  // Preserve manual blocks cleanly; automated blocks outside completion get regenerated
  const preservedManualBlocks = workspace.plannedBlocks.filter((b) => b.manual || b.done);

  // Initialize daily remaining capacity and occupied time windows from preserved blocks
  const remainingDailyCapacity = new Map<string, number>();
  const occupiedOnDate = new Map<string, Array<{ startMin: number; endMin: number }>>();

  let totalCapacityMinutes = 0;
  for (let i = 0; i < horizonDays; i++) {
    const iso = addDaysIso(startIso, i);
    const [y, m, d] = iso.split("-").map(Number);
    const dow = new Date(y, (m || 1) - 1, d || 1).getDay();
    const cap = studyDaySet.has(dow) ? prefs.dailyStudyMinutes : 0;
    remainingDailyCapacity.set(iso, cap);
    totalCapacityMinutes += cap;
    occupiedOnDate.set(iso, []);
  }

  for (const block of preservedManualBlocks) {
    if (block.date < startIso || block.date > endIso) continue;
    const prevCap = remainingDailyCapacity.get(block.date) ?? 0;
    remainingDailyCapacity.set(block.date, Math.max(0, prevCap - block.durationMinutes));
    const [hh, mm] = (block.startTime || "19:00").split(":").map(Number);
    const startMin = (hh || 19) * 60 + (mm || 0);
    occupiedOnDate
      .get(block.date)
      ?.push({ startMin, endMin: startMin + block.durationMinutes });
  }

  // Sort active incomplete assignments by priority evaluation score & deadline
  const nowDate = new Date();
  const activeAssignments = workspace.assignments.filter(
    (a) =>
      !a.archived && !SUBMITTED_STATUSES.has(a.status) && !INACTIVE_STATUSES.has(a.status)
  );

  const ranked = activeAssignments
    .map((assignment) => ({
      assignment,
      evalResult: evaluateAssignmentPriority(assignment, workspace, nowDate),
    }))
    .sort((a, b) => {
      if (b.evalResult.score !== a.evalResult.score) {
        return b.evalResult.score - a.evalResult.score;
      }
      return (a.assignment.dueDate ?? "9999").localeCompare(
        b.assignment.dueDate ?? "9999"
      );
    });

  // Topological check helper for assignment dependencies
  const completedIds = new Set(
    workspace.assignments
      .filter((a) => SUBMITTED_STATUSES.has(a.status) || a.status === "ready_to_submit")
      .map((a) => a.id)
  );

  const suggestedBlocks: PlannedStudyBlock[] = [];
  const unscheduledAssignments: StudyPlanPreviewResult["unscheduledAssignments"] = [];

  let totalRequiredMinutes = 0;
  let totalScheduledMinutes = 0;
  let blockSeq = 1;

  for (const { assignment } of ranked) {
    const remTotal = getRemainingEffortMinutes(assignment);
    if (remTotal === null || remTotal <= 0) continue;

    // Subtract manual blocks already allocated to this assignment inside window
    const manualForItem = preservedManualBlocks
      .filter(
        (b) =>
          !b.done &&
          b.assignmentId === assignment.id &&
          b.date >= startIso &&
          b.date <= endIso
      )
      .reduce((acc, b) => acc + b.durationMinutes, 0);

    let toSchedule = Math.max(0, remTotal - manualForItem);
    totalRequiredMinutes += toSchedule;
    if (toSchedule === 0) continue;

    // Candidate end date respects dueDate & buffer; overdue items get targeted starting today
    let targetEndIso = endIso;
    if (assignment.hasDeadline && assignment.dueDate) {
      const deadlineLimit =
        prefs.bufferMinutesPerDeadline >= 12 * 60 && assignment.dueDate > startIso
          ? addDaysIso(assignment.dueDate, -1)
          : assignment.dueDate;
      if (deadlineLimit >= startIso && deadlineLimit < endIso) {
        targetEndIso = deadlineLimit;
      }
    }

    // Build queue of work chunks from subtasks (honoring dependency order) or generic labeled chunks
    const incompleteSubtasks = assignment.subtasks.filter((s) => !s.done);
    const workQueue: Array<{ label: string; subtaskId: string | null; mins: number }> =
      [];

    if (incompleteSubtasks.length > 0) {
      const doneSubIds = new Set(
        assignment.subtasks.filter((s) => s.done).map((s) => s.id)
      );
      const pending = [...incompleteSubtasks];
      let safety = 0;
      while (pending.length > 0 && safety < 50) {
        safety++;
        const nextIdx = pending.findIndex((sub) =>
          sub.dependsOnIds.every((depId) => doneSubIds.has(depId))
        );
        const pick = nextIdx >= 0 ? pending.splice(nextIdx, 1)[0] : pending.shift()!;
        doneSubIds.add(pick.id);
        const est =
          typeof pick.estimatedMinutes === "number" && pick.estimatedMinutes > 0
            ? pick.estimatedMinutes
            : Math.max(30, Math.round(toSchedule / incompleteSubtasks.length));
        workQueue.push({
          label: pick.title,
          subtaskId: pick.id,
          mins: est,
        });
      }
    } else {
      workQueue.push({
        label: assignment.title,
        subtaskId: null,
        mins: toSchedule,
      });
    }

    // If dependency assignment is incomplete, start 1 day later inside window if space allows
    const hasPendingParentDep = assignment.dependsOnAssignmentIds.some(
      (depId) => !completedIds.has(depId)
    );
    const earliestDay =
      hasPendingParentDep && addDaysIso(startIso, 1) <= targetEndIso
        ? addDaysIso(startIso, 1)
        : startIso;

    let partIndex = 0;
    for (let i = 0; i < horizonDays && toSchedule > 0; i++) {
      const dateIso = addDaysIso(startIso, i);
      if (dateIso < earliestDay || dateIso > targetEndIso) continue;

      let dayCap = remainingDailyCapacity.get(dateIso) ?? 0;
      if (dayCap < 15) continue;

      const [y, m, d] = dateIso.split("-").map(Number);
      const dow = new Date(y, (m || 1) - 1, d || 1).getDay();
      const classBusyOnDay = prefs.respectClassSchedule
        ? (options.classBusyWindows ?? []).filter((w) => w.day === dow)
        : [];

      const chunkSize = Math.min(toSchedule, dayCap, prefs.maxSessionMinutes || 90);
      const chosenStart = findNonConflictingSlot(
        dow,
        preferredBaseStartMin(prefs.preferredTimeWindow),
        chunkSize,
        classBusyOnDay,
        occupiedOnDate.get(dateIso) ?? [],
        prefs.breakMinutes || 10
      );

      if (chosenStart === null) continue;

      const workChunk = workQueue[Math.min(partIndex, workQueue.length - 1)];
      partIndex++;

      suggestedBlocks.push({
        id: `plan-blk-${blockSeq++}-${assignment.id}-${dateIso}`,
        assignmentId: assignment.id,
        subtaskId: workChunk?.subtaskId ?? null,
        date: dateIso,
        startTime: minToHhMm(chosenStart),
        durationMinutes: chunkSize,
        label:
          workQueue.length > 1
            ? `${assignment.title}: ${workChunk.label}`
            : `${assignment.title} (Work session)`,
        manual: false,
        done: false,
      });

      occupiedOnDate
        .get(dateIso)
        ?.push({ startMin: chosenStart, endMin: chosenStart + chunkSize });
      dayCap -= chunkSize;
      remainingDailyCapacity.set(dateIso, dayCap);
      toSchedule -= chunkSize;
      totalScheduledMinutes += chunkSize;
    }

    if (toSchedule > 0) {
      unscheduledAssignments.push({
        assignmentId: assignment.id,
        title: assignment.title,
        unscheduledMinutes: toSchedule,
        reason: "insufficient_capacity",
      });
    }
  }

  return {
    preservedManualBlocks,
    suggestedBlocks,
    unscheduledAssignments,
    totalRequiredMinutes,
    totalScheduledMinutes,
    totalCapacityMinutes,
    insufficientCapacity: unscheduledAssignments.length > 0,
  };
}
