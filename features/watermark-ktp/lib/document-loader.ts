import { BRAND_COLORS } from "../../../lib/brand-colors.ts";
import type { DocumentCategory, DocumentPage, LoadedDocument } from "../types.ts";

export const MAX_IMAGE_FILE_SIZE = 25 * 1024 * 1024;
export const MAX_PDF_FILE_SIZE = 50 * 1024 * 1024;
export const MAX_IMAGE_PIXELS = 16_000_000;
export const MAX_IMAGE_SIDE = 8192;
export const MAX_PDF_PAGES = 30;

export type DetectedFileFormat = "jpeg" | "png" | "webp" | "pdf";

export function detectFileFormat(bytes: Uint8Array): DetectedFileFormat | null {
  if (bytes.length < 12) return null;

  // JPEG: FF D8 FF
  if (bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff) {
    return "jpeg";
  }

  // PNG: 89 50 4E 47 0D 0A 1A 0A
  if (
    bytes[0] === 0x89 &&
    bytes[1] === 0x50 &&
    bytes[2] === 0x4e &&
    bytes[3] === 0x47 &&
    bytes[4] === 0x0d &&
    bytes[5] === 0x0a &&
    bytes[6] === 0x1a &&
    bytes[7] === 0x0a
  ) {
    return "png";
  }

  // WebP: RIFF....WEBP
  if (
    bytes[0] === 0x52 &&
    bytes[1] === 0x49 &&
    bytes[2] === 0x46 &&
    bytes[3] === 0x46 &&
    bytes[8] === 0x57 &&
    bytes[9] === 0x45 &&
    bytes[10] === 0x42 &&
    bytes[11] === 0x50
  ) {
    return "webp";
  }

  // PDF: %PDF-
  if (
    bytes[0] === 0x25 &&
    bytes[1] === 0x50 &&
    bytes[2] === 0x44 &&
    bytes[3] === 0x46 &&
    bytes[4] === 0x2d
  ) {
    return "pdf";
  }

  return null;
}

function createDocId(): string {
  if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
    return `doc_${crypto.randomUUID()}`;
  }
  return `doc_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 8)}`;
}

async function decodeImageToCanvas(blob: Blob): Promise<HTMLCanvasElement> {
  if (typeof createImageBitmap === "function") {
    try {
      const bitmap = await createImageBitmap(blob, {
        imageOrientation: "from-image",
      });
      try {
        const { width, height } = bitmap;
        if (!width || !height) {
          throw new Error("CORRUPT_IMAGE");
        }
        const scale = Math.min(
          1,
          MAX_IMAGE_SIDE / Math.max(width, height),
          Math.sqrt(MAX_IMAGE_PIXELS / (width * height))
        );
        const targetW = Math.max(1, Math.round(width * scale));
        const targetH = Math.max(1, Math.round(height * scale));
        const canvas = document.createElement("canvas");
        canvas.width = targetW;
        canvas.height = targetH;
        const ctx = canvas.getContext("2d");
        if (!ctx) throw new Error("MEMORY_ERROR");
        ctx.drawImage(bitmap, 0, 0, targetW, targetH);
        return canvas;
      } finally {
        bitmap.close();
      }
    } catch (err) {
      if (err instanceof Error && err.message === "MEMORY_ERROR") throw err;
    }
  }

  // Fallback via HTMLImageElement + revoked ObjectURL
  const url = URL.createObjectURL(blob);
  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const el = new Image();
      el.onload = () => resolve(el);
      el.onerror = () => reject(new Error("CORRUPT_IMAGE"));
      el.src = url;
    });
    const width = img.naturalWidth;
    const height = img.naturalHeight;
    if (!width || !height) throw new Error("CORRUPT_IMAGE");
    const scale = Math.min(
      1,
      MAX_IMAGE_SIDE / Math.max(width, height),
      Math.sqrt(MAX_IMAGE_PIXELS / (width * height))
    );
    const canvas = document.createElement("canvas");
    canvas.width = Math.max(1, Math.round(width * scale));
    canvas.height = Math.max(1, Math.round(height * scale));
    const ctx = canvas.getContext("2d");
    if (!ctx) throw new Error("MEMORY_ERROR");
    ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
    return canvas;
  } finally {
    URL.revokeObjectURL(url);
  }
}

