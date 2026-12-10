import { BRAND_COLORS } from "../../../lib/brand-colors.ts";
import bwipjs, { type RenderOptions } from "bwip-js/generic";
import { getBarcodeFormat, type BarcodeFormatId } from "./formats.ts";
import { validateBarcodeInput, type ValidationResult } from "./validation.ts";

export interface BarcodeAppearanceOptions {
  barWidth: number; // 1 - 5 (bwip-js scale)
  height: number; // 4 - 40 (bwip-js height in mm)
  quietZone: number; // 0 - 20 (bwip-js paddingwidth/paddingheight)
  fgColor: string; // #rrggbb
  bgColor: string; // #rrggbb
  transparentBg: boolean;
  showText: boolean;
  fontSize: number; // 6 - 24 pt
  textAlign: "left" | "center" | "right";
  textSpacing: number; // 0 - 10 (textgaps / textyoffset)
  textPosition: "bottom" | "top";
}

export const DEFAULT_BARCODE_APPEARANCE: BarcodeAppearanceOptions = {
  barWidth: 2,
  height: 14,
  quietZone: 8,
  fgColor: BRAND_COLORS.ink,
  bgColor: BRAND_COLORS.surface,
  transparentBg: false,
  showText: true,
  fontSize: 10,
  textAlign: "center",
  textSpacing: 2,
  textPosition: "bottom",
};

export interface RenderedBarcode {
  svg: string;
  width: number;
  height: number;
  validation: ValidationResult;
}

function stripHash(hex: string, fallback: string): string {
  const cleaned = hex.replace(/^#/, "").trim();
  return /^[0-9a-fA-F]{6}$/.test(cleaned) ? cleaned : fallback;
}

/**
 * Renders a barcode to a clean, self-contained SVG string using bwip-js.
 * Validates input first and throws/returns error state if invalid.
 */
export function renderBarcodeSvg(
  formatId: BarcodeFormatId,
  rawValue: string,
  appearance: BarcodeAppearanceOptions = DEFAULT_BARCODE_APPEARANCE
): RenderedBarcode | { error: string; validation: ValidationResult } {
  const validation = validateBarcodeInput(formatId, rawValue);
  if (!validation.valid) {
    return {
      error: validation.error ?? "Invalid barcode input.",
      validation,
    };
  }

  const format = getBarcodeFormat(formatId);
  const barcolor = stripHash(appearance.fgColor, "191a15");
  const backgroundcolor = appearance.transparentBg
    ? undefined
    : stripHash(appearance.bgColor, "ffffff");

  const isTopText = format.supportsTextPosition && appearance.textPosition === "top";
  const spacing = Math.max(0, Math.min(16, appearance.textSpacing));

  const options: RenderOptions = {
    bcid: format.bcid,
    text: validation.normalizedValue,
    scale: Math.max(1, Math.min(6, Math.round(appearance.barWidth))),
    height: Math.max(4, Math.min(50, appearance.height)),
    includetext: appearance.showText,
    textxalign: appearance.textAlign,
    textyalign: isTopText ? "above" : "below",
    textsize: Math.max(6, Math.min(28, appearance.fontSize)),
    // PostScript Y-axis points up: negative offset moves below-bar text down away from bars.
    textyoffset: isTopText ? Math.max(2, spacing) : -(2 + spacing),
    paddingwidth: Math.max(0, Math.min(30, appearance.quietZone)),
    paddingheight: Math.max(0, Math.min(30, appearance.quietZone)),
    barcolor,
    ...(backgroundcolor ? { backgroundcolor } : {}),
  };

  try {
    let svg = bwipjs.toSVG(options);
    const vbMatch = svg.match(/viewBox="0 0 (\d+(?:\.\d+)?) (\d+(?:\.\d+)?)"/);
    const width = vbMatch ? Math.ceil(Number(vbMatch[1])) : 300;
    const height = vbMatch ? Math.ceil(Number(vbMatch[2])) : 120;

    // Ensure explicit width/height attributes for consistent Image/Canvas rasterization
    if (!/\swidth="/.test(svg)) {
      svg = svg.replace("<svg ", `<svg width="${width}" height="${height}" `);
    }

    return {
      svg,
      width,
      height,
      validation,
    };
  } catch (err) {
    const message = err instanceof Error ? err.message : "Unable to encode barcode.";
    return {
      error: message,
      validation: {
        ...validation,
        valid: false,
        error: message,
      },
    };
  }
}
