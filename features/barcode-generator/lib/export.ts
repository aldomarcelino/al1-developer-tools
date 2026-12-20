import { BRAND_COLORS } from "../../../lib/brand-colors.ts";
import { downloadBlob } from "../../../lib/browser/download.ts";

export type BarcodeExportFormat = "svg" | "png" | "jpeg" | "pdf";

export function sanitizeFilename(name: string, fallback = "barcode"): string {
  const cleaned = name
    .trim()
    .replace(/[^a-zA-Z0-9._-]+/g, "-")
    .replace(/^-+|-+$/g, "");
  return cleaned || fallback;
}

export function svgToBlob(svg: string): Blob {
  return new Blob([svg], { type: "image/svg+xml;charset=utf-8" });
}

/**
 * Converts an SVG string into a PNG or JPEG Blob at the requested resolution scale (1x-4x).
 */
export async function svgToRasterBlob(
  svg: string,
  width: number,
  height: number,
  format: "png" | "jpeg",
  scale = 2,
  bgColor = BRAND_COLORS.surface
): Promise<Blob> {
  const targetWidth = Math.max(1, Math.round(width * scale));
  const targetHeight = Math.max(1, Math.round(height * scale));
  const svgBlob = svgToBlob(svg);
  const url = URL.createObjectURL(svgBlob);

  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const el = new Image();
      el.onload = () => resolve(el);
      el.onerror = () => reject(new Error("Failed to render SVG to image."));
      el.src = url;
    });

    const canvas = document.createElement("canvas");
    canvas.width = targetWidth;
    canvas.height = targetHeight;
    const ctx = canvas.getContext("2d");
    if (!ctx) throw new Error("Canvas 2D context is unavailable.");

    if (format === "jpeg") {
      ctx.fillStyle = bgColor || BRAND_COLORS.surface;
      ctx.fillRect(0, 0, targetWidth, targetHeight);
    }

    ctx.imageSmoothingEnabled = false;
    ctx.drawImage(img, 0, 0, targetWidth, targetHeight);

    const mime = format === "png" ? "image/png" : "image/jpeg";
    const quality = format === "jpeg" ? 0.96 : undefined;

    return await new Promise<Blob>((resolve, reject) => {
      canvas.toBlob(
        (blob) => {
          if (blob) resolve(blob);
          else reject(new Error(`Failed to encode ${format.toUpperCase()} image.`));
        },
        mime,
        quality
      );
    });
  } finally {
    URL.revokeObjectURL(url);
  }
}

/**
 * Generates a single-barcode PDF preserving aspect ratio and margins using lazy-loaded pdf-lib.
 */
export async function svgToSinglePdfBlob(
  svg: string,
  width: number,
  height: number,
  bgColor = BRAND_COLORS.surface,
  transparentBg = false
): Promise<Blob> {
  const [{ PDFDocument }, pngBlob] = await Promise.all([
    import("pdf-lib"),
    svgToRasterBlob(
      svg,
      width,
      height,
      "png",
      3,
      transparentBg ? BRAND_COLORS.surface : bgColor
    ),
  ]);

  const pngBytes = new Uint8Array(await pngBlob.arrayBuffer());
  const doc = await PDFDocument.create();
  const marginPt = 24;
  // Convert pixel dimensions at 96 DPI to PDF points (72 pt/in)
  const drawW = Math.max(72, (width * 72) / 96);
  const drawH = Math.max(36, (height * 72) / 96);

  const page = doc.addPage([drawW + marginPt * 2, drawH + marginPt * 2]);
  const embedded = await doc.embedPng(pngBytes);
  page.drawImage(embedded, {
    x: marginPt,
    y: marginPt,
    width: drawW,
    height: drawH,
  });

  const pdfBytes = await doc.save();
  return new Blob([pdfBytes.buffer as ArrayBuffer], { type: "application/pdf" });
}

export async function exportSingleBarcode(params: {
  svg: string;
  width: number;
  height: number;
  format: BarcodeExportFormat;
  filename: string;
  scale?: number;
  bgColor?: string;
  transparentBg?: boolean;
}): Promise<void> {
  const baseName = sanitizeFilename(params.filename, "barcode");
  if (params.format === "svg") {
    downloadBlob(svgToBlob(params.svg), `${baseName}.svg`);
    return;
  }
  if (params.format === "png" || params.format === "jpeg") {
    const blob = await svgToRasterBlob(
      params.svg,
      params.width,
      params.height,
      params.format,
      params.scale ?? 2,
      params.bgColor ?? BRAND_COLORS.surface
    );
    const ext = params.format === "jpeg" ? "jpg" : "png";
    downloadBlob(blob, `${baseName}.${ext}`);
    return;
  }
  const pdfBlob = await svgToSinglePdfBlob(
    params.svg,
    params.width,
    params.height,
    params.bgColor ?? BRAND_COLORS.surface,
    params.transparentBg ?? false
  );
  downloadBlob(pdfBlob, `${baseName}.pdf`);
}

export async function copyBarcodePngToClipboard(
  svg: string,
  width: number,
  height: number,
  bgColor = BRAND_COLORS.surface
): Promise<void> {
  if (typeof ClipboardItem === "undefined" || !navigator.clipboard?.write) {
    throw new Error("Image clipboard copy is not supported in this browser.");
  }
  const blob = await svgToRasterBlob(svg, width, height, "png", 2, bgColor);
  await navigator.clipboard.write([new ClipboardItem({ "image/png": blob })]);
}
