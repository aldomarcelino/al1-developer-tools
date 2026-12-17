import type { CropTransform, LoadedPortrait, QualityCheckItem } from "../types.ts";
import { checkResolutionSufficiency } from "./size-math.ts";

/**
 * Local on-device portrait segmentation using multi-cue perceptual background distance,
 * portrait spatial prior, and edge-feather smoothing. Runs 100% in the browser without
 * external inference uploads.
 */
export async function segmentPortraitLocally(
  sourceCanvas: HTMLCanvasElement,
  options?: {
    signal?: AbortSignal;
    onProgress?: (pct: number) => void;
  }
): Promise<HTMLCanvasElement> {
  options?.onProgress?.(10);
  await new Promise((r) => setTimeout(r, 0));
  if (options?.signal?.aborted) throw new Error("CANCELLED");

  // Work at max 420px for fast, responsive segmentation on mobile & desktop
  const workScale = Math.min(1, 420 / Math.max(sourceCanvas.width, sourceCanvas.height));
  const w = Math.max(32, Math.round(sourceCanvas.width * workScale));
  const h = Math.max(32, Math.round(sourceCanvas.height * workScale));

  const workCanvas = document.createElement("canvas");
  workCanvas.width = w;
  workCanvas.height = h;
  const workCtx = workCanvas.getContext("2d")!;
  workCtx.drawImage(sourceCanvas, 0, 0, w, h);

  const imgData = workCtx.getImageData(0, 0, w, h);
  const data = imgData.data;

  // 1. Sample border pixels (top, left, right edges) to estimate background palette
  const samples: Array<[number, number, number]> = [];
  const step = Math.max(2, Math.floor(Math.min(w, h) / 40));
  for (let x = 0; x < w; x += step) {
    for (const y of [2, Math.min(h - 1, 8)]) {
      const idx = (y * w + x) * 4;
      samples.push([data[idx], data[idx + 1], data[idx + 2]]);
    }
  }
  for (let y = 0; y < Math.round(h * 0.75); y += step) {
    for (const x of [2, w - 3]) {
      const idx = (y * w + x) * 4;
      samples.push([data[idx], data[idx + 1], data[idx + 2]]);
    }
  }

  options?.onProgress?.(35);
  await new Promise((r) => setTimeout(r, 0));
  if (options?.signal?.aborted) throw new Error("CANCELLED");

  // 2. Compute per-pixel foreground probability
  const alphaFloat = new Float32Array(w * h);

  for (let y = 0; y < h; y += 1) {
    const ny = y / h;
    for (let x = 0; x < w; x += 1) {
      const nx = x / w;
      const idx = (y * w + x) * 4;
      const r = data[idx];
      const g = data[idx + 1];
      const b = data[idx + 2];

      // Minimum perceptual distance to sampled border colors
      let minDist = 9999;
      for (let s = 0; s < samples.length; s += 2) {
        const sr = samples[s][0];
        const sg = samples[s][1];
        const sb = samples[s][2];
        const dr = r - sr;
        const dg = g - sg;
        const db = b - sb;
        const dist = Math.sqrt(dr * dr * 0.3 + dg * dg * 0.59 + db * db * 0.11);
        if (dist < minDist) minDist = dist;
      }

      // Spatial portrait prior: head ellipse + shoulder trapezoid
      const headDx = (nx - 0.5) / 0.24;
      const headDy = (ny - 0.42) / 0.28;
      const inHead = headDx * headDx + headDy * headDy <= 1.05;

      const shoulderHalfW = 0.18 + Math.max(0, ny - 0.62) * 0.95;
      const inTorso = ny >= 0.6 && Math.abs(nx - 0.5) <= shoulderHalfW;

      const spatialBoost = inHead || inTorso ? 14 : -10;
      const score = minDist + spatialBoost;

      // Soft threshold mapping to 0..1
      const a = Math.max(0, Math.min(1, (score - 18) / 18));
      alphaFloat[y * w + x] = a;
    }
  }

  options?.onProgress?.(70);
  await new Promise((r) => setTimeout(r, 0));
  if (options?.signal?.aborted) throw new Error("CANCELLED");

  // 3. 3x3 separable smoothing pass for clean hair/shoulder edge feathering
  const smoothed = new Float32Array(w * h);
  for (let y = 1; y < h - 1; y += 1) {
    for (let x = 1; x < w - 1; x += 1) {
      let sum = 0;
      for (let dy = -1; dy <= 1; dy += 1) {
        for (let dx = -1; dx <= 1; dx += 1) {
          sum += alphaFloat[(y + dy) * w + (x + dx)];
        }
      }
      const avg = sum / 9;
      // Push confident interior/exterior to crisp 1/0 while keeping soft edges
      smoothed[y * w + x] = avg > 0.72 ? 1 : avg < 0.22 ? 0 : avg;
    }
  }

  const smallMask = document.createElement("canvas");
  smallMask.width = w;
  smallMask.height = h;
  const smCtx = smallMask.getContext("2d")!;
  const maskImg = smCtx.createImageData(w, h);
  for (let i = 0; i < w * h; i += 1) {
    const v = Math.round(smoothed[i] * 255);
    maskImg.data[i * 4] = 255;
    maskImg.data[i * 4 + 1] = 255;
    maskImg.data[i * 4 + 2] = 255;
    maskImg.data[i * 4 + 3] = v;
  }
  smCtx.putImageData(maskImg, 0, 0);

  // Upscale mask smoothly to full source resolution
  const fullMask = document.createElement("canvas");
  fullMask.width = sourceCanvas.width;
  fullMask.height = sourceCanvas.height;
  const fullCtx = fullMask.getContext("2d")!;
  fullCtx.imageSmoothingEnabled = true;
  fullCtx.imageSmoothingQuality = "high";
  fullCtx.drawImage(smallMask, 0, 0, fullMask.width, fullMask.height);

  workCanvas.width = 0;
  workCanvas.height = 0;
  smallMask.width = 0;
  smallMask.height = 0;

  options?.onProgress?.(100);
  return fullMask;
}

