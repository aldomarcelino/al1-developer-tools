import assert from "node:assert/strict";
import tools from "../config/tools.json" with { type: "json" };
import categories from "../config/tool-categories.json" with { type: "json" };

const base = process.argv[2] || "http://127.0.0.1:8787";
const origin = process.argv[3];
// A canonical origin may be configured while preview indexing stays disabled.
const indexSite = Boolean(origin) && process.argv[4] !== "noindex";
const populatedCategories = new Set(
  tools.filter(({ status }) => status === "available").map(({ category }) => category)
);
const placeholders = new Set(
  categories
    .filter(({ name }) => !populatedCategories.has(name))
    .map(({ slug }) => `/categories/${slug}`)
);
const paths = [
  "/",
  "/about",
  "/privacy",
  "/terms",
  ...categories.map(({ slug }) => `/categories/${slug}`),
  ...tools.map(({ slug }) => `/tools/${slug}`),
];
const titles = new Set();
const descriptions = new Set();
function attributes(tag) {
  return Object.fromEntries(
    [...tag.matchAll(/([\w:-]+)="([^"]*)"/g)].map((match) => [
      match[1],
      match[2].replaceAll("&amp;", "&").replaceAll("&quot;", '"'),
    ])
  );
}
for (const path of paths) {
  const response = await fetch(new URL(path, base), { headers: { "accept-language": "en" } });
  assert.equal(response.status, 200, path);
  assert.equal(
    response.headers.get("x-content-type-options"),
    "nosniff",
    `${path}: MIME protection`
  );
  assert.equal(
    response.headers.get("x-frame-options"),
    "DENY",
    `${path}: frame protection`
  );
  const html = await response.text();
  assert.match(html, /<html[^>]+lang="en"/, `${path}: HTML language`);
  const title = html.match(/<title>(.*?)<\/title>/s)?.[1];
  const tags = [...html.matchAll(/<meta\s[^>]*>/g)].map(([tag]) => attributes(tag));
  const meta = (key) =>
    tags.find((tag) => tag.name === key || tag.property === key)?.content;
  assert.ok(title && !titles.has(title), `${path}: unique title`);
  titles.add(title);
  assert.ok(title.includes("Ramupod"), `${path}: product title`);
  assert.equal(meta("application-name"), "Ramupod", `${path}: application name`);
  assert.equal(meta("og:site_name"), "Ramupod", `${path}: OG brand`);
  assert.equal(meta("og:locale"), "en_US", `${path}: OG locale`);
  assert.ok(meta("og:title")?.includes("Ramupod"), `${path}: OG title`);
  assert.ok(meta("twitter:title")?.includes("Ramupod"), `${path}: Twitter title`);
  assert.ok(
    meta("description") && !descriptions.has(meta("description")),
    `${path}: unique description`
  );
  descriptions.add(meta("description"));
  assert.equal(meta("og:description"), meta("description"), `${path}: OG description`);
  assert.equal(meta("twitter:card"), "summary_large_image", `${path}: Twitter card`);
  assert.ok(meta("author")?.includes("Aldo Marcelino NF Lubis"), `${path}: author`);
  const headings = (html.match(/<h1[\s>]/g) || []).length;
  // Markdown's document preview may legitimately contain its own H1.
  if (path.endsWith("markdown-editor")) assert.ok(headings >= 1);
  else assert.equal(headings, 1, `${path}: single primary H1`);
  assert.ok(
    html.includes('href="/about"') && html.includes("Designed &amp; built by"),
    `${path}: visible maker credit`
  );
  assert.ok(
    html.includes('href="/privacy"') && html.includes('href="/terms"'),
    `${path}: legal links`
  );
  const canonical = [...html.matchAll(/<link\s[^>]*>/g)]
    .map(([tag]) => attributes(tag))
    .find((tag) => tag.rel === "canonical")?.href;
  if (origin) {
    assert.equal(
      new URL(canonical).href,
      new URL(path, origin).href,
      `${path}: canonical`
    );
    assert.equal(
      new URL(meta("og:url")).href,
      new URL(canonical).href,
      `${path}: OG URL`
    );
    assert.equal(
      meta("og:image"),
      new URL("/social-preview.jpg", origin).href,
      `${path}: image`
    );
  } else {
    assert.equal(canonical, undefined, `${path}: no invented canonical`);
  }
  const noindex =
    path.endsWith("webhook-inspector") || placeholders.has(path) || !indexSite;
  assert.ok(
    meta("robots")
      ?.split(/,\s*/)
      .includes(noindex ? "noindex" : "index"),
    `${path}: indexing`
  );
  const data = [
    ...html.matchAll(
      /<script\b[^>]*\btype="application\/ld\+json"[^>]*>(.*?)<\/script>/gs
    ),
  ].map(([, json]) => JSON.parse(json));
  if (path === "/") {
    for (const category of categories) {
      assert.ok(
        html.includes(`href="/categories/${category.slug}"`),
        `${category.slug}: homepage category link`
      );
    }
  }
  if (path.startsWith("/categories/")) {
    const category = categories.find(
      (category) => path === `/categories/${category.slug}`
    );
    const expectedTools = tools.filter(
      (tool) =>
        (tool.category === category.name ||
          tool.secondaryCategories?.includes(category.name)) &&
        tool.status === "available"
    );
    for (const tool of expectedTools) {
      assert.ok(
        html.includes(`href="/tools/${tool.slug}"`),
        `${path}: crawlable ${tool.slug}`
      );
    }
    if (placeholders.has(path)) {
      assert.ok(html.includes("Coming soon"), `${path}: empty state`);
    } else if (origin) {
      const collection = data
        .flatMap((entry) => entry["@graph"] ?? [])
        .find((node) => node["@type"] === "CollectionPage");
      assert.equal(
        collection?.url,
        new URL(path, origin).href,
        `${path}: collection URL`
      );
      assert.equal(
        collection?.mainEntity.numberOfItems,
        expectedTools.length,
        `${path}: collection size`
      );
      assert.deepEqual(
        collection?.mainEntity.itemListElement.map((item) => item.url),
        expectedTools.map((tool) => new URL(`/tools/${tool.slug}`, origin).href),
        `${path}: collection tools`
      );
    }
  }
  if (origin && path === "/") {
    const site = data.find((entry) => entry["@type"] === "WebSite");
    assert.equal(site?.name, "Ramupod", "preferred Google site name");
    assert.equal(new URL(site.url).href, new URL(origin).href, "site schema origin");
    assert.equal(site.publisher?.["@type"], "Organization", "publisher identity");
    assert.equal(site.publisher.name, "Ramupod", "publisher name");
    assert.equal(
      site.publisher.logo?.url,
      new URL("/brand/ramupod-logo-512.png", origin).href,
      "publisher logo URL"
    );
    assert.ok(html.includes('href="/favicon-96x96.png"'), "raster favicon linked");
  }
  if (path.startsWith("/tools/") && !path.endsWith("webhook-inspector")) {
    assert.match(html, /<h2>How to use /, `${path}: server-rendered instructions`);
    assert.ok(html.includes("Try an example"), `${path}: visible example`);
    assert.ok(html.includes("What to know before using"), `${path}: limitations`);
  }
  if (path === "/about")
    assert.ok(
      data.some(
        (entry) =>
          entry["@type"] === "AboutPage" &&
          entry.creator.name === "Aldo Marcelino NF Lubis"
      ),
      "about page with factual creator schema"
    );
  if (origin && path.startsWith("/tools/") && !path.endsWith("webhook-inspector"))
    assert.ok(
      data.some((entry) =>
        entry["@graph"]?.some(
          (node) =>
            node["@type"] === "WebApplication" &&
            node.creator.name === "Aldo Marcelino NF Lubis"
        )
      ),
      `${path}: tool schema`
    );
  console.log(`OK ${path}`);
}
const redirects = [
  ["/tools/base64", "/tools/base64-url"],
  ["/tools/random-keygen", "/tools/uuid-generator"],
  ["/categories/database", "/categories/data"],
  ["/categories/network", "/categories/developer"],
  ["/categories/encoding", "/categories/developer"],
];
for (const [alias, target] of redirects) {
  const response = await fetch(new URL(alias, base), { redirect: "manual" });
  assert.equal(response.status, 308, alias);
  assert.equal(new URL(response.headers.get("location"), base).pathname, target);
}
const sitemap = await (await fetch(new URL("/sitemap.xml", base))).text();
assert.ok(!sitemap.includes("webhook-inspector"), "coming soon excluded from sitemap");
if (indexSite) {
  assert.equal(
    (sitemap.match(/<loc>/g) || []).length,
    paths.filter((path) => path !== "/tools/webhook-inspector" && !placeholders.has(path))
      .length,
    "homepage, maker, legal pages, and available tools"
  );
  assert.ok(sitemap.includes(new URL("/about", origin).href));
} else assert.equal((sitemap.match(/<loc>/g) || []).length, 0);
const robotsResponse = await fetch(new URL("/robots.txt", base));
assert.equal(robotsResponse.status, 200, "robots status");
const robots = await robotsResponse.text();
assert.match(robots, /User-Agent: \*/i, "robots user agent");
if (indexSite) {
  assert.ok(
    robots.includes(new URL("/sitemap.xml", origin).href),
    "robots production sitemap"
  );
  const locations = [...sitemap.matchAll(/<loc>(.*?)<\/loc>/g)].map((match) => match[1]);
  for (const location of locations) {
    assert.equal(new URL(location).origin, new URL(origin).origin, "sitemap origin");
  }
} else assert.ok(!robots.includes("Sitemap:"), "preview has no sitemap advertisement");
const missing = await fetch(new URL("/deployment-check-missing-page", base));
assert.equal(missing.status, 404, "unknown page");
const missingCategory = await fetch(
  new URL("/categories/deployment-check-missing-category", base)
);
assert.equal(missingCategory.status, 404, "unknown category");
for (const [path, contentType] of [
  ["/audio/piano-do-c4.mp3", "audio/mpeg"],
  ["/audio/ATTRIBUTION.txt", "text/plain"],
  ["/favicon.ico", "image/"],
]) {
  const response = await fetch(new URL(path, base), { headers: { "accept-language": "en" } });
  assert.equal(response.status, 200, `${path}: asset status`);
  assert.ok(
    response.headers.get("content-type")?.includes(contentType),
    `${path}: content type`
  );
}
const image = await fetch(new URL("/social-preview.jpg", base));
assert.equal(image.status, 200);
assert.ok(image.headers.get("content-type")?.includes("image/jpeg"));
const bytes = new DataView(await image.arrayBuffer());
assert.equal(bytes.getUint16(0), 0xffd8, "JPEG signature");
let dimensions;
for (let offset = 2; offset < bytes.byteLength - 8;) {
  const marker = bytes.getUint8(offset + 1);
  if (marker === 0xc0 || marker === 0xc2) {
    dimensions = [bytes.getUint16(offset + 7), bytes.getUint16(offset + 5)];
    break;
  }
  offset += 2 + bytes.getUint16(offset + 2);
}
assert.deepEqual(dimensions, [1200, 630], "social image dimensions");
for (const [path, size] of [
  ["/favicon-96x96.png", 96],
  ["/brand/ramupod-logo-512.png", 512],
]) {
  const response = await fetch(new URL(path, base), { headers: { "accept-language": "en" } });
  assert.equal(response.status, 200, `${path}: image available`);
  assert.ok(response.headers.get("content-type")?.includes("image/png"));
  const bytes = new DataView(await response.arrayBuffer());
  assert.equal(bytes.getUint32(0), 0x89504e47, `${path}: PNG signature`);
  assert.equal(bytes.getUint32(16), size, `${path}: width`);
  assert.equal(bytes.getUint32(20), size, `${path}: height`);
}
console.log(
  `SEO checks passed: ${paths.length} pages, security headers, ${redirects.length} redirects, robots, sitemap, 404, assets, and social image.`
);
