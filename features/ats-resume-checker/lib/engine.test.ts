import assert from "node:assert/strict";
import test from "node:test";
import { tools } from "../../../config/tools.ts";
import { toolIcons } from "../../../components/cummon/tool-icons.ts";
import { toolGuides } from "../../../lib/seo/tool-guides.ts";
import { toolSeo } from "../../../lib/seo/tool-metadata.ts";
import { analyzeResume, compareAnalyses } from "./engine.ts";
import { matchResumeToJob } from "./matching.ts";
import { parsePlainText, validateResumeFile } from "./parsers.ts";
import { generateAnalysisPdfReport } from "./reports.ts";
import type { ParsedResume } from "./types.ts";

const EXPERIENCED_EN_RESUME = `
Alex Rivera
alex.rivera@example.com | +1 415 555 0192 | linkedin.com/in/alexrivera | github.com/alexrivera

Professional Summary
Senior Frontend Engineer with 6 years of experience building React and TypeScript web applications.

Work Experience
Senior Software Engineer, Acme Corp (Jan 2022 - Present)
- Improved checkout page load speed by 38% using React and TypeScript code splitting.
- Led a team of 5 engineers to ship a design system used across 12 products.

Software Engineer, Beta Studio (2019 - 2021)
- Built REST API integrations with Node.js and PostgreSQL.

Education
B.S. in Computer Science, State University (2015 - 2019)

Skills
JavaScript, TypeScript, React, Next.js, Node.js, PostgreSQL, Docker, Git
`;

const INDONESIAN_FRESH_GRAD = `
Budi Santoso
budi.santoso@example.co.id | +62 812 3456 7890 | linkedin.com/in/budisantoso

Profil
Lulusan baru Teknik Informatika yang antusias di bidang pengembangan web.

Pendidikan
S1 Teknik Informatika, Universitas Nusantara (2022 - 2026)

Proyek
Aplikasi Manajemen Tugas (2025 - 2026)
- Mengembangkan aplikasi web menggunakan React dan Tailwind CSS untuk 120 pengguna aktif.

Pengalaman Organisasi
Himpunan Mahasiswa Informatika (2023 - 2024)
- Bertanggung jawab atas dokumentasi acara seminar tahunan.

Keahlian
JavaScript, React, HTML, CSS, Git, Manajemen Proyek
`;

test("validates supported and unsupported resume file formats", () => {
  assert.equal(validateResumeFile({ name: "cv.pdf", size: 1024 }).valid, true);
  assert.equal(validateResumeFile({ name: "cv.docx", size: 1024 }).valid, true);
  assert.equal(validateResumeFile({ name: "cv.txt", size: 1024 }).valid, true);
  assert.equal(validateResumeFile({ name: "empty.pdf", size: 0 }).valid, false);
  assert.equal(validateResumeFile({ name: "photo.png", size: 1024 }).valid, false);
});

test("deterministic scoring works for English and Indonesian resumes including fresh graduates", () => {
  const enParsed = parsePlainText(EXPERIENCED_EN_RESUME, "alex.txt");
  const enRes1 = analyzeResume(enParsed);
  const enRes2 = analyzeResume(enParsed);

  assert.equal(enRes1.atsScore, enRes2.atsScore);
  assert.ok(enRes1.atsScore !== null && enRes1.atsScore >= 85);
  assert.equal(enRes1.coveragePercent, 100);
  assert.equal(enRes1.qualityInsights.quantifiedCount, 2);

  // Fresh graduate without Work Experience section should not be penalized if Projects/Org + Education exist
  const idParsed = parsePlainText(INDONESIAN_FRESH_GRAD, "budi-id.txt");
  const idRes = analyzeResume(idParsed);
  assert.ok(idRes.atsScore !== null && idRes.atsScore >= 85);
  assert.equal(idRes.extracted.isLikelyEarlyCareer, true);
  assert.ok(idRes.extracted.weakBullets.length >= 1);
});

