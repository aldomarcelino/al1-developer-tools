export type AssignmentType =
  | "homework"
  | "essay"
  | "research_paper"
  | "presentation"
  | "lab_report"
  | "practical"
  | "programming"
  | "quiz"
  | "exam_prep"
  | "group_project"
  | "reading"
  | "portfolio"
  | "thesis_milestone"
  | "other";

export type AssignmentStatus =
  | "not_started"
  | "in_progress"
  | "ready_to_submit"
  | "submitted"
  | "graded"
  | "needs_revision"
  | "cancelled"
  | "excused";

export type SubmissionState =
  | "not_ready"
  | "ready_to_submit"
  | "submitted"
  | "submitted_late"
  | "needs_revision"
  | "resubmitted";

export type PriorityLevel = "critical" | "high" | "medium" | "low";

export type DeadlineRiskLevel = "none" | "low" | "moderate" | "high" | "overdue";

export type DifficultyLevel = "easy" | "moderate" | "hard" | "very_hard";

export type SubjectColorToken = "orange" | "lime" | "lilac" | "green" | "neutral";

export type AssignmentProgressMode = "manual" | "subtask_count" | "effort_weighted";

export type TrackerTab =
  "overview" | "assignments" | "calendar" | "planner" | "subjects" | "insights";

export interface GradingComponent {
  id: string;
  name: string;
  weightPercent: number;
}

export interface Subject {
  id: string;
  semesterId: string;
  name: string;
  code: string;
  lecturer: string;
  credits: number | null;
  targetGrade: number | null;
  gradingComponents: GradingComponent[];
  notes: string;
  colorToken: SubjectColorToken;
}

export interface Semester {
  id: string;
  academicYear: string;
  name: string;
  isActive: boolean;
  archived: boolean;
  startDate: string;
  endDate: string;
}

export interface SubtaskItem {
  id: string;
  title: string;
  description: string;
  estimatedMinutes: number | null;
  deadline: string | null;
  done: boolean;
  dependsOnIds: string[];
  notes: string;
  owner: "me" | string;
}

export interface SubmissionChecklistItem {
  id: string;
  title: string;
  done: boolean;
}

export interface AssignmentAttachment {
  id: string;
  kind: "submission_proof" | "reference_file" | "link";
  title: string;
  urlOrBlobId: string;
  mimeType?: string;
  bytes?: number;
  createdAt: string;
}

export interface GroupMember {
  id: string;
  name: string;
  responsibility: string;
  internalDeadline: string | null;
  done: boolean;
}

export interface AssignmentItem {
  id: string;
  workspaceId: string;
  title: string;
  subjectId: string | null;
  semesterId: string | null;
  assignmentType: AssignmentType;
  customTypeLabel: string;
  status: AssignmentStatus;
  hasDeadline: boolean;
  dueDate: string | null; // YYYY-MM-DD
  dueTime: string | null; // HH:mm
  dateAssigned: string | null;
  personalTargetDate: string | null;
  estimatedMinutes: number | null;
  remainingMinutes: number | null;
  difficulty: DifficultyLevel;
  importanceRating: number; // 1-5
  manualPriority: PriorityLevel | null; // Never overwritten automatically
  gradeWeightPercent: number | null;
  maxScore: number | null;
  receivedScore: number | null;
  gradingComponentId: string | null;
  lecturerFeedback: string;
  gradeReflection: string;
  revisionOpportunity: boolean;
  description: string;
  instructions: string;
  lecturer: string;
  tags: string[];
  notes: string;
  referenceLinks: string[];
  progressMode: AssignmentProgressMode;
  manualProgressPercent: number;
  subtasks: SubtaskItem[];
  dependsOnAssignmentIds: string[];
  isGroupProject: boolean;
  groupName: string;
  groupMembers: GroupMember[];
  groupSharedLinks: string;
  groupMeetingNotes: string;
  submissionMethod: string;
  submissionUrl: string;
  requiredFileFormat: string;
  submissionInstructions: string;
  submissionChecklist: SubmissionChecklistItem[];
  actualSubmittedAt: string | null; // ISO timestamp or YYYY-MM-DDTHH:mm
  submissionConfirmed: boolean;
  submissionLateOverride: "auto" | "on_time" | "late";
  submissionNotes: string;
  attachments: AssignmentAttachment[];
  activityLog: Array<{ id: string; at: string; summary: string }>;
  archived: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface StudySessionLog {
  id: string;
  assignmentId: string;
  startedAt: string;
  endedAt: string;
  durationMinutes: number;
  completedSubtaskIds: string[];
  notes: string;
}

export interface PlannedStudyBlock {
  id: string;
  assignmentId: string;
  subtaskId: string | null;
  date: string; // YYYY-MM-DD
  startTime: string; // HH:mm
  durationMinutes: number;
  label: string;
  manual: boolean;
  done: boolean;
}

export interface CustomBreakdownTemplate {
  id: string;
  name: string;
  assignmentType: AssignmentType;
  steps: Array<{ title: string; estimatedMinutes: number }>;
}

export interface WeeklyReviewNote {
  weekStart: string;
  wentWell: string;
  tookLonger: string;
  prioritizeNext: string;
  earlyPrepDeadlines: string;
  updatedAt: string;
}

export interface ReminderSettings {
  due7d: boolean;
  due3d: boolean;
  due1d: boolean;
  due2h: boolean;
  overdue: boolean;
  readyNotSubmitted: boolean;
  plannedSession: boolean;
  browserNotificationsEnabled: boolean;
}

export interface StudyPreferences {
  studyDays: number[]; // 0 (Sun) - 6 (Sat)
  dailyStudyMinutes: number;
  preferredTimeWindow: "morning" | "afternoon" | "evening";
  maxSessionMinutes: number;
  breakMinutes: number;
  bufferMinutesPerDeadline: number;
  respectClassSchedule: boolean;
}

export interface AssignmentWorkspace {
  id: string;
  name: string;
  institution: string;
  educationLevel: "university" | "high_school" | "graduate" | "bootcamp";
  timeZone: string;
  gradingScaleMax: number;
  targetAveragePercent: number;
  studyPreferences: StudyPreferences;
  reminders: ReminderSettings;
  semesters: Semester[];
  subjects: Subject[];
  assignments: AssignmentItem[];
  studyLogs: StudySessionLog[];
  plannedBlocks: PlannedStudyBlock[];
  customTemplates: CustomBreakdownTemplate[];
  weeklyReviews: Record<string, WeeklyReviewNote>;
  archived: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface AssignmentTrackerStoreData {
  version: 1;
  activeWorkspaceId: string | null;
  workspaces: AssignmentWorkspace[];
}
