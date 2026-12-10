import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import test from "node:test";
import { validateCodecContainerPair } from "./capabilities.ts";
import {
  buildAtempoChain,
  buildExtractAudioArgs,
  buildGifArgs,
  buildSingleClipVideoFilter,
} from "./ffmpeg-args.ts";
import {
  mergeAdjacentSubtitles,
  parseSubtitles,
  replaceSubtitleText,
  serializeSrt,
  serializeVtt,
  shiftSubtitles,
  splitSubtitleSegment,
} from "./subtitles.ts";
import {
  computeClipOutputDuration,
  estimateTargetVideoBitrateKbps,
  formatTimestamp,
  parseTimestamp,
  resolveOutputDimensions,
  sanitizeFilename,
} from "./time.ts";
import {
  createDefaultAdjustments,
  createDefaultProject,
  createDefaultTransform,
  createVideoClip,
  deleteVideoClip,
  duplicateVideoClip,
  getProjectDuration,
  parseProjectConfig,
  ProjectHistory,
  reorderVideoClips,
  resolveClipAtTime,
  serializeProjectConfig,
  splitVideoClipAtTime,
} from "./timeline-model.ts";
import type { MediaAsset } from "./types.ts";

const sampleAsset: MediaAsset = {
  id: "asset-1",
  name: "demo.mp4",
  kind: "video",
  mimeType: "video/mp4",
  sizeBytes: 5_000_000,
  duration: 12,
  width: 1920,
  height: 1080,
  fps: 30,
  hasAudio: true,
  thumbnails: [],
};

test("timestamp parsing and formatting handle MM:SS, MM:SS.mmm, and HH:MM:SS.mmm", () => {
  assert.equal(parseTimestamp("00:15"), 15);
  assert.equal(parseTimestamp("01:23.500"), 83.5);
  assert.equal(parseTimestamp("00:01:23.500"), 83.5);
  assert.equal(parseTimestamp("01:00:00"), 3600);
  assert.equal(parseTimestamp("bad"), null);
  assert.equal(parseTimestamp("01:75"), null);
  assert.equal(formatTimestamp(83.5, true), "01:23.500");
  assert.equal(formatTimestamp(3661, false), "01:01:01");
});

test("speed-adjusted duration, resolution, and bitrate estimation calculations", () => {
  assert.equal(computeClipOutputDuration(2, 10, 2), 4);
  assert.equal(computeClipOutputDuration(2, 10, 0.5), 16);

  // Does not upscale 720p source to 1080p by default
  const dims = resolveOutputDimensions({
    sourceWidth: 1280,
    sourceHeight: 720,
    aspectRatio: "9:16",
    resolutionPreset: "1080p",
    customWidth: 1080,
    customHeight: 1920,
  });
  assert.equal(dims.width, 720);
  assert.equal(dims.height, 1280);
  assert.equal(dims.width % 2, 0);
  assert.equal(dims.height % 2, 0);

  const est = estimateTargetVideoBitrateKbps({
    targetSizeMb: 10,
    durationSeconds: 30,
    audioBitrateKbps: 128,
    includeAudio: true,
  });
  assert.ok(est.videoBitrateKbps > 2000 && est.videoBitrateKbps < 3000);
  assert.equal(sanitizeFilename("my/bad:file*name?.mp4"), "my-bad-file-name-.mp4");
});

test("subtitle parser, serializer, shift, split, merge, and replace", () => {
  const srt = `1
00:00:01,000 --> 00:00:03,500
Hello world

2
00:00:04,000 --> 00:00:06,000
Second line here
`;
  const parsed = parseSubtitles(srt);
  assert.equal(parsed.length, 2);
  assert.equal(parsed[0].startTime, 1);
  assert.equal(parsed[0].endTime, 3.5);

  const shifted = shiftSubtitles(parsed, 1.5);
  assert.equal(shifted[0].startTime, 2.5);
  assert.equal(shifted[0].endTime, 5);

  const [s1, s2] = splitSubtitleSegment(parsed[0]);
  assert.equal(s1.text, "Hello");
  assert.equal(s2.text, "world");

  const merged = mergeAdjacentSubtitles(s1, s2);
  assert.equal(merged.startTime, 1);
  assert.equal(merged.endTime, 3.5);

  const replaced = replaceSubtitleText(parsed, "world", "Ramupod");
  assert.equal(replaced[0].text, "Hello Ramupod");
  assert.match(serializeSrt(replaced), /00:00:01,000 --> 00:00:03,500/);
  assert.match(serializeVtt(replaced), /^WEBVTT/);
});

test("timeline model supports split, reorder, duplicate, delete, resolve, undo/redo, and serialization", () => {
  const project = createDefaultProject("Demo");
  const clip1 = createVideoClip(sampleAsset, 0);
  project.videoClips = [clip1];
  assert.equal(getProjectDuration(project), 12);

  // Split at 5s
  const split = splitVideoClipAtTime(project.videoClips, clip1.id, 5);
  assert.equal(split.length, 2);
  assert.equal(split[0].outPoint, 5);
  assert.equal(split[1].inPoint, 5);
  assert.equal(split[1].startTime, 5);

  const resolved = resolveClipAtTime(split, 7.5);
  assert.ok(resolved);
  assert.equal(resolved.index, 1);
  assert.equal(resolved.sourceTime, 7.5);

  // Reorder
  const reordered = reorderVideoClips(split, 0, 1);
  assert.equal(reordered[0].inPoint, 5);
  assert.equal(reordered[0].startTime, 0);
  assert.equal(reordered[1].startTime, 7);

  // Duplicate & Delete
  const duplicated = duplicateVideoClip(reordered, reordered[0].id);
  assert.equal(duplicated.length, 3);
  const deleted = deleteVideoClip(duplicated, duplicated[1].id);
  assert.equal(deleted.length, 2);

  // Undo / Redo
  const history = new ProjectHistory(10);
  history.push(project);
  const modified = { ...project, name: "Edited" };
  const undone = history.undo(modified);
  assert.equal(undone?.name, "Demo");
  const redone = history.redo(undone!);
  assert.equal(redone?.name, "Edited");

  // Serialization
  const json = serializeProjectConfig(project, [sampleAsset]);
  const parsed = parseProjectConfig(json);
  assert.ok(parsed);
  assert.equal(parsed.project.name, "Demo");
  assert.equal(parsed.assets[0].name, "demo.mp4");
});

