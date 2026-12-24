import type { OcrLanguage, OcrWorkerSession } from "@/lib/ocr/tesseract-ocr";
import type { PercentCrop } from "react-image-crop";
import { renderOcrCanvas, type OcrPreprocessOptions } from "./image-preprocess";

export type OcrStage = "loadingCore" | "loadingLanguage" | "initializing" | "recognizing";

export interface OcrProgressUpdate {
  stage: OcrStage;
  progress: number; // 0..1 within current step or overall weighted 0..100
}

export interface OcrExtractionResult {
  text: string;
  confidence: number | null;
  wordCount: number;
  charCount: number;
  lowConfidence: boolean;
  isEmpty: boolean;
}

export const LOW_CONFIDENCE_THRESHOLD = 62;

/**
 * Cleans OCR line endings and trailing whitespace while preserving
 * intentional line breaks and blank-line paragraph structure.
 */
export function normalizeOcrText(raw: string): string {
  return raw
    .replace(/\r\n?/g, "\n")
    .split("\n")
    .map((line) => line.replace(/[ \t]+$/g, ""))
    .join("\n")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}

export function countTextStats(text: string): { wordCount: number; charCount: number } {
  const trimmed = text.trim();
  if (!trimmed) return { wordCount: 0, charCount: 0 };
  return {
    wordCount: trimmed.split(/\s+/).filter(Boolean).length,
    charCount: Array.from(text).length,
  };
}

function mapLoggerStage(status: string, rawProgress: number): OcrProgressUpdate {
  const clamped = Math.max(
    0,
    Math.min(1, Number.isFinite(rawProgress) ? rawProgress : 0)
  );
  if (status.includes("loading tesseract core")) {
    return { stage: "loadingCore", progress: Math.round(clamped * 20) };
  }
  if (status.includes("loading language")) {
    return { stage: "loadingLanguage", progress: Math.round(20 + clamped * 20) };
  }
  if (status.includes("initializing")) {
    return { stage: "initializing", progress: Math.round(40 + clamped * 10) };
  }
  if (status.includes("recognizing text")) {
    return { stage: "recognizing", progress: Math.round(50 + clamped * 50) };
  }
  return { stage: "initializing", progress: Math.round(clamped * 50) };
}

let sessionPromise: Promise<OcrWorkerSession> | null = null;

async function getOcrSession(): Promise<OcrWorkerSession> {
  if (!sessionPromise) {
    sessionPromise = import("@/lib/ocr/tesseract-ocr").then(
      ({ OcrWorkerSession: Session }) => new Session()
    );
  }
  return sessionPromise;
}

export async function disposeSharedOcrSession(): Promise<void> {
  if (!sessionPromise) return;
  const current = sessionPromise;
  sessionPromise = null;
  try {
    const session = await current;
    await session.dispose();
  } catch {
    // Ignore cleanup errors during unmount.
  }
}

export interface RunImageOcrParams {
  file: Blob;
  language: OcrLanguage;
  rotation: 0 | 90 | 180 | 270;
  crop?: PercentCrop | null;
  preprocess: OcrPreprocessOptions;
  onProgress: (update: OcrProgressUpdate) => void;
  signal?: AbortSignal;
}

export async function runImageOcr({
  file,
  language,
  rotation,
  crop,
  preprocess,
  onProgress,
  signal,
}: RunImageOcrParams): Promise<OcrExtractionResult> {
  signal?.throwIfAborted();
  onProgress({ stage: "loadingCore", progress: 4 });

  const canvas = await renderOcrCanvas(file, { rotation, crop, preprocess });
  try {
    signal?.throwIfAborted();
    const session = await getOcrSession();
    const data = await session.recognize(
      canvas,
      language,
      (message) => {
        onProgress(mapLoggerStage(message.status ?? "", message.progress ?? 0));
      },
      signal
    );
    signal?.throwIfAborted();

    const text = normalizeOcrText(data.text ?? "");
    const { wordCount, charCount } = countTextStats(text);
    const hasValidConfidence =
      typeof data.confidence === "number" &&
      Number.isFinite(data.confidence) &&
      wordCount > 0;
    const confidence = hasValidConfidence
      ? Math.max(0, Math.min(100, Math.round(data.confidence)))
      : null;

    return {
      text,
      confidence,
      wordCount,
      charCount,
      lowConfidence: confidence !== null && confidence < LOW_CONFIDENCE_THRESHOLD,
      isEmpty: text.length === 0,
    };
  } finally {
    canvas.width = 0;
    canvas.height = 0;
  }
}
