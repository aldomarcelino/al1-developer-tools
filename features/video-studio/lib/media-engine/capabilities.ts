export interface MediaCapabilitiesReport {
  webAssembly: boolean;
  webWorkers: boolean;
  sharedArrayBuffer: boolean;
  crossOriginIsolated: boolean;
  webCodecs: boolean;
  videoEncoder: boolean;
  videoDecoder: boolean;
  audioEncoder: boolean;
  audioDecoder: boolean;
  canvas2d: boolean;
  webAudio: boolean;
  deviceMemoryGb: number | null;
  hardwareConcurrency: number | null;
  playableVideoTypes: string[];
  playableAudioTypes: string[];
  recommendedMaxFileSizeMb: number;
  recommendedMaxResolution: string;
}

const VIDEO_PROBE_TYPES = [
  'video/mp4; codecs="avc1.42E01E, mp4a.40.2"',
  'video/mp4; codecs="avc1.64001F"',
  'video/webm; codecs="vp8, opus"',
  'video/webm; codecs="vp9, opus"',
  "video/webm",
  "video/quicktime",
  "video/x-matroska",
];

const AUDIO_PROBE_TYPES = [
  "audio/mpeg",
  "audio/wav",
  "audio/aac",
  "audio/mp4",
  "audio/ogg; codecs=opus",
  "audio/flac",
];

export function detectMediaCapabilities(): MediaCapabilitiesReport {
  const hasWindow = typeof window !== "undefined";
  const hasDocument = typeof document !== "undefined";
  const hasNavigator = typeof navigator !== "undefined";

  const webAssembly =
    typeof WebAssembly === "object" && typeof WebAssembly.compile === "function";
  const webWorkers = hasWindow && typeof Worker === "function";
  const sharedArrayBuffer = typeof SharedArrayBuffer === "function";
  const crossOriginIsolated = hasWindow && Boolean(window.crossOriginIsolated);

  const videoEncoder = hasWindow && typeof window.VideoEncoder === "function";
  const videoDecoder = hasWindow && typeof window.VideoDecoder === "function";
  const audioEncoder = hasWindow && typeof window.AudioEncoder === "function";
  const audioDecoder = hasWindow && typeof window.AudioDecoder === "function";
  const webCodecs = videoEncoder && videoDecoder;

  let canvas2d = false;
  const playableVideoTypes: string[] = [];
  const playableAudioTypes: string[] = [];

  if (hasDocument) {
    try {
      const canvas = document.createElement("canvas");
      canvas2d = Boolean(canvas.getContext("2d"));
    } catch {
      canvas2d = false;
    }

    try {
      const video = document.createElement("video");
      if (typeof video.canPlayType === "function") {
        for (const mime of VIDEO_PROBE_TYPES) {
          if (video.canPlayType(mime) !== "") {
            playableVideoTypes.push(mime);
          }
        }
      }
    } catch {
      // Ignore probe failure
    }

    try {
      const audio = document.createElement("audio");
      if (typeof audio.canPlayType === "function") {
        for (const mime of AUDIO_PROBE_TYPES) {
          if (audio.canPlayType(mime) !== "") {
            playableAudioTypes.push(mime);
          }
        }
      }
    } catch {
      // Ignore probe failure
    }
  }

  const webAudio =
    hasWindow &&
    (typeof window.AudioContext === "function" ||
      typeof (window as unknown as { webkitAudioContext?: unknown })
        .webkitAudioContext === "function");

  const deviceMemoryGb =
    hasNavigator &&
    "deviceMemory" in navigator &&
    typeof (navigator as { deviceMemory?: number }).deviceMemory === "number"
      ? (navigator as { deviceMemory: number }).deviceMemory
      : null;

  const hardwareConcurrency =
    hasNavigator && typeof navigator.hardwareConcurrency === "number"
      ? navigator.hardwareConcurrency
      : null;

  const lowMemory = deviceMemoryGb !== null && deviceMemoryGb <= 2;
  const recommendedMaxFileSizeMb = lowMemory ? 150 : 500;
  const recommendedMaxResolution = lowMemory ? "1080p" : "4K";

  return {
    webAssembly,
    webWorkers,
    sharedArrayBuffer,
    crossOriginIsolated,
    webCodecs,
    videoEncoder,
    videoDecoder,
    audioEncoder,
    audioDecoder,
    canvas2d,
    webAudio,
    deviceMemoryGb,
    hardwareConcurrency,
    playableVideoTypes,
    playableAudioTypes,
    recommendedMaxFileSizeMb,
    recommendedMaxResolution,
  };
}

