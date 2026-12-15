import type {
  AssignmentStatus,
  AssignmentType,
  DifficultyLevel,
  PriorityLevel,
  SubjectColorToken,
} from "../types/index.ts";

export const ASSIGNMENT_TYPES: AssignmentType[] = [
  "homework",
  "essay",
  "research_paper",
  "presentation",
  "lab_report",
  "practical",
  "programming",
  "quiz",
  "exam_prep",
  "group_project",
  "reading",
  "portfolio",
  "thesis_milestone",
  "other",
];

export const BOARD_STATUSES: AssignmentStatus[] = [
  "not_started",
  "in_progress",
  "ready_to_submit",
  "submitted",
  "graded",
];

export const ALL_STATUSES: AssignmentStatus[] = [
  "not_started",
  "in_progress",
  "ready_to_submit",
  "submitted",
  "graded",
  "needs_revision",
  "cancelled",
  "excused",
];

export const PRIORITY_LEVELS: PriorityLevel[] = ["critical", "high", "medium", "low"];

export const DIFFICULTY_LEVELS: DifficultyLevel[] = [
  "easy",
  "moderate",
  "hard",
  "very_hard",
];

export const SUBJECT_COLORS: SubjectColorToken[] = [
  "orange",
  "lime",
  "lilac",
  "green",
  "neutral",
];

export const SUBMITTED_STATUSES = new Set<AssignmentStatus>(["submitted", "graded"]);

export const INACTIVE_STATUSES = new Set<AssignmentStatus>(["cancelled", "excused"]);
