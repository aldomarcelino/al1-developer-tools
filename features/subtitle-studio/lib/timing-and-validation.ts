import type { SubtitleCue, ValidationRuleConfig } from "./types.ts";

export type ShiftScope = "all" | "selected" | "after";

export function shiftCues(
  cues: SubtitleCue[],
  deltaMs: number,
  scope: ShiftScope = "all",
  options: { selectedIds?: Set<string>; afterMs?: number; minDurationMs?: number } = {}
): SubtitleCue[] {
  const minDur = options.minDurationMs ?? 100;
  return cues.map((cue) => {
    const applies =
      scope === "all" ||
      (scope === "selected" && options.selectedIds?.has(cue.id)) ||
      (scope === "after" && cue.startMs >= (options.afterMs ?? 0));
    if (!applies) return cue;

    const duration = Math.max(minDur, cue.endMs - cue.startMs);
    const startMs = Math.max(0, Math.round(cue.startMs + deltaMs));
    const endMs = startMs + duration;
    return { ...cue, startMs, endMs, isEstimatedTiming: false };
  });
}

/**
 * Linear two-point drift correction: maps [orig1, orig2] -> [corr1, corr2].
 */
export function applyTwoPointDrift(
  cues: SubtitleCue[],
  orig1Ms: number,
  corr1Ms: number,
  orig2Ms: number,
  corr2Ms: number
): SubtitleCue[] {
  const span = orig2Ms - orig1Ms;
  if (Math.abs(span) < 100) return cues;
  const scale = (corr2Ms - corr1Ms) / span;
  const mapTime = (t: number) => Math.max(0, Math.round(corr1Ms + (t - orig1Ms) * scale));

  return cues.map((cue) => {
    const startMs = mapTime(cue.startMs);
    const endMs = Math.max(startMs + 100, mapTime(cue.endMs));
    return { ...cue, startMs, endMs, isEstimatedTiming: false };
  });
}

export function splitCueAtMs(
  cue: SubtitleCue,
  splitMs: number
): [SubtitleCue, SubtitleCue] {
  const clampedSplit = Math.max(
    cue.startMs + 100,
    Math.min(cue.endMs - 100, Math.round(splitMs))
  );
  const words = cue.text.trim().split(/\s+/).filter(Boolean);
  const ratio = (clampedSplit - cue.startMs) / Math.max(1, cue.endMs - cue.startMs);
  const splitIdx = Math.max(
    1,
    Math.min(words.length - 1, Math.round(words.length * ratio))
  );
  const firstText = words.length > 1 ? words.slice(0, splitIdx).join(" ") : cue.text;
  const secondText = words.length > 1 ? words.slice(splitIdx).join(" ") : cue.text;

  return [
    { ...cue, endMs: clampedSplit, text: firstText },
    {
      ...cue,
      id: `${cue.id}-split-${clampedSplit}`,
      startMs: clampedSplit,
      text: secondText,
    },
  ];
}

export function mergeAdjacentCues(
  cues: SubtitleCue[],
  selectedIds: Set<string>
): SubtitleCue[] {
  const sorted = [...cues].sort((a, b) => a.startMs - b.startMs);
  const target = sorted.filter((c) => selectedIds.has(c.id));
  if (target.length < 2) return cues;

  const merged: SubtitleCue = {
    ...target[0],
    startMs: Math.min(...target.map((c) => c.startMs)),
    endMs: Math.max(...target.map((c) => c.endMs)),
    text: target
      .map((c) => c.text.trim())
      .filter(Boolean)
      .join("\n"),
  };

  const result: SubtitleCue[] = [];
  let inserted = false;
  for (const c of sorted) {
    if (selectedIds.has(c.id)) {
      if (!inserted) {
        result.push(merged);
        inserted = true;
      }
    } else {
      result.push(c);
    }
  }
  return result;
}

export function removeOverlaps(cues: SubtitleCue[], minGapMs = 50): SubtitleCue[] {
  const sorted = [...cues].sort((a, b) => a.startMs - b.startMs);
  for (let i = 0; i < sorted.length - 1; i++) {
    const curr = sorted[i];
    const next = sorted[i + 1];
    if (curr.endMs + minGapMs > next.startMs) {
      const adjustedEnd = Math.max(curr.startMs + 200, next.startMs - minGapMs);
      sorted[i] = { ...curr, endMs: adjustedEnd };
    }
  }
  return sorted;
}

