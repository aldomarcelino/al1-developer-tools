import type {
  AnswerFramework,
  CompanyResearch,
  CompetencyId,
  ExperienceLevel,
  InterviewFormat,
  InterviewType,
  PostReflection,
  ReadinessWeights,
  RoleCategory,
} from "../types";

export const EXPERIENCE_LEVELS: ExperienceLevel[] = [
  "internship",
  "fresh_graduate",
  "entry",
  "mid",
  "senior",
  "lead",
  "career_switcher",
];

export const INTERVIEW_TYPES: InterviewType[] = [
  "hr_screening",
  "behavioral",
  "technical",
  "hiring_manager",
  "case_study",
  "leadership",
  "final",
];

export const INTERVIEW_FORMATS: InterviewFormat[] = [
  "online_video",
  "phone",
  "onsite",
  "panel",
  "recorded",
];

export const ROLE_CATEGORIES: RoleCategory[] = [
  "general",
  "behavioral",
  "software_engineering",
  "frontend",
  "backend",
  "ui_ux",
  "product_management",
  "data_analysis",
  "marketing",
  "sales",
  "finance",
  "hr",
  "customer_service",
  "operations",
  "admin",
  "internship",
];

export const COMPETENCIES: CompetencyId[] = [
  "leadership",
  "teamwork",
  "conflict_resolution",
  "ownership",
  "communication",
  "problem_solving",
  "adaptability",
  "technical_expertise",
  "learning_from_failure",
];

export const FRAMEWORK_SECTIONS: Record<AnswerFramework, string[]> = {
  star: ["situation", "task", "action", "result"],
  car: ["challenge", "action", "result"],
  ppf: ["present", "past", "future"],
  prep: ["point", "reason", "example", "point_again"],
  pato: ["problem", "approach", "tradeoff", "outcome"],
  freeform: ["answer"],
};

export const DEFAULT_READINESS_WEIGHTS: ReadinessWeights = {
  answers: 25,
  mock: 25,
  research: 20,
  stories: 15,
  checklist: 15,
};

export const SESSION_PRESETS = [
  { id: "quick", minutes: 5, count: 2, type: "hr_screening" as InterviewType },
  { id: "hr", minutes: 15, count: 4, type: "hr_screening" as InterviewType },
  { id: "behavioral", minutes: 30, count: 5, type: "behavioral" as InterviewType },
  { id: "technical", minutes: 30, count: 5, type: "technical" as InterviewType },
  { id: "full", minutes: 45, count: 8, type: "final" as InterviewType },
] as const;

export const ROADMAP_MILESTONES = [
  { id: "understand_role", targetTab: "overview" as const },
  { id: "research_company", targetTab: "research" as const },
  { id: "prepare_core", targetTab: "workshop" as const },
  { id: "practice_behavioral", targetTab: "questions" as const },
  { id: "practice_role", targetTab: "questions" as const },
  { id: "complete_mock", targetTab: "mock" as const },
  { id: "final_checklist", targetTab: "overview" as const },
] as const;

export function emptyCompanyResearch(): CompanyResearch {
  return {
    website: "",
    industry: "",
    products: "",
    mission: "",
    customers: "",
    competitors: "",
    recentNews: "",
    roleResponsibilities: "",
    requiredSkills: "",
    preferredQualifications: "",
    relevantExperience: "",
    potentialChallenges: "",
    roleQuestions: "",
    interviewerName: "",
    interviewerRole: "",
    interviewerProfileUrl: "",
    interviewerBackground: "",
    interviewerTopics: "",
    whyInterest: "",
    whyAlignment: "",
    whyContribution: "",
    whyProducts: "",
    sourceLinks: "",
    notes: "",
  };
}

export function emptyPostReflection(): PostReflection {
  return {
    interviewDate: "",
    stage: "hr_screening",
    questionsAsked: "",
    wentWell: "",
    needsImprovement: "",
    unexpectedQuestions: "",
    interviewerFeedback: "",
    observations: "",
    nextSteps: "",
    followUpDate: "",
    followUpDraft: "",
  };
}
