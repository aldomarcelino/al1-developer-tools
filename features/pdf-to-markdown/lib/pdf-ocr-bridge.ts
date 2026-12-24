import type { PDFPageProxy } from "pdfjs-dist";
import type { OcrLanguage, OcrWorkerSession } from "@/lib/ocr/tesseract-ocr";
import { EXPORT_COLORS } from "@/lib/brand-colors";

export interface PageOcrResult {
  text: string;
  confidence: number | null;
  lowConfidence: boolean;
}

const OCR_MAX_PIXELS = 5_000_000;
const OCR_MAX_SIDE = 3_200;
export const OCR_LOW_CONFIDENCE_THRESHOLD = 62;

/**
 * Renders a scanned PDF page to canvas and runs OCR via the shared Ramupod
 * `OcrWorkerSession` (`tesseract.js` 7.0.0 + cached `ind`/`eng` models).
 */
export async function ocrPdfPageBrowser(
  page: PDFPageProxy,
  session: OcrWorkerSession,
  language: OcrLanguage,
  onProgress: (ratio: number) => void,
  signal?: AbortSignal
): Promise<PageOcrResult> {
  signal?.throwIfAborted();
  const base = page.getViewport({ scale: 1 });
  const scale = Math.min(
    240 / 72,
    OCR_MAX_SIDE / Math.max(base.width, base.height, 1),
    Math.sqrt(OCR_MAX_PIXELS / Math.max(base.width * base.height, 1))
  );
  const viewport = page.getViewport({ scale });
  const canvas = document.createElement("canvas");
  try {
    canvas.width = Math.max(1, Math.ceil(viewport.width));
    canvas.height = Math.max(1, Math.ceil(viewport.height));
    const ctx = canvas.getContext("2d");
    if (!ctx) throw new Error("Canvas is unavailable.");
    ctx.fillStyle = EXPORT_COLORS.paperBg;
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    const rendering = page.render({ canvas, canvasContext: ctx, viewport });
    const cancel = () => rendering.cancel();
    signal?.addEventListener("abort", cancel, { once: true });
    try {
      await rendering.promise;
    } finally {
      signal?.removeEventListener("abort", cancel);
    }
    signal?.throwIfAborted();

    const data = await session.recognize(
      canvas,
      language,
      (message) => {
        if (message.status === "recognizing text") {
          onProgress(Math.max(0, Math.min(1, message.progress ?? 0)));
        }
      },
      signal
    );

    const cleaned = (data.text ?? "")
      .replace(/\r\n?/g, "\n")
      .split("\n")
      .map((line) => line.replace(/[ \t]+$/g, ""))
      .join("\n")
      .replace(/\n{3,}/g, "\n\n")
      .trim();

    const words = cleaned.split(/\s+/).filter(Boolean).length;
    const hasConf =
      typeof data.confidence === "number" &&
      Number.isFinite(data.confidence) &&
      words > 0;
    const confidence = hasConf
      ? Math.max(0, Math.min(100, Math.round(data.confidence)))
      : null;

    return {
      text: cleaned,
      confidence,
      lowConfidence: confidence !== null && confidence < OCR_LOW_CONFIDENCE_THRESHOLD,
    };
  } finally {
    canvas.width = canvas.height = 0;
  }
}
