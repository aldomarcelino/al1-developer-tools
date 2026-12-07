export type Weekday = 0 | 1 | 2 | 3 | 4 | 5 | 6;

export type AcademicMode = "university" | "school" | "custom";

export type ClassType =
  | "lecture"
  | "lab"
  | "tutorial"
  | "seminar"
  | "workshop"
  | "online"
  | "hybrid"
  | "exam"
  | "study"
  | "other";

export type ScheduleTemplateId =
  | "geometric-pop"
  | "minimal-grid"
  | "bold-editorial"
  | "soft-pastel"
  | "retro-campus"
  | "monochrome"
  | "dark-academic"
  | "color-block"
  | "bento-schedule"
  | "clean-professional";

export type BackgroundPattern = "none" | "dots" | "grid" | "diagonal";

export interface Course {
  id: string;
  name: string;
  code?: string;
  lecturer?: string;
  defaultRoom?: string;
  building?: string;
  campus?: string;
  classGroup?: string;
  credits?: number;
  defaultType: ClassType;
  color: string;
  icon?: string;
  meetingUrl?: string;
  notes?: string;
}

export interface ClassSession {
  id: string;
  courseId: string;
  day: Weekday;
  startMin: number; // 0..1439
  endMin: number; // 0..1439 (or > startMin; if overnight=true, wraps past midnight)
  overnight?: boolean;
  room?: string;
  lecturer?: string;
  type?: ClassType;
  notes?: string;
  allowOverlap?: boolean;
}

export interface ScheduleSettings {
  name: string;
  studentName?: string;
  institution?: string;
  academicYear?: string;
  semester?: string;
  periodStart?: string; // YYYY-MM-DD
  periodEnd?: string; // YYYY-MM-DD
  timeZone: string;
  firstDayOfWeek: Weekday;
  visibleDays: Weekday[];
  startMin: number;
  endMin: number;
  timeFormat: "24h" | "12h";
  gridIntervalMin: 15 | 30 | 60;
  academicMode: AcademicMode;
  minBreakMin: number;
  freeTimeStartMin: number;
  freeTimeEndMin: number;
}

export interface DesignSettings {
  templateId: ScheduleTemplateId;
  titleOverride?: string;
  subtitle?: string;
  bgColor: string;
  textColor: string;
  accentColor: string;
  fontFamily: "ui" | "mono" | "serif";
  fontSize: "sm" | "md" | "lg";
  borderRadius: number;
  borderWidth: number;
  cardSpacing: number;
  density: "compact" | "comfortable" | "spacious";
  headerAlign: "left" | "center";
  pattern: BackgroundPattern;
  showShapes: boolean;
  showCode: boolean;
  showLecturer: boolean;
  showRoom: boolean;
  showBuilding: boolean;
  showCredits: boolean;
  showType: boolean;
  showTime: boolean;
  showStudentName: boolean;
  showSummary: boolean;
  showWeekends: boolean;
}

export interface ScheduleDocument {
  id: string;
  version: 1;
  archived?: boolean;
  updatedAt: number;
  settings: ScheduleSettings;
  design: DesignSettings;
  courses: Course[];
  sessions: ClassSession[];
}

export type ConflictKind =
  | "overlap"
  | "retained_overlap"
  | "invalid_time"
  | "duplicate"
  | "out_of_range"
  | "short_break";

export interface ScheduleConflict {
  id: string;
  kind: ConflictKind;
  day: Weekday;
  sessionIds: string[];
  startMin?: number;
  endMin?: number;
  message: string;
}

export interface AcademicInsights {
  totalSubjects: number;
  totalSessions: number;
  totalCredits: number;
  totalScheduledMinutes: number;
  activeDays: number;
  freeDays: number;
  earliestStartMin: number | null;
  latestEndMin: number | null;
  busiestDay: Weekday | null;
  longestBreakMin: number;
  conflictCount: number;
  shortBreakCount: number;
  minutesByDay: Record<Weekday, number>;
  freeTimeByDay: Record<Weekday, Array<{ startMin: number; endMin: number }>>;
}
