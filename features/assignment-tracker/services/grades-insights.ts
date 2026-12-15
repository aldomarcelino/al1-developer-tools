import { INACTIVE_STATUSES, SUBMITTED_STATUSES } from "../constants/index.ts";
import type { AssignmentItem, AssignmentWorkspace, Subject } from "../types/index.ts";
import {
  addDaysIso,
  deriveSubmissionState,
  formatIsoDate,
  isAssignmentOverdue,
} from "./priority-engine.ts";

export interface SubjectGradeSummary {
  subject: Subject;
  gradedCount: number;
  ungradedCount: number;
  gradedWeightCovered: number;
  recordedWeightedPoints: number;
  /** Average across currently graded weighted items (null if nothing graded yet). */
  currentPerformancePercent: number | null;
  remainingUngradedWeight: number;
  /** Maximum possible final course percentage assuming 100% on remaining weight. */
  maxAchievableGradePercent: number;
  /** Average needed on remaining ungraded work to hit subject.targetGrade (null if N/A or >100%). */
  requiredAverageForTarget: number | null;
  weightValidationIssue: "ok" | "incomplete_weights" | "exceeds_100";
}

/**
 * Computes subject grade performance without treating ungraded assignments as 0
 * and without double-counting parent grading component weights vs assignment weights.
 */
export function computeSubjectGradeSummary(
  subject: Subject,
  assignments: AssignmentItem[]
): SubjectGradeSummary {
  const subjectItems = assignments.filter(
    (a) => !a.archived && a.subjectId === subject.id && !INACTIVE_STATUSES.has(a.status)
  );

  // Determine configured grading weight sum from either gradingComponents or direct assignment weights
  const componentWeightSum = subject.gradingComponents.reduce(
    (sum, c) => sum + (c.weightPercent || 0),
    0
  );
  const directAssignmentWeightSum = subjectItems.reduce(
    (sum, a) => sum + (a.gradeWeightPercent ?? 0),
    0
  );
  const totalConfiguredWeight =
    componentWeightSum > 0 ? componentWeightSum : directAssignmentWeightSum;

  let weightValidationIssue: SubjectGradeSummary["weightValidationIssue"] = "ok";
  if (totalConfiguredWeight > 100.01) {
    weightValidationIssue = "exceeds_100";
  } else if (totalConfiguredWeight > 0 && totalConfiguredWeight < 99.9) {
    weightValidationIssue = "incomplete_weights";
  }

  let gradedCount = 0;
  let ungradedCount = 0;
  let gradedWeightCovered = 0;
  let recordedWeightedPoints = 0;

  // Track effective weight per item without double-counting component weights
  const itemsByComponent = new Map<string, AssignmentItem[]>();
  for (const item of subjectItems) {
    if (item.gradingComponentId) {
      const arr = itemsByComponent.get(item.gradingComponentId) ?? [];
      arr.push(item);
      itemsByComponent.set(item.gradingComponentId, arr);
    }
  }

  const componentMap = new Map(
    subject.gradingComponents.map((c) => [c.id, c.weightPercent])
  );

  for (const item of subjectItems) {
    const hasValidScore =
      typeof item.receivedScore === "number" &&
      typeof item.maxScore === "number" &&
      item.maxScore > 0;

    let effectiveWeight = 0;
    if (typeof item.gradeWeightPercent === "number" && item.gradeWeightPercent > 0) {
      effectiveWeight = item.gradeWeightPercent;
    } else if (item.gradingComponentId && componentMap.has(item.gradingComponentId)) {
      const compTotal = componentMap.get(item.gradingComponentId) ?? 0;
      const siblingCount = itemsByComponent.get(item.gradingComponentId)?.length || 1;
      effectiveWeight = compTotal / siblingCount;
    }

    if (hasValidScore) {
      gradedCount++;
      const pct = Math.max(0, ((item.receivedScore ?? 0) / (item.maxScore ?? 1)) * 100);
      if (effectiveWeight > 0) {
        gradedWeightCovered += effectiveWeight;
        recordedWeightedPoints += (pct / 100) * effectiveWeight;
      }
    } else {
      ungradedCount++;
    }
  }

  // Fallback simple average when graded items exist without explicit weights
  let currentPerformancePercent: number | null = null;
  if (gradedWeightCovered > 0) {
    currentPerformancePercent = Number(
      ((recordedWeightedPoints / gradedWeightCovered) * 100).toFixed(1)
    );
  } else if (gradedCount > 0) {
    const scoredItems = subjectItems.filter(
      (a) =>
        typeof a.receivedScore === "number" &&
        typeof a.maxScore === "number" &&
        a.maxScore > 0
    );
    const avg =
      scoredItems.reduce(
        (acc, a) => acc + ((a.receivedScore ?? 0) / (a.maxScore ?? 1)) * 100,
        0
      ) / scoredItems.length;
    currentPerformancePercent = Number(avg.toFixed(1));
  }

  const remainingUngradedWeight = Math.max(
    0,
    Number((100 - gradedWeightCovered).toFixed(1))
  );
  const maxAchievableGradePercent = Number(
    (recordedWeightedPoints + remainingUngradedWeight).toFixed(1)
  );

  let requiredAverageForTarget: number | null = null;
  if (
    typeof subject.targetGrade === "number" &&
    remainingUngradedWeight > 0 &&
    totalConfiguredWeight > 0
  ) {
    const neededPoints = subject.targetGrade - recordedWeightedPoints;
    const req = (neededPoints / remainingUngradedWeight) * 100;
    requiredAverageForTarget = Number(req.toFixed(1));
  }

  return {
    subject,
    gradedCount,
    ungradedCount,
    gradedWeightCovered: Number(gradedWeightCovered.toFixed(1)),
    recordedWeightedPoints: Number(recordedWeightedPoints.toFixed(1)),
    currentPerformancePercent,
    remainingUngradedWeight,
    maxAchievableGradePercent,
    requiredAverageForTarget,
    weightValidationIssue,
  };
}

