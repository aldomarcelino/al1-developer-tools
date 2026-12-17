import { BRAND_COLORS } from "../../../lib/brand-colors.ts";
import type {
  CropTransform,
  PhotoAdjustments,
  PhotoSizePreset,
  PhotoSizePresetId,
  SizeUnit,
} from "../types.ts";

export const PHOTO_SIZE_PRESETS: readonly PhotoSizePreset[] = [
  {
    id: "2x3",
    label: "2 × 3 cm",
    width: 2,
    height: 3,
    unit: "cm",
    isPhysical: true,
    category: "indonesia",
    useCase: "Student ID, clearance, compact forms",
  },
  {
    id: "3x4",
    label: "3 × 4 cm",
    width: 3,
    height: 4,
    unit: "cm",
    isPhysical: true,
    category: "indonesia",
    useCase: "Job applications, diplomas, civil forms",
  },
  {
    id: "4x6",
    label: "4 × 6 cm",
    width: 4,
    height: 6,
    unit: "cm",
    isPhysical: true,
    category: "indonesia",
    useCase: "Official filings, passport, formal applications",
  },
  {
    id: "3x3",
    label: "3 × 3 cm",
    width: 3,
    height: 3,
    unit: "cm",
    isPhysical: true,
    category: "indonesia",
    useCase: "Membership card & square format",
  },
  {
    id: "4x4",
    label: "4 × 4 cm",
    width: 4,
    height: 4,
    unit: "cm",
    isPhysical: true,
    category: "indonesia",
    useCase: "Campus forms & square documents",
  },
  {
    id: "5x5",
    label: "5 × 5 cm",
    width: 5,
    height: 5,
    unit: "cm",
    isPhysical: true,
    category: "indonesia",
    useCase: "Visa / large square documents",
  },
  {
    id: "35x45mm",
    label: "35 × 45 mm",
    width: 35,
    height: 45,
    unit: "mm",
    isPhysical: true,
    category: "international",
    useCase: "International passport / visa standard",
  },
  {
    id: "2x2in",
    label: "2 × 2 in",
    width: 2,
    height: 2,
    unit: "in",
    isPhysical: true,
    category: "international",
    useCase: "US Visa & 51 × 51 mm documents",
  },
  {
    id: "600x600px",
    label: "600 × 600 px",
    width: 600,
    height: 600,
    unit: "px",
    isPhysical: false,
    category: "international",
    useCase: "Square digital portal",
  },
  {
    id: "300x400px",
    label: "300 × 400 px",
    width: 300,
    height: 400,
    unit: "px",
    isPhysical: false,
    category: "international",
    useCase: "Online recruitment portal upload",
  },
];

export const BACKGROUND_PRESETS = [
  { id: "red", label: "Red", hex: BRAND_COLORS.error },
  { id: "blue", label: "Blue", hex: BRAND_COLORS.lilac },
  { id: "white", label: "White", hex: BRAND_COLORS.surface },
  { id: "light-gray", label: "Light Gray", hex: BRAND_COLORS.mutedDark },
  { id: "dark-gray", label: "Dark Gray", hex: BRAND_COLORS.muted },
] as const;

export function createDefaultTransform(): CropTransform {
  return {
    x: 0,
    y: 0,
    zoom: 1,
    baseRotation: 0,
    straighten: 0,
    flipX: false,
  };
}

export function createDefaultAdjustments(): PhotoAdjustments {
  return {
    brightness: 0,
    contrast: 0,
    exposure: 0,
    saturation: 0,
    warmth: 0,
    sharpness: 0,
    highlights: 0,
    shadows: 0,
  };
}

export function cmToPixels(cm: number, dpi: number): number {
  return Math.max(1, Math.round((cm / 2.54) * dpi));
}

export function toCentimeters(value: number, unit: SizeUnit, dpi: number): number {
  const safeVal = Math.max(0.1, value);
  switch (unit) {
    case "cm":
      return safeVal;
    case "mm":
      return safeVal / 10;
    case "in":
      return safeVal * 2.54;
    case "px":
      return (safeVal / Math.max(72, dpi)) * 2.54;
  }
}

export interface ResolvedDimensions {
  widthPx: number;
  heightPx: number;
  widthCm: number;
  heightCm: number;
  aspectRatio: number;
  isPhysical: boolean;
}

export function resolveOutputDimensions(
  presetId: PhotoSizePresetId,
  custom: { width: number; height: number; unit: SizeUnit },
  dpi: number
): ResolvedDimensions {
  const safeDpi = Math.max(72, Math.min(1200, Math.round(dpi)));

  if (presetId === "custom") {
    const w = Math.max(1, custom.width);
    const h = Math.max(1, custom.height);
    if (custom.unit === "px") {
      const widthPx = Math.min(8000, Math.round(w));
      const heightPx = Math.min(8000, Math.round(h));
      const widthCm = Math.round((widthPx / safeDpi) * 2.54 * 100) / 100;
      const heightCm = Math.round((heightPx / safeDpi) * 2.54 * 100) / 100;
      return {
        widthPx,
        heightPx,
        widthCm,
        heightCm,
        aspectRatio: widthPx / heightPx,
        isPhysical: false,
      };
    }
    const widthCm = toCentimeters(w, custom.unit, safeDpi);
    const heightCm = toCentimeters(h, custom.unit, safeDpi);
    const widthPx = Math.min(8000, cmToPixels(widthCm, safeDpi));
    const heightPx = Math.min(8000, cmToPixels(heightCm, safeDpi));
    return {
      widthPx,
      heightPx,
      widthCm: Math.round(widthCm * 100) / 100,
      heightCm: Math.round(heightCm * 100) / 100,
      aspectRatio: widthPx / heightPx,
      isPhysical: true,
    };
  }

  const preset =
    PHOTO_SIZE_PRESETS.find((p) => p.id === presetId) ?? PHOTO_SIZE_PRESETS[1];

  if (!preset.isPhysical) {
    const widthPx = preset.width;
    const heightPx = preset.height;
    return {
      widthPx,
      heightPx,
      widthCm: Math.round((widthPx / safeDpi) * 2.54 * 100) / 100,
      heightCm: Math.round((heightPx / safeDpi) * 2.54 * 100) / 100,
      aspectRatio: widthPx / heightPx,
      isPhysical: false,
    };
  }

  const widthCm = toCentimeters(preset.width, preset.unit, safeDpi);
  const heightCm = toCentimeters(preset.height, preset.unit, safeDpi);
  return {
    widthPx: cmToPixels(widthCm, safeDpi),
    heightPx: cmToPixels(heightCm, safeDpi),
    widthCm: Math.round(widthCm * 100) / 100,
    heightCm: Math.round(heightCm * 100) / 100,
    aspectRatio: widthCm / heightCm,
    isPhysical: true,
  };
}

export function checkResolutionSufficiency(
  sourceWidth: number,
  sourceHeight: number,
  zoom: number,
  targetWidthPx: number,
  targetHeightPx: number
): { sufficient: boolean; effectiveScale: number } {
  const effectiveSourceW = sourceWidth / Math.max(1, zoom);
  const effectiveSourceH = sourceHeight / Math.max(1, zoom);
  const ratioW = effectiveSourceW / targetWidthPx;
  const ratioH = effectiveSourceH / targetHeightPx;
  const minRatio = Math.min(ratioW, ratioH);
  return {
    sufficient: minRatio >= 0.85,
    effectiveScale: Math.round(minRatio * 100) / 100,
  };
}
