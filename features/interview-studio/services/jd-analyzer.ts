import type {
  InterviewProject,
  JDExtraction,
  QuestionItem,
  RoleCategory,
} from "../types";

const TECH_KEYWORDS = [
  "react",
  "next.js",
  "typescript",
  "javascript",
  "html",
  "css",
  "node.js",
  "python",
  "java",
  "go",
  "sql",
  "postgresql",
  "mysql",
  "mongodb",
  "redis",
  "docker",
  "kubernetes",
  "aws",
  "gcp",
  "azure",
  "graphql",
  "rest api",
  "figma",
  "design system",
  "accessibility",
  "wcag",
  "git",
  "ci/cd",
  "testing",
  "jest",
  "playwright",
  "cypress",
  "tableau",
  "power bi",
  "excel",
  "seo",
  "sem",
  "crm",
  "salesforce",
  "hubspot",
  "ga4",
  "a/b testing",
  "agile",
  "scrum",
  "jira",
];

const SKILL_KEYWORDS = [
  "problem solving",
  "data analysis",
  "project management",
  "product strategy",
  "roadmap",
  "user research",
  "usability testing",
  "wireframing",
  "prototyping",
  "financial modeling",
  "budgeting",
  "reconciliation",
  "forecasting",
  "recruitment",
  "onboarding",
  "employee relations",
  "customer support",
  "ticketing",
  "sla",
  "pipeline management",
  "negotiation",
  "copywriting",
  "content strategy",
  "process improvement",
  "sop",
  "vendor management",
  "analisis data",
  "manajemen proyek",
  "riset pengguna",
  "negosiasi",
  "pembukuan",
  "rekrutmen",
  "pelayanan pelanggan",
];

const LEADERSHIP_TERMS = [
  "lead",
  "mentor",
  "coach",
  "ownership",
  "manage",
  "cross-functional",
  "stakeholder",
  "initiative",
  "strategy",
  "memimpin",
  "membimbing",
  "lintas tim",
  "inisiatif",
];

const COMMUNICATION_TERMS = [
  "communicate",
  "presentation",
  "collaborate",
  "documentation",
  "negotiate",
  "align",
  "facilitate",
  "storytelling",
  "komunikasi",
  "presentasi",
  "kolaborasi",
  "dokumentasi",
];

const ROLE_SIGNAL_MAP: Array<[RoleCategory, RegExp]> = [
  [
    "frontend",
    /\b(frontend|front-end|react|next\.js|vue|angular|css|html|ui developer)\b/i,
  ],
  [
    "backend",
    /\b(backend|back-end|api|microservices|database|sql|node\.js|golang|java|distributed)\b/i,
  ],
  [
    "software_engineering",
    /\b(software engineer|full[- ]?stack|developer|programmer|engineering)\b/i,
  ],
  [
    "ui_ux",
    /\b(ui\/ux|ux|ui designer|product designer|figma|usability|wireframe|design system)\b/i,
  ],
  [
    "product_management",
    /\b(product manager|product owner|prd|roadmap|backlog|prioritization)\b/i,
  ],
  [
    "data_analysis",
    /\b(data analyst|business intelligence|tableau|power bi|analytics|dashboard|a\/b test)\b/i,
  ],
  ["marketing", /\b(marketing|seo|sem|campaign|brand|social media|growth|content)\b/i],
  [
    "sales",
    /\b(sales|account executive|business development|pipeline|quota|b2b|prospect)\b/i,
  ],
  [
    "finance",
    /\b(finance|accounting|akuntansi|keuangan|audit|tax|pajak|budget|reconciliation)\b/i,
  ],
  [
    "hr",
    /\b(human resources|hr|recruiter|talent acquisition|people ops|onboarding|rekrutmen)\b/i,
  ],
  [
    "customer_service",
    /\b(customer service|customer support|cs|helpdesk|zendesk|ticket|sla)\b/i,
  ],
  [
    "operations",
    /\b(operations|operasional|supply chain|logistics|sop|workflow|vendor)\b/i,
  ],
  [
    "admin",
    /\b(admin|administration|administrasi|executive assistant|scheduling|office)\b/i,
  ],
  [
    "internship",
    /\b(intern|internship|magang|fresh graduate|trainee|management trainee)\b/i,
  ],
];

