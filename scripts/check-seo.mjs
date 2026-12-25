import assert from "node:assert/strict";
import { audienceToolkits } from "../config/audiences.ts";
import tools from "../config/tools.json" with { type: "json" };
import categories from "../config/tool-categories.json" with { type: "json" };
import { toolSeo } from "../lib/seo/tool-metadata.ts";
import {
  audienceSocialPreviews,
  categorySocialPreviews,
  getAudienceSocialPreview,
  getCategorySocialPreview,
  getPageSocialPreview,
  getToolSocialPreview,
  pageSocialPreviews,
  toolSocialPreviews,
} from "../lib/seo/tool-social-previews.ts";

const base = process.argv[2] || "http://127.0.0.1:8787";
const origin = process.argv[3];
// A canonical origin may be configured while preview indexing stays disabled.
const indexSite = Boolean(origin) && process.argv[4] !== "noindex";
const availableTools = tools.filter(({ status }) => status === "available");
const populatedCategories = new Set(
  availableTools.flatMap(({ category, secondaryCategories }) => [
    category,
    ...(secondaryCategories ?? []),
  ])
);
const placeholders = new Set(
  categories
    .filter(({ name }) => !populatedCategories.has(name))
    .map(({ slug }) => `/categories/${slug}`)
);
const plannedPaths = new Set(
  tools.filter(({ status }) => status !== "available").map(({ slug }) => `/tools/${slug}`)
);
const isPublicPage = (path) =>
  path !== "/settings" && !plannedPaths.has(path) && !placeholders.has(path);