export interface AcademicInsight {
  id: string;
  code:
    | "due_48h"
    | "underestimated_type"
    | "ready_not_submitted"
    | "dominant_workload_type"
    | "insufficient_data";
  sampleSize: number;
  meta: Record<string, string | number>;
}

export interface AcademicInsightsReport {
  totalActiveAssignments: number;
  completedCount: number;
  submittedOnTimeCount: number;
  submittedLateCount: number;
  readyNotSubmittedCount: number;
  overdueCount: number;
  totalEstimatedMinutes: number | null;
  totalTrackedMinutes: number;
  insights: AcademicInsight[];
}

export function computeAcademicInsights(
  workspace: AssignmentWorkspace,
  nowDate = new Date()
): AcademicInsightsReport {
  const nowMs = nowDate.getTime();
  const in48hMs = nowMs + 48 * 60 * 60 * 1000;
  const active = workspace.assignments.filter(
    (a) => !a.archived && !INACTIVE_STATUSES.has(a.status)
  );

  let completedCount = 0;
  let submittedOnTimeCount = 0;
  let submittedLateCount = 0;
  let readyNotSubmittedCount = 0;
  let overdueCount = 0;
  let due48hCount = 0;

  for (const a of active) {
    const subState = deriveSubmissionState(a);
    if (SUBMITTED_STATUSES.has(a.status) || a.submissionConfirmed) {
      completedCount++;
      if (subState === "submitted_late") submittedLateCount++;
      else submittedOnTimeCount++;
    } else {
      if (a.status === "ready_to_submit") readyNotSubmittedCount++;
      if (isAssignmentOverdue(a, nowMs)) overdueCount++;
      if (a.hasDeadline && a.dueDate) {
        const dueMs = new Date(`${a.dueDate}T${a.dueTime || "23:59"}:00`).getTime();
        if (dueMs >= nowMs && dueMs <= in48hMs) {
          due48hCount++;
        }
      }
    }
  }

  const withEst = active.filter(
    (a) => typeof a.estimatedMinutes === "number" && a.estimatedMinutes > 0
  );
  const totalEstimatedMinutes =
    withEst.length > 0
      ? withEst.reduce((acc, a) => acc + (a.estimatedMinutes ?? 0), 0)
      : null;

  const totalTrackedMinutes = workspace.studyLogs.reduce(
    (acc, log) => acc + log.durationMinutes,
    0
  );

  const insights: AcademicInsight[] = [];

  if (due48hCount > 0) {
    insights.push({
      id: "ins-due48",
      code: "due_48h",
      sampleSize: due48hCount,
      meta: { count: due48hCount },
    });
  }

  if (readyNotSubmittedCount > 0) {
    insights.push({
      id: "ins-ready-unsubmitted",
      code: "ready_not_submitted",
      sampleSize: readyNotSubmittedCount,
      meta: { count: readyNotSubmittedCount },
    });
  }

  // Compare tracked study time vs initial estimates by assignment type (when >=2 recorded items)
  const trackedByAssignment = new Map<string, number>();
  for (const log of workspace.studyLogs) {
    trackedByAssignment.set(
      log.assignmentId,
      (trackedByAssignment.get(log.assignmentId) ?? 0) + log.durationMinutes
    );
  }
  const typeOverrunCounts = new Map<string, number>();
  for (const a of active) {
    const tracked = trackedByAssignment.get(a.id) ?? 0;
    if (
      typeof a.estimatedMinutes === "number" &&
      a.estimatedMinutes > 0 &&
      tracked > a.estimatedMinutes
    ) {
      typeOverrunCounts.set(
        a.assignmentType,
        (typeOverrunCounts.get(a.assignmentType) ?? 0) + 1
      );
    }
  }
  const topOverrun = Array.from(typeOverrunCounts.entries()).sort(
    (a, b) => b[1] - a[1]
  )[0];
  if (topOverrun && topOverrun[1] >= 2) {
    insights.push({
      id: "ins-underestimated",
      code: "underestimated_type",
      sampleSize: topOverrun[1],
      meta: { type: topOverrun[0], count: topOverrun[1] },
    });
  }

  // Largest remaining workload type
  const workloadByType = new Map<string, number>();
  for (const a of active) {
    if (SUBMITTED_STATUSES.has(a.status)) continue;
    const rem = a.remainingMinutes ?? a.estimatedMinutes ?? 0;
    if (rem > 0) {
      workloadByType.set(
        a.assignmentType,
        (workloadByType.get(a.assignmentType) ?? 0) + rem
      );
    }
  }
  const topType = Array.from(workloadByType.entries()).sort((a, b) => b[1] - a[1])[0];
  if (topType && active.length >= 2) {
    insights.push({
      id: "ins-dominant-type",
      code: "dominant_workload_type",
      sampleSize: active.length,
      meta: {
        type: topType[0],
        hours: Number((topType[1] / 60).toFixed(1)),
      },
    });
  }

  if (active.length < 2) {
    insights.push({
      id: "ins-insufficient",
      code: "insufficient_data",
      sampleSize: active.length,
      meta: { count: active.length },
    });
  }

  return {
    totalActiveAssignments: active.length,
    completedCount,
    submittedOnTimeCount,
    submittedLateCount,
    readyNotSubmittedCount,
    overdueCount,
    totalEstimatedMinutes,
    totalTrackedMinutes,
    insights,
  };
}

