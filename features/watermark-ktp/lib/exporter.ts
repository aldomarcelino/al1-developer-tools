import { createZip } from "@/lib/browser/zip";
import type { ExportFormat, LoadedDocument, WatermarkConfig } from "../types.ts";
import { renderWatermarkedPage } from "./renderer.ts";
import { sanitizeExportFilename } from "./watermark-text.ts";

function canvasToBlob(
  canvas: HTMLCanvasElement,
  mimeType: string,
  quality?: number
): Promise<Blob> {
  return new Promise((resolve, reject) => {
    canvas.toBlob(
      (blob) => {
        if (!blob) reject(new Error("Canvas export failed"));
        else resolve(blob);
      },
      mimeType,
      quality
    );
  });
}

export async function exportPageAsImageBlob(
  doc: LoadedDocument,
  pageIndex: number,
  config: WatermarkConfig,
  format: "jpg" | "png",
  jpegQuality = 0.88
): Promise<Blob> {
  const page = doc.pages[pageIndex];
  if (!page) throw new Error("Page not found");

  const effectiveConfig =
    doc.useCustomConfig && doc.customConfig ? doc.customConfig : config;
  const rendered = renderWatermarkedPage(
    page.sourceCanvas,
    effectiveConfig,
    page.redactions,
    {
      rotation: doc.rotation,
      positionOverride: page.customPosition,
    }
  );

  try {
    const mime = format === "png" ? "image/png" : "image/jpeg";
    return await canvasToBlob(rendered, mime, format === "jpg" ? jpegQuality : undefined);
  } finally {
    rendered.width = 0;
    rendered.height = 0;
  }
}

/**
 * Exports a flattened, privacy-focused PDF by rasterizing every page (with redactions
 * and watermarks permanently composited into pixels) into a fresh PDFDocument without
 * retaining original hidden text, annotations, attachments, or metadata.
 */
export async function exportDocumentAsFlattenedPdf(
  doc: LoadedDocument,
  config: WatermarkConfig,
  selectedPages?: number[],
  jpegQuality = 0.88,
  onProgress?: (done: number, total: number) => void,
  signal?: AbortSignal
): Promise<Uint8Array> {
  const { PDFDocument } = await import("pdf-lib");
  const pdfDoc = await PDFDocument.create();
  // Strip metadata
  pdfDoc.setTitle("");
  pdfDoc.setAuthor("");
  pdfDoc.setSubject("");
  pdfDoc.setKeywords([]);
  pdfDoc.setProducer("");
  pdfDoc.setCreator("");

  const effectiveConfig =
    doc.useCustomConfig && doc.customConfig ? doc.customConfig : config;
  const pageIndices =
    selectedPages && selectedPages.length > 0
      ? selectedPages.filter((idx) => idx >= 0 && idx < doc.pages.length)
      : doc.pages.map((_, idx) => idx);

  for (let i = 0; i < pageIndices.length; i += 1) {
    if (signal?.aborted) throw new Error("CANCELLED");
    const pageIdx = pageIndices[i];
    const page = doc.pages[pageIdx];
    const rendered = renderWatermarkedPage(
      page.sourceCanvas,
      effectiveConfig,
      page.redactions,
      {
        rotation: doc.rotation,
        positionOverride: page.customPosition,
      }
    );

    try {
      const jpgBlob = await canvasToBlob(rendered, "image/jpeg", jpegQuality);
      const jpgBytes = new Uint8Array(await jpgBlob.arrayBuffer());
      const embedded = await pdfDoc.embedJpg(jpgBytes);
      // Scale to comfortable PDF points while preserving exact aspect ratio
      const pdfPage = pdfDoc.addPage([embedded.width * 0.75, embedded.height * 0.75]);
      pdfPage.drawImage(embedded, {
        x: 0,
        y: 0,
        width: pdfPage.getWidth(),
        height: pdfPage.getHeight(),
      });
    } finally {
      rendered.width = 0;
      rendered.height = 0;
    }

    onProgress?.(i + 1, pageIndices.length);
  }

  return pdfDoc.save({ useObjectStreams: true });
}

export async function exportAllDocumentsAsZip(
  docs: LoadedDocument[],
  config: WatermarkConfig,
  format: ExportFormat,
  jpegQuality = 0.88,
  onProgress?: (done: number, total: number) => void,
  signal?: AbortSignal
): Promise<Uint8Array> {
  const entries: { name: string; bytes: Uint8Array }[] = [];
  const usedNames = new Set<string>();

  const uniqueName = (candidate: string): string => {
    if (!usedNames.has(candidate)) {
      usedNames.add(candidate);
      return candidate;
    }
    const dot = candidate.lastIndexOf(".");
    const base = dot >= 0 ? candidate.slice(0, dot) : candidate;
    const ext = dot >= 0 ? candidate.slice(dot) : "";
    let n = 2;
    while (usedNames.has(`${base}-${n}${ext}`)) n += 1;
    const finalName = `${base}-${n}${ext}`;
    usedNames.add(finalName);
    return finalName;
  };

  for (let i = 0; i < docs.length; i += 1) {
    if (signal?.aborted) throw new Error("CANCELLED");
    const doc = docs[i];

    if (format === "pdf") {
      const pdfBytes = await exportDocumentAsFlattenedPdf(
        doc,
        config,
        undefined,
        jpegQuality,
        undefined,
        signal
      );
      const filename = uniqueName(
        sanitizeExportFilename(doc.name, `dokumen-${i + 1}`, "pdf")
      );
      entries.push({ name: filename, bytes: pdfBytes });
    } else {
      for (let p = 0; p < doc.pages.length; p += 1) {
        if (signal?.aborted) throw new Error("CANCELLED");
        const blob = await exportPageAsImageBlob(doc, p, config, format, jpegQuality);
        const bytes = new Uint8Array(await blob.arrayBuffer());
        const suffix = doc.pages.length > 1 ? `-hal-${p + 1}` : "";
        const filename = uniqueName(
          sanitizeExportFilename(
            `${doc.name}${suffix}`,
            `dokumen-${i + 1}${suffix}`,
            format
          )
        );
        entries.push({ name: filename, bytes });
      }
    }

    onProgress?.(i + 1, docs.length);
  }

  return createZip(entries);
}
