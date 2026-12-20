import { BRAND_COLORS } from "../../../../lib/brand-colors.ts";
import { computeClipOutputDuration } from "./time.ts";
import type {
  AudioClip,
  CanvasSettings,
  ExportSettings,
  MediaAsset,
  OverlayItem,
  SubtitleStyle,
  TimelineProject,
  TransformSettings,
  VideoAdjustments,
  VideoClip,
} from "./types.ts";

export function createDefaultTransform(): TransformSettings {
  return {
    rotation: 0,
    flipH: false,
    flipV: false,
    crop: null,
  };
}

export function createDefaultAdjustments(): VideoAdjustments {
  return {
    brightness: 0,
    contrast: 1,
    saturation: 1,
    grayscale: false,
  };
}

export function createDefaultCanvas(): CanvasSettings {
  return {
    aspectRatio: "original",
    customWidth: 1280,
    customHeight: 720,
    resolutionPreset: "original",
    fitMode: "fit",
    backgroundMode: "black",
    backgroundColor: BRAND_COLORS.ink,
  };
}

export function createDefaultSubtitleStyle(): SubtitleStyle {
  return {
    fontFamily: "sans-serif",
    fontSize: 28,
    fontWeight: "bold",
    color: BRAND_COLORS.surface,
    bgColor: "rgba(21, 21, 21, 0.72)",
    outlineColor: BRAND_COLORS.ink,
    position: "bottom",
    maxWidthPercent: 85,
  };
}

export function createDefaultExportSettings(
  filename = "ramupod-video-export"
): ExportSettings {
  return {
    filename,
    format: "mp4",
    qualityPreset: "balanced",
    targetSizeMb: null,
    fps: null,
    includeAudio: true,
    videoCodec: "auto",
    audioCodec: "auto",
    videoBitrateKbps: null,
    audioBitrateKbps: 128,
    crf: null,
    gifFps: 10,
    gifLoop: true,
    fastTrim: false,
    burnSubtitles: true,
  };
}

export function createDefaultProject(name = "Untitled Video Project"): TimelineProject {
  return {
    id: `proj-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    name,
    updatedAt: Date.now(),
    canvas: createDefaultCanvas(),
    videoClips: [],
    audioClips: [],
    overlays: [],
    subtitles: [],
    subtitleStyle: createDefaultSubtitleStyle(),
    exportSettings: createDefaultExportSettings(),
  };
}

export function createVideoClip(asset: MediaAsset, startTime = 0): VideoClip {
  const duration = Math.max(0.1, asset.duration || 1);
  return {
    id: `vclip-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    assetId: asset.id,
    startTime,
    inPoint: 0,
    outPoint: duration,
    speed: 1,
    volume: 1,
    muted: false,
    transform: createDefaultTransform(),
    adjustments: createDefaultAdjustments(),
  };
}

export function createAudioClip(asset: MediaAsset, startTime = 0): AudioClip {
  const duration = Math.max(0.1, asset.duration || 1);
  return {
    id: `aclip-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    assetId: asset.id,
    startTime,
    inPoint: 0,
    outPoint: duration,
    volume: 0.7,
    loop: false,
    fadeIn: 0,
    fadeOut: 0,
  };
}

export function createDefaultTextOverlay(text = "Ramupod"): OverlayItem {
  return {
    id: `ov-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    kind: "text",
    text,
    fontFamily: "sans-serif",
    fontSize: 36,
    fontWeight: "bold",
    color: BRAND_COLORS.surface,
    bgColor: "rgba(21, 21, 21, 0.55)",
    opacity: 1,
    rotation: 0,
    x: 0.5,
    y: 0.85,
    scale: 0.25,
    align: "center",
    padding: 12,
    startTime: null,
    endTime: null,
  };
}

export function createDefaultImageOverlay(assetId: string): OverlayItem {
  return {
    id: `ov-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    kind: "image",
    text: "",
    assetId,
    fontFamily: "sans-serif",
    fontSize: 24,
    fontWeight: "normal",
    color: BRAND_COLORS.surface,
    bgColor: "transparent",
    opacity: 0.85,
    rotation: 0,
    x: 0.86,
    y: 0.14,
    scale: 0.18,
    align: "center",
    padding: 0,
    startTime: null,
    endTime: null,
  };
}

export function recalculateSequentialTimeline(clips: VideoClip[]): VideoClip[] {
  let cursor = 0;
  return clips.map((clip) => {
    const duration = computeClipOutputDuration(clip.inPoint, clip.outPoint, clip.speed);
    const updated = { ...clip, startTime: cursor };
    cursor += duration;
    return updated;
  });
}

export function getVideoTrackDuration(clips: VideoClip[]): number {
  return clips.reduce(
    (sum, clip) =>
      sum + computeClipOutputDuration(clip.inPoint, clip.outPoint, clip.speed),
    0
  );
}

export function getProjectDuration(project: TimelineProject): number {
  const videoDur = getVideoTrackDuration(project.videoClips);
  if (videoDur > 0) return videoDur;
  return project.audioClips.reduce((max, clip) => {
    const end = clip.startTime + Math.max(0, clip.outPoint - clip.inPoint);
    return Math.max(max, end);
  }, 0);
}

export function splitVideoClipAtTime(
  clips: VideoClip[],
  clipId: string,
  timelineTime: number
): VideoClip[] {
  const index = clips.findIndex((c) => c.id === clipId);
  if (index === -1) return clips;

  const target = clips[index];
  const clipDuration = computeClipOutputDuration(
    target.inPoint,
    target.outPoint,
    target.speed
  );
  const localTimelineOffset = timelineTime - target.startTime;

  // Prevent splitting too close to boundaries (< 0.1s)
  if (localTimelineOffset <= 0.1 || localTimelineOffset >= clipDuration - 0.1) {
    return clips;
  }

  const splitSourcePoint = target.inPoint + localTimelineOffset * target.speed;

  const firstHalf: VideoClip = {
    ...target,
    outPoint: splitSourcePoint,
  };
  const secondHalf: VideoClip = {
    ...target,
    id: `vclip-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    inPoint: splitSourcePoint,
    transform: {
      ...target.transform,
      crop: target.transform.crop ? { ...target.transform.crop } : null,
    },
    adjustments: { ...target.adjustments },
  };

  const next = [
    ...clips.slice(0, index),
    firstHalf,
    secondHalf,
    ...clips.slice(index + 1),
  ];
  return recalculateSequentialTimeline(next);
}

