import type { AlarmSoundId, PomodoroAlarmSound } from "../types";

let sharedCtx: AudioContext | null = null;
type AlarmChannel = "countdown" | "pomodoro" | "preview";
const stoppers = new Map<AlarmChannel, () => void>();
export type PomodoroCue = "focus" | "cycle" | "short-break" | "long-break";

// [semitones above the voice root, onset in seconds, decay in seconds]
const cues: Record<PomodoroCue, [number, number, number][]> = {
  focus: [
    [0, 0, 0.85],
    [7, 0.32, 1],
    [12, 0.72, 1.28],
  ],
  cycle: [
    [0, 0, 0.75],
    [4, 0.26, 0.75],
    [7, 0.52, 0.85],
    [12, 0.85, 1],
    [16, 1.35, 1.55],
  ],
  "short-break": [
    [7, 0, 0.48],
    [0, 0.55, 0.95],
  ],
  "long-break": [
    [7, 0, 0.45],
    [0, 0.32, 0.5],
    [4, 0.65, 0.55],
    [12, 1, 1],
  ],
};
const roots: Record<AlarmSoundId, number> = {
  chime: 587.33,
  beep: 440,
  bell: 659.25,
  melody: 523.25,
  ping: 740,
};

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

const alarmListeners = new Set<() => void>();
let pomodoroAlarmActive = false;

export function isPomodoroAlarmActive() {
  return pomodoroAlarmActive;
}

export function subscribePomodoroAlarm(listener: () => void) {
  alarmListeners.add(listener);
  return () => {
    alarmListeners.delete(listener);
  };
}

function setPomodoroAlarmActive(active: boolean) {
  if (pomodoroAlarmActive === active) return;
  pomodoroAlarmActive = active;
  for (const listener of alarmListeners) listener();
}

export function stopAlarm(channel: AlarmChannel = "countdown"): void {
  stoppers.get(channel)?.();
  stoppers.delete(channel);
  if (channel === "pomodoro") setPomodoroAlarmActive(false);
}

export function stopAllAlarms(): void {
  for (const channel of stoppers.keys()) stopAlarm(channel);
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
 * Pass `{ loop: true }` for completion alarms so the chime repeats until stopped.
 */
export function playAlarmSound(
  sound: PomodoroAlarmSound,
  volume: number,
  muted: boolean,
  options: { loop?: boolean; cue?: PomodoroCue; preview?: boolean } = {}
): void {
  const channel = options.preview ? "preview" : options.cue ? "pomodoro" : "countdown";
  stopAlarm("preview");
  if (channel !== "preview") stopAlarm(channel);
  if (sound === "none" || muted || volume <= 0) return;
  const ctx = getAudioContext();
  if (!ctx) return;

  const gainLevel = Math.max(0.02, Math.min(1, volume)) * 0.42;
  const shouldLoop = options.loop && !options.preview;
  const REPEAT_INTERVAL_MS = options.cue ? 3000 : 2200;
  const MAX_ALARM_DURATION_MS = 60_000;

  let cancelled = false;
  let repeatTimer: number | null = null;
  let maxStopTimer: number | null = null;
  let activeNodes: OscillatorNode[] = [];

  const cleanup = () => {
    cancelled = true;
    if (repeatTimer !== null) {
      window.clearInterval(repeatTimer);
      repeatTimer = null;
    }
    if (maxStopTimer !== null) {
      window.clearTimeout(maxStopTimer);
      maxStopTimer = null;
    }
    for (const n of activeNodes) {
      try {
        n.stop();
      } catch {
        /* already stopped */
      }
    }
    activeNodes = [];
  };

  stoppers.set(channel, cleanup);

  const playBurst = () => {
    if (cancelled || ctx.state !== "running") return;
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
      osc.onended = () => {
        gain.disconnect();
        activeNodes = activeNodes.filter((item) => item !== osc);
        // Keep Stop available between bursts, but retire a one-shot after its last note.
        if (
          !shouldLoop &&
          activeNodes.length === 0 &&
          stoppers.get(channel) === cleanup
        ) {
          stopAlarm(channel);
        }
      };
      osc.start(now + startOffset);
      osc.stop(now + startOffset + duration + 0.02);
      nodes.push(osc);
    };

    if (options.cue) {
      const voice = sound === "beep" || sound === "melody" ? "triangle" : "sine";
      for (const [step, onset, decay] of cues[options.cue]) {
        const frequency = roots[sound] * 2 ** (step / 12);
        const duration =
          sound === "beep"
            ? Math.min(decay, 0.22)
            : sound === "ping"
              ? decay * 0.55
              : decay;
        playTone(frequency, onset, duration, voice, gainLevel * 0.8);
        if (sound === "bell" || sound === "chime") {
          const ratio = sound === "bell" ? 2.4 : 2;
          playTone(frequency * ratio, onset, decay * 0.48, "sine", gainLevel * 0.18);
        }
      }
    } else if (sound === "chime") {
      playTone(587.33, 0, 0.45, "sine");
      playTone(880, 0.14, 0.65, "sine");
      playTone(1174.66, 0.34, 0.55, "sine", gainLevel * 0.72);
    } else if (sound === "beep") {
      playTone(880, 0, 0.14, "triangle");
      playTone(880, 0.22, 0.14, "triangle");
      playTone(880, 0.44, 0.18, "triangle");
    } else if (sound === "bell") {
      playTone(659.25, 0, 0.85, "sine");
      playTone(1318.5, 0, 0.45, "sine", gainLevel * 0.35);
      playTone(987.77, 0.5, 0.75, "sine", gainLevel * 0.8);
    } else if (sound === "melody") {
      playTone(523.25, 0, 0.22, "sine");
      playTone(659.25, 0.16, 0.22, "sine");
      playTone(783.99, 0.32, 0.32, "sine");
      playTone(1046.5, 0.5, 0.5, "sine");
    } else {
      // minimal ping
      playTone(740, 0, 0.28, "sine");
      playTone(987.77, 0.22, 0.36, "sine", gainLevel * 0.8);
    }

    activeNodes = activeNodes.concat(nodes);
    if (channel === "pomodoro") setPomodoroAlarmActive(true);
  };

  const start = () => {
    if (cancelled) return;
    playBurst();
    if (shouldLoop) {
      repeatTimer = window.setInterval(() => {
        if (cancelled) return;
        if (ctx.state === "suspended") {
          void ctx
            .resume()
            .then(playBurst)
            .catch(() => {});
        } else {
          playBurst();
        }
      }, REPEAT_INTERVAL_MS);
      if (channel === "countdown") {
        maxStopTimer = window.setTimeout(() => {
          if (stoppers.get(channel) === cleanup) stopAlarm(channel);
        }, MAX_ALARM_DURATION_MS);
      }
    }
  };

  if (ctx.state === "suspended") {
    void ctx
      .resume()
      .then(start)
      .catch(() => {});
  } else {
    start();
  }
}
