import { OUTPUT_FORMAT_INFO, validateCodecContainerPair } from "./capabilities.ts";
import {
  buildAtempoChain,
  buildCodecArgs,
  buildExtractAudioArgs,
  buildGifArgs,
  buildSingleClipVideoFilter,
} from "./ffmpeg-args.ts";
import { videoRuntimeClient } from "./ffmpeg-client.ts";
import { serializeSrt } from "./subtitles.ts";
import {
  computeClipOutputDuration,
  estimateTargetVideoBitrateKbps,
  formatTimestampFilename,
  resolveOutputDimensions,
  sanitizeFilename,
} from "./time.ts";
import { getProjectDuration } from "./timeline-model.ts";
import type {
  ExportResult,
  ExportStage,
  MediaAsset,
  OverlayItem,
  TimelineProject,
} from "./types.ts";

export interface ExportCallbacks {
  onStage?: (stage: ExportStage) => void;
  onProgress?: (progress: number | null) => void;
  signal?: AbortSignal;
}

function getExtension(name: string, fallback = "mp4"): string {
  const ext = name.split(".").pop()?.toLowerCase();
  return ext && /^[a-z0-9]+$/.test(ext) ? ext : fallback;
}

async function renderOverlayToPng(
  overlay: OverlayItem,
  canvasWidth: number,
  canvasHeight: number,
  assetsMap: Map<string, MediaAsset>
): Promise<Uint8Array | null> {
  if (typeof document === "undefined") return null;

  const canvas = document.createElement("canvas");
  canvas.width = canvasWidth;
  canvas.height = canvasHeight;
  const ctx = canvas.getContext("2d");
  if (!ctx) return null;

  try {
    ctx.save();
    ctx.globalAlpha = Math.max(0, Math.min(1, overlay.opacity));
    const cx = overlay.x * canvasWidth;
    const cy = overlay.y * canvasHeight;
    ctx.translate(cx, cy);
    ctx.rotate((overlay.rotation * Math.PI) / 180);

    if (overlay.kind === "text") {
      const scaledFontSize = Math.max(
        12,
        Math.round((overlay.fontSize / 720) * canvasHeight)
      );
      ctx.font = `${overlay.fontWeight} ${scaledFontSize}px ${overlay.fontFamily}`;
      ctx.textAlign = overlay.align;
      ctx.textBaseline = "middle";

      const lines = (overlay.text || "").split("\n");
      const lineHeight = scaledFontSize * 1.25;
      const maxLineWidth = Math.max(...lines.map((l) => ctx.measureText(l).width), 20);
      const totalHeight = lines.length * lineHeight;
      const pad = Math.round((overlay.padding / 720) * canvasHeight);

      if (overlay.bgColor && overlay.bgColor !== "transparent") {
        ctx.fillStyle = overlay.bgColor;
        const boxX =
          overlay.align === "left"
            ? -pad
            : overlay.align === "right"
              ? -maxLineWidth - pad
              : -maxLineWidth / 2 - pad;
        ctx.beginPath();
        ctx.roundRect(
          boxX,
          -totalHeight / 2 - pad,
          maxLineWidth + pad * 2,
          totalHeight + pad * 2,
          10
        );
        ctx.fill();
      }

      ctx.fillStyle = overlay.color;
      lines.forEach((line, idx) => {
        const yOffset = (idx - (lines.length - 1) / 2) * lineHeight;
        ctx.fillText(line, 0, yOffset);
      });
    } else if (overlay.kind === "image" && overlay.assetId) {
      const imgAsset = assetsMap.get(overlay.assetId);
      if (imgAsset?.objectUrl) {
        const img = await new Promise<HTMLImageElement>((resolve, reject) => {
          const el = new Image();
          el.onload = () => resolve(el);
          el.onerror = () => reject(new Error("Overlay image load failed."));
          el.src = imgAsset.objectUrl!;
        });
        const targetW = Math.max(24, overlay.scale * canvasWidth);
        const ratio = img.naturalHeight / Math.max(1, img.naturalWidth);
        const targetH = targetW * ratio;
        ctx.drawImage(img, -targetW / 2, -targetH / 2, targetW, targetH);
      }
    }

    ctx.restore();
    const blob = await new Promise<Blob | null>((resolve) =>
      canvas.toBlob(resolve, "image/png")
    );
    if (!blob) return null;
    return new Uint8Array(await blob.arrayBuffer());
  } finally {
    canvas.width = 0;
    canvas.height = 0;
  }
}

