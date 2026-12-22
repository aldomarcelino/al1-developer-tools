import { scanLayout } from "./scan-layout";
import type { PDFPageProxy } from "pdfjs-dist";
import type { Worker } from "tesseract.js";

export type OcrLanguage = "ind" | "eng" | "ind+eng";

const assets = "/vendor/pdf-to-word-ocr-7.0.0";
const maxPixels = 5_000_000;
const maxSide = 3_200;

async function waitForOcr<T>(job: Promise<T>, timeoutMs: number, signal?: AbortSignal) {
  let timeout: ReturnType<typeof setTimeout> | undefined;
  let abort: (() => void) | undefined;
  try {
    const interrupted = new Promise<never>((_, reject) => {
      abort = () => reject(signal?.reason);
      if (signal?.aborted) {
        abort();
        return;
      }
      signal?.addEventListener("abort", abort, { once: true });
      timeout = setTimeout(() => reject(new Error("OCR timed out.")), timeoutMs);
    });
    return await Promise.race([job, interrupted]);
  } finally {
    clearTimeout(timeout);
    if (abort) signal?.removeEventListener("abort", abort);
  }
}

export async function startOcr(
  language: OcrLanguage,
  notify: (progress: number) => void,
  signal?: AbortSignal
): Promise<Worker> {
  const { createWorker, OEM, PSM } = await import("tesseract.js");
  signal?.throwIfAborted();
  let rejectWorker: (reason: unknown) => void = () => {};
  const workerError = new Promise<never>((_, reject) => {
    rejectWorker = reject;
  });
  const worker = createWorker(language, OEM.LSTM_ONLY, {
    workerBlobURL: false,
    workerPath: `${assets}/worker.min.js`,
    corePath: assets,
    langPath: assets,
    cachePath: "ramupod-pdf-word-ocr-7.0.0",
    errorHandler: rejectWorker,
    logger: ({ progress, status }) => {
      if (status === "recognizing text") notify(progress);
    },
  });

  try {
    const ready = await waitForOcr(Promise.race([worker, workerError]), 45_000, signal);
    await waitForOcr(
      ready.setParameters({ tessedit_pageseg_mode: PSM.AUTO }),
      10_000,
      signal
    );
    return ready;
  } catch (error) {
    void worker.then((ready) => ready.terminate()).catch(() => {});
    throw error;
  }
}

export async function recognizePdfPage(
  worker: Worker,
  page: PDFPageProxy,
  positioned: boolean,
  includeImages: boolean,
  signal?: AbortSignal
) {
  signal?.throwIfAborted();
  const base = page.getViewport({ scale: 1 });
  const scale = Math.min(
    240 / 72,
    maxSide / Math.max(base.width, base.height),
    Math.sqrt(maxPixels / (base.width * base.height))
  );
  const viewport = page.getViewport({ scale });
  const canvas = document.createElement("canvas");
  try {
    canvas.width = Math.max(1, Math.ceil(viewport.width));
    canvas.height = Math.max(1, Math.ceil(viewport.height));
    const context = canvas.getContext("2d");
    if (!context) throw new Error("Canvas is unavailable.");
    const rendering = page.render({ canvas, canvasContext: context, viewport });
    const cancelRendering = () => rendering.cancel();
    signal?.addEventListener("abort", cancelRendering, { once: true });
    try {
      await rendering.promise;
    } finally {
      signal?.removeEventListener("abort", cancelRendering);
    }
    signal?.throwIfAborted();
    const { data } = await waitForOcr(
      worker.recognize(
        canvas,
        { rotateAuto: true },
        { text: true, blocks: positioned, imageColor: positioned }
      ),
      90_000,
      signal
    );
    const scan = positioned
      ? await scanLayout(
          data,
          base.width,
          base.height,
          page.pageNumber,
          includeImages
        ).catch(() => undefined)
      : undefined;
    return { text: data.text, scan };
  } finally {
    canvas.width = canvas.height = 0;
  }
}
