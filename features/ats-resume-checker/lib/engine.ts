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
  ResumeSourceType,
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
  const jobMatch =
    jd && parsed.extractionStatus !== "scanned_or_empty"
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
  const canCompareFindings =
    previous.parsed.extractionStatus !== "scanned_or_empty" &&
    updated.parsed.extractionStatus !== "scanned_or_empty";
  const previousFormat = previous.sourceType === "pasted" ? "txt" : previous.sourceType;
  const updatedFormat = updated.sourceType === "pasted" ? "txt" : updated.sourceType;
  const differentFormats = previousFormat !== updatedFormat;
  const actionable = (result: ResumeAnalysisResult) =>
    canCompareFindings
      ? result.findings.filter(
          (finding) => finding.severity !== "pass" && finding.severity !== "unavailable"
        )
      : [];
  const prevIssues = actionable(previous);
  const nextIssues = actionable(updated);

  const prevIds = new Set(prevIssues.map((f) => f.id));
  const nextIds = new Set(nextIssues.map((f) => f.id));

  const previousOnly = prevIssues.filter((f) => !nextIds.has(f.id));
  const updatedOnly = nextIssues.filter((f) => !prevIds.has(f.id));
  const resolvedFindings = previousOnly.filter((f) =>
    canCheckFinding(f.id, updatedFormat)
  );
  const remainingFindings = nextIssues.filter((f) => prevIds.has(f.id));
  const newFindings = updatedOnly.filter((f) => canCheckFinding(f.id, previousFormat));
  const unverifiedFindings = [
    ...previousOnly.filter((f) => !canCheckFinding(f.id, updatedFormat)),
    ...updatedOnly.filter((f) => !canCheckFinding(f.id, previousFormat)),
  ];

  const scoreDelta =
    !differentFormats && previous.atsScore !== null && updated.atsScore !== null
      ? updated.atsScore - previous.atsScore
      : null;

  return {
    previousFileName: previous.fileName,
    updatedFileName: updated.fileName,
    canCompareFindings,
    differentFormats,
    previousScore: previous.atsScore,
    updatedScore: updated.atsScore,
    scoreDelta,
    resolvedFindings,
    remainingFindings,
    newFindings,
    unverifiedFindings,
    previousMatchScore: previous.jobMatch?.overallMatchScore ?? null,
    updatedMatchScore: updated.jobMatch?.overallMatchScore ?? null,
  };
}

function canCheckFinding(id: string, format: ResumeSourceType) {
  switch (id) {
    case "fmt_tables":
    case "fmt_textboxes":
    case "fmt_header_footer":
      return format === "docx";
    case "ext_multicolumn":
    case "fmt_length":
      return format === "pdf" || format === "docx";
    default:
      return true;
  }
}
