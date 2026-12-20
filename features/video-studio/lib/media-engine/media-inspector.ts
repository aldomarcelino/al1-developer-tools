import {
  SUPPORTED_IMPORT_AUDIO_EXTENSIONS,
  SUPPORTED_IMPORT_IMAGE_EXTENSIONS,
  SUPPORTED_IMPORT_VIDEO_EXTENSIONS,
} from "./capabilities.ts";
import type { MediaAsset, MediaKind } from "./types.ts";

export function classifyMediaFile(file: File): MediaKind | null {
  const ext = file.name.split(".").pop()?.toLowerCase() ?? "";
  const mime = file.type.toLowerCase();

  if (
    mime.startsWith("video/") ||
    (SUPPORTED_IMPORT_VIDEO_EXTENSIONS as readonly string[]).includes(ext)
  ) {
    return "video";
  }
  if (
    mime.startsWith("audio/") ||
    (SUPPORTED_IMPORT_AUDIO_EXTENSIONS as readonly string[]).includes(ext)
  ) {
    return "audio";
  }
  if (
    mime.startsWith("image/") ||
    (SUPPORTED_IMPORT_IMAGE_EXTENSIONS as readonly string[]).includes(ext)
  ) {
    return "image";
  }
  return null;
}

function detectVideoHasAudio(video: HTMLVideoElement): boolean {
  const v = video as HTMLVideoElement & {
    mozHasAudio?: boolean;
    webkitAudioDecodedByteCount?: number;
    audioTracks?: { length: number };
  };
  if (typeof v.mozHasAudio === "boolean") return v.mozHasAudio;
  if (v.audioTracks && typeof v.audioTracks.length === "number") {
    return v.audioTracks.length > 0;
  }
  if (
    typeof v.webkitAudioDecodedByteCount === "number" &&
    v.webkitAudioDecodedByteCount > 0
  ) {
    return true;
  }
  // If browser doesn't expose audioTracks before playback, assume true and let FFmpeg verify on export
  return true;
}

async function generateVideoThumbnails(
  video: HTMLVideoElement,
  duration: number,
  count = 5
): Promise<string[]> {
  if (!video.videoWidth || !video.videoHeight || duration <= 0) return [];

  const targetWidth = 160;
  const targetHeight = Math.max(
    90,
    Math.round((video.videoHeight / video.videoWidth) * targetWidth)
  );
  const canvas = document.createElement("canvas");
  canvas.width = targetWidth;
  canvas.height = targetHeight;
  const ctx = canvas.getContext("2d");
  if (!ctx) return [];

  const thumbs: string[] = [];
  const sampleCount = Math.min(count, Math.max(1, Math.ceil(duration)));
  const originalTime = video.currentTime;

  try {
    for (let i = 0; i < sampleCount; i++) {
      const targetTime =
        sampleCount === 1
          ? Math.min(duration * 0.25, duration)
          : Math.min(duration - 0.05, (duration * i) / sampleCount + 0.05);

      await new Promise<void>((resolve) => {
        const timer = window.setTimeout(() => {
          video.removeEventListener("seeked", onSeeked);
          resolve();
        }, 1200);
        const onSeeked = () => {
          window.clearTimeout(timer);
          video.removeEventListener("seeked", onSeeked);
          resolve();
        };
        video.addEventListener("seeked", onSeeked);
        video.currentTime = Math.max(0, targetTime);
      });

      ctx.drawImage(video, 0, 0, targetWidth, targetHeight);
      thumbs.push(canvas.toDataURL("image/jpeg", 0.65));
    }
  } catch {
    // Ignore thumbnail extraction errors on restricted/odd streams
  } finally {
    canvas.width = 0;
    canvas.height = 0;
    try {
      video.currentTime = originalTime;
    } catch {
      // Ignore
    }
  }

  return thumbs;
}