export function wrapSubtitleLines(
  text: string,
  maxCharsPerLine = 42,
  maxLines = 2
): string {
  const words = text.replace(/\s+/g, " ").trim().split(" ").filter(Boolean);
  if (words.length === 0) return "";
  const lines: string[] = [];
  let current = "";

  for (const w of words) {
    const probe = current ? `${current} ${w}` : w;
    if (probe.length <= maxCharsPerLine || lines.length >= maxLines - 1) {
      current = probe;
    } else {
      lines.push(current);
      current = w;
    }
  }
  if (current) lines.push(current);
  return lines.join("\n");
}

export function distributeTranscriptToCues(
  transcript: string,
  startMs: number,
  endMs: number,
  maxCharsPerLine = 42
): SubtitleCue[] {
  const sentences = transcript
    .replace(/\r\n/g, "\n")
    .split(/(?<=[.!?])\s+|\n+/)
    .map((s) => s.trim())
    .filter(Boolean);

  if (sentences.length === 0) return [];
  const totalSpan = Math.max(sentences.length * 1500, endMs - startMs);
  const totalChars = sentences.reduce((acc, s) => acc + s.length, 0) || 1;
  let cursor = Math.max(0, Math.round(startMs));

  return sentences.map((sentence, idx) => {
    const share = Math.max(1000, Math.round((sentence.length / totalChars) * totalSpan));
    const cueStart = cursor;
    const cueEnd = cueStart + Math.max(800, share - 80);
    cursor = cueStart + share;
    return {
      id: `cue-tx-${idx + 1}-${cueStart}`,
      startMs: cueStart,
      endMs: cueEnd,
      text: wrapSubtitleLines(sentence, maxCharsPerLine, 2),
      isEstimatedTiming: true,
    };
  });
}

export function searchAndReplaceCues(
  cues: SubtitleCue[],
  query: string,
  replacement: string,
  options: { caseSensitive?: boolean; wholeWord?: boolean; useRegex?: boolean } = {}
): { nextCues: SubtitleCue[]; count: number } {
  if (!query) return { nextCues: cues, count: 0 };
  const flags = options.caseSensitive ? "g" : "gi";
  let regex: RegExp;
  try {
    const source = options.useRegex
      ? query
      : query.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    const wrapped = options.wholeWord ? `\\b${source}\\b` : source;
    regex = new RegExp(wrapped, flags);
  } catch {
    return { nextCues: cues, count: 0 };
  }

  let count = 0;
  const nextCues = cues.map((cue) => {
    const matches = cue.text.match(regex);
    if (!matches) return cue;
    count += matches.length;
    return { ...cue, text: cue.text.replace(regex, replacement) };
  });
  return { nextCues, count };
}

export interface ValidationFinding {
  id: string;
  severity: "error" | "warning" | "suggestion";
  cueId: string;
  cueIndex: number;
  startMs: number;
  code:
    | "invalid_timing"
    | "overlap"
    | "outside_media"
    | "empty_text"
    | "too_short"
    | "too_long"
    | "small_gap"
    | "long_line"
    | "too_many_lines"
    | "high_cps"
    | "duplicate_consecutive";
  detail: string;
}

