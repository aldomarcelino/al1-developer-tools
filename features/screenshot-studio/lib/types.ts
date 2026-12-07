export type StudioToolMode = "select" | "arrow" | "highlight" | "censor";

export type ResizeHandle =
  | "start"
  | "end"
  | "nw"
  | "ne"
  | "sw"
  | "se"
  | "n"
  | "s"
  | "e"
  | "w";

export type ArrowAnnotation = {
  id: string;
  type: "arrow";
  x1: number;
  y1: number;
  x2: number;
  y2: number;
  color: string;
  strokeWidth: number;
};

export type HighlightAnnotation = {
  id: string;
  type: "highlight";
  x: number;
  y: number;
  width: number;
  height: number;
  color: string;
  strokeWidth: number;
};

export type CensorAnnotation = {
  id: string;
  type: "censor";
  x: number;
  y: number;
  width: number;
  height: number;
  color: string;
};

export type Annotation = ArrowAnnotation | HighlightAnnotation | CensorAnnotation;

export type ShadowPreset = "none" | "subtle" | "medium" | "deep";

export type BackgroundStyle =
  | { kind: "solid"; value: string }
  | { kind: "gradient"; from: string; to: string; angle: number }
  | { kind: "transparent" };

export type StudioSettings = {
  padding: number;
  background: BackgroundStyle;
  borderRadius: number;
  shadow: ShadowPreset;
  browserFrame: boolean;
  frameTheme: "light" | "dark";
  frameTitle: string;
};

export const DEFAULT_QA_SETTINGS: StudioSettings = {
  padding: 24,
  background: { kind: "solid", value: "#f1f5f9" },
  borderRadius: 8,
  shadow: "subtle",
  browserFrame: false,
  frameTheme: "light",
  frameTitle: "",
};

export const DECORATIVE_PRESET_SETTINGS: StudioSettings = {
  padding: 48,
  background: { kind: "gradient", from: "#6366f1", to: "#ec4899", angle: 135 },
  borderRadius: 14,
  shadow: "deep",
  browserFrame: true,
  frameTheme: "light",
  frameTitle: "",
};

export const ANNOTATION_COLORS = [
  "#ef4444",
  "#f97316",
  "#eab308",
  "#22c55e",
  "#3b82f6",
  "#111827",
] as const;

export const CENSOR_COLORS = ["#0f172a", "#000000", "#334155", "#ffffff"] as const;

export const SOLID_BACKGROUNDS = [
  { id: "slate", label: "Slate", value: "#f1f5f9" },
  { id: "white", label: "White", value: "#ffffff" },
  { id: "ink", label: "Ink", value: "#0f172a" },
  { id: "sand", label: "Sand", value: "#f5f0e8" },
] as const;

export const GRADIENT_BACKGROUNDS = [
  { id: "indigo-pink", label: "Indigo Pink", from: "#6366f1", to: "#ec4899", angle: 135 },
  { id: "ocean", label: "Ocean", from: "#0ea5e9", to: "#6366f1", angle: 135 },
  { id: "mint", label: "Mint", from: "#10b981", to: "#06b6d4", angle: 135 },
  { id: "sunset", label: "Sunset", from: "#f97316", to: "#e11d48", angle: 135 },
] as const;
