import type { CoverLetterDocument, DocumentSectionId } from "./types.ts";

const KNOWN_TERMS = [
  "HTML",
  "CSS",
  "JavaScript",
  "TypeScript",
  "React",
  "Next.js",
  "Vue",
  "Angular",
  "Node.js",
  "Python",
  "Java",
  "Go",
  "Rust",
  "PHP",
  "SQL",
  "PostgreSQL",
  "MySQL",
  "MongoDB",
  "GraphQL",
  "REST API",
  "Git",
  "Docker",
  "Kubernetes",
  "AWS",
  "GCP",
  "Azure",
  "CI/CD",
  "Unit Testing",
  "Playwright",
  "Figma",
  "UI/UX",
  "Design Systems",
  "Accessibility",
  "WCAG",
  "SEO",
  "Google Analytics",
  "Excel",
  "Power BI",
  "Tableau",
  "Project Management",
  "Agile",
  "Scrum",
  "Stakeholder Communication",
  "Problem Solving",
  "Team Collaboration",
  "Leadership",
  "Copywriting",
  "Content Strategy",
  "Data Analysis",
];

function escapeRegex(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

/**
 * Boundary-safe token matching so "Java" never matches "JavaScript".
 */
export function hasExactTerm(text: string, term: string): boolean {
  const clean = term.trim();
  if (!clean || !text.trim()) return false;
  const pattern = new RegExp(
    `(?<![\\p{L}\\p{N}+#.])${escapeRegex(clean)}(?![\\p{L}\\p{N}+#.])`,
    "iu"
  );
  return pattern.test(text);
}

export function extractCandidateKeywords(jobDescription: string): string[] {
  if (!jobDescription.trim()) return [];
  const found = new Map<string, string>();

  for (const term of KNOWN_TERMS) {
    if (hasExactTerm(jobDescription, term)) {
      found.set(term.toLowerCase(), term);
    }
  }

  // Also capture recurring capitalized multi-word or technical terms (>= 2 occurrences)
  const wordMatches = jobDescription.match(/\b[A-Z][a-zA-Z0-9+#.-]{2,}\b/g) ?? [];
  const counts = new Map<string, number>();
  const canonical = new Map<string, string>();
  const stopWords = new Set([
    "The",
    "We",
    "You",
    "Our",
    "Your",
    "With",
    "And",
    "For",
    "Are",
    "Will",
    "This",
    "That",
    "From",
    "Have",
    "Role",
    "Job",
    "Team",
    "Work",
    "Looking",
    "Responsibilities",
    "Requirements",
    "Qualifications",
  ]);

  for (const w of wordMatches) {
    if (stopWords.has(w)) continue;
    const key = w.toLowerCase();
    counts.set(key, (counts.get(key) ?? 0) + 1);
    if (!canonical.has(key)) canonical.set(key, w);
  }

  for (const [key, count] of counts.entries()) {
    if (count >= 2 && !found.has(key)) {
      found.set(key, canonical.get(key)!);
    }
  }

  return Array.from(found.values());
}

export interface KeywordAnalysisResult {
  activeTerms: string[];
  alreadyMentioned: string[];
  userSkillsNotMentioned: string[];
  unsupportedRequirements: string[];
  coveragePct: number;
}

export function analyzeJobDescription(doc: CoverLetterDocument): KeywordAnalysisResult {
  const extracted = extractCandidateKeywords(doc.job.jobDescription);
  const ignoredSet = new Set(doc.ignoredKeywords.map((k) => k.toLowerCase()));
  const combined = new Map<string, string>();

  for (const term of [...extracted, ...doc.customKeywords]) {
    const key = term.trim().toLowerCase();
    if (!key || ignoredSet.has(key)) continue;
    if (!combined.has(key)) combined.set(key, term.trim());
  }

  const activeTerms = Array.from(combined.values());
  const letterText = [
    doc.greeting,
    ...doc.sections.filter((s) => s.enabled).map((s) => s.body),
    doc.signOff,
  ].join("\n");

  const userProfileText = [
    doc.background.currentRole,
    doc.background.education,
    ...doc.background.technicalSkills,
    ...doc.background.softSkills,
    ...doc.background.certifications,
    ...doc.background.achievements,
    ...doc.background.experiences.flatMap((e) => [
      e.role,
      e.organization,
      ...e.highlights,
    ]),
  ].join("\n");

  const alreadyMentioned: string[] = [];
  const userSkillsNotMentioned: string[] = [];
  const unsupportedRequirements: string[] = [];

  for (const term of activeTerms) {
    if (hasExactTerm(letterText, term)) {
      alreadyMentioned.push(term);
    } else if (hasExactTerm(userProfileText, term)) {
      userSkillsNotMentioned.push(term);
    } else {
      unsupportedRequirements.push(term);
    }
  }

  const coveragePct =
    activeTerms.length > 0
      ? Math.round((alreadyMentioned.length / activeTerms.length) * 100)
      : 0;

  return {
    activeTerms,
    alreadyMentioned,
    userSkillsNotMentioned,
    unsupportedRequirements,
    coveragePct,
  };
}

export interface ReviewFinding {
  id: string;
  category: "completed" | "needsAttention" | "optionalImprovement";
  labelKey: string;
  sectionId?: DocumentSectionId | "header" | "job";
}

export interface DocumentReviewResult {
  wordCount: number;
  charCount: number;
  paragraphCount: number;
  readingTimeMinutes: number;
  estimatedPages: number;
  unresolvedPlaceholders: string[];
  completed: ReviewFinding[];
  needsAttention: ReviewFinding[];
  optionalImprovement: ReviewFinding[];
}

export function findUnresolvedPlaceholders(text: string): string[] {
  const matches = text.match(/\[[^\]\n]{2,40}\]/g) ?? [];
  return Array.from(new Set(matches));
}

export function reviewCoverLetter(doc: CoverLetterDocument): DocumentReviewResult {
  const enabledSections = doc.sections.filter((s) => s.enabled);
  const fullBody = enabledSections
    .map((s) => s.body.trim())
    .filter(Boolean)
    .join("\n\n");
  const fullText = [doc.greeting, fullBody, doc.signOff, doc.applicant.fullName].join(
    "\n"
  );

  const words = fullBody ? fullBody.split(/\s+/).filter(Boolean) : [];
  const wordCount = words.length;
  const charCount = fullBody.length;
  const paragraphCount = enabledSections.filter((s) => s.body.trim()).length;
  const readingTimeMinutes = Math.max(1, Math.ceil(wordCount / 200));
  const estimatedPages = Math.max(1, Math.ceil(wordCount / 380));
  const unresolvedPlaceholders = findUnresolvedPlaceholders(fullText);

  const dismissed = new Set(doc.dismissedReviewIds);
  const completed: ReviewFinding[] = [];
  const needsAttention: ReviewFinding[] = [];
  const optionalImprovement: ReviewFinding[] = [];

  const push = (finding: ReviewFinding) => {
    if (dismissed.has(finding.id)) return;
    if (finding.category === "completed") completed.push(finding);
    else if (finding.category === "needsAttention") needsAttention.push(finding);
    else optionalImprovement.push(finding);
  };

  if (doc.applicant.fullName.trim()) {
    push({
      id: "has-name",
      category: "completed",
      labelKey: "revHasName",
      sectionId: "header",
    });
  } else {
    push({
      id: "missing-name",
      category: "needsAttention",
      labelKey: "revMissingName",
      sectionId: "header",
    });
  }

  if (doc.applicant.email.trim()) {
    push({
      id: "has-contact",
      category: "completed",
      labelKey: "revHasContact",
      sectionId: "header",
    });
  } else {
    push({
      id: "missing-contact",
      category: "needsAttention",
      labelKey: "revMissingContact",
      sectionId: "header",
    });
  }

  if (doc.job.companyName.trim() && doc.job.targetJobTitle.trim()) {
    push({
      id: "has-job-meta",
      category: "completed",
      labelKey: "revHasJobMeta",
      sectionId: "job",
    });
  } else {
    push({
      id: "missing-job-meta",
      category: "needsAttention",
      labelKey: "revMissingJobMeta",
      sectionId: "job",
    });
  }

  if (unresolvedPlaceholders.length > 0) {
    push({
      id: "unresolved-placeholders",
      category: "needsAttention",
      labelKey: "revUnresolvedPlaceholders",
      sectionId: "opening",
    });
  }

  if (doc.job.companyName.trim() && !hasExactTerm(fullBody, doc.job.companyName.trim())) {
    push({
      id: "company-not-mentioned",
      category: "optionalImprovement",
      labelKey: "revCompanyNotMentioned",
      sectionId: "motivation",
    });
  }

  if (
    doc.job.targetJobTitle.trim() &&
    !hasExactTerm(fullBody, doc.job.targetJobTitle.trim())
  ) {
    push({
      id: "role-not-mentioned",
      category: "optionalImprovement",
      labelKey: "revRoleNotMentioned",
      sectionId: "opening",
    });
  }

  // Long paragraph check (> 120 words)
  for (const sec of enabledSections) {
    const secWords = sec.body.trim().split(/\s+/).filter(Boolean).length;
    if (secWords > 120) {
      push({
        id: `long-${sec.id}`,
        category: "optionalImprovement",
        labelKey: "revLongParagraph",
        sectionId: sec.id,
      });
      break;
    }
  }

  // Repeated sentence check
  const sentences = fullBody
    .split(/[.!?]+/)
    .map((s) => s.trim().toLowerCase())
    .filter((s) => s.length > 15);
  if (new Set(sentences).size < sentences.length) {
    push({
      id: "repeated-sentence",
      category: "needsAttention",
      labelKey: "revRepeatedSentence",
      sectionId: "experience",
    });
  }

  if (wordCount > 480) {
    push({
      id: "too-long",
      category: "optionalImprovement",
      labelKey: "revTooLong",
      sectionId: "experience",
    });
  } else if (wordCount >= 120) {
    push({ id: "good-length", category: "completed", labelKey: "revGoodLength" });
  }

  return {
    wordCount,
    charCount,
    paragraphCount,
    readingTimeMinutes,
    estimatedPages,
    unresolvedPlaceholders,
    completed,
    needsAttention,
    optionalImprovement,
  };
}

export function findPreviousCompanyReferences(
  doc: CoverLetterDocument,
  previousCompany: string,
  previousRole: string
): { sectionId: DocumentSectionId; matches: string[] }[] {
  const results: { sectionId: DocumentSectionId; matches: string[] }[] = [];
  for (const sec of doc.sections) {
    const matches: string[] = [];
    if (previousCompany.trim() && hasExactTerm(sec.body, previousCompany.trim())) {
      matches.push(previousCompany.trim());
    }
    if (previousRole.trim() && hasExactTerm(sec.body, previousRole.trim())) {
      matches.push(previousRole.trim());
    }
    if (matches.length > 0) {
      results.push({ sectionId: sec.id, matches });
    }
  }
  return results;
}
