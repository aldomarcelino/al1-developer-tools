import { BRAND_COLORS } from "../../../lib/brand-colors.ts";
import type { BarcodeFormatId } from "./formats.ts";
import { renderBarcodeSvg, type BarcodeAppearanceOptions } from "./render.ts";
import { svgToRasterBlob } from "./export.ts";

export type PaperPresetId =
  "a4" | "a5" | "letter" | "thermal-4x6" | "thermal-2x1" | "custom";

export interface PaperPreset {
  id: PaperPresetId;
  name: string;
  widthMm: number;
  heightMm: number;
  isThermal: boolean;
}

export const PAPER_PRESETS: readonly PaperPreset[] = [
  { id: "a4", name: "A4 (210 × 297 mm)", widthMm: 210, heightMm: 297, isThermal: false },
  { id: "a5", name: "A5 (148 × 210 mm)", widthMm: 148, heightMm: 210, isThermal: false },
  {
    id: "letter",
    name: "US Letter (215.9 × 279.4 mm)",
    widthMm: 215.9,
    heightMm: 279.4,
    isThermal: false,
  },
  {
    id: "thermal-4x6",
    name: "Thermal 4×6 in (101.6 × 152.4 mm)",
    widthMm: 101.6,
    heightMm: 152.4,
    isThermal: true,
  },
  {
    id: "thermal-2x1",
    name: "Thermal 2×1 in (50.8 × 25.4 mm)",
    widthMm: 50.8,
    heightMm: 25.4,
    isThermal: true,
  },
  { id: "custom", name: "Custom Size", widthMm: 210, heightMm: 297, isThermal: false },
] as const;

export type LabelLayoutTemplate = "compact" | "retail-tag" | "shipping" | "minimal";

export interface LabelSheetConfig {
  paperPreset: PaperPresetId;
  paperWidthMm: number;
  paperHeightMm: number;
  labelWidthMm: number;
  labelHeightMm: number;
  columns: number;
  rows: number;
  gapXMm: number;
  gapYMm: number;
  marginTopMm: number;
  marginLeftMm: number;
  align: "left" | "center" | "right";
  copies: number;
  startPosition: number; // 1-based slot index on first page
  template: LabelLayoutTemplate;
  showBarcode: boolean;
  productName: string;
  sku: string;
  price: string;
  customText: string;
}

export const DEFAULT_LABEL_CONFIG: LabelSheetConfig = {
  paperPreset: "a4",
  paperWidthMm: 210,
  paperHeightMm: 297,
  labelWidthMm: 62,
  labelHeightMm: 34,
  columns: 3,
  rows: 7,
  gapXMm: 4,
  gapYMm: 4,
  marginTopMm: 12,
  marginLeftMm: 8,
  align: "center",
  copies: 21,
  startPosition: 1,
  template: "retail-tag",
  showBarcode: true,
  productName: "Artisan Coffee Beans 250g",
  sku: "SKU-00412",
  price: "$14.90",
  customText: "",
};

export interface LabelCellPosition {
  pageIndex: number;
  row: number;
  col: number;
  xMm: number;
  yMm: number; // from top of page
  copyIndex: number;
}

export interface LabelSheetMetrics {
  labelsPerPage: number;
  totalLabels: number;
  totalPages: number;
  usedWidthMm: number;
  usedHeightMm: number;
  overflowWarnings: string[];
  cells: LabelCellPosition[];
}

const MM_TO_PT = 72 / 25.4;

