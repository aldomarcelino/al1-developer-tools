import type { Locale } from "../../../lib/i18n/config.ts";
import type { FileRouteAction } from "../../../lib/browser/tool-file-handoff.ts";

type FileKind =
  "pdf" | "heic" | "json" | "csv" | "tsv" | "video" | "zip" | "jpeg" | "image" | "yaml" | "env";

const endings: Readonly<Record<string, FileKind>> = {
  pdf: "pdf",
  heic: "heic",
  heif: "heic",
  json: "json",
  csv: "csv",
  tsv: "tsv",
  mp4: "video",
  webm: "video",
  zip: "zip",
  jpg: "jpeg",
  jpeg: "jpeg",
  png: "image",
  webp: "image",
  yaml: "yaml",
  yml: "yaml",
  env: "env",
};

const mimeTypes: Readonly<Record<string, FileKind>> = {
  "application/pdf": "pdf",
  "image/heic": "heic",
  "image/heif": "heic",
  "application/json": "json",
  "text/csv": "csv",
  "text/tab-separated-values": "tsv",
  "video/mp4": "video",
  "video/webm": "video",
  "application/zip": "zip",
  "application/x-zip-compressed": "zip",
  "image/jpeg": "jpeg",
  "image/png": "image",
  "image/webp": "image",
  "application/yaml": "yaml",
  "text/yaml": "yaml",
  "application/x-yaml": "yaml",
};

const checksum = { tool: "hash-generator", label: "Generate checksum" } as const;

const routes = {
  pdf: [
    { tool: "pdf-editor", label: "Edit PDF" },
    { tool: "pdf-compressor", label: "Compress PDF" },
    { tool: "pdf-merge-split", label: "Merge or split PDF" },
    { tool: "pdf-to-image", label: "Convert PDF to images" },
  ],
  heic: [{ tool: "heic-to-jpg", label: "Convert to JPG or PNG" }],
  json: [
    { tool: "json-formatter", label: "Format JSON" },
    { tool: "csv-json-converter", label: "Convert JSON to CSV", mode: "json-to-csv" },
    { tool: "json-yaml-converter", label: "Convert JSON to YAML", mode: "json-to-yaml" },
    { tool: "json-to-typescript", label: "Generate TypeScript types" },
  ],
  csv: [
    { tool: "csv-json-converter", label: "Convert CSV to JSON", mode: "csv-to-json" },
  ],
  tsv: [
    { tool: "csv-json-converter", label: "Convert TSV to JSON", mode: "tsv-to-json" },
  ],
  video: [{ tool: "screen-recorder", label: "Preview video" }],
  zip: [{ tool: "zip-tool", label: "Open ZIP" }, checksum],
  jpeg: [
    { tool: "image-compressor", label: "Compress or convert image" },
    { tool: "image-resizer", label: "Resize or crop image" },
    { tool: "exif-viewer-remover", label: "Inspect & remove EXIF" },
  ],
  image: [
    { tool: "image-compressor", label: "Compress or convert image" },
    { tool: "image-resizer", label: "Resize or crop image" },
  ],
  yaml: [
    { tool: "json-yaml-converter", label: "Convert YAML to JSON", mode: "yaml-to-json" },
  ],
  env: [
    { tool: "json-yaml-converter", label: "Convert .env to JSON", mode: "env-to-json" },
  ],
} satisfies Record<FileKind, readonly FileRouteAction[]>;

const indonesianActions: Record<string, string> = {
  "hash-generator": "Buat checksum",
  "pdf-editor": "Edit PDF",
  "pdf-compressor": "Kompres PDF",
  "pdf-merge-split": "Gabung atau pisah PDF",
  "pdf-to-image": "Ubah PDF ke gambar",
  "heic-to-jpg": "Ubah ke JPG atau PNG",
  "json-formatter": "Rapikan JSON",
  "json-to-csv": "Ubah JSON ke CSV",
  "json-to-yaml": "Ubah JSON ke YAML",
  "json-to-typescript": "Buat tipe TypeScript",
  "csv-to-json": "Ubah CSV ke JSON",
  "tsv-to-json": "Ubah TSV ke JSON",
  "screen-recorder": "Lihat pratinjau video",
  "zip-tool": "Buka ZIP",
  "image-compressor": "Kompres atau konversi gambar",
  "image-resizer": "Potong atau ubah ukuran gambar",
  "exif-viewer-remover": "Cek dan hapus EXIF",
  "yaml-to-json": "Ubah YAML ke JSON",
  "env-to-json": "Ubah .env ke JSON",
};

export function getFileRoute(
  file: Pick<File, "name" | "type">,
  locale: Locale = "en"
): {
  kind: FileKind | undefined;
  actions: readonly FileRouteAction[];
} {
  const extension = file.name.match(/\.([a-z0-9]+)$/i)?.[1].toLowerCase();
  const kind =
    (/^\.env(?:\.|$)/i.test(file.name) ? "env" : undefined) ??
    (extension && Object.hasOwn(endings, extension) ? endings[extension] : undefined) ??
    (Object.hasOwn(mimeTypes, file.type) ? mimeTypes[file.type] : undefined);
  const actions: readonly FileRouteAction[] = kind ? routes[kind] : [checksum];
  if (locale === "en") return { kind, actions };

  return {
    kind,
    actions: actions.map((action) => ({
      ...action,
      label: indonesianActions[action.mode ?? action.tool] ?? action.label,
    })),
  };
}
