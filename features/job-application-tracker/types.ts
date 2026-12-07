export const APPLICATION_STAGES = [
  "saved",
  "applied",
  "screening",
  "assessment",
  "interview",
  "offer",
  "rejected",
  "withdrawn",
] as const;

export type ApplicationStage = (typeof APPLICATION_STAGES)[number];

export const TERMINAL_STAGES: readonly ApplicationStage[] = ["rejected", "withdrawn"];

export const SUBMITTED_STAGES: readonly ApplicationStage[] = [
  "applied",
  "screening",
  "assessment",
  "interview",
  "offer",
  "rejected",
  "withdrawn",
];

export const EMPLOYMENT_TYPES = [
  "full-time",
  "internship",
  "part-time",
  "contract",
  "freelance",
] as const;

export type EmploymentType = (typeof EMPLOYMENT_TYPES)[number];

export const WORK_ARRANGEMENTS = ["remote", "hybrid", "on-site"] as const;

export type WorkArrangement = (typeof WORK_ARRANGEMENTS)[number];

export const APPLICATION_PRIORITIES = ["high", "medium", "low"] as const;

export type ApplicationPriority = (typeof APPLICATION_PRIORITIES)[number];

export const APPLICATION_SOURCES = [
  "linkedin",
  "jobstreet",
  "glints",
  "kalibrr",
  "company-website",
  "referral",
  "other",
] as const;

export type ApplicationSource = (typeof APPLICATION_SOURCES)[number];

export const SALARY_PERIODS = ["monthly", "yearly", "hourly", "project"] as const;

export type SalaryPeriod = (typeof SALARY_PERIODS)[number];

export const OFFER_DECISIONS = ["pending", "accepted", "declined"] as const;

export type OfferDecision = (typeof OFFER_DECISIONS)[number];

export const RECRUITMENT_EVENT_TYPES = [
  "hr-screening",
  "technical-interview",
  "live-coding",
  "hiring-manager",
  "final-interview",
  "take-home",
  "coding-test",
  "aptitude-test",
  "case-study",
  "follow-up",
  "offer-deadline",
  "other",
] as const;

export type RecruitmentEventType = (typeof RECRUITMENT_EVENT_TYPES)[number];

export type EventCategory = "interview" | "assessment" | "follow-up" | "deadline";

export type WorkspaceView = "board" | "list" | "calendar" | "insights";

export interface ApplicationStageHistory {
  id: string;
  applicationId: string;
  fromStage?: ApplicationStage;
  toStage: ApplicationStage;
  changedAt: string;
  note?: string;
  isManual?: boolean;
}

export interface RecruitmentEvent {
  id: string;
  applicationId: string;
  title: string;
  type: RecruitmentEventType;
  category: EventCategory;
  dateTime: string;
  timeZone?: string;
  locationOrUrl?: string;
  interviewer?: string;
  prepNotes?: string;
  deadline?: string;
  completed: boolean;
  outcome?: string;
}

export interface PreparationTask {
  id: string;
  applicationId: string;
  title: string;
  completed: boolean;
  createdAt: string;
}

export interface OfferDetails {
  amount?: number;
  currency: string;
  period: SalaryPeriod;
  benefits?: string;
  startDate?: string;
  expirationDate?: string;
  negotiationNotes?: string;
  decision: OfferDecision;
}

export interface JobApplication {
  id: string;
  companyName: string;
  jobTitle: string;
  jobUrl?: string;
  companyWebsite?: string;
  jobDescription?: string;
  employmentType?: EmploymentType;
  workArrangement?: WorkArrangement;
  location?: string;
  expectedSalary?: number;
  offeredSalary?: number;
  currency?: string;
  salaryPeriod?: SalaryPeriod;
  source?: ApplicationSource;
  appliedDate?: string;
  stage: ApplicationStage;
  stageUpdatedAt: string;
  priority: ApplicationPriority;
  recruiterName?: string;
  recruiterContact?: string;
  nextFollowUpDate?: string;
  followUpDismissedAt?: string;
  tags: string[];
  notes?: string;
  resumeRef?: string;
  portfolioLinks: string[];
  archived: boolean;
  order: number;
  createdAt: string;
  updatedAt: string;
  offer?: OfferDetails;
}

export interface WeeklyGoal {
  enabled: boolean;
  target: number;
}

export interface UserPreferences {
  preferredView: WorkspaceView;
  followUpDays: number;
  followUpRemindersEnabled: boolean;
  hideTerminalStages: boolean;
  collapsedStages: ApplicationStage[];
  visibleColumns: string[];
  weeklyGoal: WeeklyGoal;
}

export interface TrackerStoreData {
  version: number;
  applications: JobApplication[];
  stageHistory: ApplicationStageHistory[];
  events: RecruitmentEvent[];
  tasks: PreparationTask[];
  preferences: UserPreferences;
  isDemoMode: boolean;
}

export type StatFilterKey = "all" | "active" | "interviews" | "offers" | "attention";

export interface TrackerFilters {
  query: string;
  stages: ApplicationStage[];
  employmentTypes: EmploymentType[];
  workArrangements: WorkArrangement[];
  sources: ApplicationSource[];
  priorities: ApplicationPriority[];
  attentionOnly: boolean;
  hasUpcomingEvent: boolean;
  archived: boolean;
  dateFrom?: string;
  dateTo?: string;
  statFilter?: StatFilterKey;
}

export type AttentionKind =
  | "upcoming-interview"
  | "assessment-deadline"
  | "overdue-assessment"
  | "offer-deadline"
  | "follow-up-due"
  | "follow-up-suggested";

export interface AttentionItem {
  id: string;
  applicationId: string;
  companyName: string;
  jobTitle: string;
  stage: ApplicationStage;
  kind: AttentionKind;
  isDeadline: boolean;
  isOverdue: boolean;
  dueAt: string;
  eventId?: string;
  title: string;
  daysSinceApplied?: number;
}

export interface OverviewStats {
  total: number;
  active: number;
  interviews: number;
  offers: number;
  attention: number;
}
