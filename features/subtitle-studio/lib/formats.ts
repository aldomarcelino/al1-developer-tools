import type { SubtitleCue, SubtitleFormat, SubtitleStyle } from "./types.ts";

export function parseTimestampMs(raw: string): number | null {
  const clean = raw.trim().replace(",", ".");
  const match = clean.match(/^(?:(\d+):)?(\d{1,2}):(\d{2})(?:\.(\d{1,3}))?$/);
  if (!match) return null;
  const hours = match[1] ? Number(match[1]) : 0;
  const minutes = Number(match[2]);
  const seconds = Number(match[3]);
  const ms = match[4] ? Number(match[4].padEnd(3, "0")) : 0;
  if (minutes >= 60 || seconds >= 60) return null;
  return hours * 3_600_000 + minutes * 60_000 + seconds * 1000 + ms;
}

export function formatSrtTimestamp(ms: number): string {
  const safe = Math.max(0, Math.round(Number.isFinite(ms) ? ms : 0));
  const h = Math.floor(safe / 3_600_000);
  const m = Math.floor((safe % 3_600_000) / 60_000);
  const s = Math.floor((safe % 60_000) / 1000);
  const rem = safe % 1000;
  return `${String(h).padStart(2, "0")}:${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")},${String(rem).padStart(3, "0")}`;
}

export function formatVttTimestamp(ms: number): string {
  return formatSrtTimestamp(ms).replace(",", ".");
}

export function formatAssTimestamp(ms: number): string {
  const safe = Math.max(0, Math.round(Number.isFinite(ms) ? ms : 0));
  const h = Math.floor(safe / 3_600_000);
  const m = Math.floor((safe % 3_600_000) / 60_000);
  const s = Math.floor((safe % 60_000) / 1000);
  const cs = Math.floor((safe % 1000) / 10);
  return `${h}:${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}.${String(cs).padStart(2, "0")}`;
}

export function sanitizeSubtitleText(raw: string): string {
  return raw.replace(/<[^>]{1,60}>/g, (tag) => {
    // Preserve simple styling tags like <i>, <b>, <u>; strip others
    return /^<\/?(?:i|b|u)>$/i.test(tag) ? tag : "";
  });
}

export interface ParsedSubtitleResult {
  cues: SubtitleCue[];
  format: SubtitleFormat;
  warnings: string[];
}

export function detectSubtitleFormat(filename: string, content: string): SubtitleFormat {
  const ext = filename.split(".").pop()?.toLowerCase() ?? "";
  if (ext === "vtt") return "vtt";
  if (ext === "ass" || ext === "ssa") return "ass";
  if (ext === "csv") return "csv";
  if (ext === "json") return "json";
  if (ext === "txt") return "txt";
  if (ext === "srt") return "srt";

  const trimmed = content.replace(/^\uFEFF/, "").trim();
  if (trimmed.startsWith("WEBVTT")) return "vtt";
  if (trimmed.includes("[Script Info]") || trimmed.includes("Dialogue:")) return "ass";
  if (trimmed.startsWith("[") || trimmed.startsWith("{")) return "json";
  if (trimmed.includes("-->")) return "srt";
  return "txt";
}

function parseAssTimeMs(raw: string): number | null {
  const match = raw.trim().match(/^(\d+):(\d{2}):(\d{2})\.(\d{1,3})$/);
  if (!match) return null;
  const h = Number(match[1]);
  const m = Number(match[2]);
  const s = Number(match[3]);
  const cs = Number(match[4].padEnd(2, "0").slice(0, 2));
  return h * 3_600_000 + m * 60_000 + s * 1000 + cs * 10;
}