/**
 * Estimates portrait center & head/shoulder scale locally (without creating biometric
 * profiles or storing landmarks) to compute a natural Smart Fit crop transform.
 */
export function computeSmartFitTransform(
  portrait: LoadedPortrait,
  targetAspectRatio: number
): CropTransform {
  const sampleW = 160;
  const sampleH = Math.max(
    1,
    Math.round((portrait.sourceCanvas.height / portrait.sourceCanvas.width) * sampleW)
  );
  const c = document.createElement("canvas");
  c.width = sampleW;
  c.height = sampleH;
  const ctx = c.getContext("2d")!;

  if (portrait.maskCanvas) {
    ctx.drawImage(portrait.maskCanvas, 0, 0, sampleW, sampleH);
    const data = ctx.getImageData(0, 0, sampleW, sampleH).data;
    let minX = sampleW;
    let maxX = 0;
    let minY = sampleH;
    let maxY = 0;
    let count = 0;

    for (let y = 0; y < sampleH; y += 1) {
      for (let x = 0; x < sampleW; x += 1) {
        if (data[(y * sampleW + x) * 4 + 3] > 128) {
          if (x < minX) minX = x;
          if (x > maxX) maxX = x;
          if (y < minY) minY = y;
          if (y > maxY) maxY = y;
          count += 1;
        }
      }
    }

    c.width = 0;
    c.height = 0;

    if (count > sampleW * sampleH * 0.05 && maxX > minX && maxY > minY) {
      const centerX = (minX + maxX) / 2 / sampleW;
      const subjectHeightFrac = (maxY - minY) / sampleH;
      const topFrac = minY / sampleH;
      // Leave ~10% headroom above top of hair
      const targetZoom = Math.max(
        0.85,
        Math.min(2.2, 0.82 / Math.max(0.3, subjectHeightFrac))
      );
      const offsetX = Math.max(-0.45, Math.min(0.45, (0.5 - centerX) * 1.4));
      const offsetY = Math.max(-0.45, Math.min(0.45, (0.12 - topFrac) * 1.1));
      return {
        ...portrait.transform,
        x: offsetX,
        y: offsetY,
        zoom: Math.round(targetZoom * 100) / 100,
      };
    }
  }

  c.width = 0;
  c.height = 0;

  // Fallback balanced portrait framing based on aspect ratio
  const srcAspect = portrait.width / portrait.height;
  const naturalZoom = srcAspect > targetAspectRatio ? 1.08 : 1.0;
  return {
    ...portrait.transform,
    x: 0,
    y: 0.04,
    zoom: naturalZoom,
  };
}

