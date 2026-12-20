export type ConversionDirection = "csv-to-json" | "json-to-csv";
export type Delimiter = "," | ";" | "\t";
export const maxInputBytes = 2 * 1024 * 1024;
export const maxRows = 10000;
export const maxColumns = 200;

export interface TabularResult {
  output: string;
  rows: number;
  columns: number;
}

export interface HeaderAdjustment {
  index: number;
  original: string;
  resolved: string;
  reason: "empty" | "duplicate";
}

export interface ParsedCsvTable {
  headers: string[];
  uniqueHeaders: string[];
  headerAdjustments: HeaderAdjustment[];
  rows: string[][];
}

export interface CleanResult {
  rows: string[][];
  affectedRows: number;
}

export function detectDelimiter(input: string): Delimiter {
  const text = input.replace(/^\uFEFF/, "");
  if (!text.trim()) return ",";

  const candidates: Delimiter[] = [",", ";", "\t"];
  const countsByLine: Record<Delimiter, number[]> = { ",": [], ";": [], "\t": [] };

  let inQuotes = false;
  let lineCounts: Record<Delimiter, number> = { ",": 0, ";": 0, "\t": 0 };
  let lineHasContent = false;
  let collectedLines = 0;

  for (let i = 0; i < text.length && collectedLines < 15; i++) {
    const ch = text[i];
    if (inQuotes) {
      if (ch === '"') {
        if (text[i + 1] === '"') i++;
        else inQuotes = false;
      }
      continue;
    }
    if (ch === '"') {
      inQuotes = true;
      lineHasContent = true;
    } else if (ch === "\r" || ch === "\n") {
      if (lineHasContent) {
        for (const d of candidates) countsByLine[d].push(lineCounts[d]);
        collectedLines++;
      }
      lineCounts = { ",": 0, ";": 0, "\t": 0 };
      lineHasContent = false;
      if (ch === "\r" && text[i + 1] === "\n") i++;
    } else {
      lineHasContent = true;
      if (ch === "," || ch === ";" || ch === "\t") {
        lineCounts[ch]++;
      }
    }
  }
  if (lineHasContent && collectedLines < 15) {
    for (const d of candidates) countsByLine[d].push(lineCounts[d]);
  }

  let best: Delimiter = ",";
  let bestScore = -1;

  for (const d of candidates) {
    const counts = countsByLine[d];
    if (!counts.length) continue;
    const total = counts.reduce((sum, n) => sum + n, 0);
    if (total === 0) continue;
    const first = counts[0];
    const consistentLines = counts.filter((c) => c === first && c > 0).length;
    const score = consistentLines * 1000 + total;
    if (score > bestScore) {
      bestScore = score;
      best = d;
    }
  }

  return best;
}

export function parseCsv(input: string, delimiter: Delimiter): string[][] {
  const text = input.replace(/^\uFEFF/, "");
  const rows: string[][] = [];
  let row: string[] = [],
    field = "",
    quoted = false,
    closed = false,
    touched = false;
  function finishField() {
    row.push(field);
    field = "";
    closed = false;
    if (row.length > maxColumns) throw new Error("Use no more than 200 columns.");
  }
  function finishRow() {
    if (touched || row.length || field.length) {
      finishField();
      rows.push(row);
      if (rows.length > maxRows + 1)
        throw new Error("Use no more than 10,000 data rows.");
    }
    row = [];
    field = "";
    closed = false;
    touched = false;
  }
  for (let i = 0; i < text.length; i++) {
    const char = text[i];
    if (quoted) {
      if (char === '"') {
        if (text[i + 1] === '"') {
          field += '"';
          i++;
        } else {
          quoted = false;
          closed = true;
        }
      } else field += char;
      continue;
    }
    if (char === delimiter) {
      finishField();
      touched = true;
    } else if (char === "\r" || char === "\n") {
      finishRow();
      if (char === "\r" && text[i + 1] === "\n") i++;
    } else if (char === '"') {
      if (closed || field.length)
        throw new Error(
          `Unexpected quote in CSV record ${rows.length + 1}. Quote the entire field and escape quotes as double quotes.`
        );
      quoted = true;
      touched = true;
    } else {
      if (closed)
        throw new Error(
          `Unexpected content after a closing quote in CSV record ${rows.length + 1}.`
        );
      field += char;
      touched = true;
    }
  }
  if (quoted) throw new Error("Unclosed quoted field. Add its closing double quote.");
  finishRow();
  return rows;
}

