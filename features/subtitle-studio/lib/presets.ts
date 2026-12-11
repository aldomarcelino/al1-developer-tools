import { BRAND_COLORS } from "../../../lib/brand-colors.ts";
import type {
  SubtitleCue,
  SubtitleProject,
  SubtitleStyle,
  ValidationProfileId,
  ValidationRuleConfig,
} from "./types.ts";

export interface StylePresetMeta {
  id: string;
  nameEn: string;
  nameId: string;
  style: SubtitleStyle;
}

export const DEFAULT_SUBTITLE_STYLE: SubtitleStyle = {
  presetId: "classic",
  fontFamily: "sans",
  fontSizePx: 22,
  fontWeight: 700,
  italic: false,
  textAlign: "center",
  letterSpacingPx: 0,
  lineHeight: 1.3,
  textCase: "normal",
  textColor: BRAND_COLORS.surface,
  backgroundMode: "translucent",
  backgroundColor: BRAND_COLORS.ink,
  backgroundOpacity: 0.72,
  paddingPx: 10,
  borderRadiusPx: 8,
  outlineWidthPx: 2,
  outlineColor: BRAND_COLORS.ink,
  shadowBlurPx: 4,
  shadowOpacity: 0.45,
  anchor: "bottom-center",
  offsetXPct: 50,
  offsetYPct: 88,
};

export const SUBTITLE_STYLE_PRESETS: StylePresetMeta[] = [
  {
    id: "classic",
    nameEn: "Classic",
    nameId: "Klasik",
    style: { ...DEFAULT_SUBTITLE_STYLE, presetId: "classic", backgroundMode: "none" },
  },
  {
    id: "cinema",
    nameEn: "Cinema",
    nameId: "Sinema",
    style: {
      ...DEFAULT_SUBTITLE_STYLE,
      presetId: "cinema",
      fontFamily: "serif",
      fontSizePx: 20,
      fontWeight: 500,
      backgroundMode: "none",
      outlineWidthPx: 1,
    },
  },
  {
    id: "accessible",
    nameEn: "Accessible",
    nameId: "Aksesibel",
    style: {
      ...DEFAULT_SUBTITLE_STYLE,
      presetId: "accessible",
      fontSizePx: 24,
      backgroundMode: "solid",
      backgroundColor: BRAND_COLORS.ink,
      backgroundOpacity: 0.95,
      paddingPx: 12,
      borderRadiusPx: 6,
    },
  },
  {
    id: "minimal",
    nameEn: "Minimal",
    nameId: "Minimalis",
    style: {
      ...DEFAULT_SUBTITLE_STYLE,
      presetId: "minimal",
      fontSizePx: 19,
      fontWeight: 500,
      backgroundMode: "none",
      outlineWidthPx: 1,
      shadowBlurPx: 2,
    },
  },
  {
    id: "bold-creator",
    nameEn: "Bold Creator",
    nameId: "Kreator Tegas",
    style: {
      ...DEFAULT_SUBTITLE_STYLE,
      presetId: "bold-creator",
      fontSizePx: 28,
      fontWeight: 800,
      textCase: "uppercase",
      textColor: BRAND_COLORS.lime,
      backgroundMode: "none",
      outlineWidthPx: 3,
      anchor: "center",
      offsetYPct: 72,
    },
  },
  {
    id: "highlight",
    nameEn: "Highlight",
    nameId: "Sorotan",
    style: {
      ...DEFAULT_SUBTITLE_STYLE,
      presetId: "highlight",
      fontSizePx: 24,
      fontWeight: 800,
      textColor: BRAND_COLORS.ink,
      backgroundMode: "solid",
      backgroundColor: BRAND_COLORS.lime,
      backgroundOpacity: 1,
      outlineWidthPx: 0,
      shadowBlurPx: 0,
      paddingPx: 10,
      borderRadiusPx: 10,
    },
  },
  {
    id: "boxed",
    nameEn: "Boxed",
    nameId: "Kotak",
    style: {
      ...DEFAULT_SUBTITLE_STYLE,
      presetId: "boxed",
      backgroundMode: "boxed",
      backgroundColor: BRAND_COLORS.ink,
      backgroundOpacity: 0.85,
      paddingPx: 12,
      borderRadiusPx: 12,
    },
  },
  {
    id: "podcast",
    nameEn: "Podcast",
    nameId: "Podcast",
    style: {
      ...DEFAULT_SUBTITLE_STYLE,
      presetId: "podcast",
      fontSizePx: 25,
      fontWeight: 700,
      textColor: BRAND_COLORS.surface,
      backgroundMode: "solid",
      backgroundColor: BRAND_COLORS.ink,
      backgroundOpacity: 0.88,
      borderRadiusPx: 14,
    },
  },
  {
    id: "educational",
    nameEn: "Educational",
    nameId: "Edukasi",
    style: {
      ...DEFAULT_SUBTITLE_STYLE,
      presetId: "educational",
      fontSizePx: 21,
      backgroundMode: "translucent",
      backgroundColor: BRAND_COLORS.ink,
      backgroundOpacity: 0.8,
    },
  },
  {
    id: "ramupod-pop",
    nameEn: "Ramupod Pop",
    nameId: "Ramupod Pop",
    style: {
      ...DEFAULT_SUBTITLE_STYLE,
      presetId: "ramupod-pop",
      fontSizePx: 25,
      fontWeight: 800,
      textColor: BRAND_COLORS.ink,
      backgroundMode: "solid",
      backgroundColor: BRAND_COLORS.orange,
      backgroundOpacity: 1,
      outlineWidthPx: 0,
      borderRadiusPx: 14,
      paddingPx: 12,
    },
  },
];

