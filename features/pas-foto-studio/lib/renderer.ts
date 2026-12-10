import { BRAND_COLORS } from "../../../lib/brand-colors.ts";
import type {
  BackgroundPresetId,
  LoadedPortrait,
  PhotoAdjustments,
} from "../types.ts";
import { BACKGROUND_PRESETS } from "./size-math.ts";

export function resolveBackgroundHex(
  preset: BackgroundPresetId,
  customHex: string
): string | null {
  if (preset === "original" || preset === "transparent") return null;
  if (preset === "custom") return customHex || BRAND_COLORS.error;
  const found = BACKGROUND_PRESETS.find((b) => b.id === preset);
  return found ? found.hex : null;
}

function hasAdjustments(adj: PhotoAdjustments): boolean {
  return (
    adj.brightness !== 0 ||
    adj.contrast !== 0 ||
    adj.exposure !== 0 ||
    adj.saturation !== 0 ||
    adj.warmth !== 0 ||
    adj.sharpness !== 0 ||
    adj.highlights !== 0 ||
    adj.shadows !== 0
  );
}

function applyPixelAdjustments(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  adj: PhotoAdjustments
) {
  const imgData = ctx.getImageData(0, 0, width, height);
  const d = imgData.data;

  const expMult = Math.pow(2, adj.exposure / 50);
  const brightOffset = (adj.brightness / 100) * 64;
  const contrastFactor = Math.pow((100 + adj.contrast) / 100, 2);
  const satMult = 1 + adj.saturation / 100;
  const warmthShift = (adj.warmth / 100) * 26;
  const shadowLift = (adj.shadows / 100) * 42;
  const highlightPull = (adj.highlights / 100) * 42;

  for (let i = 0; i < d.length; i += 4) {
    if (d[i + 3] === 0) continue;

    let r = d[i] * expMult + brightOffset;
    let g = d[i + 1] * expMult + brightOffset;
    let b = d[i + 2] * expMult + brightOffset;

    // Warmth
    r += warmthShift;
    b -= warmthShift;

    // Contrast
    r = (r - 128) * contrastFactor + 128;
    g = (g - 128) * contrastFactor + 128;
    b = (b - 128) * contrastFactor + 128;

    // Shadows & Highlights
    const lum = (0.299 * r + 0.587 * g + 0.114 * b) / 255;
    if (shadowLift !== 0 && lum < 0.5) {
      const weight = (0.5 - lum) * 2;
      r += shadowLift * weight;
      g += shadowLift * weight;
      b += shadowLift * weight;
    }
    if (highlightPull !== 0 && lum > 0.5) {
      const weight = (lum - 0.5) * 2;
      r += highlightPull * weight;
      g += highlightPull * weight;
      b += highlightPull * weight;
    }

    // Saturation
    if (satMult !== 1) {
      const gray = 0.299 * r + 0.587 * g + 0.114 * b;
      r = gray + (r - gray) * satMult;
      g = gray + (g - gray) * satMult;
      b = gray + (b - gray) * satMult;
    }

    d[i] = Math.max(0, Math.min(255, r));
    d[i + 1] = Math.max(0, Math.min(255, g));
    d[i + 2] = Math.max(0, Math.min(255, b));
  }

  // Optional mild unsharp-style clarity
  if (adj.sharpness > 0 && width > 4 && height > 4) {
    const amount = (adj.sharpness / 100) * 0.45;
    const copy = new Uint8ClampedArray(d);
    for (let y = 1; y < height - 1; y += 1) {
      for (let x = 1; x < width - 1; x += 1) {
        const idx = (y * width + x) * 4;
        if (copy[idx + 3] === 0) continue;
        for (let c = 0; c < 3; c += 1) {
          const center = copy[idx + c];
          const avg =
            (copy[idx - 4 + c] +
              copy[idx + 4 + c] +
              copy[idx - width * 4 + c] +
              copy[idx + width * 4 + c]) *
            0.25;
          d[idx + c] = Math.max(0, Math.min(255, center + (center - avg) * amount));
        }
      }
    }
  }

  ctx.putImageData(imgData, 0, 0);
}

/**
 * Shared non-destructive rendering pipeline used for both interactive preview and final export.
 */
export function renderPasFoto(
  portrait: LoadedPortrait,
  targetWidthPx: number,
  targetHeightPx: number,
  options?: {
    maxPreviewDimension?: number;
    skipAdjustments?: boolean;
    forceOriginal?: boolean;
  }
): HTMLCanvasElement {
  const scale = options?.maxPreviewDimension
    ? Math.min(
        1,
        options.maxPreviewDimension / Math.max(targetWidthPx, targetHeightPx)
      )
    : 1;

  const outW = Math.max(1, Math.round(targetWidthPx * scale));
  const outH = Math.max(1, Math.round(targetHeightPx * scale));

  // 1. Prepare foreground subject canvas (source + optional mask + optional adjustments)
  const subjectCanvas = document.createElement("canvas");
  subjectCanvas.width = portrait.sourceCanvas.width;
  subjectCanvas.height = portrait.sourceCanvas.height;
  const subCtx = subjectCanvas.getContext("2d")!;
  subCtx.drawImage(portrait.sourceCanvas, 0, 0);

  if (!options?.skipAdjustments && !options?.forceOriginal && hasAdjustments(portrait.adjustments)) {
    applyPixelAdjustments(
      subCtx,
      subjectCanvas.width,
      subjectCanvas.height,
      portrait.adjustments
    );
  }

  if (!options?.forceOriginal && portrait.bgPreset !== "original" && portrait.maskCanvas) {
    subCtx.globalCompositeOperation = "destination-in";
    subCtx.drawImage(
      portrait.maskCanvas,
      0,
      0,
      subjectCanvas.width,
      subjectCanvas.height
    );
    subCtx.globalCompositeOperation = "source-over";
  }

  // 2. Output canvas with background + crop/transform
  const out = document.createElement("canvas");
  out.width = outW;
  out.height = outH;
  const ctx = out.getContext("2d")!;
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = "high";

  if (!options?.forceOriginal) {
    const bgHex = resolveBackgroundHex(portrait.bgPreset, portrait.customBgHex);
    if (bgHex) {
      ctx.fillStyle = bgHex;
      ctx.fillRect(0, 0, outW, outH);
    }
  }

  const totalDeg = portrait.transform.baseRotation + portrait.transform.straighten;
  const rotNorm = ((portrait.transform.baseRotation % 360) + 360) % 360;
  const effSrcW =
    rotNorm === 90 || rotNorm === 270
      ? subjectCanvas.height
      : subjectCanvas.width;
  const effSrcH =
    rotNorm === 90 || rotNorm === 270
      ? subjectCanvas.width
      : subjectCanvas.height;

  // Base cover scale so portrait fills the frame naturally at zoom=1
  const coverScale = Math.max(outW / effSrcW, outH / effSrcH) * portrait.transform.zoom;

  ctx.save();
  ctx.translate(
    outW * (0.5 + portrait.transform.x * 0.5),
    outH * (0.5 + portrait.transform.y * 0.5)
  );
  ctx.rotate((totalDeg * Math.PI) / 180);
  if (portrait.transform.flipX) ctx.scale(-1, 1);

  const drawW = subjectCanvas.width * coverScale;
  const drawH = subjectCanvas.height * coverScale;
  ctx.drawImage(subjectCanvas, -drawW / 2, -drawH / 2, drawW, drawH);
  ctx.restore();

  subjectCanvas.width = 0;
  subjectCanvas.height = 0;
  return out;
}
