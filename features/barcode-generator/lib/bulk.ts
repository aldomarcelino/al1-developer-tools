import { BRAND_COLORS } from "../../../lib/brand-colors.ts";
import { FORMAT_MAP, type BarcodeFormatId } from "./formats.ts";
import { renderBarcodeSvg, type BarcodeAppearanceOptions } from "./render.ts";
import { sanitizeFilename, svgToRasterBlob } from "./export.ts";

export interface BulkInputItem {
  id: string;
  value: string;
  format: BarcodeFormatId;
  name?: string;
  sku?: string;
  price?: string;
}

export interface BulkResultItem extends BulkInputItem {
  valid: boolean;
  normalizedValue: string;
  svg?: string;
  width?: number;
  height?: number;
  error?: string;
  warnings: string[];
}

export interface SequentialConfig {
  prefix: string;
  suffix: string;
  start: number;
  mode: "quantity" | "end";
  quantity: number;
  end: number;
  increment: number;
  padding: number;
}

export interface CsvColumnMapping {
  value: number; // -1 if unmapped
  format: number;
  name: number;
  sku: number;
  price: number;
}

export interface ParsedCsvData {
  headers: string[];
  rows: string[][];
  mapping: CsvColumnMapping;
  errors: string[];
}

export const MAX_BULK_ITEMS = 2500;

export function parseManualLines(
  text: string,
  defaultFormat: BarcodeFormatId
): BulkInputItem[] {
  return text
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter((line) => line.length > 0)
    .slice(0, MAX_BULK_ITEMS)
    .map((value, idx) => ({
      id: `manual-${idx}-${value.slice(0, 12)}`,
      value,
      format: defaultFormat,
    }));
}

function splitCsvLine(line: string, delimiter: string): string[] {
  const result: string[] = [];
  let current = "";
  let inQuotes = false;

  for (let i = 0; i < line.length; i++) {
    const ch = line[i];
    if (ch === '"') {
      if (inQuotes && line[i + 1] === '"') {
        current += '"';
        i++;
      } else {
        inQuotes = !inQuotes;
      }
    } else if (ch === delimiter && !inQuotes) {
      result.push(current.trim());
      current = "";
    } else {
      current += ch;
    }
  }
  result.push(current.trim());
  return result;
}

export function parseCsvText(csvText: string): ParsedCsvData {
  const cleaned = csvText.replace(/^\uFEFF/, "").trim();
  if (!cleaned) {
    return {
      headers: [],
      rows: [],
      mapping: { value: -1, format: -1, name: -1, sku: -1, price: -1 },
      errors: ["CSV file is empty."],
    };
  }

  const lines = cleaned.split(/\r?\n/).filter((l) => l.trim().length > 0);
  if (lines.length === 0) {
    return {
      headers: [],
      rows: [],
      mapping: { value: -1, format: -1, name: -1, sku: -1, price: -1 },
      errors: ["No rows found in CSV."],
    };
  }

  const firstLine = lines[0];
  const commaCount = (firstLine.match(/,/g) || []).length;
  const semiCount = (firstLine.match(/;/g) || []).length;
  const tabCount = (firstLine.match(/\t/g) || []).length;
  const delimiter =
    tabCount > commaCount && tabCount > semiCount
      ? "\t"
      : semiCount > commaCount
        ? ";"
        : ",";

  const headers = splitCsvLine(firstLine, delimiter);
  const rows = lines
    .slice(1, MAX_BULK_ITEMS + 1)
    .map((line) => splitCsvLine(line, delimiter));
  const errors: string[] = [];

  if (rows.length === 0) {
    errors.push("CSV has a header row but no data rows.");
  }
  if (lines.length - 1 > MAX_BULK_ITEMS) {
    errors.push(
      `CSV exceeds ${MAX_BULK_ITEMS} rows; only the first ${MAX_BULK_ITEMS} rows are loaded.`
    );
  }

  const findHeader = (candidates: string[]) =>
    headers.findIndex((h) => candidates.includes(h.toLowerCase().trim()));

  const valueIdx = findHeader(["value", "barcode", "code", "ean", "upc", "gtin", "data"]);
  const mapping: CsvColumnMapping = {
    value: valueIdx >= 0 ? valueIdx : 0,
    format: findHeader(["format", "type", "symbology", "bcid"]),
    name: findHeader(["name", "product", "product_name", "title", "label"]),
    sku: findHeader(["sku", "item_code", "part_number"]),
    price: findHeader(["price", "amount", "cost"]),
  };

  return { headers, rows, mapping, errors };
}

export function resolveFormatAlias(
  raw: string | undefined,
  fallback: BarcodeFormatId
): BarcodeFormatId {
  if (!raw) return fallback;
  const norm = raw.toLowerCase().replace(/[\s_-]+/g, "");
  const aliasMap: Record<string, BarcodeFormatId> = {
    code128: "code128",
    code39: "code39",
    code93: "code93",
    ean13: "ean13",
    ean8: "ean8",
    upca: "upca",
    upce: "upce",
    itf14: "itf14",
    itf: "interleaved2of5",
    interleaved2of5: "interleaved2of5",
    msi: "msi",
    codabar: "rationalizedCodabar",
    rationalizedcodabar: "rationalizedCodabar",
  };
  if (norm in FORMAT_MAP) return norm as BarcodeFormatId;
  return aliasMap[norm] ?? fallback;
}

