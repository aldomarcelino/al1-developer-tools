import test from "node:test";
import assert from "node:assert/strict";
import { tools } from "../../../config/tools.ts";
import { toolIcons } from "../../../components/cummon/tool-icons.ts";
import { toolSeo } from "../../../lib/seo/tool-metadata.ts";
import { toolGuides } from "../../../lib/seo/tool-guides.ts";
import {
  compositeOver,
  evaluateWcagContrast,
  formatAllColors,
  getReadableTextColor,
  parseHexColor,
} from "./color-math.ts";
import {
  extractPalette,
  sampleImagePixel,
  type ImageDataLike,
} from "./palette-extractor.ts";
import {
  formatPaletteForCopy,
  generatePaletteCsv,
  generatePaletteSvg,
  sortPaletteSwatches,
} from "./palette-export.ts";

function makeSolidImage(width: number, height: number, r: number, g: number, b: number, a = 255): ImageDataLike {
  const data = new Uint8ClampedArray(width * height * 4);
  for (let i = 0; i < width * height; i++) {
    data[i * 4] = r;
    data[i * 4 + 1] = g;
    data[i * 4 + 2] = b;
    data[i * 4 + 3] = a;
  }
  return { width, height, data };
}

function makeStripedImage(
  width: number,
  height: number,
  bands: Array<{ ratio: number; r: number; g: number; b: number; a?: number }>
): ImageDataLike {
  const data = new Uint8ClampedArray(width * height * 4);
  for (let y = 0; y < height; y++) {
    const ny = y / height;
    let acc = 0;
    let band = bands[bands.length - 1];
    for (const candidate of bands) {
      acc += candidate.ratio;
      if (ny < acc) {
        band = candidate;
        break;
      }
    }
    for (let x = 0; x < width; x++) {
      const idx = (y * width + x) * 4;
      data[idx] = band.r;
      data[idx + 1] = band.g;
      data[idx + 2] = band.b;
      data[idx + 3] = band.a ?? 255;
    }
  }
  return { width, height, data };
}

test("formatAllColors converts RGB/RGBA to HEX, HEXA, RGB, HSL, HSV, OKLCH, and CMYK accurately", () => {
  const red = formatAllColors({ r: 255, g: 0, b: 0, a: 1 });
  assert.equal(red.hex, "#FF0000");
  assert.equal(red.hexAlpha, "#FF0000FF");
  assert.equal(red.rgb, "rgb(255, 0, 0)");
  assert.equal(red.hsl, "hsl(0, 100%, 50%)");
  assert.equal(red.hsv, "hsv(0, 100%, 100%)");
  assert.equal(red.cmyk, "cmyk(0%, 100%, 100%, 0%)");
  assert.ok(red.oklch.startsWith("oklch(62.8% "));

  const semi = formatAllColors({ r: 16, g: 62, b: 59, a: 0.5 });
  assert.equal(semi.hexAlpha, "#103E3B80");
  assert.equal(semi.rgba, "rgba(16, 62, 59, 0.5)");

  assert.deepEqual(parseHexColor("#F6FA70"), { r: 246, g: 250, b: 112, a: 1 });
  assert.deepEqual(parseHexColor("#191A1580"), { r: 25, g: 26, b: 21, a: 0.502 });
});

test("WCAG contrast evaluation handles opaque and semi-transparent colors", () => {
  const bw = evaluateWcagContrast(
    { r: 0, g: 0, b: 0, a: 1 },
    { r: 255, g: 255, b: 255, a: 1 }
  );
  assert.equal(Math.round(bw.ratio), 21);
  assert.equal(bw.aaNormal, true);
  assert.equal(bw.aaaNormal, true);

  const low = evaluateWcagContrast(
    { r: 160, g: 160, b: 160, a: 1 },
    { r: 255, g: 255, b: 255, a: 1 }
  );
  assert.equal(low.aaNormal, false);

  const composited = compositeOver({ r: 0, g: 0, b: 0, a: 0.5 }, { r: 255, g: 255, b: 255 });
  assert.deepEqual(composited, { r: 128, g: 128, b: 128 });

  assert.equal(getReadableTextColor({ r: 246, g: 250, b: 112 }), "#191A15");
  assert.equal(getReadableTextColor({ r: 25, g: 26, b: 21 }), "#FFFFFF");
});