export const VALIDATION_PROFILES: Record<ValidationProfileId, ValidationRuleConfig> = {
  general: {
    profileId: "general",
    maxCharsPerLine: 42,
    maxLines: 2,
    maxCps: 17,
    minDurationMs: 1000,
    maxDurationMs: 7000,
    minGapMs: 80,
  },
  accessibility: {
    profileId: "accessibility",
    maxCharsPerLine: 38,
    maxLines: 2,
    maxCps: 15,
    minDurationMs: 1200,
    maxDurationMs: 6500,
    minGapMs: 100,
  },
  "short-form": {
    profileId: "short-form",
    maxCharsPerLine: 26,
    maxLines: 2,
    maxCps: 22,
    minDurationMs: 600,
    maxDurationMs: 4000,
    minGapMs: 40,
  },
  educational: {
    profileId: "educational",
    maxCharsPerLine: 45,
    maxLines: 2,
    maxCps: 16,
    minDurationMs: 1200,
    maxDurationMs: 8000,
    minGapMs: 100,
  },
};

export function createBlankProject(id: string, name: string): SubtitleProject {
  const now = new Date().toISOString();
  return {
    schemaVersion: 1,
    id,
    name,
    createdAt: now,
    updatedAt: now,
    mediaMeta: null,
    aspectRatioPreset: "original",
    showSafeArea: false,
    tracks: [
      {
        id: "track-main",
        name: "Original",
        language: "en",
        type: "original",
        visible: true,
        cues: [],
      },
    ],
    activeTrackId: "track-main",
    style: { ...DEFAULT_SUBTITLE_STYLE },
    validationConfig: { ...VALIDATION_PROFILES.general },
  };
}

export function createExampleCues(): SubtitleCue[] {
  return [
    {
      id: "cue-ex-1",
      startMs: 500,
      endMs: 2800,
      text: "Welcome to Ramupod Subtitle Studio.",
      speaker: "Narrator",
    },
    {
      id: "cue-ex-2",
      startMs: 3000,
      endMs: 5800,
      text: "Edit timestamps on the timeline,\nor refine text in real time.",
      speaker: "Narrator",
    },
    {
      id: "cue-ex-3",
      startMs: 6100,
      endMs: 9200,
      text: "Export clean SRT, VTT, ASS,\nor burned-in video locally.",
      speaker: "Narrator",
    },
  ];
}
