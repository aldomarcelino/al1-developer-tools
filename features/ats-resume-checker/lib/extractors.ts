import type {
  ContactInfo,
  ExtractedResumeData,
  ParsedResume,
  ResumeSection,
  SectionKind,
} from "./types.ts";

const SECTION_HEADING_PATTERNS: Array<{ kind: SectionKind; pattern: RegExp }> = [
  {
    kind: "summary",
    pattern:
      /^(?:professional\s+summary|career\s+summary|summary|profile|about\s+me|objective|ringkasan|profil|tentang\s+saya|objektif)$/i,
  },
  {
    kind: "experience",
    pattern:
      /^(?:work\s+experience|professional\s+experience|experience|employment\s+history|career\s+history|internship\s+experience|internships|pengalaman\s+kerja|riwayat\s+pekerjaan|pengalaman\s+profesional|pengalaman\s+magang|pengalaman)$/i,
  },
  {
    kind: "education",
    pattern:
      /^(?:education|academic\s+background|educational\s+background|pendidikan|riwayat\s+pendidikan|latar\s+belakang\s+pendidikan)$/i,
  },
  {
    kind: "skills",
    pattern:
      /^(?:skills|technical\s+skills|core\s+competencies|competencies|tools\s*&?\s*technologies|keahlian|keterampilan|kemampuan|kompetensi)$/i,
  },
  {
    kind: "projects",
    pattern:
      /^(?:projects|key\s+projects|personal\s+projects|selected\s+projects|proyek|portofolio|daftar\s+proyek)$/i,
  },
  {
    kind: "certifications",
    pattern:
      /^(?:certifications|certificates|licenses\s*&?\s*certifications|licenses|sertifikasi|sertifikat|lisensi)$/i,
  },
  {
    kind: "organizations",
    pattern:
      /^(?:organizations|leadership|volunteer|volunteering|extracurricular|organisasi|pengalaman\s+organisasi|kepanitiaan|sukarelawan)$/i,
  },
  {
    kind: "achievements",
    pattern:
      /^(?:achievements|awards|honors|accomplishments|prestasi|penghargaan|pencapaian)$/i,
  },
  {
    kind: "languages",
    pattern: /^(?:languages|bahasa|kemampuan\s+bahasa)$/i,
  },
];

function classifyHeading(line: string): SectionKind | null {
  const cleaned = line
    .replace(/^[\d.\-*•]+\s*/, "")
    .replace(/[:|\u2014–-]+$/, "")
    .trim();
  if (!cleaned || cleaned.length > 48 || cleaned.split(/\s+/).length > 5) {
    return null;
  }
  for (const { kind, pattern } of SECTION_HEADING_PATTERNS) {
    if (pattern.test(cleaned)) return kind;
  }
  return null;
}

export function extractContactInfo(text: string): ContactInfo {
  const emails = [
    ...new Set(text.match(/[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}/g) ?? []),
  ];

  const rawPhones =
    text.match(/(?:\+?\d{1,3}[\s.-]?)?(?:\(?\d{2,4}\)?[\s.-]?)\d{3,4}[\s.-]?\d{3,5}/g) ??
    [];
  const phones = [
    ...new Set(
      rawPhones
        .map((p) => p.trim())
        .filter((p) => {
          const digits = p.replace(/\D/g, "");
          // Avoid matching year ranges like 2021 - 2024
          return (
            digits.length >= 8 && digits.length <= 15 && !/^(19|20)\d{2}/.test(digits)
          );
        })
    ),
  ];

  const urls = [
    ...new Set(
      text.match(
        /(?:https?:\/\/)?(?:www\.)?(?:linkedin\.com\/in\/[a-zA-Z0-9_-]+|github\.com\/[a-zA-Z0-9_.-]+|[a-zA-Z0-9-]+\.[a-zA-Z]{2,}(?:\/[^\s,)]*)?)/gi
      ) ?? []
    ),
  ];

  const linkedinUrls = urls.filter((u) => /linkedin\.com/i.test(u));
  const githubUrls = urls.filter((u) => /github\.com/i.test(u));
  const portfolioUrls = urls.filter(
    (u) =>
      !/linkedin\.com|github\.com|gmail\.com|yahoo\.com|outlook\.com|hotmail\.com/i.test(
        u
      ) && !emails.some((e) => e.toLowerCase().includes(u.toLowerCase()))
  );

  return {
    emails,
    phones,
    linkedinUrls,
    githubUrls,
    portfolioUrls,
  };
}