export interface PhotoQualityMessages {
  resolutionOk: string;
  resolutionLow: string;
  lightingDark: string;
  lightingBright: string;
  lightingOk: string;
  framingWarning: string;
}

const DEFAULT_QUALITY_MESSAGES: PhotoQualityMessages = {
  resolutionOk: "Resolution is sufficient for the selected size ({w} × {h} px).",
  resolutionLow:
    "Original resolution ({w} × {h} px) may be too low for optimal print sharpness.",
  lightingDark: "Photo appears slightly dark. Try increasing Brightness or Exposure.",
  lightingBright: "Photo appears overexposed. Reduce Exposure to preserve facial detail.",
  lightingOk: "Estimated facial lighting looks balanced.",
  framingWarning:
    "Photo position is far from center. Make sure head and shoulders are not cropped.",
};

/**
 * Evaluates deterministic resolution checks and approximate lighting/framing checks.
 */
export function evaluatePhotoQuality(
  portrait: LoadedPortrait,
  targetWidthPx: number,
  targetHeightPx: number,
  messages: PhotoQualityMessages = DEFAULT_QUALITY_MESSAGES
): QualityCheckItem[] {
  const items: QualityCheckItem[] = [];

  // 1. Deterministic resolution check
  const res = checkResolutionSufficiency(
    portrait.width,
    portrait.height,
    portrait.transform.zoom,
    targetWidthPx,
    targetHeightPx
  );
  items.push({
    id: "resolution",
    kind: "deterministic",
    status: res.sufficient ? "ok" : "warning",
    message: (res.sufficient ? messages.resolutionOk : messages.resolutionLow)
      .replace("{w}", String(portrait.width))
      .replace("{h}", String(portrait.height)),
  });

  // 2. Approximate luminance check on center portrait area
  const c = document.createElement("canvas");
  c.width = 80;
  c.height = 80;
  const ctx = c.getContext("2d")!;
  ctx.drawImage(portrait.sourceCanvas, 0, 0, 80, 80);
  const px = ctx.getImageData(20, 15, 40, 45).data;
  let lumSum = 0;
  const n = px.length / 4;
  for (let i = 0; i < px.length; i += 4) {
    lumSum += 0.299 * px[i] + 0.587 * px[i + 1] + 0.114 * px[i + 2];
  }
  const avgLum = lumSum / Math.max(1, n) + portrait.adjustments.brightness * 0.8;
  c.width = 0;
  c.height = 0;

  if (avgLum < 72) {
    items.push({
      id: "lighting",
      kind: "approximate",
      status: "warning",
      message: messages.lightingDark,
    });
  } else if (avgLum > 228) {
    items.push({
      id: "lighting",
      kind: "approximate",
      status: "warning",
      message: messages.lightingBright,
    });
  } else {
    items.push({
      id: "lighting",
      kind: "approximate",
      status: "ok",
      message: messages.lightingOk,
    });
  }

  // 3. Framing / offset warning
  if (Math.abs(portrait.transform.x) > 0.42 || Math.abs(portrait.transform.y) > 0.42) {
    items.push({
      id: "framing",
      kind: "approximate",
      status: "warning",
      message: messages.framingWarning,
    });
  }

  return items;
}
