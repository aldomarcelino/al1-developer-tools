import type { VideoRuntimeRequest, VideoRuntimeResponse } from "./protocol.ts";

export interface RunFFmpegJobOptions {
  inputs: { name: string; file: Blob | Uint8Array }[];
  args: string[];
  outputName: string;
  mimeType: string;
  expectedDurationSeconds?: number;
  onProgress?: (progress: number | null, stage: string, log?: string) => void;
  signal?: AbortSignal;
}

class VideoRuntimeClient {
  private iframe: HTMLIFrameElement | null = null;
  private readyPromise: Promise<void> | null = null;
  private activeJob: {
    jobId: string;
    resolve: (blob: Blob) => void;
    reject: (err: Error) => void;
    onProgress?: (progress: number | null, stage: string, log?: string) => void;
  } | null = null;

  private ensureFrame(): Promise<void> {
    if (typeof window === "undefined" || typeof document === "undefined") {
      return Promise.reject(
        new Error("Video processing requires a browser environment.")
      );
    }

    if (this.iframe && this.readyPromise) {
      return this.readyPromise;
    }

    this.readyPromise = new Promise<void>((resolve, reject) => {
      const origin = window.location.origin;
      const frame = document.createElement("iframe");
      frame.src = "/tools/video-studio/runtime";
      frame.title = "Ramupod Video Processing Runtime";
      frame.setAttribute("aria-hidden", "true");
      frame.style.position = "fixed";
      frame.style.width = "0";
      frame.style.height = "0";
      frame.style.border = "0";
      frame.style.opacity = "0";
      frame.style.pointerEvents = "none";

      const timeout = window.setTimeout(() => {
        reject(new Error("Timed out initializing the local video engine."));
      }, 20_000);

      const onMessage = (event: MessageEvent<VideoRuntimeResponse>) => {
        if (event.origin !== origin || event.source !== frame.contentWindow) return;
        const data = event.data;
        if (!data) return;

        if (data.type === "vs:ready") {
          window.clearTimeout(timeout);
          resolve();
          return;
        }

        const job = this.activeJob;
        if (!job || ("jobId" in data && data.jobId !== job.jobId)) return;

        if (data.type === "vs:progress") {
          job.onProgress?.(data.progress, data.stage, data.log);
        } else if (data.type === "vs:success") {
          this.activeJob = null;
          job.resolve(new Blob([data.buffer], { type: data.mimeType }));
        } else if (data.type === "vs:error") {
          this.activeJob = null;
          job.reject(new Error(data.cancelled ? "Export cancelled." : data.message));
        }
      };

      window.addEventListener("message", onMessage);
      this.iframe = frame;
      document.body.appendChild(frame);
    });

    return this.readyPromise;
  }

  async runJob(options: RunFFmpegJobOptions): Promise<Blob> {
    if (this.activeJob) {
      throw new Error(
        "Another export job is already running. Cancel it or wait for it to finish."
      );
    }

    await this.ensureFrame();
    const target = this.iframe?.contentWindow;
    if (!target) {
      throw new Error("Video runtime frame is unavailable.");
    }

    const jobId = `job-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;

    const preparedInputs = await Promise.all(
      options.inputs.map(async (input) => {
        const buffer =
          input.file instanceof Uint8Array
            ? input.file.slice().buffer
            : await input.file.arrayBuffer();
        return { name: input.name, buffer };
      })
    );

    return new Promise<Blob>((resolve, reject) => {
      this.activeJob = {
        jobId,
        resolve,
        reject,
        onProgress: options.onProgress,
      };

      const onAbort = () => {
        const cancelMsg: VideoRuntimeRequest = { type: "vs:cancel", jobId };
        target.postMessage(cancelMsg, window.location.origin);
      };

      if (options.signal) {
        if (options.signal.aborted) {
          this.activeJob = null;
          reject(new Error("Export cancelled."));
          return;
        }
        options.signal.addEventListener("abort", onAbort, { once: true });
      }

      const request: VideoRuntimeRequest = {
        type: "vs:run",
        jobId,
        inputs: preparedInputs,
        args: options.args,
        outputName: options.outputName,
        mimeType: options.mimeType,
        expectedDurationSeconds: options.expectedDurationSeconds,
      };

      const transferables = preparedInputs.map((i) => i.buffer);
      target.postMessage(request, window.location.origin, transferables);
    });
  }
}

export const videoRuntimeClient = new VideoRuntimeClient();
