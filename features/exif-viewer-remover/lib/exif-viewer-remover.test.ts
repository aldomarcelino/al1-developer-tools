import test from "node:test";
import assert from "node:assert/strict";
import { parseJpegMetadata } from "./jpeg-metadata.ts";
import { buildCleanJpeg, cleanJpegFilename } from "./jpeg-cleaner.ts";

function makeSegment(marker: number, payload: Uint8Array): Uint8Array {
  const len = payload.length + 2;
  const out = new Uint8Array(2 + len);
  out[0] = 0xff;
  out[1] = marker;
  out[2] = (len >> 8) & 0xff;
  out[3] = len & 0xff;
  out.set(payload, 4);
  return out;
}

function concat(...parts: Uint8Array[]): Uint8Array {
  const total = parts.reduce((sum, p) => sum + p.length, 0);
  const out = new Uint8Array(total);
  let offset = 0;
  for (const p of parts) {
    out.set(p, offset);
    offset += p.length;
  }
  return out;
}

function asciiBytes(text: string): Uint8Array {
  return new Uint8Array([...text].map((ch) => ch.charCodeAt(0)));
}

function buildExifSegment(options: {
  make?: string;
  model?: string;
  dateTimeOriginal?: string;
  orientation?: number;
  gps?: { lat: [number, number, number]; latRef: "N" | "S"; lon: [number, number, number]; lonRef: "E" | "W" };
  thumbnail?: boolean;
}): Uint8Array {
  const buf = new Uint8Array(512);
  const view = new DataView(buf.buffer);
  // "II" little-endian TIFF header
  buf[0] = 0x49;
  buf[1] = 0x49;
  view.setUint16(2, 0x002a, true);
  view.setUint32(4, 8, true); // IFD0 at 8

  let dataPtr = 220;
  const writeString = (str: string) => {
    const start = dataPtr;
    for (let i = 0; i < str.length; i++) buf[dataPtr++] = str.charCodeAt(i);
    buf[dataPtr++] = 0;
    return { offset: start, length: str.length + 1 };
  };
  const writeRationals = (vals: [number, number, number]) => {
    const start = dataPtr;
    for (const v of vals) {
      view.setUint32(dataPtr, Math.round(v * 100), true);
      view.setUint32(dataPtr + 4, 100, true);
      dataPtr += 8;
    }
    return start;
  };

  type Entry = { tag: number; type: number; count: number; val: number };
  const ifd0Entries: Entry[] = [];
  if (options.make) {
    const s = writeString(options.make);
    ifd0Entries.push({ tag: 0x010f, type: 2, count: s.length, val: s.offset });
  }
  if (options.model) {
    const s = writeString(options.model);
    ifd0Entries.push({ tag: 0x0110, type: 2, count: s.length, val: s.offset });
  }
  if (options.orientation !== undefined) {
    ifd0Entries.push({ tag: 0x0112, type: 3, count: 1, val: options.orientation });
  }

  let exifIfdOffset = 0;
  if (options.dateTimeOriginal) {
    exifIfdOffset = 340;
    const s = writeString(options.dateTimeOriginal);
    view.setUint16(exifIfdOffset, 1, true);
    view.setUint16(exifIfdOffset + 2, 0x9003, true);
    view.setUint16(exifIfdOffset + 4, 2, true);
    view.setUint32(exifIfdOffset + 6, s.length, true);
    view.setUint32(exifIfdOffset + 10, s.offset, true);
    ifd0Entries.push({ tag: 0x8769, type: 4, count: 1, val: exifIfdOffset });
  }

  let gpsIfdOffset = 0;
  if (options.gps) {
    gpsIfdOffset = 380;
    const latOff = writeRationals(options.gps.lat);
    const lonOff = writeRationals(options.gps.lon);
    const gpsEntries: Entry[] = [
      { tag: 0x0001, type: 2, count: 2, val: options.gps.latRef.charCodeAt(0) },
      { tag: 0x0002, type: 5, count: 3, val: latOff },
      { tag: 0x0003, type: 2, count: 2, val: options.gps.lonRef.charCodeAt(0) },
      { tag: 0x0004, type: 5, count: 3, val: lonOff },
    ];
    view.setUint16(gpsIfdOffset, gpsEntries.length, true);
    gpsEntries.forEach((e, idx) => {
      const p = gpsIfdOffset + 2 + idx * 12;
      view.setUint16(p, e.tag, true);
      view.setUint16(p + 2, e.type, true);
      view.setUint32(p + 4, e.count, true);
      view.setUint32(p + 8, e.val, true);
    });
    ifd0Entries.push({ tag: 0x8825, type: 4, count: 1, val: gpsIfdOffset });
  }

  view.setUint16(8, ifd0Entries.length, true);
  ifd0Entries.forEach((e, idx) => {
    const p = 10 + idx * 12;
    view.setUint16(p, e.tag, true);
    view.setUint16(p + 2, e.type, true);
    view.setUint32(p + 4, e.count, true);
    view.setUint32(p + 8, e.val, true);
  });

  const nextIfdPtr = 10 + ifd0Entries.length * 12;
  if (options.thumbnail) {
    const ifd1Offset = 460;
    view.setUint32(nextIfdPtr, ifd1Offset, true);
    view.setUint16(ifd1Offset, 1, true);
    view.setUint16(ifd1Offset + 2, 0x0201, true);
    view.setUint16(ifd1Offset + 4, 4, true);
    view.setUint32(ifd1Offset + 6, 1, true);
    view.setUint32(ifd1Offset + 10, 480, true);
  }

  return makeSegment(0xe1, concat(asciiBytes("Exif\0\0"), buf));
}

