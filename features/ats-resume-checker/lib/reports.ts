import { PDFDocument, StandardFonts, rgb } from "pdf-lib";
import type { ResumeAnalysisResult } from "./types.ts";

function sanitizePdfLine(text: string): string {
  // StandardFonts (Helvetica) only supports WinAnsi; strip non-Latin1 safely
  return text.replace(/[^\x20-\x7E\xA0-\xFF]/g, " ");
}

function wrapText(text: string, maxChars: number): string[] {
  const words = sanitizePdfLine(text).split(/\s+/).filter(Boolean);
  const lines: string[] = [];
  let cur = "";
  for (const w of words) {
    if (!cur) {
      cur = w;
    } else if (cur.length + 1 + w.length <= maxChars) {
      cur += " " + w;
    } else {
      lines.push(cur);
      cur = w;
    }
  }
  if (cur) lines.push(cur);
  return lines;
}

export async function generateAnalysisPdfReport(
  result: ResumeAnalysisResult,
  locale: "en" | "id" = "en"
): Promise<Blob> {
  const id = locale === "id";
  const pdf = await PDFDocument.create();
  const font = await pdf.embedFont(StandardFonts.Helvetica);
  const bold = await pdf.embedFont(StandardFonts.HelveticaBold);

  const pageWidth = 595.28;
  const pageHeight = 841.89;
  const margin = 48;
  let page = pdf.addPage([pageWidth, pageHeight]);
  let y = pageHeight - margin;

  const ensureSpace = (needed: number) => {
    if (y - needed < margin) {
      page = pdf.addPage([pageWidth, pageHeight]);
      y = pageHeight - margin;
    }
  };

  const drawLine = (text: string, size = 10, isBold = false, color = rgb(0.08, 0.09, 0.09)) => {
    const wrapped = wrapText(text, Math.floor(88 * (10 / size)));
    for (const line of wrapped) {
      ensureSpace(size + 6);
      page.drawText(line, {
        x: margin,
        y,
        size,
        font: isBold ? bold : font,
        color,
      });
      y -= size + 5;
    }
  };

  drawLine(
    id ? "Laporan Diagnostik CV ATS - Ramupod" : "ATS Resume Diagnostic Report - Ramupod",
    16,
    true,
    rgb(0.95, 0.45, 0.05)
  );
  drawLine(`${id ? "File:" : "Resume:"} ${result.fileName}`, 10, true);
  drawLine(
    `${id ? "Tanggal:" : "Analyzed:"} ${result.analyzedAt.slice(0, 10)} | ${
      id ? "Cakupan:" : "Coverage:"
    } ${result.coveragePercent}%`,
    9
  );
  y -= 8;

  drawLine(
    `${id ? "Skor Kompatibilitas ATS Ramupod:" : "Ramupod ATS Compatibility Score:"} ${
      result.atsScore !== null ? `${result.atsScore}/100` : id ? "Tidak tersedia" : "Unavailable"
    }`,
    13,
    true
  );
  y -= 4;

  for (const cat of result.categoryBreakdowns) {
    const lbl = id ? cat.labelId : cat.label;
    const sc = cat.score !== null ? `${cat.score}/100` : id ? "N/A" : "Unavailable";
    drawLine(`- ${lbl} (${Math.round(cat.weight * 100)}%): ${sc}`, 10);
  }
  y -= 8;

  if (result.jobMatch?.available) {
    drawLine(
      `${id ? "Kesesuaian Lowongan:" : "Job Description Match:"} ${
        result.jobMatch.overallMatchScore ?? 0
      }% (${result.jobMatch.matched.length}/${result.jobMatch.totalRequirements})`,
      12,
      true
    );
    if (result.jobMatch.missing.length > 0) {
      drawLine(
        `${id ? "Kata kunci belum ditemukan:" : "Keywords not found:"} ${result.jobMatch.missing
          .map((m) => m.requirement.canonical)
          .join(", ")}`,
        9
      );
    }
    y -= 8;
  }

  drawLine(id ? "Temuan & Rekomendasi:" : "Findings & Recommendations:", 12, true);
  for (const f of result.findings) {
    const title = id ? f.titleId : f.title;
    const rec = id ? f.recommendationId : f.recommendation;
    drawLine(`[${f.severity.toUpperCase()}] ${title}`, 10, true);
    drawLine(`  ${rec}`, 9);
    y -= 2;
  }

  y -= 8;
  drawLine(
    id
      ? "Metodologi: Skor ini merupakan diagnostik internal Ramupod yang diproses secara lokal di browser dan bukan jaminan lolos sistem ATS tertentu."
      : "Methodology: This score reflects Ramupod's local browser diagnostic heuristics and does not guarantee passing any specific commercial ATS.",
    8,
    false,
    rgb(0.35, 0.35, 0.35)
  );

  const bytes = await pdf.save();
  return new Blob([bytes.buffer as ArrayBuffer], { type: "application/pdf" });
}

export function formatChecklistText(
  result: ResumeAnalysisResult,
  locale: "en" | "id" = "en"
): string {
  const id = locale === "id";
  const lines: string[] = [
    `${id ? "Checklist Perbaikan CV" : "Resume Improvement Checklist"} (${result.fileName})`,
    `${id ? "Skor ATS Ramupod" : "Ramupod ATS Score"}: ${result.atsScore ?? "N/A"}/100`,
    "",
  ];
  for (const f of result.findings) {
    if (f.severity === "pass") continue;
    lines.push(
      `[ ] [${f.severity.toUpperCase()}] ${id ? f.titleId : f.title}\n    -> ${
        id ? f.recommendationId : f.recommendation
      }`
    );
  }
  return lines.join("\n");
}