export class DocumentLoadError extends Error {
  code:
    | "UNSUPPORTED_TYPE"
    | "EMPTY_FILE"
    | "FILE_TOO_LARGE"
    | "CORRUPT_IMAGE"
    | "CORRUPT_PDF"
    | "PASSWORD_PDF"
    | "TOO_MANY_PAGES"
    | "CANCELLED"
    | "MEMORY_ERROR";

  constructor(code: DocumentLoadError["code"], message?: string) {
    super(message ?? code);
    this.code = code;
  }
}

export async function loadDocumentFromFile(
  file: File,
  category: DocumentCategory,
  options?: {
    signal?: AbortSignal;
    onProgress?: (done: number, total: number) => void;
  }
): Promise<LoadedDocument> {
  if (file.size <= 0) {
    throw new DocumentLoadError("EMPTY_FILE");
  }

  const headerSlice = new Uint8Array(await file.slice(0, 16).arrayBuffer());
  const format = detectFileFormat(headerSlice);
  if (!format) {
    throw new DocumentLoadError("UNSUPPORTED_TYPE");
  }

  if (format === "pdf") {
    if (file.size > MAX_PDF_FILE_SIZE) {
      throw new DocumentLoadError("FILE_TOO_LARGE");
    }
    return loadPdfDocument(file, category, options);
  }

  if (file.size > MAX_IMAGE_FILE_SIZE) {
    throw new DocumentLoadError("FILE_TOO_LARGE");
  }

  try {
    const canvas = await decodeImageToCanvas(file);
    return {
      id: createDocId(),
      name: file.name,
      kind: "image",
      category,
      rotation: 0,
      pages: [
        {
          pageIndex: 0,
          width: canvas.width,
          height: canvas.height,
          sourceCanvas: canvas,
          redactions: [],
          redactionHistory: [],
          redactionFuture: [],
        },
      ],
    };
  } catch (err) {
    if (err instanceof DocumentLoadError) throw err;
    if (err instanceof Error && err.message === "MEMORY_ERROR") {
      throw new DocumentLoadError("MEMORY_ERROR");
    }
    throw new DocumentLoadError("CORRUPT_IMAGE");
  }
}

async function loadPdfDocument(
  file: File,
  category: DocumentCategory,
  options?: {
    signal?: AbortSignal;
    onProgress?: (done: number, total: number) => void;
  }
): Promise<LoadedDocument> {
  const pdfjs = await import("pdfjs-dist");
  if (typeof window !== "undefined" && !pdfjs.GlobalWorkerOptions.workerSrc) {
    pdfjs.GlobalWorkerOptions.workerSrc = new URL(
      "/pdf.worker.min.mjs",
      window.location.origin
    ).toString();
  }

  const buffer = new Uint8Array(await file.arrayBuffer());
  let pdfDoc: Awaited<ReturnType<typeof pdfjs.getDocument>["promise"]> | null = null;

  try {
    const loadingTask = pdfjs.getDocument({ data: buffer });
    pdfDoc = await loadingTask.promise;

    if (pdfDoc.numPages > MAX_PDF_PAGES) {
      throw new DocumentLoadError("TOO_MANY_PAGES");
    }

    const pages: DocumentPage[] = [];
    for (let i = 1; i <= pdfDoc.numPages; i += 1) {
      if (options?.signal?.aborted) {
        throw new DocumentLoadError("CANCELLED");
      }
      const page = await pdfDoc.getPage(i);
      const baseViewport = page.getViewport({ scale: 1 });
      // Render at ~2x for crisp readability while staying under pixel limits
      const targetScale = Math.min(
        2,
        MAX_IMAGE_SIDE / Math.max(baseViewport.width, baseViewport.height),
        Math.sqrt(MAX_IMAGE_PIXELS / (baseViewport.width * baseViewport.height))
      );
      const viewport = page.getViewport({ scale: Math.max(1, targetScale) });
      const canvas = document.createElement("canvas");
      canvas.width = Math.max(1, Math.round(viewport.width));
      canvas.height = Math.max(1, Math.round(viewport.height));
      const ctx = canvas.getContext("2d");
      if (!ctx) throw new DocumentLoadError("MEMORY_ERROR");

      await page.render({ canvas, canvasContext: ctx, viewport }).promise;
      page.cleanup();

      pages.push({
        pageIndex: i - 1,
        width: canvas.width,
        height: canvas.height,
        sourceCanvas: canvas,
        redactions: [],
        redactionHistory: [],
        redactionFuture: [],
      });
      options?.onProgress?.(i, pdfDoc.numPages);
    }

    return {
      id: createDocId(),
      name: file.name,
      kind: "pdf",
      category,
      rotation: 0,
      pages,
    };
  } catch (err) {
    if (err instanceof DocumentLoadError) throw err;
    const name = err && typeof err === "object" && "name" in err ? String(err.name) : "";
    if (name === "PasswordException") {
      throw new DocumentLoadError("PASSWORD_PDF");
    }
    throw new DocumentLoadError("CORRUPT_PDF");
  } finally {
    await pdfDoc?.cleanup();
  }
}

