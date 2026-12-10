import { BRAND_COLORS } from "../../../lib/brand-colors.ts";
import type {
  LoadedPortrait,
  PaperPresetId,
  PrintSheetConfig,
} from "../types.ts";
import { renderPasFoto } from "./renderer.ts";
import { cmToPixels, resolveOutputDimensions } from "./size-math.ts";

export interface PaperDimensionCm {
  id: PaperPresetId;
  label: string;
  widthCm: number;
  heightCm: number;
  note: string;
}

export const PAPER_PRESETS: readonly PaperDimensionCm[] = [
  {
    id: "4r",
    label: "4R (4 × 6 inci)",
    widthCm: 10.16,
    heightCm: 15.24,
    note: "Ukuran kertas cetak foto standar (berbeda dengan pas foto 4 × 6 cm)",
  },
  {
    id: "3r",
    label: "3R (3,5 × 5 inci)",
    widthCm: 8.89,
    heightCm: 12.7,
    note: "Kertas foto ringkas",
  },
  {
    id: "5r",
    label: "5R (5 × 7 inci)",
    widthCm: 12.7,
    heightCm: 17.78,
    note: "Kertas foto sedang",
  },
  {
    id: "a4",
    label: "A4 (21 × 29,7 cm)",
    widthCm: 21,
    heightCm: 29.7,
    note: "Printer rumah / kantor",
  },
  {
    id: "a5",
    label: "A5 (14,8 × 21 cm)",
    widthCm: 14.8,
    heightCm: 21,
    note: "Setengah A4",
  },
  {
    id: "letter",
    label: "US Letter (8,5 × 11 inci)",
    widthCm: 21.59,
    heightCm: 27.94,
    note: "Kertas Letter",
  },
];

export interface PlacedPrintPhoto {
  pageIndex: number;
  xCm: number;
  yCm: number;
  widthCm: number;
  heightCm: number;
  rotated90: boolean;
  presetId: PrintSheetConfig["items"][number]["presetId"];
}

export interface ComputedPrintPlan {
  paperWidthCm: number;
  paperHeightCm: number;
  totalPages: number;
  placed: PlacedPrintPhoto[];
  unplacedCount: number;
  utilizationPct: number;
}

export function resolvePaperSizeCm(config: PrintSheetConfig): {
  widthCm: number;
  heightCm: number;
} {
  let w = config.customWidthCm;
  let h = config.customHeightCm;
  if (config.paper !== "custom") {
    const found = PAPER_PRESETS.find((p) => p.id === config.paper) ?? PAPER_PRESETS[0];
    w = found.widthCm;
    h = found.heightCm;
  }
  w = Math.max(4, Math.min(60, w));
  h = Math.max(4, Math.min(60, h));
  if (config.orientation === "landscape") {
    return { widthCm: Math.max(w, h), heightCm: Math.min(w, h) };
  }
  return { widthCm: Math.min(w, h), heightCm: Math.max(w, h) };
}

/**
 * Shelf-packing algorithm supporting mixed pas foto sizes, margins, spacing,
 * optional 90-degree rotation packing, and multi-page overflow.
 */
