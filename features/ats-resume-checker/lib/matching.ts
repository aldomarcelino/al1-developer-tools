import type {
  JobMatchResult,
  JobRequirement,
  MatchedRequirementItem,
  RequirementKind,
} from "./types.ts";

interface SkillDef {
  canonical: string;
  category: JobRequirement["category"];
  aliases: string[];
  /** Negative lookahead suffixes so e.g. "Java" does not match "JavaScript" */
  excludeFollowing?: RegExp;
}

const SKILL_DICTIONARY: SkillDef[] = [
  {
    canonical: "JavaScript",
    category: "technical",
    aliases: ["javascript", "js", "ecmascript"],
  },
  { canonical: "TypeScript", category: "technical", aliases: ["typescript", "ts"] },
  {
    canonical: "React",
    category: "technical",
    aliases: ["react", "react.js", "reactjs"],
    excludeFollowing: /^\s+native\b/i,
  },
  {
    canonical: "React Native",
    category: "technical",
    aliases: ["react native", "react-native"],
  },
  { canonical: "Next.js", category: "technical", aliases: ["next.js", "nextjs"] },
  {
    canonical: "Node.js",
    category: "technical",
    aliases: ["node.js", "nodejs", "node js"],
  },
  { canonical: "Python", category: "technical", aliases: ["python"] },
  {
    canonical: "Java",
    category: "technical",
    aliases: ["java"],
    excludeFollowing: /^(?:script|\s*script)\b/i,
  },
  { canonical: "Go", category: "technical", aliases: ["golang"] },
  { canonical: "C++", category: "technical", aliases: ["c++"] },
  { canonical: "C#", category: "technical", aliases: ["c#"] },
  { canonical: "PHP", category: "technical", aliases: ["php"] },
  { canonical: "Laravel", category: "technical", aliases: ["laravel"] },
  { canonical: "SQL", category: "technical", aliases: ["sql"] },
  { canonical: "PostgreSQL", category: "technical", aliases: ["postgresql", "postgres"] },
  { canonical: "MySQL", category: "technical", aliases: ["mysql"] },
  { canonical: "MongoDB", category: "technical", aliases: ["mongodb", "mongo"] },
  { canonical: "Redis", category: "technical", aliases: ["redis"] },
  { canonical: "GraphQL", category: "technical", aliases: ["graphql"] },
  {
    canonical: "REST API",
    category: "technical",
    aliases: ["rest api", "restful api", "restful"],
  },
  { canonical: "HTML", category: "technical", aliases: ["html", "html5"] },
  {
    canonical: "CSS",
    category: "technical",
    aliases: ["css", "css3", "tailwind css", "tailwindcss"],
  },
  { canonical: "Git", category: "tool", aliases: ["git", "github", "gitlab"] },
  { canonical: "Docker", category: "tool", aliases: ["docker", "containerization"] },
  { canonical: "Kubernetes", category: "tool", aliases: ["kubernetes", "k8s"] },
  { canonical: "AWS", category: "tool", aliases: ["aws", "amazon web services"] },
  {
    canonical: "Google Cloud",
    category: "tool",
    aliases: ["gcp", "google cloud", "google cloud platform"],
  },
  { canonical: "Azure", category: "tool", aliases: ["azure", "microsoft azure"] },
  {
    canonical: "CI/CD",
    category: "tool",
    aliases: ["ci/cd", "ci cd", "github actions", "jenkins"],
  },
  { canonical: "Figma", category: "tool", aliases: ["figma"] },
  {
    canonical: "UI/UX Design",
    category: "domain",
    aliases: ["ui/ux", "ux design", "ui design", "desain ui/ux"],
  },
  {
    canonical: "Microsoft Excel",
    category: "tool",
    aliases: ["excel", "microsoft excel", "ms excel"],
  },
  { canonical: "Tableau", category: "tool", aliases: ["tableau"] },
  { canonical: "Power BI", category: "tool", aliases: ["power bi", "powerbi"] },
  {
    canonical: "SEO",
    category: "domain",
    aliases: ["seo", "search engine optimization", "optimasi mesin pencari"],
  },
  {
    canonical: "Digital Marketing",
    category: "domain",
    aliases: ["digital marketing", "pemasaran digital"],
  },
  {
    canonical: "Data Analysis",
    category: "domain",
    aliases: ["data analysis", "data analytics", "analisis data"],
  },
  {
    canonical: "Machine Learning",
    category: "domain",
    aliases: ["machine learning", "ml"],
  },
  {
    canonical: "Project Management",
    category: "domain",
    aliases: ["project management", "manajemen proyek"],
  },
  {
    canonical: "Agile / Scrum",
    category: "domain",
    aliases: ["agile", "scrum", "kanban"],
  },
  {
    canonical: "Communication",
    category: "soft",
    aliases: ["communication", "komunikasi"],
  },
  { canonical: "Leadership", category: "soft", aliases: ["leadership", "kepemimpinan"] },
  {
    canonical: "Teamwork",
    category: "soft",
    aliases: ["teamwork", "collaboration", "kerja sama tim", "kolaborasi"],
  },
  {
    canonical: "Problem Solving",
    category: "soft",
    aliases: ["problem solving", "pemecahan masalah"],
  },
  {
    canonical: "Bachelor's Degree",
    category: "education",
    aliases: ["bachelor", "bachelor's degree", "s1", "sarjana", "undergraduate"],
  },
  {
    canonical: "Master's Degree",
    category: "education",
    aliases: ["master's degree", "s2", "magister"],
  },
  { canonical: "AWS Certified", category: "certification", aliases: ["aws certified"] },
  {
    canonical: "PMP",
    category: "certification",
    aliases: ["pmp", "project management professional"],
  },
];

