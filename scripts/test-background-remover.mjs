import assert from "node:assert/strict";
import test from "node:test";
import {
  agreesWithSubject,
  refinePortrait,
} from "../public/vendor/background-remover-1/portrait.mjs";
import {
  artworkPalette,
  removeArtworkBackdrop,
  detectBackdrop,
  removeColorBackdrop,
} from "../public/vendor/background-remover-1/color-backdrop.mjs";
import { refineMask } from "../public/vendor/background-remover-1/refine-mask.mjs";

const size = 100;
const blue = [15, 60, 120];
function fixture(color) {
  const data = new Uint8ClampedArray(size * size * 4);
  const mask = new Float32Array(size * size);
  function rect(x, y, width, height, rgb, confidence) {
    for (let row = y; row < y + height; row++) {
      for (let col = x; col < x + width; col++) {
        const i = row * size + col;
        data.set([...rgb, 255], i * 4);
        mask[i] = confidence;
      }
    }
  }
  rect(0, 0, size, size, color, 0);
  rect(25, 20, 50, 60, [255, 255, 255], 1);
  return { data, mask, rect };
}

test("preserves separate ink and removes background in enclosed gaps", () => {
  const { data, mask, rect } = fixture(blue);
  rect(43, 43, 14, 14, blue, 1);
  rect(30, 90, 40, 5, [255, 125, 15], 0);
  rect(24, 20, 1, 60, [135, 158, 188], 0.5);
  const color = detectBackdrop(data, mask, size);
  assert.deepEqual(color, blue);
  removeColorBackdrop(data, size, size, color);
  const alpha = (x, y) => data[(y * size + x) * 4 + 3];
  assert.equal(alpha(0, 0), 0);
  assert.equal(alpha(50, 50), 0);
  assert.equal(alpha(45, 92), 255);
  assert.equal(alpha(25, 50), 255);
  assert.ok(alpha(24, 50) > 100 && alpha(24, 50) < 150);
  assert.ok(data[(50 * size + 24) * 4] > 240);
});

test("leaves neutral backdrops and overlapping subject colors to other paths", () => {
  const white = fixture([255, 255, 255]);
  assert.equal(detectBackdrop(white.data, white.mask, size), null);
  const { data, mask, rect } = fixture(blue);
  rect(30, 30, 40, 40, blue, 1);
  assert.equal(detectBackdrop(data, mask, size), null);
});

test("restores cropped clothing but leaves unsupported objects transparent", () => {
  const { data, mask, rect } = fixture([140, 140, 140]);
  rect(25, 80, 50, 12, [200, 200, 200], 1);
  rect(30, 92, 12, 8, [5, 5, 5], 0.25);
  rect(55, 92, 12, 8, [5, 5, 5], 0);
  const alpha = refineMask(mask, { original: data, model: data }, size, size, size);
  assert.equal(alpha[9935], 255);
  assert.equal(alpha[9960], 0);
  assert.equal(alpha[9950], 0);
});

test("only uses a portrait matte covering the same subject", () => {
  const mask = [1, 0, 1, 0];
  assert.ok(agreesWithSubject([1, 1, 0, 0, 1, 1, 0, 0], 4, 2, mask, 2));
  for (const other of [
    [0, 0, 0, 0],
    [1, 1, 1, 1],
    [1, 0, 0, 0],
    [0, 1, 0, 1],
    [NaN, 0, 1, 0],
  ]) {
    assert.equal(agreesWithSubject(other, 2, 2, mask, 2), false);
  }
});

test("recovers partial hair coverage and removes bright background spill", () => {
  const data = new Uint8ClampedArray([
    240, 240, 240, 255, 130, 130, 130, 255, 20, 20, 20, 255,
  ]);
  const matte = new Uint8ClampedArray([0, 0, 0, 0, 0, 0, 0, 128, 0, 0, 0, 255]);
  refinePortrait(data, matte, 3, 1, [1]);
  assert.equal(data[3], 0);
  assert.ok(data[7] > 110 && data[7] < 145);
  assert.ok(data[4] < 60);
  assert.equal(data[11], 255);
});

test("overlapping strips reproduce whole-image refinement", () => {
  const data = new Uint8ClampedArray(4 * 16 * 16).fill(255);
  const matte = data.slice();
  for (let i = 0; i < 256; i++) {
    data[i * 4] = i;
    matte[i * 4 + 3] = (i * 37) % 256;
  }
  const whole = data.slice();
  refinePortrait(whole, matte, 16, 16, [1, 2]);
  for (const y of [0, 8]) {
    const top = Math.max(0, y - 2);
    const bottom = Math.min(16, y + 10);
    const part = data.slice(top * 64, bottom * 64);
    refinePortrait(
      part,
      matte.slice(top * 64, bottom * 64),
      16,
      bottom - top,
      [1, 2],
      y - top,
      y + 8 - top
    );
    assert.deepEqual(
      part.slice((y - top) * 64, (y + 8 - top) * 64),
      whole.slice(y * 64, (y + 8) * 64)
    );
  }
});

test("clears enclosed letter counters without pulling orange into white edges", () => {
  const { data, rect } = fixture(blue);
  rect(35, 30, 30, 40, blue, 1);
  rect(5, 30, 12, 40, [255, 125, 0], 1);
  rect(24, 30, 1, 40, [52, 72, 108], 1);
  const palette = artworkPalette(data, size);
  assert.ok(palette);
  removeArtworkBackdrop(data, size, palette);
  const pixel = (x, y) => data.slice((y * size + x) * 4, (y * size + x) * 4 + 4);
  assert.equal(pixel(50, 50)[3], 0);
  assert.equal(pixel(21, 50)[3], 0);
  assert.equal(pixel(10, 50)[3], 255);
  assert.equal(pixel(30, 50)[3], 255);
  const edge = pixel(24, 50);
  assert.ok(edge[3] < 60 && edge[3] > 0);
  assert.equal(edge[2], 255);
});

test("skips palette removal for empty, neutral or nonuniform borders", () => {
  const { data, rect } = fixture(blue);
  rect(0, 0, size, size, blue, 0);
  assert.equal(artworkPalette(data, size), null);
  rect(0, 0, 50, 50, [255, 255, 255], 1);
  assert.equal(artworkPalette(data, size), null);
  assert.equal(artworkPalette(fixture([20, 20, 20]).data, size), null);
});
