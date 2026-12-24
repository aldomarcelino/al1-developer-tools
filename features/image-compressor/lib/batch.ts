import type { ImageFormat } from "./image-tools.ts";
import {
  applyRenameRule,
  filenameKey,
  isPortableFilename,
  type RenameOptions,
} from "../../zip-tool/lib/filenames.ts";

export type { RenameOptions };

export const defaultCompressedRename: RenameOptions = {
  prefix: "",
  suffix: "-compressed",
  find: "",
  replacement: "",
  numbered: false,
};

export const MAX_BATCH_FILES = 20;
export const MAX_BATCH_BYTES = 150 * 1024 * 1024;
export type ExportSettings = {
  format: ImageFormat;
  quality: number;
  scaleMode: "100" | "75" | "50" | "custom";
  width: string;
  height: string;
  lockAspectRatio: boolean;
};

export function outputDimensions(
  width: number,
  height: number,
  settings: ExportSettings
) {
  if (![width, height].every((n) => Number.isFinite(n) && n > 0))
    throw new Error("Invalid image dimensions.");
  let w: number, h: number;
  if (settings.scaleMode !== "custom") {
    const scale = Number(settings.scaleMode) / 100;
    w = width * scale;
    h = height * scale;
  } else {
    w = settings.width.trim() ? Number(settings.width) : width;
    h = settings.height.trim() ? Number(settings.height) : height;
    if (![w, h].every((n) => Number.isFinite(n) && n >= 1 && n <= 12000))
      throw new Error("Enter dimensions from 1 to 12,000 px.");
    if (settings.lockAspectRatio) {
      const scale = Math.min(w / width, h / height, 1);
      w = width * scale;
      h = height * scale;
    }
  }
  w = Math.max(1, Math.round(w));
  h = Math.max(1, Math.round(h));
  if (w * h > 60_000_000)
    throw new Error("Output exceeds 60 megapixels. Reduce the dimensions.");
  return { width: w, height: h };
}

export function defaultFormatForFilename(name: string, type?: string): ImageFormat {
  return /\.gif$/i.test(name) || type === "image/gif" ? "image/gif" : "image/webp";
}

export function outputFileName(name: string, format: ImageFormat, used: Set<string>) {
  const base = name.replace(/\.[^.]+$/, "").replace(/[\\/\x00-\x1f]/g, "_") || "image";
  const ext = format === "image/jpeg" ? "jpg" : format.split("/")[1];
  let candidate = `${base}-compressed.${ext}`;
  let n = 2;
  while (used.has(candidate.toLowerCase()))
    candidate = `${base}-compressed-${n++}.${ext}`;
  used.add(candidate.toLowerCase());
  return candidate;
}

export type ResolvedCompressedName = {
  name: string;
  overridden: boolean;
  error: string;
};

/**
 * Resolves output filenames for compressed images instantaneously without
 * triggering re-encoding. Preserves the actual target format extension.
 */
export function resolveCompressedNames(
  items: readonly { id: string; originalName: string; format: ImageFormat }[],
  options: RenameOptions,
  overrides: Readonly<Record<string, string>> = {}
): Record<string, ResolvedCompressedName> {
  const width = Math.max(2, String(items.length).length);
  const draft = items.map((item, index) => {
    const ext = item.format === "image/jpeg" ? "jpg" : item.format.split("/")[1];
    const hasOverride = Object.hasOwn(overrides, item.id);
    if (hasOverride) {
      const raw = overrides[item.id];
      const extPattern = new RegExp(`\\.${ext}$`, "i");
      const stem = raw.replace(extPattern, "");
      const name = stem ? `${stem}.${ext}` : "";
      return { id: item.id, name, stem, ext, overridden: true };
    }

    const base =
      item.originalName.replace(/\.[^.]+$/, "").replace(/[\\/\x00-\x1f]/g, "_") ||
      "image";
    const renamedWithDummy = applyRenameRule(`${base}.${ext}`, options, index, width);
    const stem = renamedWithDummy.slice(0, -(ext.length + 1));
    return { id: item.id, name: renamedWithDummy, stem, ext, overridden: false };
  });

  // Deduplicate auto-generated names so repeated uploads like two "image.png"
  // files work out-of-the-box; surface errors for invalid or colliding manual edits.
  const autoUsed = new Set<string>();
  const finalEntries = draft.map((entry) => {
    if (entry.overridden) {
      return entry;
    }
    let candidate = entry.name;
    let counter = 2;
    while (entry.stem && autoUsed.has(filenameKey(candidate))) {
      candidate = `${entry.stem}-${counter++}.${entry.ext}`;
    }
    if (candidate) autoUsed.add(filenameKey(candidate));
    return { ...entry, name: candidate };
  });

  const counts = new Map<string, number>();
  for (const entry of finalEntries) {
    if (!entry.name || !isPortableFilename(entry.name)) continue;
    const key = filenameKey(entry.name);
    counts.set(key, (counts.get(key) ?? 0) + 1);
  }

  const resolved: Record<string, ResolvedCompressedName> = {};
  for (const entry of finalEntries) {
    const invalid = !entry.stem || !isPortableFilename(entry.name);
    const duplicate = !invalid && (counts.get(filenameKey(entry.name)) ?? 0) > 1;
    resolved[entry.id] = {
      name: entry.name,
      overridden: entry.overridden,
      error: invalid ? "invalid" : duplicate ? "duplicate" : "",
    };
  }
  return resolved;
}
