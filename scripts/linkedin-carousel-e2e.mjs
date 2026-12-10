import assert from "node:assert/strict";
import { mkdir, readFile } from "node:fs/promises";
import { join } from "node:path";
import { tmpdir } from "node:os";
import { pathToFileURL } from "node:url";
import { PDFDocument } from "pdf-lib";
import { unzipSync } from "fflate";
const { chromium } = await import(
  process.env.QA_PLAYWRIGHT_PATH
    ? pathToFileURL(process.env.QA_PLAYWRIGHT_PATH).href
    : "playwright"
);
const app = process.env.QA_CAROUSEL_ORIGIN ?? "http://localhost:43187";
const output = process.env.QA_CAROUSEL_ARTIFACTS ?? join(tmpdir(), "ramupod-carousel");
await mkdir(output, { recursive: true });
const browser = await chromium.launch({
  executablePath: process.env.QA_CHROMIUM_EXECUTABLE,
});
try {
  const context = await browser.newContext({
    locale: "en-US",
    viewport: { width: 1440, height: 1000 },
    permissions: ["clipboard-read", "clipboard-write"],
  });
  await context.addCookies([{ name: "ramupod-locale", value: "en", url: app }]);
  const page = await context.newPage();
  page.setDefaultTimeout(20000);
  const errors = [];
  const external = [];
  page.on("pageerror", (error) => {
    errors.push(error.message);
    console.log("pageerror", error.message);
  });
  page.on("request", (request) => {
    if (
      !request.url().startsWith(app) &&
      !request.url().startsWith("data:") &&
      !request.url().startsWith("blob:")
    )
      external.push(request.url());
  });
  const target = app + "/tools/linkedin-carousel-maker";
  assert.equal(
    (await page.goto(target, { waitUntil: "domcontentloaded", timeout: 45000 })).status(),
    200
  );
  await page.getByRole("button", { name: "Try an example" }).waitFor();
  console.log("Landing ready");
  const dialog = page.getByRole("dialog");
  const browse = page.getByRole("button", { name: "Browse templates", exact: true });
  await page.waitForLoadState("load");
  await browse.click();
  await dialog.waitFor({ timeout: 3000 }).catch(async () => {
    if (!(await dialog.isVisible())) await browse.click();
  });
  await dialog.getByLabel("Search templates").fill("Developer");
  const template = dialog.getByRole("heading", { name: "Developer Mode", exact: true });
  await template.waitFor();
  await dialog.getByRole("button", { name: "Use template" }).click();
  const title = page.getByLabel("Project name");
  await title.fill("Demo carousel — Indonesia");
  await page.getByLabel("Slide title", { exact: true }).fill("Teknis tanpa ribet");
  await page
    .getByRole("button", { name: "Add slide after current", exact: true })
    .click();
  await page.getByLabel("Slide title", { exact: true }).fill("A second page 🍀");
  await page
    .getByLabel("Body / list items", { exact: true })
    .fill("One **clear** idea.\n\nContoh yang mudah dipahami.");
  await page.getByRole("button", { name: "Move later", exact: true }).click();
  await page.getByRole("button", { name: "Duplicate slide", exact: true }).click();
  await page.getByRole("button", { name: "Delete slide", exact: true }).click();
  await page.getByRole("button", { name: "Undo", exact: true }).click();
  await page.getByRole("button", { name: "Redo", exact: true }).click();
  await page.getByRole("button", { name: /^3 · A second page/ }).click();
  await page.getByRole("tab", { name: "Design", exact: true }).click();
  await page
    .locator("summary")
    .filter({ hasText: /^Elements$/ })
    .click();
  await page.getByRole("button", { name: "Add shape", exact: true }).click();
  const shape = page.getByRole("button", { name: "Elements 1 · shape", exact: true });
  await shape.scrollIntoViewIfNeeded();
  const beforeMove = await shape.boundingBox();
  await page.mouse.move(
    beforeMove.x + beforeMove.width / 2,
    beforeMove.y + beforeMove.height / 2
  );
  await page.mouse.down();
  await page.mouse.move(
    beforeMove.x + beforeMove.width / 2 - 30,
    beforeMove.y + beforeMove.height / 2 - 35,
    { steps: 5 }
  );
  await page.mouse.up();
  assert((await shape.boundingBox()).x < beforeMove.x);
  const handle = shape.locator("..").getByRole("button", { name: "Width", exact: true });
  const beforeResize = await shape.boundingBox();
  const anchor = await handle.boundingBox();
  await page.mouse.move(anchor.x + anchor.width / 2, anchor.y + anchor.height / 2);
  await page.mouse.down();
  await page.mouse.move(
    anchor.x + anchor.width / 2 + 18,
    anchor.y + anchor.height / 2 + 16,
    { steps: 5 }
  );
  await page.mouse.up();
  assert((await shape.boundingBox()).width > beforeResize.width);
  await page
    .locator("summary")
    .filter({ hasText: /^Main image$/ })
    .click();
  await page.getByLabel("Main image", { exact: true }).setInputFiles({
    name: "fixture.png",
    mimeType: "image/png",
    buffer: Buffer.from(
      await page.evaluate(() => {
        const c = document.createElement("canvas");
        c.width = 420;
        c.height = 420;
        const ctx = c.getContext("2d");
        ctx.fillStyle = "#25a3fd";
        ctx.fillRect(0, 0, 420, 420);
        return c.toDataURL().split(",")[1];
      }),
      "base64"
    ),
  });
  await page.getByText("420 × 420 px", { exact: true }).waitFor();
  await page.screenshot({ path: join(output, "developer-studio.png") });
  await page.getByRole("tab", { name: "Preview & export", exact: true }).click();
  await page
    .getByLabel("Caption", { exact: true })
    .fill("A private caption for the LinkedIn post.");
  await page.getByRole("button", { name: /Copy caption/ }).click();
  await page.getByText("Copied.", { exact: true }).waitFor();
  assert.equal(
    await page.evaluate(() => navigator.clipboard.readText()),
    "A private caption for the LinkedIn post."
  );
  const dl = page.waitForEvent("download", { timeout: 30000 });
  await page.getByRole("button", { name: "Download PDF", exact: true }).click();
  let pdf;
  try {
    pdf = await dl;
  } catch (error) {
    console.log("notices", await page.getByRole("status").allTextContents());
    throw error;
  }
  await pdf.saveAs(join(output, "developer.pdf"));
  const pdfDoc = await PDFDocument.load(await readFile(join(output, "developer.pdf")));
  assert.equal(pdfDoc.getPageCount(), 5);
  for (const pdfPage of pdfDoc.getPages())
    assert.deepEqual(pdfPage.getSize(), { width: 810, height: 1012.5 });
  await page.getByLabel("Format", { exact: true }).selectOption("png");
  await page.getByLabel("Pages to export", { exact: true }).selectOption("current");
  const pngDownload = page.waitForEvent("download");
  await page.getByRole("button", { name: "Download PNG", exact: true }).click();
  const png = await pngDownload;
  const pngBytes = await readFile(await png.path());
  assert.equal(pngBytes.readUInt32BE(16), 1080);
  assert.equal(pngBytes.readUInt32BE(20), 1350);
  await png.saveAs(join(output, "developer.png"));
  await page.getByLabel("Pages to export", { exact: true }).selectOption("all");
  const zipPromise = page.waitForEvent("download");
  await page.getByRole("button", { name: "Download PNG ZIP", exact: true }).click();
  const zip = await zipPromise;
  await zip.saveAs(join(output, "developer.zip"));
  assert.deepEqual(Object.keys(unzipSync(await readFile(await zip.path()))), [
    "slide-01.png",
    "slide-02.png",
    "slide-03.png",
    "slide-04.png",
    "slide-05.png",
  ]);
  await page.getByText("Saved on this device", { exact: true }).waitFor();
  const backupPromise = page.waitForEvent("download");
  await page
    .getByRole("button", { name: "Download project backup", exact: true })
    .click();
  const backup = await backupPromise;
  const project = JSON.parse(await readFile(await backup.path(), "utf8"));
  assert.equal(project.name, "Demo carousel — Indonesia");
  assert.equal(project.slides.length, 5);
  assert.equal(project.slides[2].title, "A second page 🍀");
  assert.equal(project.slides[2].elements.length, 1);
  assert(project.slides[2].elements[0].x < 66);
  assert(project.slides[2].elements[0].width > 23);
  assert.equal(project.slides[2].image.width, 420);
  await backup.saveAs(join(output, "developer-project.json"));
  await page.getByRole("button", { name: "Projects", exact: true }).click();
  await page.reload();
  await page.getByRole("button", { name: /Demo carousel — Indonesia/ }).waitFor();
  await page
    .getByLabel("Import project", { exact: true })
    .setInputFiles(await backup.path());
  await page.getByLabel("Project name").waitFor();
  assert.equal(
    await page.getByLabel("Project name").inputValue(),
    "Demo carousel — Indonesia"
  );
  await page.setViewportSize({ width: 390, height: 844 });
  assert(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
  await page.screenshot({ path: join(output, "mobile.png") });
  await page.getByRole("button", { name: "Paste content", exact: true }).click();
  await page
    .getByLabel("Paste text or Markdown", { exact: true })
    .fill("# Topik\n\nFirst body.\n===\n## Contoh\nTeks lengkap.");
  await page
    .getByRole("heading", { name: "Slide split preview · 2", exact: true })
    .waitFor();
  await page.getByRole("button", { name: "Create slides", exact: true }).click();
  assert.equal(
    await page.getByLabel("Slide title", { exact: true }).inputValue(),
    "Topik"
  );
  const leaks = external.filter(
    (url) =>
      !url.includes("googletagmanager.com") && !url.includes("google-analytics.com")
  );
  assert.deepEqual(leaks, []);
  assert.deepEqual(errors, []);
  console.log(
    "Passed template, Markdown, editing, reorder, undo/redo, shape insertion, image import, caption, PDF/PNG/ZIP, backups, IndexedDB restore, and mobile."
  );
} catch (error) {
  console.error(error);
  process.exitCode = 1;
} finally {
  await browser.close();
}
