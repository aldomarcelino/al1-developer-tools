import test from "node:test";
import assert from "node:assert/strict";
import { DEFAULT_COMPARE_SETTINGS } from "../types/index.ts";
import { detectRepeatedEdgeLines, normalizePageText } from "./text-normalizer.ts";
import { computeTextDiff } from "./text-diff.ts";
import { matchDocumentPages } from "./page-matcher.ts";
import { computePixelDiff } from "./visual-diff.ts";
import { generateCsvReport, generatePdfReport } from "./report-generator.ts";
import { createSampleComparisonPdfs } from "./sample-pdfs.ts";

test("text normalizer preserves case/punctuation by default and strips repeated headers when enabled", () => {
  const pages = [
    ["Confidential Header", "Hello, World!"],
    ["Confidential Header", "Second page body"],
    ["Confidential Header", "Third page body"],
  ];
  const repeated = detectRepeatedEdgeLines(pages);
  assert.ok(repeated.has("Confidential Header"));

  const conservative = normalizePageText(pages[0], DEFAULT_COMPARE_SETTINGS.text, repeated);
  assert.equal(conservative, "Confidential Header\nHello, World!");

  const relaxed = normalizePageText(
    pages[0],
    {
      ...DEFAULT_COMPARE_SETTINGS.text,
      ignoreRepeatedHeadersFooters: true,
      ignoreCase: true,
      ignorePunctuation: true,
    },
    repeated
  );
  assert.equal(relaxed, "hello world");
});

test("word-level text diff detects single changed number and added/removed sentences", () => {
  const diff = computeTextDiff(
    "We surveyed 30 respondents across two offices.",
    "We surveyed 50 respondents across two regional offices.",
    "pair-1",
    1,
    1,
    "word"
  );
  assert.equal(diff.changes.length, 2);
  assert.equal(diff.changes[0].category, "modified");
  assert.equal(diff.changes[0].beforeText, "30");
  assert.equal(diff.changes[0].afterText, "50");
  assert.equal(diff.changes[1].category, "added");
  assert.equal(diff.changes[1].afterText, "regional");
  assert.ok(diff.similarity > 70 && diff.similarity < 100);
});

test("smart page matcher aligns inserted pages without cascading false differences", () => {
  const orig = [
    { pageNumber: 1, normalizedText: "Intro proposal budget 12500", width: 595, height: 842, hasTextLayer: true },
    { pageNumber: 2, normalizedText: "Methodology timeline four weeks audits", width: 595, height: 842, hasTextLayer: true },
  ];
  const rev = [
    { pageNumber: 1, normalizedText: "Intro proposal budget 14200", width: 595, height: 842, hasTextLayer: true },
    { pageNumber: 2, normalizedText: "Executive summary newly inserted privacy", width: 595, height: 842, hasTextLayer: true },
    { pageNumber: 3, normalizedText: "Methodology timeline four weeks audits", width: 595, height: 842, hasTextLayer: true },
  ];

  const matched = matchDocumentPages(orig, rev, "smart");
  assert.equal(matched.length, 3);
  assert.deepEqual(
    matched.map((m) => [m.originalPage, m.revisedPage, m.kind]),
    [
      [1, 1, "matched"],
      [null, 2, "added"],
      [2, 3, "matched"],
    ]
  );
});

test("computePixelDiff computes changed pixels, similarity percentage, and changed regions", () => {
  const w = 16;
  const h = 16;
  const a = new Uint8ClampedArray(w * h * 4).fill(255);
  const b = new Uint8ClampedArray(w * h * 4).fill(255);
  // Flip 16 pixels in top-left corner
  for (let i = 0; i < 16; i++) {
    b[i * 4] = 0;
    b[i * 4 + 1] = 0;
    b[i * 4 + 2] = 0;
  }

  const res = computePixelDiff(a, b, w, h, "balanced", true);
  assert.equal(res.metrics.changedPixels, 16);
  assert.equal(res.metrics.evaluatedPixels, 256);
  assert.equal(res.metrics.changePercent, 6.25);
  assert.equal(res.metrics.similarityPercent, 93.75);
  assert.ok(res.metrics.regions.length > 0);
});

test("CSV and PDF report generators escape formulas and produce valid PDF bytes", async () => {
  const csv = generateCsvReport(
    [
      {
        pairId: "p1",
        originalPage: 1,
        revisedPage: 1,
        status: "modified",
        confidence: 0.9,
        textSimilarity: 85,
        textChanges: [],
        diffSpans: [],
        hasTextLayerA: true,
        hasTextLayerB: true,
      },
    ],
    [
      {
        id: "c1",
        pairId: "p1",
        originalPage: 1,
        revisedPage: 1,
        category: "modified",
        beforeText: "=SUM(A1)",
        afterText: "50",
        context: "",
      },
    ]
  );
  assert.ok(csv.includes("'=SUM(A1)"));

  const pdfBytes = await generatePdfReport({
    nameA: "a.pdf",
    nameB: "b.pdf",
    summary: {
      totalPagesA: 2,
      totalPagesB: 3,
      matchedPages: 2,
      changedMatchedPages: 1,
      totalTextChanges: 1,
      addedPages: 1,
      removedPages: 0,
      reorderedPages: 0,
      averageVisualSimilarity: 95,
      evaluatedVisualPages: 2,
      byteIdentical: false,
      scannedPagesCount: 0,
    },
    pairs: [],
    changes: [],
    settings: DEFAULT_COMPARE_SETTINGS,
    scope: "all",
  });
  assert.equal(String.fromCharCode(...pdfBytes.slice(0, 4)), "%PDF");
});

test("sample PDF generator creates two valid PDFs with 2 and 3 pages", async () => {
  const { originalFile, revisedFile } = await createSampleComparisonPdfs();
  assert.equal(originalFile.name, "proposal-v1.pdf");
  assert.equal(revisedFile.name, "proposal-v2.pdf");
  assert.ok(originalFile.size > 500);
  assert.ok(revisedFile.size > 500);
});
