import { makeReqId } from "./templates.ts";
import type { DocumentRequirement, FileFormat } from "./types.ts";

export interface ParsedRequirementsResult {
  extracted: DocumentRequirement[];
  unrecognizedLines: string[];
}

function parseSizeBytes(line: string): number | null {
  const m = line.match(
    /(?:max(?:imum)?|maks(?:imal)?|up\s+to|kurang\s+dari|<|<=)?\s*(\d+(?:[.,]\d+)?)\s*(mb|kb|gb)\b/i
  );
  if (!m) return null;
  const val = parseFloat(m[1].replace(",", "."));
  if (!Number.isFinite(val)) return null;
  const unit = m[2].toLowerCase();
  if (unit === "kb") return Math.round(val * 1024);
  if (unit === "mb") return Math.round(val * 1024 * 1024);
  if (unit === "gb") return Math.round(val * 1024 * 1024 * 1024);
  return null;
}

function parseFormats(line: string): FileFormat[] {
  const formats: FileFormat[] = [];
  if (/\bpdf\b/i.test(line)) formats.push("pdf");
  if (/\b(?:jpg|jpeg)\b/i.test(line)) formats.push("jpg");
  if (/\bpng\b/i.test(line)) formats.push("png");
  if (/\bwebp\b/i.test(line)) formats.push("webp");
  if (/\bdocx?\b/i.test(line)) formats.push("docx");
  return formats.length > 0 ? formats : ["pdf"];
}

function parseAspectRatio(line: string): string | null {
  const m = line.match(/\b(3\s*[x×:]\s*4|4\s*[x×:]\s*6|1\s*[x×:]\s*1|2\s*[x×:]\s*3)\b/i);
  if (!m) return null;
  return m[1].replace(/\s+/g, "").replace(/[x×]/i, ":");
}

function parseMaxPages(line: string): number | null {
  const m = line.match(
    /(?:max(?:imum)?|maks(?:imal)?)\s*(\d+)\s*(?:pages?|halaman|hal)\b/i
  );
  if (!m) return null;
  return parseInt(m[1], 10) || null;
}

/**
 * Deterministic requirement extraction from pasted English or Indonesian instructions.
 * Splits by sentence/newline, extracts verifiable constraints, and flags unrecognized lines.
 */
export function parsePastedRequirements(rawText: string): ParsedRequirementsResult {
  const chunks = rawText
    .split(/\n+|(?<=[.;])\s+/)
    .map((s) => s.replace(/^[-•*\d.)]+\s*/, "").trim())
    .filter((s) => s.length >= 4);

  const extracted: DocumentRequirement[] = [];
  const unrecognizedLines: string[] = [];

  for (const chunk of chunks) {
    const hasFormatHint = /\b(pdf|jpg|jpeg|png|webp|docx?)\b/i.test(chunk);
    const hasSizeHint = /\b\d+(?:[.,]\d+)?\s*(?:mb|kb)\b/i.test(chunk);
    const hasDocNoun =
      /\b(cv|resume|transcript|transkrip|diploma|ijazah|ktp|kk|photo|foto|pas\s*foto|letter|surat|portfolio|portofolio|certificate|sertifikat|form|formulir)\b/i.test(
        chunk
      );

    if (!hasFormatHint && !hasSizeHint && !hasDocNoun) {
      unrecognizedLines.push(chunk);
      continue;
    }

    // Derive a concise requirement name from the first clause before "in PDF" / "format" / "must"
    let name = chunk
      .replace(
        /\b(?:must\s+be|in|format|harus|berformat|dalam\s+format|max(?:imum)?|maks(?:imal)?)\b[\s\S]*$/i,
        ""
      )
      .replace(/[,:-]+$/, "")
      .trim();
    if (!name || name.length > 48) {
      const nounMatch = chunk.match(
        /\b(cv|resume|academic\s+transcript|transkrip(?:\s+nilai)?|diploma|ijazah|ktp|passport\s+photo|pas\s*foto|cover\s+letter|surat\s+lamaran|portfolio|portofolio|certificate|sertifikat)\b/i
      );
      name = nounMatch ? nounMatch[0] : chunk.slice(0, 36);
    }

    const isOptional = /\b(optional|opsional|jika\s+ada|if\s+applicable)\b/i.test(chunk);
    const formats = parseFormats(chunk);
    const maxSizeBytes = parseSizeBytes(chunk);
    const aspectRatio = parseAspectRatio(chunk);
    const maxPages = parseMaxPages(chunk);

    extracted.push({
      id: makeReqId(),
      name: name.charAt(0).toUpperCase() + name.slice(1),
      description: chunk,
      required: !isOptional,
      acceptedFormats: formats,
      maxSizeBytes,
      minSizeBytes: null,
      minPages: null,
      maxPages,
      exactPages: null,
      filenamePattern: `${name.replace(/[^a-zA-Z0-9]+/g, "")}_{full_name}`,
      aspectRatio,
      minWidth: null,
      minHeight: null,
      backgroundNote: "",
      requireWatermark: /\bwatermark\b/i.test(chunk),
      manualChecklist: [],
      aliases: [name.toLowerCase()],
    });
  }

  return { extracted, unrecognizedLines };
}