export function reorderVideoClips(
  clips: VideoClip[],
  fromIndex: number,
  toIndex: number
): VideoClip[] {
  if (
    fromIndex < 0 ||
    toIndex < 0 ||
    fromIndex >= clips.length ||
    toIndex >= clips.length ||
    fromIndex === toIndex
  ) {
    return clips;
  }
  const next = [...clips];
  const [moved] = next.splice(fromIndex, 1);
  next.splice(toIndex, 0, moved);
  return recalculateSequentialTimeline(next);
}

export function duplicateVideoClip(clips: VideoClip[], clipId: string): VideoClip[] {
  const index = clips.findIndex((c) => c.id === clipId);
  if (index === -1) return clips;
  const target = clips[index];
  const copy: VideoClip = {
    ...target,
    id: `vclip-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    transform: {
      ...target.transform,
      crop: target.transform.crop ? { ...target.transform.crop } : null,
    },
    adjustments: { ...target.adjustments },
  };
  const next = [...clips.slice(0, index + 1), copy, ...clips.slice(index + 1)];
  return recalculateSequentialTimeline(next);
}

export function deleteVideoClip(clips: VideoClip[], clipId: string): VideoClip[] {
  const next = clips.filter((c) => c.id !== clipId);
  return recalculateSequentialTimeline(next);
}

export function resolveClipAtTime(
  clips: VideoClip[],
  timelineTime: number
): { clip: VideoClip; sourceTime: number; index: number } | null {
  for (let i = 0; i < clips.length; i++) {
    const clip = clips[i];
    const duration = computeClipOutputDuration(clip.inPoint, clip.outPoint, clip.speed);
    const end = clip.startTime + duration;
    if (
      timelineTime >= clip.startTime &&
      (timelineTime < end || i === clips.length - 1)
    ) {
      const clampedOffset = Math.max(
        0,
        Math.min(duration, timelineTime - clip.startTime)
      );
      const sourceTime = Math.min(
        clip.outPoint,
        clip.inPoint + clampedOffset * clip.speed
      );
      return { clip, sourceTime, index: i };
    }
  }
  return null;
}

export interface ProjectSnapshot {
  project: TimelineProject;
}

export class ProjectHistory {
  private past: TimelineProject[] = [];
  private future: TimelineProject[] = [];
  private maxEntries: number;

  constructor(maxEntries = 50) {
    this.maxEntries = maxEntries;
  }

  push(current: TimelineProject) {
    this.past.push(structuredClone(current));
    if (this.past.length > this.maxEntries) {
      this.past.shift();
    }
    this.future = [];
  }

  canUndo(): boolean {
    return this.past.length > 0;
  }

  canRedo(): boolean {
    return this.future.length > 0;
  }

  undo(current: TimelineProject): TimelineProject | null {
    const previous = this.past.pop();
    if (!previous) return null;
    this.future.push(structuredClone(current));
    return previous;
  }

  redo(current: TimelineProject): TimelineProject | null {
    const next = this.future.pop();
    if (!next) return null;
    this.past.push(structuredClone(current));
    return next;
  }

  clear() {
    this.past = [];
    this.future = [];
  }
}

export interface SerializedAssetRef {
  id: string;
  name: string;
  kind: MediaAsset["kind"];
  mimeType: string;
  sizeBytes: number;
  duration: number;
  width: number;
  height: number;
  hasAudio: boolean;
}

export interface SerializedProjectFile {
  version: 1;
  project: TimelineProject;
  assets: SerializedAssetRef[];
}

export function serializeProjectConfig(
  project: TimelineProject,
  assets: MediaAsset[]
): string {
  const payload: SerializedProjectFile = {
    version: 1,
    project,
    assets: assets.map((a) => ({
      id: a.id,
      name: a.name,
      kind: a.kind,
      mimeType: a.mimeType,
      sizeBytes: a.sizeBytes,
      duration: a.duration,
      width: a.width,
      height: a.height,
      hasAudio: a.hasAudio,
    })),
  };
  return JSON.stringify(payload, null, 2);
}

export function parseProjectConfig(raw: string): SerializedProjectFile | null {
  try {
    const parsed = JSON.parse(raw) as Partial<SerializedProjectFile>;
    if (parsed?.version !== 1 || !parsed.project || !Array.isArray(parsed.assets)) {
      return null;
    }
    return parsed as SerializedProjectFile;
  } catch {
    return null;
  }
}
