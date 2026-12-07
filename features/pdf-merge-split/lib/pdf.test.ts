import test from "node:test";
import assert from "node:assert/strict";
import { PDFDocument, PDFName, PDFDict, PDFArray } from "pdf-lib";
import {
  parsePageRange,
  loadPdf,
  combinePages,
  interleaveScanPages,
  splitPages,
  pdfExportFilename,
} from "./pdf.ts";
async function source(id: string, widths: number[]) {
  const document = await PDFDocument.create();
  for (const width of widths) document.addPage([width, 300]);
  const bytes = await document.save();
  return { id, name: `${id}.pdf`, document: await loadPdf(new Uint8Array(bytes).buffer) };
}
test("page ranges validate bounds, deduplicate, and preserve the displayed order", () => {
  assert.deepEqual([...parsePageRange("1-3, 2, 5", 5)], [0, 1, 2, 4]);
  for (const value of ["", "0", "3-1", "1-9999999999", "x", "1,", "6"])
    assert.throws(() => parsePageRange(value, 5), value);
});
test("merge preserves selected source pages in the requested order", async () => {
  const a = await source("first", [200, 210]),
    b = await source("second", [220]);
  const output = await combinePages(
    [a, b],
    [
      { sourceId: b.id, pageIndex: 0 },
      { sourceId: a.id, pageIndex: 1 },
      { sourceId: a.id, pageIndex: 0 },
    ]
  );
  const document = await PDFDocument.load(output);
  assert.deepEqual(
    document.getPages().map((page) => page.getWidth()),
    [220, 210, 200]
  );
  assert.equal(document.getCreator(), "Ramupod");
  await assert.rejects(combinePages([a], []));
  await assert.rejects(combinePages([a], [{ sourceId: a.id, pageIndex: 99 }]));
  await assert.rejects(combinePages([a], [{ sourceId: "missing", pageIndex: 0 }]));
});
test("front and back scans export alternating pages in either back scan order", async () => {
  const front = await source("front", [201, 203]);
  const back = await source("back", [204, 202]);
  for (const [reverse, expected] of [
    [false, [201, 204, 203, 202]],
    [true, [201, 202, 203, 204]],
  ] as const) {
    const order = interleaveScanPages(front, back, reverse);
    assert.ok(order);
    const output = await PDFDocument.load(await combinePages([front, back], order));
    assert.deepEqual(
      output.getPages().map((page) => page.getWidth()),
      expected
    );
  }
});
test("front and back scans allow one unpaired final front and reject ambiguous counts", async () => {
  const front = await source("front", [201, 203, 205]);
  const back = await source("back", [204, 202]);
  const order = interleaveScanPages(front, back, true);
  assert.ok(order);
  const output = await PDFDocument.load(await combinePages([front, back], order));
  assert.deepEqual(
    output.getPages().map((page) => page.getWidth()),
    [201, 202, 203, 204, 205]
  );
  assert.equal(interleaveScanPages(back, front, false), null);
  assert.equal(interleaveScanPages(front, front, false), null);
  assert.equal(interleaveScanPages(front, await source("short", [202]), false), null);
});
test("split creates one-page PDFs with deterministic safe filenames", async () => {
  const a = await source("first", [200, 210]);
  const files = await splitPages(
    [{ ...a, name: "../../my document.pdf" }],
    [
      { sourceId: a.id, pageIndex: 1 },
      { sourceId: a.id, pageIndex: 0 },
    ]
  );
  assert.equal(files.length, 2);
  assert.ok(files.every((file) => !/[\\/]/.test(file.name)));
  assert.ok(files.every((file) => file.name.includes("my document-ramupod-split")));
  assert.equal((await PDFDocument.load(files[0].bytes)).getPage(0).getWidth(), 210);
  assert.equal((await PDFDocument.load(files[1].bytes)).getPageCount(), 1);
  await assert.rejects(splitPages([a], []));
});
test("export names retain Unicode and spaces while removing unsafe path characters", () => {
  assert.equal(
    pdfExportFilename("Laporan café 2026.PDF", "split", "zip"),
    "Laporan café 2026-ramupod-split.zip"
  );
  assert.ok(!/[\\/]/.test(pdfExportFilename("../../report.pdf", "extracted")));
  assert.equal(pdfExportFilename(".pdf", "merged"), "document-ramupod-merged.pdf");
});
test("rejects malformed files, empty PDFs, forms and orphaned widgets", async () => {
  await assert.rejects(
    loadPdf(new TextEncoder().encode("not a pdf").buffer),
    /could not be read/
  );
  const empty = await PDFDocument.create();
  await assert.rejects(
    loadPdf(new Uint8Array(await empty.save({ addDefaultPage: false })).buffer),
    /does not contain/
  );
  const form = await PDFDocument.create();
  const page = form.addPage();
  form.getForm().createTextField("name").addToPage(page);
  await assert.rejects(
    loadPdf(new Uint8Array(await form.save()).buffer),
    /forms and digitally signed/
  );
  const orphan = await PDFDocument.create();
  const orphanPage = orphan.addPage();
  const widget = orphan.context.obj({
    Type: PDFName.of("Annot"),
    Subtype: PDFName.of("Widget"),
    Rect: [0, 0, 20, 20],
  }) as PDFDict;
  orphanPage.node.set(
    PDFName.of("Annots"),
    orphan.context.obj([orphan.context.register(widget)]) as PDFArray
  );
  await assert.rejects(
    loadPdf(new Uint8Array(await orphan.save()).buffer),
    /forms and digitally signed/
  );
});