export function computePrintSheetPlan(
  config: PrintSheetConfig,
  dpi: number
): ComputedPrintPlan {
  const { widthCm: paperW, heightCm: paperH } = resolvePaperSizeCm(config);
  const marginCm = Math.max(0, config.marginMm / 10);
  const gapXCm = Math.max(0, config.spacingXMm / 10);
  const gapYCm = Math.max(0, config.spacingYMm / 10);
  const usableW = paperW - marginCm * 2;
  const usableH = paperH - marginCm * 2;

  // Expand all requested items sorted tallest-first for clean shelf packing
  const expanded: Array<{
    presetId: PrintSheetConfig["items"][number]["presetId"];
    wCm: number;
    hCm: number;
    rotated: boolean;
  }> = [];

  for (const item of config.items) {
    if (item.quantity <= 0) continue;
    const dims = resolveOutputDimensions(
      item.presetId,
      { width: 3, height: 4, unit: "cm" },
      dpi
    );
    let wCm = dims.widthCm;
    let hCm = dims.heightCm;
    let rotated = false;

    const fitsNormal = wCm <= usableW + 0.01 && hCm <= usableH + 0.01;
    const fitsRotated =
      config.allowRotatePacking && hCm <= usableW + 0.01 && wCm <= usableH + 0.01;

    if (!fitsNormal && fitsRotated) {
      [wCm, hCm] = [hCm, wCm];
      rotated = true;
    }

    for (let q = 0; q < item.quantity; q += 1) {
      expanded.push({ presetId: item.presetId, wCm, hCm, rotated });
    }
  }

  expanded.sort((a, b) => b.hCm - a.hCm);

  const placed: PlacedPrintPhoto[] = [];
  let unplacedCount = 0;
  let pageIndex = 0;
  let cursorX = marginCm;
  let cursorY = marginCm;
  let shelfHeight = 0;

  for (const photo of expanded) {
    if (photo.wCm > usableW + 0.01 || photo.hCm > usableH + 0.01) {
      unplacedCount += 1;
      continue;
    }

    if (cursorX + photo.wCm > paperW - marginCm + 0.01) {
      cursorX = marginCm;
      cursorY += shelfHeight + gapYCm;
      shelfHeight = 0;
    }

    if (cursorY + photo.hCm > paperH - marginCm + 0.01) {
      pageIndex += 1;
      cursorX = marginCm;
      cursorY = marginCm;
      shelfHeight = 0;
    }

    placed.push({
      pageIndex,
      xCm: cursorX,
      yCm: cursorY,
      widthCm: photo.wCm,
      heightCm: photo.hCm,
      rotated90: photo.rotated,
      presetId: photo.presetId,
    });

    cursorX += photo.wCm + gapXCm;
    shelfHeight = Math.max(shelfHeight, photo.hCm);
  }

  const totalPages = placed.length > 0 ? pageIndex + 1 : 1;
  const totalPhotoArea = placed.reduce((s, p) => s + p.widthCm * p.heightCm, 0);
  const totalPaperArea = paperW * paperH * totalPages;
  const utilizationPct =
    totalPaperArea > 0 ? Math.min(100, Math.round((totalPhotoArea / totalPaperArea) * 100)) : 0;

  return {
    paperWidthCm: paperW,
    paperHeightCm: paperH,
    totalPages,
    placed,
    unplacedCount,
    utilizationPct,
  };
}

