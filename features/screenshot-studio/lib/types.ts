import { BRAND_COLORS } from "../../../lib/brand-colors.ts";
export type StudioToolMode = "select" | "arrow" | "highlight" | "censor";

export type ResizeHandle =
  "start" | "end" | "nw" | "ne" | "sw" | "se" | "n" | "s" | "e" | "w";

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
  background: { kind: "solid", value: BRAND_COLORS.lilac },
  borderRadius: 8,
  shadow: "subtle",
  browserFrame: false,
  frameTheme: "light",
  frameTitle: "",
};

export const DECORATIVE_PRESET_SETTINGS: StudioSettings = {
  padding: 48,
  background: {
    kind: "gradient",
    from: BRAND_COLORS.lilac,
    to: BRAND_COLORS.lilac,
    angle: 135,
  },
  borderRadius: 14,
  shadow: "deep",
  browserFrame: true,
  frameTheme: "light",
  frameTitle: "",
};

export const ANNOTATION_COLORS = [
  BRAND_COLORS.error,
  BRAND_COLORS.orange,
  BRAND_COLORS.lime,
  BRAND_COLORS.green,
  BRAND_COLORS.lilac,
  BRAND_COLORS.ink,
] as const;

export const CENSOR_COLORS = [
  BRAND_COLORS.ink,
  BRAND_COLORS.gray700,
  BRAND_COLORS.lilac,
  BRAND_COLORS.surface,
] as const;

export const SOLID_BACKGROUNDS = [
  { id: "slate", label: "Slate", value: BRAND_COLORS.lilac },
  { id: "white", label: "White", value: BRAND_COLORS.surface },
  { id: "ink", label: "Ink", value: BRAND_COLORS.ink },
  { id: "sand", label: "Sand", value: BRAND_COLORS.orange },
] as const;

export const GRADIENT_BACKGROUNDS = [
  {
    id: "indigo-pink",
    label: "Indigo Pink",
    from: BRAND_COLORS.lilac,
    to: BRAND_COLORS.lilac,
    angle: 135,
  },
  {
    id: "ocean",
    label: "Ocean",
    from: BRAND_COLORS.lilac,
    to: BRAND_COLORS.lilac,
    angle: 135,
  },
  {
    id: "mint",
    label: "Mint",
    from: BRAND_COLORS.success,
    to: BRAND_COLORS.lilac,
    angle: 135,
  },
  {
    id: "sunset",
    label: "Sunset",
    from: BRAND_COLORS.orange,
    to: BRAND_COLORS.error,
    angle: 135,
  },
] as const;
