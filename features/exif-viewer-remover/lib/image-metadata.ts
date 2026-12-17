import { parseJpegMetadata } from "./jpeg-metadata.ts";

export type Family =
  "exif" | "xmp" | "iptc" | "icc" | "comments" | "text" | "credentials";
export type Format = "jpeg" | "png" | "webp";
export const capabilities = {
  jpeg: {
    mime: "image/jpeg",
    extension: "jpg",
    families: ["exif", "xmp", "iptc", "icc", "comments", "credentials"],
  },
  png: {
    mime: "image/png",
    extension: "png",
    families: ["exif", "xmp", "icc", "text", "credentials"],
  },
  webp: {
    mime: "image/webp",
    extension: "webp",
    families: ["exif", "xmp", "icc", "credentials"],
  },
} as const satisfies Record<
  Format,
  { mime: string; extension: string; families: readonly Family[] }
>;

type Block = {
  start: number;
  end: number;
  family: Family;
  key: string;
  data: Uint8Array;
};
export type MetadataRow = { family: Family; key: string; value: string };
export type ImageReport = ReturnType<typeof inspectContainer> & {
  rows: MetadataRow[];
  unreadable: Family[];
  orientation?: number;
  thumbnail: boolean;
};

const utf8 = new TextDecoder();
const latin = new TextDecoder("latin1");
const bad = () => {
  throw new Error("invalid");
};
const ascii = (bytes: Uint8Array, start: number, count: number) =>
  String.fromCharCode(...bytes.subarray(start, start + count));

const crcTable = Uint32Array.from({ length: 256 }, (_, index) => {
  for (let bit = 0; bit < 8; bit++) index = (index >>> 1) ^ (index & 1 ? 0xedb88320 : 0);
  return index;
});
function crc(bytes: Uint8Array) {
  let value = 0xffffffff;
  for (const byte of bytes) value = (value >>> 8) ^ crcTable[(value ^ byte) & 255];
  return (value ^ 0xffffffff) >>> 0;
}

