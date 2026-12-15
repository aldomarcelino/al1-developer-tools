import { PDFDocument, StandardFonts, rgb } from "pdf-lib";
import { BRAND_COLORS } from "@/lib/brand-colors";
import { FRAMEWORK_SECTIONS } from "../constants";
import type { InterviewProject, QuestionItem } from "../types";

function hexToRgb(hex: string) {
  const clean = hex.replace("#", "");
  const r = parseInt(clean.slice(0, 2), 16) / 255;
  const g = parseInt(clean.slice(2, 4), 16) / 255;
  const b = parseInt(clean.slice(4, 6), 16) / 255;
  return rgb(r, g, b);
}

function asciiSafe(text: string): string {
  // Standard pdf-lib Helvetica supports WinAnsi; normalize common punctuation safely
  return text
    .replace(/[\u2018\u2019]/g, "'")
    .replace(/[\u201C\u201D]/g, '"')
    .replace(/[\u2013\u2014]/g, "-")
    .replace(/\u2022/g, "*")
    .replace(/[^\x20-\x7E\xA0-\xFF\n]/g, " ");
}

function wrapLines(text: string, maxChars: number): string[] {
  const lines: string[] = [];
  for (const para of asciiSafe(text).split(/\r?\n/)) {
    const words = para.trim().split(/\s+/).filter(Boolean);
    if (words.length === 0) {
      lines.push("");
      continue;
    }
    let current = "";
    for (const w of words) {
      if ((current + " " + w).trim().length > maxChars) {
        if (current) lines.push(current);
        current = w;
      } else {
        current = current ? `${current} ${w}` : w;
      }
    }
    if (current) lines.push(current);
  }
  return lines;
}

export async function generatePreparationPackPdf(
  project: InterviewProject,
  questionsById: Map<string, QuestionItem>,
  mode: "full" | "cheatsheet"
): Promise<Blob> {
  const doc = await PDFDocument.create();
  const fontRegular = await doc.embedFont(StandardFonts.Helvetica);
  const fontBold = await doc.embedFont(StandardFonts.HelveticaBold);

  const ink = hexToRgb(BRAND_COLORS.ink);
  const orange = hexToRgb(BRAND_COLORS.orange);
  const muted = hexToRgb(BRAND_COLORS.muted);

  const pageWidth = 595;
  const pageHeight = 842;
  const margin = 46;
  const maxChars = 84;

  let page = doc.addPage([pageWidth, pageHeight]);
  let y = pageHeight - margin;

  const ensureSpace = (needed = 24) => {
    if (y - needed < margin) {
      page = doc.addPage([pageWidth, pageHeight]);
      y = pageHeight - margin;
    }
  };

  const drawHeading = (text: string, size = 13) => {
    ensureSpace(size + 18);
    y -= 6;
    page.drawText(asciiSafe(text), {
      x: margin,
      y,
      size,
      font: fontBold,
      color: ink,
    });
    y -= 6;
    page.drawLine({
      start: { x: margin, y },
      end: { x: pageWidth - margin, y },
      thickness: 1,
      color: orange,
    });
    y -= 14;
  };

  const drawBody = (text: string, size = 9.5, isMuted = false) => {
    for (const line of wrapLines(text, maxChars)) {
      ensureSpace(size + 6);
      if (line) {
        page.drawText(line, {
          x: margin,
          y,
          size,
          font: fontRegular,
          color: isMuted ? muted : ink,
        });
      }
      y -= size + 4;
    }
  };

  // Title Header
  page.drawText(
    asciiSafe(
      mode === "cheatsheet"
        ? `INTERVIEW CHEAT SHEET: ${project.companyName || "Target Company"}`
        : `INTERVIEW PREPARATION PACK: ${project.companyName || "Target Company"}`
    ),
    { x: margin, y, size: 16, font: fontBold, color: ink }
  );
  y -= 18;
  drawBody(
    `Role: ${project.jobTitle || "-"} | Format: ${project.interviewFormat} | Date: ${project.interviewDateTime || "TBD"}`,
    10,
    true
  );

  // Research Summary
  drawHeading("1. Company & Role Highlights");
  const researchLines = [
    project.research.products ? `Products: ${project.research.products}` : "",
    project.research.mission ? `Mission: ${project.research.mission}` : "",
    project.research.whyInterest
      ? `Why this company: ${project.research.whyInterest}`
      : "",
    project.research.whyContribution
      ? `Value I bring: ${project.research.whyContribution}`
      : "",
  ].filter(Boolean);
  drawBody(
    researchLines.length > 0
      ? researchLines.join("\n")
      : "No company research notes added yet."
  );

  // Prepared Answers
  drawHeading("2. Prepared Answers");
  const drafts = Object.values(project.answers).filter((a) =>
    Object.values(a.sections).some((v) => v.trim())
  );
  const limitedDrafts = mode === "cheatsheet" ? drafts.slice(0, 4) : drafts;
  if (limitedDrafts.length === 0) {
    drawBody("No prepared answers yet.", 9.5, true);
  } else {
    for (const draft of limitedDrafts) {
      const q = questionsById.get(draft.questionId);
      const qTitle = q ? q.text[project.language] : draft.questionId;
      ensureSpace(32);
      page.drawText(asciiSafe(`Q: ${qTitle}`).slice(0, 90), {
        x: margin,
        y,
        size: 10.5,
        font: fontBold,
        color: ink,
      });
      y -= 14;
      const keys = FRAMEWORK_SECTIONS[draft.framework];
      const text = keys
        .map((k) => (draft.sections[k] ? `${k.toUpperCase()}: ${draft.sections[k]}` : ""))
        .filter(Boolean)
        .join("\n");
      drawBody(mode === "cheatsheet" ? text.slice(0, 320) : text);
      y -= 4;
    }
  }

  // Personal Story Bank
  drawHeading("3. Personal Story Reminders (STAR)");
  const stories = mode === "cheatsheet" ? project.stories.slice(0, 4) : project.stories;
  if (stories.length === 0) {
    drawBody("No personal stories added yet.", 9.5, true);
  } else {
    for (const story of stories) {
      ensureSpace(26);
      page.drawText(asciiSafe(`* ${story.title} (${story.organization || "Project"})`), {
        x: margin,
        y,
        size: 10,
        font: fontBold,
        color: ink,
      });
      y -= 13;
      drawBody(`Action: ${story.actions || "-"}\nResult: ${story.results || "-"}`, 9);
    }
  }

  // Questions to Ask
  drawHeading("4. Questions to Ask Interviewer");
  const shortlisted = project.interviewerQuestions.filter(
    (q) => q.shortlisted || q.bookmarked
  );
  const toAsk =
    shortlisted.length > 0 ? shortlisted : project.interviewerQuestions.slice(0, 4);
  for (const iq of toAsk.slice(0, 6)) {
    drawBody(`- ${iq.text[project.language]}`);
  }

  // Checklist
  if (mode === "full") {
    drawHeading("5. Interview Day Checklist");
    for (const item of project.checklist) {
      drawBody(`[${item.done ? "x" : " "}] ${item.text}`);
    }
  }

  const bytes = await doc.save();
  return new Blob([bytes as BlobPart], { type: "application/pdf" });
}

