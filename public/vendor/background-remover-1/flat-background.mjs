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
    // Gray artwork can also be lost, and the model often dims small objects
    // without making them completely transparent.
    const contrast = whiteDistance(pixels, offset);
    if (contrast > 48) missed += (1 - matte[i]) ** 2;
  }
  return missed >= matte.length * 0.002;
}

function whiteDistance(pixels, offset) {
  return 255 - Math.min(pixels[offset], pixels[offset + 1], pixels[offset + 2]);
}

function matchesWhiteBackdrop(pixels, offset) {
  const darkest = 255 - whiteDistance(pixels, offset);
  return (
    darkest >= 247 &&
    Math.max(pixels[offset], pixels[offset + 1], pixels[offset + 2]) - darkest <= 5
  );
}

export function removeWhiteBackdrop(pixels, width, height, matte, modelSize) {
  const length = width * height;
  const queue = new Uint32Array(length);
  const visited = new Uint8Array(length);
  let head = 0;
  let tail = 0;

  function visit(index) {
    if (visited[index]) return;
    visited[index] = 1;
    if (whiteDistance(pixels, index * 4) <= 38) queue[tail++] = index;
  }

  function flood() {
    while (head < tail) {
      const index = queue[head++];
      const x = index % width;
      if (x > 0) visit(index - 1);
      if (x < width - 1) visit(index + 1);
      if (index >= width) visit(index - width);
      if (index < length - width) visit(index + width);
    }
  }

  function eraseRegion() {
    for (let i = 0; i < tail; i++) {
      const offset = queue[i] * 4;
      const strength = whiteDistance(pixels, offset);
      if (strength <= 9) {
        pixels[offset + 3] = 0;
        continue;
      }
      const coverage = (strength - 9) / 29;
      const alpha = Math.max(strength / 255, coverage * coverage * (3 - 2 * coverage));
      // Edge pixels in the source already contain white. Recover the ink
      // color before applying alpha so it can blend onto dark backgrounds.
      for (let channel = 0; channel < 3; channel++) {
        pixels[offset + channel] = 255 - (255 - pixels[offset + channel]) / alpha;
      }
      pixels[offset + 3] *= alpha;
    }
  }

  for (let x = 0; x < width; x++) {
    visit(x);
    visit((height - 1) * width + x);
  }
  for (let y = 0; y < height; y++) {
    visit(y * width);
    visit(y * width + width - 1);
  }
  flood();
  eraseRegion();

  // A hole can contain the white backdrop even though its outline blocks the
  // flood from the image border. Require both a near-white core and low
  // foreground confidence so white highlights inside the subject survive.
  const minArea = Math.max(9, Math.ceil(length / matte.length));
  for (let index = 0; index < length; index++) {
    if (visited[index] || !matchesWhiteBackdrop(pixels, index * 4)) continue;
    head = 0;
    tail = 0;
    visit(index);
    flood();
    if (tail < minArea) continue;

    let whiteCount = 0;
    let confidence = 0;
    for (let i = 0; i < tail; i++) {
      const pixel = queue[i];
      if (!matchesWhiteBackdrop(pixels, pixel * 4)) continue;
      const x = pixel % width;
      const y = Math.floor(pixel / width);
      const modelX = Math.floor(((x + 0.5) * modelSize) / width);
      const modelY = Math.floor(((y + 0.5) * modelSize) / height);
      confidence += matte[modelY * modelSize + modelX];
      whiteCount++;
    }
    if (whiteCount >= tail * 0.6 && confidence <= whiteCount * 0.65) {
      eraseRegion();
    }
  }
}