export function inspectContainer(bytes: Uint8Array) {
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  const blocks: Block[] = [];
  const add = (
    start: number,
    end: number,
    a: number,
    b: number,
    family: Family,
    key: string
  ) => blocks.push({ start, end, family, key, data: bytes.subarray(a, b) });
  let width = 0,
    height = 0,
    bitDepth: number | undefined,
    alpha: boolean | undefined,
    animation = false;
  let format: Format;
  let trailing = false;
  if (bytes[0] === 255 && bytes[1] === 216) {
    format = "jpeg";
    const jpeg = parseJpegMetadata(bytes);
    width = jpeg.sofWidth;
    height = jpeg.sofHeight;
    alpha = false;
    let pos = 2,
      inScan = false,
      endFound = false;
    while (pos < bytes.length) {
      if (inScan && bytes[pos] !== 255) {
        pos++;
        continue;
      }
      if (bytes[pos++] !== 255) bad();
      while (bytes[pos] === 255) pos++;
      const start = pos - 1;
      const marker = bytes[pos++];
      if (inScan && (marker === 0 || (marker >= 0xd0 && marker <= 0xd7))) continue;
      inScan = false;
      if (marker === 217) {
        endFound = true;
        trailing = pos !== bytes.length;
        break;
      }
      if (marker === 1) continue;
      if (pos + 2 > bytes.length) bad();
      const length = view.getUint16(pos),
        a = pos + 2,
        end = pos + length;
      if (length < 2 || end > bytes.length) bad();
      const prefix = ascii(bytes, a, Math.min(55, end - a));
      if (marker === 225 && prefix.startsWith("Exif\0\0"))
        add(start, end, a + 6, end, "exif", "APP1");
      else if (marker === 225 && prefix.startsWith("http://ns.adobe.com/xap/1.0/\0"))
        add(start, end, a + 29, end, "xmp", "APP1");
      else if (
        marker === 225 &&
        prefix.startsWith("http://ns.adobe.com/xmp/extension/\0")
      )
        add(start, end, a, end, "xmp", "Extended XMP");
      else if (marker === 237 && prefix.startsWith("Photoshop 3.0\0"))
        add(start, end, a, end, "iptc", "APP13");
      else if (marker === 226 && prefix.startsWith("ICC_PROFILE\0"))
        add(start, end, a, end, "icc", "APP2");
      else if (marker === 235 && prefix.startsWith("JP"))
        add(start, end, a, end, "credentials", "APP11 JUMBF");
      else if (marker === 254) add(start, end, a, end, "comments", "COM");
      if (marker >= 192 && marker <= 207 && ![196, 200, 204].includes(marker))
        bitDepth = bytes[a];
      inScan = marker === 218;
      pos = end;
    }
    if (!endFound) bad();
  } else if (bytes.length >= 33 && ascii(bytes, 0, 8) === "\x89PNG\r\n\x1a\n") {
    format = "png";
    if (ascii(bytes, 12, 4) !== "IHDR" || view.getUint32(8) !== 13) bad();
    width = view.getUint32(16);
    height = view.getUint32(20);
    bitDepth = bytes[24];
    alpha = [4, 6].includes(bytes[25]);
    let endFound = false,
      imageFound = false;
    for (let pos = 8; pos + 12 <= bytes.length;) {
      const length = view.getUint32(pos),
        key = ascii(bytes, pos + 4, 4);
      const a = pos + 8,
        b = a + length,
        end = b + 4;
      if (end > bytes.length || crc(bytes.subarray(pos + 4, b)) !== view.getUint32(b))
        bad();
      if (key === "IDAT") imageFound = true;
      if (key === "IEND") {
        if (length !== 0) bad();
        endFound = true;
        trailing = end !== bytes.length;
        break;
      }
      if (key === "tRNS") alpha = true;
      if (key === "acTL") animation = true;
      if (key === "eXIf") add(pos, end, a, b, "exif", key);
      if (key === "iCCP") add(pos, end, a, b, "icc", key);
      if (key === "caBX") add(pos, end, a, b, "credentials", key);
      if (["tEXt", "iTXt", "zTXt"].includes(key)) {
        const xmp = ascii(bytes, a, Math.min(18, length)).startsWith(
          "XML:com.adobe.xmp\0"
        );
        add(pos, end, a, b, xmp ? "xmp" : "text", key);
      }
      pos = end;
    }
    if (!endFound || !imageFound) bad();
  } else if (
    bytes.length >= 12 &&
    ascii(bytes, 0, 4) === "RIFF" &&
    ascii(bytes, 8, 4) === "WEBP"
  ) {
    format = "webp";
    bitDepth = 8;
    const limit = view.getUint32(4, true) + 8;
    if (limit > bytes.length || limit < 12) bad();
    trailing = limit !== bytes.length;
    let pos = 12,
      imageFound = false;
    while (pos + 8 <= limit) {
      const key = ascii(bytes, pos, 4),
        length = view.getUint32(pos + 4, true);
      const a = pos + 8,
        b = a + length,
        end = b + (length % 2);
      if (end > limit) bad();
      if (key === "VP8X") {
        if (length !== 10 || pos !== 12) bad();
        width = 1 + bytes[a + 4] + (bytes[a + 5] << 8) + (bytes[a + 6] << 16);
        height = 1 + bytes[a + 7] + (bytes[a + 8] << 8) + (bytes[a + 9] << 16);
        alpha = Boolean(bytes[a] & 16);
        animation = Boolean(bytes[a] & 2);
      }
      if (key === "VP8 " || key === "VP8L" || key === "ANMF") imageFound = true;
      if (
        !width &&
        key === "VP8 " &&
        length >= 10 &&
        ascii(bytes, a + 3, 3) === "\x9d\x01\x2a"
      ) {
        width = view.getUint16(a + 6, true) & 0x3fff;
        height = view.getUint16(a + 8, true) & 0x3fff;
        alpha = false;
      }
      if (!width && key === "VP8L" && length >= 5 && bytes[a] === 47) {
        const packed = view.getUint32(a + 1, true);
        width = (packed & 0x3fff) + 1;
        height = ((packed >>> 14) & 0x3fff) + 1;
        alpha = Boolean(packed & (1 << 28));
      }
      const family = (
        { EXIF: "exif", "XMP ": "xmp", ICCP: "icc", C2PA: "credentials" } as const
      )[key as "EXIF"];
      if (family) add(pos, end, a, b, family, key);
      pos = end;
    }
    if (pos !== limit || !imageFound) bad();
  } else throw new Error("unsupported");
  if (!width || !height) bad();
  if (width * height > 40_000_000) throw new Error("resolution");
  return { format, width, height, bitDepth, alpha, animation, blocks, trailing };
}

