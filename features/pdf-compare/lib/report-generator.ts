import { PDFDocument, StandardFonts, rgb } from "pdf-lib";
import type {
  CompareSettings,
  ComparisonSummary,
  DetectedChange,
  PagePair,
} from "../types/index.ts";

function sanitizeWinAnsi(text: string): string {
  return text
    .replace(/[\r\n]+/g, " ")
    .replace(/[^\x20-\x7E\xA0-\xFF]/g, "?")
    .trim();
}

function escapeCsvCell(value: string): string {
  let text = value;
  if (/^[\t\r\n ]*[=+\-@]/.test(text)) {
    text = `'${text}`;
  }
  return /[",\r\n]/.test(text) ? `"${text.replaceAll('"', '""')}"` : text;
}

export function generateCsvReport(
  pairs: PagePair[],
  changes: DetectedChange[]
): string {
  const visualByPair = new Map<string, string>();
  for (const p of pairs) {
    if (p.visualDiff) {
      visualByPair.set(p.pairId, `${p.visualDiff.changePercent.toFixed(2)}%`);
    }
  }

  const header = [
    "Original Page",
    "Revised Page",
    "Change Type",
    "Before Text",
    "After Text",
    "Visual Change %",
  ];

  const rows = changes.map((c) =>
    [
      c.originalPage !== null ? String(c.originalPage) : "",
      c.revisedPage !== null ? String(c.revisedPage) : "",
      c.category,
      c.beforeText,
      c.afterText,
      visualByPair.get(c.pairId) ?? "",
    ]
      .map(escapeCsvCell)
      .join(",")
  );

  return [header.join(","), ...rows].join("\r\n");
}

export function generateTextSummary(
  nameA: string,
  nameB: string,
  summary: ComparisonSummary,
  settings: CompareSettings
): string {
  const lines = [
    `PDF Compare Summary`,
    `Original: ${nameA} (${summary.totalPagesA} pages)`,
    `Revised:  ${nameB} (${summary.totalPagesB} pages)`,
    `Matched pages: ${summary.matchedPages} (${summary.changedMatchedPages} changed)`,
    `Text changes: ${summary.totalTextChanges}`,
    `Added pages: ${summary.addedPages}`,
    `Removed pages: ${summary.removedPages}`,
    `Reordered pages: ${summary.reorderedPages}`,
    summary.averageVisualSimilarity !== null
      ? `Average visual similarity (${summary.evaluatedVisualPages} evaluated pages): ${summary.averageVisualSimilarity.toFixed(1)}%`
      : `Visual similarity: Not yet evaluated`,
    `Settings: matching=${settings.pages.matchingMode}, text=${settings.text.granularity}, visual=${settings.visual.sensitivity} (${settings.visual.renderQuality})`,
  ];
  return lines.join("\n");
}

export async function generatePdfReport(options: {
  nameA: string;
  nameB: string;
  summary: ComparisonSummary;
  pairs: PagePair[];
  changes: DetectedChange[];
  settings: CompareSettings;
  scope: "all" | "changed";
}): Promise<Uint8Array> {
  const { nameA, nameB, summary, pairs, changes, settings, scope } = options;
  const doc = await PDFDocument.create();
  const font = await doc.embedFont(StandardFonts.Helvetica);
  const bold = await doc.embedFont(StandardFonts.HelveticaBold);

  let page = doc.addPage([595, 842]);
  let y = 790;
  const margin = 48;
  const maxWidth = 595 - margin * 2;

  const ensureSpace = (needed: number) => {
    if (y - needed < 56) {
      page = doc.addPage([595, 842]);
      y = 790;
    }
  };

  const drawLine = (
    text: string,
    size = 10,
    isBold = false,
    color = rgb(0.15, 0.17, 0.2)
  ) => {
    const clean = sanitizeWinAnsi(text);
    const activeFont = isBold ? bold : font;
    const words = clean.split(" ");
    let line = "";
    for (const w of words) {
      const candidate = line ? `${line} ${w}` : w;
      if (activeFont.widthOfTextAtSize(candidate, size) > maxWidth && line) {
        ensureSpace(size + 6);
        page.drawText(line, { x: margin, y, size, font: activeFont, color });
        y -= size + 5;
        line = w;
      } else {
        line = candidate;
      }
    }
    if (line) {
      ensureSpace(size + 6);
      page.drawText(line, { x: margin, y, size, font: activeFont, color });
      y -= size + 5;
    }
  };

  drawLine("Ramupod PDF Comparison Report", 18, true);
  y -= 4;
  drawLine(`Generated: ${new Date().toISOString()}`, 9, false, rgb(0.45, 0.48, 0.52));
  drawLine(`Original: ${nameA} (${summary.totalPagesA} pages)`, 10, true);
  drawLine(`Revised: ${nameB} (${summary.totalPagesB} pages)`, 10, true);
  drawLine(
    `Settings: ${settings.pages.matchingMode} matching, ${settings.text.granularity}-level text diff, ${settings.visual.sensitivity} visual sensitivity`,
    9
  );
  y -= 8;

  drawLine("Summary", 13, true);
  drawLine(
    `Matched pages: ${summary.matchedPages} (${summary.changedMatchedPages} changed) | Text changes: ${summary.totalTextChanges} | Added pages: ${summary.addedPages} | Removed pages: ${summary.removedPages}`
  );
  if (summary.averageVisualSimilarity !== null) {
    drawLine(
      `Visual similarity (${summary.evaluatedVisualPages} evaluated pages): ${summary.averageVisualSimilarity.toFixed(1)}%`
    );
  }
  y -= 8;

  const filteredPairs =
    scope === "changed" ? pairs.filter((p) => p.status !== "unchanged") : pairs;

  drawLine("Page Matching Overview", 13, true);
  for (const p of filteredPairs.slice(0, 80)) {
    const label = `Orig ${p.originalPage ?? "-"} -> Rev ${p.revisedPage ?? "-"} | Status: ${p.status} | Text changes: ${p.textChanges.length}${
      p.visualDiff ? ` | Visual change: ${p.visualDiff.changePercent.toFixed(2)}%` : ""
    }`;
    drawLine(label, 9);
  }

  y -= 8;
  drawLine("Detected Changes", 13, true);
  if (!changes.length) {
    drawLine("No text or structural differences detected.", 10);
  } else {
    for (const chg of changes.slice(0, 200)) {
      ensureSpace(34);
      drawLine(
        `[Orig ${chg.originalPage ?? "-"} -> Rev ${chg.revisedPage ?? "-"}] ${chg.category.toUpperCase()}`,
        10,
        true
      );
      if (chg.beforeText) {
        drawLine(`Before: ${chg.beforeText}`, 9, false, rgb(0.7, 0.15, 0.15));
      }
      if (chg.afterText) {
        drawLine(`After: ${chg.afterText}`, 9, false, rgb(0.08, 0.5, 0.25));
      }
      y -= 3;
    }
  }

  y -= 8;
  drawLine(
    "Note: Visual similarity measures pixel differences and may include font rendering or alignment shifts. It does not assert legal or semantic equivalence.",
    8,
    false,
    rgb(0.45, 0.48, 0.52)
  );

  return doc.save();
}
