export const PREVIEW_MAX_IMAGE_BYTES = 10 * 1024 * 1024; // 10 MiB
export const PREVIEW_MAX_TEXT_BYTES = 512 * 1024; // 512 KiB
export const PREVIEW_MAX_TEXT_CHARS = 120_000;
export const PREVIEW_MAX_PDF_BYTES = 20 * 1024 * 1024; // 20 MiB

const IMAGE_MIMES: Readonly<Record<string, string>> = {
  png: "image/png",
  jpg: "image/jpeg",
  jpeg: "image/jpeg",
  jfif: "image/jpeg",
  webp: "image/webp",
  gif: "image/gif",
  bmp: "image/bmp",
  ico: "image/x-icon",
  avif: "image/avif",
};

const TEXT_EXTENSIONS = new Set([
  "txt",
  "text",
  "md",
  "markdown",
  "mdx",
  "json",
  "jsonc",
  "json5",
  "yaml",
  "yml",
  "toml",
  "ini",
  "cfg",
  "conf",
  "env",
  "csv",
  "tsv",
  "xml",
  "svg",
  "html",
  "htm",
  "css",
  "scss",
  "less",
  "js",
  "mjs",
  "cjs",
  "jsx",
  "ts",
  "mts",
  "cts",
  "tsx",
  "py",
  "rb",
  "go",
  "rs",
  "java",
  "kt",
  "swift",
  "c",
  "h",
  "cpp",
  "hpp",
  "cs",
  "php",
  "sql",
  "sh",
  "bash",
  "zsh",
  "ps1",
  "bat",
  "log",
  "diff",
  "patch",
  "gitignore",
  "gitattributes",
  "editorconfig",
  "dockerfile",
  "makefile",
  "license",
  "readme",
  "tex",
  "bib",
  "ris",
  "srt",
  "vtt",
]);

const KNOWN_TEXT_BASENAMES = new Set([
  "readme",
  "license",
  "notice",
  "changelog",
  "makefile",
  "dockerfile",
  ".gitignore",
  ".env",
  ".editorconfig",
  ".prettierrc",
]);

export type PreviewClassification =
  | { kind: "image"; mime: string }
  | { kind: "pdf" }
  | { kind: "text" }
  | { kind: "binary" }
  | { kind: "tooLarge" };

export function classifyArchivePreview(
  filename: string,
  uncompressedSize: number
): PreviewClassification {
  const base = filename.split("/").at(-1)?.toLowerCase() ?? "";
  const dot = base.lastIndexOf(".");
  const ext = dot > 0 ? base.slice(dot + 1) : "";

  if (Object.hasOwn(IMAGE_MIMES, ext)) {
    if (uncompressedSize > PREVIEW_MAX_IMAGE_BYTES) return { kind: "tooLarge" };
    return { kind: "image", mime: IMAGE_MIMES[ext] };
  }

  if (ext === "pdf") {
    if (uncompressedSize > PREVIEW_MAX_PDF_BYTES) return { kind: "tooLarge" };
    return { kind: "pdf" };
  }

  if (TEXT_EXTENSIONS.has(ext) || KNOWN_TEXT_BASENAMES.has(base)) {
    if (uncompressedSize > PREVIEW_MAX_TEXT_BYTES) return { kind: "tooLarge" };
    return { kind: "text" };
  }

  // Extensionless small files can still be sniffed for UTF-8 text.
  if (!ext && uncompressedSize <= PREVIEW_MAX_TEXT_BYTES) {
    return { kind: "text" };
  }

  return { kind: "binary" };
}

export function decodeSafeText(bytes: Uint8Array): {
  text: string;
  truncated: boolean;
} | null {
  const sample = bytes.subarray(0, 8192);
  if (sample.some((b) => b === 0 || b < 9 || (b > 13 && b < 32))) {
    return null;
  }
  const text = new TextDecoder("utf-8", { fatal: false }).decode(bytes);
  if (text.length > PREVIEW_MAX_TEXT_CHARS) {
    return { text: text.slice(0, PREVIEW_MAX_TEXT_CHARS), truncated: true };
  }
  return { text, truncated: false };
}