function escapeRegex(s: string): string {
  return s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

function findAliasMatch(
  haystack: string,
  alias: string,
  excludeFollowing?: RegExp
): { matched: boolean; index: number } {
  const escaped = escapeRegex(alias);
  // Word/token boundary that handles C++, C#, .js
  const pattern = new RegExp(`(?<![a-z0-9])${escaped}(?![a-z0-9])`, "gi");
  let m: RegExpExecArray | null;
  while ((m = pattern.exec(haystack)) !== null) {
    if (excludeFollowing) {
      const rest = haystack.slice(m.index + m[0].length);
      if (excludeFollowing.test(rest)) {
        continue;
      }
    }
    return { matched: true, index: m.index };
  }
  return { matched: false, index: -1 };
}

const REQUIRED_CUE_RE =
  /\b(?:required|must\s+have|requirements|qualifications|minimum\s+qualifications|wajib|persyaratan|kualifikasi\s+wajib|harus)\b/i;
const PREFERRED_CUE_RE =
  /\b(?:preferred|nice\s+to\s+have|bonus|plus|good\s+to\s+have|nilai\s+tambah|diutamakan|lebih\s+disukai)\b/i;

export function extractJobRequirements(jobDescription: string): JobRequirement[] {
  const lines = jobDescription.split(/\r?\n/);
  let currentKind: RequirementKind = "general";
  const found = new Map<string, JobRequirement>();

  for (const line of lines) {
    const trimmed = line.trim();
    if (!trimmed) continue;

    if (PREFERRED_CUE_RE.test(trimmed)) {
      currentKind = "preferred";
    } else if (REQUIRED_CUE_RE.test(trimmed)) {
      currentKind = "required";
    }

    for (const def of SKILL_DICTIONARY) {
      for (const alias of def.aliases) {
        const res = findAliasMatch(trimmed, alias, def.excludeFollowing);
        if (res.matched) {
          const existing = found.get(def.canonical);
          const nextKind: RequirementKind =
            existing?.kind === "required" || currentKind === "required"
              ? "required"
              : existing?.kind === "preferred" || currentKind === "preferred"
                ? "preferred"
                : "general";
          found.set(def.canonical, {
            id: `req_${def.canonical.toLowerCase().replace(/[^a-z0-9]+/g, "_")}`,
            term: def.canonical,
            canonical: def.canonical,
            kind: nextKind,
            category: def.category,
          });
          break;
        }
      }
    }
  }

  return [...found.values()];
}

function extractExcerpt(text: string, index: number, radius = 55): string {
  const start = Math.max(0, index - radius);
  const end = Math.min(text.length, index + radius);
  const snippet = text.slice(start, end).replace(/\s+/g, " ").trim();
  return `${start > 0 ? "..." : ""}${snippet}${end < text.length ? "..." : ""}`;
}

export function matchResumeToJob(
  resumeText: string,
  jobDescription: string,
  targetTitle?: string,
  companyName?: string
): JobMatchResult {
  const cleanJd = jobDescription.trim();
  if (cleanJd.length < 40) {
    return {
      available: false,
      reasonIfUnavailable:
        "Job description is too short to extract reliable requirements (minimum 40 characters).",
      reasonIfUnavailableId:
        "Deskripsi lowongan terlalu singkat untuk mengekstrak persyaratan yang andal (minimal 40 karakter).",
      targetTitle,
      companyName,
      totalRequirements: 0,
      matched: [],
      partial: [],
      missing: [],
      unverified: [],
      requiredCoverage: null,
      preferredCoverage: null,
      overallMatchScore: null,
    };
  }

  const requirements = extractJobRequirements(cleanJd);
  if (requirements.length < 2) {
    return {
      available: false,
      reasonIfUnavailable:
        "Too few recognizable skills or qualifications were detected in this job description to compute a reliable match score.",
      reasonIfUnavailableId:
        "Terlalu sedikit keahlian atau kualifikasi yang dikenali dalam deskripsi lowongan ini untuk menghitung skor kecocokan yang andal.",
      targetTitle,
      companyName,
      totalRequirements: requirements.length,
      matched: [],
      partial: [],
      missing: [],
      unverified: [],
      requiredCoverage: null,
      preferredCoverage: null,
      overallMatchScore: null,
    };
  }

  const matched: MatchedRequirementItem[] = [];
  const partial: MatchedRequirementItem[] = [];
  const missing: MatchedRequirementItem[] = [];
  const unverified: MatchedRequirementItem[] = [];

  for (const req of requirements) {
    const def = SKILL_DICTIONARY.find((d) => d.canonical === req.canonical);
    const aliases = def?.aliases ?? [req.term.toLowerCase()];
    let hitIndex = -1;
    const hitTokens: string[] = [];

    for (const alias of aliases) {
      const m = findAliasMatch(resumeText, alias, def?.excludeFollowing);
      if (m.matched) {
        if (hitIndex === -1) hitIndex = m.index;
        hitTokens.push(alias);
      }
    }

    if (hitTokens.length > 0) {
      matched.push({
        requirement: req,
        status: "matched",
        matchedTokens: [...new Set(hitTokens)],
        excerpt: extractExcerpt(resumeText, hitIndex),
      });
    } else if (req.category === "experience" || req.category === "soft") {
      unverified.push({
        requirement: req,
        status: "unverified",
        matchedTokens: [],
      });
    } else {
      missing.push({
        requirement: req,
        status: "missing",
        matchedTokens: [],
      });
    }
  }

  const reqItems = requirements.filter((r) => r.kind === "required");
  const prefItems = requirements.filter((r) => r.kind === "preferred");

  const matchedIds = new Set(matched.map((m) => m.requirement.id));
  const requiredCoverage =
    reqItems.length > 0
      ? Math.round(
          (reqItems.filter((r) => matchedIds.has(r.id)).length / reqItems.length) * 100
        )
      : null;
  const preferredCoverage =
    prefItems.length > 0
      ? Math.round(
          (prefItems.filter((r) => matchedIds.has(r.id)).length / prefItems.length) * 100
        )
      : null;

  // Weight required requirements 2x over general/preferred
  let weightedTotal = 0;
  let weightedHit = 0;
  for (const req of requirements) {
    const w = req.kind === "required" ? 2 : 1;
    weightedTotal += w;
    if (matchedIds.has(req.id)) weightedHit += w;
  }
  const overallMatchScore =
    weightedTotal > 0 ? Math.round((weightedHit / weightedTotal) * 100) : null;

  return {
    available: true,
    targetTitle,
    companyName,
    totalRequirements: requirements.length,
    matched,
    partial,
    missing,
    unverified,
    requiredCoverage,
    preferredCoverage,
    overallMatchScore,
  };
}
