export type ResumeSourceType = "pdf" | "docx" | "txt" | "pasted";

export type ExtractionStatus = "ok" | "scanned_or_empty" | "partial";

export interface ParsedLine {
  text: string;
  page: number;
  x?: number;
  y?: number;
  fontSize?: number;
}

export interface LayoutSignals {
  hasMultiColumnRisk: boolean;
  multiColumnPages: number[];
  hasTables: boolean;
  tableCount: number;
  hasTextBoxes: boolean;
  hasImages: boolean;
  imageCount: number;
  hasHeaderFooterContent: boolean;
  isLikelyScannedPdf: boolean;
  unusualGlyphRatio: number;
  hasDecorativeSymbols: boolean;
}

export interface ParsedResume {
  sourceType: ResumeSourceType;
  fileName: string;
  fileSize: number;
  pageCount: number;
  rawText: string;
  lines: ParsedLine[];
  layoutSignals: LayoutSignals;
  extractionStatus: ExtractionStatus;
  warnings: string[];
}

export type SectionKind =
  | "summary"
  | "experience"
  | "education"
  | "skills"
  | "projects"
  | "certifications"
  | "organizations"
  | "achievements"
  | "languages"
  | "other";

export interface ResumeSection {
  id: string;
  kind: SectionKind;
  heading: string;
  startLine: number;
  endLine: number;
  content: string;
}

export interface ContactInfo {
  emails: string[];
  phones: string[];
  linkedinUrls: string[];
  githubUrls: string[];
  portfolioUrls: string[];
}

export interface ExtractedResumeData {
  sections: ResumeSection[];
  contact: ContactInfo;
  bullets: string[];
  dateExpressions: string[];
  quantifiedBullets: string[];
  weakBullets: string[];
  wordCount: number;
  isLikelyEarlyCareer: boolean;
}

export type FindingCategory =
  "extractability" | "structure" | "formatting" | "contact" | "consistency" | "quality";

export type FindingSeverity = "high" | "medium" | "low" | "pass" | "unavailable";

export interface DiagnosticFinding {
  id: string;
  category: FindingCategory;
  severity: FindingSeverity;
  confidence: "high" | "medium" | "low";
  title: string;
  titleId: string;
  explanation: string;
  explanationId: string;
  evidence: string;
  recommendation: string;
  recommendationId: string;
  example?: string;
  exampleId?: string;
}

export interface ScoreCategoryBreakdown {
  id: "extractability" | "structure" | "formatting" | "contact" | "consistency";
  label: string;
  labelId: string;
  weight: number;
  score: number | null;
  available: boolean;
  explanation: string;
  explanationId: string;
  findingIds: string[];
}

export type AtsBand =
  "strong" | "good" | "needs_improvement" | "significant_concerns" | "unavailable";

export interface ScoringWeights {
  extractability: number;
  structure: number;
  formatting: number;
  contact: number;
  consistency: number;
}

export type RequirementKind = "required" | "preferred" | "general";

export interface JobRequirement {
  id: string;
  term: string;
  canonical: string;
  kind: RequirementKind;
  category:
    | "technical"
    | "tool"
    | "soft"
    | "certification"
    | "education"
    | "experience"
    | "domain";
}

export interface MatchedRequirementItem {
  requirement: JobRequirement;
  status: "matched" | "partial" | "missing" | "unverified";
  matchedTokens: string[];
  excerpt?: string;
}

export interface JobMatchResult {
  available: boolean;
  reasonIfUnavailable?: string;
  reasonIfUnavailableId?: string;
  targetTitle?: string;
  companyName?: string;
  totalRequirements: number;
  matched: MatchedRequirementItem[];
  partial: MatchedRequirementItem[];
  missing: MatchedRequirementItem[];
  unverified: MatchedRequirementItem[];
  requiredCoverage: number | null;
  preferredCoverage: number | null;
  overallMatchScore: number | null;
}

export interface QualityInsights {
  quantifiedCount: number;
  totalBullets: number;
  weakBulletExamples: Array<{
    original: string;
    suggestion: string;
    suggestionId: string;
  }>;
  repeatedWords: Array<{ word: string; count: number }>;
  longBulletsCount: number;
  keywordStuffingWarning: boolean;
}

export interface ResumeAnalysisResult {
  id: string;
  analyzedAt: string;
  fileName: string;
  sourceType: ResumeSourceType;
  parsed: ParsedResume;
  extracted: ExtractedResumeData;
  atsScore: number | null;
  atsBand: AtsBand;
  coveragePercent: number;
  categoryBreakdowns: ScoreCategoryBreakdown[];
  findings: DiagnosticFinding[];
  qualityInsights: QualityInsights;
  jobMatch: JobMatchResult | null;
}

export interface ResumeComparisonResult {
  previousFileName: string;
  updatedFileName: string;
  canCompareFindings: boolean;
  differentFormats: boolean;
  previousScore: number | null;
  updatedScore: number | null;
  scoreDelta: number | null;
  resolvedFindings: DiagnosticFinding[];
  remainingFindings: DiagnosticFinding[];
  newFindings: DiagnosticFinding[];
  unverifiedFindings: DiagnosticFinding[];
  previousMatchScore: number | null;
  updatedMatchScore: number | null;
}
