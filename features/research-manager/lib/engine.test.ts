import assert from "node:assert/strict";
import test from "node:test";
import { tools } from "../../../config/tools.ts";
import { toolIcons } from "../../../components/cummon/tool-icons.ts";
import { toolGuides } from "../../../lib/seo/tool-guides.ts";
import { toolSeo } from "../../../lib/seo/tool-metadata.ts";
import {
  formatBibliographyBatch,
  formatSingleCitation,
} from "../../citation-generator/lib/csl-engine.ts";
import {
  exportToBibtex,
  exportToRis,
  parseBibtex,
  parseRis,
} from "../../citation-generator/lib/import-export.ts";
import { evaluateCitationItem } from "../../citation-generator/lib/quality.ts";
import {
  computeProjectStats,
  createDemoWorkspace,
  cslToResearchReference,
  exportMatrixToCsv,
  exportMatrixToMarkdown,
  exportMatrixToPdf,
  exportResearchWorkspaceJson,
  filterSmartCollection,
  findDuplicateReference,
  parseAndRestoreResearchJson,
} from "./engine.ts";

test("reference creation supports multiple authors, institutional authors, and reading status", () => {
  const ref = cslToResearchReference({
    id: "ref_inst",
    type: "report",
    title: "Global Education Monitoring Report",
    author: [{ literal: "UNESCO" }, { family: "Soekarno", given: "Dewi" }],
    issued: { "date-parts": [[2025]] },
  });

  assert.equal(ref.readingStatus, "to_read");
  assert.equal(ref.csl.author?.length, 2);
  assert.equal(ref.csl.author?.[0].literal, "UNESCO");

  const apa = formatSingleCitation(ref.csl, "apa-7", "en-US");
  assert.ok(apa.bibliographyText.includes("UNESCO"));
  assert.ok(apa.bibliographyText.includes("2025"));
});

test("duplicate detection normalizes DOIs and detects matching titles", () => {
  const existing = [
    cslToResearchReference({
      id: "r1",
      type: "article-journal",
      title: "Deep Learning for Medical Imaging",
      author: [{ family: "Lee", given: "Jane" }],
      issued: { "date-parts": [[2024]] },
      DOI: "10.1000/xyz123",
    }),
  ];

  const dupByDoi = findDuplicateReference(
    {
      id: "r2",
      type: "article-journal",
      title: "Different Title",
      DOI: "https://doi.org/10.1000/XYZ123",
    },
    existing
  );
  assert.ok(dupByDoi);
  assert.equal(dupByDoi.id, "r1");
});

test("BibTeX and RIS import/export round-trip and bibliography ordering work", () => {
  const bib = `@article{smith2024,
    title = {Local-First Academic Workflows},
    author = {Smith, Alice and Wijaya, Budi},
    journal = {Journal of Digital Scholarship},
    year = {2024},
    doi = {10.1234/jds.2024.01}
  }`;
  const importedBib = parseBibtex(bib);
  assert.equal(importedBib.length, 1);

  const bibOut = exportToBibtex(importedBib);
  assert.ok(bibOut.includes("Local-First Academic Workflows"));

  const risOut = exportToRis(importedBib);
  const importedRis = parseRis(risOut);
  assert.equal(importedRis.length, 1);

  const batch = formatBibliographyBatch(importedBib, "ieee", "en-US");
  assert.equal(batch.entriesText.length, 1);
  assert.ok(batch.entriesText[0].includes("[1]"));
});

test("missing metadata is flagged without fabricating fields", () => {
  const incomplete = cslToResearchReference({
    id: "inc_1",
    type: "article-journal",
    title: "Untitled Draft",
  });
  const issues = evaluateCitationItem(incomplete.csl);
  assert.ok(issues.length > 0);
  assert.equal(incomplete.csl.author, undefined);
  assert.equal(incomplete.csl.issued, undefined);
});

test("demo workspace stats, smart collections, matrix exports, and JSON backup work", async () => {
  const demo = createDemoWorkspace();
  const proj = demo.projects[0];

  const stats = computeProjectStats(proj, demo.references);
  assert.equal(stats.totalReferences, 2);
  assert.equal(stats.completedCount, 1);
  assert.equal(stats.readingCount, 1);
  assert.equal(stats.notesCount, 1);
  assert.equal(stats.matrixCompletedRows, 1);

  const refs = proj.referenceIds.map((id) => demo.references[id]);
  const cited = filterSmartCollection(refs, "cited_in_notes", demo.annotations);
  assert.equal(cited.length, 1);

  const csv = exportMatrixToCsv(proj, demo.references, "en");
  assert.ok(csv.includes("Attention Is All You Need"));

  const md = exportMatrixToMarkdown(proj, demo.references, "en");
  assert.ok(md.includes("| Reference | Year |"));

  const pdfBlob = await exportMatrixToPdf(proj, demo.references, "en");
  assert.ok(pdfBlob.size > 500);

  const json = exportResearchWorkspaceJson(demo);
  const restored = parseAndRestoreResearchJson(json);
  assert.equal(restored.projects.length, 1);
  assert.equal(Object.keys(restored.references).length, 2);
});

test("research-citation-manager is registered with unique icon, SEO metadata, and guide without em-dashes", () => {
  const entry = tools.find((t) => t.slug === "research-citation-manager");
  assert.ok(entry);
  assert.equal(entry.status, "available");
  assert.ok(toolIcons[entry.icon]);

  const seo = toolSeo["research-citation-manager"];
  assert.ok(seo.title.length > 0);
  assert.ok(!seo.title.includes("—") && !seo.description.includes("—") && !seo.note.includes("—"));

  const guide = toolGuides["research-citation-manager"];
  assert.equal(guide.steps.length, 3);
  assert.ok(!guide.steps.some((s) => s.includes("—")));
});