export function buildBulkItemsFromCsv(
  rows: string[][],
  mapping: CsvColumnMapping,
  defaultFormat: BarcodeFormatId
): BulkInputItem[] {
  if (mapping.value < 0) return [];
  const items: BulkInputItem[] = [];
  for (const [idx, row] of rows.entries()) {
    const value = (row[mapping.value] ?? "").trim();
    if (!value) continue;
    const format =
      mapping.format >= 0
        ? resolveFormatAlias(row[mapping.format], defaultFormat)
        : defaultFormat;
    items.push({
      id: `csv-${idx}-${value.slice(0, 10)}`,
      value,
      format,
      name: mapping.name >= 0 ? row[mapping.name]?.trim() || undefined : undefined,
      sku: mapping.sku >= 0 ? row[mapping.sku]?.trim() || undefined : undefined,
      price: mapping.price >= 0 ? row[mapping.price]?.trim() || undefined : undefined,
    });
  }
  return items;
}

export function generateSequentialValues(config: SequentialConfig): {
  values: string[];
  error?: string;
} {
  const step = Math.max(1, Math.floor(config.increment) || 1);
  const pad = Math.max(0, Math.min(20, Math.floor(config.padding) || 0));
  const start = Math.floor(config.start) || 0;

  let count = 0;
  if (config.mode === "quantity") {
    count = Math.max(0, Math.floor(config.quantity) || 0);
  } else {
    const end = Math.floor(config.end) || 0;
    if (end < start) {
      return {
        values: [],
        error: "Ending number must be greater than or equal to starting number.",
      };
    }
    count = Math.floor((end - start) / step) + 1;
  }

  if (count === 0) {
    return { values: [], error: "Quantity must be at least 1." };
  }
  if (count > MAX_BULK_ITEMS) {
    return {
      values: [],
      error: `Sequential batch is limited to ${MAX_BULK_ITEMS} barcodes per run (requested ${count}).`,
    };
  }

  const values: string[] = [];
  for (let i = 0; i < count; i++) {
    const num = start + i * step;
    const formatted = pad > 0 ? String(num).padStart(pad, "0") : String(num);
    values.push(`${config.prefix}${formatted}${config.suffix}`);
  }
  return { values };
}

export function processBulkSync(
  items: BulkInputItem[],
  appearance: BarcodeAppearanceOptions
): BulkResultItem[] {
  return items.map((item) => {
    const rendered = renderBarcodeSvg(item.format, item.value, appearance);
    if ("error" in rendered) {
      return {
        ...item,
        valid: false,
        normalizedValue: rendered.validation.normalizedValue,
        error: rendered.error,
        warnings: rendered.validation.warnings,
      };
    }
    return {
      ...item,
      valid: true,
      normalizedValue: rendered.validation.normalizedValue,
      svg: rendered.svg,
      width: rendered.width,
      height: rendered.height,
      warnings: rendered.validation.warnings,
    };
  });
}

/**
 * Processes bulk barcode generation in a Web Worker when supported, falling back
 * to chunked main-thread execution so the UI stays responsive.
 */
export async function processBulkBatch(
  items: BulkInputItem[],
  appearance: BarcodeAppearanceOptions,
  onProgress?: (completed: number, total: number) => void
): Promise<BulkResultItem[]> {
  if (items.length === 0) return [];

  if (typeof Worker !== "undefined") {
    try {
      return await new Promise<BulkResultItem[]>((resolve, reject) => {
        const worker = new Worker(new URL("./bulk.worker.ts", import.meta.url), {
          type: "module",
        });
        worker.onmessage = (event: MessageEvent) => {
          const msg = event.data;
          if (msg.type === "progress") {
            onProgress?.(msg.completed, msg.total);
          } else if (msg.type === "done") {
            worker.terminate();
            resolve(msg.results as BulkResultItem[]);
          } else if (msg.type === "error") {
            worker.terminate();
            reject(new Error(msg.message));
          }
        };
        worker.onerror = (err) => {
          worker.terminate();
          reject(err);
        };
        worker.postMessage({ items, appearance });
      });
    } catch {
      // Fallback to chunked processing if worker bundling is unavailable in the environment
    }
  }

  const results: BulkResultItem[] = [];
  const chunkSize = 25;
  for (let i = 0; i < items.length; i += chunkSize) {
    const slice = items.slice(i, i + chunkSize);
    results.push(...processBulkSync(slice, appearance));
    onProgress?.(Math.min(items.length, i + chunkSize), items.length);
    await new Promise((r) => setTimeout(r, 0));
  }
  return results;
}

/**
 * Exports all valid bulk barcodes into a single ZIP archive using lazy-loaded @zip.js/zip.js.
 */
export async function exportBulkZip(
  items: BulkResultItem[],
  format: "svg" | "png",
  scale = 2,
  bgColor = BRAND_COLORS.surface,
  onProgress?: (completed: number, total: number) => void
): Promise<Blob> {
  const validItems = items.filter((item) => item.valid && item.svg);
  if (validItems.length === 0) {
    throw new Error("No valid barcodes available to export.");
  }

  const { BlobReader, BlobWriter, TextReader, ZipWriter } =
    await import("@zip.js/zip.js");
  const writer = new ZipWriter(new BlobWriter("application/zip"));
  const usedNames = new Map<string, number>();

  for (let i = 0; i < validItems.length; i++) {
    const item = validItems[i];
    const base = sanitizeFilename(
      item.sku || item.normalizedValue || item.value,
      `barcode-${i + 1}`
    );
    const seen = usedNames.get(base) ?? 0;
    usedNames.set(base, seen + 1);
    const uniqueName = seen > 0 ? `${base}-${seen + 1}` : base;

    if (format === "svg") {
      await writer.add(`${uniqueName}.svg`, new TextReader(item.svg!));
    } else {
      const pngBlob = await svgToRasterBlob(
        item.svg!,
        item.width ?? 240,
        item.height ?? 100,
        "png",
        scale,
        bgColor
      );
      await writer.add(`${uniqueName}.png`, new BlobReader(pngBlob));
    }

    onProgress?.(i + 1, validItems.length);
  }

  return await writer.close();
}
