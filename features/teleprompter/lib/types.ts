export type WorkspaceMode = "write" | "rehearse" | "record";

export type ScrollMode = "continuous" | "manual" | "timed";

export type DisplayPresetId =
  | "classic"
  | "paper"
  | "high_contrast"
  | "studio"
  | "custom";

export type GuideStyle = "line" | "arrows" | "band" | "none";

export type AspectRatioPreset = "16:9" | "9:16" | "1:1" | "4:5";

export interface TeleprompterDisplaySettings {
  fontFamily: "sans" | "serif" | "mono";
  fontSize: number;
  fontWeight: 500 | 700 | 800;
  lineHeight: number;
  letterSpacing: number;
  textAlign: "left" | "center";
  columnWidth: number;
  verticalGuidePercent: number;
  focusMode: boolean;
  guideStyle: GuideStyle;
  guideOpacity: number;
  dimSurrounding: boolean;
  presetId: DisplayPresetId;
  textColor: string;
  bgColor: string;
  mirrorH: boolean;
  mirrorV: boolean;
  scrollMode: ScrollMode;
  /** Pixels per second in continuous mode */
  scrollSpeed: number;
  /** Target presentation duration in seconds */
  targetDurationSec: number;
  countdownSec: 0 | 3 | 5 | 10;
  countdownSound: boolean;
}

export interface TeleprompterScript {
  id: string;
  title: string;
  content: string;
  description: string;
  category: string;
  tags: string[];
  color: string;
  favorite: boolean;
  wpm: number;
  settings: TeleprompterDisplaySettings;
  lastScrollProgress: number;
  createdAt: string;
  updatedAt: string;
}

export interface RehearsalSession {
  id: string;
  scriptId: string;
  scriptTitle: string;
  recordedAt: string;
  wordCount: number;
  estimatedDurationSec: number;
  actualDurationSec: number;
  targetDurationSec: number;
  pauseCount: number;
  completed: boolean;
  notes: string;
}

export interface ScriptSection {
  id: string;
  title: string;
  lineIndex: number;
}

export interface ScriptLineToken {
  lineIndex: number;
  kind: "heading" | "spoken" | "cue" | "empty";
  raw: string;
  /** Non-zero when cue is e.g. [PAUSE 3s] */
  pauseSeconds: number;
  sectionId?: string;
}

export interface ScriptStats {
  wordCount: number;
  characterCount: number;
  paragraphCount: number;
  explicitPauseSeconds: number;
  estimatedDurationSec: number;
  sections: ScriptSection[];
}

export interface TeleprompterWorkspaceData {
  schemaVersion: 1;
  activeScriptId: string;
  scripts: TeleprompterScript[];
  sessions: RehearsalSession[];
  onboardingDismissed: boolean;
}
