const HTML_TAG_PATTERN = /<\/?[a-z!][^>]*>/i;

function unescapeStringBody(raw: string): string {
  return raw
    .replace(/\\u([0-9a-fA-F]{4})/g, (_, hex: string) =>
      String.fromCharCode(parseInt(hex, 16))
    )
    .replace(/\\r\\n/g, "\n")
    .replace(/\\n/g, "\n")
    .replace(/\\r/g, "\n")
    .replace(/\\t/g, "  ")
    .replace(/\\"/g, '"')
    .replace(/\\'/g, "'")
    .replace(/\\\//g, "/")
    .replace(/\\\\/g, "\\");
}

/**
 * Detects and unescapes stringified HTML (e.g. JSON-encoded `"<div>\\n...</div>"`,
 * single-quoted JS strings, or unquoted escaped snippets like `<div class=\\"a\\">\\n`).
 * Returns the unescaped HTML string, or `null` if the input is already normal HTML/text.
 */
export function parseStringifiedHtml(raw: string): string | null {
  const trimmed = raw.trim();
  if (!trimmed) return null;

  // 1. Double-quoted JSON string: "<div>\n  ...</div>"
  if (trimmed.startsWith('"') && trimmed.endsWith('"') && trimmed.length >= 2) {
    try {
      const parsed: unknown = JSON.parse(trimmed);
      if (typeof parsed === "string" && HTML_TAG_PATTERN.test(parsed)) {
        return parsed;
      }
    } catch {
      // Fall through to unquoted/heuristic check
    }
  }

  // 2. Single-quoted JS string: '<div>\n  ...</div>'
  if (trimmed.startsWith("'") && trimmed.endsWith("'") && trimmed.length >= 2) {
    const inner = trimmed.slice(1, -1);
    const unescaped = unescapeStringBody(inner);
    if (HTML_TAG_PATTERN.test(unescaped)) {
      return unescaped;
    }
  }

  // 3. Unquoted escaped HTML string (e.g. copied from inside quotes in JSON/logs)
  const hasEscapes = /\\(?:n|r|t|"|'|\/|u003[cCeE])/.test(raw);
  if (hasEscapes) {
    const unescaped = unescapeStringBody(raw);
    if (unescaped !== raw && HTML_TAG_PATTERN.test(unescaped)) {
      return unescaped;
    }
  }

  return null;
}
