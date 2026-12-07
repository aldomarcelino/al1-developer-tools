/**
 * Locally synthesized Web Audio API ambient soundscapes (no external audio assets).
 * Disabled by default; starts only on explicit user interaction.
 */

export type AmbientSoundId = "none" | "rain" | "brown" | "white" | "ocean";

let ambientCtx: AudioContext | null = null;
let activeSource: AudioBufferSourceNode | null = null;
let activeGain: GainNode | null = null;

function createNoiseBuffer(ctx: AudioContext, kind: Exclude<AmbientSoundId, "none">): AudioBuffer {
  const sampleRate = ctx.sampleRate;
  const seconds = 4;
  const length = sampleRate * seconds;
  const buffer = ctx.createBuffer(1, length, sampleRate);
  const data = buffer.getChannelData(0);

  if (kind === "white") {
    for (let i = 0; i < length; i++) {
      data[i] = (Math.random() * 2 - 1) * 0.25;
    }
  } else if (kind === "brown") {
    let lastOut = 0;
    for (let i = 0; i < length; i++) {
      const white = Math.random() * 2 - 1;
      data[i] = (lastOut + 0.02 * white) / 1.02;
      lastOut = data[i];
      data[i] *= 1.8;
    }
  } else if (kind === "rain") {
    let b0 = 0;
    let b1 = 0;
    let b2 = 0;
    for (let i = 0; i < length; i++) {
      const white = Math.random() * 2 - 1;
      b0 = 0.99765 * b0 + white * 0.099046;
      b1 = 0.963 * b1 + white * 0.2965164;
      b2 = 0.57 * b2 + white * 1.0526913;
      data[i] = (b0 + b1 + b2 + white * 0.1848) * 0.08;
    }
  } else {
    // Ocean waves: slow amplitude-modulated brown/pink blend
    let lastOut = 0;
    for (let i = 0; i < length; i++) {
      const white = Math.random() * 2 - 1;
      lastOut = (lastOut + 0.025 * white) / 1.025;
      const swell = 0.45 + 0.55 * Math.sin((2 * Math.PI * i) / length);
      data[i] = lastOut * 2.1 * swell;
    }
  }

  return buffer;
}

export function stopAmbientSound(): void {
  if (activeSource) {
    try {
      activeSource.stop();
    } catch {
      /* already stopped */
    }
    activeSource.disconnect();
    activeSource = null;
  }
  if (activeGain) {
    activeGain.disconnect();
    activeGain = null;
  }
}

export function setAmbientVolume(volume: number): void {
  if (activeGain && ambientCtx) {
    activeGain.gain.setTargetAtTime(
      Math.max(0, Math.min(1, volume)) * 0.4,
      ambientCtx.currentTime,
      0.05
    );
  }
}

export function startAmbientSound(
  kind: AmbientSoundId,
  volume: number
): boolean {
  stopAmbientSound();
  if (kind === "none" || typeof window === "undefined" || !window.AudioContext) {
    return false;
  }

  try {
    if (!ambientCtx || ambientCtx.state === "closed") {
      ambientCtx = new window.AudioContext();
    }
    if (ambientCtx.state === "suspended") {
      void ambientCtx.resume().catch(() => {});
    }

    const source = ambientCtx.createBufferSource();
    source.buffer = createNoiseBuffer(ambientCtx, kind);
    source.loop = true;

    const gain = ambientCtx.createGain();
    gain.gain.value = Math.max(0, Math.min(1, volume)) * 0.4;

    source.connect(gain);
    gain.connect(ambientCtx.destination);
    source.start();

    activeSource = source;
    activeGain = gain;
    return true;
  } catch {
    return false;
  }
}
