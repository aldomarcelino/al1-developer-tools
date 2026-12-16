import { contrastRatio, type Rgb } from "../../color-tools/lib/color.ts";
import { BRAND_COLORS } from "../../../lib/brand-colors.ts";

export interface Rgba extends Rgb {
  /** Alpha in range 0..1 */
  a: number;
}

export interface Oklab {
  L: number;
  a: number;
  b: number;
}

export interface Oklch {
  L: number;
  C: number;
  h: number;
}

export interface Hsv {
  h: number;
  s: number;
  v: number;
}

export interface Hsl {
  h: number;
  s: number;
  l: number;
}

export interface Cmyk {
  c: number;
  m: number;
  y: number;
  k: number;
}

export interface AllColorFormats {
  hex: string;
  hexAlpha: string;
  rgb: string;
  rgba: string;
  hsl: string;
  hsla: string;
  hsv: string;
  oklch: string;
  cmyk: string;
}

export interface WcagResult {
  ratio: number;
  aaNormal: boolean;
  aaLarge: boolean;
  aaaNormal: boolean;
  aaaLarge: boolean;
}

export function clampByte(value: number): number {
  return Math.max(0, Math.min(255, Math.round(value)));
}

export function clampAlpha(value: number): number {
  if (!Number.isFinite(value)) return 1;
  return Math.max(0, Math.min(1, value));
}

function round1(value: number): number {
  return Math.round(value * 10) / 10;
}

function round2(value: number): number {
  return Math.round(value * 100) / 100;
}

function round3(value: number): number {
  return Math.round(value * 1000) / 1000;
}

export function rgbToHex({ r, g, b }: Rgb): string {
  return (
    "#" +
    [clampByte(r), clampByte(g), clampByte(b)]
      .map((v) => v.toString(16).padStart(2, "0"))
      .join("")
      .toUpperCase()
  );
}

export function rgbaToHexAlpha({ r, g, b, a }: Rgba): string {
  const alphaByte = clampByte(clampAlpha(a) * 255);
  return `${rgbToHex({ r, g, b })}${alphaByte.toString(16).padStart(2, "0").toUpperCase()}`;
}

