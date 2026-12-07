import type {
  TextRect,
  VisualDiffMetrics,
  VisualSensitivity,
} from "../types/index.ts";

const SENSITIVITY_THRESHOLDS: Record<VisualSensitivity, number> = {
  low: 52,
  balanced: 28,
  high: 12,
};

export interface PixelDiffOutput {
  maskPixels: Uint8ClampedArray;
  metrics: VisualDiffMetrics;
}

export function computePixelDiff(
  pixelsA: Uint8ClampedArray,
  pixelsB: Uint8ClampedArray,
  width: number,
  height: number,
  sensitivity: VisualSensitivity,
  antialiasingTolerance: boolean
): PixelDiffOutput {
  const totalPixels = width * height;
  const maskPixels = new Uint8ClampedArray(totalPixels * 4);
  const baseThreshold = SENSITIVITY_THRESHOLDS[sensitivity];
  const threshold = antialiasingTolerance ? baseThreshold + 10 : baseThreshold;

  // 16x16 coarse grid to locate changed visual regions
  const gridCols = 16;
  const gridRows = 16;
  const cellChanged = new Uint8Array(gridCols * gridRows);

  let changedPixels = 0;

  for (let y = 0; y < height; y++) {
    const gy = Math.min(gridRows - 1, Math.floor((y / height) * gridRows));
    for (let x = 0; x < width; x++) {
      const idx = (y * width + x) * 4;
      const dr = Math.abs(pixelsA[idx] - pixelsB[idx]);
      const dg = Math.abs(pixelsA[idx + 1] - pixelsB[idx + 1]);
      const db = Math.abs(pixelsA[idx + 2] - pixelsB[idx + 2]);
      const da = Math.abs(pixelsA[idx + 3] - pixelsB[idx + 3]);

      const maxDelta = Math.max(dr, dg, db, da);

      if (maxDelta > threshold) {
        changedPixels++;
        const gx = Math.min(gridCols - 1, Math.floor((x / width) * gridCols));
        cellChanged[gy * gridCols + gx] = 1;

        // High-contrast purple/magenta diff highlight
        maskPixels[idx] = 168;
        maskPixels[idx + 1] = 85;
        maskPixels[idx + 2] = 247;
        maskPixels[idx + 3] = 230;
      } else {
        // Muted grayscale unchanged background
        const lum = Math.round(
          0.299 * pixelsB[idx] + 0.587 * pixelsB[idx + 1] + 0.114 * pixelsB[idx + 2]
        );
        const muted = Math.min(255, Math.round(lum * 0.4 + 150));
        maskPixels[idx] = muted;
        maskPixels[idx + 1] = muted;
        maskPixels[idx + 2] = muted;
        maskPixels[idx + 3] = 255;
      }
    }
  }

  const regions: TextRect[] = [];
  for (let gy = 0; gy < gridRows; gy++) {
    for (let gx = 0; gx < gridCols; gx++) {
      if (cellChanged[gy * gridCols + gx]) {
        regions.push({
          x: gx / gridCols,
          y: gy / gridRows,
          width: 1 / gridCols,
          height: 1 / gridRows,
        });
      }
    }
  }

  const changePercent =
    totalPixels === 0 ? 0 : Math.round((changedPixels / totalPixels) * 10000) / 100;
  const similarityPercent = Math.max(
    0,
    Math.round((100 - changePercent) * 100) / 100
  );

  return {
    maskPixels,
    metrics: {
      width,
      height,
      changedPixels,
      evaluatedPixels: totalPixels,
      changePercent,
      similarityPercent,
      regions,
    },
  };
}
