import {
  parseJpegMetadata,
  scanJpegSegments,
  type JpegMetadataReport,
} from "./jpeg-metadata.ts";

export type CleanJpegResult = {
  bytes: Uint8Array;
  removedCategories: string[];
  iccPreserved: boolean;
  reencoded: boolean;
  verifiedReport: JpegMetadataReport;
};

export type ReencodeOrientationFn = (
  orientation: number,
  sofWidth: number,
  sofHeight: number
) => Promise<Uint8Array>;

function concatChunks(chunks: Uint8Array[]): Uint8Array {
  const total = chunks.reduce((sum, c) => sum + c.length, 0);
  const out = new Uint8Array(total);
  let pos = 0;
  for (const chunk of chunks) {
    out.set(chunk, pos);
    pos += chunk.length;
  }
  return out;
}

function shouldKeepSegmentLossless(
  bytes: Uint8Array,
  marker: number,
  payloadStart: number,
  payloadEnd: number
): boolean {
  // Keep JFIF (APP0), Adobe color transform (APP14), and core JPEG tables/frames.
  if (marker === 0xe0 || marker === 0xee) return true;
  if (marker >= 0xc0 && marker <= 0xcf) return true;
  if (marker === 0xdb || marker === 0xdd) return true;

  // Keep APP2 only if it is an ICC_PROFILE segment.
  if (marker === 0xe2) {
    const icc = "ICC_PROFILE\0";
    if (payloadStart + icc.length <= payloadEnd) {
      let match = true;
      for (let i = 0; i < icc.length; i++) {
        if (bytes[payloadStart + i] !== icc.charCodeAt(i)) {
          match = false;
          break;
        }
      }
      return match;
    }
    return false;
  }

  // Strip APP1 (Exif/XMP), APP13 (IPTC), COM (0xFE), and other metadata APP markers.
  return false;
}

function injectIccAndStripMetadata(
  reencodedBytes: Uint8Array,
  iccSegments: Uint8Array[]
): Uint8Array {
  const scanned = scanJpegSegments(reencodedBytes);
  const chunks: Uint8Array[] = [new Uint8Array([0xff, 0xd8])];

  let iccInserted = false;
  for (const seg of scanned.segments) {
    if (
      shouldKeepSegmentLossless(
        reencodedBytes,
        seg.marker,
        seg.payloadStart,
        seg.payloadEnd
      )
    ) {
      chunks.push(reencodedBytes.subarray(seg.start, seg.end));
      if (seg.marker === 0xe0 && !iccInserted && iccSegments.length) {
        chunks.push(...iccSegments);
        iccInserted = true;
      }
    }
  }

  if (!iccInserted && iccSegments.length) {
    chunks.splice(1, 0, ...iccSegments);
  }

  chunks.push(reencodedBytes.subarray(scanned.scanStart, scanned.eoiOffset));
  chunks.push(new Uint8Array([0xff, 0xd9]));
  return concatChunks(chunks);
}

export async function buildCleanJpeg(
  originalBytes: Uint8Array,
  reencodeOrientation?: ReencodeOrientationFn
): Promise<CleanJpegResult> {
  const original = parseJpegMetadata(originalBytes);
  const needsOrientationNormalization =
    original.orientation !== undefined &&
    original.orientation >= 2 &&
    original.orientation <= 8;

  let cleanBytes: Uint8Array;
  let reencoded = false;

  if (needsOrientationNormalization) {
    if (!reencodeOrientation) {
      throw new Error(
        "This photo requires orientation normalization before stripping EXIF."
      );
    }
    const reencodedRaw = await reencodeOrientation(
      original.orientation!,
      original.sofWidth,
      original.sofHeight
    );
    cleanBytes = injectIccAndStripMetadata(reencodedRaw, original.iccSegments);
    reencoded = true;
  } else {
    const chunks: Uint8Array[] = [new Uint8Array([0xff, 0xd8])];
    for (const seg of original.segments) {
      if (
        shouldKeepSegmentLossless(
          originalBytes,
          seg.marker,
          seg.payloadStart,
          seg.payloadEnd
        )
      ) {
        chunks.push(originalBytes.subarray(seg.start, seg.end));
      }
    }
    chunks.push(originalBytes.subarray(original.scanStart, original.eoiOffset));
    chunks.push(new Uint8Array([0xff, 0xd9]));
    cleanBytes = concatChunks(chunks);
  }

  // Independent post-export verification before returning success.
  const verified = parseJpegMetadata(cleanBytes);
  if (
    verified.hasExif ||
    verified.hasXmp ||
    verified.hasIptc ||
    verified.hasComment ||
    verified.hasThumbnail ||
    verified.hasGps
  ) {
    throw new Error("Verification failed: residual metadata detected in clean copy.");
  }
  if (original.hasIccProfile && !verified.hasIccProfile) {
    throw new Error("Verification failed: ICC color profile was not preserved.");
  }

  const removedCategories: string[] = [];
  if (original.hasExif) removedCategories.push("EXIF");
  if (original.hasGps) removedCategories.push("GPS");
  if (original.hasThumbnail) removedCategories.push("EXIF Thumbnail");
  if (original.hasXmp) removedCategories.push("XMP");
  if (original.hasIptc) removedCategories.push("IPTC");
  if (original.hasComment) removedCategories.push("JPEG Comment");

  return {
    bytes: cleanBytes,
    removedCategories,
    iccPreserved: verified.hasIccProfile,
    reencoded,
    verifiedReport: verified,
  };
}

export function cleanJpegFilename(originalName: string): string {
  const base =
    originalName
      .replace(/\.[^.]+$/, "")
      .replace(/[\\/\x00-\x1f]/g, "_")
      .slice(0, 150) || "photo";
  return `${base}-clean.jpg`;
}

export function applyOrientationTransform(
  ctx: CanvasRenderingContext2D,
  orientation: number,
  rawWidth: number,
  rawHeight: number
): void {
  switch (orientation) {
    case 2:
      ctx.transform(-1, 0, 0, 1, rawWidth, 0);
      break;
    case 3:
      ctx.transform(-1, 0, 0, -1, rawWidth, rawHeight);
      break;
    case 4:
      ctx.transform(1, 0, 0, -1, 0, rawHeight);
      break;
    case 5:
      ctx.transform(0, 1, 1, 0, 0, 0);
      break;
    case 6:
      ctx.transform(0, 1, -1, 0, rawHeight, 0);
      break;
    case 7:
      ctx.transform(0, -1, -1, 0, rawHeight, rawWidth);
      break;
    case 8:
      ctx.transform(0, -1, 1, 0, 0, rawWidth);
      break;
    default:
      break;
  }
}