const paths = [
  "/",
  "/about",
  "/support",
  "/privacy",
  "/terms",
  "/student-dashboard",
  "/settings",
  ...audienceToolkits.map(({ slug }) => `/for/${slug}`),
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
function metadataTags(html) {
  const tags = [...html.matchAll(/<meta\s[^>]*>/g)].map(([tag]) => attributes(tag));
  return (key) => tags.find((tag) => tag.name === key || tag.property === key)?.content;
}

function canonicalHref(html) {
  return [...html.matchAll(/<link\s[^>]*>/g)]
    .map(([tag]) => attributes(tag))
    .find((tag) => tag.rel === "canonical")?.href;
}

for (const path of paths) {
  const response = await fetch(new URL(path, base), {
    headers: { "accept-language": "en" },
  });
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
  const meta = metadataTags(html);
  assert.ok(title && !titles.has(title), `${path}: unique title`);
  titles.add(title);
  assert.ok(title.includes("Ramupod"), `${path}: product title`);
  assert.equal(meta("application-name"), "Ramupod", `${path}: application name`);
  assert.equal(meta("og:site_name"), "Ramupod", `${path}: OG brand`);
  assert.equal(meta("og:locale"), "en_US", `${path}: OG locale`);
  assert.ok(
    response.headers.get("vary")?.toLowerCase().includes("accept-language"),
    `${path}: Vary Accept-Language header`
  );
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
  const canonical = canonicalHref(html);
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
    const preview = path.startsWith("/tools/")
      ? getToolSocialPreview(path.slice(7), "en")
      : path.startsWith("/for/")
        ? getAudienceSocialPreview(path.slice(5), "en")
        : path.startsWith("/categories/")
          ? getCategorySocialPreview(path.slice(12), "en")
          : path === "/student-dashboard"
            ? getPageSocialPreview("student-dashboard", "en")
            : undefined;
    const expectedImage = new URL(preview?.path ?? "/social-preview.jpg", origin).href;
    assert.equal(meta("og:image"), expectedImage, `${path}: Open Graph image`);
    assert.equal(meta("twitter:image"), expectedImage, `${path}: X card image`);
  } else {
    assert.equal(canonical, undefined, `${path}: no invented canonical`);
  }
  const noindex = !indexSite || !isPublicPage(path);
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
    const expectedTools = availableTools.filter(
      (tool) =>
        tool.category === category.name ||
        tool.secondaryCategories?.includes(category.name)
    );
    const toolLinks = [...html.matchAll(/<a\b[^>]*>/g)]
      .map(([tag]) => attributes(tag))
      .filter((link) => link.class?.split(/\s+/).includes("tool-card"))
      .map((link) => link.href);
    assert.deepEqual(
      [...toolLinks].sort(),
      expectedTools.map((tool) => `/tools/${tool.slug}`).sort(),
      `${path}: crawlable category tools`
    );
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
        collection?.mainEntity.itemListElement.map(({ url, position }) => ({
          url,
          position,
        })),
        toolLinks.map((href, index) => ({
          url: new URL(href, origin).href,
          position: index + 1,
        })),
        `${path}: collection tools follow grid order`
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
  if (path.startsWith("/tools/") && isPublicPage(path)) {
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
  const footer =
    html.match(
      /<footer\b[^>]*\bclass="[^"]*\bsite-footer\b[^"]*"[^>]*>(.*?)<\/footer>/s
    )?.[1] ?? "";
  assert.ok(footer.includes('href="/support"'), `${path}: link to Support in the footer`);
  if (path === "/about") {
    const main = html.match(/<main\b[^>]*>(.*?)<\/main>/s)?.[1] ?? "";
    assert.ok(
      main.includes('href="/support"'),
      "About links to Support in the page content"
    );
  }
  if (origin && path.startsWith("/for/")) {
    const collection = data
      .flatMap((entry) => entry["@graph"] ?? [])
      .find((node) => node["@type"] === "CollectionPage");
    assert.equal(collection?.url, new URL(path, origin).href, `${path}: audience schema`);
    assert.ok(collection?.mainEntity?.numberOfItems > 0, `${path}: audience items`);
  }
  if (origin && path.startsWith("/tools/") && isPublicPage(path)) {
    const graphNodes = data.flatMap((entry) => entry["@graph"] ?? []);
    const webApp = graphNodes.find(
      (node) =>
        node["@type"] === "WebApplication" &&
        node.creator?.name === "Aldo Marcelino NF Lubis"
    );
    assert.ok(webApp, `${path}: tool schema`);
    assert.equal(webApp.offers?.price, "0", `${path}: free WebApplication offer`);
    assert.ok(webApp.inLanguage, `${path}: WebApplication language`);
    if (path === "/tools/image-compressor") {
      assert.equal(
        webApp.applicationCategory,
        "MultimediaApplication",
        `${path}: accurate applicationCategory`
      );
    }
    if (path === "/tools/cv-builder") {
      assert.equal(
        webApp.applicationCategory,
        "ProductivityApplication",
        `${path}: accurate applicationCategory`
      );
    }
    const breadcrumb = graphNodes.find((node) => node["@type"] === "BreadcrumbList");
    assert.equal(
      breadcrumb?.itemListElement?.length,
      3,
      `${path}: 3-level tool breadcrumb`
    );
  }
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
const sitemapResponse = await fetch(new URL("/sitemap.xml", base));
assert.equal(sitemapResponse.status, 200, "sitemap status");
const sitemap = await sitemapResponse.text();
const locations = [...sitemap.matchAll(/<loc>\s*([^<]+?)\s*<\/loc>/g)].map(
  ([, location]) => location
);
const expectedLocations = indexSite
  ? paths.filter(isPublicPage).map((path) => new URL(path, origin).href)
  : [];
assert.deepEqual(locations.sort(), expectedLocations.sort(), "exact sitemap URLs");
const robotsResponse = await fetch(new URL("/robots.txt", base));
assert.equal(robotsResponse.status, 200, "robots status");
const robots = await robotsResponse.text();
assert.match(robots, /User-Agent: \*/i, "robots user agent");
assert.match(robots, /^Allow:\s*\/\s*$/im, "public pages can be crawled");
assert.match(
  robots,
  /^Disallow:\s*\/api\/\s*$/im,
  "API routes are excluded from crawling"
);
assert.doesNotMatch(robots, /^Disallow:\s*\/\s*$/im, "noindex pages can be crawled");
if (indexSite) {
  assert.ok(
    robots.includes(new URL("/sitemap.xml", origin).href),
    "robots production sitemap"
  );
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
  const response = await fetch(new URL(path, base), {
    headers: { "accept-language": "en" },
  });
  assert.equal(response.status, 200, `${path}: asset status`);
  assert.ok(
    response.headers.get("content-type")?.includes(contentType),
    `${path}: content type`
  );
}
async function checkJpeg(path, width, height) {
  const image = await fetch(new URL(path, base));
  assert.equal(image.status, 200, `${path}: image status`);
  assert.match(image.headers.get("content-type") ?? "", /^image\/jpeg\b/, path);
  const bytes = new DataView(await image.arrayBuffer());
  assert.equal(bytes.getUint16(0), 0xffd8, `${path}: JPEG signature`);
  let dimensions;
  for (let offset = 2; offset < bytes.byteLength - 8;) {
    const marker = bytes.getUint8(offset + 1);
    if (marker === 0xc0 || marker === 0xc2) {
      dimensions = [bytes.getUint16(offset + 7), bytes.getUint16(offset + 5)];
      break;
    }
    offset += 2 + bytes.getUint16(offset + 2);
  }
  assert.deepEqual(dimensions, [width, height], `${path}: social image dimensions`);
}
await checkJpeg("/social-preview.jpg", 1200, 630);
for (const [slug, copy] of Object.entries(toolSocialPreviews)) {
  for (const locale of ["en", "id"]) {
    const preview = getToolSocialPreview(slug, locale);
    await checkJpeg(preview.path, preview.width, preview.height);
    if (!origin) continue;

    const path = `/tools/${slug}`;
    const response = await fetch(
      new URL(`${path}?fullscreen=1&utm_source=release-check`, base),
      {
        headers: { "accept-language": locale, "user-agent": "Twitterbot/1.0" },
      }
    );
    assert.equal(response.status, 200, `${path} (${locale}): share URL`);
    const html = await response.text();
    const head = html.match(/<head\b[^>]*>(.*?)<\/head>/s)?.[1] ?? "";
    const meta = metadataTags(head);
    const title = (head.match(/<title>(.*?)<\/title>/s)?.[1] ?? "").replaceAll(
      "&amp;",
      "&"
    );
    const expected = locale === "id" ? copy.idMetadata : toolSeo[slug];
    const canonical = new URL(path, origin).href;
    const image = new URL(preview.path, origin).href;
    assert.match(
      html,
      new RegExp(`<html[^>]+lang="${locale}"`),
      `${path}: share language`
    );
    assert.equal(title, `${expected.title} · Ramupod`, `${path} (${locale}): title`);
    assert.equal(
      meta("description"),
      expected.description,
      `${path} (${locale}): description`
    );
    assert.equal(canonicalHref(head), canonical, `${path} (${locale}): clean canonical`);
    assert.equal(meta("og:url"), canonical, `${path} (${locale}): clean share URL`);
    assert.equal(meta("og:locale"), locale === "id" ? "id_ID" : "en_US");
    for (const prefix of ["og", "twitter"]) {
      assert.equal(meta(`${prefix}:title`), title, `${path} (${locale}): share title`);
      assert.equal(
        meta(`${prefix}:description`),
        expected.description,
        `${path} (${locale}): share description`
      );
      assert.equal(meta(`${prefix}:image`), image, `${path} (${locale}): share image`);
      assert.equal(
        meta(`${prefix}:image:alt`),
        preview.alt,
        `${path} (${locale}): share image alt`
      );
    }
    assert.equal(meta("og:image:width"), String(preview.width));
    assert.equal(meta("og:image:height"), String(preview.height));
  }
}
for (const [slug, previewFn, prefix] of [
  ...Object.keys(audienceSocialPreviews).map((slug) => [
    slug,
    getAudienceSocialPreview,
    "/for/",
  ]),
  ...Object.keys(categorySocialPreviews).map((slug) => [
    slug,
    getCategorySocialPreview,
    "/categories/",
  ]),
  ...Object.keys(pageSocialPreviews).map((slug) => [slug, getPageSocialPreview, "/"]),
]) {
  for (const locale of ["en", "id"]) {
    const preview = previewFn(slug, locale);
    await checkJpeg(preview.path, preview.width, preview.height);
    if (!origin) continue;
    const path = `${prefix}${slug}`;
    const response = await fetch(new URL(path, base), {
      headers: { "accept-language": locale, "user-agent": "Twitterbot/1.0" },
    });
    assert.equal(response.status, 200, `${path} (${locale}): hub share URL`);
    const html = await response.text();
    const head = html.match(/<head\b[^>]*>(.*?)<\/head>/s)?.[1] ?? "";
    const meta = metadataTags(head);
    const image = new URL(preview.path, origin).href;
    for (const tagPrefix of ["og", "twitter"]) {
      assert.equal(
        meta(`${tagPrefix}:image`),
        image,
        `${path} (${locale}): hub share image`
      );
      assert.equal(
        meta(`${tagPrefix}:image:alt`),
        preview.alt,
        `${path} (${locale}): hub share image alt`
      );
    }
    assert.equal(meta("og:image:width"), String(preview.width));
    assert.equal(meta("og:image:height"), String(preview.height));
  }
}
for (const [path, size] of [
  ["/favicon-96x96.png", 96],
  ["/brand/ramupod-logo-512.png", 512],
]) {
  const response = await fetch(new URL(path, base), {
    headers: { "accept-language": "en" },
  });
  assert.equal(response.status, 200, `${path}: image available`);
  assert.ok(response.headers.get("content-type")?.includes("image/png"));
  const bytes = new DataView(await response.arrayBuffer());
  assert.equal(bytes.getUint32(0), 0x89504e47, `${path}: PNG signature`);
  assert.equal(bytes.getUint32(16), size, `${path}: width`);
  assert.equal(bytes.getUint32(20), size, `${path}: height`);
}
const manifestResponse = await fetch(new URL("/manifest.webmanifest", base));
assert.equal(manifestResponse.status, 200, "manifest status");
const manifestJson = await manifestResponse.json();
assert.ok(manifestJson.name?.includes("Ramupod"), "manifest brand name");
assert.ok(manifestJson.icons?.length > 0, "manifest icons");
console.log(
  `SEO checks passed: ${paths.length} pages, ${redirects.length} redirects, sitemap, manifest, 404, security headers, and localized social previews.`
);
