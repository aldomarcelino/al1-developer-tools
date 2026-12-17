import { BRAND_COLORS } from "../../../lib/brand-colors.ts";
import { PDFDocument, rgb, degrees, StandardFonts, type PDFFont } from "pdf-lib";

export type AnnotationType =
  | "text"
  | "whiteout"
  | "redact"
  | "highlight"
  | "rectangle"
  | "circle"
  | "arrow"
  | "line"
  | "draw"
  | "image";

export type EditorToolMode =
  | "hand"
  | "select"
  | "editText"
  | "text"
  | "whiteout"
  | "redact"
  | "highlight"
  | "rectangle"
  | "circle"
  | "arrow"
  | "line"
  | "draw"
  | "image";

export interface PdfAnnotation {
  id: string;
  pageIndex: number;
  type: AnnotationType;
  /** Normalized X position (0 to 100%) */
  xPct: number;
  /** Normalized Y position (0 to 100%) */
  yPct: number;
  /** Normalized width (0 to 100%) */
  widthPct: number;
  /** Normalized height (0 to 100%) */
  heightPct: number;
  text?: string;
  fontSize?: number;
  fontFamily?: PdfFontFamily;
  color?: string;
  /** Opaque cover color for direct PDF text replacement */
  backgroundColor?: string;
  /** Original PDF text bounds covered when replacing existing PDF text */
  coverBox?: {
    xPct: number;
    yPct: number;
    widthPct: number;
    heightPct: number;
  };
  /** Source extracted PDF text block ID when editing existing PDF text */
  sourceTextId?: string;
  fillColor?: string;
  strokeColor?: string;
  strokeWidth?: number;
  opacity?: number;
  imageDataUrl?: string;
}

export interface PdfTextBlock {
  id: string;
  pageIndex: number;
  text: string;
  xPct: number;
  yPct: number;
  widthPct: number;
  heightPct: number;
  fontSize: number;
  fontFamily: PdfFontFamily;
  bgColor: string;
  textColor: string;
}

export interface PageInfo {
  pageIndex: number;
  pageNumber: number;
  width: number;
  height: number;
  rotation: number;
}

export type ResizeCorner = "nw" | "ne" | "sw" | "se";

export function resizeAnnotation(
  annotation: PdfAnnotation,
  corner: ResizeCorner,
  dx: number,
  dy: number,
  minWidth: number,
  minHeight: number
): PdfAnnotation {
  const west = corner.endsWith("w");
  const north = corner.startsWith("n");
  const { xPct: x, yPct: y, widthPct: width, heightPct: height } = annotation;
  if (width <= 0 || height <= 0) return annotation;
  const maxWidth = west ? x + width : 100 - x;
  const maxHeight = north ? y + height : 100 - y;
  const widthDelta = west ? -dx : dx;
  const heightDelta = north ? -dy : dy;
  let nextWidth: number;
  let nextHeight: number;
  let fontSize = annotation.fontSize;
  if (["text", "image", "draw"].includes(annotation.type)) {
    const delta =
      Math.abs(widthDelta / width) >= Math.abs(heightDelta / height)
        ? widthDelta / width
        : heightDelta / height;
    let maxFactor = Math.min(maxWidth / width, maxHeight / height);
    let minFactor = Math.max(minWidth / width, minHeight / height);
    if (annotation.type === "text") {
      const size = annotation.fontSize || 12;
      maxFactor = Math.min(maxFactor, 144 / size);
      minFactor = Math.max(minFactor, 6 / size);
    }
    const factor = Math.max(
      Math.min(minFactor, maxFactor),
      Math.min(1 + delta, maxFactor)
    );
    nextWidth = width * factor;
    nextHeight = height * factor;
    if (annotation.type === "text") fontSize = (annotation.fontSize || 12) * factor;
  } else {
    nextWidth = Math.min(maxWidth, Math.max(minWidth, width + widthDelta));
    nextHeight = Math.min(maxHeight, Math.max(minHeight, height + heightDelta));
  }
  return {
    ...annotation,
    xPct: west ? x + width - nextWidth : x,
    yPct: north ? y + height - nextHeight : y,
    widthPct: nextWidth,
    heightPct: nextHeight,
    fontSize,
  };
}

export interface ExportPdfOptions {
  annotations: PdfAnnotation[];
  pageRotations: Record<number, number>;
  deletedPages: number[];
  watermarkText?: string;
  addPageNumbers?: boolean;
}

