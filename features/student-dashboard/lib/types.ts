export type DashboardPriority = "none" | "low" | "medium" | "high" | "urgent";

export interface DashboardSectionVisibility {
  focus: boolean;
  schedule: boolean;
  deadlines: boolean;
  weekly: boolean;
  progress: boolean;
  studyActivity: boolean;
  quickAccess: boolean;
}

export interface DashboardPreferences {
  version: 1;
  studentName: string;
  semesterLabel: string;
  onboardingDismissed: boolean;
  weekStartsOn: 0 | 1;
  visibleSections: DashboardSectionVisibility;
}

export type ClassTimelineStatus = "completed" | "ongoing" | "next" | "upcoming";

export interface AggregatedClassItem {
  id: string;
  courseId: string;
  courseName: string;
  courseCode?: string;
  lecturer?: string;
  location?: string;
  meetingUrl?: string;
  color: string;
  startMin: number;
  endMin: number;
  timeLabel: string;
  status: ClassTimelineStatus;
  type: string;
}

export type DeadlineBucket = "overdue" | "today" | "tomorrow" | "thisWeek" | "completed";

export interface AggregatedDeadlineItem {
  id: string;
  source: "planner" | "flashcard-exam";
  title: string;
  dueDate: string;
  daysDelta: number;
  bucket: DeadlineBucket;
  priority: DashboardPriority;
  completed: boolean;
  canQuickComplete: boolean;
  categoryLabel?: string;
  estimatedMinutes?: number;
  href: string;
}

export type FocusActivityType =
  "overdue" | "class" | "exam" | "assignment" | "study" | "review";

export interface FocusItem {
  id: string;
  type: FocusActivityType;
  title: string;
  subtitle?: string;
  timeLabel: string;
  score: number;
  completed: boolean;
  canQuickComplete: boolean;
  taskId?: string;
  href: string;
}

export interface WeeklyDayItem {
  id: string;
  type: "class" | "assignment" | "exam" | "study";
  title: string;
  timeLabel?: string;
  completed?: boolean;
  href: string;
}

export interface WeeklyDaySummary {
  date: string;
  weekday: number;
  isToday: boolean;
  classesCount: number;
  assignmentsCount: number;
  examsCount: number;
  studyCount: number;
  items: WeeklyDayItem[];
}

export interface AcademicProgressSummary {
  hasGpaData: boolean;
  hasGraduationData: boolean;
  cumulativeGpa: number | null;
  maxGpa: number;
  earnedCredits: number | null;
  requiredCredits: number | null;
  graduationPercent: number | null;
  currentSemester: string | null;
  estimatedGraduation: string | null;
  nextMilestoneTitle: string | null;
}

export interface StudyActivitySummary {
  hasPomodoroData: boolean;
  hasHabitData: boolean;
  hasFlashcardData: boolean;
  todayFocusMinutes: number;
  weeklyFocusMinutes: number;
  todayFocusSessions: number;
  habitsDoneToday: number;
  habitsScheduledToday: number;
  flashcardsDueToday: number;
  flashcardsReviewedThisWeek: number;
}

export interface StudentDashboardSnapshot {
  todayStr: string;
  nowMinutes: number;
  detectedSemester: string | null;
  detectedStudentName: string | null;
  hasScheduleData: boolean;
  hasPlannerData: boolean;
  todayClasses: AggregatedClassItem[];
  deadlines: AggregatedDeadlineItem[];
  focusItems: FocusItem[];
  weeklyDays: WeeklyDaySummary[];
  academicProgress: AcademicProgressSummary;
  studyActivity: StudyActivitySummary;
}
