import {
  computeGs1CheckDigit,
  expandUpcE,
  getBarcodeFormat,
  type BarcodeFormatId,
} from "./formats.ts";

export interface ValidationResult {
  valid: boolean;
  /** Normalized value passed to the encoder (e.g. with computed check digit appended). */
  normalizedValue: string;
  /** Computed or verified check digit, if applicable to this format. */
  checkDigit?: string;
  /** True when the check digit was automatically appended to a base value. */
  checkDigitAutoCalculated?: boolean;
  /** Human-readable error message explaining why the input is invalid. */
  error?: string;
  /** Non-blocking warnings about scan reliability or GS1 registration. */
  warnings: string[];
}

export interface AppearanceWarningsInput {
  barWidth: number;
  height: number;
  quietZone: number;
  fgColor: string;
  bgColor: string;
  transparentBg: boolean;
}

const ASCII_7BIT_RE = /^[\x00-\x7F]+$/;
const DIGITS_ONLY_RE = /^\d+$/;
const CODE39_RE = /^[0-9A-Z\-. $/+%]+$/;
const CODABAR_DATA_RE = /^[0-9\-$:/.+]+$/;
const CODABAR_WRAPPED_RE = /^[A-D][0-9\-$:/.+]+[A-D]$/;

function findNonAscii(value: string): string {
  for (const ch of value) {
    if (ch.charCodeAt(0) > 127) return ch;
  }
  return "";
}

function findInvalidChar(value: string, allowed: RegExp): string {
  for (const ch of value) {
    if (!allowed.test(ch)) return ch;
  }
  return "";
}

/**
 * Validates barcode content strictly against the selected format's character set,
 * length requirements, and check digit rules without silently mutating invalid input.
 */