function buildMinimalJpeg(extraSegments: Uint8Array[] = [], width = 800, height = 600): Uint8Array {
  const sofPayload = new Uint8Array(11);
  const sofView = new DataView(sofPayload.buffer);
  sofPayload[0] = 8;
  sofView.setUint16(1, height, false);
  sofView.setUint16(3, width, false);
  sofPayload[5] = 3;
  const sof0 = makeSegment(0xc0, sofPayload);
  const sos = makeSegment(0xda, new Uint8Array([3, 1, 0, 2, 0x11, 3, 0x11, 0, 0x3f, 0]));
  const scanData = new Uint8Array([0x12, 0x34, 0x56]);
  return concat(
    new Uint8Array([0xff, 0xd8]),
    ...extraSegments,
    sof0,
    sos,
    scanData,
    new Uint8Array([0xff, 0xd9])
  );
}

test("parses EXIF camera, capture time, portrait orientation, GPS, XMP, IPTC, COM, thumbnail, and ICC", () => {
  const exif = buildExifSegment({
    make: "Fujifilm",
    model: "X-T5",
    dateTimeOriginal: "2026:12:07 07:30:00",
    orientation: 6,
    gps: { lat: [6, 12, 0], latRef: "S", lon: [106, 50, 0], lonRef: "E" },
    thumbnail: true,
  });
  const xmp = makeSegment(0xe1, asciiBytes("http://ns.adobe.com/xap/1.0/\0<x:xmpmeta/>"));
  const iptc = makeSegment(0xed, asciiBytes("Photoshop 3.0\x008BIM"));
  const com = makeSegment(0xfe, asciiBytes("Taken at office"));
  const iccPayload = new Uint8Array(40);
  iccPayload.set(asciiBytes("ICC_PROFILE\0"), 0);
  iccPayload[12] = 1;
  iccPayload[13] = 1;
  iccPayload.set(asciiBytes("RGB "), 14 + 16);
  const icc = makeSegment(0xe2, iccPayload);

  const jpeg = buildMinimalJpeg([exif, xmp, iptc, com, icc], 1200, 800);
  const report = parseJpegMetadata(jpeg);

  assert.equal(report.sofWidth, 1200);
  assert.equal(report.sofHeight, 800);
  assert.equal(report.visualWidth, 800); // swapped due to orientation 6
  assert.equal(report.visualHeight, 1200);
  assert.equal(report.hasExif, true);
  assert.equal(report.hasXmp, true);
  assert.equal(report.hasIptc, true);
  assert.equal(report.hasComment, true);
  assert.equal(report.hasThumbnail, true);
  assert.equal(report.hasGps, true);
  assert.equal(report.hasIccProfile, true);
  assert.equal(report.make, "Fujifilm");
  assert.equal(report.model, "X-T5");
  assert.equal(report.dateTime, "2026:12:07 07:30:00");
  assert.equal(report.orientation, 6);
  assert.ok(report.gps);
  assert.ok(Math.abs(report.gps.latitude - -6.2) < 0.001);
  assert.ok(Math.abs(report.gps.longitude - 106.8333) < 0.001);
  assert.equal(report.commentPreview, "Taken at office");
  assert.equal(report.iccDescription, "RGB");
});

