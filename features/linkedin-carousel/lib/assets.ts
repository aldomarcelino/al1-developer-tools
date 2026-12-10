import type { Asset } from "./project";

export async function importImage(file: File): Promise<Asset> {
  if (file.size > 12_000_000 || !file.size) throw new Error("image-size");
  const bytes = new Uint8Array(await file.slice(0, 12).arrayBuffer());
  const png = bytes[0] === 137 && bytes[1] === 80 && bytes[2] === 78 && bytes[3] === 71;
  const jpeg = bytes[0] === 255 && bytes[1] === 216 && bytes[2] === 255;
  const webp =
    String.fromCharCode(...bytes).startsWith("RIFF") &&
    String.fromCharCode(...bytes.slice(8)) === "WEBP";
  if (!png && !jpeg && !webp) throw new Error("image-type");
  const source = await createImageBitmap(file);
  const canvas = document.createElement("canvas");
  try {
    const scale = Math.min(1, 2000 / Math.max(source.width, source.height));
    canvas.width = Math.max(1, Math.round(source.width * scale));
    canvas.height = Math.max(1, Math.round(source.height * scale));
    const context = canvas.getContext("2d");
    if (!context) throw new Error("image-canvas");
    context.drawImage(source, 0, 0, canvas.width, canvas.height);
    let data = canvas.toDataURL("image/webp", 0.9);
    if (data.length >= 3_000_000) data = canvas.toDataURL("image/webp", 0.72);
    if (data.length >= 3_000_000) throw new Error("image-size");
    return { data, width: canvas.width, height: canvas.height };
  } finally {
    source.close();
    canvas.width = 0;
    canvas.height = 0;
  }
}
const decoded = new WeakMap<Asset, Promise<HTMLImageElement>>();

export function decodeAsset(asset: Asset | null): Promise<HTMLImageElement | null> {
  if (!asset) return Promise.resolve(null);
  const existing = decoded.get(asset);
  if (existing) return existing;
  const image = new Image();
  image.src = asset.data;
  const pending = image.decode().then(() => image);
  decoded.set(asset, pending);
  return pending;
}