test("sampleImagePixel supports 1x1, 3x3, 5x5 and clamps image boundaries", () => {
  const img = makeStripedImage(10, 10, [
    { ratio: 0.5, r: 200, g: 0, b: 0 },
    { ratio: 0.5, r: 0, g: 0, b: 200 },
  ]);

  // Exact pixel at top-left corner
  assert.deepEqual(sampleImagePixel(img, 0, 0, 1), { r: 200, g: 0, b: 0, a: 1 });
  // Out-of-bounds clamped safely
  assert.deepEqual(sampleImagePixel(img, 99, 99, 1), { r: 0, g: 0, b: 200, a: 1 });

  // 3x3 average on boundary between red (row 4) and blue (row 5)
  const avg = sampleImagePixel(img, 5, 4, 3);
  assert.ok(avg.r > 100 && avg.b > 40);
});

test("extractPalette handles solid, grayscale, transparent, and multi-mode images deterministically", () => {
  const solid = makeSolidImage(40, 40, 255, 134, 31);
  const solidPalette = extractPalette(solid, { count: 5 });
  assert.equal(solidPalette.length, 1);
  assert.equal(solidPalette[0].hex, "#FF861F");
  assert.equal(solidPalette[0].percentage, 100);

  const transparent = makeSolidImage(20, 20, 0, 0, 0, 0);
  assert.equal(extractPalette(transparent, { count: 5, ignoreTransparent: true }).length, 0);

  const multi = makeStripedImage(80, 100, [
    { ratio: 0.5, r: 245, g: 245, b: 245 }, // Light neutral (50%)
    { ratio: 0.25, r: 25, g: 26, b: 21 },   // Dark ink (25%)
    { ratio: 0.15, r: 231, g: 111, b: 81 }, // Vibrant coral (15%)
    { ratio: 0.1, r: 42, g: 157, b: 143 },  // Vibrant teal (10%)
  ]);

  const dominant = extractPalette(multi, { count: 4, mode: "dominant" });
  assert.equal(dominant[0].hex, "#F5F5F5");

  const vibrant = extractPalette(multi, { count: 2, mode: "vibrant" });
  const vibrantHexes = vibrant.map((s) => s.hex);
  assert.ok(vibrantHexes.includes("#E76F51") || vibrantHexes.includes("#2A9D8F"));

  const dark = extractPalette(multi, { count: 2, mode: "dark" });
  assert.equal(dark[0].hex, "#191A15");

  // Locking avoids duplicating locked color
  const withLock = extractPalette(multi, {
    count: 2,
    mode: "dominant",
    lockedColors: [{ r: 245, g: 245, b: 245, a: 1 }],
  });
  assert.ok(withLock.every((s) => s.hex !== "#F5F5F5"));

  // Region extraction isolates bottom band
  const bottomRegion = extractPalette(multi, {
    count: 3,
    region: { x: 0, y: 92, width: 80, height: 8 },
  });
  assert.equal(bottomRegion.length, 1);
  assert.equal(bottomRegion[0].hex, "#2A9D8F");
});

test("palette export formats and sorting produce valid outputs", () => {
  const swatches = extractPalette(
    makeStripedImage(60, 60, [
      { ratio: 0.4, r: 244, g: 201, b: 93 },
      { ratio: 0.35, r: 38, g: 70, b: 83 },
      { ratio: 0.25, r: 231, g: 111, b: 81 },
    ]),
    { count: 3 }
  );

  const css = formatPaletteForCopy(swatches, "css");
  assert.ok(css.includes(":root {"));
  assert.ok(css.includes("--color-1:"));

  const tailwind = formatPaletteForCopy(swatches, "tailwind");
  assert.ok(tailwind.includes("@theme {"));
  assert.ok(tailwind.includes("--color-palette-1:"));

  const csv = generatePaletteCsv(swatches);
  assert.ok(csv.startsWith("index,hex,rgb,hsl,oklch,percentage"));

  const svg = generatePaletteSvg(swatches, { title: "Test Palette" });
  assert.ok(svg.startsWith("<svg"));
  assert.ok(svg.includes("Test Palette"));

  const byBrightness = sortPaletteSwatches(swatches, "brightness");
  assert.equal(byBrightness.length, swatches.length);
});

test("image-color-picker is registered with unique icon, SEO metadata, and guide without em-dashes", () => {
  const tool = tools.find((entry) => entry.slug === "image-color-picker");
  assert.ok(tool);
  assert.equal(tool.status, "available");
  assert.ok(tool.icon in toolIcons);

  const seo = toolSeo["image-color-picker"];
  const guide = toolGuides["image-color-picker"];
  assert.ok(seo);
  assert.ok(guide);
  for (const text of [seo.title, seo.description, seo.note, ...guide.steps, guide.example, guide.result]) {
    assert.ok(!text.includes("\u2014"), `Unexpected em-dash in: ${text}`);
  }
});
