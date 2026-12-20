import type { CardType, Deck, Flashcard } from "./types.ts";

export interface ParsedBulkRow {
  rowIndex: number;
  front: string;
  back: string;
  hint?: string;
  tags: string[];
  type: CardType;
  duplicate?: boolean;
  error?: string;
}

export type BulkDelimiterMode = "auto" | "tab" | "pipe" | "comma" | "qa";

/**
 * Parses RFC-4180 CSV/TSV text handling quoted fields, embedded commas,
 * multiline fields, and UTF-8 BOM without silently discarding rows.
 */
export function parseDelimitedRecords(raw: string, delimiter: string): string[][] {
  const cleaned = raw.replace(/^\uFEFF/, "");
  const rows: string[][] = [];
  let row: string[] = [];
  let field = "";
  let inQuotes = false;

  for (let i = 0; i < cleaned.length; i++) {
    const ch = cleaned[i];
    if (ch === '"') {
      if (inQuotes && cleaned[i + 1] === '"') {
        field += '"';
        i++;
      } else {
        inQuotes = !inQuotes;
      }
    } else if (ch === delimiter && !inQuotes) {
      row.push(field.trim());
      field = "";
    } else if ((ch === "\n" || ch === "\r") && !inQuotes) {
      if (ch === "\r" && cleaned[i + 1] === "\n") i++;
      row.push(field.trim());
      if (row.some((cell) => cell.length > 0)) {
        rows.push(row);
      }
      row = [];
      field = "";
    } else {
      field += ch;
    }
  }
  row.push(field.trim());
  if (row.some((cell) => cell.length > 0)) {
    rows.push(row);
  }
  return rows;
}

export function detectBulkDelimiter(raw: string): BulkDelimiterMode {
  if (
    /^\s*(?:Question|Q|\d+\.)\s*[:.]/im.test(raw) &&
    /^\s*(?:Answer|A)\s*:/im.test(raw)
  ) {
    return "qa";
  }
  const firstLine = raw.split(/\r?\n/)[0] ?? "";
  if (firstLine.includes("\t")) return "tab";
  if (firstLine.includes("|")) return "pipe";
  return "comma";
}

export function parseBulkFlashcards(
  raw: string,
  mode: BulkDelimiterMode = "auto",
  existingFronts: Set<string> = new Set(),
  defaultType: CardType = "qa"
): ParsedBulkRow[] {
  const trimmed = raw.replace(/^\uFEFF/, "").trim();
  if (!trimmed) return [];

  const resolved = mode === "auto" ? detectBulkDelimiter(trimmed) : mode;
  const parsed: ParsedBulkRow[] = [];
  const seen = new Set<string>(existingFronts);

  if (resolved === "qa") {
    const lines = trimmed.split(/\r?\n/);
    let currentQ = "";
    let currentA = "";
    let rowIdx = 0;

    const flush = () => {
      if (!currentQ && !currentA) return;
      rowIdx++;
      const norm = currentQ.toLowerCase();
      const dup = seen.has(norm);
      if (norm) seen.add(norm);
      parsed.push({
        rowIndex: rowIdx,
        front: currentQ,
        back: currentA,
        tags: [],
        type: defaultType,
        duplicate: dup,
        error: !currentQ ? "Missing question" : !currentA ? "Missing answer" : undefined,
      });
      currentQ = "";
      currentA = "";
    };

    for (const line of lines) {
      const qMatch = /^(?:Question|Q|\d+\.)\s*[:.]?\s*(.+)$/i.exec(line.trim());
      const aMatch = /^(?:Answer|A)\s*:\s*(.+)$/i.exec(line.trim());
      if (qMatch) {
        flush();
        currentQ = qMatch[1].trim();
      } else if (aMatch) {
        currentA = aMatch[1].trim();
      } else if (line.trim()) {
        if (currentA) currentA += `\n${line.trim()}`;
        else if (currentQ) currentQ += `\n${line.trim()}`;
      }
    }
    flush();
    return parsed;
  }

  const sep = resolved === "tab" ? "\t" : resolved === "pipe" ? "|" : ",";
  const records = parseDelimitedRecords(trimmed, sep);

  records.forEach((cols, idx) => {
    // Skip obvious CSV header row
    if (
      idx === 0 &&
      cols[0]?.toLowerCase() === "front" &&
      cols[1]?.toLowerCase() === "back"
    ) {
      return;
    }

    const front = (cols[0] ?? "").trim();
    const back = (cols[1] ?? "").trim();
    const hint = cols[2]?.trim() || undefined;
    const tags = cols[3]
      ? cols[3]
          .split(/[;,]/)
          .map((t) => t.trim())
          .filter(Boolean)
      : [];

    const norm = front.toLowerCase();
    const duplicate = norm.length > 0 && seen.has(norm);
    if (norm) seen.add(norm);

    let error: string | undefined;
    if (!front) error = "Missing front content";
    else if (!back) error = "Missing back content";

    parsed.push({
      rowIndex: idx + 1,
      front,
      back,
      hint,
      tags,
      type: front.includes("{{") ? "cloze" : defaultType,
      duplicate,
      error,
    });
  });

  return parsed;
}

/**
 * Neutralizes spreadsheet formula injection (=, +, -, @, tab, CR) on CSV/TSV export.
 */
export function sanitizeSpreadsheetCell(value: string): string {
  const safe = /^[=+\-@\t\r]/.test(value) ? `'${value}` : value;
  return safe;
}

export function exportCardsToCsv(cards: Flashcard[]): string {
  const esc = (v: string) => {
    const safe = sanitizeSpreadsheetCell(v);
    return /[",\n\r]/.test(safe) ? `"${safe.replaceAll('"', '""')}"` : safe;
  };
  const header = "Front,Back,Hint,Tags,Type";
  const rows = cards.map((c) =>
    [
      esc(c.front),
      esc(c.back),
      esc(c.hint ?? ""),
      esc(c.tags.join("; ")),
      esc(c.type),
    ].join(",")
  );
  return [header, ...rows].join("\n");
}

export function exportCardsToAnkiTsv(cards: Flashcard[]): string {
  const esc = (v: string) =>
    sanitizeSpreadsheetCell(v).replace(/\t/g, "    ").replace(/\r?\n/g, "<br>");
  const header = "#separator:tab\n#html:true";
  const rows = cards.map(
    (c) => `${esc(c.front)}\t${esc(c.back)}\t${esc(c.tags.join(" "))}`
  );
  return `${header}\n${rows.join("\n")}`;
}

export function exportDeckBackupJson(deck: Deck, cards: Flashcard[]): string {
  return JSON.stringify({ version: 1, deck, cards }, null, 2);
}
