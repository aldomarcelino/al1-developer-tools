import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { inflateSync } from "node:zlib";
import { PDFDocument } from "pdf-lib";
import sharp from "sharp";
const { chromium } = await import(process.env.QA_PLAYWRIGHT_PATH || "playwright");
const browser = await chromium.launch({
  executablePath: process.env.QA_CHROMIUM_EXECUTABLE,
});
try {
  const page = await browser.newPage({ viewport: { width: 1280, height: 850 } });
  page.on("pageerror", console.error);
  await page.goto("http://127.0.0.1:43187/tools/image-to-pdf", {
    waitUntil: "domcontentloaded",
    timeout: 90000,
  });
  const jpg = await sharp({
    create: {
      width: 3200,
      height: 1800,
      channels: 3,
      noise: { type: "gaussian", mean: 128, sigma: 35 },
    },
  })
    .jpeg({ quality: 95 })
    .toBuffer();
  const png = await sharp({
    create: { width: 400, height: 600, channels: 4, background: "#00aa8866" },
  })
    .png()
    .toBuffer();
  await page
    .locator('input[type=file][accept*="jpeg"]')
    .first()
    .setInputFiles([
      { name: "wide.jpg", mimeType: "image/jpeg", buffer: jpg },
      { name: "tall.png", mimeType: "image/png", buffer: png },
    ]);
  const download = async (margin = 0, fill = true) => {
    const [file] = await Promise.all([
      page.waitForEvent("download"),
      page.getByRole("button", { name: /Download PDF|Unduh PDF/ }).click(),
    ]);
    const bytes = await readFile(await file.path());
    const pdf = await PDFDocument.load(bytes);
    assert.equal(pdf.getPageCount(), 2);
    // Check the clip box and image transform in the actual download.
    for (const sheet of pdf.getPages()) {
      const stream = sheet.node.Contents().lookup(0);
      const ops = inflateSync(stream.getContents()).toString();
      const { width, height } = sheet.getSize();
      assert.ok(
        ops.includes(
          `${margin} ${margin} ${width - 2 * margin} ${height - 2 * margin} re\nW\nn`
        ),
        ops
      );
      const transforms = ops
        .split("\n")
        .filter((line) => line.endsWith(" cm"))
        .map((line) => line.split(" ").map(Number));
      const [, , , , x, y] = transforms[0];
      const [w, , , h] = transforms[2];
      assert.ok(
        Math.abs(2 * x + w - width) < 0.001 && Math.abs(2 * y + h - height) < 0.001
      );
      assert.ok(
        fill
          ? x <= margin + 0.001 && y <= margin + 0.001
          : x >= margin - 0.001 && y >= margin - 0.001
      );
    }
    return { sizes: pdf.getPages().map((p) => p.getSize()), length: bytes.length };
  };
  const fit = await download();
  console.log({ input: jpg.length + png.length, fit });
  assert.deepEqual(fit.sizes, [
    { width: 2400, height: 1350 },
    { width: 300, height: 450 },
  ]);
  assert.ok(fit.length < jpg.length);
  await page.locator("input[value=a4]").check();
  if (process.env.QA_PDF_SCREENSHOT)
    await page.screenshot({ path: process.env.QA_PDF_SCREENSHOT });
  const fixed = await download();
  assert.deepEqual(fixed.sizes, [
    { width: 841.89, height: 595.28 },
    { width: 595.28, height: 841.89 },
  ]);
  await page.locator("input[value=letter]").check();
  await page.locator("input[value=contain]").check();
  await page.locator("input[value=portrait]").check();
  const letter = await download(0, false);
  assert.deepEqual(letter.sizes, [
    { width: 612, height: 792 },
    { width: 612, height: 792 },
  ]);
  await page.setViewportSize({ width: 375, height: 812 });
  assert.ok(
    await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)
  );
  await page
    .locator("ol li")
    .filter({ hasText: "wide.jpg" })
    .locator("button")
    .nth(1)
    .click();
  await page.locator("input[value=image]").check();
  await page.locator('input[value="12"]').check();
  await page.locator("input[value=compact]").check();
  const compact = await download(12);
  assert.deepEqual(compact.sizes, [
    { width: 324, height: 474 },
    { width: 2424, height: 1374 },
  ]);
  assert.ok(compact.length < fit.length);
  console.log({ fixed, compact });
} finally {
  await browser.close();
}