const WEAK_PHRASING_RE =
  /^(?:responsible\s+for|helped\s+with|worked\s+on|assisted\s+with|duties\s+included|bertanggung\s+jawab\s+atas|membantu\s+dalam|mengerjakan)\b/i;

const QUANTIFIED_RE =
  /(?:\d+(?:[.,]\d+)?\s*%|\$\s*\d+|Rp\s*\d+|\b\d+\s*(?:\+|users|customers|clients|members|people|engineers|products|features|teams|services|projects|minutes|hours|days|weeks|months|pengguna|klien|anggota|orang|produk|fitur|tim|layanan|proyek|menit|jam|hari)\b|\b(?:from|dari)\s+\d+.*\b(?:to|menjadi|ke)\s+\d+)/i;

const DATE_EXPR_RE =
  /\b(?:(?:Jan|Feb|Mar|Apr|May|Mei|Jun|Jul|Aug|Agu|Sep|Oct|Okt|Nov|Dec|Des)[a-z]*\.?\s+\d{4}|\d{1,2}\/\d{4}|(?:19|20)\d{2}\s*[-–\u2014]\s*(?:(?:19|20)\d{2}|Present|Current|Now|Sekarang|Saat ini))\b/gi;

export function extractResumeData(parsed: ParsedResume): ExtractedResumeData {
  const lines = parsed.lines.map((l) => l.text);
  const sections: ResumeSection[] = [];
  let current: ResumeSection | null = null;

  lines.forEach((line, idx) => {
    const kind = classifyHeading(line);
    if (kind) {
      if (current) {
        current.endLine = idx - 1;
        current.content = lines.slice(current.startLine + 1, idx).join("\n");
        sections.push(current);
      }
      current = {
        id: `sec_${sections.length}_${kind}`,
        kind,
        heading: line,
        startLine: idx,
        endLine: idx,
        content: "",
      };
    }
  });

  if (current) {
    const last = current as ResumeSection;
    last.endLine = lines.length - 1;
    last.content = lines.slice(last.startLine + 1).join("\n");
    sections.push(last);
  }

  const bullets = lines
    .filter((l) => /^[-•*▪◦‣]\s+/.test(l) || /^\d+\.\s+/.test(l))
    .map((l) => l.replace(/^([-•*▪◦‣]|\d+\.)\s+/, "").trim())
    .filter((l) => l.length > 3);

  const quantifiedBullets = bullets.filter((b) => QUANTIFIED_RE.test(b));
  const weakBullets = bullets.filter((b) => WEAK_PHRASING_RE.test(b));

  const dateExpressions = [...new Set(parsed.rawText.match(DATE_EXPR_RE) ?? [])];
  const wordCount = parsed.rawText
    ? parsed.rawText.split(/\s+/).filter(Boolean).length
    : 0;

  const hasEdu = sections.some((s) => s.kind === "education");
  const hasProjectsOrOrg = sections.some(
    (s) => s.kind === "projects" || s.kind === "organizations"
  );
  const hasExp = sections.some((s) => s.kind === "experience");
  const isLikelyEarlyCareer =
    (hasEdu && !hasExp) ||
    (hasEdu && hasProjectsOrOrg && dateExpressions.length <= 2) ||
    /\b(?:fresh\s+graduate|student|mahasiswa|intern|magang|undergraduate|sarjana)\b/i.test(
      parsed.rawText
    );

  return {
    sections,
    contact: extractContactInfo(parsed.rawText),
    bullets,
    dateExpressions,
    quantifiedBullets,
    weakBullets,
    wordCount,
    isLikelyEarlyCareer,
  };
}
