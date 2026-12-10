import test from "node:test";
import assert from "node:assert/strict";

import {
  readPptxArchive,
  writePptxArchive,
  type PptxEntryMap,
} from "../core/archive.ts";
import { inspectPptxEntries } from "../core/presentation.ts";
import { encodeXmlString } from "../core/xml.ts";
import { mergePresentations } from "../operations/merge.ts";
import { splitPresentation } from "../operations/split.ts";
import { checkMergeCompatibility } from "../validation/compatibility-checker.ts";
import {
  parseSlideRangeSyntax,
  validatePptxFileMeta,
} from "../validation/input-validator.ts";
import { validateGeneratedPptx } from "../validation/package-validator.ts";
import type { PptxLoadedSource } from "../types/index.ts";

function makeMinimalSlideXml(title: string, body: string, withTiming = false): Uint8Array {
  const timing = withTiming ? `<p:timing><p:tnLst/></p:timing>` : "";
  return encodeXmlString(`<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<p:sld xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships" xmlns:p="http://schemas.openxmlformats.org/presentationml/2006/main">
  <p:cSld>
    <p:spTree>
      <p:nvGrpSpPr><p:cNvPr id="1" name=""/><p:cNvGrpSpPr/><p:nvPr/></p:nvGrpSpPr>
      <p:grpSpPr/>
      <p:sp>
        <p:nvSpPr><p:cNvPr id="2" name="Title 1"/><p:cNvSpPr/><p:nvPr><p:ph type="title"/></p:nvPr></p:nvSpPr>
        <p:spPr/>
        <p:txBody><a:bodyPr/><a:lstStyle/><a:p><a:r><a:t>${title}</a:t></a:r></a:p></p:txBody>
      </p:sp>
      <p:sp>
        <p:nvSpPr><p:cNvPr id="3" name="Content 2"/><p:cNvSpPr/><p:nvPr><p:ph idx="1"/></p:nvPr></p:nvSpPr>
        <p:spPr/>
        <p:txBody><a:bodyPr/><a:lstStyle/><a:p><a:r><a:t>${body}</a:t></a:r></a:p></p:txBody>
      </p:sp>
    </p:spTree>
  </p:cSld>
  ${timing}
</p:sld>`);
}

