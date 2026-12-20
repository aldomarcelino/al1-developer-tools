import type { TextCompareSettings } from "../types/index.ts";

export function detectRepeatedEdgeLines(pagesLines: string[][]): Set<string> {
  const repeated = new Set<string>();
  if (pagesLines.length < 3) return repeated;

  const counts = new Map<string, number>();
  for (const lines of pagesLines) {
    const nonEmpty = lines.map((l) => l.trim()).filter(Boolean);
    if (!nonEmpty.length) continue;
    const candidates = new Set<string>();
    candidates.add(nonEmpty[0]);
    candidates.add(nonEmpty[nonEmpty.length - 1]);
    for (const c of candidates) {
      counts.set(c, (counts.get(c) ?? 0) + 1);
    }
  }

  const threshold = Math.max(2, Math.ceil(pagesLines.length * 0.6));
  for (const [line, count] of counts) {
    if (count >= threshold && line.length <= 140) {
      repeated.add(line);
    }
  }
  return repeated;
}

export function normalizePageText(
  lines: string[],
  settings: TextCompareSettings,
  repeatedEdges?: Set<string>
): string {
  let working = [...lines];

  if (settings.ignoreRepeatedHeadersFooters && repeatedEdges?.size) {
    working = working.filter((line) => !repeatedEdges.has(line.trim()));
  }

  let text = working.join(settings.normalizeLineBreaks ? "\n" : "\r\n");

  if (settings.normalizeUnicode) {
    text = text.normalize("NFKC");
  }
  if (settings.normalizeLineBreaks) {
    text = text.replace(/\r\n?/g, "\n");
  }
  if (settings.ignoreExtraWhitespace) {
    text = text
      .split("\n")
      .map((line) => line.replace(/[ \t]+/g, " ").trim())
      .filter((line) => line.length > 0)
      .join("\n");
  }
  if (settings.ignoreCase) {
    text = text.toLowerCase();
  }
  if (settings.ignorePunctuation) {
    text = text.replace(/[\p{P}\p{S}]/gu, "");
  }

  return text;
}

export function tokenizeForDiff(
  text: string,
  granularity: TextCompareSettings["granularity"]
): string[] {
  if (!text) return [];
  if (granularity === "line") {
    return text
      .split(/\n/)
      .filter((line, idx, arr) => idx < arr.length - 1 || line !== "");
  }
  // Word-level tokens preserving spaces and newlines as separate tokens for readable reconstruction
  return text.match(/\S+|\n|[ \t]+/g) ?? [];
}
