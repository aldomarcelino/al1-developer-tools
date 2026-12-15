import type { ResumeAnalysisResult, ResumeComparisonResult } from "./types.ts";

function sanitizePdfLine(text: string): string {
  // StandardFonts (Helvetica) only supports WinAnsi; strip non-Latin1 safely
  return text.replace(/[^\x20-\x7E\xA0-\xFF]/g, " ");
}

function wrapText(text: string, fits: (line: string) => boolean): string[] {
  const words = sanitizePdfLine(text).split(/\s+/).filter(Boolean);
  const lines: string[] = [];
  let cur = "";
  for (const word of words) {
    if (cur && fits(`${cur} ${word}`)) {
      cur += ` ${word}`;
      continue;
    }
    if (cur) lines.push(cur);
    if (fits(word)) {
      cur = word;
      continue;
    }
    cur = "";
    for (const character of word) {
      if (cur && !fits(cur + character)) {
        lines.push(cur);
        cur = "";
      }
      cur += character;
    }
  }
  if (cur) lines.push(cur);
  return lines;
}

export async function generateAnalysisPdfReport(
  result: ResumeAnalysisResult,
  locale: "en" | "id" = "en",
  comparison?: ResumeComparisonResult | null
): Promise<Blob> {
  const { PDFDocument, StandardFonts, rgb } = await import("pdf-lib");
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

  const drawLine = (
    text: string,
    size = 10,
    isBold = false,
    color = rgb(0.08, 0.09, 0.09)
  ) => {
    const lineFont = isBold ? bold : font;
    const wrapped = wrapText(
      text,
      (line) => lineFont.widthOfTextAtSize(line, size) <= pageWidth - margin * 2
    );
    for (const line of wrapped) {
      ensureSpace(size + 6);
      page.drawText(line, {
        x: margin,
        y,
        size,
        font: lineFont,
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

  if (comparison) {
    const unavailable = id ? "Tidak tersedia" : "Unavailable";
    const jobLabel = id ? "Kecocokan Lowongan" : "Job Match";
    const hasJobScores =
      comparison.previousMatchScore !== null || comparison.updatedMatchScore !== null;
    drawLine(id ? "Ringkasan Perbandingan CV" : "Resume Comparison Summary", 13, true);
    for (const [label, filename, atsScore, jobScore] of [
      [
        id ? "Sebelum" : "Before",
        comparison.previousFileName,
        comparison.previousScore,
        comparison.previousMatchScore,
      ],
      [
        id ? "Sesudah" : "After",
        comparison.updatedFileName,
        comparison.updatedScore,
        comparison.updatedMatchScore,
      ],
    ] as const) {
      ensureSpace(32);
      drawLine(`${label}: ${filename}`, 10, true);
      const ats = atsScore === null ? unavailable : `${atsScore}/100`;
      const job = jobScore === null ? unavailable : `${jobScore}%`;
      drawLine(
        `${id ? "Skor ATS" : "ATS score"}: ${ats}${hasJobScores ? ` | ${jobLabel}: ${job}` : ""}`,
        10
      );
    }
    if (comparison.scoreDelta !== null) {
      const delta = new Intl.NumberFormat(locale, { signDisplay: "exceptZero" }).format(
        comparison.scoreDelta
      );
      drawLine(`${id ? "Perubahan skor ATS" : "ATS score change"}: ${delta}`, 9);
    }
    y -= 6;

    if (!comparison.canCompareFindings) {
      drawLine(
        id
          ? "Teks kedua CV perlu terbaca agar perubahan temuan bisa diverifikasi."
          : "Both resumes need readable text to verify which findings changed.",
        9
      );
    } else {
      if (comparison.differentFormats) {
        drawLine(
          id
            ? "Kedua file berbeda format. Beberapa pemeriksaan tata letak perlu diverifikasi secara manual."
            : "The file formats differ. Some layout checks need manual verification.",
          9
        );
      }
      for (const [label, findings] of [
        [id ? "Sudah beres" : "Resolved", comparison.resolvedFindings],
        [id ? "Masih perlu diperbaiki" : "Still to fix", comparison.remainingFindings],
        [id ? "Temuan baru" : "New findings", comparison.newFindings],
        ...(comparison.unverifiedFindings.length > 0
          ? [
              [
                id ? "Perlu verifikasi manual" : "Requires manual verification",
                comparison.unverifiedFindings,
              ] as const,
            ]
          : []),
      ] as const) {
        ensureSpace(findings.length > 0 ? 32 : 16);
        drawLine(`${label} (${findings.length})`, 11, true);
        for (const finding of findings) {
          drawLine(`- ${id ? finding.titleId : finding.title}`, 10);
        }
      }
    }
    y -= 10;
  }

  drawLine(
    `${id ? "Skor Kompatibilitas ATS Ramupod:" : "Ramupod ATS Compatibility Score:"} ${
      result.atsScore !== null
        ? `${result.atsScore}/100`
        : id
          ? "Tidak tersedia"
          : "Unavailable"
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
  locale: "en" | "id" = "en",
  addressed: ReadonlySet<string> = new Set()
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
      `[${addressed.has(f.id) ? "x" : " "}] [${f.severity.toUpperCase()}] ${id ? f.titleId : f.title}\n    -> ${
        id ? f.recommendationId : f.recommendation
      }`
    );
  }
  return lines.join("\n");
}
