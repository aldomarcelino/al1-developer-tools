import { BRAND_COLORS } from "../../../lib/brand-colors.ts";

const MAX_WAVEFORM_BYTES = 200 * 1024 * 1024; // 200 MB safety guard

export async function extractWaveformPeaks(
  file: File,
  targetBins = 500
): Promise<{ peaks: number[]; warning?: string }> {
  if (file.size > MAX_WAVEFORM_BYTES) {
    return {
      peaks: [],
      warning:
        "Media file exceeds 200 MB; waveform visualization was skipped to preserve browser memory.",
    };
  }

  const AudioCtx =
    typeof window !== "undefined"
      ? window.AudioContext ||
        (window as unknown as { webkitAudioContext?: typeof AudioContext })
          .webkitAudioContext
      : undefined;
  if (!AudioCtx) {
    return { peaks: [], warning: "Web Audio API unavailable in this browser." };
  }

  const ctx = new AudioCtx();
  try {
    const buffer = await file.arrayBuffer();
    const audioBuffer = await ctx.decodeAudioData(buffer);
    const channelData = audioBuffer.getChannelData(0);
    const totalSamples = channelData.length;
    if (totalSamples === 0) return { peaks: [] };

    const bins = Math.min(targetBins, totalSamples);
    const blockSize = Math.max(1, Math.floor(totalSamples / bins));
    const peaks: number[] = [];

    for (let i = 0; i < bins; i++) {
      const start = i * blockSize;
      const end = Math.min(totalSamples, start + blockSize);
      let maxAmp = 0;
      const stride = Math.max(1, Math.floor((end - start) / 32));
      for (let j = start; j < end; j += stride) {
        const amp = Math.abs(channelData[j]);
        if (amp > maxAmp) maxAmp = amp;
      }
      peaks.push(Math.round(maxAmp * 1000) / 1000);
    }

    return { peaks };
  } catch {
    return {
      peaks: [],
      warning:
        "Could not decode audio track for waveform; subtitle editing remains fully available.",
    };
  } finally {
    await ctx.close().catch(() => {});
  }
}

/**
 * Generates a compact 10-second synthetic sample video (WebM) locally in the browser
 * so "Try example" works 100% offline with real playback.
 */
export async function createSampleVideoFile(): Promise<File> {
  const width = 640;
  const height = 360;
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext("2d");
  if (!ctx || typeof MediaRecorder === "undefined") {
    throw new Error("MediaRecorder unavailable");
  }

  const stream = canvas.captureStream(24);
  const mimeType = MediaRecorder.isTypeSupported("video/webm;codecs=vp8")
    ? "video/webm;codecs=vp8"
    : "video/webm";
  const recorder = new MediaRecorder(stream, { mimeType });
  const chunks: Blob[] = [];
  recorder.ondataavailable = (e) => {
    if (e.data.size > 0) chunks.push(e.data);
  };

  const startMs = performance.now();
  const durationMs = 3600;
  recorder.start();

  await new Promise<void>((resolve) => {
    const draw = () => {
      const elapsed = performance.now() - startMs;
      const progress = Math.min(1, elapsed / durationMs);

      ctx.fillStyle = BRAND_COLORS.ink;
      ctx.fillRect(0, 0, width, height);

      // Animated geometric shapes
      ctx.fillStyle = BRAND_COLORS.lime;
      ctx.beginPath();
      ctx.arc(140 + progress * 360, 140, 48, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = BRAND_COLORS.green;
      ctx.fillRect(80, 230, 480 * progress, 18);

      ctx.fillStyle = BRAND_COLORS.surface;
      ctx.font = "700 18px sans-serif";
      ctx.fillText(`Ramupod Subtitle Studio • ${(elapsed / 1000).toFixed(1)}s`, 160, 80);

      if (elapsed < durationMs) {
        requestAnimationFrame(draw);
      } else {
        recorder.stop();
        resolve();
      }
    };
    draw();
  });

  await new Promise<void>((resolve) => {
    recorder.onstop = () => resolve();
  });

  const blob = new Blob(chunks, { type: "video/webm" });
  return new File([blob], "ramupod-subtitle-sample.webm", { type: "video/webm" });
}
