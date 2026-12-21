import { env } from "./ort/ort.wasm.min.mjs";
import { loadTextToSpeech, loadVoiceStyle, chunkText, writeWavFile } from "./model.js";
env.wasm.numThreads = 1;
env.wasm.wasmPaths = new URL("./ort/", self.location.href).href;
const base =
  "https://huggingface.co/Supertone/supertonic-3/resolve/3cadd1ee6394adea1bd021217a0e650ede09a323";
let engine;
self.onmessage = async ({ data: { text, lang, voice, rate } }) => {
  try {
    engine ??= (
      await loadTextToSpeech(
        base + "/onnx",
        { executionProviders: ["wasm"] },
        (_, step, total) =>
          self.postMessage({ loading: true, progress: (100 * (step - 1)) / total })
      )
    ).textToSpeech;
    const style = await loadVoiceStyle([base + "/voice_styles/" + voice + ".json"]);
    const chunks = chunkText(text, ["ja", "ko"].includes(lang) ? 120 : 240);
    const parts = [];
    for (const [index, chunk] of chunks.entries()) {
      self.postMessage({ progress: (100 * index) / chunks.length });
      const { wav, duration } = await engine.call(
        chunk.trim(),
        lang,
        style,
        5,
        rate,
        0.3,
        (step, total) =>
          self.postMessage({
            progress: (100 * (index + (step - 1) / total)) / chunks.length,
          })
      );
      parts.push(
        Float32Array.from(wav.slice(0, Math.floor(duration[0] * engine.sampleRate)))
      );
      if (index + 1 < chunks.length)
        parts.push(new Float32Array(Math.floor(engine.sampleRate * 0.25)));
    }
    const audio = new Float32Array(parts.reduce((sum, p) => sum + p.length, 0));
    let offset = 0;
    for (const part of parts) {
      audio.set(part, offset);
      offset += part.length;
    }
    const buffer = writeWavFile(audio, engine.sampleRate);
    // Measure the actual waveform before transferring the WAV to the player.
    const peaks = new Float32Array(160);
    const width = Math.ceil(audio.length / peaks.length);
    for (let i = 0; i < audio.length; i++) {
      const bin = Math.floor(i / width);
      peaks[bin] = Math.max(peaks[bin], Math.abs(audio[i]));
    }
    self.postMessage({ buffer, peaks }, [buffer, peaks.buffer]);
  } catch (error) {
    console.error(error);
    self.postMessage({ error: true });
  }
};
