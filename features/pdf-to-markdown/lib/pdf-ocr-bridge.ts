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

const IMAGE_OCR_MIN_ALPHA_CHARS = 6;
const IMAGE_OCR_MIN_CONFIDENCE = 40;

/**
 * Compacts OCR text from an embedded image/chart into a concise single-line summary
 * suitable for LLM context without bloating token counts.
 */
export function compactImageOcrText(raw: string): string {
  const cleaned = raw
    .replace(/\r\n?/g, "\n")
    .split("\n")
    .map((line) => line.replace(/[ \t]+/g, " ").trim())
    .filter((line) => /[a-zA-Z0-9]/.test(line))
    .join(" · ")
    .replace(/\s+/g, " ")
    .trim();
  const alphaCount = (cleaned.match(/[a-zA-Z0-9]/g) ?? []).length;
  return alphaCount >= IMAGE_OCR_MIN_ALPHA_CHARS ? cleaned : "";
}

/**
 * Runs local OCR on an extracted PNG asset using the shared `OcrWorkerSession`.
 * Returns empty text when an image contains no meaningful readable labels.
 */
export async function ocrImageBytesBrowser(
  bytes: Uint8Array,
  mime: string,
  session: OcrWorkerSession,
  language: OcrLanguage,
  onProgress: (ratio: number) => void,
  signal?: AbortSignal
): Promise<PageOcrResult> {
  signal?.throwIfAborted();
  const blob = new Blob([bytes.slice()], { type: mime });
  const url = URL.createObjectURL(blob);
  const canvas = document.createElement("canvas");
  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const el = new Image();
      el.onload = () => resolve(el);
      el.onerror = () => reject(new Error("Failed to decode extracted image."));
      el.src = url;
    });
    signal?.throwIfAborted();

    const width = img.naturalWidth || img.width;
    const height = img.naturalHeight || img.height;
    if (width < 24 || height < 24) {
      return { text: "", confidence: null, lowConfidence: false };
    }

    // Upscale tiny diagrams/labels modestly for sharper LSTM recognition.
    const scale =
      width < 480 && height < 480 ? Math.min(2.5, 640 / Math.max(width, height)) : 1;
    canvas.width = Math.max(1, Math.round(width * scale));
    canvas.height = Math.max(1, Math.round(height * scale));
    const ctx = canvas.getContext("2d");
    if (!ctx) return { text: "", confidence: null, lowConfidence: false };
    ctx.fillStyle = EXPORT_COLORS.paperBg;
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.drawImage(img, 0, 0, canvas.width, canvas.height);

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

    const compacted = compactImageOcrText(data.text ?? "");
    const rawConf =
      typeof data.confidence === "number" && Number.isFinite(data.confidence)
        ? Math.max(0, Math.min(100, Math.round(data.confidence)))
        : null;

    if (!compacted || (rawConf !== null && rawConf < IMAGE_OCR_MIN_CONFIDENCE)) {
      return { text: "", confidence: rawConf, lowConfidence: false };
    }

    return {
      text: compacted,
      confidence: rawConf,
      lowConfidence: rawConf !== null && rawConf < OCR_LOW_CONFIDENCE_THRESHOLD,
    };
  } finally {
    URL.revokeObjectURL(url);
    canvas.width = canvas.height = 0;
  }
}