export function normalizeUniqueHeaders(rawHeaders: string[]): {
  uniqueHeaders: string[];
  adjustments: HeaderAdjustment[];
} {
  const seen = new Set<string>();
  const uniqueHeaders: string[] = [];
  const adjustments: HeaderAdjustment[] = [];

  for (let i = 0; i < rawHeaders.length; i++) {
    const original = rawHeaders[i];
    const trimmed = original.trim();
    const isEmpty = trimmed.length === 0;
    const base = isEmpty ? `Column ${i + 1}` : original;

    let resolved = base;
    let suffix = 2;
    while (seen.has(resolved)) {
      resolved = `${base} (${suffix++})`;
    }
    seen.add(resolved);
    uniqueHeaders.push(resolved);

    if (isEmpty) {
      adjustments.push({ index: i, original, resolved, reason: "empty" });
    } else if (resolved !== original) {
      adjustments.push({ index: i, original, resolved, reason: "duplicate" });
    }
  }

  return { uniqueHeaders, adjustments };
}

export function parseCsvTable(
  input: string,
  delimiter: Delimiter,
  hasHeader: boolean
): ParsedCsvTable {
  if (![",", ";", "\t"].includes(delimiter)) {
    throw new Error("Choose a supported delimiter.");
  }
  if (new TextEncoder().encode(input).byteLength > maxInputBytes) {
    throw new Error("Keep input within 2 MB of UTF-8 text.");
  }
  if (!input.trim()) {
    throw new Error("Enter some data first.");
  }

  const parsed = parseCsv(input, delimiter);
  if (!parsed.length) {
    throw new Error("Enter some data first.");
  }

  const columnCount = parsed[0].length;
  for (let i = 1; i < parsed.length; i++) {
    if (parsed[i].length !== columnCount) {
      throw new Error(
        `CSV record ${i + 1} has ${parsed[i].length} fields; expected ${columnCount}. Check the delimiter or quote fields that contain it.`
      );
    }
  }

  const headers = hasHeader
    ? parsed[0]
    : Array.from({ length: columnCount }, (_, i) => `Column ${i + 1}`);
  const rows = hasHeader ? parsed.slice(1) : parsed;

  if (rows.length > maxRows) {
    throw new Error("Use no more than 10,000 data rows.");
  }

  const { uniqueHeaders, adjustments } = normalizeUniqueHeaders(headers);
  return {
    headers,
    uniqueHeaders,
    headerAdjustments: adjustments,
    rows,
  };
}

export function trimTableWhitespace(rows: string[][]): CleanResult {
  let affectedRows = 0;
  const next = rows.map((row) => {
    let changed = false;
    const trimmedRow = row.map((cell) => {
      const t = cell.trim();
      if (t !== cell) changed = true;
      return t;
    });
    if (changed) affectedRows++;
    return trimmedRow;
  });
  return { rows: next, affectedRows };
}

export function removeEmptyRows(rows: string[][]): CleanResult {
  const next = rows.filter((row) => row.some((cell) => cell !== ""));
  return {
    rows: next,
    affectedRows: rows.length - next.length,
  };
}

export function removeDuplicateRows(rows: string[][]): CleanResult {
  const seen = new Set<string>();
  const next: string[][] = [];
  for (const row of rows) {
    const key = JSON.stringify(row);
    if (!seen.has(key)) {
      seen.add(key);
      next.push(row);
    }
  }
  return {
    rows: next,
    affectedRows: rows.length - next.length,
  };
}

