export interface ClozeSegment {
  type: "text" | "cloze";
  value: string;
  groupIndex?: number;
}

/**
 * Parses `{{word}}` or `{{c1::word}}` cloze deletions.
 */
export function parseClozeSegments(raw: string): ClozeSegment[] {
  const segments: ClozeSegment[] = [];
  const re = /\{\{(?:c(\d+)::)?([\s\S]+?)\}\}/g;
  let lastIndex = 0;
  let match: RegExpExecArray | null;

  while ((match = re.exec(raw)) !== null) {
    if (match.index > lastIndex) {
      segments.push({ type: "text", value: raw.slice(lastIndex, match.index) });
    }
    segments.push({
      type: "cloze",
      value: match[2],
      groupIndex: match[1] ? Number(match[1]) : 1,
    });
    lastIndex = re.lastIndex;
  }

  if (lastIndex < raw.length) {
    segments.push({ type: "text", value: raw.slice(lastIndex) });
  }
  return segments;
}

export function renderClozePrompt(raw: string): string {
  const segments = parseClozeSegments(raw);
  return segments
    .map((s) => (s.type === "cloze" ? "[ _____ ]" : s.value))
    .join("");
}

export function renderClozeAnswer(raw: string): string {
  const segments = parseClozeSegments(raw);
  return segments
    .map((s) => (s.type === "cloze" ? s.value : s.value))
    .join("");
}

export function escapeHtml(raw: string): string {
  return raw
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#39;");
}

/**
 * Safely formats plain text with lightweight Markdown (**bold**, *italic*, __underline__,
 * `inline code`, fenced ```code``` blocks, and lists) after strict HTML escaping.
 */
export function formatFlashcardSafeHtml(raw: string): string {
  const escaped = escapeHtml(raw.trim());
  if (!escaped) return "";

  // Fenced code blocks
  let html = escaped.replace(
    /```([a-zA-Z0-9_-]*)\n([\s\S]*?)```/g,
    (_m, lang, code) =>
      `<pre data-lang="${lang || "text"}"><code>${code}</code></pre>`
  );

  // Inline formatting
  html = html
    .replace(/`([^`\n]+)`/g, "<code>$1</code>")
    .replace(/\*\*([^*]+)\*\*/g, "<strong>$1</strong>")
    .replace(/__([^_]+)__/g, "<u>$1</u>")
    .replace(/\*([^*\n]+)\*/g, "<em>$1</em>");

  // Line breaks outside <pre>
  html = html.replace(/\n/g, "<br />");
  return html;
}
