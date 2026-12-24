import type { PercentCrop } from "react-image-crop";
import { EXPORT_COLORS } from "@/lib/brand-colors";

export interface OcrPreprocessOptions {
  grayscale: boolean;
  contrast: boolean;
  denoise: boolean;
}

export const DEFAULT_PREPROCESS_OPTIONS: OcrPreprocessOptions = {
  grayscale: false,
  contrast: false,
  denoise: false,
};

export interface RenderOcrCanvasOptions {
  rotation: 0 | 90 | 180 | 270;
  crop?: PercentCrop | null;
  preprocess: OcrPreprocessOptions;
}

const OCR_MAX_PIXELS = 5_000_000;
const OCR_MAX_SIDE = 3_200;
const OCR_UPSCALE_MIN_WIDTH = 600;
const OCR_MAX_UPSCALE = 2;

async function decodeImage(sourceUrl: string): Promise<HTMLImageElement> {
  const img = new Image();
  img.src = sourceUrl;
  await img.decode();
  return img;
}

/**
 * Generates a rotated preview blob URL so react-image-crop coordinates always
 * align 1:1 with the visually rotated image. Returns null when rotation === 0.
 */
export async function createRotatedImageBlob(
  file: Blob,
  rotation: 0 | 90 | 180 | 270
): Promise<{ blob: Blob; width: number; height: number } | null> {
  if (rotation === 0) return null;

  const url = URL.createObjectURL(file);
  const canvas = document.createElement("canvas");
  try {
    const img = await decodeImage(url);
    const swap = rotation === 90 || rotation === 270;
    const targetW = swap ? img.naturalHeight : img.naturalWidth;
    const targetH = swap ? img.naturalWidth : img.naturalHeight;

    canvas.width = targetW;
    canvas.height = targetH;
    const ctx = canvas.getContext("2d");
    if (!ctx) throw new Error("Canvas is unavailable.");

    ctx.fillStyle = EXPORT_COLORS.paperBg;
    ctx.fillRect(0, 0, targetW, targetH);

    ctx.translate(targetW / 2, targetH / 2);
    ctx.rotate((rotation * Math.PI) / 180);
    ctx.drawImage(img, -img.naturalWidth / 2, -img.naturalHeight / 2);

    const blob = await new Promise<Blob>((resolve, reject) => {
      canvas.toBlob(
        (result) => (result ? resolve(result) : reject(new Error("Rotation failed."))),
        "image/png"
      );
    });
    return { blob, width: targetW, height: targetH };
  } finally {
    URL.revokeObjectURL(url);
    canvas.width = 0;
    canvas.height = 0;
  }
}

function applyGrayscaleAndContrast(
  imageData: ImageData,
  grayscale: boolean,
  contrast: boolean
) {
  const { data } = imageData;

  if (grayscale || contrast) {
    // Convert to luminance when grayscale is enabled or to measure range for contrast stretch.
    let minLum = 255;
    let maxLum = 0;
    if (contrast) {
      // Sample evenly to keep contrast percentile computation fast on large photos.
      const step = Math.max(1, Math.floor(data.length / 4 / 20_000));
      const samples: number[] = [];
      for (let i = 0; i < data.length; i += 4 * step) {
        const lum = 0.2126 * data[i] + 0.7152 * data[i + 1] + 0.0722 * data[i + 2];
        samples.push(lum);
      }
      samples.sort((a, b) => a - b);
      if (samples.length > 10) {
        minLum = samples[Math.floor(samples.length * 0.02)];
        maxLum = samples[Math.floor(samples.length * 0.98)];
      }
    }

    const range = Math.max(32, maxLum - minLum);
    const useStretch = contrast && range < 245;

    for (let i = 0; i < data.length; i += 4) {
      let r = data[i];
      let g = data[i + 1];
      let b = data[i + 2];

      if (grayscale) {
        const lum = Math.round(0.2126 * r + 0.7152 * g + 0.0722 * b);
        r = lum;
        g = lum;
        b = lum;
      }

      if (contrast) {
        if (useStretch) {
          r = ((r - minLum) * 255) / range;
          g = ((g - minLum) * 255) / range;
          b = ((b - minLum) * 255) / range;
        }
        // Mild S-curve / contrast gain centered around mid-gray (128).
        const factor = 1.32;
        r = Math.max(0, Math.min(255, Math.round((r - 128) * factor + 128)));
        g = Math.max(0, Math.min(255, Math.round((g - 128) * factor + 128)));
        b = Math.max(0, Math.min(255, Math.round((b - 128) * factor + 128)));
      }

      data[i] = r;
      data[i + 1] = g;
      data[i + 2] = b;
    }
  }
}

/**
 * Lightweight 3x3 median filter to suppress salt-and-pepper / sensor noise
 * on photographed receipts and low-light captures while keeping text edges sharp.
 */
function applyMedianDenoise(imageData: ImageData, grayscale: boolean) {
  const { width, height, data } = imageData;
  if (width < 3 || height < 3) return;

  const src = new Uint8ClampedArray(data);
  const windowValues = new Uint8Array(9);

  const channels = grayscale ? 1 : 3;

  for (let y = 1; y < height - 1; y++) {
    for (let x = 1; x < width - 1; x++) {
      const dstIdx = (y * width + x) * 4;
      for (let c = 0; c < channels; c++) {
        let k = 0;
        for (let dy = -1; dy <= 1; dy++) {
          const rowOffset = (y + dy) * width;
          for (let dx = -1; dx <= 1; dx++) {
            windowValues[k++] = src[(rowOffset + (x + dx)) * 4 + c];
          }
        }
        windowValues.sort();
        const median = windowValues[4];
        if (grayscale) {
          data[dstIdx] = median;
          data[dstIdx + 1] = median;
          data[dstIdx + 2] = median;
        } else {
          data[dstIdx + c] = median;
        }
      }
    }
  }
}

