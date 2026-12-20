import { BRAND_COLORS, EXPORT_COLORS } from "@/lib/brand-colors";
import { contrastRatio, hslToRgb, parseColor, rgbToHex, rgbToHsl } from "@/lib/color";
import { palettesByMood } from "./palette-presets";

export { palettesByMood };

export const paletteRoles = [
  "primary",
  "accent",
  "background",
  "surface",
  "text",
  "border",
] as const;
export type PaletteRole = (typeof paletteRoles)[number];
export type Palette = Record<PaletteRole, string>;
export const paletteMoods = ["calm", "vibrant", "earthy", "dark"] as const;
export type Mood = (typeof paletteMoods)[number];
export const textContrastTarget = 4.5;

export function normalizeColor(value: string): string | null {
  try {
    return rgbToHex(parseColor(value));
  } catch {
    return null;
  }
}

export function colorContrast(first: string, second: string) {
  return contrastRatio(parseColor(first), parseColor(second));
}

export function readableInk(background: string) {
  const black = BRAND_COLORS.black.toUpperCase();
  const white = BRAND_COLORS.white.toUpperCase();
  return colorContrast(black, background) >= colorContrast(white, background)
    ? black
    : white;
}

export const initialPalette: Palette = {
  primary: BRAND_COLORS.ink.toUpperCase(),
  accent: BRAND_COLORS.orange.toUpperCase(),
  background: EXPORT_COLORS.surfaceSubtle.toUpperCase(),
  surface: BRAND_COLORS.surface.toUpperCase(),
  text: BRAND_COLORS.ink.toUpperCase(),
  border: EXPORT_COLORS.borderSoft.toUpperCase(),
};
export const builtInPaletteCount = Object.values(palettesByMood).reduce(
  (count, palettes) => count + palettes.length,
  0
);

// Neutral values support text hierarchy. Accent hues follow the selected harmony.
const matching = {
  calm: { accentOffset: 28, accentSaturation: 42, accentLight: 82, neutralHue: 0 },
  vibrant: { accentOffset: 180, accentSaturation: 78, accentLight: 72, neutralHue: 0 },
  earthy: { accentOffset: 145, accentSaturation: 31, accentLight: 73, neutralHue: 32 },
  dark: { accentOffset: 150, accentSaturation: 54, accentLight: 76, neutralHue: 0 },
} as const;

export function matchPrimaryColor(seed: string, mood: Mood): Palette {
  const { h, s } = rgbToHsl(parseColor(seed));
  const { accentOffset, accentSaturation, accentLight, neutralHue } = matching[mood];
  const dark = mood === "dark";
  const neutral = mood === "earthy" ? neutralHue : h;
  const saturation = Math.min(s, 26);
  const color = (hue: number, sat: number, light: number) =>
    rgbToHex(hslToRgb(hue, sat, light));
  return {
    primary: seed,
    accent: color(h + accentOffset, accentSaturation, accentLight),
    background: color(neutral, saturation, dark ? 12 : 95),
    surface: color(neutral, saturation, dark ? 17 : 99),
    text: color(neutral, saturation, dark ? 95 : 14),
    border: color(neutral, saturation, dark ? 28 : 84),
  };
}

export function grayscalePalette(seed: string): Palette {
  const { l } = rgbToHsl(parseColor(seed));
  const tone = (lightness: number) => rgbToHex(hslToRgb(0, 0, lightness));

  return {
    primary: tone(l),
    accent: tone(l >= 70 ? 58 : 80),
    background: tone(94),
    surface: BRAND_COLORS.white.toUpperCase(),
    text: tone(13),
    border: tone(83),
  };
}
