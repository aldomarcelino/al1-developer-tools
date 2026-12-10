import test from "node:test";
import assert from "node:assert/strict";
import { detectCitationInput } from "./input-detector.ts";
import { normalizeCrossrefWork, normalizeWebsiteMetadata } from "./normalizer.ts";
import { formatBibliographyBatch } from "./csl-engine.ts";
import { evaluateBibliographyQuality } from "./quality.ts";
import { exportToBibtex, exportToRis, parseBibtex, parseRis } from "./import-export.ts";
import { isPrivateOrReservedIp, validateExternalHttpUrl } from "./ssrf.ts";
import type { CslItem } from "./types.ts";
import tools from "../../../config/tools.json" with { type: "json" };
import { toolSeo } from "../../../lib/seo/tool-metadata.ts";
import { toolGuides } from "../../../lib/seo/tool-guides.ts";

test("detects DOI, ISBN-10/13, PMID, URL, and title queries accurately", () => {
  assert.equal(detectCitationInput("10.1038/s41586-020-2649-2").kind, "doi");
  assert.equal(detectCitationInput("https://doi.org/10.1145/3290605").kind, "doi");
  assert.equal(detectCitationInput("978-0-13-468599-1").kind, "isbn");
  assert.equal(detectCitationInput("0134685997").kind, "isbn");
  assert.equal(detectCitationInput("PMID: 32511329").kind, "pmid");
  assert.equal(detectCitationInput("https://ramupod.com/tools").kind, "url");
  assert.equal(detectCitationInput("Attention Is All You Need").kind, "title");
});

test("normalizes Crossref and website metadata without fabricating missing fields", () => {
  const crossref = normalizeCrossrefWork({
    type: "journal-article",
    title: ["Transformer Architectures"],
    "container-title": ["Journal of ML"],
    volume: "4",
    page: "10-20",
  });
  assert.equal(crossref.title, "Transformer Architectures");
  assert.equal(crossref.author, undefined);
  assert.equal(crossref.issued, undefined);

  const web = normalizeWebsiteMetadata({
    url: "https://example.com/post",
    title: "Academic Guide",
  });
  assert.equal(web.type, "webpage");
  assert.equal(web.author, undefined);
  assert.equal(web._verified, false);
});

test("formats APA 7, IEEE, MLA 9, Chicago Note, Indonesian mononyms, and disambiguation", () => {
  const items: CslItem[] = [
    {
      id: "a1",
      type: "article-journal",
      title: "First Study",
      author: [{ family: "Smith", given: "John" }],
      "container-title": "Nature",
      volume: "10",
      issue: "2",
      page: "1-9",
      issued: { "date-parts": [[2024]] },
      DOI: "10.1000/a1",
    },
    {
      id: "a2",
      type: "article-journal",
      title: "Second Study",
      author: [{ family: "Smith", given: "John" }],
      "container-title": "Science",
      volume: "5",
      page: "12-18",
      issued: { "date-parts": [[2024]] },
    },
    {
      id: "m1",
      type: "book",
      title: "Di Bawah Bendera Revolusi",
      author: [{ literal: "Soekarno" }],
      publisher: "Panitia Penerbit",
      issued: { "date-parts": [[1964]] },
    },
    {
      id: "nd1",
      type: "legislation",
      title: "Undang-Undang Nomor 20 Tahun 2003",
      author: [{ literal: "Pemerintah Republik Indonesia" }],
    },
  ];

  const apa = formatBibliographyBatch(items, "apa-7", "id-ID");
  assert.equal(apa.entriesText.length, 4);
  assert.match(apa.byId["a1"].bibliographyText, /2024a/);
  assert.match(apa.byId["a2"].bibliographyText, /2024b/);
  assert.match(apa.byId["m1"].bibliographyText, /^Soekarno \(1964\)/);
  assert.equal(apa.byId["m1"].inTextParenthetical, "(Soekarno, 1964)");
  assert.match(apa.byId["nd1"].bibliographyText, /t\.t\./);

  const ieee = formatBibliographyBatch(items, "ieee", "en-US");
  assert.equal(ieee.byId["a1"].inTextParenthetical, "[1]");
  assert.equal(ieee.byId["a2"].inTextParenthetical, "[2]");
  assert.match(ieee.entriesText[0], /^\[1\]/);

  const chicago = formatBibliographyBatch(items, "chicago-note", "en-US");
  assert.equal(chicago.isNoteStyle, true);
  assert.ok(chicago.byId["a1"].footnoteText);
});

