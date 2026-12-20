import fs from "node:fs";
import path from "node:path";

const ROOTS = ["app", "components", "features", "styles", "lib", "hooks"];
const ALLOWED_FILES = new Set([
  "styles/base/tokens.css",
  "lib/brand-colors.ts",
  "features/code-to-image/lib/code-to-image-palettes.ts",
  "features/color-palette/lib/palette-presets.ts",
  "features/regex-tester/lib/regex.ts",
  "lib/seo/tool-guides.ts",
]);

const HEX_RE = /(?<![&\w/])#(?:[0-9a-fA-F]{3,4}|[0-9a-fA-F]{6}|[0-9a-fA-F]{8})\b/g;
const NAMED_CSS_RE =
  /(?:color|background|border(?:-color)?)\s*:[^;]*(?<![-\w])(?:white|black)\b/i;

function walk(dir, files = []) {
  if (!fs.existsSync(dir)) return files;
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) walk(full, files);
    else if (/\.(css|ts|tsx)$/.test(entry.name)) files.push(full.replaceAll("\\", "/"));
  }
  return files;
}

function stripBlockCommentsPreserveLines(source) {
  return source
    .replace(/\{\/\*[\s\S]*?\*\/\}/g, (m) => m.replace(/[^\n]/g, " "))
    .replace(/\/\*[\s\S]*?\*\//g, (m) => m.replace(/[^\n]/g, " "));
}

const violations = [];

for (const root of ROOTS) {
  for (const file of walk(root)) {
    if (ALLOWED_FILES.has(file)) continue;
    const raw = fs.readFileSync(file, "utf8");
    const cleaned = stripBlockCommentsPreserveLines(raw);
    const isCss = file.endsWith(".css");
    const lines = cleaned.split(/\r?\n/);

    lines.forEach((line, idx) => {
      const trimmed = line.trim();
      if (!isCss && (trimmed.startsWith("//") || trimmed.startsWith("*"))) return;

      if (isCss && NAMED_CSS_RE.test(line)) {
        violations.push(`${file}:${idx + 1}: named white/black color (${trimmed})`);
      }

      for (const match of line.matchAll(HEX_RE)) {
        const hex = match[0];
        if (
          !isCss &&
          /(?:href|id|url|getElementById|querySelector|replace)=?\s*["'`]#/.test(trimmed)
        ) {
          continue;
        }
        violations.push(`${file}:${idx + 1}: hardcoded ${hex} (${trimmed})`);
      }
    });
  }
}

if (violations.length > 0) {
  console.error(`Found ${violations.length} hardcoded color violation(s):`);
  for (const item of violations) console.error(`  ${item}`);
  process.exit(1);
}

console.log(
  "Color token check passed: 0 hardcoded colors outside registered token files."
);
