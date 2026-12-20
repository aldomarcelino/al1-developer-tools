export type SubtitleFormat = "srt" | "vtt" | "ass" | "txt" | "csv" | "json";
export type AspectRatioPreset = "original" | "9:16" | "16:9" | "1:1" | "4:5";
export type ValidationProfileId =
  "general" | "accessibility" | "short-form" | "educational";

export type SubtitlePositionAnchor =
  | "top-left"
  | "top-center"
  | "top-right"
  | "middle-left"
  | "center"
  | "middle-right"
  | "bottom-left"
  | "bottom-center"
  | "bottom-right";

export interface WordTimestamp {
  word: string;
  startMs: number;
  endMs: number;
}

export interface SubtitleStyle {
  presetId: string;
  fontFamily: "sans" | "serif" | "mono";
  fontSizePx: number;
  fontWeight: 500 | 700 | 800;
  italic: boolean;
  textAlign: "left" | "center" | "right";
  letterSpacingPx: number;
  lineHeight: number;
  textCase: "normal" | "uppercase" | "lowercase";
  textColor: string;
  backgroundMode: "none" | "solid" | "translucent" | "boxed";
  backgroundColor: string;
  backgroundOpacity: number; // 0..1
  paddingPx: number;
  borderRadiusPx: number;
  outlineWidthPx: number;
  outlineColor: string;
  shadowBlurPx: number;
  shadowOpacity: number;
  anchor: SubtitlePositionAnchor;
  offsetXPct: number; // 0..100
  offsetYPct: number; // 0..100
}

export interface SubtitleCue {
  id: string;
  startMs: number;
  endMs: number;
  text: string;
  speaker?: string;
  words?: WordTimestamp[];
  styleOverride?: Partial<SubtitleStyle>;
  isEstimatedTiming?: boolean;
}

export interface SubtitleTrack {
  id: string;
  name: string;
  language: string;
  type: "original" | "translated" | "captions" | "speaker";
  visible: boolean;
  cues: SubtitleCue[];
}

export interface MediaMetadataInfo {
  fileName: string;
  fileSize: number;
  durationMs: number;
  width: number;
  height: number;
  hasAudio: boolean;
  format: string;
  kind: "video" | "audio";
}

export interface ValidationRuleConfig {
  profileId: ValidationProfileId;
  maxCharsPerLine: number;
  maxLines: number;
  maxCps: number;
  minDurationMs: number;
  maxDurationMs: number;
  minGapMs: number;
}

export interface SubtitleProject {
  schemaVersion: 1;
  id: string;
  name: string;
  createdAt: string;
  updatedAt: string;
  mediaMeta: MediaMetadataInfo | null;
  aspectRatioPreset: AspectRatioPreset;
  showSafeArea: boolean;
  tracks: SubtitleTrack[];
  activeTrackId: string;
  style: SubtitleStyle;
  validationConfig: ValidationRuleConfig;
}
