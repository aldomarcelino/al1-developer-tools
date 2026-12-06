import assert from "node:assert/strict";
import test from "node:test";
import { BlobReader, BlobWriter, ZipWriter } from "@zip.js/zip.js/index-native.js";
import {
  createArchive,
  extractFile,
  openArchive,
  planFolderExtraction,
} from "./archive.ts";
import { initialRename, previewNames } from "./filenames.ts";

test("renames copies, preserves extensions, and catches ambiguous local names", () => {
  const preview = previewNames(["IMG_1.JPG", "IMG_2.jpg"], {
    ...initialRename,
    find: "IMG_",
    replacement: "photo-",
    prefix: "event-",
    suffix: "-final",
    numbered: true,
  });
  assert.deepEqual(preview, [
    { name: "event-01-photo-1-final.JPG", error: "" },
    { name: "event-02-photo-2-final.jpg", error: "" },
  ]);
  assert.ok(
    previewNames(["Photo.JPG", "photo.jpg"], initialRename).every(({ error }) => error)
  );
  assert.ok(previewNames(["file.txt"], { ...initialRename, prefix: "../" })[0].error);
});

test("creates a real ZIP, lists files and extracts byte-identical content", async () => {
  const archive = await createArchive([
    { file: new Blob(["data ".repeat(100)]), name: "01-report.txt" },
    { file: new Blob([]), name: "Kosong.txt" },
  ]);
  const entries = await openArchive(archive);
  assert.deepEqual(
    entries.map(({ entry }) => entry.filename),
    ["01-report.txt", "Kosong.txt"]
  );
  assert.equal(await (await extractFile(entries[0])).text(), "data ".repeat(100));
  assert.equal((await extractFile(entries[1])).size, 0);
});

test("inspects nested entries and rejects output collisions before extracting", async () => {
  const writer = new ZipWriter(new BlobWriter(), { useWebWorkers: false });
  await writer.add("folder/cat.txt", new BlobReader(new Blob(["one"])));
  await writer.add("folder/CAT.txt", new BlobReader(new Blob(["two"])));
  const entries = await openArchive(await writer.close());
  assert.equal(await (await extractFile(entries[0])).text(), "one");
  assert.throws(() => planFolderExtraction(entries), /conflicting paths/);
  await assert.rejects(
    createArchive([
      { file: new Blob([]), name: "x" },
      { file: new Blob([]), name: "X" },
    ]),
    /duplicate filenames/
  );
  await assert.rejects(openArchive(new Blob(["not a zip"])));
});
