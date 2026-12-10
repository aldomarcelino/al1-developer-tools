export type MediaKind = "video" | "audio" | "image";

export interface MediaAsset {
  id: string;
  name: string;
  kind: MediaKind;
  mimeType: string;
  file?: File;
  objectUrl?: string;
  sizeBytes: number;
  duration: number;
  width: number;
  height: number;
  fps: number | null;
  hasAudio: boolean;
  codec?: string;
  thumbnails: string[];
  missing?: boolean;
}

export interface CropRect {
  x: number;
  y: number;
  width: number;
  height: number;
}

export interface TransformSettings {
  rotation: 0 | 90 | 180 | 270;
  flipH: boolean;
  flipV: boolean;
  crop: CropRect | null;
}

export interface VideoAdjustments {
  brightness: number; // -0.5 to 0.5
  contrast: number; // 0.5 to 1.5
  saturation: number; // 0 to 2
  grayscale: boolean;
}

export interface VideoClip {
  id: string;
  assetId: string;
  startTime: number;
  inPoint: number;
  outPoint: number;
  speed: number; // 0.25 to 4
  volume: number; // 0 to 2
  muted: boolean;
  transform: TransformSettings;
  adjustments: VideoAdjustments;
}

export interface AudioClip {
  id: string;
  assetId: string;
  startTime: number;
  inPoint: number;
  outPoint: number;
  volume: number; // 0 to 2
  loop: boolean;
  fadeIn: number;
  fadeOut: number;
}

export type OverlayPositionPreset =
  | "top-left"
  | "top-center"
  | "top-right"
  | "center"
  | "bottom-left"
  | "bottom-center"
  | "bottom-right"
  | "custom";

export interface OverlayItem {
  id: string;
  kind: "text" | "image";
  text: string;
  assetId?: string;
  fontFamily: string;
  fontSize: number;
  fontWeight: "normal" | "bold";
  color: string;
  bgColor: string;
  opacity: number; // 0 to 1
  rotation: number; // -180 to 180
  x: number; // 0 to 1 (center normalized)
  y: number; // 0 to 1 (center normalized)
  scale: number; // 0.05 to 1 (relative width for image)
  align: "left" | "center" | "right";
  padding: number;
  startTime: number | null;
  endTime: number | null;
}

export interface SubtitleSegment {
  id: string;
  startTime: number;
  endTime: number;
  text: string;
}

export interface SubtitleStyle {
  fontFamily: string;
  fontSize: number;
  fontWeight: "normal" | "bold";
  color: string;
  bgColor: string;
  outlineColor: string;
  position: "bottom" | "top" | "center";
  maxWidthPercent: number;
}

export type AspectRatioPreset =
  | "original"
  | "16:9"
  | "9:16"
  | "1:1"
  | "4:5"
  | "4:3"
  | "21:9"
  | "custom";

export type ResolutionPreset =
  | "original"
  | "2160p"
  | "1440p"
  | "1080p"
  | "720p"
  | "480p"
  | "360p"
  | "custom";

export type CanvasFitMode = "fit" | "fill" | "stretch";
export type CanvasBackgroundMode = "black" | "white" | "blur" | "custom";

export interface CanvasSettings {
  aspectRatio: AspectRatioPreset;
  customWidth: number;
  customHeight: number;
  resolutionPreset: ResolutionPreset;
  fitMode: CanvasFitMode;
  backgroundMode: CanvasBackgroundMode;
  backgroundColor: string;
}

export type OutputVideoFormat = "mp4" | "webm" | "gif";
export type OutputAudioFormat = "mp3" | "wav" | "aac" | "m4a" | "ogg" | "flac";
export type OutputFormat = OutputVideoFormat | OutputAudioFormat;
export type ExportQualityPreset = "high" | "balanced" | "small" | "custom";

export interface ExportSettings {
  filename: string;
  format: OutputFormat;
  qualityPreset: ExportQualityPreset;
  targetSizeMb: number | null;
  fps: number | null;
  includeAudio: boolean;
  videoCodec: "auto" | "libx264" | "libvpx" | "libvpx-vp9";
  audioCodec:
    | "auto"
    | "aac"
    | "libmp3lame"
    | "libopus"
    | "pcm_s16le"
    | "flac"
    | "libvorbis";
  videoBitrateKbps: number | null;
  audioBitrateKbps: number;
  crf: number | null;
  gifFps: number;
  gifLoop: boolean;
  fastTrim: boolean;
  burnSubtitles: boolean;
}

export interface TimelineProject {
  id: string;
  name: string;
  updatedAt: number;
  canvas: CanvasSettings;
  videoClips: VideoClip[];
  audioClips: AudioClip[];
  overlays: OverlayItem[];
  subtitles: SubtitleSegment[];
  subtitleStyle: SubtitleStyle;
  exportSettings: ExportSettings;
}

export type StudioMode =
  | "studio"
  | "trim"
  | "split"
  | "merge"
  | "compress"
  | "convert"
  | "resize"
  | "crop"
  | "gif"
  | "extract-audio"
  | "extract-frames"
  | "remove-audio"
  | "speed"
  | "watermark"
  | "subtitles";

export type ExportStage =
  | "idle"
  | "preparing"
  | "resolving"
  | "processing-video"
  | "processing-audio"
  | "encoding"
  | "finalizing"
  | "ready"
  | "cancelled"
  | "error";

export interface ExportResult {
  blob: Blob;
  filename: string;
  mimeType: string;
  sizeBytes: number;
  durationSeconds: number;
  width: number;
  height: number;
  processingTimeMs: number;
  originalSizeBytes?: number;
}
