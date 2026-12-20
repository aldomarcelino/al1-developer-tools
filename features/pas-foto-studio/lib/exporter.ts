import { createZip } from "@/lib/browser/zip";
import type { DigitalExportFormat, LoadedPortrait } from "../types.ts";
import { renderPasFoto } from "./renderer.ts";

function canvasToBlob(
  canvas: HTMLCanvasElement,
  mime: string,
  quality?: number
): Promise<Blob> {
  return new Promise((resolve, reject) => {
    canvas.toBlob(
      (b) => (b ? resolve(b) : reject(new Error("Canvas export failed"))),
      mime,
      quality
    );
  });
}

export async function exportPortraitDigital(
  portrait: LoadedPortrait,
  widthPx: number,
  heightPx: number,
  dpi: number,
  format: DigitalExportFormat,
  options?: {
    quality?: number;
    targetMaxBytes?: number;
  }
): Promise<{
  blob: Blob;
  actualBytes: number;
  targetAchieved: boolean;
  usedQuality: number;
}> {
  const rendered = renderPasFoto(portrait, widthPx, heightPx);

  try {
    if (format === "pdf") {
      const { PDFDocument } = await import("pdf-lib");
      const pdfDoc = await PDFDocument.create();
      pdfDoc.setTitle("");
      pdfDoc.setAuthor("");
      const jpgBlob = await canvasToBlob(
        rendered,
        "image/jpeg",
        options?.quality ?? 0.92
      );
      const jpgBytes = new Uint8Array(await jpgBlob.arrayBuffer());
      const embedded = await pdfDoc.embedJpg(jpgBytes);
      const ptW = (widthPx / dpi) * 72;
      const ptH = (heightPx / dpi) * 72;
      const page = pdfDoc.addPage([ptW, ptH]);
      page.drawImage(embedded, { x: 0, y: 0, width: ptW, height: ptH });
      const pdfBytes = await pdfDoc.save({ useObjectStreams: true });
      const blob = new Blob([new Uint8Array(pdfBytes)], { type: "application/pdf" });
      return {
        blob,
        actualBytes: blob.size,
        targetAchieved: options?.targetMaxBytes
          ? blob.size <= options.targetMaxBytes
          : true,
        usedQuality: options?.quality ?? 0.92,
      };
    }

    const mime =
      format === "png" ? "image/png" : format === "webp" ? "image/webp" : "image/jpeg";

    if (format === "png" || !options?.targetMaxBytes) {
      const q = options?.quality ?? 0.9;
      const blob = await canvasToBlob(rendered, mime, format === "png" ? undefined : q);
      return {
        blob,
        actualBytes: blob.size,
        targetAchieved: options?.targetMaxBytes
          ? blob.size <= options.targetMaxBytes
          : true,
        usedQuality: q,
      };
    }

    // Iterative binary search compression to meet target KB while preserving exact pixel dimensions
    const target = options.targetMaxBytes;
    const initialBlob = await canvasToBlob(rendered, mime, options.quality ?? 0.92);
    if (initialBlob.size <= target) {
      return {
        blob: initialBlob,
        actualBytes: initialBlob.size,
        targetAchieved: true,
        usedQuality: options.quality ?? 0.92,
      };
    }

    let low = 0.25;
    let high = options.quality ?? 0.92;
    let bestBlob = initialBlob;
    let bestQuality = high;

    for (let step = 0; step < 7; step += 1) {
      const mid = Math.round(((low + high) / 2) * 100) / 100;
      const candidate = await canvasToBlob(rendered, mime, mid);
      if (candidate.size <= target) {
        bestBlob = candidate;
        bestQuality = mid;
        low = mid;
      } else {
        high = mid;
        if (candidate.size < bestBlob.size) {
          bestBlob = candidate;
          bestQuality = mid;
        }
      }
    }

    return {
      blob: bestBlob,
      actualBytes: bestBlob.size,
      targetAchieved: bestBlob.size <= target,
      usedQuality: bestQuality,
    };
  } finally {
    rendered.width = 0;
    rendered.height = 0;
  }
}

export async function exportBatchPortraitsZip(
  portraits: LoadedPortrait[],
  widthPx: number,
  heightPx: number,
  dpi: number,
  format: DigitalExportFormat,
  options?: {
    quality?: number;
    targetMaxBytes?: number;
    onProgress?: (done: number, total: number) => void;
    signal?: AbortSignal;
  }
): Promise<Uint8Array> {
  const entries: { name: string; bytes: Uint8Array }[] = [];
  const used = new Set<string>();

  for (let i = 0; i < portraits.length; i += 1) {
    if (options?.signal?.aborted) throw new Error("CANCELLED");
    const portrait = portraits[i];
    const res = await exportPortraitDigital(portrait, widthPx, heightPx, dpi, format, {
      quality: options?.quality,
      targetMaxBytes: options?.targetMaxBytes,
    });
    const base =
      portrait.name
        .replace(/\.[^.]+$/, "")
        .replace(/[^a-zA-Z0-9_-]+/g, "-")
        .replace(/^-+|-+$/g, "")
        .slice(0, 48) || `pas-foto-${i + 1}`;
    let candidate = `${base}.${format}`;
    let n = 2;
    while (used.has(candidate)) {
      candidate = `${base}-${n}.${format}`;
      n += 1;
    }
    used.add(candidate);
    entries.push({
      name: candidate,
      bytes: new Uint8Array(await res.blob.arrayBuffer()),
    });
    options?.onProgress?.(i + 1, portraits.length);
  }

  return createZip(entries);
}
