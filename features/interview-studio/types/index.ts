export type ExperienceLevel =
  | "internship"
  | "fresh_graduate"
  | "entry"
  | "mid"
  | "senior"
  | "lead"
  | "career_switcher";

export type InterviewType =
  | "hr_screening"
  | "behavioral"
  | "technical"
  | "hiring_manager"
  | "case_study"
  | "leadership"
  | "final";

export type InterviewFormat = "online_video" | "phone" | "onsite" | "panel" | "recorded";

export type InterviewLanguage = "en" | "id";

export type RoleCategory =
  | "general"
  | "behavioral"
  | "software_engineering"
  | "frontend"
  | "backend"
  | "ui_ux"
  | "product_management"
  | "data_analysis"
  | "marketing"
  | "sales"
  | "finance"
  | "hr"
  | "customer_service"
  | "operations"
  | "admin"
  | "internship";

export type Difficulty = "easy" | "medium" | "hard";

export type AnswerFramework = "star" | "car" | "ppf" | "prep" | "pato" | "freeform";

export type CompetencyId =
  | "leadership"
  | "teamwork"
  | "conflict_resolution"
  | "ownership"
  | "communication"
  | "problem_solving"
  | "adaptability"
  | "technical_expertise"
  | "learning_from_failure";

export type PracticeStatus = "unpracticed" | "drafted" | "practiced" | "confident";

export type PracticeMode = "guided" | "realistic" | "weak_areas";

export type RecordingMode = "text" | "audio" | "video";

export type StudioTab =
  "overview" | "questions" | "workshop" | "mock" | "research" | "progress";

export interface LocalizedText {
  en: string;
  id: string;
}

export interface LocalizedList {
  en: string[];
  id: string[];
}

export interface QuestionItem {
  id: string;
  text: LocalizedText;
  category: RoleCategory;
  roles: RoleCategory[];
  levels: ExperienceLevel[];
  difficulty: Difficulty;
  recommendedSeconds: number;
  recommendedFramework: AnswerFramework;
  competencies: CompetencyId[];
  intent: LocalizedText;
  structure: LocalizedList;
  keyPoints: LocalizedList;
  commonMistakes: LocalizedList;
  illustrativeAnswer: LocalizedText;
  followUps: LocalizedList;
  isCustom?: boolean;
}

export interface AnswerDraft {
  questionId: string;
  framework: AnswerFramework;
  sections: Record<string, string>;
  notes: string;
  targetSeconds: number;
  linkedStoryIds: string[];
  updatedAt: string;
}

export interface QuestionProgress {
  questionId: string;
  bookmarked: boolean;
  status: PracticeStatus;
  confidence: number; // 0 = unset, 1-5 rating
  markedDifficult: boolean;
  lastPracticedAt: string | null;
  practiceCount: number;
}

export interface StoryItem {
  id: string;
  title: string;
  organization: string;
  context: string;
  challenge: string;
  responsibility: string;
  actions: string;
  results: string;
  lessons: string;
  skills: string[];
  competencies: CompetencyId[];
  evidence: string;
  notes: string;
  linkedQuestionIds: string[];
  updatedAt: string;
}

export interface TimestampedNote {
  id: string;
  seconds: number;
  text: string;
}

export interface MockAttempt {
  questionId: string;
  durationSeconds: number;
  textAnswer: string;
  transcript: string;
  confidenceAfter: number;
  selfNotes: string;
  recordingId?: string;
  recordingMimeType?: string;
  recordingBytes?: number;
  timestampedNotes: TimestampedNote[];
  followUpShown?: string;
}

export interface MockSession {
  id: string;
  createdAt: string;
  completedAt: string | null;
  interviewType: InterviewType;
  mode: PracticeMode;
  recordingMode: RecordingMode;
  language: InterviewLanguage;
  targetDurationMinutes: number;
  questionIds: string[];
  attempts: MockAttempt[];
  summaryNotes: string;
}

export interface CompanyResearch {
  website: string;
  industry: string;
  products: string;
  mission: string;
  customers: string;
  competitors: string;
  recentNews: string;
  roleResponsibilities: string;
  requiredSkills: string;
  preferredQualifications: string;
  relevantExperience: string;
  potentialChallenges: string;
  roleQuestions: string;
  interviewerName: string;
  interviewerRole: string;
  interviewerProfileUrl: string;
  interviewerBackground: string;
  interviewerTopics: string;
  whyInterest: string;
  whyAlignment: string;
  whyContribution: string;
  whyProducts: string;
  sourceLinks: string;
  notes: string;
}

export interface InterviewerQuestion {
  id: string;
  category:
    | "role_expectations"
    | "team_structure"
    | "engineering_culture"
    | "career_development"
    | "performance"
    | "company_direction"
    | "work_environment"
    | "management_style"
    | "compensation"
    | "recruitment_process";
  text: LocalizedText;
  stage: InterviewType;
  bookmarked: boolean;
  shortlisted: boolean;
  answered: boolean;
  interviewerResponse: string;
  isCustom?: boolean;
}

export interface ChecklistItem {
  id: string;
  group: "online" | "onsite" | "general";
  text: string;
  done: boolean;
  isCustom?: boolean;
}

export interface PrepTask {
  id: string;
  dayNumber: number;
  date: string | null;
  title: string;
  category: "research" | "answers" | "stories" | "mock" | "checklist";
  estimatedMinutes: number;
  done: boolean;
  skipped: boolean;
}

export interface PostReflection {
  interviewDate: string;
  stage: InterviewType;
  questionsAsked: string;
  wentWell: string;
  needsImprovement: string;
  unexpectedQuestions: string;
  interviewerFeedback: string;
  observations: string;
  nextSteps: string;
  followUpDate: string;
  followUpDraft: string;
}

export interface JDExtraction {
  skills: string[];
  technicalKeywords: string[];
  responsibilities: string[];
  experienceSignals: string[];
  leadershipTerms: string[];
  communicationTerms: string[];
  detectedRoles: RoleCategory[];
}

export interface ReadinessWeights {
  answers: number;
  mock: number;
  research: number;
  stories: number;
  checklist: number;
}

export interface InterviewProject {
  id: string;
  companyName: string;
  jobTitle: string;
  jobDescription: string;
  jdExtraction: JDExtraction;
  interviewDateTime: string;
  language: InterviewLanguage;
  experienceLevel: ExperienceLevel;
  interviewType: InterviewType;
  interviewFormat: InterviewFormat;
  interviewStage: string;
  personalNotes: string;
  speakingRateWpm: number;
  archived: boolean;
  createdAt: string;
  updatedAt: string;
  roadmapProgress: Record<string, "pending" | "in_progress" | "done">;
  answers: Record<string, AnswerDraft>;
  questionProgress: Record<string, QuestionProgress>;
  customQuestions: QuestionItem[];
  stories: StoryItem[];
  mockSessions: MockSession[];
  research: CompanyResearch;
  interviewerQuestions: InterviewerQuestion[];
  checklist: ChecklistItem[];
  prepPlan: {
    preset: "tomorrow" | "3_days" | "7_days" | "14_days" | "custom";
    dailyMinutes: number;
    tasks: PrepTask[];
  };
  reflection: PostReflection;
  readinessWeights: ReadinessWeights;
}

export interface InterviewStudioStoreData {
  version: 1;
  activeProjectId: string | null;
  projects: InterviewProject[];
}