export function validateSubtitleTrack(
  cues: SubtitleCue[],
  mediaDurationMs: number | null,
  config: ValidationRuleConfig
): ValidationFinding[] {
  const findings: ValidationFinding[] = [];
  const sorted = [...cues].sort((a, b) => a.startMs - b.startMs);

  for (let i = 0; i < sorted.length; i++) {
    const cue = sorted[i];
    const dur = cue.endMs - cue.startMs;

    if (cue.startMs < 0 || cue.endMs <= cue.startMs) {
      findings.push({
        id: `inv-${cue.id}`,
        severity: "error",
        cueId: cue.id,
        cueIndex: i + 1,
        startMs: Math.max(0, cue.startMs),
        code: "invalid_timing",
        detail: `Cue #${i + 1} has invalid start/end timestamps.`,
      });
    }

    if (mediaDurationMs && mediaDurationMs > 0 && cue.endMs > mediaDurationMs + 250) {
      findings.push({
        id: `out-${cue.id}`,
        severity: "warning",
        cueId: cue.id,
        cueIndex: i + 1,
        startMs: cue.startMs,
        code: "outside_media",
        detail: `Cue #${i + 1} extends past media duration.`,
      });
    }

    if (!cue.text.trim()) {
      findings.push({
        id: `empty-${cue.id}`,
        severity: "error",
        cueId: cue.id,
        cueIndex: i + 1,
        startMs: cue.startMs,
        code: "empty_text",
        detail: `Cue #${i + 1} has empty text.`,
      });
    }

    if (dur > 0 && dur < config.minDurationMs) {
      findings.push({
        id: `short-${cue.id}`,
        severity: "warning",
        cueId: cue.id,
        cueIndex: i + 1,
        startMs: cue.startMs,
        code: "too_short",
        detail: `Cue #${i + 1} duration (${(dur / 1000).toFixed(2)}s) is under ${config.minDurationMs / 1000}s.`,
      });
    }

    if (dur > config.maxDurationMs) {
      findings.push({
        id: `long-${cue.id}`,
        severity: "suggestion",
        cueId: cue.id,
        cueIndex: i + 1,
        startMs: cue.startMs,
        code: "too_long",
        detail: `Cue #${i + 1} duration (${(dur / 1000).toFixed(1)}s) exceeds ${config.maxDurationMs / 1000}s.`,
      });
    }

    const lines = cue.text.split("\n");
    if (lines.length > config.maxLines) {
      findings.push({
        id: `lines-${cue.id}`,
        severity: "warning",
        cueId: cue.id,
        cueIndex: i + 1,
        startMs: cue.startMs,
        code: "too_many_lines",
        detail: `Cue #${i + 1} has ${lines.length} lines (max ${config.maxLines}).`,
      });
    }

    if (lines.some((l) => l.length > config.maxCharsPerLine)) {
      findings.push({
        id: `chars-${cue.id}`,
        severity: "suggestion",
        cueId: cue.id,
        cueIndex: i + 1,
        startMs: cue.startMs,
        code: "long_line",
        detail: `Cue #${i + 1} exceeds ${config.maxCharsPerLine} characters per line.`,
      });
    }

    const charCount = cue.text.replace(/\s+/g, "").length;
    const cps = dur > 0 ? charCount / (dur / 1000) : 0;
    if (cps > config.maxCps) {
      findings.push({
        id: `cps-${cue.id}`,
        severity: "warning",
        cueId: cue.id,
        cueIndex: i + 1,
        startMs: cue.startMs,
        code: "high_cps",
        detail: `Cue #${i + 1} reading speed (${cps.toFixed(1)} CPS) exceeds ${config.maxCps} CPS.`,
      });
    }

    if (i < sorted.length - 1) {
      const next = sorted[i + 1];
      if (cue.endMs > next.startMs) {
        findings.push({
          id: `ov-${cue.id}`,
          severity: "error",
          cueId: cue.id,
          cueIndex: i + 1,
          startMs: cue.startMs,
          code: "overlap",
          detail: `Cue #${i + 1} overlaps Cue #${i + 2}.`,
        });
      } else if (next.startMs - cue.endMs < config.minGapMs) {
        findings.push({
          id: `gap-${cue.id}`,
          severity: "suggestion",
          cueId: cue.id,
          cueIndex: i + 1,
          startMs: cue.startMs,
          code: "small_gap",
          detail: `Gap after Cue #${i + 1} is under ${config.minGapMs}ms.`,
        });
      }

      if (cue.text.trim() && cue.text.trim() === next.text.trim()) {
        findings.push({
          id: `dup-${cue.id}`,
          severity: "warning",
          cueId: cue.id,
          cueIndex: i + 1,
          startMs: cue.startMs,
          code: "duplicate_consecutive",
          detail: `Cue #${i + 1} duplicates Cue #${i + 2}.`,
        });
      }
    }
  }

  return findings;
}