export const FONT_OPTIONS = [
  {
    value: "Helvetica",
    label: "Helvetica",
    family: "Arial, Helvetica, sans-serif",
    weight: 400,
    style: "normal",
  },
  {
    value: "HelveticaBold",
    label: "Helvetica Bold",
    family: "Arial, Helvetica, sans-serif",
    weight: 700,
    style: "normal",
  },
  {
    value: "HelveticaOblique",
    label: "Helvetica Italic",
    family: "Arial, Helvetica, sans-serif",
    weight: 400,
    style: "italic",
  },
  {
    value: "HelveticaBoldOblique",
    label: "Helvetica Bold Italic",
    family: "Arial, Helvetica, sans-serif",
    weight: 700,
    style: "italic",
  },
  {
    value: "TimesRoman",
    label: "Times New Roman",
    family: '"Times New Roman", Times, serif',
    weight: 400,
    style: "normal",
  },
  {
    value: "TimesRomanBold",
    label: "Times New Roman Bold",
    family: '"Times New Roman", Times, serif',
    weight: 700,
    style: "normal",
  },
  {
    value: "TimesRomanItalic",
    label: "Times New Roman Italic",
    family: '"Times New Roman", Times, serif',
    weight: 400,
    style: "italic",
  },
  {
    value: "TimesRomanBoldItalic",
    label: "Times New Roman Bold Italic",
    family: '"Times New Roman", Times, serif',
    weight: 700,
    style: "italic",
  },
  {
    value: "Courier",
    label: "Courier",
    family: '"Courier New", Courier, monospace',
    weight: 400,
    style: "normal",
  },
  {
    value: "CourierBold",
    label: "Courier Bold",
    family: '"Courier New", Courier, monospace',
    weight: 700,
    style: "normal",
  },
  {
    value: "CourierOblique",
    label: "Courier Italic",
    family: '"Courier New", Courier, monospace',
    weight: 400,
    style: "italic",
  },
  {
    value: "CourierBoldOblique",
    label: "Courier Bold Italic",
    family: '"Courier New", Courier, monospace',
    weight: 700,
    style: "italic",
  },
] as const;

export type PdfFontFamily = (typeof FONT_OPTIONS)[number]["value"];

export function textFontStyle(family: PdfFontFamily = "Helvetica") {
  const option = FONT_OPTIONS.find((font) => font.value === family) ?? FONT_OPTIONS[0];
  return {
    fontFamily: option.family,
    fontWeight: option.weight,
    fontStyle: option.style,
  };
}

export const HIGHLIGHT_COLORS = [
  { value: BRAND_COLORS.lime, label: "Yellow" },
  { value: BRAND_COLORS.green, label: "Green" },
  { value: BRAND_COLORS.lilac, label: "Blue" },
  { value: BRAND_COLORS.lilac, label: "Pink" },
  { value: BRAND_COLORS.orange, label: "Orange" },
] as const;

export const TEXT_COLORS = [
  { value: BRAND_COLORS.ink, label: "Black" },
  { value: BRAND_COLORS.ink, label: "Slate" },
  { value: BRAND_COLORS.error, label: "Red" },
  { value: BRAND_COLORS.lilac, label: "Blue" },
  { value: BRAND_COLORS.success, label: "Green" },
  { value: BRAND_COLORS.surface, label: "White" },
] as const;

/**
 * Converts a hex color string (#RRGGBB or #RGB) into 0-1 RGB fractions for pdf-lib.
 */
export function hexToRgbFraction(hex: string): { r: number; g: number; b: number } {
  const clean = hex.replace("#", "").trim();
  if (clean.length === 3) {
    const r = parseInt(clean[0] + clean[0], 16) / 255;
    const g = parseInt(clean[1] + clean[1], 16) / 255;
    const b = parseInt(clean[2] + clean[2], 16) / 255;
    return { r, g, b };
  }
  if (clean.length === 6) {
    const r = parseInt(clean.substring(0, 2), 16) / 255;
    const g = parseInt(clean.substring(2, 4), 16) / 255;
    const b = parseInt(clean.substring(4, 6), 16) / 255;
    return { r, g, b };
  }
  return { r: 0, g: 0, b: 0 };
}

/**
 * Converts normalized percentage coordinates to PDF page points (bottom-left origin).
 */
