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
  restoreBottom(output, guide.original, width, height);
  return alignEdges(output, guide.original, width, height, size);
}

function luminance(pixels, i) {
  return (pixels[i * 4] + 2 * pixels[i * 4 + 1] + pixels[i * 4 + 2]) / 4;
}

// A contrasting garment at the bottom of a cropped portrait can be
// classified as background. Recover only bounded runs joined to the
// subject above and distinct from the background on both sides.
function restoreBottom(alpha, pixels, width, height) {
  const bottom = (height - 1) * width;
  const limit = Math.floor(height * 0.12);
  if (!limit || width < 32) return;
  const light = (i) => luminance(pixels, i);
  const margin = Math.floor(width * 0.1);
  let left = 0;
  let right = 0;
  for (let x = 0; x < margin; x++) {
    if (alpha[bottom + x] > 30 || alpha[bottom + width - 1 - x] > 30) return;
    left += light(bottom + x) / margin;
    right += light(bottom + width - 1 - x) / margin;
  }
  if (Math.abs(left - right) > 45) return;
  const background = (left + right) / 2;
  // Seed from wide, high-contrast runs and follow the connected fabric
  // upwards. Check the model above each run to exclude unrelated objects.
  const gap = Math.ceil(height * 0.015);
  const minRun = Math.ceil(width * 0.025);
  const active = new Uint8Array(width);
  for (let y = height - 1; y >= height - limit; y--) {
    const row = y * width;
    const previous = active.slice();
    active.fill(0);
    for (let x = margin; x < width - margin; x++) {
      if (Math.abs(light(row + x) - background) < 60) continue;
      const start = x;
      let connected = false;
      while (x < width - margin && Math.abs(light(row + x) - background) >= 60) {
        if (previous[x]) connected = true;
        x++;
      }
      if (x === width - margin || start === margin) continue;
      if (y === height - 1) {
        // Require some model support at the crop, even if confidence is low.
        if (
          x - start < minRun ||
          !alpha.subarray(row + start, row + x).some((a) => a > 30)
        )
          continue;
      } else if (!connected) continue;
      const mid = Math.floor((start + x) / 2);
      if (alpha[(height - 1 - limit) * width + mid] < 245) continue;
      for (let col = start; col < x; col++) {
        active[col] = 1;
        const i = row + col;
        alpha[i] = 255;
        if (alpha[i - gap * width] >= 245) {
          for (let j = 1; j < gap; j++) alpha[i - j * width] = 255;
        }
      }
    }
  }
}

// Fit alpha to local luminance near uncertain boundaries. Regularization
// limits the effect of noise on low-contrast edges.
function alignEdges(alpha, pixels, width, height, size) {
  const radius = Math.max(2, Math.round((2 * Math.max(width, height)) / size));
  const step = Math.max(1, Math.floor(radius / 3));
  const result = alpha.slice();
  const light = (i) => luminance(pixels, i);
  for (let i = 0; i < alpha.length; i++) {
    if (alpha[i] === 0 || alpha[i] === 255) continue;
    const x = i % width;
    const y = Math.floor(i / width);
    let sum = 0,
      square = 0,
      cross = 0,
      opacity = 0,
      count = 0;
    for (
      let row = Math.max(0, y - radius);
      row <= Math.min(height - 1, y + radius);
      row += step
    ) {
      for (
        let col = Math.max(0, x - radius);
        col <= Math.min(width - 1, x + radius);
        col += step
      ) {
        const j = row * width + col;
        const value = light(j);
        sum += value;
        square += value * value;
        cross += value * alpha[j];
        opacity += alpha[j];
        count++;
      }
    }
    const mean = sum / count;
    const slope = (cross - mean * opacity) / (square - mean * sum + 64 * count);
    const estimate = opacity / count + slope * (light(i) - mean);
    result[i] = ((0.75 * estimate + 0.25 * alpha[i] - 32) * 255) / 191;
  }
  return result;
}
