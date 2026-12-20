import {
  BlobReader,
  BlobWriter,
  Uint8ArrayReader,
  Uint8ArrayWriter,
  ZipReader,
  ZipWriter,
} from "@zip.js/zip.js/index-native.js";

export const PPTX_LIMITS = {
  maxInputBytes: 150 * 1024 * 1024, // 150 MiB per file
  maxDecompressedBytes: 500 * 1024 * 1024, // 500 MiB ZIP-bomb guard
  maxEntries: 10_000,
} as const;

export type PptxEntryMap = Map<string, Uint8Array>;

function isSafeZipPath(rawPath: string): boolean {
  if (!rawPath || rawPath.startsWith("/") || rawPath.startsWith("\\")) return false;
  if (rawPath.includes("\0") || rawPath.includes("\\")) return false;
  const parts = rawPath.split("/");
  return parts.every((seg) => seg !== ".." && seg !== ".");
}

export function normalizeArchivePath(path: string): string {
  return path.replace(/^\/+/, "").replace(/\\/g, "/");
}

/**
 * Reads a PPTX ZIP package into memory with strict ZIP-bomb, encryption,
 * and path-traversal validation.
 */
export async function readPptxArchive(
  input: Blob | ArrayBuffer | Uint8Array
): Promise<PptxEntryMap> {
  const blob =
    input instanceof Blob
      ? input
      : new Blob([input instanceof Uint8Array ? new Uint8Array(input) : input]);

  if (blob.size === 0) {
    throw new Error("The selected file is empty.");
  }
  if (blob.size > PPTX_LIMITS.maxInputBytes) {
    throw new Error("Presentation exceeds the 150 MiB client-side file limit.");
  }

  const reader = new ZipReader(new BlobReader(blob), {
    useWebWorkers: false,
    checkCrc32: true,
  });

  const entries: PptxEntryMap = new Map();
  let totalUncompressed = 0;
  let entryCount = 0;

  try {
    for await (const entry of reader.getEntriesGenerator()) {
      entryCount++;
      if (entryCount > PPTX_LIMITS.maxEntries) {
        throw new Error(
          "Presentation contains too many archive entries (limit: 10,000)."
        );
      }
      if (entry.encrypted) {
        throw new Error(
          "Password-protected or encrypted presentations are not supported."
        );
      }
      if (entry.symlink) {
        throw new Error("Unsupported symbolic link inside presentation archive.");
      }
      if (entry.directory) continue;

      const cleanName = normalizeArchivePath(entry.filename);
      if (!isSafeZipPath(cleanName)) {
        throw new Error(`Unsafe archive path detected: ${entry.filename}`);
      }

      if (Number.isFinite(entry.uncompressedSize) && entry.uncompressedSize > 0) {
        totalUncompressed += entry.uncompressedSize;
        if (totalUncompressed > PPTX_LIMITS.maxDecompressedBytes) {
          throw new Error("Presentation exceeds the 500 MiB decompressed safety limit.");
        }
      }

      const data = await entry.getData!(new Uint8ArrayWriter());
      if (!Number.isFinite(entry.uncompressedSize) || entry.uncompressedSize <= 0) {
        totalUncompressed += data.byteLength;
        if (totalUncompressed > PPTX_LIMITS.maxDecompressedBytes) {
          throw new Error("Presentation exceeds the 500 MiB decompressed safety limit.");
        }
      }

      entries.set(cleanName, data);
    }
  } finally {
    await reader.close();
  }

  if (!entries.has("[Content_Types].xml") || !entries.has("ppt/presentation.xml")) {
    throw new Error(
      "Invalid PPTX file: missing [Content_Types].xml or ppt/presentation.xml."
    );
  }

  // Reject macro-enabled presentations if vbaProject.bin is present
  for (const key of entries.keys()) {
    if (key.toLowerCase().endsWith("vbaproject.bin")) {
      throw new Error(
        "Macro-enabled presentations (.pptm / VBA macros) are not supported."
      );
    }
  }

  return entries;
}

const STORE_EXTENSIONS = new Set([
  "png",
  "jpg",
  "jpeg",
  "gif",
  "webp",
  "mp4",
  "m4a",
  "mp3",
  "wav",
  "ogg",
  "webm",
]);

/**
 * Serializes an entry map back into a valid PPTX Blob.
 * Already-compressed media files use level 0 (STORE) for speed and size.
 */
export async function writePptxArchive(entries: PptxEntryMap): Promise<Blob> {
  const writer = new ZipWriter(
    new BlobWriter(
      "application/vnd.openxmlformats-officedocument.presentationml.presentation"
    ),
    {
      useWebWorkers: false,
    }
  );

  const sortedPaths = [...entries.keys()].sort((a, b) => a.localeCompare(b));
  for (const path of sortedPaths) {
    const bytes = entries.get(path);
    if (!bytes) continue;
    const ext = path.split(".").pop()?.toLowerCase() ?? "";
    await writer.add(path, new Uint8ArrayReader(bytes), {
      level: STORE_EXTENSIONS.has(ext) ? 0 : 6,
    });
  }

  return writer.close();
}

/**
 * Bundles multiple output PPTX files into a single ZIP archive.
 */
export async function bundleFilesAsZip(
  files: Array<{ fileName: string; blob: Blob }>
): Promise<Blob> {
  const writer = new ZipWriter(new BlobWriter("application/zip"), {
    useWebWorkers: false,
  });

  for (const item of files) {
    await writer.add(item.fileName, new BlobReader(item.blob), { level: 1 });
  }

  return writer.close();
}
