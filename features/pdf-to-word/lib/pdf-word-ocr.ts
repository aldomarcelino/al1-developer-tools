import { scanLayout } from "./scan-layout";
import type { PDFPageProxy } from "pdfjs-dist";
import type { Worker } from "tesseract.js";
import { createOcrWorker, waitForOcr, type OcrLanguage } from "@/lib/ocr/tesseract-ocr";

export type { OcrLanguage };

const maxPixels = 5_000_000;
const maxSide = 3_200;

export async function startOcr(
  language: OcrLanguage,
  notify: (progress: number) => void,
  signal?: AbortSignal
): Promise<Worker> {
  return createOcrWorker(
    language,
    ({ progress, status }) => {
      if (status === "recognizing text") notify(progress);
    },
    signal
  );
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
