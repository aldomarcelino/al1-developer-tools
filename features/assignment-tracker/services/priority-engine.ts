import { INACTIVE_STATUSES, SUBMITTED_STATUSES } from "../constants/index.ts";
import type {
  AssignmentItem,
  AssignmentWorkspace,
  DeadlineRiskLevel,
  PriorityLevel,
  SubmissionState,
} from "../types/index.ts";

export interface PriorityEvaluation {
  assignmentId: string;
  recommendedPriority: PriorityLevel;
  effectivePriority: PriorityLevel;
  isManualOverride: boolean;
  riskLevel: DeadlineRiskLevel;
  isOverdue: boolean;
  hoursUntilDeadline: number | null;
  availableStudyMinutesBeforeDeadline: number | null;
  remainingEffortMinutes: number | null;
  slackMinutes: number | null;
  score: number;
  hasIncompleteInfo: boolean;
  incompleteFields: string[];
  reasons: Array<{
    code:
      | "overdue"
      | "slack_shortfall"
      | "due_soon"
      | "grade_weight"
      | "unlocks_dependents"
      | "group_deadline"
      | "not_started"
      | "incomplete_info";
    meta?: Record<string, string | number>;
  }>;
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

export function getDeadlineTimestamp(item: AssignmentItem): number | null {
  if (!item.hasDeadline || !item.dueDate) return null;
  const [y, m, d] = item.dueDate.split("-").map(Number);
  if (!y || !m || !d) return null;
  const timeStr =
    item.dueTime && /^\d{2}:\d{2}$/.test(item.dueTime) ? item.dueTime : "23:59";
  const [hh, mm] = timeStr.split(":").map(Number);
  return new Date(y, m - 1, d, hh ?? 23, mm ?? 59, 0, 0).getTime();
}

export function isAssignmentOverdue(item: AssignmentItem, nowMs = Date.now()): boolean {
  if (
    item.archived ||
    SUBMITTED_STATUSES.has(item.status) ||
    INACTIVE_STATUSES.has(item.status) ||
    item.submissionConfirmed
  ) {
    return false;
  }
  const dueMs = getDeadlineTimestamp(item);
  if (dueMs === null) return false;
  return nowMs > dueMs;
}

export function deriveSubmissionState(item: AssignmentItem): SubmissionState {
  if (item.status === "needs_revision") return "needs_revision";
  if (item.submissionConfirmed || SUBMITTED_STATUSES.has(item.status)) {
    if (item.submissionLateOverride === "on_time") return "submitted";
    if (item.submissionLateOverride === "late") return "submitted_late";

    const dueMs = getDeadlineTimestamp(item);
    const subMs = item.actualSubmittedAt
      ? new Date(item.actualSubmittedAt).getTime()
      : null;

    if (dueMs !== null && subMs !== null && Number.isFinite(subMs) && subMs > dueMs) {
      return "submitted_late";
    }
    return "submitted";
  }
  if (item.status === "ready_to_submit") return "ready_to_submit";
  return "not_ready";
}

export function getProgressPercent(item: AssignmentItem): number {
  if (item.status === "submitted" || item.status === "graded") {
    return item.progressMode === "manual" ? item.manualProgressPercent : 100;
  }
  if (item.progressMode === "subtask_count" && item.subtasks.length > 0) {
    const doneCount = item.subtasks.filter((s) => s.done).length;
    return Math.round((doneCount / item.subtasks.length) * 100);
  }
  if (item.progressMode === "effort_weighted" && item.subtasks.length > 0) {
    const withEstimate = item.subtasks.filter(
      (s) => typeof s.estimatedMinutes === "number" && s.estimatedMinutes > 0
    );
    if (withEstimate.length === item.subtasks.length) {
      const total = withEstimate.reduce((sum, s) => sum + (s.estimatedMinutes ?? 0), 0);
      const done = withEstimate
        .filter((s) => s.done)
        .reduce((sum, s) => sum + (s.estimatedMinutes ?? 0), 0);
      return total > 0 ? Math.round((done / total) * 100) : 0;
    }
    // Fall back to subtask_count if not all subtasks have effort estimates
    const doneCount = item.subtasks.filter((s) => s.done).length;
    return Math.round((doneCount / item.subtasks.length) * 100);
  }
  return Math.max(0, Math.min(100, item.manualProgressPercent || 0));
}

/**
 * Returns remaining effort in minutes if the student entered an estimate or subtask estimates.
 * Returns null if effort data is missing (never defaults missing effort to 0).
 */
export function getRemainingEffortMinutes(item: AssignmentItem): number | null {
  if (SUBMITTED_STATUSES.has(item.status) || INACTIVE_STATUSES.has(item.status)) {
    return 0;
  }
  if (
    typeof item.remainingMinutes === "number" &&
    Number.isFinite(item.remainingMinutes) &&
    item.remainingMinutes >= 0
  ) {
    return item.remainingMinutes;
  }

  const subtaskEstimates = item.subtasks.filter(
    (s) => typeof s.estimatedMinutes === "number" && s.estimatedMinutes > 0
  );
  if (subtaskEstimates.length > 0 && subtaskEstimates.length === item.subtasks.length) {
    return item.subtasks
      .filter((s) => !s.done)
      .reduce((acc, s) => acc + (s.estimatedMinutes ?? 0), 0);
  }

  if (
    typeof item.estimatedMinutes === "number" &&
    Number.isFinite(item.estimatedMinutes) &&
    item.estimatedMinutes >= 0
  ) {
    const pct = getProgressPercent(item);
    return Math.max(0, Math.round(item.estimatedMinutes * (1 - pct / 100)));
  }

  return null;
}

export function computeAvailableStudyMinutesUntil(
  dueDateIso: string,
  studyDays: number[],
  dailyMinutes: number,
  nowDate = new Date()
): number {
  const todayIso = formatIsoDate(nowDate);
  if (dueDateIso < todayIso) return 0;

  const allowedDays = new Set(studyDays.length > 0 ? studyDays : [1, 2, 3, 4, 5]);
  let total = 0;
  let cursor = todayIso;
  let guard = 0;
  while (cursor <= dueDateIso && guard < 120) {
    const [y, m, d] = cursor.split("-").map(Number);
    const dow = new Date(y, (m || 1) - 1, d || 1).getDay();
    if (allowedDays.has(dow)) {
      total += dailyMinutes;
    }
    cursor = addDaysIso(cursor, 1);
    guard++;
  }
  return total;
}

/**
 * Transparent, deterministic academic priority recommendation engine.
 * Calculates deadline slack, accounts for grade weight, difficulty, group deadlines,
 * and dependencies without fabricating missing values or overriding manual priorities.
 */
export function evaluateAssignmentPriority(
  item: AssignmentItem,
  workspace: AssignmentWorkspace,
  nowDate = new Date()
): PriorityEvaluation {
  const nowMs = nowDate.getTime();
  const dueMs = getDeadlineTimestamp(item);
  const overdue = isAssignmentOverdue(item, nowMs);

  const remainingEffortMinutes = getRemainingEffortMinutes(item);
  const hoursUntilDeadline =
    dueMs !== null ? Number(((dueMs - nowMs) / (1000 * 60 * 60)).toFixed(1)) : null;

  const availableStudyMinutesBeforeDeadline =
    item.hasDeadline && item.dueDate
      ? computeAvailableStudyMinutesUntil(
          item.dueDate,
          workspace.studyPreferences.studyDays,
          workspace.studyPreferences.dailyStudyMinutes,
          nowDate
        )
      : null;

  const slackMinutes =
    availableStudyMinutesBeforeDeadline !== null && remainingEffortMinutes !== null
      ? availableStudyMinutesBeforeDeadline - remainingEffortMinutes
      : null;

  const incompleteFields: string[] = [];
  if (remainingEffortMinutes === null) incompleteFields.push("effort");
  if (item.gradeWeightPercent === null) incompleteFields.push("gradeWeight");
  if (!item.hasDeadline || !item.dueDate) incompleteFields.push("deadline");

  const dependentsCount = workspace.assignments.filter(
    (other) =>
      !other.archived &&
      other.id !== item.id &&
      other.dependsOnAssignmentIds.includes(item.id)
  ).length;

  const todayIso = formatIsoDate(nowDate);
  const soonIso = addDaysIso(todayIso, 3);
  const upcomingGroupMilestone =
    item.isGroupProject &&
    item.groupMembers.some(
      (m) =>
        !m.done &&
        m.internalDeadline &&
        m.internalDeadline >= todayIso &&
        m.internalDeadline <= soonIso
    );

  // If already submitted or inactive, priority/risk drops cleanly
  if (
    SUBMITTED_STATUSES.has(item.status) ||
    INACTIVE_STATUSES.has(item.status) ||
    item.archived
  ) {
    return {
      assignmentId: item.id,
      recommendedPriority: "low",
      effectivePriority: item.manualPriority ?? "low",
      isManualOverride: Boolean(item.manualPriority),
      riskLevel: "none",
      isOverdue: false,
      hoursUntilDeadline,
      availableStudyMinutesBeforeDeadline,
      remainingEffortMinutes,
      slackMinutes,
      score: 0,
      hasIncompleteInfo: false,
      incompleteFields: [],
      reasons: [],
    };
  }

  // Compute deterministic risk & score
  let riskLevel: DeadlineRiskLevel = "none";
  let score = 0;
  const reasons: PriorityEvaluation["reasons"] = [];

  if (overdue) {
    riskLevel = "overdue";
    score += 55;
    reasons.push({ code: "overdue" });
  } else if (dueMs !== null && hoursUntilDeadline !== null) {
    if (slackMinutes !== null && slackMinutes < 0) {
      riskLevel = "high";
      score += 44;
      reasons.push({
        code: "slack_shortfall",
        meta: {
          availableHours: Number(
            ((availableStudyMinutesBeforeDeadline ?? 0) / 60).toFixed(1)
          ),
          neededHours: Number(((remainingEffortMinutes ?? 0) / 60).toFixed(1)),
        },
      });
    } else if (hoursUntilDeadline <= 24) {
      riskLevel = "high";
      score += 36;
      reasons.push({
        code: "due_soon",
        meta: {
          hours: Math.max(1, Math.round(hoursUntilDeadline)),
          effortHours:
            remainingEffortMinutes !== null
              ? Number((remainingEffortMinutes / 60).toFixed(1))
              : "?",
        },
      });
    } else if (hoursUntilDeadline <= 72) {
      riskLevel = "moderate";
      score += 24;
      reasons.push({
        code: "due_soon",
        meta: {
          hours: Math.round(hoursUntilDeadline),
          effortHours:
            remainingEffortMinutes !== null
              ? Number((remainingEffortMinutes / 60).toFixed(1))
              : "?",
        },
      });
    } else if (hoursUntilDeadline <= 168) {
      riskLevel = "low";
      score += 12;
    } else {
      riskLevel = "low";
      score += 5;
    }
  }

  // Grade weight contribution (only when provided; missing is never treated as 0 urgency bonus)
  if (typeof item.gradeWeightPercent === "number" && item.gradeWeightPercent > 0) {
    if (item.gradeWeightPercent >= 25) {
      score += 18;
      reasons.push({
        code: "grade_weight",
        meta: { weight: item.gradeWeightPercent },
      });
    } else if (item.gradeWeightPercent >= 10) {
      score += 10;
      reasons.push({
        code: "grade_weight",
        meta: { weight: item.gradeWeightPercent },
      });
    } else {
      score += 4;
    }
  }

  // Difficulty + Importance
  const diffBonus = {
    easy: 2,
    moderate: 5,
    hard: 9,
    very_hard: 13,
  }[item.difficulty];
  score += diffBonus;
  score += Math.max(0, Math.min(5, item.importanceRating)) * 3;

  // Dependents unlocked by finishing this assignment
  if (dependentsCount > 0) {
    score += dependentsCount * 6;
    reasons.push({
      code: "unlocks_dependents",
      meta: { count: dependentsCount },
    });
  }

  // Group internal milestones
  if (upcomingGroupMilestone) {
    score += 10;
    reasons.push({ code: "group_deadline" });
  }

  // Not started nudge when due within 5 days
  if (
    item.status === "not_started" &&
    hoursUntilDeadline !== null &&
    hoursUntilDeadline <= 120
  ) {
    score += 6;
    reasons.push({ code: "not_started" });
  }

  let recommendedPriority: PriorityLevel = "low";
  if (
    overdue ||
    score >= 60 ||
    (riskLevel === "high" && (remainingEffortMinutes ?? 0) >= 90)
  ) {
    recommendedPriority = "critical";
  } else if (score >= 40 || riskLevel === "high") {
    recommendedPriority = "high";
  } else if (score >= 22 || riskLevel === "moderate") {
    recommendedPriority = "medium";
  }

  if (incompleteFields.length > 0 && reasons.length === 0) {
    reasons.push({
      code: "incomplete_info",
      meta: { missing: incompleteFields.join(", ") },
    });
  }

  return {
    assignmentId: item.id,
    recommendedPriority,
    effectivePriority: item.manualPriority ?? recommendedPriority,
    isManualOverride: Boolean(item.manualPriority),
    riskLevel,
    isOverdue: overdue,
    hoursUntilDeadline,
    availableStudyMinutesBeforeDeadline,
    remainingEffortMinutes,
    slackMinutes,
    score,
    hasIncompleteInfo: incompleteFields.length > 0,
    incompleteFields,
    reasons,
  };
}
