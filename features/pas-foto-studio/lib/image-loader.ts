import { BRAND_COLORS } from "../../../lib/brand-colors.ts";
import type { LoadedPortrait } from "../types.ts";
import { createDefaultAdjustments, createDefaultTransform } from "./size-math.ts";

export const MAX_PORTRAIT_FILE_SIZE = 30 * 1024 * 1024;
export const MAX_PORTRAIT_SIDE = 4096;
export const MAX_PORTRAIT_PIXELS = 16_000_000;

export class PortraitLoadError extends Error {
  code:
    | "UNSUPPORTED_FORMAT"
    | "EMPTY_FILE"
    | "FILE_TOO_LARGE"
    | "CORRUPT_IMAGE"
    | "MEMORY_ERROR";

  constructor(code: PortraitLoadError["code"], message?: string) {
    super(message ?? code);
    this.code = code;
  }
}

export function isHeicFile(file: { name: string; type?: string }): boolean {
  const lower = file.name.toLowerCase();
  return (
    lower.endsWith(".heic") ||
    lower.endsWith(".heif") ||
    file.type === "image/heic" ||
    file.type === "image/heif"
  );
}

export function isSupportedPortraitSignature(
  bytes: Uint8Array,
  fileName: string,
  mimeType?: string
): boolean {
  if (bytes.length < 12) return false;
  // JPEG
  if (bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff) return true;
  // PNG
  if (
    bytes[0] === 0x89 &&
    bytes[1] === 0x50 &&
    bytes[2] === 0x4e &&
    bytes[3] === 0x47
  ) {
    return true;
  }
  // WebP
  if (
    bytes[0] === 0x52 &&
    bytes[1] === 0x49 &&
    bytes[2] === 0x46 &&
    bytes[3] === 0x46 &&
    bytes[8] === 0x57 &&
    bytes[9] === 0x45 &&
    bytes[10] === 0x42 &&
    bytes[11] === 0x50
  ) {
    return true;
  }
  // HEIC / HEIF (ISO BMFF ftyp box)
  if (
    bytes[4] === 0x66 &&
    bytes[5] === 0x74 &&
    bytes[6] === 0x79 &&
    bytes[7] === 0x70
  ) {
    return true;
  }
  return isHeicFile({ name: fileName, type: mimeType });
}

function createPortraitId(): string {
  if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
    return `pf_${crypto.randomUUID()}`;
  }
  return `pf_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 8)}`;
}

async function decodeBlobToCanvas(blob: Blob): Promise<HTMLCanvasElement> {
  if (typeof createImageBitmap === "function") {
    try {
      const bitmap = await createImageBitmap(blob, {
        imageOrientation: "from-image",
      });
      try {
        if (!bitmap.width || !bitmap.height) throw new Error("CORRUPT_IMAGE");
        const scale = Math.min(
          1,
          MAX_PORTRAIT_SIDE / Math.max(bitmap.width, bitmap.height),
          Math.sqrt(MAX_PORTRAIT_PIXELS / (bitmap.width * bitmap.height))
        );
        const canvas = document.createElement("canvas");
        canvas.width = Math.max(1, Math.round(bitmap.width * scale));
        canvas.height = Math.max(1, Math.round(bitmap.height * scale));
        const ctx = canvas.getContext("2d");
        if (!ctx) throw new Error("MEMORY_ERROR");
        ctx.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
        return canvas;
      } finally {
        bitmap.close();
      }
    } catch (err) {
      if (err instanceof Error && err.message === "MEMORY_ERROR") throw err;
    }
  }

  const url = URL.createObjectURL(blob);
  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const el = new Image();
      el.onload = () => resolve(el);
      el.onerror = () => reject(new Error("CORRUPT_IMAGE"));
      el.src = url;
    });
    if (!img.naturalWidth || !img.naturalHeight) throw new Error("CORRUPT_IMAGE");
    const scale = Math.min(
      1,
      MAX_PORTRAIT_SIDE / Math.max(img.naturalWidth, img.naturalHeight),
      Math.sqrt(MAX_PORTRAIT_PIXELS / (img.naturalWidth * img.naturalHeight))
    );
    const canvas = document.createElement("canvas");
    canvas.width = Math.max(1, Math.round(img.naturalWidth * scale));
    canvas.height = Math.max(1, Math.round(img.naturalHeight * scale));
    const ctx = canvas.getContext("2d");
    if (!ctx) throw new Error("MEMORY_ERROR");
    ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
    return canvas;
  } finally {
    URL.revokeObjectURL(url);
  }
}

