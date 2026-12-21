function borderColor(data, size) {
  const channels = [[], [], []];
  for (let i = 0; i < size; i++) {
    for (const index of [i, size * size - 1 - i, i * size, i * size + size - 1]) {
      for (let c = 0; c < 3; c++) channels[c].push(data[index * 4 + c]);
    }
  }
  return channels.map((values) => values.sort((a, b) => a - b)[size * 2]);
}

function distance(data, offset, [red, green, blue]) {
  return Math.max(
    Math.abs(data[offset] - red),
    Math.abs(data[offset + 1] - green),
    Math.abs(data[offset + 2] - blue)
  );
}

// A cropped portrait may cover the entire bottom edge. Require agreement
// across multiple sides and the background predicted by the model.
export function detectBackdrop(data, mask, size) {
  const color = borderColor(data, size);
  if (Math.max(...color) - Math.min(...color) < 35) return null;

  let border = 0;
  let background = 0;
  let matches = 0;
  let subject = 0;
  let contrast = 0;
  for (let i = 0; i < mask.length; i++) {
    const d = distance(data, i * 4, color);
    if (i < size || i >= mask.length - size || i % size === 0 || i % size === size - 1) {
      if (d <= 12) border++;
    }
    if (mask[i] < 0.1) {
      background++;
      if (d <= 15) matches++;
    } else if (mask[i] > 0.9) {
      subject++;
      if (d > 55) contrast++;
    }
  }
  if (
    border < 0.5 * (4 * size - 4) ||
    matches < mask.length * 0.08 ||
    matches < background * 0.7 ||
    !subject ||
    contrast < subject * 0.92
  )
    return null;
  return color;
}

export function removeColorBackdrop(data, width, height, color) {
  const delta = new Uint8Array(width * height);
  for (let i = 0; i < delta.length; i++) delta[i] = distance(data, i * 4, color);

  // At a blended edge C = alpha * F + (1 - alpha) * B. Estimate F from
  // nearby solid pixels before unmixing B, including inside letter counters.
  const radius = Math.max(2, Math.min(6, Math.round(Math.max(width, height) / 350)));
  for (let i = 0; i < delta.length; i++) {
    const offset = i * 4;
    if (delta[i] <= 15) {
      data[offset + 3] = 0;
      continue;
    }
    if (delta[i] >= 240) continue;
    const x = i % width;
    const y = Math.floor(i / width);
    let solid = offset;
    let peak = delta[i];
    let low = delta[i];
    for (let dy = -radius; dy <= radius; dy += radius) {
      const row = Math.max(0, Math.min(height - 1, y + dy)) * width;
      for (let dx = -radius; dx <= radius; dx += radius) {
        const neighbor = row + Math.max(0, Math.min(width - 1, x + dx));
        const d = delta[neighbor];
        if (d > peak) {
          peak = d;
          solid = neighbor * 4;
        }
        low = Math.min(low, d);
      }
    }
    if (low > 20 || peak - delta[i] < 6) continue;
    if (peak < 55) {
      data[offset + 3] = 0;
      continue;
    }
    const alpha = (delta[i] - 12) / (peak - 12);
    for (let c = 0; c < 3; c++) {
      const unmixed = color[c] + (data[offset + c] - color[c]) / alpha;
      // Low coverage amplifies JPEG noise and color spill. Favor a nearby
      // foreground sample where the recovered color is least reliable.
      data[offset + c] = unmixed * alpha + data[solid + c] * (1 - alpha);
    }
    data[offset + 3] = alpha * 255;
  }
}

