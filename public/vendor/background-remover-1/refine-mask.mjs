// Refine the model's low-resolution matte using the colors on either side of
// each edge. Leave confident background and foreground pixels alone.
export function refineMask(mask, guide, width, height, size) {
  const output = new Uint8ClampedArray(width * height);
  const scaleX = size / width;
  const scaleY = size / height;
  const sampleX = new Float32Array(width);
  for (let x = 0; x < width; x++) {
    sampleX[x] = Math.min(size - 1, Math.max(0, (x + 0.5) * scaleX - 0.5));
  }

  for (let y = 0; y < height; y++) {
    const sy = Math.min(size - 1, Math.max(0, (y + 0.5) * scaleY - 0.5));
    const y0 = Math.floor(sy);
    const y1 = Math.min(y0 + 1, size - 1);
    const ty = sy - y0;
    for (let x = 0; x < width; x++) {
      const sx = sampleX[x];
      const x0 = Math.floor(sx);
      const x1 = Math.min(x0 + 1, size - 1);
      const tx = sx - x0;
      const top = y0 * size;
      const bottom = y1 * size;
      const a = mask[top + x0];
      const b = mask[top + x1];
      const c = mask[bottom + x0];
      const d = mask[bottom + x1];
      const baseline = (a * (1 - tx) + b * tx) * (1 - ty) + (c * (1 - tx) + d * tx) * ty;
      const index = y * width + x;

      if (Math.max(a, b, c, d) - Math.min(a, b, c, d) < 0.12) {
        output[index] = baseline * 255;
        continue;
      }

      const pixel = index * 4;
      let alpha = 0;
      let weightSum = 0;
      for (let row = 0; row < 2; row++) {
        const gy = row ? y1 : y0;
        for (let column = 0; column < 2; column++) {
          const gx = column ? x1 : x0;
          const offset = (gy * size + gx) * 4;
          const red = guide.original[pixel] - guide.model[offset];
          const green = guide.original[pixel + 1] - guide.model[offset + 1];
          const blue = guide.original[pixel + 2] - guide.model[offset + 2];
          const distance = red * red + green * green + blue * blue;
          const spatial = (column ? tx : 1 - tx) * (row ? ty : 1 - ty);
          const weight = spatial / (1 + distance / 900);
          alpha += weight * mask[gy * size + gx];
          weightSum += weight;
        }
      }

      // Keep some of the interpolated matte so color noise does not create jagged edges.
      output[index] = (0.25 * baseline + 0.75 * (alpha / weightSum)) * 255;
    }
  }
  return output;
}