export function escapeCsvCell(
  value: unknown,
  delimiter: Delimiter,
  spreadsheetSafe = false
): string {
  let text =
    value === null || value === undefined
      ? ""
      : typeof value === "object"
        ? JSON.stringify(value)
        : String(value);
  if (spreadsheetSafe && typeof value === "string" && /^[\t\r\n ]*[=+\-@]/.test(text))
    text = "'" + text;
  return text.includes(delimiter) || /["\r\n]/.test(text)
    ? `"${text.replaceAll('"', '""')}"`
    : text;
}

export function serializeCsvTable(
  headers: string[],
  rows: string[][],
  delimiter: Delimiter,
  hasHeader: boolean,
  spreadsheetSafe = false
): string {
  const lines: string[] = [];
  if (hasHeader && headers.length) {
    lines.push(
      headers.map((h) => escapeCsvCell(h, delimiter, spreadsheetSafe)).join(delimiter)
    );
  }
  for (const row of rows) {
    lines.push(
      row.map((cell) => escapeCsvCell(cell, delimiter, spreadsheetSafe)).join(delimiter)
    );
  }
  return lines.join("\r\n");
}

export function tableToJson(uniqueHeaders: string[], rows: string[][]): string {
  const objects = rows.map((row) =>
    Object.fromEntries(uniqueHeaders.map((header, idx) => [header, row[idx] ?? ""]))
  );
  return JSON.stringify(objects, null, 2);
}

export function convertTabular(
  input: string,
  direction: ConversionDirection,
  delimiter: Delimiter,
  spreadsheetSafe = false
): TabularResult {
  if (![",", ";", "\t"].includes(delimiter))
    throw new Error("Choose a supported delimiter.");
  if (new TextEncoder().encode(input).byteLength > maxInputBytes)
    throw new Error("Keep input within 2 MB of UTF-8 text.");
  if (!input.trim()) throw new Error("Enter some data first.");
  if (direction === "csv-to-json") {
    const [headers, ...data] = parseCsv(input, delimiter);
    if (!headers?.length || headers.some((header) => !header.trim()))
      throw new Error("The first CSV record must contain a name for every column.");
    if (new Set(headers).size !== headers.length)
      throw new Error("Column names must be unique. Rename duplicate headers.");
    const objects = data.map((values, index) => {
      if (values.length !== headers.length)
        throw new Error(
          `CSV record ${index + 2} has ${values.length} fields; expected ${headers.length}. Check the delimiter or quote fields that contain it.`
        );
      return Object.fromEntries(
        headers.map((header, column) => [header, values[column]])
      );
    });
    return {
      output: JSON.stringify(objects, null, 2),
      rows: data.length,
      columns: headers.length,
    };
  }
  const data: unknown = JSON.parse(input);
  if (
    !Array.isArray(data) ||
    data.some((row) => row === null || typeof row !== "object" || Array.isArray(row))
  )
    throw new Error('JSON must be an array of objects, such as [{"name":"Ramu"}].');
  if (data.length > maxRows) throw new Error("Use no more than 10,000 data rows.");
  const records = data as Record<string, unknown>[];
  const columns = new Set<string>();
  for (const record of records)
    for (const key of Object.keys(record)) {
      if (!key.trim()) throw new Error("Object keys must contain a column name.");
      columns.add(key);
      if (columns.size > maxColumns) throw new Error("Use no more than 200 columns.");
    }
  const headers = [...columns];
  if (records.length && !headers.length)
    throw new Error("Add at least one named property to your objects.");
  const output = headers.length
    ? [
        headers.map((h) => escapeCsvCell(h, delimiter, spreadsheetSafe)).join(delimiter),
        ...records.map((row) =>
          headers
            .map((header) =>
              escapeCsvCell(
                Object.hasOwn(row, header) ? row[header] : undefined,
                delimiter,
                spreadsheetSafe
              )
            )
            .join(delimiter)
        ),
      ].join("\r\n")
    : "";
  return { output, rows: records.length, columns: headers.length };
}
