const TING_SOUND_SRC = "/audio/glass-ting-original.wav";

let audioCtx: AudioContext | null = null;
let tingBuffer: AudioBuffer | null = null;
let rawPromise: Promise<ArrayBuffer | null> | null = null;

function getAudioContext(): AudioContext | null {
  if (typeof window === "undefined") return null;
  const Ctor =
    window.AudioContext ??
    (window as Window & { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!Ctor) return null;
  if (!audioCtx) {
    audioCtx = new Ctor();
  }
  if (audioCtx.state === "suspended") {
    void audioCtx.resume().catch(() => {});
  }
  return audioCtx;
}

/** Pre-fetch the glass ting audio file so first check-in playback is instant. */
export function preloadCheckSound(): void {
  if (typeof window === "undefined" || rawPromise) return;
  rawPromise = fetch(TING_SOUND_SRC)
    .then((res) => (res.ok ? res.arrayBuffer() : null))
    .catch(() => null);
}

/** Play the glass-ting audio sample when a habit check-in is completed. */
export function playCheckSound(): void {
  try {
    if (typeof window === "undefined") return;
    preloadCheckSound();
    const ctx = getAudioContext();

    if (ctx && tingBuffer) {
      const source = ctx.createBufferSource();
      const gain = ctx.createGain();
      source.buffer = tingBuffer;
      gain.gain.setValueAtTime(0.25, ctx.currentTime);
      source.connect(gain);
      gain.connect(ctx.destination);
      source.start();
      return;
    }

    const audio = new Audio(TING_SOUND_SRC);
    audio.volume = 0.25;
    void audio.play().catch(() => {});

    if (ctx && rawPromise) {
      void rawPromise
        .then((buf) => (buf ? ctx.decodeAudioData(buf.slice(0)) : null))
        .then((decoded) => {
          if (decoded) tingBuffer = decoded;
        })
        .catch(() => {});
    }
  } catch {
    // Ignore audio playback failures on restricted browsers
  }
}

/** Play a tiny soft tick when stepping a numeric habit value. */
export function playStepSound(): void {
  try {
    const ctx = getAudioContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = "sine";
    osc.frequency.setValueAtTime(520, now);
    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(0.03, now + 0.005);
    gain.gain.exponentialRampToValueAtTime(0.0005, now + 0.05);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.055);
  } catch {
    // Ignore audio context failures on restricted browsers
  }
}
