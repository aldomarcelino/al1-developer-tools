import { createZip } from "@/lib/browser/zip";
import { renderMarkdownToHtml } from "@/lib/markdown/render-html";
import type { ExtractedAsset } from "./pdf-geometry.ts";

/**
 * Bundles the generated Markdown file plus any extracted image/chart assets
 * into a single downloadable ZIP archive (reusing `lib/browser/zip.ts`).
 * Rewrites relative `assets/<name>` paths to flat archive filenames when needed.
 */
export function createMarkdownZipBlob(
  markdownFilename: string,
  markdown: string,
  assets: readonly ExtractedAsset[]
): Blob {
  const encoder = new TextEncoder();
  const safeMdName = markdownFilename.replace(/[\\/\x00]/g, "_") || "document.md";
  // Flatten asset references (`assets/page-1-img-1.png` -> `page-1-img-1.png`) because
  // `createZip` intentionally enforces flat portable entry names.
  let rewrittenMd = markdown;
  const entries: { name: string; bytes: Uint8Array }[] = [];
  const seen = new Set<string>();

  for (const asset of assets) {
    const flatName = asset.filename.split("/").pop() || `${asset.id}.png`;
    if (seen.has(flatName.toLowerCase())) continue;
    seen.add(flatName.toLowerCase());
    rewrittenMd = rewrittenMd.replaceAll(`(${asset.filename})`, `(${flatName})`);
    entries.push({ name: flatName, bytes: asset.bytes });
  }

  entries.unshift({ name: safeMdName, bytes: encoder.encode(rewrittenMd) });
  const zipBytes = createZip(entries);
  return new Blob([zipBytes], { type: "application/zip" });
}

function uint8ToBase64(bytes: Uint8Array): string {
  const chunkSize = 0x8000;
  let binary = "";
  for (let i = 0; i < bytes.length; i += chunkSize) {
    binary += String.fromCharCode(...bytes.subarray(i, i + chunkSize));
  }
  return btoa(binary);
}

/**
 * Produces a self-contained single-file Markdown string with extracted assets
 * inlined as Base64 data URIs. Strictly for offline human viewing — NOT recommended
 * for AI/LLM prompts because Base64 inflates token count dramatically.
 */
export function embedAssetsAsBase64Markdown(
  markdown: string,
  assets: readonly ExtractedAsset[]
): string {
  let output = markdown;
  for (const asset of assets) {
    const dataUri = `data:${asset.mime};base64,${uint8ToBase64(asset.bytes)}`;
    output = output.replaceAll(`(${asset.filename})`, `(${dataUri})`);
  }
  return output;
}

function escapeHtml(text: string): string {
  return text
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

/**
 * Strictly allowlisted HTML table pass-through for merged-cell fallback tables
 * emitted by `table-extractor.ts` (`<table>`, `<thead>`, `<tbody>`, `<tr>`, `<th>`, `<td>`
 * with only numeric `colspan`/`rowspan` and `style="text-align:right"`).
 */
function sanitizeHtmlTableBlock(rawTable: string): string {
  const allowedTags = new Set(["table", "thead", "tbody", "tr", "th", "td"]);
  return rawTable.replace(
    /<(\/?)([a-zA-Z0-9]+)([^>]*)>/g,
    (_full, slash: string, tagName: string, attrs: string) => {
      const lower = tagName.toLowerCase();
      if (!allowedTags.has(lower)) return escapeHtml(_full);
      if (slash) return `</${lower}>`;
      if (lower === "table") return `<table class="md-table">`;
      if (lower === "th" || lower === "td") {
        const safeAttrs: string[] = [];
        const colspan = attrs.match(/\bcolspan="(\d{1,2})"/i);
        const rowspan = attrs.match(/\browspan="(\d{1,2})"/i);
        const alignRight = /style="text-align:\s*right"/i.test(attrs);
        if (colspan) safeAttrs.push(`colspan="${colspan[1]}"`);
        if (rowspan) safeAttrs.push(`rowspan="${rowspan[1]}"`);
        if (alignRight) safeAttrs.push(`style="text-align:right"`);
        return `<${lower}${safeAttrs.length ? " " + safeAttrs.join(" ") : ""}>`;
      }
      return `<${lower}>`;
    }
  );
}

/**
 * Renders generated Markdown to HTML with two safe enhancements:
 * 1) Strictly allowlisted HTML `<table>` rendering (for merged-cell tables).
 * 2) Replacing relative `assets/...` image URLs with temporary local `blob:` URLs
 *    so extracted figures preview inline inside the browser.
 */
export function renderPdfMarkdownPreview(
  markdown: string,
  assetUrls: ReadonlyMap<string, string>
): string {
  if (!markdown) return "";

  const placeholders: { token: string; html: string }[] = [];
  let working = markdown.replace(/<table[\s>][\s\S]*?<\/table>/gi, (match) => {
    const token = `RAMUPODHTMLTABLETOKEN${placeholders.length}END`;
    placeholders.push({
      token,
      html: `<div class="md-table-wrapper">${sanitizeHtmlTableBlock(match)}</div>`,
    });
    return `\n\n${token}\n\n`;
  });

  // Replace local asset image syntax with a safe placeholder token before passing to renderMarkdownToHtml.
  const imgPlaceholders: { token: string; html: string }[] = [];
  working = working.replace(
    /!\[([^\]]*)\]\((assets\/[^)\s]+)\)/g,
    (_m, alt: string, path: string) => {
      const url = assetUrls.get(path);
      if (!url || !url.startsWith("blob:")) return _m;
      const token = `RAMUPODASSETIMGTOKEN${imgPlaceholders.length}END`;
      imgPlaceholders.push({
        token,
        html: `<figure class="md-figure"><img src="${escapeHtml(url)}" alt="${escapeHtml(alt)}" class="md-img" loading="lazy" /></figure>`,
      });
      return token;
    }
  );

  let html = renderMarkdownToHtml(working);
  for (const item of placeholders) {
    html = html.replace(`<p>${item.token}</p>`, item.html).replace(item.token, item.html);
  }
  for (const item of imgPlaceholders) {
    html = html.replace(`<p>${item.token}</p>`, item.html).replace(item.token, item.html);
  }
  return html;
}