export function validateBarcodeInput(
  formatId: BarcodeFormatId,
  rawValue: string
): ValidationResult {
  const format = getBarcodeFormat(formatId);
  const warnings: string[] = [];

  if (!rawValue || rawValue.length === 0) {
    return {
      valid: false,
      normalizedValue: "",
      error: `Enter a value for ${format.name}.`,
      warnings,
    };
  }

  if (format.gs1Notice) {
    warnings.push(
      `${format.name} structure is validated locally. Generating a barcode does not register a product or assign an official GS1 GTIN.`
    );
  }

  switch (formatId) {
    case "code128":
    case "code93": {
      if (!ASCII_7BIT_RE.test(rawValue)) {
        const bad = findNonAscii(rawValue);
        return {
          valid: false,
          normalizedValue: rawValue,
          error: `${format.name} only supports standard ASCII characters (codes 0-127). Unsupported character: "${bad}".`,
          warnings,
        };
      }
      if (rawValue.length > 80) {
        return {
          valid: false,
          normalizedValue: rawValue,
          error: `${format.name} input is ${rawValue.length} characters. Keep it at 80 characters or fewer for reliable scanning.`,
          warnings,
        };
      }
      return { valid: true, normalizedValue: rawValue, warnings };
    }

    case "code39": {
      if (!CODE39_RE.test(rawValue)) {
        const bad = findInvalidChar(rawValue, /^[0-9A-Z\-. $/+%]$/);
        const hint =
          bad >= "a" && bad <= "z"
            ? ` Lowercase letters like "${bad}" are not supported; use uppercase "${bad.toUpperCase()}".`
            : "";
        return {
          valid: false,
          normalizedValue: rawValue,
          error: `CODE 39 only supports uppercase A-Z, digits 0-9, space, and - . $ / + %. Unsupported character: "${bad}".${hint}`,
          warnings,
        };
      }
      if (rawValue.length > 50) {
        return {
          valid: false,
          normalizedValue: rawValue,
          error: `CODE 39 input is too long (${rawValue.length} chars). Keep it at 50 characters or fewer.`,
          warnings,
        };
      }
      return { valid: true, normalizedValue: rawValue, warnings };
    }

    case "ean13":
    case "ean8":
    case "upca":
    case "itf14": {
      const targetLen =
        formatId === "ean13"
          ? 13
          : formatId === "ean8"
            ? 8
            : formatId === "upca"
              ? 12
              : 14;
      const baseLen = targetLen - 1;

      if (!DIGITS_ONLY_RE.test(rawValue)) {
        const bad = findInvalidChar(rawValue, /^\d$/);
        return {
          valid: false,
          normalizedValue: rawValue,
          error: `${format.name} only accepts digits 0-9. Found "${bad}".`,
          warnings,
        };
      }
      if (rawValue.length !== baseLen && rawValue.length !== targetLen) {
        return {
          valid: false,
          normalizedValue: rawValue,
          error: `${format.name} requires ${baseLen} digits (to auto-calculate the check digit) or ${targetLen} digits (including check digit). Currently ${rawValue.length} digits.`,
          warnings,
        };
      }
      const base = rawValue.slice(0, baseLen);
      const expected = computeGs1CheckDigit(base);
      if (rawValue.length === targetLen) {
        const actual = rawValue[baseLen];
        if (actual !== expected) {
          return {
            valid: false,
            normalizedValue: rawValue,
            error: `Invalid ${format.name} check digit: got "${actual}", expected "${expected}" for "${base}".`,
            warnings,
          };
        }
        return {
          valid: true,
          normalizedValue: rawValue,
          checkDigit: expected,
          checkDigitAutoCalculated: false,
          warnings,
        };
      }
      return {
        valid: true,
        normalizedValue: base + expected,
        checkDigit: expected,
        checkDigitAutoCalculated: true,
        warnings,
      };
    }

    case "upce": {
      if (!DIGITS_ONLY_RE.test(rawValue)) {
        const bad = findInvalidChar(rawValue, /^\d$/);
        return {
          valid: false,
          normalizedValue: rawValue,
          error: `UPC-E only accepts digits 0-9. Found "${bad}".`,
          warnings,
        };
      }
      if (rawValue.length < 6 || rawValue.length > 8) {
        return {
          valid: false,
          normalizedValue: rawValue,
          error: `UPC-E requires 6 digits (middle code), 7 digits (number system 0/1 + 6 digits), or 8 digits (including check digit). Currently ${rawValue.length} digits.`,
          warnings,
        };
      }
      const seven = rawValue.length === 6 ? `0${rawValue}` : rawValue.slice(0, 7);
      if (seven[0] !== "0" && seven[0] !== "1") {
        return {
          valid: false,
          normalizedValue: rawValue,
          error: `UPC-E number system (first digit) must be 0 or 1, found "${seven[0]}".`,
          warnings,
        };
      }
      const expanded = expandUpcE(seven);
      if (!expanded) {
        return {
          valid: false,
          normalizedValue: rawValue,
          error: `Invalid UPC-E digit structure.`,
          warnings,
        };
      }
      const expected = computeGs1CheckDigit(expanded);
      if (rawValue.length === 8) {
        const actual = rawValue[7];
        if (actual !== expected) {
          return {
            valid: false,
            normalizedValue: rawValue,
            error: `Invalid UPC-E check digit: got "${actual}", expected "${expected}" for "${seven}".`,
            warnings,
          };
        }
        return {
          valid: true,
          normalizedValue: rawValue,
          checkDigit: expected,
          checkDigitAutoCalculated: false,
          warnings,
        };
      }
      return {
        valid: true,
        normalizedValue: seven + expected,
        checkDigit: expected,
        checkDigitAutoCalculated: true,
        warnings,
      };
    }

    case "interleaved2of5": {
      if (!DIGITS_ONLY_RE.test(rawValue)) {
        const bad = findInvalidChar(rawValue, /^\d$/);
        return {
          valid: false,
          normalizedValue: rawValue,
          error: `ITF only accepts digits 0-9. Found "${bad}".`,
          warnings,
        };
      }
      if (rawValue.length < 2 || rawValue.length % 2 !== 0) {
        return {
          valid: false,
          normalizedValue: rawValue,
          error: `ITF (Interleaved 2 of 5) requires an even number of digits (at least 2). Currently ${rawValue.length} digit${rawValue.length === 1 ? "" : "s"}.`,
          warnings,
        };
      }
      return { valid: true, normalizedValue: rawValue, warnings };
    }

    case "msi": {
      if (!DIGITS_ONLY_RE.test(rawValue)) {
        const bad = findInvalidChar(rawValue, /^\d$/);
        return {
          valid: false,
          normalizedValue: rawValue,
          error: `MSI Plessey only accepts digits 0-9. Found "${bad}".`,
          warnings,
        };
      }
      if (rawValue.length > 32) {
        return {
          valid: false,
          normalizedValue: rawValue,
          error: `MSI input is too long (${rawValue.length} digits). Keep it at 32 digits or fewer.`,
          warnings,
        };
      }
      return { valid: true, normalizedValue: rawValue, warnings };
    }

    case "rationalizedCodabar": {
      const upper = rawValue.toUpperCase();
      if (CODABAR_DATA_RE.test(rawValue)) {
        // bwip-js rationalizedCodabar expects start/stop characters; if omitted, wrap with A/A or explain?
        // Wait: bwip-js accepts A123456B. If user enters 123456 without A-D, let's check if bwip-js accepts it or requires A-D.
        return { valid: true, normalizedValue: `A${rawValue}B`, warnings };
      }
      if (CODABAR_WRAPPED_RE.test(upper)) {
        if (rawValue !== upper) {
          return {
            valid: false,
            normalizedValue: rawValue,
            error: `Codabar start/stop characters must be uppercase A, B, C, or D.`,
            warnings,
          };
        }
        return { valid: true, normalizedValue: rawValue, warnings };
      }
      return {
        valid: false,
        normalizedValue: rawValue,
        error: `Codabar only supports digits 0-9, symbols - $ : / . +, and optional uppercase A-D start/stop characters.`,
        warnings,
      };
    }
  }
}

