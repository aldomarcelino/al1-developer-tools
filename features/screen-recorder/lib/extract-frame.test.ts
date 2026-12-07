import test from "node:test";
import assert from "node:assert/strict";
import { buildFrameFilename, formatFrameTimestamp } from "./extract-frame.ts";

test("formatFrameTimestamp formats seconds into HH-MM-SS-MMM", () => {
  assert.equal(formatFrameTimestamp(0), "00-00-00-000");
  assert.equal(formatFrameTimestamp(83.45), "00-01-23-450");
  assert.equal(formatFrameTimestamp(3661.007), "01-01-01-007");
  assert.equal(formatFrameTimestamp(-5), "00-00-00-000");
  assert.equal(formatFrameTimestamp(Number.NaN), "00-00-00-000");
});

test("buildFrameFilename generates timestamped PNG filename", () => {
  assert.equal(buildFrameFilename(83.45), "recording-frame-00-01-23-450.png");
  assert.equal(buildFrameFilename(0.25), "recording-frame-00-00-00-250.png");
});