async function createTestPptxFixture(opts: {
  slideCount: number;
  cx: number;
  cy: number;
  prefix: string;
  includeRichFeatures?: boolean;
}): Promise<ArrayBuffer> {
  const entries: PptxEntryMap = new Map();

  entries.set(
    "_rels/.rels",
    encodeXmlString(`<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
  <Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="ppt/presentation.xml"/>
</Relationships>`)
  );

  const overrides: string[] = [
    `<Override PartName="/ppt/presentation.xml" ContentType="application/vnd.openxmlformats-officedocument.presentationml.presentation.main+xml"/>`,
    `<Override PartName="/ppt/slideMasters/slideMaster1.xml" ContentType="application/vnd.openxmlformats-officedocument.presentationml.slideMaster+xml"/>`,
    `<Override PartName="/ppt/slideLayouts/slideLayout1.xml" ContentType="application/vnd.openxmlformats-officedocument.presentationml.slideLayout+xml"/>`,
    `<Override PartName="/ppt/theme/theme1.xml" ContentType="application/vnd.openxmlformats-officedocument.theme+xml"/>`,
  ];

  const presRels: string[] = [
    `<Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/slideMaster" Target="slideMasters/slideMaster1.xml"/>`,
  ];
  const sldIds: string[] = [];

  for (let i = 1; i <= opts.slideCount; i++) {
    const rId = `rId${i + 1}`;
    const slideId = 255 + i;
    presRels.push(
      `<Relationship Id="${rId}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/slide" Target="slides/slide${i}.xml"/>`
    );
    sldIds.push(`<p:sldId id="${slideId}" r:id="${rId}"/>`);
    overrides.push(
      `<Override PartName="/ppt/slides/slide${i}.xml" ContentType="application/vnd.openxmlformats-officedocument.presentationml.slide+xml"/>`
    );

    const hasTiming = Boolean(opts.includeRichFeatures && i === 4);
    entries.set(
      `ppt/slides/slide${i}.xml`,
      makeMinimalSlideXml(`${opts.prefix} Title ${i}`, `${opts.prefix} Body ${i}`, hasTiming)
    );

    const slideRels: string[] = [
      `<Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/slideLayout" Target="../slideLayouts/slideLayout1.xml"/>`,
    ];

    if (opts.includeRichFeatures && i === 2) {
      entries.set("ppt/media/image1.png", new Uint8Array([137, 80, 78, 71, 13, 10, 26, 10]));
      slideRels.push(
        `<Relationship Id="rId2" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/image" Target="../media/image1.png"/>`,
        `<Relationship Id="rId3" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/hyperlink" Target="https://ramupod.com" TargetMode="External"/>`
      );
    }

    if (opts.includeRichFeatures && i === 3) {
      overrides.push(
        `<Override PartName="/ppt/notesSlides/notesSlide1.xml" ContentType="application/vnd.openxmlformats-officedocument.presentationml.notesSlide+xml"/>`,
        `<Override PartName="/ppt/notesMasters/notesMaster1.xml" ContentType="application/vnd.openxmlformats-officedocument.presentationml.notesMaster+xml"/>`
      );
      entries.set(
        "ppt/notesSlides/notesSlide1.xml",
        encodeXmlString(`<p:notes xmlns:p="http://schemas.openxmlformats.org/presentationml/2006/main"><p:cSld><p:spTree/></p:cSld></p:notes>`)
      );
      entries.set(
        "ppt/notesSlides/_rels/notesSlide1.xml.rels",
        encodeXmlString(`<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/notesMaster" Target="../notesMasters/notesMaster1.xml"/></Relationships>`)
      );
      entries.set(
        "ppt/notesMasters/notesMaster1.xml",
        encodeXmlString(`<p:notesMaster xmlns:p="http://schemas.openxmlformats.org/presentationml/2006/main"/>`)
      );
      slideRels.push(
        `<Relationship Id="rId2" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/notesSlide" Target="../notesSlides/notesSlide1.xml"/>`
      );
    }

    if (opts.includeRichFeatures && i === 4) {
      overrides.push(
        `<Override PartName="/ppt/charts/chart1.xml" ContentType="application/vnd.openxmlformats-officedocument.drawingml.chart+xml"/>`
      );
      entries.set("ppt/charts/chart1.xml", encodeXmlString(`<c:chartSpace xmlns:c="http://schemas.openxmlformats.org/drawingml/2006/chart"/>`));
      entries.set(
        "ppt/charts/_rels/chart1.xml.rels",
        encodeXmlString(`<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/package" Target="../embeddings/data1.xlsx"/></Relationships>`)
      );
      entries.set("ppt/embeddings/data1.xlsx", new Uint8Array([80, 75, 3, 4]));
      slideRels.push(
        `<Relationship Id="rId2" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/chart" Target="../charts/chart1.xml"/>`
      );
    }

    entries.set(
      `ppt/slides/_rels/slide${i}.xml.rels`,
      encodeXmlString(`<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
  ${slideRels.join("\n  ")}
</Relationships>`)
    );
  }

  entries.set(
    "ppt/presentation.xml",
    encodeXmlString(`<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<p:presentation xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships" xmlns:p="http://schemas.openxmlformats.org/presentationml/2006/main">
  <p:sldMasterIdLst><p:sldMasterId id="2147483648" r:id="rId1"/></p:sldMasterIdLst>
  <p:sldIdLst>${sldIds.join("")}</p:sldIdLst>
  <p:sldSz cx="${opts.cx}" cy="${opts.cy}"/>
  <p:notesSz cx="6858000" cy="9144000"/>
</p:presentation>`)
  );

  entries.set(
    "ppt/_rels/presentation.xml.rels",
    encodeXmlString(`<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
  ${presRels.join("\n  ")}
</Relationships>`)
  );

  entries.set(
    "ppt/slideMasters/slideMaster1.xml",
    encodeXmlString(`<p:sldMaster xmlns:p="http://schemas.openxmlformats.org/presentationml/2006/main"/>`)
  );
  entries.set(
    "ppt/slideMasters/_rels/slideMaster1.xml.rels",
    encodeXmlString(`<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
  <Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/slideLayout" Target="../slideLayouts/slideLayout1.xml"/>
  <Relationship Id="rId2" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/theme" Target="../theme/theme1.xml"/>
</Relationships>`)
  );
  entries.set(
    "ppt/slideLayouts/slideLayout1.xml",
    encodeXmlString(`<p:sldLayout xmlns:p="http://schemas.openxmlformats.org/presentationml/2006/main"/>`)
  );
  entries.set(
    "ppt/slideLayouts/_rels/slideLayout1.xml.rels",
    encodeXmlString(`<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
  <Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/slideMaster" Target="../slideMasters/slideMaster1.xml"/>
</Relationships>`)
  );
  entries.set(
    "ppt/theme/theme1.xml",
    encodeXmlString(`<a:theme xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main" name="Office Theme"/>`)
  );

  entries.set(
    "[Content_Types].xml",
    encodeXmlString(`<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">
  <Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>
  <Default Extension="xml" ContentType="application/xml"/>
  <Default Extension="png" ContentType="image/png"/>
  <Default Extension="xlsx" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"/>
  ${overrides.join("\n  ")}
</Types>`)
  );

  const blob = await writePptxArchive(entries);
  return blob.arrayBuffer();
}

