import assert from "node:assert/strict";
import {
  isPomodoroAlarmActive,
  subscribePomodoroAlarm,
  playAlarmSound,
  stopAlarm,
  stopAllAlarms,
} from "../features/time-tools/services/audio-manager.ts";

// Capture the Web Audio schedule without requiring speakers or waiting for timers.
const notes = [];
const endings = [];
const intervals = new Map();
const timeouts = new Set();
globalThis.window = {
  AudioContext: class {
    state = "running";
    currentTime = 0;
    createOscillator() {
      const note = {};
      return {
        frequency: {
          setValueAtTime(hz) {
            note.hz = hz;
          },
        },
        connect() {},
        start(time) {
          note.start = time;
          notes.push(note);
          endings.push(this.onended);
        },
        stop(time) {
          note.end = time;
        },
      };
    }
    createGain() {
      return {
        gain: { setValueAtTime() {}, exponentialRampToValueAtTime() {} },
        connect() {},
        disconnect() {},
      };
    }
  },
  setInterval(callback, ms) {
    intervals.set(callback, ms);
    return callback;
  },
  clearInterval(callback) {
    intervals.delete(callback);
  },
  setTimeout(callback) {
    timeouts.add(callback);
    return callback;
  },
  clearTimeout(callback) {
    timeouts.delete(callback);
  },
};

for (const sound of ["chime", "bell", "beep", "melody", "ping"]) {
  const patterns = new Set();
  for (const cue of ["focus", "cycle", "short-break", "long-break"]) {
    playAlarmSound(sound, 0.7, false, { cue, preview: true });
    const preview = structuredClone(notes.splice(0));
    assert.ok(preview.length >= 2);
    assert.ok(preview.every((n) => n.hz > 0 && n.end > n.start));
    assert.ok(preview.every((n) => n.end < 3));
    patterns.add(JSON.stringify(preview));
    playAlarmSound(sound, 0.7, false, { cue });
    assert.deepEqual(notes.splice(0), preview);
    assert.equal(intervals.size, 0);
  }
  assert.equal(patterns.size, 4);
}

playAlarmSound("chime", 0.7, true, { cue: "focus", loop: true });
playAlarmSound("bell", 0, false, { cue: "short-break", loop: true });
assert.equal(notes.length, 0);
assert.equal(intervals.size, 0);

playAlarmSound("bell", 0.7, false, { cue: "short-break", loop: true });
const [repeat] = intervals.keys();
assert.equal(intervals.get(repeat), 3000);
assert.equal(timeouts.size, 0);
const first = notes.splice(0);
repeat();
assert.deepEqual(notes.splice(0), first);
playAlarmSound("beep", 0.7, false, { loop: true });
assert.equal(intervals.size, 2);
assert.equal(timeouts.size, 1);
stopAlarm("pomodoro");
assert.deepEqual([...intervals.values()], [2200]);
stopAllAlarms();
assert.equal(intervals.size, 0);
assert.equal(timeouts.size, 0);

notes.length = 0;
endings.length = 0;
const changes = [];
const unsubscribe = subscribePomodoroAlarm(() => changes.push(isPomodoroAlarmActive()));
for (const cue of ["focus", "cycle", "short-break", "long-break"]) {
  playAlarmSound("none", 1, false, { cue, loop: true });
}
assert.equal(notes.length, 0);
assert.equal(intervals.size, 0);
playAlarmSound("bell", 1, false, { cue: "focus", preview: true });
assert.equal(isPomodoroAlarmActive(), false);
playAlarmSound("bell", 1, false, { cue: "focus" });
const last = endings.pop();
endings.splice(0).forEach((end) => end());
assert.equal(isPomodoroAlarmActive(), true);
last();
assert.equal(isPomodoroAlarmActive(), false);
playAlarmSound("chime", 1, false, { cue: "long-break", loop: true });
endings.splice(0).forEach((end) => end());
assert.equal(isPomodoroAlarmActive(), true);
stopAlarm("pomodoro");
assert.deepEqual(changes, [true, false, true, false]);
unsubscribe();
