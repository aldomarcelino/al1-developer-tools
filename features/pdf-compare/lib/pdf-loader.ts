import { BRAND_COLORS } from "../../../lib/brand-colors.ts";
import type { ExtractedToken, PageTextData, RenderQuality } from "../types/index.ts";

export type PdfJsDoc = {
  numPages: number;
  getPage: (pageNumber: number) => Promise<PdfJsPage>;
  destroy: () => Promise<void>;
};

export type PdfJsPage = {
  getViewport: (opts: { scale: number }) => { width: number; height: number };
  getTextContent: () => Promise<{
    items: Array<{
      str?: string;
      transform?: number[];
      width?: number;
      height?: number;
      hasEOL?: boolean;
    }>;
  }>;
  render: (opts: {
    canvasContext: CanvasRenderingContext2D;
    viewport: { width: number; height: number };
    canvas?: HTMLCanvasElement;
  }) => { promise: Promise<void>; cancel?: () => void };
};

export async function getPdfJs() {
  const pdfjs = await import("pdfjs-dist");
  if (typeof window !== "undefined" && !pdfjs.GlobalWorkerOptions.workerSrc) {
    pdfjs.GlobalWorkerOptions.workerSrc = new URL(
      "/pdf.worker.min.mjs",
      window.location.origin
    ).toString();
  }
  return pdfjs;
}

export async function computeSha256Hex(buffer: ArrayBuffer): Promise<string> {
  const hash = await crypto.subtle.digest("SHA-256", buffer);
  return Array.from(new Uint8Array(hash))
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("");
}

export async function loadPdfDocument(
  file: File,
  password?: string
): Promise<{ doc: PdfJsDoc; sha256: string }> {
  const pdfjs = await getPdfJs();
  const buffer = await file.arrayBuffer();
  const sha256 = await computeSha256Hex(buffer);

  const task = pdfjs.getDocument({
    data: new Uint8Array(buffer),
    password,
    useSystemFonts: false,
  });

  const doc = (await task.promise) as unknown as PdfJsDoc;
  return { doc, sha256 };
}

export async function extractPageTextData(
  doc: PdfJsDoc,
  pageNumber: number
): Promise<PageTextData> {
  const page = await doc.getPage(pageNumber);
  const viewport = page.getViewport({ scale: 1 });
  const content = await page.getTextContent();

  const positioned: Array<{
    str: string;
    x: number;
    y: number;
    w: number;
    h: number;
  }> = [];

  for (const item of content.items) {
    if (!item.str) continue;
    const tr = item.transform ?? [1, 0, 0, 1, 0, 0];
    const x = tr[4] ?? 0;
    const y = tr[5] ?? 0;
    const w = Math.max(0, item.width ?? 0);
    const h = Math.max(8, Math.abs(item.height || tr[3] || 10));
    positioned.push({ str: item.str, x, y, w, h });
  }

  // Sort top-to-bottom (PDF Y is bottom-up), then left-to-right
  positioned.sort((a, b) => {
    const dy = b.y - a.y;
    if (Math.abs(dy) > 3.5) return dy;
    return a.x - b.x;
  });

  const lines: string[] = [];
  const tokens: ExtractedToken[] = [];
  let currentLine = "";
  let lastY: number | null = null;
  let lastEndX = 0;

  for (const item of positioned) {
    if (lastY !== null && Math.abs(item.y - lastY) > 4.5) {
      if (currentLine.trim()) lines.push(currentLine.trimEnd());
      currentLine = "";
      lastEndX = 0;
    }

    if (currentLine && item.x - lastEndX > 2.5 && !currentLine.endsWith(" ")) {
      currentLine += " ";
    }
    currentLine += item.str;
    lastY = item.y;
    lastEndX = item.x + item.w;

    const normY = Math.max(0, 1 - (item.y + item.h) / Math.max(1, viewport.height));
    tokens.push({
      text: item.str,
      rect: {
        x: Math.max(0, item.x / Math.max(1, viewport.width)),
        y: normY,
        width: Math.min(1, item.w / Math.max(1, viewport.width)),
        height: Math.min(1, item.h / Math.max(1, viewport.height)),
      },
    });
  }
  if (currentLine.trim()) lines.push(currentLine.trimEnd());

  const rawText = lines.join("\n");
  return {
    pageNumber,
    width: viewport.width,
    height: viewport.height,
    rawText,
    lines,
    hasTextLayer: rawText.trim().length > 0,
    tokens,
  };
}

export async function renderPageToCanvas(
  doc: PdfJsDoc,
  pageNumber: number,
  scale: number
): Promise<HTMLCanvasElement> {
  const page = await doc.getPage(pageNumber);
  const viewport = page.getViewport({ scale });
  const canvas = document.createElement("canvas");
  canvas.width = Math.max(1, Math.round(viewport.width));
  canvas.height = Math.max(1, Math.round(viewport.height));

  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("Canvas 2D context unavailable.");

  ctx.fillStyle = BRAND_COLORS.surface;
  ctx.fillRect(0, 0, canvas.width, canvas.height);

  await page.render({
    canvasContext: ctx,
    viewport,
    canvas,
  }).promise;

  return canvas;
}

export function getScaleForQuality(quality: RenderQuality): number {
  if (quality === "fast") return 1.0;
  if (quality === "high") return 2.0;
  return 1.4;
}

export async function renderThumbnailDataUrl(
  doc: PdfJsDoc,
  pageNumber = 1
): Promise<string> {
  const canvas = await renderPageToCanvas(doc, pageNumber, 0.32);
  return canvas.toDataURL("image/jpeg", 0.78);
}
