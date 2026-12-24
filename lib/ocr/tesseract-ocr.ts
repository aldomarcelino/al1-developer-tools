import type { LoggerMessage, Worker } from "tesseract.js";

export type OcrLanguage = "ind" | "eng" | "ind+eng";

export const OCR_ASSETS_PATH = "/vendor/pdf-to-word-ocr-7.0.0";
export const OCR_CACHE_PATH = "ramupod-pdf-word-ocr-7.0.0";

export async function waitForOcr<T>(
  job: Promise<T>,
  timeoutMs: number,
  signal?: AbortSignal
): Promise<T> {
  let timeout: ReturnType<typeof setTimeout> | undefined;
  let abort: (() => void) | undefined;
  try {
    const interrupted = new Promise<never>((_, reject) => {
      abort = () => reject(signal?.reason ?? new DOMException("Aborted", "AbortError"));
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

export interface CreateOcrWorkerOptions {
  preserveSpaces?: boolean;
  userDefinedDpi?: number;
  timeoutMs?: number;
}

export async function createOcrWorker(
  language: OcrLanguage,
  logger: (message: LoggerMessage) => void,
  signal?: AbortSignal,
  options: CreateOcrWorkerOptions = {}
): Promise<Worker> {
  const { createWorker, OEM, PSM } = await import("tesseract.js");
  signal?.throwIfAborted();
  let rejectWorker: (reason: unknown) => void = () => {};
  const workerError = new Promise<never>((_, reject) => {
    rejectWorker = reject;
  });
  const workerPromise = createWorker(language, OEM.LSTM_ONLY, {
    workerBlobURL: false,
    workerPath: `${OCR_ASSETS_PATH}/worker.min.js`,
    corePath: OCR_ASSETS_PATH,
    langPath: OCR_ASSETS_PATH,
    cachePath: OCR_CACHE_PATH,
    errorHandler: rejectWorker,
    logger,
  });

  try {
    const ready = await waitForOcr(
      Promise.race([workerPromise, workerError]),
      options.timeoutMs ?? 45_000,
      signal
    );
    await waitForOcr(
      ready.setParameters({
        tessedit_pageseg_mode: PSM.AUTO,
        ...(options.preserveSpaces ? { preserve_interword_spaces: "1" } : {}),
        ...(options.userDefinedDpi
          ? { user_defined_dpi: String(options.userDefinedDpi) }
          : {}),
      }),
      10_000,
      signal
    );
    return ready;
  } catch (error) {
    void workerPromise.then((ready) => ready.terminate()).catch(() => {});
    throw error;
  }
}

/**
 * Reusable single-worker session for interactive OCR workflows.
 * Keeps the worker warm across consecutive images with the same language,
 * replaces it if language changes, and terminates immediately on abort/error/dispose.
 */
export class OcrWorkerSession {
  private worker: Worker | null = null;
  private language: OcrLanguage | null = null;
  private activeLogger: (message: LoggerMessage) => void = () => {};

  async ensureWorker(
    language: OcrLanguage,
    logger: (message: LoggerMessage) => void,
    signal?: AbortSignal
  ): Promise<Worker> {
    this.activeLogger = logger;
    if (this.worker && this.language === language) {
      return this.worker;
    }

    await this.dispose();
    signal?.throwIfAborted();

    const worker = await createOcrWorker(
      language,
      (message) => this.activeLogger(message),
      signal,
      { preserveSpaces: false, userDefinedDpi: 300 }
    );

    if (signal?.aborted) {
      await worker.terminate().catch(() => {});
      signal.throwIfAborted();
    }

    this.worker = worker;
    this.language = language;
    return worker;
  }

  async recognize(
    source: HTMLCanvasElement,
    language: OcrLanguage,
    logger: (message: LoggerMessage) => void,
    signal?: AbortSignal,
    timeoutMs = 90_000
  ) {
    const worker = await this.ensureWorker(language, logger, signal);
    try {
      const result = await waitForOcr(
        worker.recognize(source, { rotateAuto: true }, { text: true }),
        timeoutMs,
        signal
      );
      return result.data;
    } catch (error) {
      // Tesseract workers cannot reliably stop mid-recognition; discard and recreate next run.
      await this.dispose();
      throw error;
    } finally {
      this.activeLogger = () => {};
    }
  }

  async dispose(): Promise<void> {
    const current = this.worker;
    this.worker = null;
    this.language = null;
    this.activeLogger = () => {};
    if (current) {
      await current.terminate().catch(() => {});
    }
  }
}
