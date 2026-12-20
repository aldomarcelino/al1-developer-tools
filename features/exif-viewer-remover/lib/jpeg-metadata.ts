export type JpegSegment = {
  marker: number;
  start: number;
  end: number;
  payloadStart: number;
  payloadEnd: number;
};

export type GpsCoordinates = {
  latitude: number;
  longitude: number;
  latitudeRef: string;
  longitudeRef: string;
  altitude?: number;
};

export type JpegMetadataReport = {
  sofWidth: number;
  sofHeight: number;
  visualWidth: number;
  visualHeight: number;
  hasExif: boolean;
  hasXmp: boolean;
  hasIptc: boolean;
  hasComment: boolean;
  hasThumbnail: boolean;
  hasGps: boolean;
  hasIccProfile: boolean;
  hasAnyMetadata: boolean;
  metadataParseError?: string;
  make?: string;
  model?: string;
  software?: string;
  dateTime?: string;
  orientation?: number;
  orientationLabel?: string;
  gps?: GpsCoordinates;
  commentPreview?: string;
  iccDescription?: string;
  iccSegments: Uint8Array[];
  segments: JpegSegment[];
  scanStart: number;
  eoiOffset: number;
};

const ORIENTATION_LABELS: Record<number, string> = {
  1: "Normal (1)",
  2: "Mirrored horizontal (2)",
  3: "Rotated 180° (3)",
  4: "Mirrored vertical (4)",
  5: "Mirrored & rotated 90° CCW (5)",
  6: "Rotated 90° CW (6)",
  7: "Mirrored & rotated 90° CW (7)",
  8: "Rotated 90° CCW (8)",
};

const EXIF_HEADER = [0x45, 0x78, 0x69, 0x66, 0x00, 0x00]; // "Exif\0\0"
const XMP_HEADER = "http://ns.adobe.com/xap/1.0/\0";
const XMP_EXT_HEADER = "http://ns.adobe.com/xmp/extension/\0";
const ICC_HEADER = "ICC_PROFILE\0";
const PHOTOSHOP_HEADER = "Photoshop 3.0\0";

function startsWithAscii(
  bytes: Uint8Array,
  offset: number,
  end: number,
  text: string
): boolean {
  if (offset + text.length > end) return false;
  for (let i = 0; i < text.length; i++) {
    if (bytes[offset + i] !== text.charCodeAt(i)) return false;
  }
  return true;
}

function startsWithBytes(
  bytes: Uint8Array,
  offset: number,
  end: number,
  prefix: number[]
): boolean {
  if (offset + prefix.length > end) return false;
  for (let i = 0; i < prefix.length; i++) {
    if (bytes[offset + i] !== prefix[i]) return false;
  }
  return true;
}

export function validateJpegMagic(bytes: Uint8Array): void {
  if (bytes.length < 4) {
    throw new Error("This file is too small to be a valid JPEG image.");
  }
  if (bytes[0] !== 0xff || bytes[1] !== 0xd8 || bytes[2] !== 0xff) {
    throw new Error("This file is not a valid JPEG (.jpg / .jpeg) image.");
  }
}

export function scanJpegSegments(bytes: Uint8Array): {
  segments: JpegSegment[];
  scanStart: number;
  eoiOffset: number;
  sofWidth: number;
  sofHeight: number;
} {
  validateJpegMagic(bytes);
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  const segments: JpegSegment[] = [];

  let pos = 2;
  let sofWidth = 0;
  let sofHeight = 0;
  let scanStart = -1;
  let eoiOffset = -1;

  while (pos < bytes.length) {
    // Skip any 0xFF fill bytes
    while (pos < bytes.length && bytes[pos] !== 0xff) {
      pos++;
    }
    if (pos >= bytes.length) break;
    while (pos < bytes.length && bytes[pos] === 0xff) {
      pos++;
    }
    if (pos >= bytes.length) break;

    const marker = bytes[pos];
    const markerStart = pos - 1;
    pos++;

    if (marker === 0x00 || marker === 0x01 || (marker >= 0xd0 && marker <= 0xd7)) {
      continue;
    }
    if (marker === 0xd9) {
      eoiOffset = markerStart;
      break;
    }
    if (pos + 2 > bytes.length) {
      throw new Error("Corrupt JPEG structure: truncated segment header.");
    }

    const segLen = view.getUint16(pos, false);
    if (segLen < 2 || pos + segLen > bytes.length) {
      throw new Error("Corrupt JPEG structure: invalid segment length.");
    }

    const payloadStart = pos + 2;
    const payloadEnd = pos + segLen;

    // SOF0..SOF15 except DHT(0xC4), JPG(0xC8), DAC(0xCC)
    if (
      marker >= 0xc0 &&
      marker <= 0xcf &&
      marker !== 0xc4 &&
      marker !== 0xc8 &&
      marker !== 0xcc
    ) {
      if (payloadStart + 5 <= payloadEnd) {
        sofHeight = view.getUint16(payloadStart + 1, false);
        sofWidth = view.getUint16(payloadStart + 3, false);
      }
    }

    if (marker === 0xda) {
      scanStart = markerStart;
      // Find EOI at the end of scan data
      let scanPos = payloadEnd;
      while (scanPos < bytes.length - 1) {
        if (bytes[scanPos] === 0xff && bytes[scanPos + 1] === 0xd9) {
          eoiOffset = scanPos;
          break;
        }
        scanPos++;
      }
      if (eoiOffset === -1) {
        eoiOffset = bytes.length;
      }
      break;
    }

    segments.push({
      marker,
      start: markerStart,
      end: payloadEnd,
      payloadStart,
      payloadEnd,
    });

    pos = payloadEnd;
  }

  if (scanStart === -1 || !sofWidth || !sofHeight) {
    throw new Error("Corrupt or incomplete JPEG: missing image frame or scan data.");
  }

  return { segments, scanStart, eoiOffset, sofWidth, sofHeight };
}