function printable(value: unknown): string {
  if (value instanceof Date)
    return Number.isNaN(value.valueOf()) ? "" : value.toISOString();
  if (ArrayBuffer.isView(value)) return `[${value.byteLength} bytes]`;
  try {
    return (typeof value === "string" ? value : (JSON.stringify(value) ?? "")).slice(
      0,
      8000
    );
  } catch {
    return "";
  }
}

async function inflateText(bytes: Uint8Array) {
  const input = new Blob([new Uint8Array(bytes)])
    .stream()
    .pipeThrough(new DecompressionStream("deflate"))
    .getReader();
  const decoder = new TextDecoder();
  let result = "";
  try {
    while (result.length < 65_536) {
      const next = await input.read();
      if (next.done) break;
      result += decoder.decode(next.value, { stream: true });
    }
    return (result + decoder.decode()).slice(0, 65_536);
  } finally {
    await input.cancel().catch(() => {});
  }
}

async function pngText(block: Block) {
  const data = block.data;
  const zero = data.indexOf(0);
  if (zero < 1 || zero > 79) return bad();
  const key = latin.decode(data.subarray(0, zero));
  if (block.key === "tEXt")
    return { key, value: latin.decode(data.subarray(zero + 1, zero + 8001)) };
  if (block.key === "zTXt") {
    if (data[zero + 1] !== 0) return bad();
    return { key, value: await inflateText(data.subarray(zero + 2)) };
  }
  const languageEnd = data.indexOf(0, zero + 3);
  const translatedEnd = languageEnd < 0 ? -1 : data.indexOf(0, languageEnd + 1);
  if (translatedEnd < 0 || data[zero + 1] > 1 || data[zero + 2] !== 0) return bad();
  return {
    key,
    value:
      data[zero + 1] === 1
        ? await inflateText(data.subarray(translatedEnd + 1))
        : utf8.decode(data.subarray(translatedEnd + 1, translatedEnd + 8001)),
  };
}