export function parseSubtitleContent(
  content: string,
  format: SubtitleFormat
): ParsedSubtitleResult {
  const cleaned = content
    .replace(/^\uFEFF/, "")
    .replace(/\r\n/g, "\n")
    .replace(/\r/g, "\n");
  const warnings: string[] = [];

  if (format === "json") {
    const parsed = JSON.parse(cleaned);
    const list = Array.isArray(parsed) ? parsed : parsed?.cues;
    if (!Array.isArray(list)) {
      throw new Error("Invalid JSON subtitle structure.");
    }
    const cues: SubtitleCue[] = list
      .filter(
        (c) =>
          c &&
          typeof c.text === "string" &&
          typeof c.startMs === "number" &&
          typeof c.endMs === "number"
      )
      .map((c, idx) => ({
        id: typeof c.id === "string" ? c.id : `cue-json-${idx + 1}`,
        startMs: Math.max(0, Math.round(c.startMs)),
        endMs: Math.max(Math.round(c.startMs) + 100, Math.round(c.endMs)),
        text: sanitizeSubtitleText(c.text),
        speaker: typeof c.speaker === "string" ? c.speaker : undefined,
      }));
    return { cues, format, warnings };
  }

  if (format === "ass") {
    const cues: SubtitleCue[] = [];
    for (const line of cleaned.split("\n")) {
      if (!line.startsWith("Dialogue:")) continue;
      const payload = line.slice("Dialogue:".length).trim();
      const parts = payload.split(",");
      if (parts.length < 10) continue;
      const startMs = parseAssTimeMs(parts[1]);
      const endMs = parseAssTimeMs(parts[2]);
      if (startMs === null || endMs === null || endMs <= startMs) continue;
      const speaker = parts[4]?.trim() || undefined;
      const rawText = parts
        .slice(9)
        .join(",")
        .replace(/\{[^}]*\}/g, "")
        .replace(/\\N/g, "\n")
        .trim();
      if (!rawText) continue;
      cues.push({
        id: `cue-ass-${cues.length + 1}-${startMs}`,
        startMs,
        endMs,
        text: sanitizeSubtitleText(rawText),
        speaker,
      });
    }
    if (cues.length === 0) {
      warnings.push("No valid Dialogue lines found in ASS file.");
    }
    return { cues: cues.sort((a, b) => a.startMs - b.startMs), format, warnings };
  }

  if (format === "csv") {
    const cues: SubtitleCue[] = [];
    const lines = cleaned.split("\n").filter((l) => l.trim());
    for (let i = 0; i < lines.length; i++) {
      if (i === 0 && /start/i.test(lines[0])) continue;
      const cols =
        lines[i].match(/(".*?"|[^",\s]+)(?=\s*,|\s*$)/g) ?? lines[i].split(",");
      if (cols.length < 3) continue;
      const unquote = (s: string) => s.trim().replace(/^"|"$/g, "").replaceAll('""', '"');
      const startMs = parseTimestampMs(unquote(cols[0]));
      const endMs = parseTimestampMs(unquote(cols[1]));
      const text = unquote(cols[2]);
      if (startMs !== null && endMs !== null && endMs > startMs && text) {
        cues.push({
          id: `cue-csv-${cues.length + 1}`,
          startMs,
          endMs,
          text: sanitizeSubtitleText(text),
          speaker: cols[3] ? unquote(cols[3]) : undefined,
        });
      }
    }
    return { cues, format, warnings };
  }

  if (format === "txt") {
    const lines = cleaned
      .split(/\n+/)
      .map((l) => l.trim())
      .filter(Boolean);
    const cues: SubtitleCue[] = lines.map((line, i) => ({
      id: `cue-txt-${i + 1}`,
      startMs: i * 3000,
      endMs: (i + 1) * 3000 - 150,
      text: sanitizeSubtitleText(line),
      isEstimatedTiming: true,
    }));
    if (cues.length > 0) {
      warnings.push(
        "Plain text has no timestamps; estimated 3-second intervals were assigned."
      );
    }
    return { cues, format, warnings };
  }

  // SRT & VTT
  const blocks = cleaned.split(/\n{2,}/);
  const cues: SubtitleCue[] = [];
  for (const block of blocks) {
    const lines = block
      .split("\n")
      .map((l) => l.trimEnd())
      .filter((l) => l.trim().length > 0);
    if (lines.length === 0) continue;
    if (
      lines[0].startsWith("WEBVTT") ||
      lines[0].startsWith("NOTE") ||
      lines[0].startsWith("STYLE")
    ) {
      continue;
    }
    const timeIdx = lines.findIndex((l) => l.includes("-->"));
    if (timeIdx === -1) continue;
    const [startRaw, endAndSettings] = lines[timeIdx].split("-->");
    if (!startRaw || !endAndSettings) continue;
    const endRaw = endAndSettings.trim().split(/\s+/)[0] ?? "";
    const startMs = parseTimestampMs(startRaw);
    const endMs = parseTimestampMs(endRaw);
    if (startMs === null || endMs === null || endMs <= startMs) continue;
    const text = lines
      .slice(timeIdx + 1)
      .join("\n")
      .trim();
    if (!text) continue;

    cues.push({
      id: `cue-${format}-${cues.length + 1}-${startMs}`,
      startMs,
      endMs,
      text: sanitizeSubtitleText(text),
    });
  }

  return { cues: cues.sort((a, b) => a.startMs - b.startMs), format, warnings };
}

export function serializeSrt(cues: SubtitleCue[], includeSpeaker = false): string {
  return [...cues]
    .sort((a, b) => a.startMs - b.startMs)
    .map((cue, i) => {
      const body =
        includeSpeaker && cue.speaker ? `${cue.speaker}: ${cue.text}` : cue.text;
      return `${i + 1}\n${formatSrtTimestamp(cue.startMs)} --> ${formatSrtTimestamp(cue.endMs)}\n${body}`;
    })
    .join("\n\n")
    .concat(cues.length ? "\n" : "");
}

export function serializeVtt(cues: SubtitleCue[], includeSpeaker = false): string {
  const body = [...cues]
    .sort((a, b) => a.startMs - b.startMs)
    .map((cue) => {
      const text =
        includeSpeaker && cue.speaker ? `<v ${cue.speaker}>${cue.text}` : cue.text;
      return `${formatVttTimestamp(cue.startMs)} --> ${formatVttTimestamp(cue.endMs)}\n${text}`;
    })
    .join("\n\n");
  return `WEBVTT\n\n${body}${cues.length ? "\n" : ""}`;
}

function hexToAssBgr(hex: string, alpha01 = 1): string {
  const clean = hex.replace("#", "").padEnd(6, "0");
  const r = clean.slice(0, 2).toUpperCase();
  const g = clean.slice(2, 4).toUpperCase();
  const b = clean.slice(4, 6).toUpperCase();
  const a = Math.round((1 - Math.max(0, Math.min(1, alpha01))) * 255)
    .toString(16)
    .padStart(2, "0")
    .toUpperCase();
  return `&H${a}${b}${g}${r}`;
}

export function serializeAss(
  cues: SubtitleCue[],
  style: SubtitleStyle,
  title = "Ramupod Subtitles"
): string {
  const primary = hexToAssBgr(style.textColor, 1);
  const outline = hexToAssBgr(style.outlineColor, 1);
  const back = hexToAssBgr(
    style.backgroundColor,
    style.backgroundMode === "none" ? 0 : style.backgroundOpacity
  );
  const borderStyle =
    style.backgroundMode === "solid" || style.backgroundMode === "boxed" ? 3 : 1;
  const alignment =
    style.anchor === "bottom-left"
      ? 1
      : style.anchor === "bottom-center"
        ? 2
        : style.anchor === "bottom-right"
          ? 3
          : style.anchor === "middle-left"
            ? 4
            : style.anchor === "center"
              ? 5
              : style.anchor === "middle-right"
                ? 6
                : style.anchor === "top-left"
                  ? 7
                  : style.anchor === "top-center"
                    ? 8
                    : 9;

  const header = [
    "[Script Info]",
    `Title: ${title}`,
    "ScriptType: v4.00+",
    "PlayResX: 1920",
    "PlayResY: 1080",
    "",
    "[V4+ Styles]",
    "Format: Name, Fontname, Fontsize, PrimaryColour, SecondaryColour, OutlineColour, BackColour, Bold, Italic, Underline, StrikeOut, ScaleX, ScaleY, Spacing, Angle, BorderStyle, Outline, Shadow, Alignment, MarginL, MarginR, MarginV, Encoding",
    `Style: Default,Arial,${Math.round(style.fontSizePx * 2)},${primary},${primary},${outline},${back},${style.fontWeight >= 700 ? -1 : 0},${style.italic ? -1 : 0},0,0,100,100,${style.letterSpacingPx},0,${borderStyle},${style.outlineWidthPx},${style.shadowBlurPx > 0 ? 1 : 0},${alignment},40,40,48,1`,
    "",
    "[Events]",
    "Format: Layer, Start, End, Style, Name, MarginL, MarginR, MarginV, Effect, Text",
  ];

  const events = [...cues]
    .sort((a, b) => a.startMs - b.startMs)
    .map((cue) => {
      const text = cue.text.replace(/\n/g, "\\N");
      return `Dialogue: 0,${formatAssTimestamp(cue.startMs)},${formatAssTimestamp(cue.endMs)},Default,${cue.speaker ?? ""},0,0,0,,${text}`;
    });

  return [...header, ...events, ""].join("\n");
}

export function serializeTranscriptTxt(
  cues: SubtitleCue[],
  options: {
    includeTimestamps?: boolean;
    includeSpeakers?: boolean;
    includeNumbers?: boolean;
  } = {}
): string {
  return [...cues]
    .sort((a, b) => a.startMs - b.startMs)
    .map((cue, idx) => {
      const prefixParts: string[] = [];
      if (options.includeNumbers) prefixParts.push(`${idx + 1}.`);
      if (options.includeTimestamps) {
        prefixParts.push(
          `[${formatVttTimestamp(cue.startMs)} - ${formatVttTimestamp(cue.endMs)}]`
        );
      }
      if (options.includeSpeakers && cue.speaker) prefixParts.push(`${cue.speaker}:`);
      const prefix = prefixParts.length ? `${prefixParts.join(" ")} ` : "";
      return `${prefix}${cue.text}`;
    })
    .join("\n");
}

export function serializeCsv(cues: SubtitleCue[]): string {
  const header = "start,end,text,speaker";
  const rows = [...cues]
    .sort((a, b) => a.startMs - b.startMs)
    .map((cue) => {
      const esc = (s: string) => `"${s.replaceAll('"', '""')}"`;
      return `${esc(formatVttTimestamp(cue.startMs))},${esc(formatVttTimestamp(cue.endMs))},${esc(cue.text)},${esc(cue.speaker ?? "")}`;
    });
  return [header, ...rows].join("\n");
}

export function getFormatConversionWarnings(
  format: SubtitleFormat,
  style: SubtitleStyle
): string[] {
  const warnings: string[] = [];
  if (
    format === "srt" &&
    (style.backgroundMode !== "none" || style.anchor !== "bottom-center")
  ) {
    warnings.push(
      "SRT stores plain text and timing only; box backgrounds and custom positioning are not preserved."
    );
  }
  if (format === "vtt" && style.backgroundMode === "boxed") {
    warnings.push(
      "VTT has limited player support for rounded box backgrounds; use ASS or burned-in video for exact styling."
    );
  }
  return warnings;
}
