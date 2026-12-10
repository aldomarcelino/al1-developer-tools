import {
  analyzeAtsCompatibility,
  analyzeResumeQuality,
  DEFAULT_SCORING_WEIGHTS,
} from "./analyzers.ts";
import { extractResumeData } from "./extractors.ts";
import { matchResumeToJob } from "./matching.ts";
import type {
  ParsedResume,
  ResumeAnalysisResult,
  ResumeComparisonResult,
  ScoringWeights,
} from "./types.ts";

export function analyzeResume(
  parsed: ParsedResume,
  options?: {
    jobDescription?: string;
    targetTitle?: string;
    companyName?: string;
    weights?: ScoringWeights;
  }
): ResumeAnalysisResult {
  const extracted = extractResumeData(parsed);
  const ats = analyzeAtsCompatibility(
    parsed,
    extracted,
    options?.weights ?? DEFAULT_SCORING_WEIGHTS
  );
  const qualityInsights = analyzeResumeQuality(parsed, extracted);

  const jd = options?.jobDescription?.trim();
  const jobMatch = jd
    ? matchResumeToJob(
        parsed.rawText,
        jd,
        options?.targetTitle?.trim() || undefined,
        options?.companyName?.trim() || undefined
      )
    : null;

  const id =
    typeof crypto !== "undefined" && typeof crypto.randomUUID === "function"
      ? `ats_${crypto.randomUUID().slice(0, 10)}`
      : `ats_${Date.now().toString(36)}`;

  return {
    id,
    analyzedAt: new Date().toISOString(),
    fileName: parsed.fileName,
    sourceType: parsed.sourceType,
    parsed,
    extracted,
    atsScore: ats.atsScore,
    atsBand: ats.atsBand,
    coveragePercent: ats.coveragePercent,
    categoryBreakdowns: ats.categoryBreakdowns,
    findings: ats.findings,
    qualityInsights,
    jobMatch,
  };
}

export function compareAnalyses(
  previous: ResumeAnalysisResult,
  updated: ResumeAnalysisResult
): ResumeComparisonResult {
  const prevIssues = previous.findings.filter(
    (f) => f.severity !== "pass" && f.severity !== "unavailable"
  );
  const nextIssues = updated.findings.filter(
    (f) => f.severity !== "pass" && f.severity !== "unavailable"
  );

  const prevIds = new Set(prevIssues.map((f) => f.id));
  const nextIds = new Set(nextIssues.map((f) => f.id));

  const resolvedFindings = prevIssues.filter((f) => !nextIds.has(f.id));
  const remainingFindings = nextIssues.filter((f) => prevIds.has(f.id));
  const newFindings = nextIssues.filter((f) => !prevIds.has(f.id));

  const scoreDelta =
    previous.atsScore !== null && updated.atsScore !== null
      ? updated.atsScore - previous.atsScore
      : null;

  return {
    previousScore: previous.atsScore,
    updatedScore: updated.atsScore,
    scoreDelta,
    resolvedFindings,
    remainingFindings,
    newFindings,
    previousMatchScore: previous.jobMatch?.overallMatchScore ?? null,
    updatedMatchScore: updated.jobMatch?.overallMatchScore ?? null,
  };
}