export async function inspectImageMetadata(bytes: Uint8Array): Promise<ImageReport> {
  const report = inspectContainer(bytes);
  const rows: MetadataRow[] = [];
  const unreadable = new Set<Family>();
  let orientation: number | undefined;
  let thumbnail = false;
  const add = (family: Family, key: string, value: unknown) => {
    const text = printable(value);
    if (text && rows.length < 800) rows.push({ family, key, value: text });
  };
  const addXmp = (key: string, value: string) => {
    add("xmp", key, value);
    if (typeof DOMParser === "undefined" || /<!DOCTYPE/i.test(value)) return;
    const xml = new DOMParser().parseFromString(value, "application/xml");
    if (xml.querySelector("parsererror")) {
      unreadable.add("xmp");
      return;
    }
    for (const element of xml.getElementsByTagName("*")) {
      if (rows.length >= 800) break;
      if (element.localName === "Description") {
        for (const attribute of element.attributes) {
          if (
            attribute.prefix &&
            attribute.prefix !== "xmlns" &&
            attribute.prefix !== "rdf"
          )
            add("xmp", attribute.name, attribute.value);
        }
      } else if (
        element.prefix &&
        element.prefix !== "rdf" &&
        !element.childElementCount
      ) {
        add("xmp", element.tagName, element.textContent?.trim());
      }
    }
  };
  const exifBlocks = report.blocks.filter((block) => block.family === "exif");
  if (exifBlocks.length > 1) unreadable.add("exif");
  for (const block of exifBlocks) {
    try {
      const { default: sdk } = await import("exifr");
      const tiff =
        ascii(block.data, 0, 6) === "Exif\0\0" ? block.data.subarray(6) : block.data;
      const tags = await sdk.parse(tiff, {
        tiff: true,
        ifd0: {},
        exif: true,
        gps: true,
        interop: true,
        ifd1: true,
        translateValues: false,
        mergeOutput: false,
        reviveValues: false,
      });
      if (!tags?.ifd0) throw new Error("invalid");
      const tag = tags.ifd0.Orientation;
      if (tag !== undefined && (!Number.isInteger(tag) || tag < 1 || tag > 8))
        throw new Error("invalid");
      orientation = tag ?? orientation;
      thumbnail ||= Boolean(
        tags.ifd1?.ThumbnailOffset || tags.ifd1?.JPEGInterchangeFormat
      );
      for (const [group, values] of Object.entries(tags)) {
        if (values && typeof values === "object")
          for (const [key, value] of Object.entries(values))
            add("exif", `${group}.${key}`, value);
      }
    } catch {
      unreadable.add("exif");
    }
  }
  if (report.format === "jpeg") {
    const jpeg = parseJpegMetadata(bytes);
    thumbnail ||= jpeg.hasThumbnail;
    orientation ??= jpeg.orientation;
    if (jpeg.gps)
      for (const [key, value] of Object.entries(jpeg.gps))
        add("exif", `gps.${key}`, value);
    if (jpeg.iccDescription) add("icc", "Color space", jpeg.iccDescription);
    if (report.blocks.some((block) => block.family === "iptc")) {
      try {
        const { default: sdk } = await import("exifr");
        const tags = await sdk.parse(bytes, {
          tiff: false,
          iptc: true,
          mergeOutput: false,
        });
        if (!tags?.iptc || !Object.keys(tags.iptc).length) unreadable.add("iptc");
        else
          for (const [key, value] of Object.entries(tags.iptc)) add("iptc", key, value);
      } catch {
        unreadable.add("iptc");
      }
    }
  }
  for (const block of report.blocks) {
    try {
      if (block.family === "comments")
        add("comments", block.key, utf8.decode(block.data.subarray(0, 8000)));
      if (
        report.format === "png" &&
        (block.family === "text" || block.family === "xmp")
      ) {
        const { key, value } = await pngText(block);
        if (block.family === "xmp") addXmp(key, value);
        else add(block.family, key, value);
      } else if (block.family === "xmp" && block.key !== "Extended XMP") {
        addXmp("XML", utf8.decode(block.data.subarray(0, 65_536)));
      } else if (block.family === "xmp") unreadable.add("xmp");
      if (block.family === "icc") add("icc", block.key, block.data);
    } catch {
      unreadable.add(block.family);
    }
  }
  return { ...report, rows, unreadable: [...unreadable], orientation, thumbnail };
}

export const cleanupFamilies = [
  "exif",
  "xmp",
  "iptc",
  "comments",
  "text",
  "icc",
] as const;
export type CleanupFamily = (typeof cleanupFamilies)[number];

