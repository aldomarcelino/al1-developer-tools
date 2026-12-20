"use client";

import { useEffect } from "react";
import type { FFmpeg } from "@ffmpeg/ffmpeg";
import type {
  VideoRuntimeRequest,
  VideoRuntimeResponse,
} from "../lib/media-engine/protocol";

async function loadConcatenatedWasmBlobUrl(): Promise<string> {
  const [part0Res, part1Res] = await Promise.all([
    fetch("/ffmpeg/ffmpeg-core.wasm.part0"),
    fetch("/ffmpeg/ffmpeg-core.wasm.part1"),
  ]);
  if (!part0Res.ok || !part1Res.ok) {
    throw new Error("Could not load local FFmpeg WebAssembly binary.");
  }
  const [buf0, buf1] = await Promise.all([
    part0Res.arrayBuffer(),
    part1Res.arrayBuffer(),
  ]);
  const blob = new Blob([buf0, buf1], { type: "application/wasm" });
  return URL.createObjectURL(blob);
}

export function VideoRuntime() {
  useEffect(() => {
    if (typeof window === "undefined" || window.parent === window) return;

    const origin = window.location.origin;
    const parent = window.parent;
    let ffmpegInstance: FFmpeg | null = null;
    let coreUrls: { coreURL: string; wasmURL: string } | null = null;
    let activeJobId: string | null = null;
    let cancelled = false;

    function send(message: VideoRuntimeResponse, transfer: Transferable[] = []) {
      parent.postMessage(message, origin, transfer);
    }

    async function ensureFFmpeg(jobId: string): Promise<FFmpeg> {
      if (ffmpegInstance) return ffmpegInstance;

      send({ type: "vs:progress", jobId, progress: null, stage: "preparing" });

      const { FFmpeg: FFmpegClass } = await import("@ffmpeg/ffmpeg");
      const ffmpeg = new FFmpegClass();

      if (!coreUrls) {
        const coreRes = await fetch("/ffmpeg/ffmpeg-core.js");
        if (!coreRes.ok) {
          throw new Error("Could not load local FFmpeg core script.");
        }
        const coreBlob = new Blob([await coreRes.arrayBuffer()], {
          type: "text/javascript",
        });
        const coreURL = URL.createObjectURL(coreBlob);
        const wasmURL = await loadConcatenatedWasmBlobUrl();
        coreUrls = { coreURL, wasmURL };
      }

      await ffmpeg.load({
        coreURL: coreUrls.coreURL,
        wasmURL: coreUrls.wasmURL,
      });

      ffmpegInstance = ffmpeg;
      return ffmpeg;
    }

    async function handleRun(req: Extract<VideoRuntimeRequest, { type: "vs:run" }>) {
      activeJobId = req.jobId;
      cancelled = false;
      const createdFiles: string[] = [];

      try {
        const ffmpeg = await ensureFFmpeg(req.jobId);

        const onProgress = ({ progress }: { progress: number; time: number }) => {
          if (cancelled || activeJobId !== req.jobId) return;
          const clamped =
            Number.isFinite(progress) && progress >= 0 && progress <= 1
              ? Math.min(0.99, Math.max(0, progress))
              : null;
          send({
            type: "vs:progress",
            jobId: req.jobId,
            progress: clamped,
            stage: "encoding",
          });
        };

        const onLog = ({ message }: { type: string; message: string }) => {
          if (cancelled || activeJobId !== req.jobId) return;
          send({
            type: "vs:progress",
            jobId: req.jobId,
            progress: null,
            stage: "encoding",
            log: message,
          });
        };

        ffmpeg.on("progress", onProgress);
        ffmpeg.on("log", onLog);

        try {
          send({
            type: "vs:progress",
            jobId: req.jobId,
            progress: null,
            stage: "resolving",
          });

          for (const input of req.inputs) {
            await ffmpeg.writeFile(input.name, new Uint8Array(input.buffer));
            createdFiles.push(input.name);
          }

          send({
            type: "vs:progress",
            jobId: req.jobId,
            progress: 0.02,
            stage: "processing-video",
          });

          const exitCode = await ffmpeg.exec(req.args);
          if (cancelled) {
            send({
              type: "vs:error",
              jobId: req.jobId,
              message: "Export cancelled.",
              cancelled: true,
            });
            return;
          }

          if (exitCode !== 0) {
            throw new Error(
              `FFmpeg exited with status ${exitCode}. The file or codec combination may be unsupported.`
            );
          }

          send({
            type: "vs:progress",
            jobId: req.jobId,
            progress: 0.99,
            stage: "finalizing",
          });
          createdFiles.push(req.outputName);
          const data = await ffmpeg.readFile(req.outputName);
          const bytes =
            data instanceof Uint8Array ? data : new TextEncoder().encode(data);
          const buffer = bytes.slice().buffer;

          send(
            {
              type: "vs:success",
              jobId: req.jobId,
              buffer,
              mimeType: req.mimeType,
              outputName: req.outputName,
            },
            [buffer]
          );
        } finally {
          ffmpeg.off("progress", onProgress);
          ffmpeg.off("log", onLog);
          for (const file of createdFiles) {
            try {
              await ffmpeg.deleteFile(file);
            } catch {
              // Ignore cleanup errors
            }
          }
        }
      } catch (err) {
        if (!cancelled) {
          const message =
            err instanceof Error && err.message
              ? err.message
              : "Video processing failed. Try a smaller file or lower output resolution.";
          send({ type: "vs:error", jobId: req.jobId, message });
        }
      } finally {
        if (activeJobId === req.jobId) {
          activeJobId = null;
        }
      }
    }

    function onMessage(event: MessageEvent<VideoRuntimeRequest>) {
      if (event.origin !== origin || event.source !== parent) return;
      const data = event.data;
      if (!data) return;

      if (data.type === "vs:cancel" && activeJobId === data.jobId) {
        cancelled = true;
        if (ffmpegInstance) {
          try {
            ffmpegInstance.terminate();
          } catch {
            // Ignore
          }
          ffmpegInstance = null;
        }
        send({
          type: "vs:error",
          jobId: data.jobId,
          message: "Export cancelled.",
          cancelled: true,
        });
        activeJobId = null;
        return;
      }

      if (data.type === "vs:run") {
        void handleRun(data);
      }
    }

    window.addEventListener("message", onMessage);
    send({ type: "vs:ready" });
    return () => {
      window.removeEventListener("message", onMessage);
      if (ffmpegInstance) {
        try {
          ffmpegInstance.terminate();
        } catch {
          // Ignore
        }
      }
      if (coreUrls) {
        URL.revokeObjectURL(coreUrls.coreURL);
        URL.revokeObjectURL(coreUrls.wasmURL);
      }
    };
  }, []);

  return null;
}
