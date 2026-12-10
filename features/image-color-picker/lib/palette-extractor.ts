import {
  clampByte,
  oklabDistance,
  rgbToHex,
  rgbToOklab,
  type Oklab,
  type Rgba,
} from "./color-math.ts";

export type ExtractionMode =
  | "balanced"
  | "dominant"
  | "vibrant"
  | "muted"
  | "light"
  | "dark";

export type SamplingSize = 1 | 3 | 5;

export interface ExtractionRegion {
  x: number;
  y: number;
  width: number;
  height: number;
}

export interface ExtractionOptions {
  count?: number;
  mode?: ExtractionMode;
  ignoreTransparent?: boolean;
  excludeNearWhite?: boolean;
  excludeNearBlack?: boolean;
  region?: ExtractionRegion | null;
  lockedColors?: Rgba[];
}

export interface ExtractedSwatch {
  id: string;
  rgb: Rgba;
  hex: string;
  percentage: number;
  locked: boolean;
  isExactMatch: boolean;
  samplePoint: { x: number; y: number } | null;
}

export interface ImageDataLike {
  width: number;
  height: number;
  data: Uint8ClampedArray;
}

/**
 * Sample a pixel (or 3x3 / 5x5 average) from raw ImageData at original image coordinates.
 */
export function sampleImagePixel(
  imageData: ImageDataLike,
  x: number,
  y: number,
  size: SamplingSize = 1
): Rgba {
  const { width, height, data } = imageData;
  if (width <= 0 || height <= 0) {
    return { r: 0, g: 0, b: 0, a: 1 };
  }
  const cx = Math.max(0, Math.min(width - 1, Math.floor(x)));
  const cy = Math.max(0, Math.min(height - 1, Math.floor(y)));

  if (size === 1) {
    const idx = (cy * width + cx) * 4;
    return {
      r: data[idx],
      g: data[idx + 1],
      b: data[idx + 2],
      a: Math.round((data[idx + 3] / 255) * 1000) / 1000,
    };
  }

  const radius = Math.floor(size / 2);
  let rSum = 0;
  let gSum = 0;
  let bSum = 0;
  let aSum = 0;
  let count = 0;

  const yStart = Math.max(0, cy - radius);
  const yEnd = Math.min(height - 1, cy + radius);
  const xStart = Math.max(0, cx - radius);
  const xEnd = Math.min(width - 1, cx + radius);

  for (let py = yStart; py <= yEnd; py++) {
    for (let px = xStart; px <= xEnd; px++) {
      const idx = (py * width + px) * 4;
      rSum += data[idx];
      gSum += data[idx + 1];
      bSum += data[idx + 2];
      aSum += data[idx + 3];
      count++;
    }
  }

  return {
    r: clampByte(rSum / count),
    g: clampByte(gSum / count),
    b: clampByte(bSum / count),
    a: Math.round((aSum / (count * 255)) * 1000) / 1000,
  };
}

interface ColorBucket {
  r: number;
  g: number;
  b: number;
  lab: Oklab;
  chroma: number;
  areaWeight: number;
  modeWeight: number;
  sampleX: number;
  sampleY: number;
}

function computeModeWeight(lab: Oklab, chroma: number, areaWeight: number, mode: ExtractionMode): number {
  switch (mode) {
    case "dominant":
      return areaWeight;
    case "balanced":
      return areaWeight * (1 + Math.min(chroma, 0.35) * 2.2);
    case "vibrant":
      return areaWeight * Math.pow(0.12 + Math.min(chroma, 0.4) * 5.2, 2.2);
    case "muted": {
      const midToneBoost = lab.L > 0.16 && lab.L < 0.88 ? 1.5 : 0.4;
      return areaWeight * (1 / (1 + Math.pow(chroma * 8, 2))) * midToneBoost;
    }
    case "light":
      return areaWeight * Math.pow(Math.max(0.04, lab.L), 3.4);
    case "dark":
      return areaWeight * Math.pow(Math.max(0.04, 1 - lab.L), 3.4);
  }
}

function scoreCluster(
  centroid: Oklab,
  areaWeight: number,
  mode: ExtractionMode
): number {
  const chroma = Math.hypot(centroid.a, centroid.b);
  switch (mode) {
    case "dominant":
      return areaWeight;
    case "balanced":
      return areaWeight * (1 + Math.min(chroma, 0.35) * 1.8);
    case "vibrant":
      return Math.pow(0.08 + chroma, 2.2) * Math.sqrt(areaWeight);
    case "muted": {
      const midBoost = centroid.L > 0.18 && centroid.L < 0.88 ? 1.4 : 0.5;
      return (1 / (1 + Math.pow(chroma * 7, 2))) * Math.sqrt(areaWeight) * midBoost;
    }
    case "light":
      return Math.pow(Math.max(0.05, centroid.L), 3.2) * Math.sqrt(areaWeight);
    case "dark":
      return Math.pow(Math.max(0.05, 1 - centroid.L), 3.2) * Math.sqrt(areaWeight);
  }
}

