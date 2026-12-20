import type { AspectRatioPreset, ResolutionPreset } from "./types.ts";

/**
 * Parses timestamps in formats:
 * - SS / SS.mmm (e.g. "15", "15.5")
 * - MM:SS / MM:SS.mmm (e.g. "00:15", "01:23.500")
 * - HH:MM:SS / HH:MM:SS.mmm (e.g. "00:01:23.500")
 * Returns seconds or null if invalid.
 */
export function parseTimestamp(input: string): number | null {
  const trimmed = input.trim();
  if (!trimmed) return null;

  const parts = trimmed.split(":");
  if (parts.length > 3) return null;

  let hours = 0;
  let minutes = 0;
  let seconds = 0;

  if (parts.length === 1) {
    if (!/^\d+(\.\d+)?$/.test(parts[0])) return null;
    seconds = Number(parts[0]);
  } else if (parts.length === 2) {
    if (!/^\d+$/.test(parts[0]) || !/^\d+(\.\d+)?$/.test(parts[1])) return null;
    minutes = Number(parts[0]);
    seconds = Number(parts[1]);
    if (seconds >= 60) return null;
  } else {
    if (
      !/^\d+$/.test(parts[0]) ||
      !/^\d+$/.test(parts[1]) ||
      !/^\d+(\.\d+)?$/.test(parts[2])
    ) {
      return null;
    }
    hours = Number(parts[0]);
    minutes = Number(parts[1]);
    seconds = Number(parts[2]);
    if (minutes >= 60 || seconds >= 60) return null;
  }

  const total = hours * 3600 + minutes * 60 + seconds;
  return Number.isFinite(total) && total >= 0 ? total : null;
}

export function formatTimestamp(seconds: number, includeMs = false): string {
  const safe = Number.isFinite(seconds) && seconds > 0 ? seconds : 0;
  const totalMs = Math.round(safe * 1000);
  const hours = Math.floor(totalMs / 3_600_000);
  const minutes = Math.floor((totalMs % 3_600_000) / 60_000);
  const secs = Math.floor((totalMs % 60_000) / 1000);
  const ms = totalMs % 1000;

  const pad2 = (n: number) => String(n).padStart(2, "0");
  const pad3 = (n: number) => String(n).padStart(3, "0");

  const base =
    hours > 0
      ? `${pad2(hours)}:${pad2(minutes)}:${pad2(secs)}`
      : `${pad2(minutes)}:${pad2(secs)}`;
  return includeMs ? `${base}.${pad3(ms)}` : base;
}

export function formatTimestampFilename(seconds: number): string {
  const safe = Number.isFinite(seconds) && seconds > 0 ? seconds : 0;
  const totalMs = Math.round(safe * 1000);
  const hours = Math.floor(totalMs / 3_600_000);
  const minutes = Math.floor((totalMs % 3_600_000) / 60_000);
  const secs = Math.floor((totalMs % 60_000) / 1000);
  const ms = totalMs % 1000;

  const pad2 = (n: number) => String(n).padStart(2, "0");
  const pad3 = (n: number) => String(n).padStart(3, "0");
  return `${pad2(hours)}-${pad2(minutes)}-${pad2(secs)}-${pad3(ms)}`;
}

export function formatBytes(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes <= 0) return "0 B";
  const units = ["B", "KB", "MB", "GB"];
  const idx = Math.min(units.length - 1, Math.floor(Math.log(bytes) / Math.log(1024)));
  const value = bytes / Math.pow(1024, idx);
  return `${value >= 100 || idx === 0 ? value.toFixed(0) : value.toFixed(1)} ${units[idx]}`;
}

export function computeClipOutputDuration(
  inPoint: number,
  outPoint: number,
  speed: number
): number {
  const raw = Math.max(0, outPoint - inPoint);
  const safeSpeed = Number.isFinite(speed) && speed > 0 ? speed : 1;
  return raw / safeSpeed;
}

