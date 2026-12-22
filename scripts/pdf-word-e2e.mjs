import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { pathToFileURL } from "node:url";
import { PDFDocument, PDFName, degrees, rgb } from "pdf-lib";
import { getDocument } from "pdfjs-dist/legacy/build/pdf.mjs";
import { unzipSync, strFromU8 } from "fflate";
import { Document, Paragraph, ImageRun, Packer, PageBreak } from "docx";

const { chromium } = await import(
  process.env.QA_PLAYWRIGHT_PATH
    ? pathToFileURL(process.env.QA_PLAYWRIGHT_PATH).href
    : "playwright"
);
const origin = process.env.QA_WORD_ORIGIN ?? "http://localhost:43187";
const browser = await chromium.launch({
  executablePath: process.env.QA_CHROMIUM_EXECUTABLE,
});
const page = await browser.newPage({ locale: "en-US" });
page.on("pageerror", (e) => console.error(e.message));
async function upload(tool, name, mimeType, buffer) {
  await page.goto(origin + "/tools/" + tool, { waitUntil: "networkidle" });
  const input = page.locator("input[type=file]").first();
  await input.waitFor({ state: "attached" });
  await input.setInputFiles({ name, mimeType, buffer });
}
async function download(name) {
  const button = page.getByRole("button", { name });
  const [download] = await Promise.all([page.waitForEvent("download"), button.click()]);
  return readFile(await download.path());
}
try {
  const [jpg, png, scan] = (
    await page.evaluate(() => {
      const c = document.createElement("canvas");
      c.width = 720;
      c.height = 360;
      const ctx = c.getContext("2d");
      ctx.fillStyle = "red";
      ctx.fillRect(0, 0, 360, 360);
      ctx.fillStyle = "blue";
      ctx.fillRect(360, 0, 360, 360);
      const jpg = c.toDataURL("image/jpeg"),
        png = c.toDataURL();
      ctx.fillStyle = "white";
      ctx.fillRect(0, 0, 720, 240);
      ctx.fillStyle = "black";
      ctx.font = "44px Arial";
      ctx.fillText("Laporan Januari 2026", 40, 110);
      return [jpg, png, c.toDataURL()];
    })
  ).map((url) => Buffer.from(url.split(",")[1], "base64"));
  const pdf = await PDFDocument.create();
  const photo = await pdf.embedJpg(new Uint8Array(jpg)),
    logo = await pdf.embedPng(png);
  const first = pdf.addPage([612, 792]);
  first.drawText("Foto dan logo", { x: 40, y: 740 });
  first.drawImage(photo, { x: 40, y: 490, width: 320, height: 160 });
  first.drawImage(logo, { x: 40, y: 200, width: 320, height: 160 });
  const second = pdf.addPage([792, 612]);
  second.drawText("Rotasi", { x: 30, y: 560 });
  second.drawImage(logo, {
    x: 180,
    y: 100,
    width: 240,
    height: 120,
    rotate: degrees(90),
  });
  const third = pdf.addPage([612, 792]);
  third.drawText("Grafik", { x: 40, y: 720 });
  third.drawRectangle({ x: 40, y: 200, width: 240, height: 100, color: rgb(1, 0, 0) });
  pdf
    .addPage([612, 792])
    .drawImage(await pdf.embedPng(scan), { x: 46, y: 440, width: 520, height: 260 });
  await upload(
    "pdf-to-word",
    "sample.pdf",
    "application/pdf",
    Buffer.from(await pdf.save())
  );
  const word = async () =>
    strFromU8(unzipSync(await download(/^(Download|Unduh) DOCX/i))["word/document.xml"]);
  const positioned = await word();
  assert.match(positioned, /Foto dan logo/);
  assert.match(positioned, /w:orient="landscape"/);
  assert.equal(positioned.match(/<wp:anchor /g)?.length, 4);
  assert.equal(positioned.match(/<w:sectPr>/g)?.length, 4);
  assert.match(positioned, /w:lineRule="exact"/);
  const advanced = page
    .locator("summary")
    .filter({ hasText: /Advanced settings|Pengaturan lanjutan/i });
  const layout = page.getByRole("combobox", { name: /Layout Mode|Mode Tata Letak/i });
  await advanced.click();
  await layout.click();
  await page.getByRole("option", { name: /Paragraph flow|Gabungkan baris/i }).click();
  const flow = await word();
  assert.match(flow, /Foto dan logo/);
  assert.equal(flow.match(/<w:drawing>/g)?.length, 5);
  assert.match(flow, /<wp:extent cx="1524000" cy="3048000"/);
  await page
    .getByRole("button", { name: /Read scan with OCR|Baca scan dengan OCR/i })
    .click();
  const ocr = await word();
  assert.match(ocr, /Januari 2026/);
  assert.equal(ocr.match(/<w:drawing>/g)?.length, 5);
  await layout.click();
  await page
    .getByRole("option", { name: /Original page layout|Tata letak asli/i })
    .click();
  const visual = await word();
  assert.equal(visual.match(/<wp:anchor /g)?.length, 4);
  assert.match(visual, /w:orient="landscape"/);
  const structured = await PDFDocument.create();
  const article = structured.addPage([600, 800]);
  for (let i = 0; i < 6; i++) {
    article.drawText(`Left column line ${i}`, { x: 40, y: 700 - i * 20, size: 12 });
    article.drawText(`Right column line ${i}`, { x: 330, y: 700 - i * 20, size: 12 });
  }
  const grid = structured.addPage([600, 800]);
  for (const x of [40, 200, 360, 520]) {
    grid.drawRectangle({ x, y: 500, width: 1, height: 120 });
  }
  for (let i = 0; i < 4; i++) {
    const y = 590 - i * 30;
    grid.drawRectangle({ x: 40, y, width: 480, height: 1 });
    for (let j = 0; j < 3; j++) {
      grid.drawText(`Cell ${i}-${j}`, { x: 50 + j * 160, y: y + 10, size: 12 });
    }
  }
  await upload(
    "pdf-to-word",
    "structured.pdf",
    "application/pdf",
    Buffer.from(await structured.save())
  );
  const result = await word();
  assert.match(result, /Left column line 5[\s\S]*Right column line 0/);
  assert.equal(result.match(/<w:tbl>/g)?.length, 2);
  assert.equal(result.match(/<w:tc>/g)?.length, 14);
  assert.equal(result.match(/Cell \d-\d/g)?.length, 12);
  const imageOnly = await PDFDocument.create();
  imageOnly
    .addPage([612, 792])
    .drawImage(await imageOnly.embedPng(scan), {
      x: 46,
      y: 440,
      width: 520,
      height: 260,
    });
  await upload(
    "pdf-to-word",
    "scan.pdf",
    "application/pdf",
    Buffer.from(await imageOnly.save())
  );
  await page
    .getByRole("button", { name: /Read scan with OCR|Baca scan dengan OCR/i })
    .click();
  const scanWord = await word();
  assert.match(scanWord, /Januari 2026/);
  assert.equal(scanWord.match(/<wp:anchor /g)?.length, 1);
  assert.equal(scanWord.match(/<w:sectPr>/g)?.length, 1);
  console.log("PDF → DOCX passed");
  const doc = new Document({
    sections: [
      {
        properties: { page: { size: { width: 12240, height: 15840 } } },
        children: [
          new Paragraph("Foto dan logo"),
          new Paragraph({
            children: [
              new ImageRun({
                data: jpg,
                type: "jpg",
                transformation: { width: 576, height: 288 },
              }),
              new PageBreak(),
            ],
          }),
          new Paragraph({
            children: [
              new ImageRun({
                data: png,
                type: "png",
                transformation: { width: 576, height: 288 },
              }),
            ],
          }),
        ],
      },
    ],
  });
  await upload(
    "word-to-pdf",
    "sample.docx",
    "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
    await Packer.toBuffer(doc)
  );
  let reference;
  for (const width of [1280, 640, 360]) {
    await page.setViewportSize({ width, height: 850 });
    const bytes = await download(/Convert & Download PDF|Konversi & Unduh PDF/i);
    const output = await PDFDocument.load(bytes);
    assert.equal(output.getPageCount(), 2);
    const renders = output.getPages().map((p) => {
      assert.equal(p.getWidth(), 612);
      assert.equal(p.getHeight(), 792);
      const images = p.node.Resources().lookup(PDFName.of("XObject"));
      return images.values().map((ref) => output.context.lookup(ref).getContents());
    });
    assert.ok(renders.every((images) => images.length === 1));
    for (const [image] of renders) {
      const colors = await page.evaluate(async (encoded) => {
        const img = new Image();
        img.src = "data:image/jpeg;base64," + encoded;
        await img.decode();
        const ctx = document.createElement("canvas").getContext("2d");
        ctx.drawImage(img, 0, 0, 100, 100);
        const data = ctx.getImageData(0, 0, 100, 100).data;
        let red = 0,
          blue = 0;
        for (let i = 0; i < data.length; i += 4) {
          if (data[i] - data[i + 2] > 180) red++;
          if (data[i + 2] - data[i] > 180) blue++;
        }
        return [red, blue];
      }, Buffer.from(image).toString("base64"));
      assert.ok(
        colors.every((count) => count > 700),
        "Missing or clipped image"
      );
    }
    if (reference)
      assert.ok(
        renders.every(([img], i) => Buffer.from(img).equals(reference[i][0])),
        "Page pixels changed with viewport"
      );
    reference = renders;
    const task = getDocument({ data: new Uint8Array(bytes), useSystemFonts: true });
    const reader = await task.promise;
    const content = await (await reader.getPage(1)).getTextContent();
    assert.match(
      content.items
        .map((item) => item.str)
        .join("")
        .replace(/\s+/g, " "),
      /Foto dan logo/
    );
    await task.destroy();
  }
  console.log("DOCX → PDF passed");
} catch (e) {
  console.error((await page.locator("body").innerText()).slice(0, 800));
  throw e;
} finally {
  await browser.close();
}
