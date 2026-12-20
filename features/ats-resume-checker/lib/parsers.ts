import type {
  LayoutSignals,
  ParsedLine,
  ParsedResume,
  ResumeSourceType,
} from "./types.ts";

export const MAX_RESUME_FILE_SIZE = 20 * 1024 * 1024; // 20 MB
const MAX_DOCX_ENTRIES = 200;
const MAX_DOCX_UNCOMPRESSED_XML = 10 * 1024 * 1024;

export function validateResumeFile(file: { name: string; size: number; type?: string }): {
  valid: boolean;
  sourceType?: ResumeSourceType;
  error?: string;
} {
  if (file.size <= 0) {
    return { valid: false, error: "Selected file is empty (0 bytes)." };
  }
  if (file.size > MAX_RESUME_FILE_SIZE) {
    return { valid: false, error: "File exceeds the 20 MB limit." };
  }
  const lower = file.name.toLowerCase();
  if (lower.endsWith(".pdf") || file.type === "application/pdf") {
    return { valid: true, sourceType: "pdf" };
  }
  if (
    lower.endsWith(".docx") ||
    file.type ===
      "application/vnd.openxmlformats-officedocument.wordprocessingml.document"
  ) {
    return { valid: true, sourceType: "docx" };
  }
  if (lower.endsWith(".txt") || lower.endsWith(".md") || file.type === "text/plain") {
    return { valid: true, sourceType: "txt" };
  }
  return {
    valid: false,
    error: "Unsupported file format. Please upload a PDF, DOCX, or TXT file.",
  };
}

function sanitizeExtractedText(raw: string): string {
  return raw
    .replace(/\r\n/g, "\n")
    .replace(/\r/g, "\n")
    .replace(/\u0000/g, "")
    .replace(/[\u200B-\u200D\uFEFF]/g, "")
    .replace(/[ \t]+\n/g, "\n")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}

function computeUnusualGlyphRatio(text: string): number {
  if (!text.length) return 0;
  let unusual = 0;
  for (let i = 0; i < text.length; i++) {
    const code = text.charCodeAt(i);
    if (code === 0xfffd || (code >= 0xe000 && code <= 0xf8ff)) {
      unusual++;
    }
  }
  return unusual / text.length;
}

function detectDecorativeSymbols(text: string): boolean {
  const matches = text.match(/[★☆◆◇■□●○►▸❖✦✧➤➣➢✓✔✕✖✗✘]/g);
  return (matches?.length ?? 0) >= 6;
}

export function parsePlainText(
  rawInput: string,
  fileName = "pasted-resume.txt",
  fileSize = rawInput.length,
  sourceType: "txt" | "pasted" = "pasted"
): ParsedResume {
  const rawText = sanitizeExtractedText(rawInput);
  const lines: ParsedLine[] = rawText
    .split("\n")
    .map((line) => line.trim())
    .filter(Boolean)
    .map((text) => ({ text, page: 1 }));

  const unusualGlyphRatio = computeUnusualGlyphRatio(rawText);
  const extractionStatus = rawText.length < 40 ? "scanned_or_empty" : "ok";

  return {
    sourceType,
    fileName,
    fileSize,
    pageCount: 1,
    rawText,
    lines,
    layoutSignals: {
      hasMultiColumnRisk: false,
      multiColumnPages: [],
      hasTables: false,
      tableCount: 0,
      hasTextBoxes: false,
      hasImages: false,
      imageCount: 0,
      hasHeaderFooterContent: false,
      isLikelyScannedPdf: false,
      unusualGlyphRatio,
      hasDecorativeSymbols: detectDecorativeSymbols(rawText),
    },
    extractionStatus,
    warnings: [],
  };
}

