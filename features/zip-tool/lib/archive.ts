import {
  BlobReader,
  BlobWriter,
  ZipReader,
  ZipWriter,
  type Entry,
  type FileEntry,
} from "@zip.js/zip.js/index-native.js";
import { entryPath, filenameKey, isPortableFilename } from "./filenames.ts";
import { archiveLimits } from "./limits.ts";

export type ArchiveItem = {
  entry: Entry;
  path?: string[];
  issue?: string;
};

export async function openArchive(file: Blob) {
  if (file.size > archiveLimits.inputBytes)
    throw new Error("Choose a ZIP up to 100 MiB.");
  const reader = new ZipReader(new BlobReader(file), {
    useWebWorkers: false,
    checkCrc32: true,
    strictness: "strict",
  });
  const items: ArchiveItem[] = [];
  try {
    for await (const entry of reader.getEntriesGenerator()) {
      if (items.length >= archiveLimits.files)
        throw new Error("This ZIP contains more than 1,000 entries.");

      const path = entryPath(entry.filename, entry.directory);
      let issue: string | undefined;
      if (!path) issue = "Unsupported file path";
      else if (entry.symlink) issue = "Symbolic link";
      else if (entry.encrypted) issue = "Password protected";
      else if (
        !entry.directory &&
        entry.compressionMethod !== 0 &&
        entry.compressionMethod !== 8
      )
        issue = "Unsupported compression";
      else if (
        !Number.isSafeInteger(entry.uncompressedSize) ||
        entry.uncompressedSize < 0 ||
        entry.uncompressedSize > archiveLimits.extractionBytes
      )
        issue = "Exceeds extraction limit";
      items.push({ entry, path, issue });
    }
    return items;
  } finally {
    await reader.close();
  }
}

export async function createArchive(
  files: readonly { file: Blob; name: string }[],
  signal?: AbortSignal
) {
  if (
    !files.length ||
    files.length > archiveLimits.files ||
    files.reduce((total, { file }) => total + file.size, 0) > archiveLimits.inputBytes
  )
    throw new Error("Select up to 1,000 files and 100 MiB combined.");

  const names = new Set<string>();
  for (const { name } of files) {
    const key = filenameKey(name);
    if (!isPortableFilename(name) || names.has(key))
      throw new Error("Resolve invalid or duplicate filenames before creating the ZIP.");
    names.add(key);
  }

  const writer = new ZipWriter(new BlobWriter("application/zip"), {
    useWebWorkers: false,
  });
  for (const { file, name } of files)
    await writer.add(name, new BlobReader(file), { signal });
  return await writer.close();
}

async function writeEntry(
  entry: FileEntry,
  write: (chunk: Uint8Array<ArrayBuffer>) => void | Promise<void>,
  signal?: AbortSignal
) {
  let written = 0;
  await entry.getData(
    new WritableStream<Uint8Array<ArrayBuffer>>({
      write(chunk) {
        written += chunk.byteLength;
        if (written > entry.uncompressedSize || written > archiveLimits.extractionBytes)
          throw new Error("Extracted file exceeds its size limit.");
        return write(chunk);
      },
    }),
    { signal }
  );
}

export async function extractFile(item: ArchiveItem, signal?: AbortSignal) {
  if (item.issue || !item.path || item.entry.directory)
    throw new Error("This entry cannot be downloaded.");

  const chunks: Uint8Array<ArrayBuffer>[] = [];
  await writeEntry(
    item.entry,
    (chunk) => {
      chunks.push(chunk);
    },
    signal
  );
  return new Blob(chunks, { type: "application/octet-stream" });
}

export function planFolderExtraction(items: readonly ArchiveItem[]) {
  const paths = new Map<string, { name: string; directory: boolean }>();
  const supported = [];
  let total = 0;

  for (const item of items) {
    if (!item.path || item.issue) continue;
    total += item.entry.directory ? 0 : item.entry.uncompressedSize;
    if (total > archiveLimits.extractionBytes)
      throw new Error(
        "Extract up to 200 MiB in one batch. Download larger batches file by file."
      );
    const path = item.path;
    for (let index = 1; index <= path.length; index++) {
      const name = path.slice(0, index).join("/");
      const directory = index < path.length || item.entry.directory;
      const key = filenameKey(name);
      const previous = paths.get(key);
      if (previous && (!previous.directory || !directory || previous.name !== name))
        throw new Error(
          "The ZIP has conflicting paths. Download these files individually."
        );
      paths.set(key, { directory, name });
    }
    supported.push({ ...item, path });
  }
  if (!supported.length) throw new Error("There are no supported entries to extract.");
  return supported;
}

export async function extractToFolder(
  items: ReturnType<typeof planFolderExtraction>,
  folder: FileSystemDirectoryHandle,
  signal?: AbortSignal
) {
  for (const { entry, path } of items) {
    signal?.throwIfAborted();
    let parent = folder;
    const directories = entry.directory ? path : path.slice(0, -1);
    for (const name of directories)
      parent = await parent.getDirectoryHandle(name, { create: true });
    if (entry.directory) continue;

    const handle = await parent.getFileHandle(path[path.length - 1], { create: true });
    const writer = await handle.createWritable();
    try {
      await writeEntry(entry, (chunk) => writer.write(chunk), signal);
      await writer.close();
    } catch (error) {
      await writer.abort();
      throw error;
    }
  }
}
