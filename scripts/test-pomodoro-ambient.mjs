import assert from "node:assert/strict";
import { createAmbientBuffer } from "../features/time-tools/services/ambient-sound.ts";

const ctx = {
  sampleRate: 48000,
  createBuffer(channels, length, rate) {
    assert.equal(channels, 1);
    const data = new Float32Array(length);
    return { duration: length / rate, getChannelData: () => data };
  },
};

for (const sound of ["rain", "white", "brown", "pink", "lofi", "ocean", "fan", "fire"]) {
  const buffer = createAmbientBuffer(ctx, sound);
  const samples = buffer.getChannelData(0);
  assert.ok(buffer.duration >= 8, sound);
  let power = 0;
  let peak = 0;
  for (const sample of samples) {
    power += sample * sample;
    peak = Math.max(peak, Math.abs(sample));
  }
  assert.ok(peak < 1, sound);
  assert.ok(Math.sqrt(power / samples.length) > 0.02, sound);
  assert.ok(Math.abs(samples[0] - samples.at(-1)) < 0.05, sound);
}
