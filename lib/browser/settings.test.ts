import assert from "node:assert/strict";
import test from "node:test";
import {
  formatStorageBytes,
  getFavoriteTools,
  isFavoriteTool,
  isThemePreference,
  resolveTheme,
} from "./settings.ts";

test("isThemePreference validates supported theme values", () => {
  assert.equal(isThemePreference("light"), true);
  assert.equal(isThemePreference("dark"), true);
  assert.equal(isThemePreference("system"), true);
  assert.equal(isThemePreference("auto"), false);
  assert.equal(isThemePreference(null), false);
});

test("resolveTheme returns explicit light or dark", () => {
  assert.equal(resolveTheme("light"), "light");
  assert.equal(resolveTheme("dark"), "dark");
});

test("formatStorageBytes formats bytes, KB, and MB", () => {
  assert.equal(formatStorageBytes(0), "0 B");
  assert.equal(formatStorageBytes(512), "512 B");
  assert.equal(formatStorageBytes(1024), "1.0 KB");
  assert.equal(formatStorageBytes(8908), "8.7 KB");
  assert.equal(formatStorageBytes(2 * 1024 * 1024), "2.00 MB");
});

test("favorite helpers degrade gracefully outside browser", () => {
  assert.deepEqual(getFavoriteTools(), []);
  assert.equal(isFavoriteTool("json-formatter"), false);
});