export function computeLabelSheetLayout(config: LabelSheetConfig): LabelSheetMetrics {
  const cols = Math.max(1, Math.min(20, Math.floor(config.columns) || 1));
  const rows = Math.max(1, Math.min(40, Math.floor(config.rows) || 1));
  const labelsPerPage = cols * rows;
  const totalLabels = Math.max(1, Math.min(2000, Math.floor(config.copies) || 1));
  const startOffset = Math.max(
    0,
    Math.min(labelsPerPage - 1, (Math.floor(config.startPosition) || 1) - 1)
  );
  const totalSlotsNeeded = startOffset + totalLabels;
  const totalPages = Math.max(1, Math.ceil(totalSlotsNeeded / labelsPerPage));

  const usedWidthMm =
    config.marginLeftMm +
    cols * config.labelWidthMm +
    Math.max(0, cols - 1) * config.gapXMm;
  const usedHeightMm =
    config.marginTopMm +
    rows * config.labelHeightMm +
    Math.max(0, rows - 1) * config.gapYMm;

  const overflowWarnings: string[] = [];
  if (usedWidthMm > config.paperWidthMm + 0.05) {
    overflowWarnings.push(
      `Horizontal overflow: labels need ${usedWidthMm.toFixed(1)} mm, paper width is ${config.paperWidthMm.toFixed(1)} mm.`
    );
  }
  if (usedHeightMm > config.paperHeightMm + 0.05) {
    overflowWarnings.push(
      `Vertical overflow: labels need ${usedHeightMm.toFixed(1)} mm, paper height is ${config.paperHeightMm.toFixed(1)} mm.`
    );
  }
  if (config.labelWidthMm < 20 || config.labelHeightMm < 12) {
    overflowWarnings.push(
      "Label size is very small; verify scanner readability after printing."
    );
  }

  const cells: LabelCellPosition[] = [];
  for (let i = 0; i < totalLabels; i++) {
    const slot = startOffset + i;
    const pageIndex = Math.floor(slot / labelsPerPage);
    const inPage = slot % labelsPerPage;
    const row = Math.floor(inPage / cols);
    const col = inPage % cols;
    const xMm = config.marginLeftMm + col * (config.labelWidthMm + config.gapXMm);
    const yMm = config.marginTopMm + row * (config.labelHeightMm + config.gapYMm);

    cells.push({
      pageIndex,
      row,
      col,
      xMm,
      yMm,
      copyIndex: i,
    });
  }

  return {
    labelsPerPage,
    totalLabels,
    totalPages,
    usedWidthMm,
    usedHeightMm,
    overflowWarnings,
    cells,
  };
}

/**
 * Generates a print-ready PDF at exact millimeter physical dimensions using lazy-loaded pdf-lib.
 */
