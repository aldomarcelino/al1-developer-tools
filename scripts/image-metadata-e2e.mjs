import assert from "node:assert/strict";
import { mkdir, readFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { basename, join } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const signedPath = process.env.QA_C2PA_FIXTURE;
assert.ok(
  signedPath,
  "Set QA_C2PA_FIXTURE to a local copy of the c2pa-rs sdk/tests/fixtures/C.jpg fixture."
);
const { chromium } = await import(
  process.env.QA_PLAYWRIGHT_PATH
    ? pathToFileURL(process.env.QA_PLAYWRIGHT_PATH).href
    : "playwright"
);
const origin = new URL(process.env.QA_METADATA_ORIGIN ?? "http://localhost:43187").origin;
const screenshots =
  process.env.QA_METADATA_ARTIFACTS ?? join(tmpdir(), "ramupod-image-metadata");
const fixture = (name) =>
  fileURLToPath(new URL(`./fixtures/image-metadata/${name}`, import.meta.url));
await mkdir(screenshots, { recursive: true });
const browser = await chromium.launch({
  executablePath: process.env.QA_CHROMIUM_EXECUTABLE,
});

try {
  for (const width of [1440, 390]) {
    const context = await browser.newContext({
      viewport: { width, height: 900 },
      acceptDownloads: true,
    });
    try {
      await context.addCookies([{ url: origin, name: "ramupod-locale", value: "en" }]);
      const page = await context.newPage();
      const external = [];
      context.on("request", (request) => {
        const url = new URL(request.url());
        if (["http:", "https:"].includes(url.protocol) && url.origin !== origin)
          external.push(url.href);
      });
      const response = await page.goto(`${origin}/tools/exif-viewer-remover`, {
        waitUntil: "load",
        timeout: 60_000,
      });
      assert.equal(response?.status(), 200);
      const upload = page.locator("input[type=file]");
      const pendingPicker = page.waitForEvent("filechooser");
      await page.getByRole("button", { name: "Choose images", exact: true }).click();
      const picker = await pendingPicker;
      await picker.setFiles([
        signedPath,
        fixture("oriented.jpg"),
        fixture("transparent.png"),
        fixture("Gemini_Generated_Image.webp"),
      ]);
      const button = (name) => page.getByRole("button", { name, exact: true });
      const tab = (name) => page.getByRole("tab", { name, exact: true });
      const panel = page.getByRole("tabpanel");

      await button(basename(signedPath)).click();
      const cleanupTabVisible = await tab("Privacy & cleanup").evaluate((element) => {
        const tab = element.getBoundingClientRect();
        const list = element.parentElement.getBoundingClientRect();
        return tab.left >= list.left && tab.right <= list.right;
      });
      assert.equal(cleanupTabVisible, true);
      await tab("Content Credentials").click();
      await button("Check Content Credentials").click();
      await panel
        .getByText("Active manifest", { exact: true })
        .waitFor({ timeout: 42_000 });
      assert.match(
        await panel.getByRole("status").first().innerText(),
        /Valid|trusted signer/i
      );
      await panel.scrollIntoViewIfNeeded();
      await page.screenshot({ path: join(screenshots, `credentials-${width}.png`) });

      await tab("Privacy & cleanup").click();
      assert.equal(await button("Prepare clean copy").isDisabled(), true);
      for (const name of ["oriented.jpg", "transparent.png"]) {
        await button(name).click();
        await button("Prepare clean copy").click();
        await panel.getByText("Cleaned bytes verified", { exact: true }).waitFor();
      }
      const image = page.waitForEvent("download");
      await button("Download verified image").click();
      assert.equal((await image).suggestedFilename(), "transparent-clean.png");
      await panel.scrollIntoViewIfNeeded();
      await page.screenshot({ path: join(screenshots, `cleanup-${width}.png`) });
      const zip = page.waitForEvent("download");
      await button("Clean batch and download ZIP").click();
      assert.equal((await zip).suggestedFilename(), "clean-images.zip");

      await button("Gemini_Generated_Image.webp").click();
      await tab("Content Credentials").click();
      await button("Check Content Credentials").click();
      await panel.getByText("Not detected", { exact: true }).waitFor({ timeout: 42_000 });
      assert.equal(
        await page.getByText(/AI-generated content assertion detected/i).count(),
        0
      );
      assert.equal(
        await page.evaluate(() => document.documentElement.scrollWidth),
        width
      );

      if (width === 1440) {
        const signed = await readFile(signedPath);
        const buffer = Buffer.concat([
          signed.subarray(0, 2),
          Buffer.from([0xff, 0xfe, 0, 5, 65, 66, 67]),
          signed.subarray(2),
        ]);
        await upload.setInputFiles({
          name: "modified.jpg",
          mimeType: "image/jpeg",
          buffer,
        });
        await button("modified.jpg").click();
        await button("Check Content Credentials").click();
        await panel
          .getByText("Invalid credentials", { exact: true })
          .waitFor({ timeout: 42_000 });
      }
      const png = await readFile(fixture("transparent.png"));
      await page.evaluate((bytes) => {
        const transfer = new DataTransfer();
        transfer.items.add(
          new File([new Uint8Array(bytes)], "pasted.png", { type: "image/png" })
        );
        window.dispatchEvent(new ClipboardEvent("paste", { clipboardData: transfer }));
      }, Array.from(png));
      await button("pasted.png").waitFor();
      assert.deepEqual(external, []);
      console.log(
        `${width}px: C2PA, signed-file safeguard, verified JPEG and PNG, ZIP and local requests passed.`
      );
    } finally {
      await context.close();
    }
  }
} finally {
  await browser.close();
}
