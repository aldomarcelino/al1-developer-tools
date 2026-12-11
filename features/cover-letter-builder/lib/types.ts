export type CreationMode = "guided" | "template" | "scratch";
export type DocumentLanguage = "en" | "id";
export type ToneOption =
  | "professional"
  | "formal"
  | "confident"
  | "friendly"
  | "concise"
  | "enthusiastic";
export type LengthOption = "short" | "standard" | "detailed";
export type CareerSituation =
  | "fresh-graduate"
  | "internship"
  | "experienced"
  | "career-switcher"
  | "returning"
  | "leadership";

export type VisualTemplateId =
  | "classic-professional"
  | "modern-minimal"
  | "executive"
  | "simple-academic"
  | "creative-professional"
  | "indonesian-formal";

export type ContentTemplateId =
  | "fresh-graduate"
  | "internship"
  | "experienced"
  | "career-switcher"
  | "software-engineer"
  | "designer"
  | "marketing"
  | "administrative"
  | "management"
  | "general";

export type PaperSize = "a4" | "letter";

export interface ApplicantInfo {
  fullName: string;
  professionalTitle: string;
  email: string;
  phone: string;
  location: string;
  linkedin: string;
  portfolio: string;
  address: string;
  showPhone: boolean;
  showLinkedin: boolean;
  showPortfolio: boolean;
  showAddress: boolean;
}

export interface JobInfo {
  companyName: string;
  targetJobTitle: string;
  hiringManagerName: string;
  department: string;
  companyLocation: string;
  jobRefNumber: string;
  vacancySource: string;
  jobDescription: string;
}

export interface ExperienceEntry {
  id: string;
  role: string;
  organization: string;
  duration: string;
  type: "work" | "project" | "internship" | "volunteer";
  highlights: string[];
}

export interface BackgroundInfo {
  currentRole: string;
  yearsOfExperience: string;
  technicalSkills: string[];
  softSkills: string[];
  education: string;
  certifications: string[];
  experiences: ExperienceEntry[];
  achievements: string[];
}

export interface MotivationInfo {
  whyRole: string;
  whyCompany: string;
  bestFitExperience: string;
  keyAchievement: string;
  valueProposition: string;
  careerSwitchReason: string;
}

export type DocumentSectionId = "opening" | "experience" | "motivation" | "closing";

export interface DocumentSection {
  id: DocumentSectionId;
  enabled: boolean;
  body: string;
  manuallyEdited: boolean;
}

export interface DocumentStyling {
  visualTemplate: VisualTemplateId;
  fontFamily: "sans" | "serif" | "mono";
  fontSizePt: number;
  paperSize: PaperSize;
  marginMm: number;
  lineHeight: number;
  paragraphSpacingPx: number;
  headerAlign: "left" | "center";
  contactLayout: "inline" | "stacked";
  accentToken: "ink" | "orange" | "green" | "lilac";
  dateFormat: "long" | "iso";
  showSignature: boolean;
}

export interface CoverLetterDocument {
  schemaVersion: 1;
  id: string;
  title: string;
  status: "draft" | "completed";
  createdAt: string;
  updatedAt: string;
  language: DocumentLanguage;
  tone: ToneOption;
  length: LengthOption;
  careerSituation: CareerSituation;
  contentTemplate: ContentTemplateId;
  applicant: ApplicantInfo;
  job: JobInfo;
  background: BackgroundInfo;
  motivation: MotivationInfo;
  greeting: string;
  signOff: string;
  sections: DocumentSection[];
  styling: DocumentStyling;
  dismissedReviewIds: string[];
  ignoredKeywords: string[];
  customKeywords: string[];
}

export interface ApplicantProfile {
  schemaVersion: 1;
  updatedAt: string;
  applicant: ApplicantInfo;
  background: BackgroundInfo;
}
