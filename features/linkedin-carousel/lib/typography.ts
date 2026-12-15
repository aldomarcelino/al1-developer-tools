import { BRAND_COLORS } from "../../../lib/brand-colors.ts";
import type { Font } from "./project";

const faces: Record<Font, string> = {
  sans: "Arial, sans-serif",
  serif: "Georgia, serif",
  mono: '"JetBrains Mono", monospace',
  geometric: "Manrope, Arial, sans-serif",
  condensed: '"Arial Narrow", "Roboto Condensed", Arial, sans-serif',
  professional: "Inter, Arial, sans-serif",
};

type Style = {
  font: Font;
  size: number;
  color: string;
  bold?: boolean;
  italic?: boolean;
  underline?: boolean;
  highlight?: string;
  tracking?: number;
};
type Run = Style & { value: string };
type Part = Run & { width: number };
type Flow = {
  width: number;
  lineHeight?: number;
  align?: CanvasTextAlign;
  bottom?: number;
  highlight?: string;
  preserveWhitespace?: boolean;
};
const graphemes = new Intl.Segmenter(undefined, { granularity: "grapheme" });
const fontLoads = new Map<Font, Promise<unknown>>();

export function loadFont(font: Font) {
  const existing = fontLoads.get(font);
  if (existing) return existing;
  const pending = Promise.allSettled([
    document.fonts.load(`400 24px ${faces[font]}`),
    document.fonts.load(`700 24px ${faces[font]}`),
  ]);
  fontLoads.set(font, pending);
  return pending;
}

function apply(context: CanvasRenderingContext2D, style: Style) {
  context.font = `${style.italic ? "italic " : ""}${style.bold ? 700 : 400} ${style.size}px ${faces[style.font]}`;
  if ("letterSpacing" in context) context.letterSpacing = `${style.tracking ?? 0}px`;
}
export function inlineRuns(line: string, style: Style, highlight?: string): Run[] {
  const runs: Run[] = [];
  // Delimiters are presentation only. Links show their label and destination as plain text.
  const regex =
    /(`[^`]+\`|\*\*[^*]+\*\*|__[^_]+__|\*[^*]+\*|_[^_]+_|==[^=]+==|<u>[^<]+<\/u>)/g;
  let previous = 0;
  for (const match of line.matchAll(regex)) {
    const at = match.index;
    const value = match[0];
    if (at > previous) runs.push({ ...style, value: line.slice(previous, at) });
    if (value.startsWith("`"))
      runs.push({ ...style, font: "mono", value: value.slice(1, -1) });
    else if (value.startsWith("<u>"))
      runs.push({ ...style, underline: true, value: value.slice(3, -4) });
    else if (value.startsWith("=="))
      runs.push({ ...style, highlight, value: value.slice(2, -2) });
    else if (value.startsWith("**") || value.startsWith("__"))
      runs.push({ ...style, bold: true, value: value.slice(2, -2) });
    else runs.push({ ...style, italic: true, value: value.slice(1, -1) });
    previous = at + value.length;
  }
  if (previous < line.length) runs.push({ ...style, value: line.slice(previous) });
  return runs;
}

export function paintRuns(
  context: CanvasRenderingContext2D,
  lines: Run[][],
  x: number,
  start: number,
  flow: Flow,
  defaultSize: number
) {
  let y = start;
  let overflow = false;
  let row: Part[] = [];
  let width = 0;
  const lineHeight = defaultSize * (flow.lineHeight ?? 1.24);
  context.textBaseline = "top";
  context.textAlign = "left";

  function flush() {
    if (y + lineHeight > (flow.bottom ?? Infinity)) {
      overflow = true;
      return;
    }
    let left = x;
    if (flow.align === "center") left += (flow.width - width) / 2;
    if (flow.align === "right") left += flow.width - width;
    for (const part of row) {
      apply(context, part);
      if (part.highlight) {
        context.fillStyle = part.highlight;
        context.fillRect(left, y, part.width, part.size * 1.03);
      }
      context.fillStyle = part.color;
      context.fillText(part.value, left, y);
      if (part.underline)
        context.fillRect(
          left,
          y + part.size * 1.04,
          part.width,
          Math.max(1, part.size * 0.045)
        );
      left += part.width;
    }
    y += lineHeight;
    row = [];
    width = 0;
  }

  for (const line of lines) {
    for (const run of line) {
      if (overflow) break;
      apply(context, run);
      for (const value of run.value.match(/\s+|\S+/gu) ?? []) {
        apply(context, run);
        const measured = context.measureText(value).width;
        if (width + measured > flow.width && row.length) flush();
        if (overflow) break;
        if (measured <= flow.width) {
          if (!flow.preserveWhitespace && !row.length && !value.trim()) continue;
          row.push({ ...run, value, width: measured });
          width += measured;
          continue;
        }
        for (const { segment } of graphemes.segment(value)) {
          apply(context, run);
          const advance = context.measureText(segment).width;
          if (width + advance > flow.width && row.length) flush();
          if (overflow) break;
          if (advance > flow.width) {
            overflow = true;
            break;
          }
          row.push({ ...run, value: segment, width: advance });
          width += advance;
        }
      }
    }
    if (overflow) break;
    flush();
    if (overflow) break;
  }
  return { y, overflow };
}

export function paintText(
  context: CanvasRenderingContext2D,
  value: string,
  x: number,
  y: number,
  style: Style,
  flow: Flow
) {
  if (!value.trim()) return { y, overflow: false };
  const lines = value.split("\n").map((line) => inlineRuns(line, style, flow.highlight));
  return paintRuns(context, lines, x, y, flow, style.size);
}

export function luminance(hex: string) {
  const channels = [1, 3, 5]
    .map((offset) => parseInt(hex.slice(offset, offset + 2), 16) / 255)
    .map((value) =>
      value <= 0.04045 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4
    );
  return channels[0] * 0.2126 + channels[1] * 0.7152 + channels[2] * 0.0722;
}
export function contrast(foreground: string, background: string) {
  const values = [luminance(foreground), luminance(background)];
  return (Math.max(...values) + 0.05) / (Math.min(...values) + 0.05);
}
export function inkOn(color: string) {
  return contrast(BRAND_COLORS.ink, color) >= contrast(BRAND_COLORS.surface, color)
    ? BRAND_COLORS.ink
    : BRAND_COLORS.surface;
}
