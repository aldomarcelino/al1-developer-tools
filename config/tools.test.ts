import test from "node:test";
import assert from "node:assert/strict";
import {
  tools,
  categoryFilters,
  headerTools,
  matchesToolQuery,
  isFeaturedTool,
  searchTools,
  toolCategoriesList,
  toolCopy,
  categoryCopy,
} from "./tools.ts";
import { toolCategories } from "./tool-categories.ts";
import {
  featuredToolSlugs,
  homepageFlagship,
  shortcutSlugs,
} from "./tool-presentation.ts";
import categories from "./tool-categories.json" with { type: "json" };
import { toolIcons } from "../components/cummon/tool-icons.ts";

const matches = (query: string) =>
  tools.filter((tool) => matchesToolQuery(tool, query)).map((tool) => tool.slug);

test("promoted placements reference available tools without duplicate shortcuts", () => {
  const available = new Set(
    tools.filter(({ status }) => status === "available").map(({ slug }) => slug)
  );
  assert.deepEqual(
    headerTools.map(({ slug }) => slug),
    [...shortcutSlugs]
  );
  assert.equal(new Set(shortcutSlugs).size, shortcutSlugs.length);
  assert.equal(headerTools[0]?.slug, homepageFlagship.slug);

  for (const slug of featuredToolSlugs) {
    assert.ok(available.has(slug), slug);
  }

  assert.deepEqual(
    tools
      .filter(({ slug }) => isFeaturedTool(slug))
      .map(({ slug }) => slug)
      .sort(),
    [...featuredToolSlugs].sort()
  );
});
test("search filters include every category with available tools", () => {
  const active = new Set(
    tools
      .filter(({ status }) => status === "available")
      .flatMap((tool) => toolCategoriesList(tool))
  );
  assert.deepEqual(
    categoryFilters.slice(1).map(({ value }) => value),
    categories.filter(({ name }) => active.has(name)).map(({ name }) => name)
  );
});
test("search resolves supported capabilities and aliases", () => {
  for (const [query, slug] of [
    ["svg to jsx", "svg-optimizer"],
    ["optimasi svg", "svg-optimizer"],
    ["konversi satuan", "unit-converter"],
    ["binary data", "unit-converter"],
    ["cron expression", "cron-builder"],
    ["jadwal cron", "cron-builder"],
    ["JSON to YAML", "json-yaml-converter"],
    ["yaml to json", "json-yaml-converter"],
    ["gambar ke pdf", "image-to-pdf"],
    ["pdf ke gambar", "pdf-to-image"],
    ["word ke pdf", "word-to-pdf"],
    ["selisih tanggal", "date-calculator"],
    ["working days", "date-calculator"],
    ["password generator", "uuid-generator"],
    ["epoch", "timestamp-converter"],
    ["JSON -> TS", "json-to-typescript"],
    ["hitung karakter", "character-counter"],
    ["notulen", "notes"],
    ["url decode", "base64-url"],
    [" AXIOS ", "curl-to-code"],
    ["json diff", "diff-viewer"],
    ["compare diff", "diff-viewer"],
    ["code diff", "diff-viewer"],
    ["compress gif", "image-compressor"],
    ["gif compressor", "image-compressor"],
    ["convert to jxl", "image-compressor"],
    ["jxl converter", "image-compressor"],
    ["excel to json", "csv-json-converter"],
    ["cron job", "cron-builder"],
    ["days between dates", "date-calculator"],
    ["pdf to markdown", "pdf-to-markdown"],
    ["pdf to md", "pdf-to-markdown"],
    ["pdf ke markdown", "pdf-to-markdown"],
    ["edit dokumen pdf", "pdf-editor"],
    ["edit file pdf", "pdf-editor"],
    ["markdown to pdf", "markdown-to-pdf"],
    ["md to pdf", "markdown-to-pdf"],
  ] as const)
    assert.ok(matches(query).includes(slug), query);
});
test("homepage tasks lead to the intended available tool", () => {
  const available = tools.filter(({ status }) => status === "available");
  for (const [query, slug] of [
    ["edit PDF", "pdf-editor"],
    ["shrink image", "image-compressor"],
    ["merge PDF", "pdf-merge-split"],
    ["gabung pdf", "pdf-merge-split"],
    ["kompres pdf", "pdf-compressor"],
    ["format JSON", "json-formatter"],
    ["bug report", "qa-bug-report"],
    ["rekam layar", "screen-recorder"],
  ]) {
    assert.equal(searchTools(available, query)[0]?.slug, slug, query);
  }
});