export function parseAspectRatio(
  preset: AspectRatioPreset,
  sourceWidth: number,
  sourceHeight: number,
  customWidth: number,
  customHeight: number
): number {
  switch (preset) {
    case "16:9":
      return 16 / 9;
    case "9:16":
      return 9 / 16;
    case "1:1":
      return 1;
    case "4:5":
      return 4 / 5;
    case "4:3":
      return 4 / 3;
    case "21:9":
      return 21 / 9;
    case "custom":
      return customWidth > 0 && customHeight > 0 ? customWidth / customHeight : 16 / 9;
    case "original":
    default:
      return sourceWidth > 0 && sourceHeight > 0 ? sourceWidth / sourceHeight : 16 / 9;
  }
}

export function resolveOutputDimensions(options: {
  sourceWidth: number;
  sourceHeight: number;
  aspectRatio: AspectRatioPreset;
  resolutionPreset: ResolutionPreset;
  customWidth: number;
  customHeight: number;
  allowUpscale?: boolean;
}): { width: number; height: number } {
  const srcW = Math.max(2, options.sourceWidth || 1280);
  const srcH = Math.max(2, options.sourceHeight || 720);

  if (options.resolutionPreset === "custom") {
    const w = makeEven(Math.max(16, options.customWidth || srcW));
    const h = makeEven(Math.max(16, options.customHeight || srcH));
    return { width: w, height: h };
  }

  const ratio = parseAspectRatio(
    options.aspectRatio,
    srcW,
    srcH,
    options.customWidth,
    options.customHeight
  );

  const presetShortEdge: Record<
    Exclude<ResolutionPreset, "original" | "custom">,
    number
  > = {
    "2160p": 2160,
    "1440p": 1440,
    "1080p": 1080,
    "720p": 720,
    "480p": 480,
    "360p": 360,
  };

  let targetShort =
    options.resolutionPreset === "original"
      ? Math.min(srcW, srcH)
      : presetShortEdge[options.resolutionPreset];

  if (!options.allowUpscale && options.resolutionPreset !== "original") {
    targetShort = Math.min(targetShort, Math.min(srcW, srcH));
  }

  let width: number;
  let height: number;
  if (ratio >= 1) {
    height = targetShort;
    width = Math.round(height * ratio);
  } else {
    width = targetShort;
    height = Math.round(width / ratio);
  }

  return {
    width: makeEven(Math.max(16, width)),
    height: makeEven(Math.max(16, height)),
  };
}

export function makeEven(n: number): number {
  const rounded = Math.round(n);
  return rounded % 2 === 0 ? rounded : rounded + 1;
}

export function estimateTargetVideoBitrateKbps(options: {
  targetSizeMb: number;
  durationSeconds: number;
  audioBitrateKbps: number;
  includeAudio: boolean;
  overheadRatio?: number;
}): { videoBitrateKbps: number; warning?: string } {
  const duration = Math.max(0.5, options.durationSeconds);
  const overhead = options.overheadRatio ?? 0.94;
  const totalBits = options.targetSizeMb * 8 * 1024 * 1024 * overhead;
  const totalKbps = totalBits / 1000 / duration;
  const audioKbps = options.includeAudio ? options.audioBitrateKbps : 0;
  const rawVideoKbps = Math.floor(totalKbps - audioKbps);

  if (rawVideoKbps < 120) {
    return {
      videoBitrateKbps: 120,
      warning:
        "Target file size is very small for this duration; visual quality will be heavily reduced.",
    };
  }
  return { videoBitrateKbps: Math.min(20_000, rawVideoKbps) };
}

export function estimateOutputSizeBytes(options: {
  durationSeconds: number;
  videoBitrateKbps: number;
  audioBitrateKbps: number;
  includeAudio: boolean;
}): number {
  const totalKbps =
    options.videoBitrateKbps + (options.includeAudio ? options.audioBitrateKbps : 0);
  return Math.round((totalKbps * 1000 * Math.max(0, options.durationSeconds)) / 8);
}

export function sanitizeFilename(name: string, fallback = "video-studio-export"): string {
  const cleaned = name
    .replace(/[<>:"/\\|?*\x00-\x1f]/g, "-")
    .replace(/\s+/g, "-")
    .replace(/-+/g, "-")
    .replace(/^-|-$/g, "")
    .slice(0, 120);
  return cleaned || fallback;
}
