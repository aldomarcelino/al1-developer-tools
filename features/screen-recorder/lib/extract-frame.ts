export interface ExtractedFrameResult {
  blob: Blob;
  width: number;
  height: number;
  timestampSeconds: number;
  filename: string;
}

/**
 * Formats a relative playback position (in seconds) as HH-MM-SS-MMM for filenames.
 */
export function formatFrameTimestamp(seconds: number): string {
  const safeSeconds = Number.isFinite(seconds) && seconds > 0 ? seconds : 0;
  const totalMs = Math.round(safeSeconds * 1000);
  const hours = Math.floor(totalMs / 3_600_000);
  const minutes = Math.floor((totalMs % 3_600_000) / 60_000);
  const secs = Math.floor((totalMs % 60_000) / 1000);
  const ms = totalMs % 1000;

  const pad2 = (n: number) => String(n).padStart(2, "0");
  const pad3 = (n: number) => String(n).padStart(3, "0");

  return `${pad2(hours)}-${pad2(minutes)}-${pad2(secs)}-${pad3(ms)}`;
}

export function buildFrameFilename(seconds: number): string {
  return `recording-frame-${formatFrameTimestamp(seconds)}.png`;
}

/**
 * Ensures playback is paused and any pending seek/decode finishes before reading pixels.
 */
export async function waitForVideoFrameReady(
  video: HTMLVideoElement,
  timeoutMs = 4000
): Promise<void> {
  if (!video.paused) {
    video.pause();
  }

  if (video.seeking || video.readyState < 2) {
    await new Promise<void>((resolve, reject) => {
      let settled = false;
      const cleanup = () => {
        video.removeEventListener("seeked", onReady);
        video.removeEventListener("loadeddata", onReady);
        video.removeEventListener("canplay", onReady);
        video.removeEventListener("error", onError);
        window.clearTimeout(timer);
      };
      const onReady = () => {
        if (settled) return;
        if (video.seeking || video.readyState < 2) return;
        settled = true;
        cleanup();
        // Wait one animation frame so the decoded seek target is flushed.
        if (typeof window.requestAnimationFrame === "function") {
          window.requestAnimationFrame(() => resolve());
        } else {
          resolve();
        }
      };
      const onError = () => {
        if (settled) return;
        settled = true;
        cleanup();
        reject(new Error("Video frame could not be decoded."));
      };
      const timer = window.setTimeout(() => {
        if (settled) return;
        settled = true;
        cleanup();
        reject(new Error("Timed out waiting for the target video frame."));
      }, timeoutMs);

      video.addEventListener("seeked", onReady);
      video.addEventListener("loadeddata", onReady);
      video.addEventListener("canplay", onReady);
      video.addEventListener("error", onError);
    });
  }

  if (!video.videoWidth || !video.videoHeight) {
    throw new Error("Video frame dimensions are not ready yet.");
  }
}

/**
 * Extracts the current decoded frame from a recording <video> element as a native-resolution PNG.
 */
export async function extractVideoFrameAsPng(
  video: HTMLVideoElement
): Promise<ExtractedFrameResult> {
  await waitForVideoFrameReady(video);

  const width = video.videoWidth;
  const height = video.videoHeight;
  const timestampSeconds = Number.isFinite(video.currentTime) ? video.currentTime : 0;

  const canvas = document.createElement("canvas");
  try {
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext("2d");
    if (!ctx) {
      throw new Error("Canvas 2D context is unavailable in this browser.");
    }

    ctx.drawImage(video, 0, 0, width, height);

    const blob = await new Promise<Blob | null>((resolve) =>
      canvas.toBlob((result) => resolve(result), "image/png")
    );
    if (!blob) {
      throw new Error("Failed to encode the video frame as PNG.");
    }

    return {
      blob,
      width,
      height,
      timestampSeconds,
      filename: buildFrameFilename(timestampSeconds),
    };
  } finally {
    canvas.width = 0;
    canvas.height = 0;
  }
}