export function createSampleKtpDocument(): LoadedDocument {
  const canvas = document.createElement("canvas");
  canvas.width = 1000;
  canvas.height = 630;
  const ctx = canvas.getContext("2d")!;

  // Soft geometric synthetic ID card — clearly fictional
  ctx.fillStyle = BRAND_COLORS.lilac;
  ctx.fillRect(0, 0, 1000, 630);

  // Subtle geometric decorative bands
  ctx.fillStyle = BRAND_COLORS.lilac;
  ctx.fillRect(0, 0, 1000, 96);
  ctx.fillStyle = BRAND_COLORS.lilac;
  ctx.beginPath();
  ctx.arc(820, 480, 190, 0, Math.PI * 2);
  ctx.fill();

  // Border
  ctx.strokeStyle = BRAND_COLORS.ink;
  ctx.lineWidth = 4;
  ctx.strokeRect(16, 16, 968, 598);

  // Fictional header
  ctx.fillStyle = BRAND_COLORS.ink;
  ctx.font = "700 26px sans-serif";
  ctx.textAlign = "center";
  ctx.fillText("CONTOH KARTU IDENTITAS FIKTIF", 500, 56);
  ctx.font = "600 16px sans-serif";
  ctx.fillText("SIMULASI DOKUMEN — BUKAN DOKUMEN ASLI", 500, 82);

  // Fictional fields
  ctx.textAlign = "left";
  ctx.font = "700 22px monospace";
  ctx.fillText("NIK : 0000 0000 0000 0000", 48, 152);

  ctx.font = "600 18px sans-serif";
  const rows = [
    ["Nama", ": BUDI CONTOH"],
    ["Tempat/Tgl Lahir", ": KOTA SIMULASI, 01-01-1995"],
    ["Alamat", ": JL. CONTOH NO. 123"],
    ["RT/RW", ": 000/000"],
    ["Kel/Desa", ": KELURAHAN FIKTIF"],
    ["Kecamatan", ": KECAMATAN CONTOH"],
    ["Pekerjaan", ": KARYAWAN SWASTA"],
    ["Berlaku Hingga", ": SEUMUR HIDUP"],
  ];
  rows.forEach(([label, val], idx) => {
    const y = 202 + idx * 42;
    ctx.fillText(label, 48, y);
    ctx.fillText(val, 240, y);
  });

  // Photo placeholder
  ctx.fillStyle = BRAND_COLORS.orange;
  ctx.fillRect(730, 145, 210, 265);
  ctx.strokeStyle = BRAND_COLORS.ink;
  ctx.lineWidth = 3;
  ctx.strokeRect(730, 145, 210, 265);

  ctx.fillStyle = BRAND_COLORS.ink;
  ctx.beginPath();
  ctx.arc(835, 235, 42, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.arc(835, 365, 72, Math.PI, 0);
  ctx.fill();

  ctx.font = "700 16px sans-serif";
  ctx.textAlign = "center";
  ctx.fillText("CONTOH FOTO", 835, 440);
  ctx.font = "600 14px sans-serif";
  ctx.fillText("KOTA SIMULASI", 835, 510);
  ctx.fillText("07-12-2026", 835, 535);

  return {
    id: createDocId(),
    name: "contoh-ktp-fiktif.png",
    kind: "image",
    category: "ktp",
    rotation: 0,
    isSample: true,
    pages: [
      {
        pageIndex: 0,
        width: canvas.width,
        height: canvas.height,
        sourceCanvas: canvas,
        redactions: [],
        redactionHistory: [],
        redactionFuture: [],
      },
    ],
  };
}

export function disposeDocumentResources(doc: LoadedDocument): void {
  for (const page of doc.pages) {
    page.sourceCanvas.width = 0;
    page.sourceCanvas.height = 0;
  }
}