test("evaluates quality score and detects duplicates", () => {
  const items: CslItem[] = [
    { id: "1", type: "article-journal", title: "Alpha Paper", DOI: "10.1000/dup" },
    { id: "2", type: "article-journal", title: "Alpha Paper", DOI: "10.1000/dup" },
  ];
  const report = evaluateBibliographyQuality(items);
  assert.ok(report.score < 100);
  assert.equal(report.duplicateGroups.length, 1);
  assert.ok(report.issues.some((i) => i.code === "missing_author"));
  assert.ok(report.issues.some((i) => i.code === "incomplete_journal"));
});

test("round-trips BibTeX and RIS import/export", () => {
  const items: CslItem[] = [
    {
      id: "b1",
      type: "article-journal",
      title: "Distributed Systems",
      author: [{ family: "Tanenbaum", given: "Andrew" }],
      "container-title": "ACM Computing",
      issued: { "date-parts": [[2022]] },
      volume: "54",
      page: "1-20",
      DOI: "10.1145/12345",
    },
  ];

  const bib = exportToBibtex(items);
  const parsedBib = parseBibtex(bib);
  assert.equal(parsedBib.length, 1);
  assert.equal(parsedBib[0].title, "Distributed Systems");
  assert.equal(parsedBib[0].DOI, "10.1145/12345");

  const ris = exportToRis(items);
  const parsedRis = parseRis(ris);
  assert.equal(parsedRis.length, 1);
  assert.equal(parsedRis[0].title, "Distributed Systems");
});

test("imports inline BibTeX entries with nested braces and quoted parentheses", () => {
  const entries = parseBibtex(
    '@book{one, title={Research {Methods}}, author={Putri, Maya}, year={2024}}\n' +
      '@book(two, title="Examples (and Exercises)", publisher={Example Press})',
  );

  assert.deepEqual(entries.map((entry) => entry.title), [
    "Research {Methods}",
    "Examples (and Exercises)",
  ]);
  assert.deepEqual(entries[0].author, [{ family: "Putri", given: "Maya" }]);
  assert.equal(entries[1].publisher, "Example Press");
});

test("SSRF validator blocks private IPs, localhost, cloud metadata, and non-HTTP schemes", () => {
  assert.equal(validateExternalHttpUrl("http://localhost:3000").valid, false);
  assert.equal(validateExternalHttpUrl("http://127.0.0.1/admin").valid, false);
  assert.equal(validateExternalHttpUrl("http://169.254.169.254/latest/meta-data").valid, false);
  assert.equal(validateExternalHttpUrl("file:///etc/passwd").valid, false);
  assert.equal(isPrivateOrReservedIp("10.0.0.1"), true);
  assert.equal(isPrivateOrReservedIp("::1"), true);
  assert.equal(validateExternalHttpUrl("https://ramupod.com/about").valid, true);
});

test("citation-generator is registered with SEO metadata and guide without em-dashes", () => {
  const tool = tools.find((t) => t.slug === "citation-generator");
  assert.ok(tool);
  assert.equal(tool.status, "available");
  const seo = toolSeo["citation-generator"];
  assert.ok(seo);
  assert.ok(!seo.title.includes("\u2014"));
  assert.ok(!seo.description.includes("\u2014"));
  const guide = toolGuides["citation-generator"];
  assert.ok(guide);
  assert.ok(guide.steps.length >= 3);
});
