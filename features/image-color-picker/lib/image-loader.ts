import { BRAND_COLORS } from "../../../lib/brand-colors.ts";
export interface LoadedImageAsset {
  fileName: string;
  fileSize: number;
  format: string;
  width: number;
  height: number;
  canvas: HTMLCanvasElement;
  imageData: ImageData;
  previewDataUrl: string;
}

export const SUPPORTED_IMAGE_ACCEPT =
  "image/png,image/jpeg,image/webp,image/avif,image/gif,.png,.jpg,.jpeg,.webp,.avif,.gif";

const MAX_FILE_SIZE_BYTES = 50 * 1024 * 1024; // 50 MB
const MAX_CANVAS_DIMENSION = 8192;

const EXTENSION_TO_FORMAT: Record<string, string> = {
  png: "PNG",
  jpg: "JPEG",
  jpeg: "JPEG",
  webp: "WebP",
  avif: "AVIF",
  gif: "GIF",
};

const MIME_TO_FORMAT: Record<string, string> = {
  "image/png": "PNG",
  "image/jpeg": "JPEG",
  "image/jpg": "JPEG",
  "image/webp": "WebP",
  "image/avif": "AVIF",
  "image/gif": "GIF",
};

export function detectImageFormat(file: File): string | null {
  const mime = file.type.toLowerCase();
  if (mime && MIME_TO_FORMAT[mime]) {
    return MIME_TO_FORMAT[mime];
  }
  const ext = file.name.split(".").pop()?.toLowerCase() ?? "";
  return EXTENSION_TO_FORMAT[ext] ?? null;
}

export function formatFileSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

export type ImageLoadErrorCode =
  | "unsupported_format"
  | "file_too_large"
  | "dimensions_too_large"
  | "corrupted_image";

export class ImageLoadError extends Error {
  code: ImageLoadErrorCode;
  constructor(code: ImageLoadErrorCode, message: string) {
    super(message);
    this.code = code;
  }
}

export async function loadImageFile(file: File): Promise<LoadedImageAsset> {
  const format = detectImageFormat(file);
  if (!format) {
    throw new ImageLoadError(
      "unsupported_format",
      "Unsupported file format. Use PNG, JPG, WebP, AVIF, or GIF."
    );
  }
  if (file.size > MAX_FILE_SIZE_BYTES) {
    throw new ImageLoadError(
      "file_too_large",
      "Image exceeds the 50 MB browser limit."
    );
  }

  const objectUrl = URL.createObjectURL(file);
  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const el = new Image();
      el.onload = () => resolve(el);
      el.onerror = () =>
        reject(
          new ImageLoadError(
            "corrupted_image",
            "Could not decode this image. It may be corrupted or unsupported by your browser."
          )
        );
      el.src = objectUrl;
    });

    const width = img.naturalWidth;
    const height = img.naturalHeight;
    if (!width || !height) {
      throw new ImageLoadError("corrupted_image", "Image has zero dimensions.");
    }
    if (width > MAX_CANVAS_DIMENSION || height > MAX_CANVAS_DIMENSION) {
      throw new ImageLoadError(
        "dimensions_too_large",
        `Image dimensions (${width}×${height}) exceed the ${MAX_CANVAS_DIMENSION}px browser canvas limit.`
      );
    }

    const canvas = document.createElement("canvas");
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext("2d", { willReadFrequently: true });
    if (!ctx) {
      throw new ImageLoadError("corrupted_image", "Browser 2D canvas unavailable.");
    }
    ctx.drawImage(img, 0, 0, width, height);

    let imageData: ImageData;
    try {
      imageData = ctx.getImageData(0, 0, width, height);
    } catch {
      throw new ImageLoadError(
        "dimensions_too_large",
        "Image is too large to read pixel data in browser memory."
      );
    }

    // Small thumbnail data URL for SVG/PNG card export if needed
    const thumbCanvas = document.createElement("canvas");
    const maxThumb = 480;
    const ratio = Math.min(1, maxThumb / Math.max(width, height));
    thumbCanvas.width = Math.max(1, Math.round(width * ratio));
    thumbCanvas.height = Math.max(1, Math.round(height * ratio));
    const thumbCtx = thumbCanvas.getContext("2d");
    if (thumbCtx) {
      thumbCtx.drawImage(canvas, 0, 0, thumbCanvas.width, thumbCanvas.height);
    }
    const previewDataUrl = thumbCanvas.toDataURL("image/png");

    return {
      fileName: file.name || `image.${format.toLowerCase()}`,
      fileSize: file.size,
      format,
      width,
      height,
      canvas,
      imageData,
      previewDataUrl,
    };
  } finally {
    URL.revokeObjectURL(objectUrl);
  }
}

/**
 * Generates a built-in geometric + gradient sample PNG locally (100% offline).
 */
export async function createExampleImageFile(): Promise<File> {
  const width = 960;
  const height = 640;
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("Canvas unavailable");

  // Warm cream sky backdrop with subtle gradient
  const sky = ctx.createLinearGradient(0, 0, width, height);
  sky.addColorStop(0, BRAND_COLORS.lime);
  sky.addColorStop(0.55, BRAND_COLORS.orange);
  sky.addColorStop(1, BRAND_COLORS.orange);
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, width, height);

  // Deep teal architectural block
  ctx.fillStyle = BRAND_COLORS.lilac;
  ctx.beginPath();
  ctx.roundRect(72, 84, 380, 472, 36);
  ctx.fill();

  // Sunlit coral-orange circle
  const sun = ctx.createRadialGradient(640, 210, 20, 660, 230, 170);
  sun.addColorStop(0, BRAND_COLORS.orange);
  sun.addColorStop(0.6, BRAND_COLORS.error);
  sun.addColorStop(1, BRAND_COLORS.error);
  ctx.fillStyle = sun;
  ctx.beginPath();
  ctx.arc(660, 230, 155, 0, Math.PI * 2);
  ctx.fill();

  // Golden yellow arch
  ctx.fillStyle = BRAND_COLORS.orange;
  ctx.beginPath();
  ctx.arc(262, 320, 128, Math.PI, 0, false);
  ctx.lineTo(390, 500);
  ctx.lineTo(134, 500);
  ctx.closePath();
  ctx.fill();

  // Mint-emerald pill
  ctx.fillStyle = BRAND_COLORS.success;
  ctx.beginPath();
  ctx.roundRect(496, 392, 392, 164, 82);
  ctx.fill();

  // Lilac accent diamond
  ctx.fillStyle = BRAND_COLORS.lilac;
  ctx.beginPath();
  ctx.moveTo(760, 392);
  ctx.lineTo(836, 474);
  ctx.lineTo(760, 556);
  ctx.lineTo(684, 474);
  ctx.closePath();
  ctx.fill();

  // Deep charcoal geometric detail
  ctx.fillStyle = BRAND_COLORS.ink;
  ctx.beginPath();
  ctx.arc(262, 320, 48, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = BRAND_COLORS.orange;
  ctx.beginPath();
  ctx.roundRect(536, 444, 120, 60, 30);
  ctx.fill();

  const blob = await new Promise<Blob>((resolve, reject) => {
    canvas.toBlob(
      (b) => (b ? resolve(b) : reject(new Error("Failed to build sample image"))),
      "image/png"
    );
  });
  return new File([blob], "geometric-studio-sample.png", { type: "image/png" });
}
