export interface RuntimeInputFile {
  name: string;
  buffer: ArrayBuffer;
}

export type VideoRuntimeRequest =
  | {
      type: "vs:run";
      jobId: string;
      inputs: RuntimeInputFile[];
      args: string[];
      outputName: string;
      mimeType: string;
      expectedDurationSeconds?: number;
    }
  | {
      type: "vs:cancel";
      jobId: string;
    };

export type VideoRuntimeResponse =
  | { type: "vs:ready" }
  | {
      type: "vs:progress";
      jobId: string;
      progress: number | null;
      stage: string;
      log?: string;
    }
  | {
      type: "vs:success";
      jobId: string;
      buffer: ArrayBuffer;
      mimeType: string;
      outputName: string;
    }
  | {
      type: "vs:error";
      jobId: string;
      message: string;
      cancelled?: boolean;
    };
