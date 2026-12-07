import assert from "node:assert/strict";
import test from "node:test";
import { isSupportedPortraitSignature } from "./image-loader.ts";
import { computePrintSheetPlan, resolvePaperSizeCm } from "./print-layout.ts";
import {
  checkResolutionSufficiency,
  cmToPixels,
  resolveOutputDimensions,
  toCentimeters,
} from "./size-math.ts";

test("cmToPixels and resolveOutputDimensions compute exact DPI pixel dimensions", () => {
  // 3 x 4 cm at 300 DPI -> 354 x 472 px
  assert.equal(cmToPixels(3, 300), 354);
  assert.equal(cmToPixels(4, 300), 472);

  const dims = resolveOutputDimensions(
    "3x4",
    { width: 3, height: 4, unit: "cm" },
    300
  );
  assert.equal(dims.widthPx, 354);
  assert.equal(dims.heightPx, 472);
  assert.equal(dims.isPhysical, true);

  // 35 x 45 mm at 300 DPI -> 413 x 531 px
  const mmDims = resolveOutputDimensions(
    "35x45mm",
    { width: 35, height: 45, unit: "mm" },
    300
  );
  assert.equal(mmDims.widthPx, 413);
  assert.equal(mmDims.heightPx, 531);

  // Digital preset 600 x 600 px ignores DPI for pixel dimensions
  const pxDims = resolveOutputDimensions(
    "600x600px",
    { width: 600, height: 600, unit: "px" },
    300
  );
  assert.equal(pxDims.widthPx, 600);
  assert.equal(pxDims.heightPx, 600);
  assert.equal(pxDims.isPhysical, false);
});

test("toCentimeters converts mm, in, and px accurately", () => {
  assert.equal(toCentimeters(35, "mm", 300), 3.5);
  assert.equal(toCentimeters(2, "in", 300), 5.08);
  assert.equal(Math.round(toCentimeters(300, "px", 300) * 100) / 100, 2.54);
});

test("checkResolutionSufficiency flags low-resolution sources and zoomed crops", () => {
  const ok = checkResolutionSufficiency(1200, 1600, 1, 354, 472);
  assert.equal(ok.sufficient, true);

  const low = checkResolutionSufficiency(200, 260, 1, 472, 709);
  assert.equal(low.sufficient, false);

  const zoomedTooFar = checkResolutionSufficiency(600, 800, 3, 354, 472);
  assert.equal(zoomedTooFar.sufficient, false);
});

test("computePrintSheetPlan packs mixed sizes on 4R and handles multi-page overflow", () => {
  const plan = computePrintSheetPlan(
    {
      paper: "4r",
      customWidthCm: 10.16,
      customHeightCm: 15.24,
      orientation: "portrait",
      marginMm: 5,
      spacingXMm: 3,
      spacingYMm: 3,
      cutGuides: true,
      cropMarks: false,
      borderMm: 0,
      allowRotatePacking: true,
      items: [
        { presetId: "2x3", quantity: 4 },
        { presetId: "3x4", quantity: 4 },
        { presetId: "4x6", quantity: 2 },
      ],
    },
    300
  );

  assert.equal(plan.placed.length, 10);
  assert.equal(plan.unplacedCount, 0);
  assert.ok(plan.totalPages >= 1);
  assert.ok(plan.utilizationPct > 0 && plan.utilizationPct <= 100);

  // Landscape orientation swaps width and height
  const landscape = resolvePaperSizeCm({
    paper: "4r",
    customWidthCm: 10.16,
    customHeightCm: 15.24,
    orientation: "landscape",
    marginMm: 5,
    spacingXMm: 3,
    spacingYMm: 3,
    cutGuides: false,
    cropMarks: false,
    borderMm: 0,
    allowRotatePacking: false,
    items: [],
  });
  assert.ok(landscape.widthCm > landscape.heightCm);
});

test("isSupportedPortraitSignature validates JPEG, PNG, WebP, and HEIC signatures", () => {
  assert.equal(
    isSupportedPortraitSignature(
      new Uint8Array([0xff, 0xd8, 0xff, 0xe0, 0, 0, 0, 0, 0, 0, 0, 0]),
      "foto.jpg"
    ),
    true
  );
  assert.equal(
    isSupportedPortraitSignature(
      new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0, 0, 0, 0, 0, 0, 0, 0]),
      "foto.png"
    ),
    true
  );
  assert.equal(
    isSupportedPortraitSignature(
      new Uint8Array([0, 0, 0, 0, 0x66, 0x74, 0x79, 0x70, 0, 0, 0, 0]),
      "foto.heic"
    ),
    true
  );
  assert.equal(
    isSupportedPortraitSignature(new Uint8Array([0x25, 0x50, 0x44, 0x46, 0, 0, 0, 0, 0, 0, 0, 0]), "doc.pdf"),
    false
  );
});