function mapStage(stage: string): ExportStage {
  switch (stage) {
    case "preparing":
      return "preparing";
    case "resolving":
      return "resolving";
    case "processing-video":
      return "processing-video";
    case "processing-audio":
      return "processing-audio";
    case "encoding":
      return "encoding";
    case "finalizing":
      return "finalizing";
    default:
      return "encoding";
  }
}

export async function exportProject(
  project: TimelineProject,
  assets: MediaAsset[],
  callbacks: ExportCallbacks = {}
): Promise<ExportResult> {
  const startedAt = performance.now();
  const assetsMap = new Map(assets.map((a) => [a.id, a]));
  const settings = project.exportSettings;
  const formatInfo = OUTPUT_FORMAT_INFO[settings.format];

  if (!formatInfo) {
    throw new Error(`Unsupported output format: ${settings.format}`);
  }

  const codecCheck = validateCodecContainerPair(
    settings.format,
    settings.videoCodec,
    settings.audioCodec
  );
  if (!codecCheck.valid) {
    throw new Error(codecCheck.reason ?? "Incompatible codec and container combination.");
  }

  if (project.videoClips.length === 0) {
    throw new Error("Add at least one video clip to the timeline before exporting.");
  }

  for (const clip of project.videoClips) {
    const asset = assetsMap.get(clip.assetId);
    if (!asset?.file) {
      throw new Error(
        "One or more source media files are missing. Relink media before exporting."
      );
    }
  }

  const totalDuration = getProjectDuration(project);
  if (totalDuration <= 0.05) {
    throw new Error("Output duration must be greater than 0.05 seconds.");
  }

  const firstAsset = assetsMap.get(project.videoClips[0].assetId)!;
  const dims = resolveOutputDimensions({
    sourceWidth: firstAsset.width || 1280,
    sourceHeight: firstAsset.height || 720,
    aspectRatio: project.canvas.aspectRatio,
    resolutionPreset: project.canvas.resolutionPreset,
    customWidth: project.canvas.customWidth,
    customHeight: project.canvas.customHeight,
  });

  const cleanBaseName = sanitizeFilename(settings.filename, "ramupod-video");
  const outputName = `output.${formatInfo.ext}`;
  const downloadFilename = `${cleanBaseName}.${formatInfo.ext}`;

  callbacks.onStage?.("preparing");

  // 1. Audio-only export
  if (formatInfo.kind === "audio") {
    const firstClip = project.videoClips[0];
    if (!firstAsset.hasAudio) {
      throw new Error("The selected video does not contain an audio track.");
    }
    const inputName = `in0.${getExtension(firstAsset.name, "mp4")}`;
    const args = buildExtractAudioArgs({
      inputName,
      outputName,
      format: settings.format as "mp3" | "wav" | "aac" | "m4a" | "ogg" | "flac",
      startTime: firstClip.inPoint,
      endTime: firstClip.outPoint,
      bitrateKbps: settings.audioBitrateKbps,
    });

    const blob = await videoRuntimeClient.runJob({
      inputs: [{ name: inputName, file: firstAsset.file! }],
      args,
      outputName,
      mimeType: formatInfo.mimeType,
      expectedDurationSeconds: totalDuration,
      signal: callbacks.signal,
      onProgress: (p, st) => {
        callbacks.onStage?.(mapStage(st));
        callbacks.onProgress?.(p);
      },
    });

    return {
      blob,
      filename: downloadFilename,
      mimeType: formatInfo.mimeType,
      sizeBytes: blob.size,
      durationSeconds: totalDuration,
      width: 0,
      height: 0,
      processingTimeMs: Math.round(performance.now() - startedAt),
      originalSizeBytes: firstAsset.sizeBytes,
    };
  }

  // 2. GIF export
  if (settings.format === "gif") {
    const firstClip = project.videoClips[0];
    const inputName = `in0.${getExtension(firstAsset.name, "mp4")}`;
    const gifWidth = Math.min(720, dims.width);
    const args = buildGifArgs({
      inputName,
      outputName,
      startTime: firstClip.inPoint,
      endTime: firstClip.outPoint,
      width: gifWidth,
      fps: settings.gifFps,
      speed: firstClip.speed,
      loop: settings.gifLoop,
      crop: firstClip.transform.crop,
      sourceWidth: firstAsset.width || 1280,
      sourceHeight: firstAsset.height || 720,
    });

    const blob = await videoRuntimeClient.runJob({
      inputs: [{ name: inputName, file: firstAsset.file! }],
      args,
      outputName,
      mimeType: formatInfo.mimeType,
      expectedDurationSeconds: totalDuration,
      signal: callbacks.signal,
      onProgress: (p, st) => {
        callbacks.onStage?.(mapStage(st));
        callbacks.onProgress?.(p);
      },
    });

    return {
      blob,
      filename: downloadFilename,
      mimeType: formatInfo.mimeType,
      sizeBytes: blob.size,
      durationSeconds: totalDuration,
      width: gifWidth,
      height: Math.round((dims.height / Math.max(1, dims.width)) * gifWidth),
      processingTimeMs: Math.round(performance.now() - startedAt),
      originalSizeBytes: firstAsset.sizeBytes,
    };
  }

  // 3. Fast stream-copy trim (single clip, no filters, no overlays, no audio mixing, matching container)
  const isSingleClip = project.videoClips.length === 1;
  const clip0 = project.videoClips[0];
  const hasTransform =
    clip0.transform.rotation !== 0 ||
    clip0.transform.flipH ||
    clip0.transform.flipV ||
    clip0.transform.crop !== null;
  const hasAdjustments =
    Math.abs(clip0.adjustments.brightness) > 0.001 ||
    Math.abs(clip0.adjustments.contrast - 1) > 0.001 ||
    Math.abs(clip0.adjustments.saturation - 1) > 0.001 ||
    clip0.adjustments.grayscale;
  const hasComplexFeatures =
    !isSingleClip ||
    hasTransform ||
    hasAdjustments ||
    Math.abs(clip0.speed - 1) > 0.001 ||
    Math.abs(clip0.volume - 1) > 0.001 ||
    clip0.muted ||
    !settings.includeAudio ||
    project.audioClips.length > 0 ||
    project.overlays.length > 0 ||
    (settings.burnSubtitles && project.subtitles.length > 0) ||
    project.canvas.aspectRatio !== "original" ||
    project.canvas.resolutionPreset !== "original" ||
    settings.targetSizeMb !== null ||
    settings.qualityPreset === "small";

  if (settings.fastTrim && !hasComplexFeatures) {
    const ext = getExtension(firstAsset.name, "mp4");
    const fastOut = `output.${ext}`;
    const inputName = `in0.${ext}`;
    const trimDur = Math.max(0.05, clip0.outPoint - clip0.inPoint);
    const args = [
      "-ss",
      clip0.inPoint.toFixed(3),
      "-i",
      inputName,
      "-t",
      trimDur.toFixed(3),
      "-c",
      "copy",
      "-avoid_negative_ts",
      "make_zero",
      fastOut,
    ];

    const blob = await videoRuntimeClient.runJob({
      inputs: [{ name: inputName, file: firstAsset.file! }],
      args,
      outputName: fastOut,
      mimeType: firstAsset.mimeType || formatInfo.mimeType,
      expectedDurationSeconds: trimDur,
      signal: callbacks.signal,
      onProgress: (p, st) => {
        callbacks.onStage?.(mapStage(st));
        callbacks.onProgress?.(p);
      },
    });

    return {
      blob,
      filename: `${cleanBaseName}.${ext}`,
      mimeType: firstAsset.mimeType || formatInfo.mimeType,
      sizeBytes: blob.size,
      durationSeconds: trimDur,
      width: firstAsset.width,
      height: firstAsset.height,
      processingTimeMs: Math.round(performance.now() - startedAt),
      originalSizeBytes: firstAsset.sizeBytes,
    };
  }

  // 4. Full timeline / re-encoding pipeline
  const effectiveSettings = { ...settings };
  if (settings.targetSizeMb && settings.targetSizeMb > 0) {
    const est = estimateTargetVideoBitrateKbps({
      targetSizeMb: settings.targetSizeMb,
      durationSeconds: totalDuration,
      audioBitrateKbps: settings.audioBitrateKbps,
      includeAudio: settings.includeAudio,
    });
    effectiveSettings.videoBitrateKbps = est.videoBitrateKbps;
  }

  const inputs: { name: string; file: Blob | Uint8Array }[] = [];
  const assetInputIndex = new Map<string, number>();

  const registerAssetInput = (asset: MediaAsset): number => {
    const existing = assetInputIndex.get(asset.id);
    if (existing !== undefined) return existing;
    const idx = inputs.length;
    const ext = getExtension(asset.name, "mp4");
    inputs.push({ name: `in${idx}.${ext}`, file: asset.file! });
    assetInputIndex.set(asset.id, idx);
    return idx;
  };

  // Single clip fast-path with full filter support
  if (isSingleClip && project.audioClips.length === 0) {
    const assetIdx = registerAssetInput(firstAsset);
    const inputName = inputs[assetIdx].name;
    const clip = project.videoClips[0];
    const trimDur = Math.max(0.05, clip.outPoint - clip.inPoint);
    const anyAudio = firstAsset.hasAudio && !clip.muted && settings.includeAudio;

    const filterComplexParts: string[] = [];
    const baseVf = buildSingleClipVideoFilter({
      sourceWidth: firstAsset.width || 1280,
      sourceHeight: firstAsset.height || 720,
      targetWidth: dims.width,
      targetHeight: dims.height,
      fitMode: project.canvas.fitMode,
      backgroundMode: project.canvas.backgroundMode,
      backgroundColor: project.canvas.backgroundColor,
      transform: clip.transform,
      adjustments: clip.adjustments,
      speed: clip.speed,
      fps: settings.fps,
    });

    let currentVideoLabel = "[0:v]";
    if (baseVf.startsWith("[0:v]")) {
      filterComplexParts.push(`${baseVf}[vbase]`);
      currentVideoLabel = "[vbase]";
    } else if (baseVf.length > 0) {
      filterComplexParts.push(`[0:v]${baseVf}[vbase]`);
      currentVideoLabel = "[vbase]";
    }

    // Overlays rendered to PNG
    for (let i = 0; i < project.overlays.length; i++) {
      const ov = project.overlays[i];
      const pngBytes = await renderOverlayToPng(ov, dims.width, dims.height, assetsMap);
      if (!pngBytes) continue;
      const ovIdx = inputs.length;
      inputs.push({ name: `ov${i}.png`, file: pngBytes });
      const nextLabel = `[vov${i}]`;
      const enableExpr =
        ov.startTime !== null && ov.endTime !== null
          ? `:enable='between(t,${ov.startTime.toFixed(2)},${ov.endTime.toFixed(2)})'`
          : "";
      filterComplexParts.push(
        `${currentVideoLabel}[${ovIdx}:v]overlay=0:0${enableExpr}${nextLabel}`
      );
      currentVideoLabel = nextLabel;
    }

    // Burned-in subtitles
    if (settings.burnSubtitles && project.subtitles.length > 0) {
      const srtText = serializeSrt(project.subtitles);
      const srtBytes = new TextEncoder().encode(srtText);
      inputs.push({ name: "subs.srt", file: srtBytes });
      const subLabel = "[vsub]";
      filterComplexParts.push(`${currentVideoLabel}subtitles=subs.srt${subLabel}`);
      currentVideoLabel = subLabel;
    }

    // Audio filter
    const audioFilters: string[] = [];
    if (anyAudio) {
      if (Math.abs(clip.speed - 1) > 0.001) {
        const atempo = buildAtempoChain(clip.speed);
        if (atempo) audioFilters.push(atempo);
      }
      if (Math.abs(clip.volume - 1) > 0.001) {
        audioFilters.push(`volume=${clip.volume.toFixed(2)}`);
      }
    }

    const args: string[] = [];
    if (clip.inPoint > 0) args.push("-ss", clip.inPoint.toFixed(3));
    args.push("-t", trimDur.toFixed(3), "-i", inputName);
    for (let i = 1; i < inputs.length; i++) {
      if (inputs[i].name.endsWith(".png")) {
        args.push("-i", inputs[i].name);
      }
    }

    if (filterComplexParts.length > 0) {
      args.push("-filter_complex", filterComplexParts.join(";"));
      args.push("-map", currentVideoLabel);
      if (anyAudio) {
        if (audioFilters.length > 0) {
          args.push("-af", audioFilters.join(","));
        }
        args.push("-map", "0:a?");
      }
    } else if (anyAudio && audioFilters.length > 0) {
      args.push("-af", audioFilters.join(","));
    }

    args.push(...buildCodecArgs(effectiveSettings, anyAudio), outputName);

    const blob = await videoRuntimeClient.runJob({
      inputs,
      args,
      outputName,
      mimeType: formatInfo.mimeType,
      expectedDurationSeconds: totalDuration,
      signal: callbacks.signal,
      onProgress: (p, st) => {
        callbacks.onStage?.(mapStage(st));
        callbacks.onProgress?.(p);
      },
    });

    return {
      blob,
      filename: downloadFilename,
      mimeType: formatInfo.mimeType,
      sizeBytes: blob.size,
      durationSeconds: totalDuration,
      width: dims.width,
      height: dims.height,
      processingTimeMs: Math.round(performance.now() - startedAt),
      originalSizeBytes: firstAsset.sizeBytes,
    };
  }

  // Multi-clip sequential merge + optional background audio
  const args: string[] = [];
  const filterParts: string[] = [];
  const concatInputs: string[] = [];
  const includeAudioTrack =
    settings.includeAudio &&
    (project.videoClips.some((c) => {
      const a = assetsMap.get(c.assetId);
      return a?.hasAudio && !c.muted;
    }) ||
      project.audioClips.length > 0);

  for (let i = 0; i < project.videoClips.length; i++) {
    const clip = project.videoClips[i];
    const asset = assetsMap.get(clip.assetId)!;
    const ext = getExtension(asset.name, "mp4");
    const clipInputName = `clip${i}.${ext}`;
    const trimDur = Math.max(0.05, clip.outPoint - clip.inPoint);

    inputs.push({ name: clipInputName, file: asset.file! });
    args.push(
      "-ss",
      clip.inPoint.toFixed(3),
      "-t",
      trimDur.toFixed(3),
      "-i",
      clipInputName
    );

    const vf = buildSingleClipVideoFilter({
      sourceWidth: asset.width || 1280,
      sourceHeight: asset.height || 720,
      targetWidth: dims.width,
      targetHeight: dims.height,
      fitMode: project.canvas.fitMode,
      backgroundMode: project.canvas.backgroundMode,
      backgroundColor: project.canvas.backgroundColor,
      transform: clip.transform,
      adjustments: clip.adjustments,
      speed: clip.speed,
      fps: settings.fps ?? 30,
    });

    const vLabel = `[v${i}]`;
    if (vf.startsWith("[0:v]")) {
      filterParts.push(`${vf.replaceAll("[0:v]", `[${i}:v]`)},setsar=1${vLabel}`);
    } else {
      filterParts.push(`[${i}:v]${vf},setsar=1${vLabel}`);
    }

    if (includeAudioTrack) {
      const aLabel = `[a${i}]`;
      const clipDurOut = computeClipOutputDuration(
        clip.inPoint,
        clip.outPoint,
        clip.speed
      );
      if (asset.hasAudio && !clip.muted) {
        const af: string[] = [];
        const atempo = buildAtempoChain(clip.speed);
        if (atempo) af.push(atempo);
        if (Math.abs(clip.volume - 1) > 0.001)
          af.push(`volume=${clip.volume.toFixed(2)}`);
        af.push("aresample=44100", "aformat=sample_fmts=fltp:channel_layouts=stereo");
        filterParts.push(`[${i}:a]${af.join(",")}${aLabel}`);
      } else {
        filterParts.push(
          `anullsrc=channel_layout=stereo:sample_rate=44100,atrim=duration=${clipDurOut.toFixed(3)}${aLabel}`
        );
      }
      concatInputs.push(vLabel, aLabel);
    } else {
      concatInputs.push(vLabel);
    }
  }

  let currentV = "[vmerged]";
  let currentA = "[amerged]";

  if (includeAudioTrack) {
    filterParts.push(
      `${concatInputs.join("")}concat=n=${project.videoClips.length}:v=1:a=1${currentV}${currentA}`
    );
  } else {
    filterParts.push(
      `${concatInputs.join("")}concat=n=${project.videoClips.length}:v=1:a=0${currentV}`
    );
  }

  // Mix background audio clip if present
  if (includeAudioTrack && project.audioClips.length > 0) {
    const bgClip = project.audioClips[0];
    const bgAsset = assetsMap.get(bgClip.assetId);
    if (bgAsset?.file) {
      const bgIdx = inputs.length;
      const bgName = `bgaudio.${getExtension(bgAsset.name, "mp3")}`;
      inputs.push({ name: bgName, file: bgAsset.file });
      if (bgClip.loop) {
        args.push("-stream_loop", "-1");
      }
      args.push(
        "-ss",
        bgClip.inPoint.toFixed(3),
        "-t",
        totalDuration.toFixed(3),
        "-i",
        bgName
      );

      const bgFilters = [
        `volume=${bgClip.volume.toFixed(2)}`,
        "aresample=44100",
        "aformat=sample_fmts=fltp:channel_layouts=stereo",
      ];
      if (bgClip.fadeIn > 0) {
        bgFilters.push(`afade=t=in:st=0:d=${bgClip.fadeIn.toFixed(2)}`);
      }
      if (bgClip.fadeOut > 0 && totalDuration > bgClip.fadeOut) {
        bgFilters.push(
          `afade=t=out:st=${(totalDuration - bgClip.fadeOut).toFixed(2)}:d=${bgClip.fadeOut.toFixed(2)}`
        );
      }
      filterParts.push(`[${bgIdx}:a]${bgFilters.join(",")}[bgproc]`);
      filterParts.push(
        `${currentA}[bgproc]amix=inputs=2:duration=first:dropout_transition=2[amixed]`
      );
      currentA = "[amixed]";
    }
  }

  // Overlays
  for (let i = 0; i < project.overlays.length; i++) {
    const ov = project.overlays[i];
    const pngBytes = await renderOverlayToPng(ov, dims.width, dims.height, assetsMap);
    if (!pngBytes) continue;
    const ovIdx = inputs.length;
    const ovName = `ov${i}.png`;
    inputs.push({ name: ovName, file: pngBytes });
    args.push("-i", ovName);
    const nextV = `[vov${i}]`;
    const enableExpr =
      ov.startTime !== null && ov.endTime !== null
        ? `:enable='between(t,${ov.startTime.toFixed(2)},${ov.endTime.toFixed(2)})'`
        : "";
    filterParts.push(`${currentV}[${ovIdx}:v]overlay=0:0${enableExpr}${nextV}`);
    currentV = nextV;
  }

  // Burned-in subtitles
  if (settings.burnSubtitles && project.subtitles.length > 0) {
    const srtText = serializeSrt(project.subtitles);
    inputs.push({ name: "subs.srt", file: new TextEncoder().encode(srtText) });
    const nextV = "[vsub]";
    filterParts.push(`${currentV}subtitles=subs.srt${nextV}`);
    currentV = nextV;
  }

  args.push("-filter_complex", filterParts.join(";"), "-map", currentV);
  if (includeAudioTrack) {
    args.push("-map", currentA);
  }
  args.push(...buildCodecArgs(effectiveSettings, includeAudioTrack), outputName);

  const blob = await videoRuntimeClient.runJob({
    inputs,
    args,
    outputName,
    mimeType: formatInfo.mimeType,
    expectedDurationSeconds: totalDuration,
    signal: callbacks.signal,
    onProgress: (p, st) => {
      callbacks.onStage?.(mapStage(st));
      callbacks.onProgress?.(p);
    },
  });

  return {
    blob,
    filename: downloadFilename,
    mimeType: formatInfo.mimeType,
    sizeBytes: blob.size,
    durationSeconds: totalDuration,
    width: dims.width,
    height: dims.height,
    processingTimeMs: Math.round(performance.now() - startedAt),
    originalSizeBytes: firstAsset.sizeBytes,
  };
}