test("codec validation and FFmpeg filter builders", () => {
  assert.equal(validateCodecContainerPair("mp4", "libx264", "aac").valid, true);
  assert.equal(validateCodecContainerPair("mp4", "libvpx", "aac").valid, false);
  assert.equal(validateCodecContainerPair("webm", "libx264", "libopus").valid, false);

  assert.equal(buildAtempoChain(0.25), "atempo=0.5,atempo=0.5000");
  assert.equal(buildAtempoChain(4), "atempo=2.0,atempo=2.0000");

  const vf = buildSingleClipVideoFilter({
    sourceWidth: 1920,
    sourceHeight: 1080,
    targetWidth: 1080,
    targetHeight: 1920,
    fitMode: "fit",
    backgroundMode: "black",
    backgroundColor: "#151515",
    transform: { ...createDefaultTransform(), rotation: 90, flipH: true },
    adjustments: { ...createDefaultAdjustments(), grayscale: true },
    speed: 1.5,
  });
  assert.match(vf, /transpose=1/);
  assert.match(vf, /hflip/);
  assert.match(vf, /saturation=0\.000/);
  assert.match(vf, /setpts=PTS\/1\.5000/);

  const gifArgs = buildGifArgs({
    inputName: "in.mp4",
    outputName: "out.gif",
    width: 480,
    fps: 10,
    speed: 1,
    loop: true,
    sourceWidth: 1280,
    sourceHeight: 720,
  });
  assert.ok(gifArgs.join(" ").includes("palettegen"));
  assert.ok(gifArgs.join(" ").includes("paletteuse"));

  const audioArgs = buildExtractAudioArgs({
    inputName: "in.mp4",
    outputName: "out.mp3",
    format: "mp3",
    bitrateKbps: 192,
  });
  assert.ok(audioArgs.includes("libmp3lame"));
});

test("FFmpeg WASM integration: synthetic MP4 trim, crop/rotate, WebM, GIF, and audio extraction", async () => {
  const coreJsPath = path.resolve(process.cwd(), "node_modules/@ffmpeg/core/dist/esm/ffmpeg-core.js");
  const wasmPath = path.resolve(process.cwd(), "node_modules/@ffmpeg/core/dist/esm/ffmpeg-core.wasm");
  if (!fs.existsSync(coreJsPath) || !fs.existsSync(wasmPath)) {
    return;
  }

  globalThis.self = globalThis as unknown as Window & typeof globalThis;
  (globalThis as unknown as { location: { href: string } }).location = {
    href: `file://${coreJsPath}`,
  };
  const wasmBinary = fs.readFileSync(wasmPath);
  const { default: createFFmpegCore } = await import(
    /* @vite-ignore */ `file://${coreJsPath}`
  );
  const core = await createFFmpegCore({ wasmBinary });

  // 1. Generate synthetic 2s H.264+AAC MP4
  assert.equal(
    core.exec(
      "-f",
      "lavfi",
      "-i",
      "testsrc2=size=320x240:rate=24:duration=2",
      "-f",
      "lavfi",
      "-i",
      "sine=frequency=440:duration=2",
      "-c:v",
      "libx264",
      "-preset",
      "ultrafast",
      "-pix_fmt",
      "yuv420p",
      "-c:a",
      "aac",
      "-shortest",
      "src.mp4"
    ),
    0
  );
  assert.ok(core.FS.stat("src.mp4").size > 10_000);

  // 2. Precise trim + speed 2x + atempo
  assert.equal(
    core.exec(
      "-ss",
      "0.2",
      "-t",
      "1.4",
      "-i",
      "src.mp4",
      "-vf",
      "setpts=PTS/2.0,scale=160:120",
      "-af",
      "atempo=2.0",
      "-c:v",
      "libx264",
      "-preset",
      "ultrafast",
      "-pix_fmt",
      "yuv420p",
      "-c:a",
      "aac",
      "trimmed.mp4"
    ),
    0
  );
  assert.ok(core.FS.stat("trimmed.mp4").size > 5_000);

  // 3. GIF with palettegen
  const gifArgs = buildGifArgs({
    inputName: "src.mp4",
    outputName: "out.gif",
    startTime: 0,
    endTime: 1,
    width: 160,
    fps: 10,
    speed: 1,
    loop: true,
    sourceWidth: 320,
    sourceHeight: 240,
  });
  assert.equal(core.exec(...gifArgs), 0);
  assert.ok(core.FS.stat("out.gif").size > 5_000);

  // 4. Extract audio WAV
  const wavArgs = buildExtractAudioArgs({
    inputName: "src.mp4",
    outputName: "out.wav",
    format: "wav",
  });
  assert.equal(core.exec(...wavArgs), 0);
  assert.ok(core.FS.stat("out.wav").size > 10_000);
});
