import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import {
  canClean,
  cleanMetadata,
  inspectImageMetadata,
} from "../features/exif-viewer-remover/lib/image-metadata.ts";

const fixture = async (name) =>
  new Uint8Array(
    await readFile(new URL(`./fixtures/image-metadata/${name}`, import.meta.url))
  );
const combinations = [
  ["oriented.jpg", "jpeg", ["exif"], 6],
  ["Gemini_Generated_Image.webp", "webp", ["exif"], 6],
  ["transparent.png", "png", ["text"], undefined],
];
for (const [name, format, remove, orientation] of combinations) {
  const bytes = await fixture(name);
  const before = await inspectImageMetadata(bytes);
  assert.equal(before.format, format);
  assert.equal(before.orientation, orientation);
  assert.deepEqual(before.unreadable, []);
  for (const family of remove) assert.equal(canClean(before, family), true);
  const output = await cleanMetadata(bytes, before, remove);
  assert.equal(output.after.orientation, before.orientation);
  assert.equal(output.after.alpha, before.alpha);
  assert.equal(output.after.width, before.width);
  assert.equal(output.after.height, before.height);
  assert.deepEqual(
    output.after.blocks
      .filter((block) => block.family === "icc")
      .map((block) => block.data),
    before.blocks.filter((block) => block.family === "icc").map((block) => block.data)
  );
  assert.equal(
    output.after.rows.some((row) => /GPSLatitude|gps\.latitude/.test(row.key)),
    false
  );
  assert.equal(
    output.after.rows.some((row) => row.family === "text"),
    false
  );
  assert.ok(output.bytes.length < bytes.length);
}
const jpg = await fixture("plain.jpg");
assert.deepEqual((await inspectImageMetadata(jpg)).blocks, []);
const described = await fixture("described.jpg");
const describedReport = await inspectImageMetadata(described);
assert.deepEqual(
  describedReport.blocks.map(({ family }) => family),
  ["xmp", "iptc", "comments"]
);
assert.ok(
  describedReport.rows.some((row) => row.family === "iptc" && row.value === "Author")
);
const strippedComment = await cleanMetadata(described, describedReport, ["comments"]);
assert.deepEqual(
  strippedComment.after.blocks.map(({ family }) => family),
  ["xmp", "iptc"]
);
const firstScan = (data) =>
  data.findIndex((byte, index) => byte === 255 && data[index + 1] === 218);
assert.deepEqual(
  strippedComment.bytes.subarray(firstScan(strippedComment.bytes)),
  described.subarray(firstScan(described))
);
const oversized = jpg.slice();
const sof = oversized.findIndex(
  (byte, index) => byte === 255 && oversized[index + 1] === 192
);
new DataView(oversized.buffer).setUint32(sof + 5, 0x20002000);
await assert.rejects(inspectImageMetadata(oversized), /resolution/);
const animated = await fixture("animated.webp");
assert.equal((await inspectImageMetadata(animated)).animation, true);
const xmpChunk = Uint8Array.of(88, 77, 80, 32, 4, 0, 0, 0, 60, 88, 47, 62);
const animatedAnnotated = Uint8Array.of(...animated, ...xmpChunk);
animatedAnnotated[20] |= 4;
new DataView(animatedAnnotated.buffer).setUint32(4, animatedAnnotated.length - 8, true);
const cleanAnimation = await cleanMetadata(
  animatedAnnotated,
  await inspectImageMetadata(animatedAnnotated),
  ["xmp"]
);
assert.deepEqual(cleanAnimation.bytes, animated);
await assert.rejects(inspectImageMetadata(jpg.subarray(0, -2)), /invalid/);
await assert.rejects(inspectImageMetadata(Uint8Array.of(1, 2, 3)), /unsupported/);
const signedLike = Uint8Array.of(
  ...jpg.subarray(0, 2),
  255,
  235,
  0,
  6,
  74,
  80,
  0,
  0,
  ...jpg.subarray(2)
);
const protectedImage = await inspectImageMetadata(signedLike);
assert.ok(protectedImage.blocks.some((block) => block.family === "credentials"));
await assert.rejects(cleanMetadata(signedLike, protectedImage, ["exif"]), /cleanup/);
const fakeName = await inspectImageMetadata(await fixture("Gemini_Generated_Image.webp"));
assert.ok(!fakeName.blocks.some((block) => block.family === "credentials"));
const png = await fixture("transparent.png");
png[24] ^= 1;
await assert.rejects(inspectImageMetadata(png), /invalid/);
console.log(
  "JPEG, PNG and WebP inspection, orientation, ICC, cleanup verification, provenance guard and validation passed."
);