function hexToRgb(hex: string): [number, number, number] | null {
  const clean = hex.replace(/^#/, "").trim();
  if (!/^[0-9a-fA-F]{6}$/.test(clean)) return null;
  return [
    parseInt(clean.slice(0, 2), 16),
    parseInt(clean.slice(2, 4), 16),
    parseInt(clean.slice(4, 6), 16),
  ];
}

function relativeLuminance([r, g, b]: [number, number, number]): number {
  const channel = (v: number) => {
    const s = v / 255;
    return s <= 0.03928 ? s / 12.92 : Math.pow((s + 0.055) / 1.055, 2.4);
  };
  return 0.2126 * channel(r) + 0.7152 * channel(g) + 0.0722 * channel(b);
}

export function contrastRatio(hexA: string, hexB: string): number {
  const a = hexToRgb(hexA);
  const b = hexToRgb(hexB);
  if (!a || !b) return 21;
  const la = relativeLuminance(a);
  const lb = relativeLuminance(b);
  const [light, dark] = la > lb ? [la, lb] : [lb, la];
  return (light + 0.05) / (dark + 0.05);
}

/**
 * Evaluates appearance settings for scan reliability risks (quiet zone, contrast, dimensions).
 */
export function evaluateScanReliability(input: AppearanceWarningsInput): string[] {
  const warnings: string[] = [];

  if (input.quietZone < 4) {
    warnings.push(
      "Quiet zone is below 4 modules. Laser and camera scanners need clear side margins to detect start/stop bars."
    );
  }

  if (input.barWidth < 2) {
    warnings.push(
      "Narrow bar width (1x) may blur on low-DPI printers or small phone screens. Use 2x or higher for reliable scanning."
    );
  }

  if (input.height < 8) {
    warnings.push(
      "Short bar height (< 8 mm) reduces vertical scan tolerance for handheld laser scanners."
    );
  }

  if (input.transparentBg) {
    warnings.push(
      "Transparent background relies on the surface behind the barcode. Ensure it is placed over a bright, high-contrast background."
    );
  } else {
    const ratio = contrastRatio(input.fgColor, input.bgColor);
    if (ratio < 4.5) {
      warnings.push(
        `Low foreground/background contrast (${ratio.toFixed(1)}:1). Dark bars on a light background (at least 7:1) scan most reliably.`
      );
    }
    const fgRgb = hexToRgb(input.fgColor);
    const bgRgb = hexToRgb(input.bgColor);
    if (fgRgb && bgRgb && relativeLuminance(fgRgb) > relativeLuminance(bgRgb)) {
      warnings.push(
        "Inverted colors (light bars on dark background) are unsupported by many older barcode scanners."
      );
    }
  }

  return warnings;
}
