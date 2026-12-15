import { BRAND_COLORS } from "../../../lib/brand-colors.ts";
import { compressPdf, type Preset } from "../../pdf-compressor/compress-pdf.ts";
import type { SubmissionProject, UploadedDocument } from "./types.ts";

/**
 * Reuses Ramupod's PDF compressor to target a maximum file size iteratively.
 * Never overwrites the original File; returns a prepared Blob.
 */
export async function compressPdfToTarget(
  doc: UploadedDocument,
  targetMaxBytes: number | null
): Promise<{ blob: Blob; achievedTarget: boolean }> {
  const source = doc.preparedBlob ?? doc.file;
  if (!source) throw new Error("No source file available.");
  const file =
    source instanceof File
      ? source
      : new File([source], doc.preparedName, { type: "application/pdf" });

  const order: Preset[] = ["light", "balanced", "strong"];
  let bestBlob: Blob = file;

  for (const preset of order) {
    const compressed = await compressPdf(file, preset);
    if (compressed && compressed.size < bestBlob.size) {
      bestBlob = compressed;
    }
    if (targetMaxBytes !== null && bestBlob.size <= targetMaxBytes) {
      return { blob: bestBlob, achievedTarget: true };
    }
  }

  return {
    blob: bestBlob,
    achievedTarget: targetMaxBytes === null || bestBlob.size <= targetMaxBytes,
  };
}

/**
 * Converts/compresses/crops an image in-browser to JPG or target aspect ratio.
 */
export async function prepareImageDocument(
  doc: UploadedDocument,
  options: {
    targetFormat?: "jpg" | "png";
    aspectRatio?: string | null;
    targetMaxBytes?: number | null;
  }
): Promise<{ blob: Blob; width: number; height: number; format: "jpg" | "png" }> {
  const source = doc.preparedBlob ?? doc.file;
  if (!source) throw new Error("No source image available.");
  const bitmap = await createImageBitmap(source);

  try {
    let sx = 0;
    let sy = 0;
    let sw = bitmap.width;
    let sh = bitmap.height;

    if (options.aspectRatio) {
      const m = options.aspectRatio.match(/^(\d+(?:\.\d+)?)\s*[:x×]\s*(\d+(?:\.\d+)?)$/i);
      if (m) {
        const targetR = parseFloat(m[1]) / parseFloat(m[2]);
        const currentR = sw / sh;
        if (currentR > targetR) {
          const nextW = Math.round(sh * targetR);
          sx = Math.round((sw - nextW) / 2);
          sw = nextW;
        } else if (currentR < targetR) {
          const nextH = Math.round(sw / targetR);
          sy = Math.round((sh - nextH) / 2);
          sh = nextH;
        }
      }
    }

    const canvas = document.createElement("canvas");
    canvas.width = sw;
    canvas.height = sh;
    const ctx = canvas.getContext("2d", { alpha: options.targetFormat === "png" });
    if (!ctx) throw new Error("Canvas context unavailable");
    if (options.targetFormat !== "png") {
      ctx.fillStyle = BRAND_COLORS.surface;
      ctx.fillRect(0, 0, sw, sh);
    }
    ctx.drawImage(bitmap, sx, sy, sw, sh, 0, 0, sw, sh);

    const fmt = options.targetFormat ?? "jpg";
    const mime = fmt === "png" ? "image/png" : "image/jpeg";

    let quality = 0.92;
    let blob = await new Promise<Blob>((resolve, reject) =>
      canvas.toBlob(
        (b) => (b ? resolve(b) : reject(new Error("Encode failed"))),
        mime,
        quality
      )
    );

    if (fmt === "jpg" && options.targetMaxBytes) {
      while (blob.size > options.targetMaxBytes && quality > 0.45) {
        quality -= 0.12;
        blob = await new Promise<Blob>((resolve, reject) =>
          canvas.toBlob(
            (b) => (b ? resolve(b) : reject(new Error("Encode failed"))),
            mime,
            quality
          )
        );
      }
    }

    return { blob, width: sw, height: sh, format: fmt };
  } finally {
    bitmap.close();
  }
}

export async function convertImageToPdf(doc: UploadedDocument): Promise<Blob> {
  const source = doc.preparedBlob ?? doc.file;
  if (!source) throw new Error("No source image available.");
  const { PDFDocument } = await import("pdf-lib");
  const pdf = await PDFDocument.create();
  const bytes = new Uint8Array(await source.arrayBuffer());

  let img;
  if (doc.preparedFormat === "png") {
    img = await pdf.embedPng(bytes);
  } else if (doc.preparedFormat === "jpg") {
    img = await pdf.embedJpg(bytes);
  } else {
    // Convert WebP via canvas to PNG first
    const { blob } = await prepareImageDocument(doc, { targetFormat: "png" });
    img = await pdf.embedPng(new Uint8Array(await blob.arrayBuffer()));
  }

  const page = pdf.addPage([img.width, img.height]);
  page.drawImage(img, { x: 0, y: 0, width: img.width, height: img.height });
  const pdfBytes = await pdf.save();
  return new Blob([pdfBytes.buffer as ArrayBuffer], { type: "application/pdf" });
}

export async function buildSubmissionZip(
  project: SubmissionProject,
  options?: {
    folderName?: string;
    includeChecklist?: boolean;
    onlyReadyIds?: Set<string>;
  }
): Promise<Blob> {
  const { BlobWriter, TextReader, Uint8ArrayReader, ZipWriter } =
    await import("@zip.js/zip.js");
  const writer = new ZipWriter(new BlobWriter("application/zip"));
  const docsById = new Map(project.documents.map((d) => [d.id, d]));
  const prefix = options?.folderName ? `${options.folderName.replace(/\/+$/, "")}/` : "";

  for (const req of project.requirements) {
    if (options?.onlyReadyIds && !options.onlyReadyIds.has(req.id)) continue;
    const docId = project.assignments[req.id];
    const doc = docId ? docsById.get(docId) : undefined;
    if (!doc) continue;
    const source = doc.preparedBlob ?? doc.file;
    if (!source) continue;
    const bytes = new Uint8Array(await source.arrayBuffer());
    await writer.add(`${prefix}${doc.preparedName}`, new Uint8ArrayReader(bytes));
  }

  if (options?.includeChecklist) {
    const lines = [
      `Submission Checklist: ${project.title}`,
      `Organization: ${project.organization}`,
      "",
      ...project.requirements.map((r) => {
        const docId = project.assignments[r.id];
        const doc = docId ? docsById.get(docId) : undefined;
        return `- [${doc ? "ATTACHED" : "MISSING"}] ${r.name}${doc ? ` -> ${doc.preparedName}` : ""}`;
      }),
    ].join("\n");
    await writer.add(`${prefix}Checklist.txt`, new TextReader(lines));
  }

  return await writer.close();
}