export async function inspectMediaFile(file: File): Promise<MediaAsset> {
  if (!file || file.size === 0) {
    throw new Error("The selected file is empty.");
  }

  const kind = classifyMediaFile(file);
  if (!kind) {
    throw new Error(
      `Unsupported file format (${file.name}). Please choose MP4, WebM, MOV, MKV, MP3, WAV, PNG, JPG, or WebP.`
    );
  }

  const objectUrl = URL.createObjectURL(file);
  const id = `asset-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;

  if (kind === "image") {
    try {
      const dims = await new Promise<{ width: number; height: number }>(
        (resolve, reject) => {
          const img = new Image();
          img.onload = () =>
            resolve({ width: img.naturalWidth, height: img.naturalHeight });
          img.onerror = () => reject(new Error("Could not decode image file."));
          img.src = objectUrl;
        }
      );
      return {
        id,
        name: file.name,
        kind,
        mimeType: file.type || "image/png",
        file,
        objectUrl,
        sizeBytes: file.size,
        duration: 0,
        width: dims.width,
        height: dims.height,
        fps: null,
        hasAudio: false,
        thumbnails: [objectUrl],
      };
    } catch (err) {
      URL.revokeObjectURL(objectUrl);
      throw err;
    }
  }

  if (kind === "audio") {
    try {
      const duration = await new Promise<number>((resolve, reject) => {
        const audio = document.createElement("audio");
        audio.preload = "metadata";
        const cleanup = () => {
          audio.removeAttribute("src");
          audio.load();
        };
        audio.onloadedmetadata = () => {
          const dur = Number.isFinite(audio.duration) ? audio.duration : 0;
          cleanup();
          resolve(dur);
        };
        audio.onerror = () => {
          cleanup();
          reject(
            new Error(
              "This audio file uses a format or codec your browser cannot decode."
            )
          );
        };
        audio.src = objectUrl;
      });

      return {
        id,
        name: file.name,
        kind,
        mimeType: file.type || "audio/mpeg",
        file,
        objectUrl,
        sizeBytes: file.size,
        duration,
        width: 0,
        height: 0,
        fps: null,
        hasAudio: true,
        thumbnails: [],
      };
    } catch (err) {
      URL.revokeObjectURL(objectUrl);
      throw err;
    }
  }

  // Video inspection
  const video = document.createElement("video");
  video.preload = "auto";
  video.muted = true;
  video.playsInline = true;

  try {
    const meta = await new Promise<{
      duration: number;
      width: number;
      height: number;
      hasAudio: boolean;
    }>((resolve, reject) => {
      const timer = window.setTimeout(() => {
        reject(
          new Error(
            "Timed out reading video metadata. The file may be corrupted or unsupported."
          )
        );
      }, 10_000);

      video.onloadeddata = () => {
        window.clearTimeout(timer);
        const duration = Number.isFinite(video.duration) ? video.duration : 0;
        resolve({
          duration,
          width: video.videoWidth || 1280,
          height: video.videoHeight || 720,
          hasAudio: detectVideoHasAudio(video),
        });
      };
      video.onerror = () => {
        window.clearTimeout(timer);
        reject(
          new Error(
            "This video uses a codec your browser cannot decode. Try converting it to MP4 (H.264) or WebM."
          )
        );
      };
      video.src = objectUrl;
    });

    const thumbnails = await generateVideoThumbnails(video, meta.duration, 5);

    return {
      id,
      name: file.name,
      kind,
      mimeType: file.type || "video/mp4",
      file,
      objectUrl,
      sizeBytes: file.size,
      duration: meta.duration,
      width: meta.width,
      height: meta.height,
      fps: null,
      hasAudio: meta.hasAudio,
      thumbnails,
    };
  } catch (err) {
    URL.revokeObjectURL(objectUrl);
    throw err;
  } finally {
    video.removeAttribute("src");
    video.load();
  }
}

export function revokeMediaAssetUrl(asset: MediaAsset) {
  if (asset.objectUrl && asset.objectUrl.startsWith("blob:")) {
    URL.revokeObjectURL(asset.objectUrl);
  }
}