export interface SplitSegmentSpec {
  index: number;
  startTime: number;
  endTime: number;
}

export async function splitVideoSegments(
  asset: MediaAsset,
  segments: SplitSegmentSpec[],
  fastCopy: boolean,
  callbacks: ExportCallbacks = {}
): Promise<{ name: string; blob: Blob }[]> {
  if (!asset.file) throw new Error("Source video file is missing.");
  const ext = getExtension(asset.name, "mp4");
  const baseName = sanitizeFilename(asset.name.replace(/\.[^.]+$/, ""), "segment");
  const results: { name: string; blob: Blob }[] = [];

  for (let i = 0; i < segments.length; i++) {
    const seg = segments[i];
    const dur = Math.max(0.05, seg.endTime - seg.startTime);
    const inputName = `in.${ext}`;
    const outputName = `part.${ext}`;
    const partLabel = String(i + 1).padStart(2, "0");
    const filename = `${baseName}_part-${partLabel}_${formatTimestampFilename(seg.startTime)}.${ext}`;

    const args = fastCopy
      ? [
          "-ss",
          seg.startTime.toFixed(3),
          "-i",
          inputName,
          "-t",
          dur.toFixed(3),
          "-c",
          "copy",
          "-avoid_negative_ts",
          "make_zero",
          outputName,
        ]
      : [
          "-ss",
          seg.startTime.toFixed(3),
          "-i",
          inputName,
          "-t",
          dur.toFixed(3),
          "-c:v",
          "libx264",
          "-preset",
          "veryfast",
          "-crf",
          "23",
          "-pix_fmt",
          "yuv420p",
          "-c:a",
          "aac",
          outputName,
        ];

    const blob = await videoRuntimeClient.runJob({
      inputs: [{ name: inputName, file: asset.file }],
      args,
      outputName,
      mimeType: asset.mimeType || "video/mp4",
      expectedDurationSeconds: dur,
      signal: callbacks.signal,
      onProgress: (p, st) => {
        callbacks.onStage?.(mapStage(st));
        const overall = (i + (p ?? 0.5)) / segments.length;
        callbacks.onProgress?.(overall);
      },
    });

    results.push({ name: filename, blob });
  }

  return results;
}

