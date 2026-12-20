export interface FFmpegBridgeJobOptions {
  inputs: { name: string; file: Blob | Uint8Array }[];
  args: string[];
  outputName: string;
  mimeType: string;
  expectedDurationSeconds?: number;
  onProgress?: (progress: number | null, stage: string) => void;
  signal?: AbortSignal;
}

/**
 * Lightweight client bridge to Ramupod's isolated /tools/video-studio/runtime iframe
 * so subtitle burn-in and media conversion run in the WASM-enabled runtime.
 */
export class FFmpegRuntimeBridge {
  private iframe: HTMLIFrameElement | null = null;
  private readyPromise: Promise<void> | null = null;
  private activeJob: {
    jobId: string;
    resolve: (blob: Blob) => void;
    reject: (err: Error) => void;
    onProgress?: (progress: number | null, stage: string) => void;
  } | null = null;

  private ensureFrame(): Promise<void> {
    if (typeof window === "undefined" || typeof document === "undefined") {
      return Promise.reject(
        new Error("Video processing requires a browser environment.")
      );
    }
    if (this.iframe && this.readyPromise) return this.readyPromise;

    this.readyPromise = new Promise<void>((resolve, reject) => {
      const origin = window.location.origin;
      const frame = document.createElement("iframe");
      frame.src = "/tools/video-studio/runtime";
      frame.title = "Ramupod FFmpeg Runtime";
      frame.setAttribute("aria-hidden", "true");
      frame.style.position = "fixed";
      frame.style.width = "0";
      frame.style.height = "0";
      frame.style.border = "0";
      frame.style.opacity = "0";
      frame.style.pointerEvents = "none";

      const timeout = window.setTimeout(() => {
        reject(new Error("Timed out initializing the local video runtime."));
      }, 20_000);

      const onMessage = (event: MessageEvent) => {
        if (event.origin !== origin || event.source !== frame.contentWindow) return;
        const data = event.data;
        if (!data) return;
        if (data.type === "vs:ready") {
          window.clearTimeout(timeout);
          resolve();
          return;
        }
        const job = this.activeJob;
        if (!job || data.jobId !== job.jobId) return;
        if (data.type === "vs:progress") {
          job.onProgress?.(data.progress, data.stage);
        } else if (data.type === "vs:result") {
          this.activeJob = null;
          job.resolve(new Blob([data.buffer], { type: data.mimeType }));
        } else if (data.type === "vs:error") {
          this.activeJob = null;
          job.reject(new Error(data.error || "FFmpeg processing failed."));
        }
      };

      window.addEventListener("message", onMessage);
      document.body.appendChild(frame);
      this.iframe = frame;
    });

    return this.readyPromise;
  }

  async runJob(options: FFmpegBridgeJobOptions): Promise<Blob> {
    await this.ensureFrame();
    const frameWindow = this.iframe?.contentWindow;
    if (!frameWindow) throw new Error("Video runtime unavailable.");

    const jobId = `subjob-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
    const transferredInputs: { name: string; buffer: ArrayBuffer }[] = [];
    const transferList: Transferable[] = [];

    for (const inp of options.inputs) {
      const buf =
        inp.file instanceof Uint8Array
          ? inp.file.slice().buffer
          : await inp.file.arrayBuffer();
      transferredInputs.push({ name: inp.name, buffer: buf });
      transferList.push(buf);
    }

    return new Promise<Blob>((resolve, reject) => {
      if (options.signal?.aborted) {
        reject(new Error("Export cancelled."));
        return;
      }

      const onAbort = () => {
        frameWindow.postMessage({ type: "vs:cancel", jobId }, window.location.origin);
        this.activeJob = null;
        reject(new Error("Export cancelled."));
      };
      options.signal?.addEventListener("abort", onAbort, { once: true });

      this.activeJob = {
        jobId,
        resolve: (b) => {
          options.signal?.removeEventListener("abort", onAbort);
          resolve(b);
        },
        reject: (e) => {
          options.signal?.removeEventListener("abort", onAbort);
          reject(e);
        },
        onProgress: options.onProgress,
      };

      frameWindow.postMessage(
        {
          type: "vs:run",
          jobId,
          inputs: transferredInputs,
          args: options.args,
          outputName: options.outputName,
          mimeType: options.mimeType,
          expectedDurationSeconds: options.expectedDurationSeconds,
        },
        window.location.origin,
        transferList
      );
    });
  }
}

export const subtitleFFmpegBridge = new FFmpegRuntimeBridge();