export function percentToPdfCoords(
  xPct: number,
  yPct: number,
  widthPct: number,
  heightPct: number,
  pageWidth: number,
  pageHeight: number
) {
  const x = (xPct / 100) * pageWidth;
  const width = (widthPct / 100) * pageWidth;
  const height = (heightPct / 100) * pageHeight;
  // Screen Y is measured from top-left, PDF Y is measured from bottom-left
  const y = pageHeight - ((yPct + heightPct) / 100) * pageHeight;
  return { x, y, width, height };
}

/**
 * Converts screen pixel coordinates within the page canvas to normalized percentages.
 */
export function screenToPercent(
  screenX: number,
  screenY: number,
  screenWidth: number,
  screenHeight: number,
  viewportWidth: number,
  viewportHeight: number
) {
  if (viewportWidth <= 0 || viewportHeight <= 0) {
    return { xPct: 0, yPct: 0, widthPct: 0, heightPct: 0 };
  }
  return {
    xPct: Math.max(0, Math.min(100, (screenX / viewportWidth) * 100)),
    yPct: Math.max(0, Math.min(100, (screenY / viewportHeight) * 100)),
    widthPct: Math.max(0, Math.min(100, (screenWidth / viewportWidth) * 100)),
    heightPct: Math.max(0, Math.min(100, (screenHeight / viewportHeight) * 100)),
  };
}

/**
 * Decodes base64 data URL into a Uint8Array byte buffer.
 */
export function dataUrlToBytes(dataUrl: string): {
  bytes: Uint8Array;
  format: "png" | "jpeg";
} {
  const parts = dataUrl.split(",");
  if (parts.length < 2) {
    throw new Error("Invalid image data URL");
  }
  const isJpeg =
    dataUrl.startsWith("data:image/jpeg") || dataUrl.startsWith("data:image/jpg");
  const base64 = parts[1];
  const binaryString = atob(base64);
  const bytes = new Uint8Array(binaryString.length);
  for (let i = 0; i < binaryString.length; i++) {
    bytes[i] = binaryString.charCodeAt(i);
  }
  return { bytes, format: isJpeg ? "jpeg" : "png" };
}

export function sanitizeBaseFilename(filename: string): string {
  const withoutExt = filename.replace(/\.[^/.]+$/, "");
  const clean = withoutExt
    .replace(/[^\w\s.-]/g, "")
    .trim()
    .replace(/\s+/g, "-")
    .replace(/^\.+|\.+$/g, "");
  return clean || "edited-document";
}

export function formatFileSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

/**
 * Dynamically loads pdfjs-dist on client side and configures the local worker.
 */
export async function getPdfJs() {
  const pdfjs = await import("pdfjs-dist");

  if (typeof window !== "undefined" && !pdfjs.GlobalWorkerOptions.workerSrc) {
    const origin = window.location.origin;
    pdfjs.GlobalWorkerOptions.workerSrc = new URL(
      "/pdf.worker.min.mjs",
      origin
    ).toString();
  }

  return pdfjs;
}

function rgbToHex(r: number, g: number, b: number): string {
  const clamp = (n: number) => Math.max(0, Math.min(255, Math.round(n)));
  return (
    "#" +
    [clamp(r), clamp(g), clamp(b)].map((v) => v.toString(16).padStart(2, "0")).join("")
  );
}

function inferPdfFontFamily(fontName: string, styleFamily?: string): PdfFontFamily {
  const raw = `${fontName} ${styleFamily ?? ""}`.toLowerCase();
  const isBold = raw.includes("bold") || raw.includes("black") || raw.includes("heavy");
  const isItalic = raw.includes("italic") || raw.includes("oblique");
  if (raw.includes("mono") || raw.includes("courier") || raw.includes("consolas")) {
    if (isBold && isItalic) return "CourierBoldOblique";
    if (isBold) return "CourierBold";
    if (isItalic) return "CourierOblique";
    return "Courier";
  }
  if (
    raw.includes("serif") &&
    !raw.includes("sans-serif") &&
    !raw.includes("sans serif")
  ) {
    if (isBold && isItalic) return "TimesRomanBoldItalic";
    if (isBold) return "TimesRomanBold";
    if (isItalic) return "TimesRomanItalic";
    return "TimesRoman";
  }
  if (isBold && isItalic) return "HelveticaBoldOblique";
  if (isBold) return "HelveticaBold";
  if (isItalic) return "HelveticaOblique";
  return "Helvetica";
}