export function exportAnswersMarkdown(
  project: InterviewProject,
  questionsById: Map<string, QuestionItem>
): string {
  const lines: string[] = [
    `# ${project.companyName || "Interview"}: ${project.jobTitle || "Role"}`,
    "",
    `Date: ${project.interviewDateTime || "TBD"} | Format: ${project.interviewFormat}`,
    "",
    "## Prepared Answers",
    "",
  ];

  for (const draft of Object.values(project.answers)) {
    const q = questionsById.get(draft.questionId);
    const title = q ? q.text[project.language] : draft.questionId;
    lines.push(`### ${title}`);
    lines.push(`Framework: ${draft.framework.toUpperCase()}`);
    lines.push("");
    for (const key of FRAMEWORK_SECTIONS[draft.framework]) {
      const val = draft.sections[key]?.trim();
      if (val) {
        lines.push(`**${key.toUpperCase()}**: ${val}`);
        lines.push("");
      }
    }
    if (draft.notes.trim()) {
      lines.push(`> Notes: ${draft.notes.trim()}`);
      lines.push("");
    }
  }

  return lines.join("\n");
}

export function exportPracticeHistoryCsv(project: InterviewProject): string {
  const header = [
    "Session ID",
    "Date",
    "Type",
    "Mode",
    "Question ID",
    "Duration (s)",
    "Confidence (1-5)",
  ];
  const rows = [header.join(",")];

  for (const session of project.mockSessions) {
    for (const attempt of session.attempts) {
      rows.push(
        [
          session.id,
          session.createdAt,
          session.interviewType,
          session.mode,
          attempt.questionId,
          String(attempt.durationSeconds),
          String(attempt.confidenceAfter),
        ]
          .map((cell) => `"${String(cell).replace(/"/g, '""')}"`)
          .join(",")
      );
    }
  }
  return rows.join("\n");
}

export function exportProjectJson(project: InterviewProject): string {
  return JSON.stringify(
    { exportedAt: new Date().toISOString(), version: 1, project },
    null,
    2
  );
}

export function parseImportedProjectJson(raw: string): InterviewProject {
  const parsed = JSON.parse(raw) as { project?: unknown } | Record<string, unknown>;
  const candidate =
    parsed && typeof parsed === "object" && "project" in parsed
      ? (parsed as { project: unknown }).project
      : parsed;

  if (!candidate || typeof candidate !== "object") {
    throw new Error("Invalid project JSON");
  }
  const p = candidate as Partial<InterviewProject>;
  if (
    typeof p.id !== "string" ||
    typeof p.companyName !== "string" ||
    typeof p.jobTitle !== "string"
  ) {
    throw new Error("Missing required project fields");
  }
  return {
    ...(p as InterviewProject),
    id: `${p.id}-imp-${Date.now().toString(36)}`,
    updatedAt: new Date().toISOString(),
  };
}