export const SUPPORTED_IMPORT_VIDEO_EXTENSIONS = [
  "mp4",
  "webm",
  "mov",
  "mkv",
  "avi",
  "m4v",
] as const;
export const SUPPORTED_IMPORT_AUDIO_EXTENSIONS = [
  "mp3",
  "wav",
  "aac",
  "m4a",
  "ogg",
  "flac",
] as const;
export const SUPPORTED_IMPORT_IMAGE_EXTENSIONS = ["png", "jpg", "jpeg", "webp"] as const;
export const SUPPORTED_IMPORT_SUBTITLE_EXTENSIONS = ["srt", "vtt"] as const;

export const OUTPUT_FORMAT_INFO: Record<
  string,
  {
    ext: string;
    mimeType: string;
    kind: "video" | "audio" | "image";
    videoCodecs: string[];
    audioCodecs: string[];
    supportsAudio: boolean;
  }
> = {
  mp4: {
    ext: "mp4",
    mimeType: "video/mp4",
    kind: "video",
    videoCodecs: ["libx264"],
    audioCodecs: ["aac", "libmp3lame"],
    supportsAudio: true,
  },
  webm: {
    ext: "webm",
    mimeType: "video/webm",
    kind: "video",
    videoCodecs: ["libvpx", "libvpx-vp9"],
    audioCodecs: ["libopus", "libvorbis"],
    supportsAudio: true,
  },
  gif: {
    ext: "gif",
    mimeType: "image/gif",
    kind: "image",
    videoCodecs: ["gif"],
    audioCodecs: [],
    supportsAudio: false,
  },
  mp3: {
    ext: "mp3",
    mimeType: "audio/mpeg",
    kind: "audio",
    videoCodecs: [],
    audioCodecs: ["libmp3lame"],
    supportsAudio: true,
  },
  wav: {
    ext: "wav",
    mimeType: "audio/wav",
    kind: "audio",
    videoCodecs: [],
    audioCodecs: ["pcm_s16le"],
    supportsAudio: true,
  },
  aac: {
    ext: "aac",
    mimeType: "audio/aac",
    kind: "audio",
    videoCodecs: [],
    audioCodecs: ["aac"],
    supportsAudio: true,
  },
  m4a: {
    ext: "m4a",
    mimeType: "audio/mp4",
    kind: "audio",
    videoCodecs: [],
    audioCodecs: ["aac"],
    supportsAudio: true,
  },
  ogg: {
    ext: "ogg",
    mimeType: "audio/ogg",
    kind: "audio",
    videoCodecs: [],
    audioCodecs: ["libopus", "libvorbis"],
    supportsAudio: true,
  },
  flac: {
    ext: "flac",
    mimeType: "audio/flac",
    kind: "audio",
    videoCodecs: [],
    audioCodecs: ["flac"],
    supportsAudio: true,
  },
};

export function validateCodecContainerPair(
  format: string,
  videoCodec: string,
  audioCodec: string
): { valid: boolean; reason?: string } {
  const info = OUTPUT_FORMAT_INFO[format];
  if (!info) {
    return { valid: false, reason: `Unsupported output format: ${format}` };
  }
  if (
    info.kind === "video" &&
    videoCodec !== "auto" &&
    !info.videoCodecs.includes(videoCodec)
  ) {
    return {
      valid: false,
      reason: `Video codec ${videoCodec} is not compatible with ${format.toUpperCase()} container.`,
    };
  }
  if (
    info.supportsAudio &&
    audioCodec !== "auto" &&
    !info.audioCodecs.includes(audioCodec)
  ) {
    return {
      valid: false,
      reason: `Audio codec ${audioCodec} is not compatible with ${format.toUpperCase()} container.`,
    };
  }
  return { valid: true };
}