function sampleBlockColors(
  canvas: HTMLCanvasElement,
  xPx: number,
  yPx: number,
  wPx: number,
  hPx: number,
  dpr: number
): { bgColor: string; textColor: string } {
  const fallback = { bgColor: BRAND_COLORS.white, textColor: BRAND_COLORS.ink };
  const ctx = canvas.getContext("2d", { willReadFrequently: true });
  if (!ctx || canvas.width <= 0 || canvas.height <= 0) return fallback;

  const pad = 2;
  const sx = Math.max(0, Math.floor((xPx - pad) * dpr));
  const sy = Math.max(0, Math.floor((yPx - pad) * dpr));
  const sw = Math.min(canvas.width - sx, Math.max(2, Math.ceil((wPx + pad * 2) * dpr)));
  const sh = Math.min(canvas.height - sy, Math.max(2, Math.ceil((hPx + pad * 2) * dpr)));
  if (sw <= 1 || sh <= 1) return fallback;

  try {
    const img = ctx.getImageData(sx, sy, sw, sh).data;
    // Sample border pixels for background color
    const borderR: number[] = [];
    const borderG: number[] = [];
    const borderB: number[] = [];
    for (let x = 0; x < sw; x += Math.max(1, Math.floor(sw / 16))) {
      for (const y of [0, sh - 1]) {
        const idx = (y * sw + x) * 4;
        borderR.push(img[idx]);
        borderG.push(img[idx + 1]);
        borderB.push(img[idx + 2]);
      }
    }
    const median = (arr: number[]) => {
      if (!arr.length) return 255;
      const sorted = [...arr].sort((a, b) => a - b);
      return sorted[Math.floor(sorted.length / 2)];
    };
    const bgR = median(borderR);
    const bgG = median(borderG);
    const bgB = median(borderB);
    const bgColor =
      bgR > 244 && bgG > 244 && bgB > 244 ? BRAND_COLORS.white : rgbToHex(bgR, bgG, bgB);

    // Find pixel with highest contrast against background for ink color
    let bestDist = 0;
    let inkR = 25;
    let inkG = 26;
    let inkB = 21;
    const stepX = Math.max(1, Math.floor(sw / 24));
    const stepY = Math.max(1, Math.floor(sh / 12));
    for (let y = 1; y < sh - 1; y += stepY) {
      for (let x = 1; x < sw - 1; x += stepX) {
        const idx = (y * sw + x) * 4;
        const dr = img[idx] - bgR;
        const dg = img[idx + 1] - bgG;
        const db = img[idx + 2] - bgB;
        const dist = dr * dr + dg * dg + db * db;
        if (dist > bestDist) {
          bestDist = dist;
          inkR = img[idx];
          inkG = img[idx + 1];
          inkB = img[idx + 2];
        }
      }
    }
    const textColor = bestDist > 1600 ? rgbToHex(inkR, inkG, inkB) : BRAND_COLORS.ink;
    return { bgColor, textColor };
  } catch {
    return fallback;
  }
}

/**
 * Extracts editable text lines from a rendered PDF.js page, grouping adjacent
 * fragments on the same baseline and sampling their background & ink colors.
 */
