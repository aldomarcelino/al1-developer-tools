import type {
  ScriptLineToken,
  ScriptSection,
  ScriptStats,
  TeleprompterScript,
} from "./types.ts";

const CUE_RE = /^\[([A-Z0-9 _:-]+)\]$/i;
const TIMED_PAUSE_RE = /^\[PAUSE\s+(\d+(?:\.\d+)?)\s*s?\]$/i;
const INLINE_CUE_RE =
  /\[(?:PAUSE(?:\s+\d+(?:\.\d+)?\s*s?)?|SMILE|LOOK AT CAMERA|BREATHE|EMPHASIS|NEXT SLIDE|SLOW DOWN)\]/gi;

export function countSpokenWords(text: string): number {
  const withoutCues = text.replace(INLINE_CUE_RE, " ").trim();
  if (!withoutCues) return 0;

  if (typeof Intl !== "undefined" && "Segmenter" in Intl) {
    try {
      const seg = new Intl.Segmenter(undefined, { granularity: "word" });
      let count = 0;
      for (const part of seg.segment(withoutCues)) {
        if (part.isWordLike) count++;
      }
      return count;
    } catch {
      // Fallback below
    }
  }
  return withoutCues.split(/\s+/).filter(Boolean).length;
}

export function parseScriptLines(content: string): ScriptLineToken[] {
  const rawLines = content.replace(/\r\n/g, "\n").split("\n");
  const tokens: ScriptLineToken[] = [];
  let secCount = 0;

  rawLines.forEach((raw, idx) => {
    const trimmed = raw.trim();
    if (!trimmed) {
      tokens.push({ lineIndex: idx, kind: "empty", raw: "", pauseSeconds: 0 });
      return;
    }
    if (trimmed.startsWith("#")) {
      secCount++;
      tokens.push({
        lineIndex: idx,
        kind: "heading",
        raw: trimmed.replace(/^#+\s*/, ""),
        pauseSeconds: 0,
        sectionId: `sec_${secCount}`,
      });
      return;
    }
    const timedMatch = trimmed.match(TIMED_PAUSE_RE);
    if (timedMatch) {
      tokens.push({
        lineIndex: idx,
        kind: "cue",
        raw: trimmed,
        pauseSeconds: Math.max(0.5, parseFloat(timedMatch[1]) || 2),
      });
      return;
    }
    if (CUE_RE.test(trimmed)) {
      tokens.push({
        lineIndex: idx,
        kind: "cue",
        raw: trimmed,
        pauseSeconds: /^\[PAUSE\]$/i.test(trimmed) ? 2 : 0,
      });
      return;
    }
    tokens.push({
      lineIndex: idx,
      kind: "spoken",
      raw: trimmed,
      pauseSeconds: 0,
    });
  });

  return tokens;
}

export function computeScriptStats(content: string, wpm = 150): ScriptStats {
  const tokens = parseScriptLines(content);
  const sections: ScriptSection[] = [];
  let spokenText = "";
  let explicitPauseSeconds = 0;
  let paragraphCount = 0;

  for (const tok of tokens) {
    if (tok.kind === "heading" && tok.sectionId) {
      sections.push({
        id: tok.sectionId,
        title: tok.raw,
        lineIndex: tok.lineIndex,
      });
    } else if (tok.kind === "spoken") {
      paragraphCount++;
      spokenText += " " + tok.raw;
    } else if (tok.kind === "cue") {
      explicitPauseSeconds += tok.pauseSeconds;
    }
  }

  const wordCount = countSpokenWords(spokenText);
  const safeWpm = Math.max(40, Math.min(400, wpm || 150));
  const speakingSec = (wordCount / safeWpm) * 60;
  const estimatedDurationSec = Math.round(speakingSec + explicitPauseSeconds);

  return {
    wordCount,
    characterCount: content.length,
    paragraphCount,
    explicitPauseSeconds,
    estimatedDurationSec,
    sections,
  };
}

export function formatDurationClock(totalSeconds: number): string {
  const s = Math.max(0, Math.round(totalSeconds));
  const mins = Math.floor(s / 60);
  const secs = s % 60;
  return `${String(mins).padStart(2, "0")}:${String(secs).padStart(2, "0")}`;
}

export function removeExtraBlankLines(text: string): string {
  return text
    .replace(/\r\n/g, "\n")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}

export function normalizeScriptWhitespace(text: string): string {
  return text
    .replace(/\r\n/g, "\n")
    .split("\n")
    .map((l) => l.replace(/[ \t]+/g, " ").trim())
    .join("\n")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}

export function importSrtOrVtt(raw: string, preservePauses = false): string {
  const clean = raw.replace(/\r\n/g, "\n").replace(/^WEBVTT[^\n]*\n+/i, "");
  const blocks = clean.split(/\n{2,}/);
  const out: string[] = [];

  for (const blk of blocks) {
    const lines = blk
      .split("\n")
      .map((l) => l.trim())
      .filter(Boolean);
    if (lines.length === 0) continue;
    // Drop numeric index and timestamp lines
    const textLines = lines.filter(
      (l) => !/^\d+$/.test(l) && !/^\d{2}:\d{2}:\d{2}[.,]\d{3}\s*-->/.test(l)
    );
    if (textLines.length > 0) {
      out.push(textLines.join(" "));
      if (preservePauses) out.push("[PAUSE 1s]");
    }
  }
  return out.join("\n\n");
}

export async function exportScriptToDocx(script: TeleprompterScript): Promise<Blob> {
  const { Document, HeadingLevel, Packer, Paragraph } = await import("docx");
  const lines = script.content.split(/\r?\n/);
  const children = [
    new Paragraph({
      text: script.title,
      heading: HeadingLevel.HEADING_1,
    }),
    ...lines.map((line) => {
      const trimmed = line.trim();
      if (trimmed.startsWith("#")) {
        return new Paragraph({
          text: trimmed.replace(/^#+\s*/, ""),
          heading: HeadingLevel.HEADING_2,
        });
      }
      return new Paragraph({ text: line });
    }),
  ];

  const doc = new Document({
    sections: [{ children }],
  });
  return await Packer.toBlob(doc);
}
