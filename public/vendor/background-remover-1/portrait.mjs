import { InferenceSession, Tensor } from "./ort.wasm.min.mjs";

let portraitSession;

// Only use a portrait matte when it covers the same subject as the general
// model. MODNet can return a partial silhouette on products and animals.
export function agreesWithSubject(matte, width, height, mask, size) {
  let shared = 0;
  let portrait = 0;
  let subject = 0;
  for (let y = 0; y < size; y++) {
    const row = Math.floor(((y + 0.5) * height) / size) * width;
    for (let x = 0; x < size; x++) {
      const a = matte[row + Math.floor(((x + 0.5) * width) / size)];
      if (!Number.isFinite(a)) return false;
      const b = mask[y * size + x];
      portrait += a;
      subject += b;
      shared += Math.min(a, b);
    }
  }
  return portrait > mask.length * 0.02 && shared > 0.72 * Math.max(subject, portrait);
}

export async function portraitLayer(image, mask, size) {
  const shorter = Math.min(image.width, image.height);
  const longer = Math.max(image.width, image.height);
  if (longer > 3 * shorter || shorter < 128) return null;
  const scale = Math.min(640 / shorter, 960 / longer);
  const width = Math.round((image.width * scale) / 32) * 32;
  const height = Math.round((image.height * scale) / 32) * 32;
  const plane = width * height;
  if (!portraitSession) {
    // Leave time for the general cutout before the UI's 90-second deadline.
    const response = await fetch(new URL("./modnet.onnx", import.meta.url), {
      signal: AbortSignal.timeout(30000),
    });
    if (!response.ok) return null;
    portraitSession = await InferenceSession.create(await response.arrayBuffer(), {
      executionProviders: ["wasm"],
    });
  }
  const canvas = new OffscreenCanvas(width, height);
  const context = canvas.getContext("2d", { willReadFrequently: true });
  context.imageSmoothingQuality = "high";
  context.drawImage(image, 0, 0, width, height);
  const pixels = context.getImageData(0, 0, width, height);
  const input = new Float32Array(3 * plane);
  for (let i = 0; i < plane; i++) {
    for (let c = 0; c < 3; c++) input[c * plane + i] = pixels.data[4 * i + c] / 127.5 - 1;
  }
  const tensor = new Tensor("float32", input, [1, 3, height, width]);
  let output;
  try {
    ({ output } = await portraitSession.run({ input: tensor }));
    const matte = output.data;
    if (matte.length !== plane || !agreesWithSubject(matte, width, height, mask, size))
      return null;
    for (let i = 0; i < plane; i++) pixels.data[i * 4 + 3] = matte[i] * 255;
    context.putImageData(pixels, 0, 0);
    return compositePortrait(image, canvas);
  } finally {
    tensor.dispose();
    output?.dispose();
  }
}

// Work on overlapping strips so the temporary RGBA buffers stay bounded
// even for a full-resolution 16 MP export.
function compositePortrait(image, matte) {
  const { width, height } = image;
  const result = new OffscreenCanvas(width, height);
  const context = result.getContext("2d", { willReadFrequently: true });
  const scale = Math.max(1, width / matte.width);
  const radii = [2, 4, 8, 14, 22].map((r) => Math.round(r * scale));
  const overlap = radii.at(-1);
  const rows = Math.max(128, Math.floor((1024 * 1024) / width));
  const strip = new OffscreenCanvas(width, Math.min(height, rows + 2 * overlap));
  const source = strip.getContext("2d", { willReadFrequently: true });

  for (let y = 0; y < height; y += rows) {
    const top = Math.max(0, y - overlap);
    const h = Math.min(height, y + rows + overlap) - top;
    source.globalCompositeOperation = "copy";
    source.drawImage(image, 0, -top);
    const pixels = source.getImageData(0, 0, width, h);
    // Keep a separate immutable matte for neighboring strips.
    source.drawImage(matte, 0, -top, width, height);
    const alpha = source.getImageData(0, 0, width, h).data;
    refinePortrait(
      pixels.data,
      alpha,
      width,
      h,
      radii,
      y - top,
      Math.min(y + rows, height) - top
    );
    context.putImageData(pixels, 0, top, 0, y - top, width, rows);
  }
  return result;
}

// For mixed pixels, estimate local foreground/background colors from
// confident neighbors, then project the source onto the line between them.
// Keep the network estimate when the two colors are too similar.
export function refinePortrait(
  data,
  matte,
  width,
  height,
  radii,
  start = 0,
  end = height
) {
  const original = data.slice();
  for (let y = start; y < end; y++) {
    for (let x = 0; x < width; x++) {
      const i = (y * width + x) * 4;
      const value = matte[i + 3];
      if (value >= 250) continue;
      if (value <= 8) {
        data[i + 3] = 0;
        continue;
      }
      let br = 0,
        bg = 0,
        bb = 0,
        b = 0,
        fr = 0,
        fg = 0,
        fb = 0,
        f = 0;
      for (const r of radii) {
        for (let dy = -r; dy <= r; dy += r) {
          if (y + dy < 0 || y + dy >= height) continue;
          for (let dx = -r; dx <= r; dx += r) {
            if (x + dx < 0 || x + dx >= width || (!dx && !dy)) continue;
            const j = ((y + dy) * width + x + dx) * 4;
            const weight = 1 / (r * r);
            if (matte[j + 3] < 22) {
              br += original[j] * weight;
              bg += original[j + 1] * weight;
              bb += original[j + 2] * weight;
              b += weight;
            } else if (matte[j + 3] > 232) {
              fr += original[j] * weight;
              fg += original[j + 1] * weight;
              fb += original[j + 2] * weight;
              f += weight;
            }
          }
        }
        if (f && b) break;
      }
      let alpha = (value - 8) / 242;
      if (!f && value < 150) alpha *= Math.max(0, (value - 120) / 30);
      if (f && b) {
        br /= b;
        bg /= b;
        bb /= b;
        const dr = fr / f - br,
          dg = fg / f - bg,
          db = fb / f - bb;
        const contrast = dr * dr + dg * dg + db * db;
        const projection =
          ((data[i] - br) * dr + (data[i + 1] - bg) * dg + (data[i + 2] - bb) * db) /
          (contrast + 1);
        const trust = (0.8 * contrast) / (contrast + 2500);
        alpha = alpha * (1 - trust) + Math.min(1, Math.max(0, projection)) * trust;
        // Remove background spill without dividing by tiny alpha values.
        const strength = trust * (1 - alpha);
        data[i] += strength * dr;
        data[i + 1] += strength * dg;
        data[i + 2] += strength * db;
      }
      // Limit amplification of texture in low-confidence background.
      const bounded = Math.min(alpha, (value - 8) / 120);
      data[i + 3] = Math.max(0, (bounded - 0.065) / 0.91) * 255;
    }
  }
}
