export interface HexRow {
  offset: number;
  offsetHex: string;
  bytes: number[];
  ascii: string;
}

export interface ByteInspectorInfo {
  offset: number;
  uint8: number;
  int8: number;
  binary: string;
  uint16LE: number | null;
  uint16BE: number | null;
  uint32LE: number | null;
  uint32BE: number | null;
}

export function buildHexRows(data: Uint8Array, startOffset = 0, rowCount = 64): HexRow[] {
  const rows: HexRow[] = [];
  const maxEnd = Math.min(data.length, startOffset + rowCount * 16);

  for (let offset = startOffset; offset < maxEnd; offset += 16) {
    const slice = data.subarray(offset, Math.min(data.length, offset + 16));
    const bytes = Array.from(slice);
    const ascii = bytes
      .map((b) => (b >= 32 && b <= 126 ? String.fromCharCode(b) : "."))
      .join("");
    rows.push({
      offset,
      offsetHex: offset.toString(16).padStart(8, "0").toUpperCase(),
      bytes,
      ascii,
    });
  }
  return rows;
}

export function inspectByteAt(
  data: Uint8Array,
  offset: number
): ByteInspectorInfo | null {
  if (offset < 0 || offset >= data.length) return null;
  const view = new DataView(data.buffer, data.byteOffset, data.byteLength);
  const uint8 = view.getUint8(offset);
  const int8 = view.getInt8(offset);

  return {
    offset,
    uint8,
    int8,
    binary: uint8.toString(2).padStart(8, "0"),
    uint16LE: offset + 2 <= data.length ? view.getUint16(offset, true) : null,
    uint16BE: offset + 2 <= data.length ? view.getUint16(offset, false) : null,
    uint32LE: offset + 4 <= data.length ? view.getUint32(offset, true) : null,
    uint32BE: offset + 4 <= data.length ? view.getUint32(offset, false) : null,
  };
}

export function searchHexBytes(data: Uint8Array, query: string): number | null {
  const trimmed = query.trim();
  if (!trimmed) return null;

  // Try hex pattern first if it looks like hex pairs
  const hexCandidate = trimmed.replace(/\s+/g, "");
  let needle: Uint8Array;
  if (/^[0-9a-fA-F]{2,}$/.test(hexCandidate) && hexCandidate.length % 2 === 0) {
    needle = new Uint8Array(hexCandidate.length / 2);
    for (let i = 0; i < needle.length; i++) {
      needle[i] = parseInt(hexCandidate.slice(i * 2, i * 2 + 2), 16);
    }
  } else {
    needle = new TextEncoder().encode(trimmed);
  }

  for (let i = 0; i <= data.length - needle.length; i++) {
    let match = true;
    for (let j = 0; j < needle.length; j++) {
      if (data[i + j] !== needle[j]) {
        match = false;
        break;
      }
    }
    if (match) return i;
  }
  return null;
}