export async function extractPageTextBlocks(
  page: {
    getTextContent: () => Promise<{
      items: Array<object>;
      styles?: Record<string, { fontFamily?: string }>;
    }>;
  },
  viewport: {
    width: number;
    height: number;
    scale: number;
    convertToViewportPoint: (x: number, y: number) => number[];
  },
  pageIndex: number,
  canvas: HTMLCanvasElement | null,
  dpr: number
): Promise<PdfTextBlock[]> {
  if (viewport.width <= 0 || viewport.height <= 0) return [];
  const textContent = await page.getTextContent();
  const styles = textContent.styles ?? {};

  interface RawSpan {
    str: string;
    x: number;
    y: number;
    right: number;
    bottom: number;
    baselineY: number;
    fontSizePt: number;
    fontFamily: PdfFontFamily;
  }

  const spans: RawSpan[] = [];
  for (const rawItem of textContent.items) {
    const item = rawItem as {
      str?: string;
      transform?: number[];
      width?: number;
      height?: number;
      fontName?: string;
    };
    if (!item.str || !item.str.trim() || !item.transform || item.transform.length < 6) {
      continue;
    }
    const [a, b, c, d, tx, ty] = item.transform;
    const fontSizePt = Math.max(6, Math.min(144, Math.hypot(c, d) || item.height || 12));
    const pdfW = Math.max(item.width || 0, fontSizePt * 0.4 * item.str.length);
    const pdfH = Math.max(item.height || 0, fontSizePt);

    const [vx1, vy1] = viewport.convertToViewportPoint(tx, ty);
    const [vx2, vy2] = viewport.convertToViewportPoint(tx + pdfW, ty + pdfH);
    // Ignore strongly rotated/vertical text for now to keep inline boxes accurate
    if (Math.abs(b) > Math.abs(a) * 0.35 && Math.abs(a) > 0.01) continue;

    const left = Math.min(vx1, vx2);
    const right = Math.max(vx1, vx2);
    const top = Math.min(vy1, vy2);
    const bottom = Math.max(vy1, vy2);
    const w = right - left;
    const h = bottom - top;
    if (w < 2 || h < 2) continue;

    spans.push({
      str: item.str,
      x: left,
      y: top,
      right,
      bottom,
      baselineY: vy1,
      fontSizePt,
      fontFamily: inferPdfFontFamily(
        item.fontName ?? "",
        item.fontName ? styles[item.fontName]?.fontFamily : undefined
      ),
    });
  }

  // Sort top-to-bottom, left-to-right
  spans.sort((u, v) => {
    const dy = u.baselineY - v.baselineY;
    if (Math.abs(dy) > Math.max(4, Math.min(u.bottom - u.y, v.bottom - v.y) * 0.45)) {
      return dy;
    }
    return u.x - v.x;
  });

  // Group adjacent spans on the same baseline into editable lines
  const merged: RawSpan[] = [];
  for (const span of spans) {
    const prev = merged[merged.length - 1];
    if (prev) {
      const prevH = prev.bottom - prev.y;
      const sameLine =
        Math.abs(span.baselineY - prev.baselineY) <= Math.max(4, prevH * 0.45);
      const gap = span.x - prev.right;
      const maxGap = Math.max(8, prevH * 0.9);
      const sameFontScale =
        Math.abs(span.fontSizePt - prev.fontSizePt) <= Math.max(2, prev.fontSizePt * 0.2);
      if (sameLine && gap >= -prevH * 0.4 && gap <= maxGap && sameFontScale) {
        const needsSpace =
          gap > prevH * 0.16 && !prev.str.endsWith(" ") && !span.str.startsWith(" ");
        prev.str = `${prev.str}${needsSpace ? " " : ""}${span.str}`;
        prev.x = Math.min(prev.x, span.x);
        prev.y = Math.min(prev.y, span.y);
        prev.right = Math.max(prev.right, span.right);
        prev.bottom = Math.max(prev.bottom, span.bottom);
        continue;
      }
    }
    merged.push({ ...span });
  }

  return merged.map((span, idx) => {
    const w = Math.max(10, span.right - span.x);
    const h = Math.max(10, span.bottom - span.y);
    const sampled = canvas
      ? sampleBlockColors(canvas, span.x, span.y, w, h, dpr)
      : { bgColor: BRAND_COLORS.white, textColor: BRAND_COLORS.ink };

    return {
      id: `p${pageIndex}-t${idx}-${Math.round(span.x)}-${Math.round(span.y)}`,
      pageIndex,
      text: span.str,
      xPct: Math.max(0, Math.min(99, (span.x / viewport.width) * 100)),
      yPct: Math.max(0, Math.min(99, (span.y / viewport.height) * 100)),
      widthPct: Math.max(1, Math.min(100, (w / viewport.width) * 100)),
      heightPct: Math.max(1, Math.min(100, (h / viewport.height) * 100)),
      fontSize: Math.round(span.fontSizePt * 10) / 10,
      fontFamily: span.fontFamily,
      bgColor: sampled.bgColor,
      textColor: sampled.textColor,
    };
  });
}

/**
 * Exports edited PDF by applying annotations, rotations, and removals to original PDF bytes.
 */