function decodeXmlEntities(xml: string): string {
  return xml
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&apos;/g, "'")
    .replace(/&#(\d+);/g, (_, num) => String.fromCharCode(Number(num)))
    .replace(/&#x([0-9a-fA-F]+);/g, (_, hex) => String.fromCharCode(parseInt(hex, 16)));
}

function extractParagraphsFromWordXml(xml: string): string[] {
  const paragraphs: string[] = [];
  const pMatches = xml.match(/<w:p\b[\s\S]*?<\/w:p>/g) ?? [];
  for (const pXml of pMatches) {
    const withBreaks = pXml
      .replace(/<w:tab\b[^>]*\/>/g, "  ")
      .replace(/<w:br\b[^>]*\/>/g, "\n");
    const runs = [...withBreaks.matchAll(/<w:t\b[^>]*>([\s\S]*?)<\/w:t>/g)].map((m) =>
      decodeXmlEntities(m[1])
    );
    const joined = runs.join("").trim();
    if (joined) paragraphs.push(joined);
  }
  return paragraphs;
}

export async function parseDocxArrayBuffer(
  bytes: Uint8Array,
  fileName: string,
  fileSize: number
): Promise<ParsedResume> {
  const { BlobReader, TextWriter, ZipReader } = await import("@zip.js/zip.js");
  const reader = new ZipReader(new BlobReader(new Blob([bytes.slice().buffer])));
  try {
    const entries = await reader.getEntries();
    if (entries.length > MAX_DOCX_ENTRIES) {
      throw new Error("DOCX archive exceeds safe entry limit.");
    }

    const docEntry = entries.find((e) => e.filename === "word/document.xml");
    if (!docEntry || docEntry.directory || !("getData" in docEntry)) {
      throw new Error("Invalid DOCX archive: missing word/document.xml.");
    }
    if ((docEntry.uncompressedSize ?? 0) > MAX_DOCX_UNCOMPRESSED_XML) {
      throw new Error("DOCX document.xml exceeds safe size limit.");
    }

    const docXml = await docEntry.getData!(new TextWriter());
    const paragraphs = extractParagraphsFromWordXml(docXml);

    const tableCount = (docXml.match(/<w:tbl\b/g) ?? []).length;
    const hasTextBoxes = /<w:txbxContent\b/.test(docXml);
    const imageCount =
      (docXml.match(/<w:drawing\b/g) ?? []).length +
      (docXml.match(/<w:pict\b/g) ?? []).length;

    let hasHeaderFooterContent = false;
    const hfEntries = entries.filter(
      (e) =>
        !e.directory &&
        "getData" in e &&
        /^word\/(header|footer)\d*\.xml$/.test(e.filename)
    );
    for (const hf of hfEntries) {
      if (hf.directory || !("getData" in hf) || typeof hf.getData !== "function")
        continue;
      if ((hf.uncompressedSize ?? 0) > 512 * 1024) continue;
      const hfXml = await hf.getData(new TextWriter());
      const hfParas = extractParagraphsFromWordXml(hfXml);
      if (hfParas.length > 0) {
        hasHeaderFooterContent = true;
      }
    }

    const rawText = sanitizeExtractedText(paragraphs.join("\n"));
    const lines: ParsedLine[] = rawText
      .split("\n")
      .map((t) => t.trim())
      .filter(Boolean)
      .map((text) => ({ text, page: 1 }));

    const layoutSignals: LayoutSignals = {
      hasMultiColumnRisk: tableCount > 0 || /<w:cols\b[^>]*w:num="([2-9])"/.test(docXml),
      multiColumnPages: /<w:cols\b[^>]*w:num="([2-9])"/.test(docXml) ? [1] : [],
      hasTables: tableCount > 0,
      tableCount,
      hasTextBoxes,
      hasImages: imageCount > 0,
      imageCount,
      hasHeaderFooterContent,
      isLikelyScannedPdf: false,
      unusualGlyphRatio: computeUnusualGlyphRatio(rawText),
      hasDecorativeSymbols: detectDecorativeSymbols(rawText),
    };

    return {
      sourceType: "docx",
      fileName,
      fileSize,
      pageCount: Math.max(1, Math.ceil(lines.length / 42)),
      rawText,
      lines,
      layoutSignals,
      extractionStatus: rawText.length < 40 ? "scanned_or_empty" : "ok",
      warnings: [],
    };
  } finally {
    await reader.close();
  }
}

interface PdfTextItem {
  str: string;
  transform: number[];
  width: number;
  height: number;
}

export async function parsePdfArrayBuffer(
  bytes: Uint8Array,
  fileName: string,
  fileSize: number
): Promise<ParsedResume> {
  const pdfjs = await import("pdfjs-dist");
  if (typeof window !== "undefined" && !pdfjs.GlobalWorkerOptions.workerSrc) {
    pdfjs.GlobalWorkerOptions.workerSrc = new URL(
      "/pdf.worker.min.mjs",
      window.location.origin
    ).toString();
  }

  const loadingTask = pdfjs.getDocument({ data: bytes });

  try {
    const pdf = await loadingTask.promise;
    const allLines: ParsedLine[] = [];
    const multiColumnPages: number[] = [];
    const pageTexts: string[] = [];

    for (let pageNum = 1; pageNum <= pdf.numPages; pageNum++) {
      const page = await pdf.getPage(pageNum);
      const viewport = page.getViewport({ scale: 1 });
      const textContent = await page.getTextContent();

      const items = (textContent.items as PdfTextItem[]).filter(
        (it) => typeof it.str === "string" && it.str.trim().length > 0
      );

      // Group items into visual rows by Y coordinate (within 4pt tolerance)
      const rows: Array<{
        y: number;
        items: Array<{ x: number; text: string; fontSize: number }>;
      }> = [];
      for (const it of items) {
        const x = it.transform[4] ?? 0;
        const y = it.transform[5] ?? 0;
        const fontSize = Math.abs(it.transform[0] ?? it.height ?? 10);
        let row = rows.find((r) => Math.abs(r.y - y) <= 4);
        if (!row) {
          row = { y, items: [] };
          rows.push(row);
        }
        row.items.push({ x, text: it.str, fontSize });
      }

      // Sort top-to-bottom (higher Y is higher on PDF page)
      rows.sort((a, b) => b.y - a.y);

      // Heuristic: detect multi-column layout if many rows have large horizontal gaps (> 40% page width)
      let splitRows = 0;
      for (const row of rows) {
        row.items.sort((a, b) => a.x - b.x);
        if (row.items.length >= 2) {
          const minX = row.items[0].x;
          const maxX = row.items[row.items.length - 1].x;
          if (
            maxX - minX > viewport.width * 0.42 &&
            row.items.some((it, i) => i > 0 && it.x - row.items[i - 1].x > 70)
          ) {
            splitRows++;
          }
        }
        const lineText = row.items
          .map((i) => i.text)
          .join(" ")
          .replace(/\s+/g, " ")
          .trim();
        if (lineText) {
          allLines.push({
            text: lineText,
            page: pageNum,
            x: row.items[0]?.x,
            y: row.y,
            fontSize: row.items[0]?.fontSize,
          });
        }
      }

      if (rows.length >= 6 && splitRows / rows.length >= 0.3) {
        multiColumnPages.push(pageNum);
      }

      pageTexts.push(
        rows
          .map((r) =>
            r.items
              .map((i) => i.text)
              .join(" ")
              .replace(/\s+/g, " ")
              .trim()
          )
          .filter(Boolean)
          .join("\n")
      );
      page.cleanup();
    }

    const rawText = sanitizeExtractedText(pageTexts.join("\n\n"));
    const isLikelyScannedPdf = pdf.numPages > 0 && rawText.length < 40;
    const unusualGlyphRatio = computeUnusualGlyphRatio(rawText);

    return {
      sourceType: "pdf",
      fileName,
      fileSize,
      pageCount: pdf.numPages,
      rawText,
      lines: allLines,
      layoutSignals: {
        hasMultiColumnRisk: multiColumnPages.length > 0,
        multiColumnPages,
        hasTables: false,
        tableCount: 0,
        hasTextBoxes: false,
        hasImages: isLikelyScannedPdf,
        imageCount: isLikelyScannedPdf ? pdf.numPages : 0,
        hasHeaderFooterContent: false,
        isLikelyScannedPdf,
        unusualGlyphRatio,
        hasDecorativeSymbols: detectDecorativeSymbols(rawText),
      },
      extractionStatus: isLikelyScannedPdf
        ? "scanned_or_empty"
        : unusualGlyphRatio > 0.05
          ? "partial"
          : "ok",
      warnings: [],
    };
  } finally {
    await loadingTask.destroy();
  }
}