test("lossless clean copy strips EXIF, GPS, XMP, IPTC, COM, and thumbnail while preserving ICC", async () => {
  const exif = buildExifSegment({
    make: "Apple",
    model: "iPhone",
    orientation: 1,
    gps: { lat: [37, 46, 0], latRef: "N", lon: [122, 25, 0], lonRef: "W" },
    thumbnail: true,
  });
  const xmp = makeSegment(0xe1, asciiBytes("http://ns.adobe.com/xap/1.0/\0<x:xmpmeta/>"));
  const iptc = makeSegment(0xed, asciiBytes("Photoshop 3.0\x008BIM"));
  const com = makeSegment(0xfe, asciiBytes("Private note"));
  const iccPayload = new Uint8Array(40);
  iccPayload.set(asciiBytes("ICC_PROFILE\0"), 0);
  iccPayload[12] = 1;
  iccPayload[13] = 1;
  iccPayload.set(asciiBytes("RGB "), 14 + 16);
  const icc = makeSegment(0xe2, iccPayload);

  const jpeg = buildMinimalJpeg([exif, xmp, iptc, com, icc], 800, 600);
  const result = await buildCleanJpeg(jpeg);

  assert.equal(result.reencoded, false);
  assert.equal(result.iccPreserved, true);
  assert.deepEqual(
    result.removedCategories.sort(),
    ["EXIF", "EXIF Thumbnail", "GPS", "IPTC", "JPEG Comment", "XMP"].sort()
  );

  const reParsed = parseJpegMetadata(result.bytes);
  assert.equal(reParsed.hasAnyMetadata, false);
  assert.equal(reParsed.hasIccProfile, true);
  assert.equal(reParsed.visualWidth, 800);
  assert.equal(reParsed.visualHeight, 600);
});

test("orientation != 1 normalizes via re-encode callback and still preserves ICC with zero metadata", async () => {
  const exif = buildExifSegment({ make: "Sony", orientation: 6 });
  const iccPayload = new Uint8Array(40);
  iccPayload.set(asciiBytes("ICC_PROFILE\0"), 0);
  iccPayload[12] = 1;
  iccPayload[13] = 1;
  iccPayload.set(asciiBytes("RGB "), 14 + 16);
  const icc = makeSegment(0xe2, iccPayload);

  const jpeg = buildMinimalJpeg([exif, icc], 1000, 500);
  const result = await buildCleanJpeg(jpeg, async (orientation, sofW, sofH) => {
    assert.equal(orientation, 6);
    assert.equal(sofW, 1000);
    assert.equal(sofH, 500);
    // Simulate canvas re-encoding a normalized 500x1000 JPEG
    return buildMinimalJpeg([], 500, 1000);
  });

  assert.equal(result.reencoded, true);
  assert.equal(result.iccPreserved, true);
  assert.equal(result.verifiedReport.visualWidth, 500);
  assert.equal(result.verifiedReport.visualHeight, 1000);
  assert.equal(result.verifiedReport.hasAnyMetadata, false);
  assert.equal(result.verifiedReport.hasIccProfile, true);
});

test("handles no-metadata JPEG, corrupt EXIF, non-JPEG file, and clean filename", () => {
  const clean = buildMinimalJpeg([], 640, 480);
  const cleanReport = parseJpegMetadata(clean);
  assert.equal(cleanReport.hasAnyMetadata, false);
  assert.equal(cleanReport.metadataParseError, undefined);

  const badExif = makeSegment(0xe1, concat(asciiBytes("Exif\0\0"), new Uint8Array([1, 2, 3])));
  const badExifJpeg = buildMinimalJpeg([badExif], 640, 480);
  const badExifReport = parseJpegMetadata(badExifJpeg);
  assert.equal(badExifReport.hasExif, true);
  assert.ok(badExifReport.metadataParseError);
  assert.equal(badExifReport.visualWidth, 640);

  const fakePng = new Uint8Array([137, 80, 78, 71, 13, 10, 26, 10]);
  assert.throws(() => parseJpegMetadata(fakePng));

  assert.equal(cleanJpegFilename("vacation-photo.jpeg"), "vacation-photo-clean.jpg");
});