function isNearWhite(lab: Oklab, chroma: number): boolean {
  return lab.L > 0.94 && chroma < 0.035;
}

function isNearBlack(lab: Oklab, chroma: number): boolean {
  return lab.L < 0.14 && chroma < 0.035;
}

/**
 * Deterministic perceptual palette extraction using OKLab clustering.
 */
export function extractPalette(
  imageData: ImageDataLike,
  options: ExtractionOptions = {}
): ExtractedSwatch[] {
  const count = Math.max(1, Math.min(12, Math.round(options.count ?? 5)));
  const mode: ExtractionMode = options.mode ?? "balanced";
  const ignoreTransparent = options.ignoreTransparent ?? true;
  const excludeNearWhite = options.excludeNearWhite ?? false;
  const excludeNearBlack = options.excludeNearBlack ?? false;
  const lockedColors = options.lockedColors ?? [];

  const { width, height, data } = imageData;
  if (width <= 0 || height <= 0 || data.length < 4) return [];

  const rx = options.region ? Math.max(0, Math.floor(options.region.x)) : 0;
  const ry = options.region ? Math.max(0, Math.floor(options.region.y)) : 0;
  const rw = options.region
    ? Math.max(1, Math.min(width - rx, Math.floor(options.region.width)))
    : width;
  const rh = options.region
    ? Math.max(1, Math.min(height - ry, Math.floor(options.region.height)))
    : height;

  const maxSamples = 14400;
  const totalRegionPixels = rw * rh;
  const stride = Math.max(1, Math.floor(Math.sqrt(totalRegionPixels / maxSamples)));

  const bucketMap = new Map<number, ColorBucket>();
  const fallbackBucketMap = new Map<number, ColorBucket>();
  let totalAreaWeight = 0;
  let fallbackTotalArea = 0;

  for (let py = ry; py < ry + rh; py += stride) {
    for (let px = rx; px < rx + rw; px += stride) {
      const idx = (py * width + px) * 4;
      const a = data[idx + 3];
      if (ignoreTransparent && a < 128) continue;

      const r = data[idx];
      const g = data[idx + 1];
      const b = data[idx + 2];
      // Quantize to 5-bit per channel for fast deterministic bucketing
      const key = ((r >> 3) << 10) | ((g >> 3) << 5) | (b >> 3);

      const lab = rgbToOklab({ r, g, b });
      const chroma = Math.hypot(lab.a, lab.b);

      fallbackTotalArea += 1;
      const existingFallback = fallbackBucketMap.get(key);
      if (existingFallback) {
        existingFallback.areaWeight += 1;
        existingFallback.modeWeight += computeModeWeight(lab, chroma, 1, mode);
      } else {
        fallbackBucketMap.set(key, {
          r,
          g,
          b,
          lab,
          chroma,
          areaWeight: 1,
          modeWeight: computeModeWeight(lab, chroma, 1, mode),
          sampleX: px,
          sampleY: py,
        });
      }

      if (excludeNearWhite && isNearWhite(lab, chroma)) continue;
      if (excludeNearBlack && isNearBlack(lab, chroma)) continue;

      totalAreaWeight += 1;
      const existing = bucketMap.get(key);
      if (existing) {
        existing.areaWeight += 1;
        existing.modeWeight += computeModeWeight(lab, chroma, 1, mode);
      } else {
        bucketMap.set(key, {
          r,
          g,
          b,
          lab,
          chroma,
          areaWeight: 1,
          modeWeight: computeModeWeight(lab, chroma, 1, mode),
          sampleX: px,
          sampleY: py,
        });
      }
    }
  }

  const activeMap = bucketMap.size > 0 ? bucketMap : fallbackBucketMap;
  const activeTotalArea = bucketMap.size > 0 ? totalAreaWeight : fallbackTotalArea;

  if (activeMap.size === 0 || activeTotalArea === 0) {
    return [];
  }

  const buckets = Array.from(activeMap.values()).sort((a, b) => {
    if (b.modeWeight !== a.modeWeight) return b.modeWeight - a.modeWeight;
    return (a.r << 16 | a.g << 8 | a.b) - (b.r << 16 | b.g << 8 | b.b);
  });

  // If image has fewer unique buckets than requested count, return them directly
  if (buckets.length <= count) {
    const lockedLabs = lockedColors.map((c) => rgbToOklab(c));
    return buckets
      .filter((b) => lockedLabs.every((l) => oklabDistance(b.lab, l) > 0.03))
      .slice(0, count)
      .map((bucket, idx) => ({
        id: `swatch-${idx}-${rgbToHex(bucket)}`,
        rgb: { r: bucket.r, g: bucket.g, b: bucket.b, a: 1 },
        hex: rgbToHex(bucket),
        percentage: Math.round((bucket.areaWeight / activeTotalArea) * 1000) / 10,
        locked: false,
        isExactMatch: true,
        samplePoint: { x: bucket.sampleX, y: bucket.sampleY },
      }));
  }

  // Deterministic K-Means++ initialization in OKLab space
  const k = Math.min(buckets.length, Math.max(count * 3, 18));
  const centroids: Oklab[] = [{ ...buckets[0].lab }];
  const minDistSq = new Float64Array(buckets.length).fill(Infinity);

  for (let c = 1; c < k; c++) {
    const last = centroids[c - 1];
    let bestIdx = 0;
    let bestScore = -1;

    for (let i = 0; i < buckets.length; i++) {
      const d = oklabDistance(buckets[i].lab, last);
      const dSq = d * d;
      if (dSq < minDistSq[i]) minDistSq[i] = dSq;
      const weightedDist = minDistSq[i] * buckets[i].modeWeight;
      if (weightedDist > bestScore) {
        bestScore = weightedDist;
        bestIdx = i;
      }
    }
    centroids.push({ ...buckets[bestIdx].lab });
  }

  const assignments = new Int32Array(buckets.length);

  // 10 iterations of weighted K-Means in OKLab
  for (let iter = 0; iter < 10; iter++) {
    let changed = false;
    for (let i = 0; i < buckets.length; i++) {
      const lab = buckets[i].lab;
      let bestC = 0;
      let bestD = Infinity;
      for (let c = 0; c < centroids.length; c++) {
        const d = oklabDistance(lab, centroids[c]);
        if (d < bestD) {
          bestD = d;
          bestC = c;
        }
      }
      if (assignments[i] !== bestC) {
        assignments[i] = bestC;
        changed = true;
      }
    }

    const sumL = new Float64Array(centroids.length);
    const sumA = new Float64Array(centroids.length);
    const sumB = new Float64Array(centroids.length);
    const sumW = new Float64Array(centroids.length);

    for (let i = 0; i < buckets.length; i++) {
      const c = assignments[i];
      const w = buckets[i].modeWeight;
      sumL[c] += buckets[i].lab.L * w;
      sumA[c] += buckets[i].lab.a * w;
      sumB[c] += buckets[i].lab.b * w;
      sumW[c] += w;
    }

    for (let c = 0; c < centroids.length; c++) {
      if (sumW[c] > 0) {
        centroids[c] = {
          L: sumL[c] / sumW[c],
          a: sumA[c] / sumW[c],
          b: sumB[c] / sumW[c],
        };
      }
    }

    if (!changed) break;
  }

  // Aggregate clusters and find closest representative sampled pixel per cluster
  interface ClusterSummary {
    centroid: Oklab;
    areaWeight: number;
    score: number;
    representative: ColorBucket;
    repDistance: number;
  }

  const clusterMap = new Map<number, { areaWeight: number; buckets: ColorBucket[] }>();
  for (let i = 0; i < buckets.length; i++) {
    const c = assignments[i];
    const entry = clusterMap.get(c);
    if (entry) {
      entry.areaWeight += buckets[i].areaWeight;
      entry.buckets.push(buckets[i]);
    } else {
      clusterMap.set(c, { areaWeight: buckets[i].areaWeight, buckets: [buckets[i]] });
    }
  }

  const candidates: ClusterSummary[] = [];
  for (const [c, entry] of clusterMap.entries()) {
    const centroid = centroids[c];
    let rep = entry.buckets[0];
    let repDist = oklabDistance(rep.lab, centroid);
    for (let i = 1; i < entry.buckets.length; i++) {
      const d = oklabDistance(entry.buckets[i].lab, centroid);
      if (d < repDist) {
        repDist = d;
        rep = entry.buckets[i];
      }
    }
    candidates.push({
      centroid,
      areaWeight: entry.areaWeight,
      score: scoreCluster(centroid, entry.areaWeight, mode),
      representative: rep,
      repDistance: repDist,
    });
  }

  candidates.sort((a, b) => b.score - a.score);

  const lockedLabs = lockedColors.map((c) => rgbToOklab(c));
  const selected: ClusterSummary[] = [];
  const thresholds = [0.085, 0.05, 0.025, 0];

  for (const minDist of thresholds) {
    if (selected.length >= count) break;
    for (const cand of candidates) {
      if (selected.length >= count) break;
      if (selected.includes(cand)) continue;
      const tooCloseToSelected = selected.some(
        (s) => oklabDistance(s.centroid, cand.centroid) < minDist
      );
      if (tooCloseToSelected) continue;
      const tooCloseToLocked = lockedLabs.some(
        (l) => oklabDistance(l, cand.centroid) < Math.max(0.03, minDist * 0.8)
      );
      if (tooCloseToLocked) continue;
      selected.push(cand);
    }
  }

  return selected.map((cluster, idx) => {
    const rep = cluster.representative;
    const hex = rgbToHex(rep);
    return {
      id: `swatch-${idx}-${hex}`,
      rgb: { r: rep.r, g: rep.g, b: rep.b, a: 1 },
      hex,
      percentage: Math.round((cluster.areaWeight / activeTotalArea) * 1000) / 10,
      locked: false,
      isExactMatch: cluster.repDistance < 0.012,
      samplePoint: { x: rep.sampleX, y: rep.sampleY },
    };
  });
}
