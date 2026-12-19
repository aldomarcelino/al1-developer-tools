// Use color-based removal only when the entire perimeter looks like a white
// backdrop and the subject mask has omitted a meaningful amount of artwork.
export function shouldKeepSeparateArtwork(pixels, matte, size) {
  for (let i = 0; i < size; i++) {
    for (const index of [i, (size - 1) * size + i, i * size, i * size + size - 1]) {
      const offset = index * 4;
      const red = pixels[offset];
      const green = pixels[offset + 1];
      const blue = pixels[offset + 2];
      if (
        Math.min(red, green, blue) < 240 ||
        Math.max(red, green, blue) - Math.min(red, green, blue) > 10
      ) {
        return false;
      }
    }
  }

  let missed = 0;
  for (let i = 0; i < matte.length; i++) {
    const offset = i * 4;
    const red = pixels[offset];
    const green = pixels[offset + 1];
    const blue = pixels[offset + 2];
    const saturation = Math.max(red, green, blue) - Math.min(red, green, blue);
    if (matte[i] < 0.15 && saturation > 40) missed++;
  }
  return missed >= matte.length * 0.005;
}

export function removeConnectedWhite(pixels, width, height) {
  const length = width * height;
  const queue = new Uint32Array(length);
  const visited = new Uint8Array(length);
  let head = 0;
  let tail = 0;

  function visit(index) {
    if (visited[index]) return;
    visited[index] = 1;
    const offset = index * 4;
    const strength =
      255 - Math.min(pixels[offset], pixels[offset + 1], pixels[offset + 2]);
    if (strength > 38) return;
    const coverage = Math.max(0, Math.min(1, (strength - 9) / 29));
    pixels[offset + 3] = coverage * coverage * (3 - 2 * coverage) * 255;
    queue[tail++] = index;
  }

  for (let x = 0; x < width; x++) {
    visit(x);
    visit((height - 1) * width + x);
  }
  for (let y = 0; y < height; y++) {
    visit(y * width);
    visit(y * width + width - 1);
  }
  while (head < tail) {
    const index = queue[head++];
    const x = index % width;
    if (x > 0) visit(index - 1);
    if (x < width - 1) visit(index + 1);
    if (index >= width) visit(index - width);
    if (index < length - width) visit(index + width);
  }
}
