import { inspectImage } from "../../../lib/pdf/inspect-image.ts";

// Rasterize untrusted uploads once, keeping transparency and dropping metadata.
export async function brandingImage(file: File) {
  if (!file.size || file.size > 5 * 1024 * 1024) throw new Error("Invalid size");
  inspectImage(new Uint8Array(await file.arrayBuffer()));
  const bitmap = await createImageBitmap(file, { imageOrientation: "from-image" });
  try {
    const scale = Math.min(1, 640 / bitmap.width, 280 / bitmap.height);
    const canvas = document.createElement("canvas");
    canvas.width = Math.max(1, Math.round(bitmap.width * scale));
    canvas.height = Math.max(1, Math.round(bitmap.height * scale));
    const context = canvas.getContext("2d");
    if (!context) throw new Error("Canvas unavailable");
    context.imageSmoothingQuality = "high";
    context.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
    const data = canvas.toDataURL("image/png");
    if (!data.startsWith("data:image/png;base64,")) throw new Error("Invalid image");
    return data;
  } finally {
    bitmap.close();
  }
}
