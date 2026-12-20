import { makeEven } from "./time.ts";
import type {
  CanvasBackgroundMode,
  CanvasFitMode,
  CropRect,
  ExportSettings,
  OutputFormat,
  TransformSettings,
  VideoAdjustments,
} from "./types.ts";

export function buildAtempoChain(speed: number): string {
  const clamped = Math.max(0.25, Math.min(4, speed));
  if (Math.abs(clamped - 1) < 0.001) return "";
  const parts: string[] = [];
  let remaining = clamped;
  while (remaining > 2.0 + 1e-6) {
    parts.push("atempo=2.0");
    remaining /= 2.0;
  }
  while (remaining < 0.5 - 1e-6) {
    parts.push("atempo=0.5");
    remaining /= 0.5;
  }
  parts.push(`atempo=${remaining.toFixed(4)}`);
  return parts.join(",");
}

export function normalizeHexForFfmpeg(color: string, fallback = "0x151515"): string {
  const match = color.trim().match(/^#([0-9a-fA-F]{6})$/);
  return match ? `0x${match[1]}` : fallback;
}

export function buildSingleClipVideoFilter(options: {
  sourceWidth: number;
  sourceHeight: number;
  targetWidth: number;
  targetHeight: number;
  fitMode: CanvasFitMode;
  backgroundMode: CanvasBackgroundMode;
  backgroundColor: string;
  transform: TransformSettings;
  adjustments: VideoAdjustments;
  speed: number;
  fps?: number | null;
}): string {
  const filters: string[] = [];
  const srcW = Math.max(2, options.sourceWidth);
  const srcH = Math.max(2, options.sourceHeight);

  if (options.transform.crop) {
    const c: CropRect = options.transform.crop;
    const cw = makeEven(Math.max(16, Math.round(c.width * srcW)));
    const ch = makeEven(Math.max(16, Math.round(c.height * srcH)));
    const cx = Math.max(0, Math.min(srcW - cw, Math.round(c.x * srcW)));
    const cy = Math.max(0, Math.min(srcH - ch, Math.round(c.y * srcH)));
    filters.push(`crop=${cw}:${ch}:${cx}:${cy}`);
  }

  if (options.transform.rotation === 90) filters.push("transpose=1");
  else if (options.transform.rotation === 180) filters.push("transpose=1,transpose=1");
  else if (options.transform.rotation === 270) filters.push("transpose=2");

  if (options.transform.flipH) filters.push("hflip");
  if (options.transform.flipV) filters.push("vflip");

  const { brightness, contrast, saturation, grayscale } = options.adjustments;
  const effectiveSat = grayscale ? 0 : saturation;
  if (
    Math.abs(brightness) > 0.001 ||
    Math.abs(contrast - 1) > 0.001 ||
    Math.abs(effectiveSat - 1) > 0.001
  ) {
    filters.push(
      `eq=brightness=${brightness.toFixed(3)}:contrast=${contrast.toFixed(3)}:saturation=${effectiveSat.toFixed(3)}`
    );
  }

  if (Math.abs(options.speed - 1) > 0.001) {
    filters.push(`setpts=PTS/${options.speed.toFixed(4)}`);
  }

  if (options.fps && options.fps > 0) {
    filters.push(`fps=${options.fps}`);
  }

  const tw = makeEven(options.targetWidth);
  const th = makeEven(options.targetHeight);

  if (options.fitMode === "stretch") {
    filters.push(`scale=${tw}:${th}`);
  } else if (options.fitMode === "fill") {
    filters.push(
      `scale=${tw}:${th}:force_original_aspect_ratio=increase,crop=${tw}:${th}`
    );
  } else {
    // Fit with padding
    if (options.backgroundMode === "blur") {
      // Handled via filter_complex when blur is requested; fallback to dark pad in linear chain
      const pre = filters.length ? `${filters.join(",")},` : "";
      return `[0:v]${pre}split=2[bg][fg];[bg]scale=${tw}:${th}:force_original_aspect_ratio=increase,crop=${tw}:${th},boxblur=20:5[bgb];[fg]scale=${tw}:${th}:force_original_aspect_ratio=decrease[fgscaled];[bgb][fgscaled]overlay=(W-w)/2:(H-h)/2`;
    }
    const padColor =
      options.backgroundMode === "white"
        ? "0xffffff"
        : options.backgroundMode === "custom"
          ? normalizeHexForFfmpeg(options.backgroundColor)
          : "0x000000";
    filters.push(
      `scale=${tw}:${th}:force_original_aspect_ratio=decrease,pad=${tw}:${th}:(ow-iw)/2:(oh-ih)/2:color=${padColor}`
    );
  }

  return filters.join(",");
}

export function buildCodecArgs(settings: ExportSettings, hasAudio: boolean): string[] {
  const args: string[] = [];
  const format: OutputFormat = settings.format;

  if (format === "mp4") {
    const vCodec = settings.videoCodec === "auto" ? "libx264" : settings.videoCodec;
    args.push("-c:v", vCodec, "-preset", "veryfast", "-pix_fmt", "yuv420p");

    if (settings.videoBitrateKbps) {
      args.push(
        "-b:v",
        `${settings.videoBitrateKbps}k`,
        "-maxrate",
        `${Math.round(settings.videoBitrateKbps * 1.25)}k`,
        "-bufsize",
        `${settings.videoBitrateKbps * 2}k`
      );
    } else {
      const crf =
        settings.crf !== null
          ? settings.crf
          : settings.qualityPreset === "high"
            ? 20
            : settings.qualityPreset === "small"
              ? 30
              : 24;
      args.push("-crf", String(crf));
    }

    if (hasAudio && settings.includeAudio) {
      const aCodec = settings.audioCodec === "auto" ? "aac" : settings.audioCodec;
      args.push("-c:a", aCodec, "-b:a", `${settings.audioBitrateKbps}k`);
    } else {
      args.push("-an");
    }
    args.push("-movflags", "+faststart");
  } else if (format === "webm") {
    const vCodec = settings.videoCodec === "auto" ? "libvpx" : settings.videoCodec;
    args.push("-c:v", vCodec);
    if (settings.videoBitrateKbps) {
      args.push("-b:v", `${settings.videoBitrateKbps}k`);
    } else {
      const crf =
        settings.crf !== null
          ? settings.crf
          : settings.qualityPreset === "high"
            ? 24
            : settings.qualityPreset === "small"
              ? 36
              : 30;
      args.push(
        "-crf",
        String(crf),
        "-b:v",
        settings.qualityPreset === "high"
          ? "2000k"
          : settings.qualityPreset === "small"
            ? "600k"
            : "1200k"
      );
    }
    if (vCodec === "libvpx-vp9") {
      args.push("-deadline", "realtime", "-cpu-used", "4");
    } else {
      args.push("-deadline", "realtime", "-cpu-used", "5");
    }

    if (hasAudio && settings.includeAudio) {
      const aCodec = settings.audioCodec === "auto" ? "libopus" : settings.audioCodec;
      args.push("-c:a", aCodec, "-b:a", `${settings.audioBitrateKbps}k`);
    } else {
      args.push("-an");
    }
  }

  return args;
}

export function buildExtractAudioArgs(options: {
  inputName: string;
  outputName: string;
  format: "mp3" | "wav" | "aac" | "m4a" | "ogg" | "flac";
  startTime?: number;
  endTime?: number;
  bitrateKbps?: number;
  sampleRate?: number;
  channels?: 1 | 2;
}): string[] {
  const args: string[] = [];
  if (options.startTime !== undefined && options.startTime > 0) {
    args.push("-ss", options.startTime.toFixed(3));
  }
  args.push("-i", options.inputName);
  if (options.endTime !== undefined && options.endTime > (options.startTime ?? 0)) {
    const dur = options.endTime - (options.startTime ?? 0);
    args.push("-t", dur.toFixed(3));
  }
  args.push("-vn");

  const br = `${options.bitrateKbps ?? 192}k`;
  switch (options.format) {
    case "mp3":
      args.push("-c:a", "libmp3lame", "-b:a", br);
      break;
    case "wav":
      args.push("-c:a", "pcm_s16le");
      break;
    case "aac":
    case "m4a":
      args.push("-c:a", "aac", "-b:a", br);
      break;
    case "ogg":
      args.push("-c:a", "libopus", "-b:a", br);
      break;
    case "flac":
      args.push("-c:a", "flac");
      break;
  }

  if (options.sampleRate) {
    args.push("-ar", String(options.sampleRate));
  }
  if (options.channels) {
    args.push("-ac", String(options.channels));
  }
  args.push(options.outputName);
  return args;
}

export function buildGifArgs(options: {
  inputName: string;
  outputName: string;
  startTime?: number;
  endTime?: number;
  width: number;
  fps: number;
  speed: number;
  loop: boolean;
  crop?: CropRect | null;
  sourceWidth: number;
  sourceHeight: number;
}): string[] {
  const args: string[] = [];
  if (options.startTime !== undefined && options.startTime > 0) {
    args.push("-ss", options.startTime.toFixed(3));
  }
  args.push("-i", options.inputName);
  if (options.endTime !== undefined && options.endTime > (options.startTime ?? 0)) {
    const dur = options.endTime - (options.startTime ?? 0);
    args.push("-t", dur.toFixed(3));
  }

  const chain: string[] = [];
  if (options.crop) {
    const cw = makeEven(
      Math.max(16, Math.round(options.crop.width * options.sourceWidth))
    );
    const ch = makeEven(
      Math.max(16, Math.round(options.crop.height * options.sourceHeight))
    );
    const cx = Math.max(0, Math.round(options.crop.x * options.sourceWidth));
    const cy = Math.max(0, Math.round(options.crop.y * options.sourceHeight));
    chain.push(`crop=${cw}:${ch}:${cx}:${cy}`);
  }
  if (Math.abs(options.speed - 1) > 0.001) {
    chain.push(`setpts=PTS/${options.speed.toFixed(4)}`);
  }
  chain.push(`fps=${Math.max(1, Math.min(30, options.fps))}`);
  chain.push(`scale=${makeEven(Math.max(64, options.width))}:-1:flags=lanczos`);

  const vf = `${chain.join(",")},split[s0][s1];[s0]palettegen=stats_mode=diff[p];[s1][p]paletteuse=dither=bayer:bayer_scale=5`;
  args.push("-vf", vf, "-loop", options.loop ? "0" : "-1", options.outputName);
  return args;
}