export function renderPrintSheetPageCanvas(
  portrait: LoadedPortrait,
  plan: ComputedPrintPlan,
  pageIndex: number,
  config: PrintSheetConfig,
  dpi: number,
  maxPreviewDimension?: number
): HTMLCanvasElement {
  const fullW = cmToPixels(plan.paperWidthCm, dpi);
  const fullH = cmToPixels(plan.paperHeightCm, dpi);
  const scale = maxPreviewDimension
    ? Math.min(1, maxPreviewDimension / Math.max(fullW, fullH))
    : 1;

  const outW = Math.max(1, Math.round(fullW * scale));
  const outH = Math.max(1, Math.round(fullH * scale));
  const pxPerCm = outW / plan.paperWidthCm;

  const sheet = document.createElement("canvas");
  sheet.width = outW;
  sheet.height = outH;
  const ctx = sheet.getContext("2d")!;

  ctx.fillStyle = BRAND_COLORS.surface;
  ctx.fillRect(0, 0, outW, outH);

  // Cache rendered portrait per presetId for speed
  const cache = new Map<string, HTMLCanvasElement>();
  const pageItems = plan.placed.filter((p) => p.pageIndex === pageIndex);

  for (const item of pageItems) {
    let photoCanvas = cache.get(item.presetId);
    if (!photoCanvas) {
      const dims = resolveOutputDimensions(
        item.presetId,
        { width: 3, height: 4, unit: "cm" },
        dpi
      );
      photoCanvas = renderPasFoto(
        portrait,
        Math.round(dims.widthPx * scale),
        Math.round(dims.heightPx * scale)
      );
      cache.set(item.presetId, photoCanvas);
    }

    const x = item.xCm * pxPerCm;
    const y = item.yCm * pxPerCm;
    const w = item.widthCm * pxPerCm;
    const h = item.heightCm * pxPerCm;

    ctx.save();
    if (item.rotated90) {
      ctx.translate(x + w / 2, y + h / 2);
      ctx.rotate(Math.PI / 2);
      ctx.drawImage(photoCanvas, -h / 2, -w / 2, h, w);
    } else {
      ctx.drawImage(photoCanvas, x, y, w, h);
    }
    ctx.restore();

    if (config.borderMm > 0) {
      ctx.strokeStyle = BRAND_COLORS.mutedDark;
      ctx.lineWidth = Math.max(1, (config.borderMm / 10) * pxPerCm);
      ctx.strokeRect(x, y, w, h);
    }

    if (config.cutGuides) {
      ctx.save();
      ctx.strokeStyle = BRAND_COLORS.lilac;
      ctx.lineWidth = Math.max(1, 0.02 * pxPerCm);
      ctx.setLineDash([4, 4]);
      ctx.strokeRect(x, y, w, h);
      ctx.restore();
    }

    if (config.cropMarks) {
      const m = Math.max(5, 0.25 * pxPerCm);
      ctx.strokeStyle = BRAND_COLORS.ink;
      ctx.lineWidth = Math.max(1, 0.025 * pxPerCm);
      ctx.beginPath();
      // Top-left
      ctx.moveTo(x - m, y);
      ctx.lineTo(x, y);
      ctx.lineTo(x, y - m);
      // Top-right
      ctx.moveTo(x + w + m, y);
      ctx.lineTo(x + w, y);
      ctx.lineTo(x + w, y - m);
      // Bottom-left
      ctx.moveTo(x - m, y + h);
      ctx.lineTo(x, y + h);
      ctx.lineTo(x, y + h + m);
      // Bottom-right
      ctx.moveTo(x + w + m, y + h);
      ctx.lineTo(x + w, y + h);
      ctx.lineTo(x + w, y + h + m);
      ctx.stroke();
    }
  }

  for (const c of cache.values()) {
    c.width = 0;
    c.height = 0;
  }

  return sheet;
}

const CM_TO_PT = 28.3464567;

export async function exportPrintSheetPdf(
  portrait: LoadedPortrait,
  plan: ComputedPrintPlan,
  config: PrintSheetConfig,
  dpi: number
): Promise<Uint8Array> {
  const { PDFDocument } = await import("pdf-lib");
  const pdfDoc = await PDFDocument.create();
  pdfDoc.setTitle("");
  pdfDoc.setAuthor("");
  pdfDoc.setProducer("");
  pdfDoc.setCreator("");

  const ptW = plan.paperWidthCm * CM_TO_PT;
  const ptH = plan.paperHeightCm * CM_TO_PT;

  for (let p = 0; p < plan.totalPages; p += 1) {
    const sheetCanvas = renderPrintSheetPageCanvas(portrait, plan, p, config, dpi);
    try {
      const jpgBlob = await new Promise<Blob>((resolve, reject) => {
        sheetCanvas.toBlob(
          (b) => (b ? resolve(b) : reject(new Error("Canvas export failed"))),
          "image/jpeg",
          0.92
        );
      });
      const jpgBytes = new Uint8Array(await jpgBlob.arrayBuffer());
      const embedded = await pdfDoc.embedJpg(jpgBytes);
      const pdfPage = pdfDoc.addPage([ptW, ptH]);
      pdfPage.drawImage(embedded, { x: 0, y: 0, width: ptW, height: ptH });
    } finally {
      sheetCanvas.width = 0;
      sheetCanvas.height = 0;
    }
  }

  return pdfDoc.save({ useObjectStreams: true });
}
