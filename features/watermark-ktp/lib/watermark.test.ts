import assert from "node:assert/strict";
import test from "node:test";
import { detectFileFormat } from "./document-loader.ts";
import {
  buildQuickWatermarkLines,
  clampNormalizedPosition,
  createDefaultWatermarkConfig,
  evaluateWatermarkWarnings,
  formatIndonesianDate,
  resolveWatermarkLines,
  sanitizeExportFilename,
} from "./watermark-text.ts";

test("detectFileFormat validates JPEG, PNG, WebP, and PDF magic bytes", () => {
  assert.equal(
    detectFileFormat(new Uint8Array([0xff, 0xd8, 0xff, 0xe0, 0, 0, 0, 0, 0, 0, 0, 0])),
    "jpeg"
  );
  assert.equal(
    detectFileFormat(
      new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0, 0, 0, 0])
    ),
    "png"
  );
  assert.equal(
    detectFileFormat(
      new Uint8Array([0x52, 0x49, 0x46, 0x46, 0, 0, 0, 0, 0x57, 0x45, 0x42, 0x50])
    ),
    "webp"
  );
  assert.equal(
    detectFileFormat(new Uint8Array([0x25, 0x50, 0x44, 0x46, 0x2d, 0x31, 0x2e, 0x37, 0, 0, 0, 0])),
    "pdf"
  );
  assert.equal(detectFileFormat(new Uint8Array([0x00, 0x01, 0x02, 0x03])), null);
});

test("formatIndonesianDate and buildQuickWatermarkLines generate expected watermark text", () => {
  assert.equal(formatIndonesianDate("2026-12-07"), "07 DESEMBER 2026");

  const config = {
    ...createDefaultWatermarkConfig(new Date("2026-12-07T10:00:00")),
    purpose: "lamaran-kerja" as const,
    recipient: "PT Contoh Indonesia",
    date: "2026-12-07",
    includeDate: true,
  };

  assert.deepEqual(buildQuickWatermarkLines(config), [
    "KHUSUS UNTUK LAMARAN KERJA",
    "PT CONTOH INDONESIA",
    "07 DESEMBER 2026",
  ]);
});

test("resolveWatermarkLines supports Custom Mode multiline and uppercase toggle", () => {
  const config = {
    ...createDefaultWatermarkConfig(),
    mode: "custom" as const,
    customText: "Baris satu\nBaris dua",
    uppercase: false,
  };
  assert.deepEqual(resolveWatermarkLines(config), ["Baris satu", "Baris dua"]);

  const upperConfig = { ...config, uppercase: true };
  assert.deepEqual(resolveWatermarkLines(upperConfig), ["BARIS SATU", "BARIS DUA"]);
});

test("evaluateWatermarkWarnings flags faint, opaque, empty, out-of-bounds, and border layouts", () => {
  const base = createDefaultWatermarkConfig();
  assert.deepEqual(evaluateWatermarkWarnings(base), []);

  const faint = evaluateWatermarkWarnings({ ...base, opacity: 0.05 });
  assert.ok(faint.some((w) => w.code === "too-faint"));

  const opaque = evaluateWatermarkWarnings({ ...base, opacity: 0.85 });
  assert.ok(opaque.some((w) => w.code === "too-opaque"));

  const border = evaluateWatermarkWarnings({ ...base, layout: "border" });
  assert.ok(border.some((w) => w.code === "border-croppable"));

  const empty = evaluateWatermarkWarnings({
    ...base,
    mode: "custom",
    customText: "   ",
  });
  assert.ok(empty.some((w) => w.code === "empty-text"));
});

test("clampNormalizedPosition and sanitizeExportFilename keep values safe", () => {
  assert.deepEqual(clampNormalizedPosition({ x: -0.5, y: 1.5 }), { x: 0.05, y: 0.95 });
  assert.equal(
    sanitizeExportFilename("../../secret name!.png", "ktp-watermarked", "jpg"),
    "secret-name.jpg"
  );
  assert.equal(sanitizeExportFilename("", "ktp-watermarked", "jpg"), "ktp-watermarked.jpg");
});