// Letter counters and gaps can be marked as solid foreground even at high
// model confidence. For isolated flat artwork, validate the border and ink
// palette independently of the semantic mask.
export function artworkPalette(data, size) {
  const background = borderColor(data, size);
  // Leave neutral backgrounds to the existing white-artwork and photo paths.
  if (Math.max(...background) - Math.min(...background) < 35) return null;
  const count = size * size;
  const bins = new Map();
  let backdrop = 0;
  for (let i = 0; i < count; i++) {
    const p = i * 4;
    if (distance(data, p, background) <= 16) {
      backdrop++;
      continue;
    }
    if (i < size || i >= count - size || i % size === 0 || i % size === size - 1)
      return null;
    const key = (data[p] >> 4) * 256 + (data[p + 1] >> 4) * 16 + (data[p + 2] >> 4);
    const bin = bins.get(key) ?? [0, 0, 0, 0];
    for (let c = 0; c < 3; c++) bin[c] += data[p + c];
    bin[3]++;
    bins.set(key, bin);
  }
  const ink = count - backdrop;
  if (backdrop < count * 0.25 || ink < count * 0.003) return null;
  const colors = [];
  for (const bin of [...bins.values()].sort((a, b) => b[3] - a[3])) {
    if (bin[3] < ink * 0.005 || colors.length === 6) break;
    const rgb = bin.slice(0, 3).map((v) => Math.round(v / bin[3]));
    if (
      distance(rgb, 0, background) < 75 ||
      colors.some((color) => distance(rgb, 0, color) < 28)
    )
      continue;
    colors.push(rgb);
  }
  let solid = 0;
  for (let p = 0; p < data.length; p += 4) {
    if (colors.some((color) => distance(data, p, color) <= 20)) solid++;
  }
  return solid >= ink * 0.8 ? { background, colors } : null;
}

// Fit each mixed pixel to the closest ink/background blend. JPEG chroma
// subsampling blurs color farther than brightness, so prefer luminance
// for coverage when the ink has sufficient luminance contrast.
export function removeArtworkBackdrop(data, width, { background, colors }) {
  const inks = colors.map((color) => {
    const [r, g, b] = color.map((v, c) => v - background[c]);
    return {
      color,
      r,
      g,
      b,
      length: r * r + g * g + b * b,
      luma: 0.299 * r + 0.587 * g + 0.114 * b,
    };
  });
  const height = data.length / (4 * width);
  // Map solid ink before changing any edge pixels. A weak JPEG edge may
  // otherwise match a different ink elsewhere in the logo.
  const labels = new Uint8Array(width * height);
  for (let i = 0; i < labels.length; i++) {
    if (distance(data, i * 4, background) <= 16) continue;
    for (let k = 0; k < inks.length; k++) {
      if (distance(data, i * 4, inks[k].color) <= 18) {
        labels[i] = k + 1;
        break;
      }
    }
  }
  for (let p = 0; p < data.length; p += 4) {
    if (distance(data, p, background) <= 16) {
      data[p + 3] = 0;
      continue;
    }
    const r = data[p] - background[0],
      g = data[p + 1] - background[1],
      b = data[p + 2] - background[2];
    let best,
      alpha,
      error = Infinity;
    for (const ink of inks) {
      const t = Math.max(
        0,
        Math.min(1, (r * ink.r + g * ink.g + b * ink.b) / ink.length)
      );
      const residual = (r - t * ink.r) ** 2 + (g - t * ink.g) ** 2 + (b - t * ink.b) ** 2;
      if (residual < error) {
        best = ink;
        error = residual;
        alpha = t;
      }
    }
    if (error > 80 * 80) continue;
    if (alpha < 0.5) {
      const x = (p / 4) % width,
        y = Math.floor(p / 4 / width);
      let nearest = 26;
      for (let dy = -5; dy <= 5; dy++) {
        if (y + dy < 0 || y + dy >= height) continue;
        for (let dx = -5; dx <= 5; dx++) {
          const d = dx * dx + dy * dy;
          if (d >= nearest || x + dx < 0 || x + dx >= width) continue;
          const label = labels[(y + dy) * width + x + dx];
          if (label) {
            best = inks[label - 1];
            nearest = d;
          }
        }
      }
      if (nearest === 26 && alpha < 0.18) {
        data[p + 3] = 0;
        continue;
      }
      alpha = (r * best.r + g * best.g + b * best.b) / best.length;
    }
    if (Math.abs(best.luma) > 60) alpha = (0.299 * r + 0.587 * g + 0.114 * b) / best.luma;
    if (alpha > 0.96 && error < 400 && Math.min(...best.color) < 248) continue;
    for (let c = 0; c < 3; c++) data[p + c] = best.color[c];
    data[p + 3] = (255 * (alpha - 0.055)) / 0.9;
  }
}