export interface ExtractedFrameItem {
  filename: string;
  timestampSeconds: number;
  blob: Blob;
  url: string;
  width: number;
  height: number;
}

export async function extractFramesFromAsset(
  asset: MediaAsset,
  timestamps: number[],
  format: "png" | "jpeg" | "webp",
  quality = 0.92,
  maxWidth?: number
): Promise<ExtractedFrameItem[]> {
  if (!asset.objectUrl) throw new Error("Video preview URL is unavailable.");
  if (timestamps.length > 60) {
    throw new Error(
      "Please extract at most 60 frames per batch to prevent browser memory exhaustion."
    );
  }

  const video = document.createElement("video");
  video.muted = true;
  video.playsInline = true;
  video.preload = "auto";
  video.src = asset.objectUrl;

  await new Promise<void>((resolve, reject) => {
    const timer = window.setTimeout(
      () => reject(new Error("Timed out loading video for frame extraction.")),
      8000
    );
    video.onloadeddata = () => {
      window.clearTimeout(timer);
      resolve();
    };
    video.onerror = () => {
      window.clearTimeout(timer);
      reject(new Error("Could not decode video for frame extraction."));
    };
  });

  const srcW = video.videoWidth || 1280;
  const srcH = video.videoHeight || 720;
  const outW = maxWidth && maxWidth > 0 && maxWidth < srcW ? maxWidth : srcW;
  const outH = Math.round((srcH / srcW) * outW);

  const canvas = document.createElement("canvas");
  canvas.width = outW;
  canvas.height = outH;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("Canvas 2D context is unavailable.");

  const baseName = sanitizeFilename(asset.name.replace(/\.[^.]+$/, ""), "video");
  const ext = format === "jpeg" ? "jpg" : format;
  const mime = `image/${format}`;
  const results: ExtractedFrameItem[] = [];

  try {
    for (const ts of timestamps) {
      const clamped = Math.max(0, Math.min(asset.duration || ts, ts));
      await new Promise<void>((resolve) => {
        const timer = window.setTimeout(() => {
          video.removeEventListener("seeked", onSeeked);
          resolve();
        }, 2500);
        const onSeeked = () => {
          window.clearTimeout(timer);
          video.removeEventListener("seeked", onSeeked);
          resolve();
        };
        video.addEventListener("seeked", onSeeked);
        video.currentTime = clamped;
      });

      ctx.drawImage(video, 0, 0, outW, outH);
      const blob = await new Promise<Blob | null>((resolve) =>
        canvas.toBlob(resolve, mime, format === "png" ? undefined : quality)
      );
      if (!blob) continue;

      const filename = `${baseName}_${formatTimestampFilename(clamped)}.${ext}`;
      results.push({
        filename,
        timestampSeconds: clamped,
        blob,
        url: URL.createObjectURL(blob),
        width: outW,
        height: outH,
      });
    }
  } finally {
    canvas.width = 0;
    canvas.height = 0;
    video.removeAttribute("src");
    video.load();
  }

  return results;
}
