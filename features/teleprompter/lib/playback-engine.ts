import type { AspectRatioPreset } from "./types.ts";

export function computeScrollStep(params: {
  deltaMs: number;
  speedPxPerSec: number;
  currentOffset: number;
  maxOffset: number;
}): { nextOffset: number; reachedEnd: boolean } {
  const { deltaMs, speedPxPerSec, currentOffset, maxOffset } = params;
  if (maxOffset <= 0) return { nextOffset: 0, reachedEnd: true };
  const dt = Math.max(0, Math.min(200, deltaMs)) / 1000;
  const next = currentOffset + Math.max(4, speedPxPerSec) * dt;
  if (next >= maxOffset) {
    return { nextOffset: maxOffset, reachedEnd: true };
  }
  return { nextOffset: next, reachedEnd: false };
}

export function computeTimedScrollSpeed(
  totalScrollDistancePx: number,
  targetDurationSec: number
): number {
  const dist = Math.max(0, totalScrollDistancePx);
  const secs = Math.max(5, targetDurationSec);
  return Math.max(12, Math.min(300, dist / secs));
}

export function mirrorTransformCss(
  mirrorH: boolean,
  mirrorV: boolean
): string | undefined {
  if (!mirrorH && !mirrorV) return undefined;
  return `scale(${mirrorH ? -1 : 1}, ${mirrorV ? -1 : 1})`;
}

export function aspectDimensions(ratio: AspectRatioPreset): {
  width: number;
  height: number;
} {
  switch (ratio) {
    case "16:9":
      return { width: 1280, height: 720 };
    case "9:16":
      return { width: 720, height: 1280 };
    case "1:1":
      return { width: 720, height: 720 };
    case "4:5":
      return { width: 720, height: 900 };
  }
}

export function detectSupportedVideoMime(): {
  mimeType: string;
  extension: "webm" | "mp4";
} {
  if (
    typeof MediaRecorder === "undefined" ||
    typeof MediaRecorder.isTypeSupported !== "function"
  ) {
    return { mimeType: "video/webm", extension: "webm" };
  }
  const candidates: Array<{ mime: string; ext: "webm" | "mp4" }> = [
    { mime: "video/webm;codecs=vp9,opus", ext: "webm" },
    { mime: "video/webm;codecs=vp8,opus", ext: "webm" },
    { mime: "video/webm", ext: "webm" },
    { mime: "video/mp4", ext: "mp4" },
  ];
  for (const c of candidates) {
    if (MediaRecorder.isTypeSupported(c.mime)) {
      return { mimeType: c.mime, extension: c.ext };
    }
  }
  return { mimeType: "", extension: "webm" };
}