function orientationBlock(format: Format, orientation: number) {
  const tiff = Uint8Array.of(
    73,
    73,
    42,
    0,
    8,
    0,
    0,
    0,
    1,
    0,
    18,
    1,
    3,
    0,
    1,
    0,
    0,
    0,
    orientation,
    0,
    0,
    0,
    0,
    0,
    0,
    0
  );
  if (format === "jpeg")
    return Uint8Array.of(255, 225, 0, tiff.length + 8, 69, 120, 105, 102, 0, 0, ...tiff);
  const out = new Uint8Array((format === "png" ? 12 : 8) + tiff.length);
  const view = new DataView(out.buffer);
  const key = new TextEncoder().encode(format === "png" ? "eXIf" : "EXIF");
  if (format === "png") {
    view.setUint32(0, tiff.length);
    out.set(key, 4);
    out.set(tiff, 8);
    view.setUint32(out.length - 4, crc(out.subarray(4, -4)));
  } else {
    out.set(key);
    view.setUint32(4, tiff.length, true);
    out.set(tiff, 8);
  }
  return out;
}

const equal = (a: Uint8Array, b: Uint8Array) =>
  a.length === b.length && a.every((byte, index) => byte === b[index]);

export function canClean(report: ImageReport, family: CleanupFamily) {
  return (
    !report.trailing &&
    !report.blocks.some((block) => block.family === "credentials") &&
    report.blocks.some((block) => block.family === family) &&
    (family !== "exif" || !report.unreadable.includes("exif"))
  );
}

export async function cleanMetadata(
  original: Uint8Array,
  before: ImageReport,
  families: readonly CleanupFamily[]
) {
  if (!families.length || families.some((family) => !canClean(before, family)))
    throw new Error("cleanup");
  const selected = new Set<Family>(families);
  const keepOrientation = selected.has("exif") && (before.orientation ?? 1) > 1;
  const orientation = keepOrientation
    ? orientationBlock(before.format, before.orientation!)
    : undefined;
  const chunks: Uint8Array[] = [];
  let start = 0;
  let inserted = false;
  for (const block of before.blocks) {
    if (!selected.has(block.family)) continue;
    chunks.push(original.subarray(start, block.start));
    start = block.end;
    if (block.family === "exif" && orientation && !inserted) {
      chunks.push(orientation);
      inserted = true;
    }
  }
  chunks.push(original.subarray(start));
  const bytes = new Uint8Array(chunks.reduce((sum, chunk) => sum + chunk.length, 0));
  let offset = 0;
  for (const chunk of chunks) {
    bytes.set(chunk, offset);
    offset += chunk.length;
  }
  if (before.format === "webp") {
    new DataView(bytes.buffer).setUint32(4, bytes.length - 8, true);
    if (ascii(bytes, 12, 4) === "VP8X") {
      if (selected.has("exif") && !keepOrientation) bytes[20] &= ~8;
      if (selected.has("xmp")) bytes[20] &= ~4;
      if (selected.has("icc")) bytes[20] &= ~32;
    }
  }
  const after = await inspectImageMetadata(bytes);
  if (
    before.width !== after.width ||
    before.height !== after.height ||
    before.alpha !== after.alpha ||
    before.animation !== after.animation ||
    (before.orientation ?? 1) !== (after.orientation ?? 1)
  )
    throw new Error("verify");
  for (const family of capabilities[before.format].families) {
    const remaining = after.blocks.filter((block) => block.family === family);
    if (selected.has(family)) {
      if (family === "exif" && orientation) {
        const replacement = remaining[0];
        if (
          remaining.length !== 1 ||
          !equal(orientation, bytes.subarray(replacement.start, replacement.end)) ||
          after.unreadable.includes("exif") ||
          after.thumbnail
        )
          throw new Error("verify");
      } else if (remaining.length) throw new Error("verify");
    } else {
      const expected = before.blocks.filter((block) => block.family === family);
      if (
        remaining.length !== expected.length ||
        remaining.some((block, index) => !equal(block.data, expected[index].data))
      )
        throw new Error("verify");
    }
  }
  return { bytes, after, removed: families, keptOrientation: keepOrientation };
}

export function summarizeReport(report: ImageReport) {
  const { blocks, ...properties } = report;
  return {
    ...properties,
    inventory: blocks.map(({ family, key, data }) => ({
      family,
      key,
      bytes: data.length,
    })),
  };
}