export function analyzeJobDescription(text: string, jobTitle = ""): JDExtraction {
  const combined = `${jobTitle}\n${text}`.trim();
  const lower = combined.toLowerCase();

  const technicalKeywords = TECH_KEYWORDS.filter((kw) => lower.includes(kw));
  const skills = SKILL_KEYWORDS.filter((kw) => lower.includes(kw));
  const leadershipTerms = LEADERSHIP_TERMS.filter((kw) => lower.includes(kw));
  const communicationTerms = COMMUNICATION_TERMS.filter((kw) => lower.includes(kw));

  const experienceSignals: string[] = [];
  const expMatches = combined.match(
    /(\d+\+?\s*(?:years?|yrs?|tahun)\s*(?:of\s*)?(?:experience|pengalaman)?|fresh graduate|entry[- ]level|internship|magang|senior|junior|lead)/gi
  );
  if (expMatches) {
    for (const m of expMatches) {
      const clean = m.trim();
      if (!experienceSignals.some((s) => s.toLowerCase() === clean.toLowerCase())) {
        experienceSignals.push(clean);
      }
      if (experienceSignals.length >= 6) break;
    }
  }

  const responsibilities: string[] = [];
  for (const rawLine of text.split(/\r?\n/)) {
    const line = rawLine.replace(/^[-*•\d.)\s]+/, "").trim();
    if (line.length >= 20 && line.length <= 160) {
      responsibilities.push(line);
      if (responsibilities.length >= 6) break;
    }
  }

  const detectedRoles: RoleCategory[] = [];
  for (const [role, regex] of ROLE_SIGNAL_MAP) {
    if (regex.test(combined) && !detectedRoles.includes(role)) {
      detectedRoles.push(role);
    }
  }

  return {
    skills,
    technicalKeywords,
    responsibilities,
    experienceSignals,
    leadershipTerms,
    communicationTerms,
    detectedRoles,
  };
}

export function scoreQuestionRelevance(
  question: QuestionItem,
  project: InterviewProject
): number {
  let score = 0;
  const { jdExtraction, experienceLevel, interviewType } = project;

  if (jdExtraction.detectedRoles.includes(question.category)) {
    score += 5;
  }
  if (question.levels.includes(experienceLevel)) {
    score += 2;
  }
  if (interviewType === "hr_screening" && question.category === "general") score += 4;
  if (interviewType === "behavioral" && question.category === "behavioral") score += 4;
  if (
    interviewType === "technical" &&
    ["software_engineering", "frontend", "backend", "ui_ux", "data_analysis"].includes(
      question.category
    )
  ) {
    score += 4;
  }
  if (
    (interviewType === "leadership" || interviewType === "hiring_manager") &&
    question.competencies.includes("leadership")
  ) {
    score += 3;
  }

  const qText = `${question.text.en} ${question.text.id}`.toLowerCase();
  for (const kw of jdExtraction.technicalKeywords) {
    if (qText.includes(kw)) score += 2;
  }
  for (const sk of jdExtraction.skills) {
    if (qText.includes(sk)) score += 2;
  }
  if (
    jdExtraction.leadershipTerms.length > 0 &&
    question.competencies.includes("leadership")
  ) {
    score += 1;
  }
  if (
    jdExtraction.communicationTerms.length > 0 &&
    question.competencies.includes("communication")
  ) {
    score += 1;
  }

  return score;
}

export function recommendQuestions(
  allQuestions: QuestionItem[],
  project: InterviewProject,
  limit = 12
): QuestionItem[] {
  return [...allQuestions]
    .map((q) => ({ q, score: scoreQuestionRelevance(q, project) }))
    .filter((entry) => entry.score > 2)
    .sort((a, b) => b.score - a.score)
    .slice(0, limit)
    .map((entry) => entry.q);
}