function readAscii(bytes: Uint8Array, start: number, count: number): string {
  const end = Math.min(bytes.length, start + count);
  let out = "";
  for (let i = start; i < end; i++) {
    if (bytes[i] === 0) break;
    out += String.fromCharCode(bytes[i]);
  }
  return out.trim();
}

function parseTiffExif(tiff: Uint8Array): {
  make?: string;
  model?: string;
  software?: string;
  dateTime?: string;
  orientation?: number;
  gps?: GpsCoordinates;
  hasThumbnail: boolean;
} {
  if (tiff.length < 8) {
    throw new Error("EXIF TIFF header is truncated.");
  }

  const byteOrder = String.fromCharCode(tiff[0], tiff[1]);
  if (byteOrder !== "II" && byteOrder !== "MM") {
    throw new Error("Invalid EXIF TIFF byte order.");
  }
  const littleEndian = byteOrder === "II";
  const view = new DataView(tiff.buffer, tiff.byteOffset, tiff.byteLength);

  if (view.getUint16(2, littleEndian) !== 0x002a) {
    throw new Error("Invalid EXIF TIFF magic number.");
  }

  const ifd0Offset = view.getUint32(4, littleEndian);
  if (ifd0Offset < 8 || ifd0Offset + 2 > tiff.length) {
    throw new Error("Invalid EXIF IFD0 offset.");
  }

  const TYPE_SIZES: Record<number, number> = {
    1: 1, // BYTE
    2: 1, // ASCII
    3: 2, // SHORT
    4: 4, // LONG
    5: 8, // RATIONAL
    7: 1, // UNDEFINED
    9: 4, // SLONG
    10: 8, // SRATIONAL
  };

  function readIfdEntries(ifdOffset: number) {
    if (ifdOffset <= 0 || ifdOffset + 2 > tiff.length) {
      throw new Error("Invalid EXIF IFD offset.");
    }
    const count = view.getUint16(ifdOffset, littleEndian);
    const entriesEnd = ifdOffset + 2 + count * 12;
    if (entriesEnd > tiff.length) {
      throw new Error("Truncated EXIF IFD entries.");
    }
    const entries: Array<{
      tag: number;
      type: number;
      count: number;
      valueOffset: number;
      inlineOffset: number;
    }> = [];
    for (let i = 0; i < count; i++) {
      const entryOff = ifdOffset + 2 + i * 12;
      entries.push({
        tag: view.getUint16(entryOff, littleEndian),
        type: view.getUint16(entryOff + 2, littleEndian),
        count: view.getUint32(entryOff + 4, littleEndian),
        valueOffset: view.getUint32(entryOff + 8, littleEndian),
        inlineOffset: entryOff + 8,
      });
    }
    const nextIfdOffset =
      entriesEnd + 4 <= tiff.length ? view.getUint32(entriesEnd, littleEndian) : 0;
    return { entries, nextIfdOffset };
  }

  function getValueOffset(entry: {
    type: number;
    count: number;
    valueOffset: number;
    inlineOffset: number;
  }): number {
    const unit = TYPE_SIZES[entry.type] ?? 1;
    const total = unit * entry.count;
    return total <= 4 ? entry.inlineOffset : entry.valueOffset;
  }

  function readStringTag(entry: {
    type: number;
    count: number;
    valueOffset: number;
    inlineOffset: number;
  }): string | undefined {
    const off = getValueOffset(entry);
    if (off < 0 || off >= tiff.length) return undefined;
    return readAscii(tiff, off, entry.count) || undefined;
  }

  function readShortTag(entry: {
    type: number;
    count: number;
    valueOffset: number;
    inlineOffset: number;
  }): number | undefined {
    const off = getValueOffset(entry);
    if (off < 0 || off + 2 > tiff.length) return undefined;
    return view.getUint16(off, littleEndian);
  }

  function readRationals(entry: {
    type: number;
    count: number;
    valueOffset: number;
    inlineOffset: number;
  }): number[] {
    const off = getValueOffset(entry);
    const vals: number[] = [];
    for (let i = 0; i < entry.count; i++) {
      const p = off + i * 8;
      if (p + 8 > tiff.length) break;
      const num = view.getUint32(p, littleEndian);
      const den = view.getUint32(p + 4, littleEndian);
      vals.push(den === 0 ? 0 : num / den);
    }
    return vals;
  }

  const ifd0 = readIfdEntries(ifd0Offset);
  let make: string | undefined;
  let model: string | undefined;
  let software: string | undefined;
  let dateTime: string | undefined;
  let orientation: number | undefined;
  let exifIfdOffset = 0;
  let gpsIfdOffset = 0;

  for (const entry of ifd0.entries) {
    if (entry.tag === 0x010f) make = readStringTag(entry);
    else if (entry.tag === 0x0110) model = readStringTag(entry);
    else if (entry.tag === 0x0112) orientation = readShortTag(entry);
    else if (entry.tag === 0x0131) software = readStringTag(entry);
    else if (entry.tag === 0x0132) dateTime = readStringTag(entry);
    else if (entry.tag === 0x8769) exifIfdOffset = entry.valueOffset;
    else if (entry.tag === 0x8825) gpsIfdOffset = entry.valueOffset;
  }

  if (exifIfdOffset > 0 && exifIfdOffset < tiff.length) {
    const exifIfd = readIfdEntries(exifIfdOffset);
    for (const entry of exifIfd.entries) {
      if (entry.tag === 0x9003) {
        dateTime = readStringTag(entry) ?? dateTime;
      } else if (entry.tag === 0x9004 && !dateTime) {
        dateTime = readStringTag(entry);
      }
    }
  }

  let gps: GpsCoordinates | undefined;
  if (gpsIfdOffset > 0 && gpsIfdOffset < tiff.length) {
    const gpsIfd = readIfdEntries(gpsIfdOffset);
    let latRef = "N";
    let lonRef = "E";
    let latDms: number[] | undefined;
    let lonDms: number[] | undefined;
    let altitude: number | undefined;
    let altRef = 0;

    for (const entry of gpsIfd.entries) {
      if (entry.tag === 0x0001) latRef = readStringTag(entry) ?? "N";
      else if (entry.tag === 0x0002) latDms = readRationals(entry);
      else if (entry.tag === 0x0003) lonRef = readStringTag(entry) ?? "E";
      else if (entry.tag === 0x0004) lonDms = readRationals(entry);
      else if (entry.tag === 0x0005 && entry.count >= 1) {
        altRef = tiff[getValueOffset(entry)] ?? 0;
      } else if (entry.tag === 0x0006) {
        const vals = readRationals(entry);
        if (vals.length) altitude = vals[0];
      }
    }

    if (latDms && latDms.length >= 3 && lonDms && lonDms.length >= 3) {
      const latSign = latRef.toUpperCase() === "S" ? -1 : 1;
      const lonSign = lonRef.toUpperCase() === "W" ? -1 : 1;
      const latitude = latSign * (latDms[0] + latDms[1] / 60 + latDms[2] / 3600);
      const longitude = lonSign * (lonDms[0] + lonDms[1] / 60 + lonDms[2] / 3600);
      if (Number.isFinite(latitude) && Number.isFinite(longitude)) {
        gps = {
          latitude,
          longitude,
          latitudeRef: latRef.toUpperCase(),
          longitudeRef: lonRef.toUpperCase(),
          altitude:
            altitude !== undefined ? (altRef === 1 ? -altitude : altitude) : undefined,
        };
      }
    }
  }

  let hasThumbnail = false;
  if (ifd0.nextIfdOffset > 0 && ifd0.nextIfdOffset < tiff.length) {
    try {
      const ifd1 = readIfdEntries(ifd0.nextIfdOffset);
      hasThumbnail = ifd1.entries.some(
        (e) => e.tag === 0x0201 || e.tag === 0x0202 || e.tag === 0x0103
      );
    } catch {
      hasThumbnail = false;
    }
  }

  return {
    make,
    model,
    software,
    dateTime,
    orientation,
    gps,
    hasThumbnail,
  };
}