/**
 * Prepares a canvas for Tesseract OCR from the original file (with rotation,
 * optional percent crop, smart scaling, white alpha backing, and optional filters).
 * Caller is responsible for resetting canvas width/height to 0 when finished.
 */
export async function renderOcrCanvas(
  file: Blob,
  options: RenderOcrCanvasOptions
): Promise<HTMLCanvasElement> {
  const { rotation, crop, preprocess } = options;
  const sourceUrl = URL.createObjectURL(file);
  const rotatedCanvas = document.createElement("canvas");
  const outCanvas = document.createElement("canvas");

  try {
    const img = await decodeImage(sourceUrl);
    const swap = rotation === 90 || rotation === 270;
    const rotatedW = swap ? img.naturalHeight : img.naturalWidth;
    const rotatedH = swap ? img.naturalWidth : img.naturalHeight;

    // Determine crop box in rotated image pixel coordinates.
    const hasCrop =
      crop &&
      crop.width > 0.5 &&
      crop.height > 0.5 &&
      !(crop.x <= 0.1 && crop.y <= 0.1 && crop.width >= 99.8 && crop.height >= 99.8);

    const sx = hasCrop ? Math.max(0, Math.round((crop.x / 100) * rotatedW)) : 0;
    const sy = hasCrop ? Math.max(0, Math.round((crop.y / 100) * rotatedH)) : 0;
    const sw = hasCrop
      ? Math.max(1, Math.min(rotatedW - sx, Math.round((crop.width / 100) * rotatedW)))
      : rotatedW;
    const sh = hasCrop
      ? Math.max(1, Math.min(rotatedH - sy, Math.round((crop.height / 100) * rotatedH)))
      : rotatedH;

    // Scale gently: upscale small screenshots/crops, downscale very large photos.
    let scale = 1;
    if (sw < OCR_UPSCALE_MIN_WIDTH && sh < OCR_UPSCALE_MIN_WIDTH) {
      scale = Math.min(OCR_MAX_UPSCALE, OCR_UPSCALE_MIN_WIDTH / Math.max(sw, 1));
    }
    const maxScaleSide = OCR_MAX_SIDE / Math.max(sw, sh, 1);
    const maxScalePixels = Math.sqrt(OCR_MAX_PIXELS / Math.max(sw * sh, 1));
    scale = Math.min(scale, maxScaleSide, maxScalePixels);

    const outW = Math.max(1, Math.round(sw * scale));
    const outH = Math.max(1, Math.round(sh * scale));

    outCanvas.width = outW;
    outCanvas.height = outH;
    const outCtx = outCanvas.getContext("2d", {
      willReadFrequently:
        preprocess.grayscale || preprocess.contrast || preprocess.denoise,
    });
    if (!outCtx) throw new Error("Canvas is unavailable.");

    // White paper backdrop so transparent PNG/WebP glyphs remain legible.
    outCtx.fillStyle = EXPORT_COLORS.paperBg;
    outCtx.fillRect(0, 0, outW, outH);
    outCtx.imageSmoothingEnabled = scale !== 1;
    if (scale !== 1) {
      outCtx.imageSmoothingQuality = "high";
    }

    if (rotation === 0) {
      outCtx.drawImage(img, sx, sy, sw, sh, 0, 0, outW, outH);
    } else {
      rotatedCanvas.width = rotatedW;
      rotatedCanvas.height = rotatedH;
      const rCtx = rotatedCanvas.getContext("2d");
      if (!rCtx) throw new Error("Canvas is unavailable.");
      rCtx.fillStyle = EXPORT_COLORS.paperBg;
      rCtx.fillRect(0, 0, rotatedW, rotatedH);
      rCtx.translate(rotatedW / 2, rotatedH / 2);
      rCtx.rotate((rotation * Math.PI) / 180);
      rCtx.drawImage(img, -img.naturalWidth / 2, -img.naturalHeight / 2);
      outCtx.drawImage(rotatedCanvas, sx, sy, sw, sh, 0, 0, outW, outH);
    }

    if (preprocess.grayscale || preprocess.contrast || preprocess.denoise) {
      const imageData = outCtx.getImageData(0, 0, outW, outH);
      if (preprocess.grayscale || preprocess.contrast) {
        applyGrayscaleAndContrast(imageData, preprocess.grayscale, preprocess.contrast);
      }
      if (preprocess.denoise) {
        applyMedianDenoise(imageData, preprocess.grayscale);
      }
      outCtx.putImageData(imageData, 0, 0);
    }

    return outCanvas;
  } catch (error) {
    outCanvas.width = 0;
    outCanvas.height = 0;
    throw error;
  } finally {
    URL.revokeObjectURL(sourceUrl);
    rotatedCanvas.width = 0;
    rotatedCanvas.height = 0;
  }
}

export function getPreviewFilterCss(
  preprocess: OcrPreprocessOptions
): string | undefined {
  const filters: string[] = [];
  if (preprocess.grayscale) filters.push("grayscale(1)");
  if (preprocess.contrast) filters.push("contrast(1.32)");
  return filters.length ? filters.join(" ") : undefined;
}