test("inspectPptxEntries extracts slide titles, dimensions, notes, charts, and animations", async () => {
  const buf = await createTestPptxFixture({
    slideCount: 5,
    cx: 12_192_000,
    cy: 6_858_000,
    prefix: "DeckA",
    includeRichFeatures: true,
  });
  const entries = await readPptxArchive(buf);
  const info = inspectPptxEntries(entries, "deck-a.pptx", buf.byteLength);

  assert.equal(info.slideCount, 5);
  assert.equal(info.dimensions.aspectLabel, "16:9 Widescreen");
  assert.equal(info.slides[0].title, "DeckA Title 1");
  assert.equal(info.slides[1].hasHyperlinks, true);
  assert.equal(info.slides[2].hasNotes, true);
  assert.equal(info.slides[3].hasCharts, true);
  assert.equal(info.slides[3].hasAnimations, true);
  assert.equal(info.features.hasCharts, true);
  assert.equal(info.features.hasEmbeddedObjects, true);
});

test("splitPresentation supports extract, ranges, every-n, and all modes with dependency pruning", async () => {
  const buf = await createTestPptxFixture({
    slideCount: 5,
    cx: 12_192_000,
    cy: 6_858_000,
    prefix: "DeckA",
    includeRichFeatures: true,
  });

  // 1. Extract slides 2 & 4 (keeps image1.png + chart1.xml + data1.xlsx, prunes notesSlide1.xml!)
  const extractRes = await splitPresentation(buf, "deck-a.pptx", {
    mode: "extract",
    selectedSlides: [2, 4],
    outputPrefix: "selected-slides",
  });
  assert.equal(extractRes.artifacts.length, 1);
  assert.equal(extractRes.artifacts[0].slideCount, 2);

  const extractedEntries = await readPptxArchive(extractRes.artifacts[0].blob);
  assert.equal(validateGeneratedPptx(extractedEntries).valid, true);
  assert.equal(extractedEntries.has("ppt/media/image1.png"), true);
  assert.equal(extractedEntries.has("ppt/charts/chart1.xml"), true);
  assert.equal(extractedEntries.has("ppt/embeddings/data1.xlsx"), true);
  assert.equal(extractedEntries.has("ppt/notesSlides/notesSlide1.xml"), false);

  // 2. Every N (2 slides per file -> 3 files + ZIP)
  const everyNRes = await splitPresentation(buf, "deck-a.pptx", {
    mode: "every-n",
    everyN: 2,
    outputPrefix: "chunk",
  });
  assert.equal(everyNRes.artifacts.length, 3);
  assert.deepEqual(
    everyNRes.artifacts.map((a) => a.slideCount),
    [2, 2, 1]
  );
  assert.ok(everyNRes.zipBlob);

  // 3. All slides (5 files + ZIP)
  const allRes = await splitPresentation(buf, "deck-a.pptx", {
    mode: "all",
    outputPrefix: "single",
  });
  assert.equal(allRes.artifacts.length, 5);
  assert.ok(allRes.zipBlob);
});

