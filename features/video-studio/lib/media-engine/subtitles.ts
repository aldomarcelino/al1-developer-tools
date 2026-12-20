import type { SubtitleSegment } from "./types.ts";

function parseSrtTime(raw: string): number | null {
  const normalized = raw.trim().replace(",", ".");
  const match = normalized.match(/^(?:(\d+):)?(\d{1,2}):(\d{2})(?:\.(\d{1,3}))?$/);
  if (!match) return null;
  const hours = match[1] ? Number(match[1]) : 0;
  const minutes = Number(match[2]);
  const seconds = Number(match[3]);
  const ms = match[4] ? Number(match[4].padEnd(3, "0")) : 0;
  if (minutes >= 60 || seconds >= 60) return null;
  return hours * 3600 + minutes * 60 + seconds + ms / 1000;
}

function formatSrtTime(seconds: number, separator: "," | "."): string {
  const safe = Math.max(0, Number.isFinite(seconds) ? seconds : 0);
  const totalMs = Math.round(safe * 1000);
  const hours = Math.floor(totalMs / 3_600_000);
  const minutes = Math.floor((totalMs % 3_600_000) / 60_000);
  const secs = Math.floor((totalMs % 60_000) / 1000);
  const ms = totalMs % 1000;
  const pad2 = (n: number) => String(n).padStart(2, "0");
  const pad3 = (n: number) => String(n).padStart(3, "0");
  return `${pad2(hours)}:${pad2(minutes)}:${pad2(secs)}${separator}${pad3(ms)}`;
}

export function parseSubtitles(content: string): SubtitleSegment[] {
  const cleaned = content
    .replace(/^\uFEFF/, "")
    .replace(/\r\n/g, "\n")
    .replace(/\r/g, "\n");
  const blocks = cleaned.split(/\n{2,}/);
  const segments: SubtitleSegment[] = [];

  for (const block of blocks) {
    const lines = block
      .split("\n")
      .map((l) => l.trimEnd())
      .filter((l) => l.trim().length > 0);
    if (!lines.length) continue;

    // Skip WEBVTT header or NOTE blocks
    if (lines[0].startsWith("WEBVTT") || lines[0].startsWith("NOTE")) {
      continue;
    }

    const timeLineIdx = lines.findIndex((line) => line.includes("-->"));
    if (timeLineIdx === -1) continue;

    const timeLine = lines[timeLineIdx];
    const [startRaw, endAndSettings] = timeLine.split("-->");
    if (!startRaw || !endAndSettings) continue;

    const endRaw = endAndSettings.trim().split(/\s+/)[0] ?? "";
    const startTime = parseSrtTime(startRaw);
    const endTime = parseSrtTime(endRaw);
    if (startTime === null || endTime === null || endTime <= startTime) continue;

    const text = lines
      .slice(timeLineIdx + 1)
      .join("\n")
      .trim();
    if (!text) continue;

    segments.push({
      id: `sub-${segments.length + 1}-${Math.round(startTime * 1000)}`,
      startTime,
      endTime,
      text,
    });
  }

  return segments.sort((a, b) => a.startTime - b.startTime);
}

export function serializeSrt(segments: SubtitleSegment[]): string {
  return [...segments]
    .sort((a, b) => a.startTime - b.startTime)
    .map(
      (seg, index) =>
        `${index + 1}\n${formatSrtTime(seg.startTime, ",")} --> ${formatSrtTime(seg.endTime, ",")}\n${seg.text}`
    )
    .join("\n\n")
    .concat(segments.length ? "\n" : "");
}

export function serializeVtt(segments: SubtitleSegment[]): string {
  const body = [...segments]
    .sort((a, b) => a.startTime - b.startTime)
    .map(
      (seg) =>
        `${formatSrtTime(seg.startTime, ".")} --> ${formatSrtTime(seg.endTime, ".")}\n${seg.text}`
    )
    .join("\n\n");
  return `WEBVTT\n\n${body}${segments.length ? "\n" : ""}`;
}

export function shiftSubtitles(
  segments: SubtitleSegment[],
  deltaSeconds: number
): SubtitleSegment[] {
  return segments
    .map((seg) => {
      const startTime = Math.max(0, seg.startTime + deltaSeconds);
      const endTime = Math.max(startTime + 0.1, seg.endTime + deltaSeconds);
      return { ...seg, startTime, endTime };
    })
    .filter((seg) => seg.endTime > seg.startTime);
}

export function splitSubtitleSegment(
  segment: SubtitleSegment
): [SubtitleSegment, SubtitleSegment] {
  const mid = (segment.startTime + segment.endTime) / 2;
  const words = segment.text.trim().split(/\s+/);
  const halfWords = Math.max(1, Math.ceil(words.length / 2));
  const firstText = words.slice(0, halfWords).join(" ");
  const secondText = words.slice(halfWords).join(" ") || firstText;

  return [
    { ...segment, endTime: mid, text: firstText },
    {
      id: `${segment.id}-split`,
      startTime: mid,
      endTime: segment.endTime,
      text: secondText,
    },
  ];
}

export function mergeAdjacentSubtitles(
  first: SubtitleSegment,
  second: SubtitleSegment
): SubtitleSegment {
  return {
    id: first.id,
    startTime: Math.min(first.startTime, second.startTime),
    endTime: Math.max(first.endTime, second.endTime),
    text: `${first.text.trim()}\n${second.text.trim()}`.trim(),
  };
}

export function replaceSubtitleText(
  segments: SubtitleSegment[],
  search: string,
  replacement: string,
  caseSensitive = false
): SubtitleSegment[] {
  if (!search) return segments;
  const flags = caseSensitive ? "g" : "gi";
  const escaped = search.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  const regex = new RegExp(escaped, flags);
  return segments.map((seg) => ({
    ...seg,
    text: seg.text.replace(regex, replacement),
  }));
}
