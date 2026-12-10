/**
 * Packages one or more PNG-encoded icon images into a standard Windows/Browser .ico file.
 */
export function buildIcoFromPngs(
  entries: { width: number; height: number; pngBytes: Uint8Array }[]
): Uint8Array<ArrayBuffer> {
  if (!entries.length) {
    throw new Error("At least one icon entry is required.");
  }
  const headerSize = 6;
  const dirEntrySize = 16;
  const dirTotalSize = headerSize + entries.length * dirEntrySize;
  const totalBytes =
    dirTotalSize + entries.reduce((sum, e) => sum + e.pngBytes.length, 0);

  const out = new Uint8Array(totalBytes);
  const view = new DataView(out.buffer);

  // ICONDIR header: reserved=0, type=1 (ICO), count=entries.length
  view.setUint16(0, 0, true);
  view.setUint16(2, 1, true);
  view.setUint16(4, entries.length, true);

  let dataOffset = dirTotalSize;
  for (let i = 0; i < entries.length; i++) {
    const entry = entries[i];
    const dirPos = headerSize + i * dirEntrySize;
    out[dirPos] = entry.width >= 256 ? 0 : entry.width;
    out[dirPos + 1] = entry.height >= 256 ? 0 : entry.height;
    out[dirPos + 2] = 0; // palette count
    out[dirPos + 3] = 0; // reserved
    view.setUint16(dirPos + 4, 1, true); // color planes
    view.setUint16(dirPos + 6, 32, true); // bits per pixel
    view.setUint32(dirPos + 8, entry.pngBytes.length, true);
    view.setUint32(dirPos + 12, dataOffset, true);

    out.set(entry.pngBytes, dataOffset);
    dataOffset += entry.pngBytes.length;
  }

  return out;
}