export function computeWeeklySnapshotStats(
  workspace: AssignmentWorkspace,
  weekStartIso: string
) {
  const weekEndIso = addDaysIso(weekStartIso, 6);
  const completedThisWeek = workspace.assignments.filter(
    (a) =>
      a.actualSubmittedAt &&
      a.actualSubmittedAt.slice(0, 10) >= weekStartIso &&
      a.actualSubmittedAt.slice(0, 10) <= weekEndIso
  );
  const onTime = completedThisWeek.filter(
    (a) => deriveSubmissionState(a) !== "submitted_late"
  ).length;
  const late = completedThisWeek.length - onTime;

  const actualStudyMinutes = workspace.studyLogs
    .filter(
      (l) =>
        l.startedAt.slice(0, 10) >= weekStartIso && l.startedAt.slice(0, 10) <= weekEndIso
    )
    .reduce((acc, l) => acc + l.durationMinutes, 0);

  const plannedStudyMinutes = workspace.plannedBlocks
    .filter((b) => b.date >= weekStartIso && b.date <= weekEndIso)
    .reduce((acc, b) => acc + b.durationMinutes, 0);

  const todayIso = formatIsoDate(new Date());
  const nextWeekStart = addDaysIso(weekStartIso, 7);
  const nextWeekEnd = addDaysIso(nextWeekStart, 6);
  const nextWeekDueCount = workspace.assignments.filter(
    (a) =>
      !a.archived &&
      !SUBMITTED_STATUSES.has(a.status) &&
      a.hasDeadline &&
      a.dueDate &&
      a.dueDate >= nextWeekStart &&
      a.dueDate <= nextWeekEnd &&
      a.dueDate >= todayIso
  ).length;

  return {
    completedCount: completedThisWeek.length,
    onTimeCount: onTime,
    lateCount: late,
    actualStudyMinutes,
    plannedStudyMinutes,
    nextWeekDueCount,
  };
}