test("scanned or empty PDF marks checks unavailable instead of assigning misleading low score", () => {
  const scanned: ParsedResume = {
    sourceType: "pdf",
    fileName: "scanned-cv.pdf",
    fileSize: 450000,
    pageCount: 2,
    rawText: "",
    lines: [],
    layoutSignals: {
      hasMultiColumnRisk: false,
      multiColumnPages: [],
      hasTables: false,
      tableCount: 0,
      hasTextBoxes: false,
      hasImages: true,
      imageCount: 2,
      hasHeaderFooterContent: false,
      isLikelyScannedPdf: true,
      unusualGlyphRatio: 0,
      hasDecorativeSymbols: false,
    },
    extractionStatus: "scanned_or_empty",
    warnings: [],
  };

  const res = analyzeResume(scanned);
  assert.equal(res.atsScore, null);
  assert.equal(res.atsBand, "unavailable");
  assert.equal(res.coveragePercent, 0);
  assert.ok(res.findings.some((f) => f.severity === "unavailable"));
});

test("detects formatting risks like tables, textboxes, and multi-column layouts", () => {
  const base = parsePlainText(EXPERIENCED_EN_RESUME, "formatted.docx");
  base.sourceType = "docx";
  base.layoutSignals.hasTables = true;
  base.layoutSignals.tableCount = 2;
  base.layoutSignals.hasTextBoxes = true;
  base.layoutSignals.hasMultiColumnRisk = true;
  base.layoutSignals.multiColumnPages = [1];

  const res = analyzeResume(base);
  assert.ok(res.findings.some((f) => f.id === "fmt_tables"));
  assert.ok(res.findings.some((f) => f.id === "fmt_textboxes"));
  assert.ok(res.findings.some((f) => f.id === "ext_multicolumn"));
  assert.ok(res.atsScore !== null && res.atsScore < 90);
});

test("job matching normalizes aliases and avoids false substring matches", () => {
  const jd = `
    Required Qualifications:
    - Strong experience with Java, React Native, and SQL.
    - Proficiency in TypeScript and Docker.
    Preferred:
    - Experience with Kubernetes and Project Management.
  `;

  // EXPERIENCED_EN_RESUME has JavaScript (not Java), React (not React Native), PostgreSQL (not standalone SQL)
  const match = matchResumeToJob(EXPERIENCED_EN_RESUME, jd, "Backend Engineer");
  assert.equal(match.available, true);

  const matchedNames = new Set(match.matched.map((m) => m.requirement.canonical));
  const missingNames = new Set(match.missing.map((m) => m.requirement.canonical));

  assert.ok(matchedNames.has("TypeScript"));
  assert.ok(matchedNames.has("Docker"));
  assert.ok(missingNames.has("Java"), "JavaScript must NOT match Java");
  assert.ok(missingNames.has("React Native"), "React must NOT match React Native");
  assert.ok(missingNames.has("SQL"), "PostgreSQL must NOT automatically satisfy SQL");

  // Short JD should return unavailable
  const shortMatch = matchResumeToJob(EXPERIENCED_EN_RESUME, "Looking for dev");
  assert.equal(shortMatch.available, false);
});

test("resume comparison tracks score delta and resolved issues", () => {
  const missingContact = parsePlainText("Experience\n- Built apps with React.\nEducation\n- B.S. CS\nSkills\n- React", "v1.txt");
  const withContact = parsePlainText(EXPERIENCED_EN_RESUME, "v2.txt");

  const r1 = analyzeResume(missingContact);
  const r2 = analyzeResume(withContact);
  const cmp = compareAnalyses(r1, r2);

  assert.ok(cmp.scoreDelta !== null && cmp.scoreDelta > 0);
  assert.ok(cmp.resolvedFindings.some((f) => f.id === "cnt_missing"));
});

test("generates downloadable PDF diagnostic report", async () => {
  const parsed = parsePlainText(EXPERIENCED_EN_RESUME, "alex.txt");
  const res = analyzeResume(parsed, {
    jobDescription: "Required: TypeScript, React, Docker, Kubernetes",
  });
  const pdfBlob = await generateAnalysisPdfReport(res, "en");
  assert.ok(pdfBlob.size > 500);
  assert.equal(pdfBlob.type, "application/pdf");
});

test("ats-resume-checker is registered with unique icon, SEO metadata, and guide without em-dashes", () => {
  const entry = tools.find((t) => t.slug === "ats-resume-checker");
  assert.ok(entry);
  assert.equal(entry.status, "available");
  assert.ok(toolIcons[entry.icon]);

  const seo = toolSeo["ats-resume-checker"];
  assert.ok(seo.title.length > 0);
  assert.ok(!seo.title.includes("—") && !seo.description.includes("—") && !seo.note.includes("—"));

  const guide = toolGuides["ats-resume-checker"];
  assert.equal(guide.steps.length, 3);
  assert.ok(!guide.steps.some((s) => s.includes("—")));
});
