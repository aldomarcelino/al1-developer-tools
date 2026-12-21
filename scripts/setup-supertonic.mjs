import { copyFile, mkdir } from "node:fs/promises";
const dir = "public/supertonic/ort";
await mkdir(dir, { recursive: true });
for (const name of [
  "ort.wasm.min.mjs",
  "ort-wasm-simd-threaded.mjs",
  "ort-wasm-simd-threaded.wasm",
]) {
  await copyFile("node_modules/onnxruntime-web/dist/" + name, dir + "/" + name);
}
