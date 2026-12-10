"use client";

import type {
  MergeResult,
  MergeSlideSelection,
  PptxInspectionResult,
  PptxLoadedSource,
  PptxProcessingStage,
  SplitResult,
} from "../types/index";
import type { SplitOptions } from "../operations/split";
import type { PptxWorkerRequest, PptxWorkerResponse } from "./pptx.worker";

let requestCounter = 0;

function runWorkerTask<T>(
  requestFactory: (id: string) => PptxWorkerRequest,
  onProgress?: (stage: PptxProcessingStage, detail?: string) => void,
  signal?: AbortSignal
): Promise<T> {
  return new Promise<T>((resolve, reject) => {
    if (signal?.aborted) {
      reject(new Error("Processing cancelled."));
      return;
    }

    const id = `pptx-job-${++requestCounter}`;
    let worker: Worker;
    try {
      worker = new Worker(new URL("./pptx.worker.ts", import.meta.url), {
        type: "module",
      });
    } catch {
      reject(new Error("Web Workers are unavailable in this browser."));
      return;
    }

    const cleanup = () => {
      signal?.removeEventListener("abort", onAbort);
      worker.terminate();
    };

    const onAbort = () => {
      cleanup();
      reject(new Error("Processing cancelled."));
    };

    signal?.addEventListener("abort", onAbort, { once: true });

    worker.onmessage = (event: MessageEvent<PptxWorkerResponse>) => {
      const data = event.data;
      if (data.id !== id) return;
      if (data.type === "progress") {
        onProgress?.(data.stage, data.detail);
      } else if (data.type === "result") {
        cleanup();
        resolve(data.payload as T);
      } else if (data.type === "error") {
        cleanup();
        reject(new Error(data.error));
      }
    };

    worker.onerror = (err) => {
      cleanup();
      reject(new Error(err.message || "PowerPoint worker crashed."));
    };

    worker.postMessage(requestFactory(id));
  });
}

export async function inspectPptxInWorker(
  fileName: string,
  fileSize: number,
  buffer: ArrayBuffer,
  onProgress?: (stage: PptxProcessingStage, detail?: string) => void,
  signal?: AbortSignal
): Promise<PptxInspectionResult> {
  return runWorkerTask<PptxInspectionResult>(
    (id) => ({ id, type: "inspect", fileName, fileSize, buffer }),
    onProgress,
    signal
  );
}

export async function splitPptxInWorker(
  fileName: string,
  buffer: ArrayBuffer,
  options: SplitOptions,
  onProgress?: (stage: PptxProcessingStage, detail?: string) => void,
  signal?: AbortSignal
): Promise<SplitResult> {
  return runWorkerTask<SplitResult>(
    (id) => ({ id, type: "split", fileName, buffer, options }),
    onProgress,
    signal
  );
}

export async function mergePptxInWorker(
  sources: PptxLoadedSource[],
  selections: MergeSlideSelection[],
  outputFileName: string,
  onProgress?: (stage: PptxProcessingStage, detail?: string) => void,
  signal?: AbortSignal
): Promise<MergeResult> {
  return runWorkerTask<MergeResult>(
    (id) => ({ id, type: "merge", sources, selections, outputFileName }),
    onProgress,
    signal
  );
}