function parseIccDescription(iccChunks: Uint8Array[]): string | undefined {
  if (!iccChunks.length) return undefined;
  const totalLen = iccChunks.reduce((sum, c) => sum + c.length, 0);
  const full = new Uint8Array(totalLen);
  let offset = 0;
  for (const chunk of iccChunks) {
    full.set(chunk, offset);
    offset += chunk.length;
  }
  if (full.length < 24) return undefined;
  const colorSpace = String.fromCharCode(full[16], full[17], full[18], full[19]).trim();
  return colorSpace || "ICC Profile";
}

export function parseJpegMetadata(bytes: Uint8Array): JpegMetadataReport {
  const { segments, scanStart, eoiOffset, sofWidth, sofHeight } = scanJpegSegments(bytes);

  let hasExif = false;
  let hasXmp = false;
  let hasIptc = false;
  let hasComment = false;
  let hasThumbnail = false;
  let make: string | undefined;
  let model: string | undefined;
  let software: string | undefined;
  let dateTime: string | undefined;
  let orientation: number | undefined;
  let gps: GpsCoordinates | undefined;
  let commentPreview: string | undefined;
  let metadataParseError: string | undefined;

  const iccSegments: Uint8Array[] = [];
  const iccPayloads: Array<{ seq: number; data: Uint8Array }> = [];

  for (const seg of segments) {
    const { marker, payloadStart, payloadEnd, start, end } = seg;

    if (marker === 0xfe) {
      hasComment = true;
      if (!commentPreview) {
        const raw = bytes.subarray(
          payloadStart,
          Math.min(payloadEnd, payloadStart + 200)
        );
        commentPreview = new TextDecoder("utf-8", { fatal: false }).decode(raw).trim();
      }
      continue;
    }

    if (marker === 0xe1) {
      if (startsWithBytes(bytes, payloadStart, payloadEnd, EXIF_HEADER)) {
        hasExif = true;
        try {
          const tiff = bytes.subarray(payloadStart + EXIF_HEADER.length, payloadEnd);
          const parsed = parseTiffExif(tiff);
          make = parsed.make ?? make;
          model = parsed.model ?? model;
          software = parsed.software ?? software;
          dateTime = parsed.dateTime ?? dateTime;
          orientation = parsed.orientation ?? orientation;
          gps = parsed.gps ?? gps;
          hasThumbnail = hasThumbnail || parsed.hasThumbnail;
        } catch (err) {
          metadataParseError =
            err instanceof Error ? err.message : "Failed to parse EXIF segment.";
        }
      } else if (
        startsWithAscii(bytes, payloadStart, payloadEnd, XMP_HEADER) ||
        startsWithAscii(bytes, payloadStart, payloadEnd, XMP_EXT_HEADER)
      ) {
        hasXmp = true;
      }
      continue;
    }

    if (marker === 0xed) {
      if (
        startsWithAscii(bytes, payloadStart, payloadEnd, PHOTOSHOP_HEADER) ||
        payloadEnd > payloadStart
      ) {
        hasIptc = true;
      }
      continue;
    }

    if (marker === 0xe2 && startsWithAscii(bytes, payloadStart, payloadEnd, ICC_HEADER)) {
      iccSegments.push(bytes.slice(start, end));
      const seq =
        payloadStart + ICC_HEADER.length < payloadEnd
          ? bytes[payloadStart + ICC_HEADER.length]
          : 1;
      const chunkStart = Math.min(payloadEnd, payloadStart + ICC_HEADER.length + 2);
      iccPayloads.push({ seq, data: bytes.subarray(chunkStart, payloadEnd) });
    }
  }

  iccPayloads.sort((a, b) => a.seq - b.seq);
  const hasIccProfile = iccSegments.length > 0;
  const iccDescription = hasIccProfile
    ? parseIccDescription(iccPayloads.map((p) => p.data))
    : undefined;

  const swapsDimensions =
    orientation === 5 || orientation === 6 || orientation === 7 || orientation === 8;
  const visualWidth = swapsDimensions ? sofHeight : sofWidth;
  const visualHeight = swapsDimensions ? sofWidth : sofHeight;

  const hasGps = Boolean(gps);
  const hasAnyMetadata = hasExif || hasXmp || hasIptc || hasComment || hasThumbnail;

  return {
    sofWidth,
    sofHeight,
    visualWidth,
    visualHeight,
    hasExif,
    hasXmp,
    hasIptc,
    hasComment,
    hasThumbnail,
    hasGps,
    hasIccProfile,
    hasAnyMetadata,
    metadataParseError,
    make,
    model,
    software,
    dateTime,
    orientation,
    orientationLabel:
      orientation !== undefined
        ? (ORIENTATION_LABELS[orientation] ?? `Orientation ${orientation}`)
        : undefined,
    gps,
    commentPreview,
    iccDescription,
    iccSegments,
    segments,
    scanStart,
    eoiOffset,
  };
}
