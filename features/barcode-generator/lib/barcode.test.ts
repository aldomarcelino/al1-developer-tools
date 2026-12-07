import test from "node:test";
import assert from "node:assert/strict";
import {
  BARCODE_FORMATS,
  computeGs1CheckDigit,
  generateSampleForFormat,
} from "./formats.ts";
import { evaluateScanReliability, validateBarcodeInput } from "./validation.ts";
import { DEFAULT_BARCODE_APPEARANCE, renderBarcodeSvg } from "./render.ts";
import {
  buildBulkItemsFromCsv,
  generateSequentialValues,
  parseCsvText,
  parseManualLines,
  processBulkSync,
} from "./bulk.ts";
import { computeLabelSheetLayout, DEFAULT_LABEL_CONFIG } from "./labels.ts";
import tools from "../../../config/tools.json" with { type: "json" };
import { toolSeo } from "../../../lib/seo/tool-metadata.ts";
import { toolGuides } from "../../../lib/seo/tool-guides.ts";

test("every supported barcode format renders valid SVG with sample data", () => {
  assert.equal(BARCODE_FORMATS.length, 11);
  for (const format of BARCODE_FORMATS) {
    const sample = generateSampleForFormat(format.id);
    const result = renderBarcodeSvg(format.id, sample, DEFAULT_BARCODE_APPEARANCE);
    assert.ok(!("error" in result), `${format.id} sample "${sample}" failed`);
    assert.match(result.svg, /<svg\b/);
    assert.match(result.svg, /<\/svg>/);
    assert.ok(result.width > 0 && result.height > 0);
  }
});

test("GS1 check digit calculation and validation handle leading zeros", () => {
  // EAN-13 with leading zero
  assert.equal(computeGs1CheckDigit("001234567890"), "5");
  const ean12 = validateBarcodeInput("ean13", "001234567890");
  assert.equal(ean12.valid, true);
  assert.equal(ean12.normalizedValue, "0012345678905");
  assert.equal(ean12.checkDigitAutoCalculated, true);

  // Invalid check digit is explained, not silently fixed
  const badEan = validateBarcodeInput("ean13", "0012345678909");
  assert.equal(badEan.valid, false);
  assert.match(badEan.error ?? "", /expected "5"/);

  // UPC-A leading zero preservation
  const upca = validateBarcodeInput("upca", "03600029145");
  assert.equal(upca.valid, true);
  assert.equal(upca.normalizedValue, "036000291452");

  // UPC-E 6, 7, and 8 digits
  const upce6 = validateBarcodeInput("upce", "123456");
  assert.equal(upce6.valid, true);
  assert.equal(upce6.normalizedValue, "01234565");

  // EAN-8 & ITF-14
  assert.equal(validateBarcodeInput("ean8", "9638507").normalizedValue, "96385074");
  assert.equal(validateBarcodeInput("itf14", "1001234567890").normalizedValue, "10012345678902");
});

test("rejects empty input, Unicode, and format-invalid characters with clear explanations", () => {
  assert.equal(validateBarcodeInput("code128", "").valid, false);
  const unicode = validateBarcodeInput("code128", "SKU-café");
  assert.equal(unicode.valid, false);
  assert.match(unicode.error ?? "", /ASCII/);

  const lowercaseCode39 = validateBarcodeInput("code39", "abc-123");
  assert.equal(lowercaseCode39.valid, false);
  assert.match(lowercaseCode39.error ?? "", /uppercase/i);

  const oddItf = validateBarcodeInput("interleaved2of5", "12345");
  assert.equal(oddItf.valid, false);
  assert.match(oddItf.error ?? "", /even/i);
});

test("evaluates scan reliability warnings for quiet zone, contrast, and dimensions", () => {
  const warnings = evaluateScanReliability({
    barWidth: 1,
    height: 6,
    quietZone: 2,
    fgColor: "#999999",
    bgColor: "#aaaaaa",
    transparentBg: false,
  });
  assert.ok(warnings.some((w) => /Quiet zone/i.test(w)));
  assert.ok(warnings.some((w) => /Narrow bar width/i.test(w)));
  assert.ok(warnings.some((w) => /Short bar height/i.test(w)));
  assert.ok(warnings.some((w) => /contrast/i.test(w)));
});

test("sequential generator, manual parser, CSV import, and bulk sync processing", () => {
  const seq = generateSequentialValues({
    prefix: "SKU-",
    suffix: "",
    start: 1,
    mode: "quantity",
    quantity: 3,
    end: 3,
    increment: 1,
    padding: 5,
  });
  assert.deepEqual(seq.values, ["SKU-00001", "SKU-00002", "SKU-00003"]);

  const largeSeq = generateSequentialValues({
    prefix: "ID-",
    suffix: "",
    start: 1,
    mode: "quantity",
    quantity: 250,
    end: 250,
    increment: 1,
    padding: 4,
  });
  assert.equal(largeSeq.values.length, 250);

  const csv = parseCsvText("value,format,name,sku,price\n5901234123457,ean13,Tea,TEA-1,$5.00\nBAD!,ean13,Bad,BAD-1,$1");
  assert.equal(csv.rows.length, 2);
  const items = buildBulkItemsFromCsv(csv.rows, csv.mapping, "code128");
  const results = processBulkSync(items, DEFAULT_BARCODE_APPEARANCE);
  assert.equal(results[0].valid, true);
  assert.equal(results[1].valid, false);

  const emptyCsv = parseCsvText("");
  assert.ok(emptyCsv.errors.length > 0);

  const manual = parseManualLines("A-1\n\nA-2\n", "code128");
  assert.equal(manual.length, 2);
});

test("label sheet layout computes pagination and detects overflow", () => {
  const layout = computeLabelSheetLayout({
    ...DEFAULT_LABEL_CONFIG,
    columns: 3,
    rows: 7,
    copies: 45,
    startPosition: 4,
  });
  assert.equal(layout.labelsPerPage, 21);
  assert.equal(layout.totalLabels, 45);
  // 3 skipped + 45 copies = 48 slots -> 3 pages (21 * 2 = 42 < 48 <= 63)
  assert.equal(layout.totalPages, 3);
  assert.equal(layout.overflowWarnings.length, 0);

  const overflow = computeLabelSheetLayout({
    ...DEFAULT_LABEL_CONFIG,
    paperWidthMm: 100,
    columns: 3,
    labelWidthMm: 40,
  });
  assert.ok(overflow.overflowWarnings.some((w) => /Horizontal overflow/i.test(w)));
});

test("barcode-generator is registered with SEO metadata and guide without em-dashes", () => {
  const tool = tools.find((entry) => entry.slug === "barcode-generator");
  assert.ok(tool);
  assert.equal(tool.status, "available");
  const seo = toolSeo["barcode-generator"];
  assert.ok(seo);
  assert.ok(!seo.title.includes("\u2014"));
  assert.ok(!seo.description.includes("\u2014"));
  const guide = toolGuides["barcode-generator"];
  assert.ok(guide);
  assert.ok(guide.steps.length >= 3);
});