test("parseSlideRangeSyntax validates bounds, syntax, and overlaps", () => {
  const ok = parseSlideRangeSyntax("1-3, 4-5", 5);
  assert.equal(ok.errors.length, 0);
  assert.equal(ok.overlaps.length, 0);
  assert.equal(ok.ranges.length, 2);

  const overlap = parseSlideRangeSyntax("1-3, 2-5", 5);
  assert.equal(overlap.errors.length, 0);
  assert.equal(overlap.overlaps.length, 1);

  const bad = parseSlideRangeSyntax("5-2, 1-9, abc", 5);
  assert.equal(bad.errors.length, 3);
});

test("mergePresentations combines colliding packages, clones duplicated slides safely, and blocks incompatible dimensions", async () => {
  const bufA = await createTestPptxFixture({
    slideCount: 3,
    cx: 12_192_000,
    cy: 6_858_000,
    prefix: "DeckA",
    includeRichFeatures: true,
  });
  const bufB = await createTestPptxFixture({
    slideCount: 2,
    cx: 12_192_000,
    cy: 6_858_000,
    prefix: "DeckB",
    includeRichFeatures: true,
  });
  const bufC = await createTestPptxFixture({
    slideCount: 2,
    cx: 9_144_000,
    cy: 6_858_000,
    prefix: "DeckC43",
  });

  const entriesA = await readPptxArchive(bufA);
  const entriesB = await readPptxArchive(bufB);
  const entriesC = await readPptxArchive(bufC);

  const srcA: PptxLoadedSource = {
    id: "src-a",
    fileName: "a.pptx",
    fileSize: bufA.byteLength,
    buffer: bufA,
    inspection: inspectPptxEntries(entriesA, "a.pptx", bufA.byteLength),
    accentColor: "#ffb703",
  };
  const srcB: PptxLoadedSource = {
    id: "src-b",
    fileName: "b.pptx",
    fileSize: bufB.byteLength,
    buffer: bufB,
    inspection: inspectPptxEntries(entriesB, "b.pptx", bufB.byteLength),
    accentColor: "#2ec4b6",
  };
  const srcC: PptxLoadedSource = {
    id: "src-c",
    fileName: "c.pptx",
    fileSize: bufC.byteLength,
    buffer: bufC,
    inspection: inspectPptxEntries(entriesC, "c.pptx", bufC.byteLength),
    accentColor: "#8ecae6",
  };

  // Incompatible dimensions (16:9 vs 4:3) must be blocked
  const compat = checkMergeCompatibility([srcA.inspection, srcC.inspection]);
  assert.equal(compat.compatible, false);
  assert.ok(compat.blockingReason?.includes("dimension mismatch"));

  // Custom merge with colliding filenames + duplicated slide 3 (which has notesSlide!)
  const merged = await mergePresentations(
    [srcA, srcB],
    [
      { sourceId: "src-a", slideIndex: 1 },
      { sourceId: "src-b", slideIndex: 2 },
      { sourceId: "src-a", slideIndex: 3 },
      { sourceId: "src-a", slideIndex: 3 },
      { sourceId: "src-b", slideIndex: 1 },
    ],
    "combined-deck"
  );

  assert.equal(merged.totalSlides, 5);
  const mergedEntries = await readPptxArchive(merged.blob);
  const validation = validateGeneratedPptx(mergedEntries);
  assert.equal(validation.valid, true, validation.errors.join("; "));
  assert.equal(validation.slideCount, 5);

  const mergedInspection = inspectPptxEntries(mergedEntries, merged.fileName, merged.size);
  assert.deepEqual(
    mergedInspection.slides.map((s) => s.title),
    ["DeckA Title 1", "DeckB Title 2", "DeckA Title 3", "DeckA Title 3", "DeckB Title 1"]
  );
  assert.equal(mergedInspection.features.hasMultipleMasters, true);
  assert.equal(mergedInspection.features.masterCount, 2);
});

test("input validator rejects legacy .ppt, .pptm, and malformed archives", async () => {
  assert.ok(validatePptxFileMeta("old.ppt", 1000)?.includes("Legacy binary"));
  assert.ok(validatePptxFileMeta("macro.pptm", 1000)?.includes("Macro-enabled"));
  assert.equal(validatePptxFileMeta("deck.pptx", 1000), null);

  await assert.rejects(
    () => readPptxArchive(new Uint8Array([1, 2, 3, 4])),
    /Invalid|corrupt|End of central directory|empty|not recognized/i
  );
});