export function parseHexColor(input: string): Rgba | null {
  const clean = input.trim().replace(/^#/, "");
  if (/^[\da-f]{3}$/i.test(clean)) {
    return {
      r: parseInt(clean[0] + clean[0], 16),
      g: parseInt(clean[1] + clean[1], 16),
      b: parseInt(clean[2] + clean[2], 16),
      a: 1,
    };
  }
  if (/^[\da-f]{6}$/i.test(clean)) {
    return {
      r: parseInt(clean.slice(0, 2), 16),
      g: parseInt(clean.slice(2, 4), 16),
      b: parseInt(clean.slice(4, 6), 16),
      a: 1,
    };
  }
  if (/^[\da-f]{8}$/i.test(clean)) {
    return {
      r: parseInt(clean.slice(0, 2), 16),
      g: parseInt(clean.slice(2, 4), 16),
      b: parseInt(clean.slice(4, 6), 16),
      a: round3(parseInt(clean.slice(6, 8), 16) / 255),
    };
  }
  return null;
}

export function rgbToHsl({ r, g, b }: Rgb): Hsl {
  const rn = clampByte(r) / 255;
  const gn = clampByte(g) / 255;
  const bn = clampByte(b) / 255;
  const max = Math.max(rn, gn, bn);
  const min = Math.min(rn, gn, bn);
  const d = max - min;
  const l = (max + min) / 2;
  let h = 0;
  if (d > 0) {
    h =
      max === rn
        ? ((gn - bn) / d + (gn < bn ? 6 : 0)) * 60
        : max === gn
          ? ((bn - rn) / d + 2) * 60
          : ((rn - gn) / d + 4) * 60;
  }
  const s = d === 0 ? 0 : d / (1 - Math.abs(2 * l - 1));
  return {
    h: round1(h),
    s: round1(s * 100),
    l: round1(l * 100),
  };
}

export function rgbToHsv({ r, g, b }: Rgb): Hsv {
  const rn = clampByte(r) / 255;
  const gn = clampByte(g) / 255;
  const bn = clampByte(b) / 255;
  const max = Math.max(rn, gn, bn);
  const min = Math.min(rn, gn, bn);
  const d = max - min;
  let h = 0;
  if (d > 0) {
    h =
      max === rn
        ? ((gn - bn) / d + (gn < bn ? 6 : 0)) * 60
        : max === gn
          ? ((bn - rn) / d + 2) * 60
          : ((rn - gn) / d + 4) * 60;
  }
  const s = max === 0 ? 0 : d / max;
  return {
    h: round1(h),
    s: round1(s * 100),
    v: round1(max * 100),
  };
}

export function rgbToCmyk({ r, g, b }: Rgb): Cmyk {
  const rn = clampByte(r) / 255;
  const gn = clampByte(g) / 255;
  const bn = clampByte(b) / 255;
  const k = 1 - Math.max(rn, gn, bn);
  if (k >= 1 - 1e-6) {
    return { c: 0, m: 0, y: 0, k: 100 };
  }
  const denom = 1 - k;
  return {
    c: Math.round(((1 - rn - k) / denom) * 100),
    m: Math.round(((1 - gn - k) / denom) * 100),
    y: Math.round(((1 - bn - k) / denom) * 100),
    k: Math.round(k * 100),
  };
}

function srgbToLinear(channel: number): number {
  const c = channel / 255;
  return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
}

/** Bjorn Ottosson's OKLab conversion from sRGB (0..255). */
export function rgbToOklab({ r, g, b }: Rgb): Oklab {
  const lr = srgbToLinear(clampByte(r));
  const lg = srgbToLinear(clampByte(g));
  const lb = srgbToLinear(clampByte(b));

  const l = Math.cbrt(0.4122214708 * lr + 0.5363325363 * lg + 0.0514459929 * lb);
  const m = Math.cbrt(0.2119034982 * lr + 0.6806995451 * lg + 0.1073969566 * lb);
  const s = Math.cbrt(0.0883024619 * lr + 0.2817188376 * lg + 0.6299787005 * lb);

  return {
    L: 0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s,
    a: 1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s,
    b: 0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s,
  };
}

export function rgbToOklch(rgb: Rgb): Oklch {
  const { L, a, b } = rgbToOklab(rgb);
  const C = Math.hypot(a, b);
  let h = (Math.atan2(b, a) * 180) / Math.PI;
  if (h < 0) h += 360;
  return {
    L: round1(L * 100),
    C: round3(C),
    h: C < 1e-4 ? 0 : round1(h),
  };
}

export function oklabDistance(first: Oklab, second: Oklab): number {
  const dL = first.L - second.L;
  const da = first.a - second.a;
  const db = first.b - second.b;
  return Math.hypot(dL, da, db);
}

export function formatAllColors(rgba: Rgba): AllColorFormats {
  const r = clampByte(rgba.r);
  const g = clampByte(rgba.g);
  const b = clampByte(rgba.b);
  const a = round2(clampAlpha(rgba.a));
  const hsl = rgbToHsl({ r, g, b });
  const hsv = rgbToHsv({ r, g, b });
  const oklch = rgbToOklch({ r, g, b });
  const cmyk = rgbToCmyk({ r, g, b });

  return {
    hex: rgbToHex({ r, g, b }),
    hexAlpha: rgbaToHexAlpha({ r, g, b, a }),
    rgb: `rgb(${r}, ${g}, ${b})`,
    rgba: `rgba(${r}, ${g}, ${b}, ${a})`,
    hsl: `hsl(${hsl.h}, ${hsl.s}%, ${hsl.l}%)`,
    hsla: `hsla(${hsl.h}, ${hsl.s}%, ${hsl.l}%, ${a})`,
    hsv: `hsv(${hsv.h}, ${hsv.s}%, ${hsv.v}%)`,
    oklch: `oklch(${oklch.L}% ${oklch.C} ${oklch.h})`,
    cmyk: `cmyk(${cmyk.c}%, ${cmyk.m}%, ${cmyk.y}%, ${cmyk.k}%)`,
  };
}

/** Alpha-composite a foreground RGBA color over an opaque RGB backdrop. */
export function compositeOver(fg: Rgba, bg: Rgb): Rgb {
  const alpha = clampAlpha(fg.a);
  if (alpha >= 1) return { r: clampByte(fg.r), g: clampByte(fg.g), b: clampByte(fg.b) };
  if (alpha <= 0) return { r: clampByte(bg.r), g: clampByte(bg.g), b: clampByte(bg.b) };
  return {
    r: Math.round(fg.r * alpha + bg.r * (1 - alpha)),
    g: Math.round(fg.g * alpha + bg.g * (1 - alpha)),
    b: Math.round(fg.b * alpha + bg.b * (1 - alpha)),
  };
}

export function evaluateWcagContrast(
  fg: Rgba,
  bg: Rgba,
  canvasBackdrop: Rgb = { r: 255, g: 255, b: 255 }
): WcagResult {
  const opaqueBg = compositeOver(bg, canvasBackdrop);
  const opaqueFg = compositeOver(fg, opaqueBg);
  const ratio = contrastRatio(opaqueFg, opaqueBg);
  return {
    ratio,
    aaNormal: ratio >= 4.5,
    aaLarge: ratio >= 3.0,
    aaaNormal: ratio >= 7.0,
    aaaLarge: ratio >= 4.5,
  };
}

export function getReadableTextColor(bg: Rgb): string {
  const darkInk: Rgb = { r: 25, g: 26, b: 21 };
  const white: Rgb = { r: 255, g: 255, b: 255 };
  return contrastRatio(darkInk, bg) >= contrastRatio(white, bg)
    ? BRAND_COLORS.ink
    : BRAND_COLORS.white;
}
