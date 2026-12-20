import type { SlideRangeSpec } from "../types/index.ts";
import { PPTX_LIMITS } from "../core/archive.ts";

export function validatePptxFileMeta(fileName: string, fileSize: number): string | null {
  const lower = fileName.trim().toLowerCase();
  if (lower.endsWith(".pptm")) {
    return "Macro-enabled PowerPoint (.pptm) files are not supported for security reasons.";
  }
  if (lower.endsWith(".ppt")) {
    return "Legacy binary .ppt files are not supported. Please save as .pptx first.";
  }
  if (!lower.endsWith(".pptx")) {
    return "Please select a valid .pptx PowerPoint presentation.";
  }
  if (fileSize <= 0) {
    return "The selected file is empty.";
  }
  if (fileSize > PPTX_LIMITS.maxInputBytes) {
    return "Presentation exceeds the 150 MiB client-side file limit.";
  }
  return null;
}

export interface ParsedRangeResult {
  ranges: SlideRangeSpec[];
  errors: string[];
  overlaps: string[];
}

/**
 * Parses comma-separated slide ranges such as `"1-5, 6-10, 12"`.
 * Validates syntax, out-of-bounds indices, reversed ranges, and overlaps.
 */
export function parseSlideRangeSyntax(
  raw: string,
  totalSlides: number
): ParsedRangeResult {
  const trimmed = raw.trim();
  if (!trimmed) {
    return {
      ranges: [],
      errors: ["Enter at least one slide range (e.g. 1-5, 6-10)."],
      overlaps: [],
    };
  }

  const tokens = trimmed
    .split(/[,;\n]+/)
    .map((t) => t.trim())
    .filter(Boolean);

  const ranges: SlideRangeSpec[] = [];
  const errors: string[] = [];
  const overlaps: string[] = [];

  for (let i = 0; i < tokens.length; i++) {
    const token = tokens[i];
    const match = /^(\d+)(?:\s*[-–]\s*(\d+))?$/.exec(token);
    if (!match) {
      errors.push(`Invalid range syntax "${token}". Use numbers like 1-5 or 8.`);
      continue;
    }

    const start = Number(match[1]);
    const end = match[2] ? Number(match[2]) : start;

    if (start < 1 || end < 1) {
      errors.push(`Range "${token}" must use slide numbers >= 1.`);
      continue;
    }
    if (start > end) {
      errors.push(`Range "${token}" has start (${start}) greater than end (${end}).`);
      continue;
    }
    if (end > totalSlides) {
      errors.push(`Range "${token}" exceeds total slides (${totalSlides}).`);
      continue;
    }

    ranges.push({
      id: `range-${i + 1}`,
      label: start === end ? `Slide ${start}` : `Slides ${start}-${end}`,
      start,
      end,
    });
  }

  // Detect overlapping ranges
  for (let i = 0; i < ranges.length; i++) {
    for (let j = i + 1; j < ranges.length; j++) {
      const a = ranges[i];
      const b = ranges[j];
      if (a.start <= b.end && b.start <= a.end) {
        overlaps.push(`${a.label} overlaps with ${b.label}`);
      }
    }
  }

  return { ranges, errors, overlaps };
}

export function sanitizeOutputFilename(raw: string, fallback = "presentation"): string {
  const cleaned = raw
    .trim()
    .replace(/\.pptx$/i, "")
    .replace(/[<>:"/\\|?*\u0000-\u001f]/g, "-")
    .replace(/\s+/g, "-")
    .replace(/-+/g, "-")
    .replace(/^-|-$/g, "");
  return cleaned || fallback;
}
