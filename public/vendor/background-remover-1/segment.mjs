import { env, InferenceSession, Tensor } from "./ort.wasm.min.mjs";
import { refineMask } from "./refine-mask.mjs";
import { removeWhiteBackdrop, shouldKeepSeparateArtwork } from "./flat-background.mjs";
import {
  artworkPalette,
  removeArtworkBackdrop,
  detectBackdrop,
  removeColorBackdrop,
} from "./color-backdrop.mjs";
import { portraitLayer } from "./portrait.mjs";

const modelSize = 320;
const plane = modelSize * modelSize;
const mean = [0.485, 0.456, 0.406];
const deviation = [0.229, 0.224, 0.225];
env.wasm.numThreads = 1;
env.wasm.wasmPaths = new URL("./", import.meta.url).href;

let session;

function mirrorIndex(index) {
  return index + modelSize - 1 - 2 * (index % modelSize);
}

function prepareInput(pixels) {
  const input = new Float32Array(plane * 3);
  let peak = 1;
  for (let index = 0; index < pixels.length; index += 4) {
    peak = Math.max(peak, pixels[index], pixels[index + 1], pixels[index + 2]);
  }
  for (let channel = 0; channel < 3; channel++) {
    for (let index = 0; index < plane; index++) {
      const normalized = pixels[index * 4 + channel] / peak;
      input[channel * plane + index] = (normalized - mean[channel]) / deviation[channel];
    }
  }
  return input;
}

async function predictMask(input) {
  const tensor = new Tensor("float32", input, [1, 3, modelSize, modelSize]);
  const outputName = session.outputNames[0];
  try {
    const outputs = await session.run({ [session.inputNames[0]]: tensor }, [outputName]);
    const prediction = outputs[outputName];
    try {
      if (prediction.data.length !== plane) throw new Error("Unexpected mask dimensions");
      return Float32Array.from(prediction.data);
    } finally {
      prediction.dispose();
    }
  } finally {
    tensor.dispose();
  }
}

function createCutoutLayer(image, modelPixels, mask, keepArtwork, backdrop) {
  // Bound the CPU and memory cost of edge refinement for large uploads.
  const maxSide = keepArtwork ? 2560 : 1600;
  const scale = Math.min(1, maxSide / Math.max(image.width, image.height));
  const width = Math.max(1, Math.round(image.width * scale));
  const height = Math.max(1, Math.round(image.height * scale));
  const canvas = new OffscreenCanvas(width, height);
  const context = canvas.getContext("2d", { willReadFrequently: true });
  context.fillStyle = "#fff";
  context.fillRect(0, 0, width, height);
  context.drawImage(image, 0, 0, width, height);
  const pixels = context.getImageData(0, 0, width, height);
  if (backdrop) {
    removeColorBackdrop(pixels.data, width, height, backdrop);
  } else if (keepArtwork) {
    removeWhiteBackdrop(pixels.data, width, height, mask, modelSize);
  } else {
    const alpha = refineMask(
      mask,
      { original: pixels.data, model: modelPixels },
      width,
      height,
      modelSize
    );
    for (let index = 0; index < alpha.length; index++) {
      pixels.data[index * 4 + 3] = alpha[index];
    }
  }
  context.putImageData(pixels, 0, 0);
  return canvas;
}

self.onmessage = async ({ data: image }) => {
  try {
    const modelImage = new OffscreenCanvas(modelSize, modelSize);
    const modelContext = modelImage.getContext("2d", { willReadFrequently: true });
    modelContext.drawImage(image, 0, 0, modelSize, modelSize);
    let modelPixels = modelContext.getImageData(0, 0, modelSize, modelSize).data;
    const opaque = modelPixels.every((value, index) => index % 4 !== 3 || value === 255);
    if (!opaque) {
      modelContext.globalCompositeOperation = "destination-over";
      modelContext.fillStyle = "#fff";
      modelContext.fillRect(0, 0, modelSize, modelSize);
      modelPixels = modelContext.getImageData(0, 0, modelSize, modelSize).data;
    }
    const palette = opaque && artworkPalette(modelPixels, modelSize);
    if (palette) {
      const canvas = new OffscreenCanvas(image.width, image.height);
      const ctx = canvas.getContext("2d", { willReadFrequently: true });
      ctx.drawImage(image, 0, 0);
      const pixels = ctx.getImageData(0, 0, image.width, image.height);
      removeArtworkBackdrop(pixels.data, image.width, palette);
      ctx.putImageData(pixels, 0, 0);
      self.postMessage({ blob: await canvas.convertToBlob({ type: "image/png" }) });
      return;
    }

    session ??= await InferenceSession.create(
      new URL("./u2netp.onnx", import.meta.url).href,
      {
        executionProviders: ["wasm"],
      }
    );

    const input = prepareInput(modelPixels);
    const normal = await predictMask(input);

    // Average the same photo in both orientations to reduce sensitivity to
    // which side of the frame contains the subject.
    for (let y = 0; y < modelSize; y++) {
      for (let x = 0; x < modelSize / 2; x++) {
        const left = y * modelSize + x;
        const right = mirrorIndex(left);
        for (let channel = 0; channel < 3; channel++) {
          const offset = channel * plane;
          const value = input[offset + left];
          input[offset + left] = input[offset + right];
          input[offset + right] = value;
        }
      }
    }

    const mirrored = await predictMask(input);
    let min = 1;
    let max = 0;
    for (let index = 0; index < plane; index++) {
      normal[index] = (normal[index] + mirrored[mirrorIndex(index)]) * 0.5;
      min = Math.min(min, normal[index]);
      max = Math.max(max, normal[index]);
    }
    if (!Number.isFinite(max - min) || max - min < 0.01) {
      self.postMessage({ error: "subject" });
      return;
    }

    for (let index = 0; index < plane; index++) {
      const confidence = (normal[index] - min) / (max - min);
      // Suppress background haze and keep confident subject pixels opaque.
      normal[index] = Math.max(0, Math.min(1, (confidence - 0.12) / 0.76));
    }

    const backdrop = opaque && detectBackdrop(modelPixels, normal, modelSize);
    const keepArtwork =
      !!backdrop || (opaque && shouldKeepSeparateArtwork(modelPixels, normal, modelSize));
    let portrait;
    if (opaque && !keepArtwork) {
      try {
        portrait = await portraitLayer(image, normal, modelSize);
      } catch {
        // The optional portrait model may be unavailable offline or on low-memory devices.
      }
    }
    const layer =
      portrait ?? createCutoutLayer(image, modelPixels, normal, keepArtwork, backdrop);
    if (
      (portrait || keepArtwork) &&
      layer.width === image.width &&
      layer.height === image.height
    ) {
      self.postMessage({ blob: await layer.convertToBlob({ type: "image/png" }) });
      return;
    }

    const canvas = new OffscreenCanvas(image.width, image.height);
    const context = canvas.getContext("2d");
    if (!keepArtwork) {
      context.drawImage(image, 0, 0);
      context.globalCompositeOperation = "destination-in";
    }
    context.imageSmoothingQuality = "high";
    context.drawImage(layer, 0, 0, canvas.width, canvas.height);
    self.postMessage({ blob: await canvas.convertToBlob({ type: "image/png" }) });
  } catch {
    self.postMessage({ error: "processing" });
  } finally {
    image.close();
  }
};
