/**
 * Locally synthesized Web Audio API ambient soundscapes (no external audio assets).
 * Disabled by default; starts only on explicit user interaction.
 */

export type AmbientSoundId =
  "none" | "rain" | "brown" | "white" | "ocean" | "fire" | "fan" | "pink" | "lofi";

let ambientCtx: AudioContext | null = null;
let activeSource: AudioBufferSourceNode | null = null;
let activeGain: GainNode | null = null;

let playing: AmbientSoundId = "none";
let pausedForBreak = false;
export const isAmbientPaused = () => pausedForBreak;
const listeners = new Set<() => void>();
export const getPlayingAmbient = () => playing;
export function subscribeAmbient(listener: () => void) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

function setPlaying(kind: AmbientSoundId) {
  playing = kind;
  for (const listener of listeners) listener();
}

// Eight bars at 75 BPM. Render once at a lower sample rate for a soft, lo-fi tone.
function createLofiBuffer(ctx: AudioContext) {
  const rate = 24000;
  const beat = 0.8;
  const length = rate * beat * 32;
  const buffer = ctx.createBuffer(1, length, rate);
  const data = buffer.getChannelData(0);
  const tau = 2 * Math.PI;
  function key(midi: number, at: number, level: number, duration: number) {
    const start = Math.round(at * beat * rate);
    const hz = 440 * 2 ** ((midi - 69) / 12);
    for (let i = 0; i < rate * duration; i++) {
      const t = i / rate;
      const phase = tau * hz * t;
      const envelope = Math.min(1, t * 75) * Math.exp((-6 * t) / duration);
      data[(start + i) % length] +=
        level * envelope * (Math.sin(phase) + 0.15 * Math.sin(phase * 2.005));
    }
  }
  const chords = [
    [41, 57, 60, 64, 67],
    [40, 55, 59, 62, 67],
    [38, 53, 57, 60, 64],
    [43, 53, 57, 59, 62],
    [41, 57, 60, 64, 69],
    [45, 55, 59, 60, 64],
    [38, 53, 57, 60, 65],
    [43, 53, 57, 60, 62],
  ];
  chords.forEach(([bass, ...notes], bar) => {
    const at = bar * 4;
    key(bass, at, 0.21, 3.1);
    key(bass + 7, at + 2.55, 0.12, 1.1);
    notes.forEach((note, index) => key(note, at + 0.02 * index, 0.11, 4.2));
    key(notes[3] + 12, at + 1.56, 0.052, 2);
    if (bar % 2 === 0) key(notes[2] + 12, at + 2.55, 0.048, 2.4);
  });
  for (let i = 0; i < length; i++) {
    const time = i / rate;
    const step = time % (2 * beat);
    const hiss = Math.random() * 2 - 1;
    const kick =
      0.2 *
      Math.sin(tau * (58 * step + 1.1 * (1 - Math.exp(-45 * step)))) *
      Math.exp(-15 * step);
    const snare =
      step > beat + 0.025 ? 0.075 * hiss * Math.exp(-32 * (step - beat - 0.025)) : 0;
    const hat = 0.033 * hiss * Math.exp(-70 * ((time + beat * 0.45) % beat));
    data[i] += kick + snare + hat + 0.006 * hiss;
  }
  return buffer;
}

export function createAmbientBuffer(
  ctx: AudioContext,
  kind: Exclude<AmbientSoundId, "none">
): AudioBuffer {
  if (kind === "lofi") return createLofiBuffer(ctx);
  const sampleRate = ctx.sampleRate;
  const seconds = kind === "fire" ? 16 : 8;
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
  } else if (kind === "fire" || kind === "fan") {
    let low = 0;
    let crackle = 0;
    for (let i = 0; i < length; i++) {
      const noise = Math.random() * 2 - 1;
      low += 0.055 * (noise - low);
      const phase = (2 * Math.PI * i) / sampleRate;
      if (kind === "fan") {
        data[i] =
          low * 0.95 + 0.045 * Math.sin(phase * 95) + 0.02 * Math.sin(phase * 190);
      } else {
        if (Math.random() < 12 / sampleRate) crackle = 0.08 + Math.random() ** 3 * 0.36;
        crackle *= 1 - 130 / sampleRate;
        data[i] = low * (0.68 + 0.15 * Math.sin(phase * 0.375)) + noise * crackle;
      }
    }
  } else if (kind === "rain" || kind === "pink") {
    let b0 = 0;
    let b1 = 0;
    let b2 = 0;
    let drops = 0;
    for (let i = 0; i < length; i++) {
      const white = Math.random() * 2 - 1;
      b0 = 0.99765 * b0 + white * 0.099046;
      b1 = 0.963 * b1 + white * 0.2965164;
      b2 = 0.57 * b2 + white * 1.0526913;
      const pink = (b0 + b1 + b2 + white * 0.1848) * 0.08;
      if (kind === "rain") {
        if (Math.random() < 85 / sampleRate) drops += 0.055 * Math.random();
        drops *= 1 - 65 / sampleRate;
        data[i] = 0.63 * pink + white * (0.07 + drops);
      } else data[i] = pink;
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

  // Blend the seam so the loop doesn't introduce periodic clicks.
  const seam = Math.floor(sampleRate * 0.02);
  const delta = data[length - 1] - data[0];
  for (let i = 0; i < seam; i++) data[i] += delta * (1 - i / seam) ** 2;
  return buffer;
}

// Suspend only this tab's ambient context. Alarm playback has its own context.
export function pauseAmbientForBreak(pause: boolean) {
  if (!ambientCtx || !activeSource || pausedForBreak === pause) return;
  const ctx = ambientCtx;
  pausedForBreak = pause;
  const source = activeSource;
  void (pause ? ctx.suspend() : ctx.resume()).catch(() => {
    if (source === activeSource) stopAmbientSound();
  });
  for (const listener of listeners) listener();
}

export function stopAmbientSound(): void {
  pausedForBreak = false;
  setPlaying("none");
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

export function startAmbientSound(kind: AmbientSoundId, volume: number): boolean {
  stopAmbientSound();
  if (kind === "none" || typeof window === "undefined" || !window.AudioContext) {
    return false;
  }

  try {
    if (!ambientCtx || ambientCtx.state === "closed") {
      ambientCtx = new window.AudioContext();
    }
    void ambientCtx.resume().catch(() => {});

    const source = ambientCtx.createBufferSource();
    source.buffer = createAmbientBuffer(ambientCtx, kind);
    source.loop = true;

    const gain = ambientCtx.createGain();
    gain.gain.value = Math.max(0, Math.min(1, volume)) * 0.4;

    source.connect(gain);
    gain.connect(ambientCtx.destination);
    source.start();

    activeSource = source;
    activeGain = gain;
    setPlaying(kind);
    return true;
  } catch {
    return false;
  }
}