export async function loadPortraitFromFile(file: File): Promise<LoadedPortrait> {
  if (file.size <= 0) throw new PortraitLoadError("EMPTY_FILE");
  if (file.size > MAX_PORTRAIT_FILE_SIZE) throw new PortraitLoadError("FILE_TOO_LARGE");

  const header = new Uint8Array(await file.slice(0, 16).arrayBuffer());
  if (!isSupportedPortraitSignature(header, file.name, file.type)) {
    throw new PortraitLoadError("UNSUPPORTED_FORMAT");
  }

  let sourceBlob: Blob = file;
  if (isHeicFile(file)) {
    try {
      const { heicTo } = await import("heic-to/csp");
      const converted = await heicTo({
        blob: file,
        type: "image/jpeg",
        quality: 0.94,
      });
      sourceBlob = converted;
    } catch {
      throw new PortraitLoadError("CORRUPT_IMAGE");
    }
  }

  try {
    const canvas = await decodeBlobToCanvas(sourceBlob);
    return {
      id: createPortraitId(),
      name: file.name,
      width: canvas.width,
      height: canvas.height,
      sourceCanvas: canvas,
      maskCanvas: null,
      maskHistory: [],
      maskFuture: [],
      transform: createDefaultTransform(),
      transformHistory: [],
      transformFuture: [],
      adjustments: createDefaultAdjustments(),
      bgPreset: "original",
      customBgHex: BRAND_COLORS.error,
      recentBgColors: [],
    };
  } catch (err) {
    if (err instanceof PortraitLoadError) throw err;
    if (err instanceof Error && err.message === "MEMORY_ERROR") {
      throw new PortraitLoadError("MEMORY_ERROR");
    }
    throw new PortraitLoadError("CORRUPT_IMAGE");
  }
}

export function createSamplePortrait(): LoadedPortrait {
  const canvas = document.createElement("canvas");
  canvas.width = 900;
  canvas.height = 1200;
  const ctx = canvas.getContext("2d")!;

  // Soft studio gray-green indoor backdrop (ordinary portrait to demonstrate BG removal)
  const grad = ctx.createLinearGradient(0, 0, 900, 1200);
  grad.addColorStop(0, BRAND_COLORS.lilac);
  grad.addColorStop(1, BRAND_COLORS.lilac);
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 900, 1200);

  // Subtle geometric studio backdrop shapes
  ctx.fillStyle = BRAND_COLORS.lilac;
  ctx.beginPath();
  ctx.arc(180, 260, 140, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillRect(640, 140, 180, 220);

  // Shoulders & formal dark blazer + white collar
  ctx.fillStyle = BRAND_COLORS.ink;
  ctx.beginPath();
  ctx.ellipse(450, 1140, 340, 320, 0, Math.PI, 0);
  ctx.fill();

  // White shirt V-neck
  ctx.fillStyle = BRAND_COLORS.lilac;
  ctx.beginPath();
  ctx.moveTo(355, 845);
  ctx.lineTo(450, 1080);
  ctx.lineTo(545, 845);
  ctx.closePath();
  ctx.fill();

  // Neck
  ctx.fillStyle = BRAND_COLORS.orange;
  ctx.fillRect(398, 690, 104, 175);

  // Hair back
  ctx.fillStyle = BRAND_COLORS.ink;
  ctx.beginPath();
  ctx.ellipse(450, 465, 182, 235, 0, 0, Math.PI * 2);
  ctx.fill();

  // Ears
  ctx.fillStyle = BRAND_COLORS.orange;
  ctx.beginPath();
  ctx.ellipse(282, 515, 22, 38, 0, 0, Math.PI * 2);
  ctx.ellipse(618, 515, 22, 38, 0, 0, Math.PI * 2);
  ctx.fill();

  // Face
  ctx.fillStyle = BRAND_COLORS.orange;
  ctx.beginPath();
  ctx.ellipse(450, 500, 162, 205, 0, 0, Math.PI * 2);
  ctx.fill();

  // Hair top
  ctx.fillStyle = BRAND_COLORS.ink;
  ctx.beginPath();
  ctx.ellipse(450, 348, 165, 88, 0, Math.PI, 0);
  ctx.fill();

  // Eyes & brows
  ctx.fillStyle = BRAND_COLORS.ink;
  ctx.fillRect(360, 448, 54, 10);
  ctx.fillRect(486, 448, 54, 10);
  ctx.beginPath();
  ctx.arc(388, 488, 12, 0, Math.PI * 2);
  ctx.arc(512, 488, 12, 0, Math.PI * 2);
  ctx.fill();

  // Subtle nose & neutral smile
  ctx.strokeStyle = BRAND_COLORS.orange;
  ctx.lineWidth = 6;
  ctx.lineCap = "round";
  ctx.beginPath();
  ctx.moveTo(450, 496);
  ctx.lineTo(444, 558);
  ctx.lineTo(462, 562);
  ctx.stroke();

  ctx.strokeStyle = BRAND_COLORS.error;
  ctx.lineWidth = 7;
  ctx.beginPath();
  ctx.arc(450, 594, 34, 0.18 * Math.PI, 0.82 * Math.PI);
  ctx.stroke();

  return {
    id: createPortraitId(),
    name: "contoh-foto-studio.png",
    width: canvas.width,
    height: canvas.height,
    sourceCanvas: canvas,
    maskCanvas: null,
    maskHistory: [],
    maskFuture: [],
    transform: createDefaultTransform(),
    transformHistory: [],
    transformFuture: [],
    adjustments: createDefaultAdjustments(),
    bgPreset: "original",
    customBgHex: BRAND_COLORS.error,
    recentBgColors: [],
    isSample: true,
  };
}

export function disposePortraitResources(portrait: LoadedPortrait): void {
  portrait.sourceCanvas.width = 0;
  portrait.sourceCanvas.height = 0;
  if (portrait.maskCanvas) {
    portrait.maskCanvas.width = 0;
    portrait.maskCanvas.height = 0;
  }
}
