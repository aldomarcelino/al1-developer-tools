import { readPptxArchive } from "../core/archive.ts";
import { inspectPptxEntries } from "../core/presentation.ts";
import { mergePresentations } from "../operations/merge.ts";
import { splitPresentation, type SplitOptions } from "../operations/split.ts";
import type {
  MergeResult,
  MergeSlideSelection,
  PptxInspectionResult,
  PptxLoadedSource,
  PptxProcessingStage,
  SplitResult,
} from "../types/index.ts";

export type PptxWorkerRequest =
  | {
      id: string;
      type: "inspect";
      fileName: string;
      fileSize: number;
      buffer: ArrayBuffer;
    }
  | {
      id: string;
      type: "split";
      fileName: string;
      buffer: ArrayBuffer;
      options: SplitOptions;
    }
  | {
      id: string;
      type: "merge";
      sources: PptxLoadedSource[];
      selections: MergeSlideSelection[];
      outputFileName: string;
    };

export type PptxWorkerResponse =
  | {
      id: string;
      type: "progress";
      stage: PptxProcessingStage;
      detail?: string;
    }
  | {
      id: string;
      type: "result";
      payload: PptxInspectionResult | SplitResult | MergeResult;
    }
  | {
      id: string;
      type: "error";
      error: string;
    };

self.onmessage = async (event: MessageEvent<PptxWorkerRequest>) => {
  const msg = event.data;
  const emitProgress = (stage: PptxProcessingStage, detail?: string) => {
    const progressMsg: PptxWorkerResponse = {
      id: msg.id,
      type: "progress",
      stage,
      detail,
    };
    self.postMessage(progressMsg);
  };

  try {
    if (msg.type === "inspect") {
      emitProgress("reading", "Reading presentation archive");
      const entries = await readPptxArchive(msg.buffer);
      emitProgress("analyzing", "Extracting slide metadata");
      const result = inspectPptxEntries(entries, msg.fileName, msg.fileSize);
      const res: PptxWorkerResponse = { id: msg.id, type: "result", payload: result };
      self.postMessage(res);
    } else if (msg.type === "split") {
      const result = await splitPresentation(
        msg.buffer,
        msg.fileName,
        msg.options,
        emitProgress
      );
      const res: PptxWorkerResponse = { id: msg.id, type: "result", payload: result };
      self.postMessage(res);
    } else if (msg.type === "merge") {
      const result = await mergePresentations(
        msg.sources,
        msg.selections,
        msg.outputFileName,
        emitProgress
      );
      const res: PptxWorkerResponse = { id: msg.id, type: "result", payload: result };
      self.postMessage(res);
    }
  } catch (err) {
    const errMsg: PptxWorkerResponse = {
      id: msg.id,
      type: "error",
      error: err instanceof Error ? err.message : "Failed to process presentation.",
    };
    self.postMessage(errMsg);
  }
};