test("search supports multi-term queries and empty queries", () => {
  assert.ok(matches("count character").includes("character-counter"));
  assert.equal(matches("  ").length, tools.length);
  assert.deepEqual(matches("unknown capability xqz"), []);
  assert.deepEqual(searchTools(tools, "!!!"), []);
  assert.deepEqual(searchTools(tools, "  "), tools);
});

test("category filters separate media from developer tools", () => {
  const screenFilter = categoryFilters.find(({ value }) => value === "Media");
  assert.equal(screenFilter?.label, "Media");
  assert.equal(
    searchTools(tools, "Screen Recorder", screenFilter.value)[0]?.slug,
    "screen-recorder"
  );
  assert.ok(
    searchTools(tools, "", "Developer").some(({ slug }) => slug === "qa-bug-report")
  );
  assert.ok(
    !searchTools(tools, "", "Developer").some(({ slug }) => slug === "screen-recorder")
  );
  assert.deepEqual(searchTools(tools, "Screen Recorder", "Utilities"), []);
});

test("multi-category tools appear in all assigned categories without inflating unique tool count", () => {
  assert.ok(searchTools(tools, "", "Image").some(({ slug }) => slug === "image-to-pdf"));
  assert.ok(searchTools(tools, "", "Documents").some(({ slug }) => slug === "image-to-pdf"));
  assert.ok(searchTools(tools, "", "Developer").some(({ slug }) => slug === "json-formatter"));
  assert.ok(searchTools(tools, "", "Data").some(({ slug }) => slug === "json-formatter"));

  const imageCat = toolCategories.find((c) => c.name === "Image");
  const docsCat = toolCategories.find((c) => c.name === "Documents");
  assert.ok(imageCat?.tools.some((t) => t.slug === "image-to-pdf"));
  assert.ok(docsCat?.tools.some((t) => t.slug === "image-to-pdf"));
});
test("keywords describe available features without promising token verification or live webhooks", () => {
  assert.ok(!matches("verify signature").includes("jwt-decoder"));
  assert.deepEqual(tools.find((tool) => tool.slug === "webhook-inspector")?.keywords, []);
});

test("every tool, including planned tools, has a distinct registered icon", () => {
  assert.equal(new Set(tools.map((tool) => tool.icon)).size, tools.length);
  const components = tools.map((tool) => toolIcons[tool.icon]);
  assert.ok(components.every(Boolean), "Every icon key must resolve without a fallback");
  assert.equal(
    new Set(components).size,
    tools.length,
    "Icon keys must not alias the same Lucide component"
  );
});

test("search tolerates spelling errors and adjacent transpositions", () => {
  for (const [query, slug] of [
    ["jsson fomratter", "json-formatter"],
    ["pdf compresor", "pdf-compressor"],
    ["lorem ipsmu", "lorem-ipsum-generator"],
    ["scren recroder", "screen-recorder"],
  ] as const) {
    assert.ok(matches(query).includes(slug), query);
  }
  assert.deepEqual(matches("zzzzzzz unknown xqz"), []);
  assert.ok(!matches("jst").includes("jwt-decoder"), "Short acronyms stay exact");
});

test("ranks Scientific Calculator as the top result for calculator and calculation queries", () => {
  for (const q of [
    "calculator",
    "Calculator",
    "kalkulator",
    "calc",
    "scientific calculator",
    "Scientific Calculator",
    "kalkulator ilmiah",
  ]) {
    for (const cat of ["All", "All tools", "Utilities"]) {
      const results = searchTools(tools, q, cat);
      assert.ok(results.length > 0, `Expected search results for query: ${q} in ${cat}`);
      assert.equal(
        results[0].slug,
        "scientific-calculator",
        `Expected scientific-calculator to be top result for "${q}" in "${cat}", but got "${results[0].slug}"`
      );
    }
  }
});


test("Indonesian catalog has copy for every tool and category", () => {
  for (const tool of tools) {
    const localized = toolCopy(tool, "id");
    assert.notEqual(localized.description, tool.description, tool.slug);
    assert.equal(localized.highlights?.length, tool.highlights?.length, tool.slug);
  }
  for (const category of categories) {
    assert.notEqual(categoryCopy(category, "id").description, category.description, category.slug);
  }
});

test("Indonesian search supports local phrases and existing English names", () => {
  assert.equal(searchTools(tools, "gabung pdf", "Documents", "id")[0]?.slug, "pdf-merge-split");
  assert.equal(searchTools(tools, "screen recorder", "All", "id")[0]?.slug, "screen-recorder");
  assert.equal(searchTools(tools, "tangkapan layar", "All", "id")[0]?.slug, "screenshot-studio");
});