export async function exportEditedPdf(
  originalPdfBytes: Uint8Array,
  options: ExportPdfOptions
): Promise<Uint8Array> {
  const pdfDoc = await PDFDocument.load(originalPdfBytes, { ignoreEncryption: true });

  const fonts = new Map<PdfFontFamily, PDFFont>();

  // Group annotations by pageIndex
  const annotationsByPage = new Map<number, PdfAnnotation[]>();
  for (const ann of options.annotations) {
    const list = annotationsByPage.get(ann.pageIndex) ?? [];
    list.push(ann);
    annotationsByPage.set(ann.pageIndex, list);
  }

  const pages = pdfDoc.getPages();

  // 2. Apply modifications to each original page
  for (let i = 0; i < pages.length; i++) {
    const page = pages[i];
    const { width: pageWidth, height: pageHeight } = page.getSize();

    // Apply rotation delta if set
    const additionalRotation = options.pageRotations[i] || 0;
    if (additionalRotation !== 0) {
      const currentRotation = page.getRotation().angle;
      page.setRotation(degrees((currentRotation + additionalRotation) % 360));
    }

    // Apply annotations for this page
    const pageAnnotations = annotationsByPage.get(i) || [];
    for (const ann of pageAnnotations) {
      const { x, y, width, height } = percentToPdfCoords(
        ann.xPct,
        ann.yPct,
        ann.widthPct,
        ann.heightPct,
        pageWidth,
        pageHeight
      );

      switch (ann.type) {
        case "whiteout": {
          page.drawRectangle({
            x,
            y,
            width,
            height,
            color: rgb(1, 1, 1),
          });
          break;
        }

        case "redact": {
          page.drawRectangle({
            x,
            y,
            width,
            height,
            color: rgb(0, 0, 0),
          });
          break;
        }

        case "line": {
          const strokeFrac = hexToRgbFraction(ann.strokeColor || BRAND_COLORS.lilac);
          page.drawLine({
            start: { x, y: y + height },
            end: { x: x + width, y },
            thickness: ann.strokeWidth ?? 2,
            color: rgb(strokeFrac.r, strokeFrac.g, strokeFrac.b),
          });
          break;
        }

        case "arrow": {
          const strokeFrac = hexToRgbFraction(ann.strokeColor || BRAND_COLORS.lilac);
          const thick = ann.strokeWidth ?? 2;
          const startX = x;
          const startY = y + height;
          const endX = x + width;
          const endY = y;
          page.drawLine({
            start: { x: startX, y: startY },
            end: { x: endX, y: endY },
            thickness: thick,
            color: rgb(strokeFrac.r, strokeFrac.g, strokeFrac.b),
          });
          const angle = Math.atan2(endY - startY, endX - startX);
          const headLen = Math.max(10, thick * 3.5);
          const spread = Math.PI / 6;
          page.drawLine({
            start: { x: endX, y: endY },
            end: {
              x: endX - headLen * Math.cos(angle - spread),
              y: endY - headLen * Math.sin(angle - spread),
            },
            thickness: thick,
            color: rgb(strokeFrac.r, strokeFrac.g, strokeFrac.b),
          });
          page.drawLine({
            start: { x: endX, y: endY },
            end: {
              x: endX - headLen * Math.cos(angle + spread),
              y: endY - headLen * Math.sin(angle + spread),
            },
            thickness: thick,
            color: rgb(strokeFrac.r, strokeFrac.g, strokeFrac.b),
          });
          break;
        }

        case "highlight": {
          const colorFrac = hexToRgbFraction(ann.color || BRAND_COLORS.lime);
          page.drawRectangle({
            x,
            y,
            width,
            height,
            color: rgb(colorFrac.r, colorFrac.g, colorFrac.b),
            opacity: ann.opacity ?? 0.35,
          });
          break;
        }

        case "text": {
          // If this is a direct PDF text replacement, cover the original text first
          if (ann.backgroundColor) {
            const bgFrac = hexToRgbFraction(ann.backgroundColor);
            const cover = ann.coverBox
              ? percentToPdfCoords(
                  ann.coverBox.xPct,
                  ann.coverBox.yPct,
                  ann.coverBox.widthPct,
                  ann.coverBox.heightPct,
                  pageWidth,
                  pageHeight
                )
              : { x, y, width, height };
            const pad = 1.5;
            page.drawRectangle({
              x: Math.max(0, cover.x - pad),
              y: Math.max(0, cover.y - pad),
              width: cover.width + pad * 2,
              height: cover.height + pad * 2,
              color: rgb(bgFrac.r, bgFrac.g, bgFrac.b),
            });
          }
          if (!ann.text) break;
          const family = ann.fontFamily || "Helvetica";
          let font = fonts.get(family);
          if (!font) {
            font = await pdfDoc.embedFont(StandardFonts[family]);
            fonts.set(family, font);
          }
          const fontSize = ann.fontSize || 12;
          const colorFrac = hexToRgbFraction(ann.color || BRAND_COLORS.ink);

          // For text, PDF baseline is near bottom of text box
          const lines = ann.text.split("\n");
          const lineHeight = fontSize * 1.25;

          // Draw each line from top down
          lines.forEach((line, index) => {
            const lineY =
              pageHeight - (ann.yPct / 100) * pageHeight - (index + 0.82) * lineHeight;
            page.drawText(line, {
              x,
              y: lineY,
              size: fontSize,
              font,
              color: rgb(colorFrac.r, colorFrac.g, colorFrac.b),
            });
          });
          break;
        }

        case "rectangle": {
          const strokeFrac = hexToRgbFraction(ann.strokeColor || BRAND_COLORS.lilac);
          const fillFrac =
            ann.fillColor && ann.fillColor !== "transparent"
              ? hexToRgbFraction(ann.fillColor)
              : null;

          page.drawRectangle({
            x,
            y,
            width,
            height,
            borderColor: rgb(strokeFrac.r, strokeFrac.g, strokeFrac.b),
            borderWidth: ann.strokeWidth ?? 2,
            color: fillFrac ? rgb(fillFrac.r, fillFrac.g, fillFrac.b) : undefined,
          });
          break;
        }

        case "circle": {
          const strokeFrac = hexToRgbFraction(ann.strokeColor || BRAND_COLORS.lilac);
          const fillFrac =
            ann.fillColor && ann.fillColor !== "transparent"
              ? hexToRgbFraction(ann.fillColor)
              : null;

          page.drawEllipse({
            x: x + width / 2,
            y: y + height / 2,
            xScale: width / 2,
            yScale: height / 2,
            borderColor: rgb(strokeFrac.r, strokeFrac.g, strokeFrac.b),
            borderWidth: ann.strokeWidth ?? 2,
            color: fillFrac ? rgb(fillFrac.r, fillFrac.g, fillFrac.b) : undefined,
          });
          break;
        }

        case "draw":
        case "image": {
          if (!ann.imageDataUrl) break;
          try {
            const { bytes, format } = dataUrlToBytes(ann.imageDataUrl);
            const embeddedImage =
              format === "jpeg"
                ? await pdfDoc.embedJpg(bytes)
                : await pdfDoc.embedPng(bytes);

            page.drawImage(embeddedImage, {
              x,
              y,
              width,
              height,
            });
          } catch {
            // Silently continue if image data corrupted
          }
          break;
        }
      }
    }
  }

  // 3. Remove deleted pages in descending order so indices remain stable
  if (options.deletedPages && options.deletedPages.length > 0) {
    const sortedDescending = [...new Set(options.deletedPages)].sort((a, b) => b - a);
    for (const pageIdx of sortedDescending) {
      if (pageIdx >= 0 && pageIdx < pdfDoc.getPageCount()) {
        pdfDoc.removePage(pageIdx);
      }
    }
  }

  // 4. Optional watermark and page numbers on remaining pages
  const watermark = options.watermarkText?.trim();
  if (watermark || options.addPageNumbers) {
    const helvetica = await pdfDoc.embedFont(StandardFonts.HelveticaBold);
    const regular = await pdfDoc.embedFont(StandardFonts.Helvetica);
    const total = pdfDoc.getPageCount();
    const safeWatermark = watermark?.replace(/[^\x20-\x7E\xA0-\xFF]/g, "?");

    for (let i = 0; i < total; i++) {
      const p = pdfDoc.getPage(i);
      const { width: pw, height: ph } = p.getSize();
      if (safeWatermark) {
        const size = Math.max(24, Math.min(54, Math.round(pw * 0.08)));
        const textW = helvetica.widthOfTextAtSize(safeWatermark, size);
        p.drawText(safeWatermark, {
          x: Math.max(24, (pw - textW * 0.7) / 2),
          y: ph / 2,
          size,
          font: helvetica,
          color: rgb(0.45, 0.48, 0.52),
          opacity: 0.22,
          rotate: degrees(32),
        });
      }
      if (options.addPageNumbers) {
        const label = `Page ${i + 1} of ${total}`;
        const labelW = regular.widthOfTextAtSize(label, 10);
        p.drawText(label, {
          x: (pw - labelW) / 2,
          y: 20,
          size: 10,
          font: regular,
          color: rgb(0.35, 0.38, 0.42),
        });
      }
    }
  }

  return await pdfDoc.save();
}