export async function exportLabelSheetPdf(params: {
  config: LabelSheetConfig;
  formatId: BarcodeFormatId;
  barcodeValue: string;
  appearance: BarcodeAppearanceOptions;
}): Promise<Blob> {
  const { config, formatId, barcodeValue, appearance } = params;
  const metrics = computeLabelSheetLayout(config);
  const { PDFDocument, StandardFonts, rgb } = await import("pdf-lib");

  const doc = await PDFDocument.create();
  const fontRegular = await doc.embedFont(StandardFonts.Helvetica);
  const fontBold = await doc.embedFont(StandardFonts.HelveticaBold);

  const pageWidthPt = config.paperWidthMm * MM_TO_PT;
  const pageHeightPt = config.paperHeightMm * MM_TO_PT;

  let embeddedBarcode: Awaited<ReturnType<typeof doc.embedPng>> | null = null;
  let barcodeAspect = 2.4;

  if (config.showBarcode) {
    const rendered = renderBarcodeSvg(formatId, barcodeValue, {
      ...appearance,
      transparentBg: false,
      bgColor: BRAND_COLORS.surface,
    });
    if ("error" in rendered) {
      throw new Error(rendered.error);
    }
    const pngBlob = await svgToRasterBlob(
      rendered.svg,
      rendered.width,
      rendered.height,
      "png",
      3,
      BRAND_COLORS.surface
    );
    const pngBytes = new Uint8Array(await pngBlob.arrayBuffer());
    embeddedBarcode = await doc.embedPng(pngBytes);
    barcodeAspect = rendered.width / Math.max(1, rendered.height);
  }

  const pages = Array.from({ length: metrics.totalPages }, () =>
    doc.addPage([pageWidthPt, pageHeightPt])
  );

  for (const cell of metrics.cells) {
    const page = pages[cell.pageIndex];
    const xPt = cell.xMm * MM_TO_PT;
    const wPt = config.labelWidthMm * MM_TO_PT;
    const hPt = config.labelHeightMm * MM_TO_PT;
    // pdf-lib origin is bottom-left
    const yBottomPt = pageHeightPt - (cell.yMm + config.labelHeightMm) * MM_TO_PT;
    const padPt = Math.min(8, wPt * 0.06, hPt * 0.08);

    // Subtle cut guide border
    page.drawRectangle({
      x: xPt,
      y: yBottomPt,
      width: wPt,
      height: hPt,
      borderColor: rgb(0.84, 0.84, 0.84),
      borderWidth: 0.5,
    });

    const innerW = Math.max(10, wPt - padPt * 2);
    let cursorTopY = yBottomPt + hPt - padPt;

    const drawLine = (
      text: string,
      size: number,
      bold = false,
      color = rgb(0.1, 0.1, 0.08)
    ) => {
      if (!text.trim()) return;
      const font = bold ? fontBold : fontRegular;
      const truncated = text.length > 42 ? `${text.slice(0, 40)}...` : text;
      const textWidth = font.widthOfTextAtSize(truncated, size);
      let tx = xPt + padPt;
      if (config.align === "center") tx = xPt + Math.max(padPt, (wPt - textWidth) / 2);
      else if (config.align === "right")
        tx = xPt + Math.max(padPt, wPt - padPt - textWidth);

      cursorTopY -= size;
      if (cursorTopY > yBottomPt + padPt) {
        page.drawText(truncated, { x: tx, y: cursorTopY, size, font, color });
      }
      cursorTopY -= 2.5;
    };

    if (config.template !== "minimal") {
      if (config.productName) {
        drawLine(config.productName, Math.min(10, Math.max(6.5, hPt * 0.11)), true);
      }
      const metaLine = [config.sku, config.price].filter(Boolean).join("  |  ");
      if (metaLine) {
        drawLine(
          metaLine,
          Math.min(8.5, Math.max(6, hPt * 0.09)),
          false,
          rgb(0.32, 0.32, 0.32)
        );
      }
    }

    if (embeddedBarcode) {
      const footerReserve = config.customText ? 11 : 0;
      const availH = Math.max(14, cursorTopY - (yBottomPt + padPt + footerReserve));
      let drawW = innerW;
      let drawH = drawW / barcodeAspect;
      if (drawH > availH) {
        drawH = availH;
        drawW = drawH * barcodeAspect;
      }
      let bx = xPt + padPt;
      if (config.align === "center") bx = xPt + (wPt - drawW) / 2;
      else if (config.align === "right") bx = xPt + wPt - padPt - drawW;

      const by = Math.max(yBottomPt + padPt + footerReserve, cursorTopY - drawH);
      page.drawImage(embeddedBarcode, {
        x: bx,
        y: by,
        width: drawW,
        height: drawH,
      });
    }

    if (config.customText) {
      const size = Math.min(7.5, Math.max(5.5, hPt * 0.08));
      const textWidth = fontRegular.widthOfTextAtSize(config.customText, size);
      let tx = xPt + padPt;
      if (config.align === "center") tx = xPt + Math.max(padPt, (wPt - textWidth) / 2);
      else if (config.align === "right")
        tx = xPt + Math.max(padPt, wPt - padPt - textWidth);
      page.drawText(config.customText, {
        x: tx,
        y: yBottomPt + padPt,
        size,
        font: fontRegular,
        color: rgb(0.35, 0.35, 0.35),
      });
    }
  }

  const pdfBytes = await doc.save();
  return new Blob([pdfBytes.buffer as ArrayBuffer], { type: "application/pdf" });
}
