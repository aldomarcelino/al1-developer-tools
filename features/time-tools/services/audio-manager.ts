import type { AlarmSoundId } from "../types";

let sharedCtx: AudioContext | null = null;
let activeStopper: (() => void) | null = null;

function getAudioContext(): AudioContext | null {
  if (typeof window === "undefined" || !window.AudioContext) return null;
  if (!sharedCtx || sharedCtx.state === "closed") {
    try {
      sharedCtx = new window.AudioContext();
    } catch {
      return null;
    }
  }
  return sharedCtx;
}

/**
 * Call inside a user click/keypress handler so browsers unlock audio playback.
 */
export function unlockAudioOnGesture(): void {
  const ctx = getAudioContext();
  if (ctx && ctx.state === "suspended") {
    void ctx.resume().catch(() => {});
  }
}

export function stopAlarm(): void {
  activeStopper?.();
  activeStopper = null;
}

/** A quiet percussive tap with a short body and an even shorter attack. */
export function playStartSound(volume: number): void {
  if (!(volume > 0)) return;
  const ctx = getAudioContext();
  if (!ctx) return;

  const play = () => {
    const now = ctx.currentTime;
    const level = Math.min(volume, 1) * 0.16;
    for (const [frequency, strength, duration] of [
      [480, 1, 0.105],
      [920, 0.26, 0.036],
    ]) {
      const tone = ctx.createOscillator();
      const gain = ctx.createGain();
      tone.frequency.setValueAtTime(frequency, now);
      gain.gain.setValueAtTime(0.0001, now);
      gain.gain.linearRampToValueAtTime(Math.max(0.0001, level * strength), now + 0.004);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);
      tone.connect(gain);
      gain.connect(ctx.destination);
      tone.onended = () => gain.disconnect();
      tone.start(now);
      tone.stop(now + duration);
    }
  };

  if (ctx.state === "running") play();
  else
    void ctx
      .resume()
      .then(play)
      .catch(() => {});
}

/** A short click independent of the completion alarm. */
export function playTickSound(volume: number): void {
  const ctx = sharedCtx;
  if (ctx?.state !== "running" || !(volume > 0)) return;

  const now = ctx.currentTime;
  const tick = ctx.createOscillator();
  const gain = ctx.createGain();
  tick.type = "triangle";
  tick.frequency.setValueAtTime(900, now);
  gain.gain.setValueAtTime(0.0001, now);
  gain.gain.exponentialRampToValueAtTime(
    Math.max(0.0002, Math.min(volume, 1) * 0.12),
    now + 0.004
  );
  gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.035);
  tick.connect(gain);
  gain.connect(ctx.destination);
  tick.onended = () => gain.disconnect();
  tick.start(now);
  tick.stop(now + 0.04);
}

/**
 * Plays one of five locally synthesized Web Audio alarm sounds.
 */
export function playAlarmSound(
  sound: AlarmSoundId,
  volume: number,
  muted: boolean
): void {
  if (muted || volume <= 0) return;
  const ctx = getAudioContext();
  if (!ctx) return;

  stopAlarm();
  const gainLevel = Math.max(0.02, Math.min(1, volume)) * 0.35;

  const trigger = () => {
    const now = ctx.currentTime + 0.02;
    const nodes: OscillatorNode[] = [];

    const playTone = (
      freq: number,
      startOffset: number,
      duration: number,
      type: OscillatorType = "sine",
      peak = gainLevel
    ) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = type;
      osc.frequency.setValueAtTime(freq, now + startOffset);
      gain.gain.setValueAtTime(0.0001, now + startOffset);
      gain.gain.exponentialRampToValueAtTime(peak, now + startOffset + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + startOffset + duration);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now + startOffset);
      osc.stop(now + startOffset + duration + 0.02);
      nodes.push(osc);
    };

    if (sound === "chime") {
      playTone(587.33, 0, 0.45, "sine");
      playTone(880, 0.14, 0.65, "sine");
    } else if (sound === "beep") {
      playTone(880, 0, 0.14, "triangle");
      playTone(880, 0.22, 0.14, "triangle");
      playTone(880, 0.44, 0.18, "triangle");
    } else if (sound === "bell") {
      playTone(659.25, 0, 0.85, "sine");
      playTone(1318.5, 0, 0.45, "sine", gainLevel * 0.35);
    } else if (sound === "melody") {
      playTone(523.25, 0, 0.22, "sine");
      playTone(659.25, 0.16, 0.22, "sine");
      playTone(783.99, 0.32, 0.32, "sine");
      playTone(1046.5, 0.5, 0.5, "sine");
    } else {
      // minimal ping
      playTone(740, 0, 0.28, "sine");
    }

    activeStopper = () => {
      for (const n of nodes) {
        try {
          n.stop();
        } catch {
          /* already stopped */
        }
      }
    };
  };

  if (ctx.state === "suspended") {
    void ctx
      .resume()
      .then(trigger)
      .catch(() => {});
  } else {
    trigger();
  }
}
