import assert from "node:assert/strict";
import { mkdir, readFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { pathToFileURL } from "node:url";
import { PDFDocument, PDFName } from "pdf-lib";
import { getDocument } from "pdfjs-dist/legacy/build/pdf.mjs";
import { unzipSync } from "fflate";

const { chromium } = await import(
  process.env.QA_PLAYWRIGHT_PATH
    ? pathToFileURL(process.env.QA_PLAYWRIGHT_PATH).href
    : "playwright"
);
const origin = process.env.QA_CV_ORIGIN ?? "http://localhost:43187";
const output = process.env.QA_CV_ARTIFACTS ?? join(tmpdir(), "ramupod-cv-studio");
const libraryKey = "ramupod.cvStudio.documents.v2";
const legacyKey = "ramupod.cvBuilder.draft.v1";
const route = origin + "/tools/cv-builder";
await mkdir(output, { recursive: true });
const browser = await chromium.launch({
  executablePath: process.env.QA_CHROMIUM_EXECUTABLE,
});

try {
  async function setup({
    width = 1440,
    height = 960,
    mobile = false,
    locale = "en",
    theme = "light",
  } = {}) {
    const context = await browser.newContext({
      viewport: { width, height },
      isMobile: mobile,
      hasTouch: mobile,
      locale,
      reducedMotion: "reduce",
    });
    await context.addCookies([{ name: "ramupod-locale", value: locale, url: origin }]);
    const page = await context.newPage();
    page.setDefaultTimeout(15000);
    await page.addInitScript((value) => localStorage.setItem("al1-theme", value), theme);
    const errors = [];
    page.on("pageerror", (error) => errors.push(error.message));
    const external = [];
    page.on("request", (request) => {
      if (!request.url().startsWith(origin) && /^https?:/.test(request.url()))
        external.push(request.url());
    });
    return { page, context, errors, external };
  }

  const { page, context, errors, external } = await setup();
  await page.goto(route, { waitUntil: "networkidle" });
  await page.getByRole("heading", { name: "CV Studio", exact: true }).waitFor();
  const templateNames = [
    "Essential",
    "Harvard Style",
    "Oxford Style",
    "Graduate",
    "Internship",
    "Developer",
    "Executive",
    "Career Switch",
    "Academic",
    "Minimal",
    "Modern",
    "Creative",
  ];
  assert.equal(
    await page.getByRole("button", { name: "Use this template", exact: true }).count(),
    12
  );
  for (const name of templateNames)
    await page.getByRole("heading", { name, exact: true }).waitFor();
  await page.locator(".cv-page").first().waitFor();
  await page.screenshot({ path: join(output, "gallery.png"), caret: "initial" });
  await page.getByRole("button", { name: "Technical & engineering" }).click();
  assert.equal(
    await page.getByRole("button", { name: "Use this template", exact: true }).count(),
    1
  );
  await page.getByRole("button", { name: "All templates" }).click();
  await page.getByRole("searchbox", { name: "Search templates" }).fill("Harvard");
  assert.equal(
    await page.getByRole("button", { name: "Use this template", exact: true }).count(),
    1
  );
  await page.getByRole("searchbox", { name: "Search templates" }).clear();
  const sampleDetails = {
    Graduate: "BSc Information Systems",
    Developer: "Data Ingestion API",
    "Career Switch": "Operations coordinator moving into analytics",
    Academic: "Understanding survey response quality",
  };
  for (const name of templateNames) {
    await page.getByRole("button", { name: `Preview ${name}`, exact: true }).click();
    const sample = page.getByRole("dialog", { name, exact: true });
    await sample
      .getByRole("heading", { name: "Kaizan Mahadipta", exact: true })
      .waitFor();
    assert.equal(
      await sample.locator("[data-cv-page]").count(),
      1,
      `${name} example must fit one page`
    );
    if (sampleDetails[name]) {
      await sample
        .locator("[data-cv-page]")
        .getByText(sampleDetails[name], { exact: false })
        .waitFor();
    }
    if (name === "Graduate")
      assert.equal(
        await sample.getByText("Research Assistant", { exact: true }).count(),
        0
      );
    await page.keyboard.press("Escape");
    await sample.waitFor({ state: "hidden" });
  }

  await page.getByRole("button", { name: "Preview Modern", exact: true }).click();
  const template = page.getByRole("dialog", { name: "Modern", exact: true });
  await template.getByRole("heading", { name: "Kaizan Mahadipta" }).waitFor();
  await template.getByRole("button", { name: "Start with sample" }).click();
  const editor = page.getByRole("dialog", { name: "CV Studio", exact: true });
  const manager = editor.getByRole("complementary", { name: "Properties", exact: true });
  assert.equal(await manager.getByRole("textbox").count(), 0);
  await manager.getByRole("button", { name: "Experience · 1", exact: true }).click();
  await manager.getByText("Entries: 1", { exact: true }).waitFor();
  await editor.getByRole("button", { name: "Save", exact: true }).waitFor();
  const entryCard = manager
    .getByRole("listitem")
    .filter({ hasText: "Research Assistant" });
  await entryCard.getByRole("heading", { name: "Research Assistant" }).waitFor();
  await entryCard.getByText("Campus Research Lab · 2024–2026", { exact: true }).waitFor();
  await entryCard.getByRole("button", { name: "Duplicate", exact: true }).click();
  await manager.getByText("Entries: 2", { exact: true }).waitFor();
  await entryCard.last().getByRole("button", { name: "Delete", exact: true }).click();
  await manager.getByText("Entries: 1", { exact: true }).waitFor();
  assert.equal(await manager.getByRole("textbox").count(), 0);
  await editor.getByRole("button", { name: "Back to templates", exact: true }).click();
  const leave = page.getByRole("dialog", { name: "Return to the gallery?", exact: true });
  await leave.getByRole("button", { name: "Back to templates", exact: true }).click();
  const resume = page.getByRole("region", { name: "Continue editing", exact: true });
  await resume.getByText("Kaizan Mahadipta’s CV", { exact: true }).waitFor();
  assert.equal(await page.evaluate((key) => localStorage.getItem(key), libraryKey), null);
  await resume.getByRole("button", { name: "Continue editing", exact: true }).click();
  const canvas = editor.locator("[data-cv-page]").first();
  const nameField = canvas.getByRole("textbox", { name: "Full name", exact: true });
  await nameField.fill("Kaizan Mahadipta 明日");
  await nameField.press("End");
  const ime = await context.newCDPSession(page);
  await ime.send("Input.imeSetComposition", {
    text: " 作品",
    selectionStart: 3,
    selectionEnd: 3,
  });
  await ime.send("Input.insertText", { text: " 作品" });
  await ime.detach();
  await nameField.press("Enter");
  const summaryId = await canvas
    .locator("[data-cv-section]")
    .filter({ hasText: /Research analyst working/ })
    .first()
    .getAttribute("data-cv-section");
  const summary = canvas
    .locator(`[data-cv-section="${summaryId}"]`)
    .getByRole("textbox", { name: "Write here" });
  await summary.fill("Research, accessibility, and data analysis");
  await summary.press("ControlOrMeta+a");
  const formatting = editor.getByRole("toolbar", { name: "Edit" });
  await formatting.getByRole("button", { name: "Bold", exact: true }).click();
  await editor.getByRole("textbox", { name: "Rename", exact: true }).click();
  assert.match(await summary.innerHTML(), /<(?:b|strong)>Research/);
  await summary.press("ControlOrMeta+a");
  await formatting.getByRole("button", { name: "Link", exact: true }).click();
  const linkDialog = page.getByRole("dialog", { name: "Add link", exact: true });
  await linkDialog
    .getByRole("textbox", { name: "URL", exact: true })
    .fill("https://example.com/research");
  await linkDialog.getByRole("button", { name: "Add", exact: true }).click();
  // A formatted selection may split into several editor blocks, so locate the link in the page.
  await canvas.locator('a[href="https://example.com/research"]').waitFor();

  const website = canvas.getByRole("textbox", { name: "Website", exact: true });
  await website.focus();
  await website.press("End");
  await formatting.getByRole("button", { name: "Link", exact: true }).click();
  await linkDialog
    .getByRole("textbox", { name: "Link text", exact: true })
    .fill("Portfolio");
  await linkDialog.getByRole("button", { name: "Add", exact: true }).click();
  await canvas.getByText("Portfolio", { exact: true }).waitFor();

  const project = canvas
    .getByRole("textbox", { name: "Write here", exact: true })
    .filter({ hasText: "Built an accessible dashboard" });
  await project.focus();
  await project.press("End");
  await formatting.getByRole("button", { name: "Bulleted list", exact: true }).click();
  await page.keyboard.press("Enter");
  await page.keyboard.insertText("Added a keyboard-friendly filter.");
  await editor.getByRole("textbox", { name: "Rename", exact: true }).focus();
  await canvas
    .locator("li")
    .filter({ hasText: "Added a keyboard-friendly filter." })
    .waitFor();

  await editor.getByRole("button", { name: "Templates", exact: true }).click();
  await editor.getByRole("button", { name: "Developer", exact: true }).click();
  assert.equal(await nameField.textContent(), "Kaizan Mahadipta 明日 作品");
  assert.equal(await canvas.locator(".cv-page").getAttribute("data-columns"), "1");
  await editor.getByRole("button", { name: "Undo", exact: true }).click();
  assert.equal(await canvas.locator(".cv-page").getAttribute("data-columns"), "2");
  await editor.getByRole("button", { name: "Design", exact: true }).click();
  await editor.getByRole("button", { name: "Comfortable", exact: true }).click();
  await editor.getByRole("combobox", { name: "Paper size", exact: true }).click();
  await page.getByRole("option", { name: "US Letter", exact: true }).click();
  await editor.getByRole("button", { name: "Review", exact: true }).click();
  await editor
    .getByRole("textbox", { name: "Job description" })
    .fill("Research and astrophysics");
  await editor.getByText("Matching words", { exact: true }).waitFor();
  assert.match(await editor.locator("dl").innerText(), /research[\s\S]*astrophysics/);
  await editor.getByRole("button", { name: "Sections", exact: true }).click();
  const heading = editor.getByRole("button", { name: "Projects", exact: true });
  await heading
    .locator("../..")
    .getByRole("button", { name: "Hide", exact: true })
    .click();
  assert.equal(
    await canvas
      .getByRole("textbox", { name: "Section heading" })
      .filter({ hasText: "Projects" })
      .count(),
    0
  );
  await heading
    .locator("../..")
    .getByRole("button", { name: "Show", exact: true })
    .click();

  await editor.getByRole("button", { name: "Back to templates", exact: true }).click();
  await leave.getByRole("button", { name: "Save and return", exact: true }).click();
  await resume.getByRole("button", { name: "Continue editing", exact: true }).waitFor();
  await page.reload({ waitUntil: "networkidle" });
  await resume.getByRole("button", { name: "Continue editing", exact: true }).click();
  await editor.getByText("Saved on this device", { exact: true }).waitFor();
  const library = await page.evaluate(
    (key) => JSON.parse(localStorage.getItem(key)),
    libraryKey
  );
  assert.equal(library[0].profile.name, "Kaizan Mahadipta 明日 作品");
  assert.equal(library[0].design.paper, "letter");
  await page.screenshot({ path: join(output, "editor.png"), caret: "initial" });

  await editor.getByRole("button", { name: "Export CV", exact: true }).click();
  const exportDialog = page.getByRole("dialog", { name: "Export CV", exact: true });
  const [word] = await Promise.all([
    page.waitForEvent("download"),
    exportDialog.getByRole("button", { name: "Download Word" }).click(),
  ]);
  const docx = join(output, "cv-studio.docx");
  await word.saveAs(docx);
  const xml = new TextDecoder().decode(
    unzipSync(await readFile(docx))["word/document.xml"]
  );
  assert.match(xml, /Kaizan Mahadipta 明日 作品/);
  assert.match(xml, /Research, accessibility/);
  assert.match(xml, /Community Survey Dashboard/);
  assert.match(xml, /Portfolio/);
  assert.match(xml, /Added a keyboard-friendly filter/);
  assert.doesNotMatch(xml, /More actions|Back to templates/);
  await page.keyboard.press("Escape");
  await editor.getByRole("button", { name: "Back to templates" }).click();
  await page.getByRole("heading", { name: "My CVs" }).waitFor();
  await page.getByRole("button", { name: "Duplicate", exact: true }).click();
  assert.equal(await page.getByRole("button", { name: "Open", exact: true }).count(), 2);

  const backupFixture = structuredClone(library[0]);
  backupFixture.title = "Imported backup";
  backupFixture.sections.find(({ kind }) => kind === "summary").entries[0].body =
    '<p><strong>Imported summary</strong><img src="https://example.invalid/private.png"><a href="javascript:alert(1)">Unsafe link stripped</a></p>';
  await page.locator('input[type=file][accept^=".json"]').setInputFiles({
    name: "resume.json",
    mimeType: "application/json",
    buffer: Buffer.from(JSON.stringify(backupFixture)),
  });
  await editor
    .getByText("Imported summary", { exact: true })
    .filter({ visible: true })
    .waitFor();
  assert.equal(
    await editor.locator('a[href^="javascript:"], img[src*="example.invalid"]').count(),
    0
  );
  await editor.getByRole("button", { name: "Export CV", exact: true }).click();
  const backupExport = page.getByRole("dialog", { name: "Export CV", exact: true });
  const [json] = await Promise.all([
    page.waitForEvent("download"),
    backupExport.getByRole("button", { name: "Download JSON backup" }).click(),
  ]);
  const backupJson = JSON.parse(await readFile(await json.path(), "utf8"));
  assert.equal(backupJson.version, 2);
  assert.doesNotMatch(JSON.stringify(backupJson), /example\.invalid|javascript:/);
  await page.keyboard.press("Escape");

  const mobile = await setup({
    width: 390,
    height: 844,
    mobile: true,
    locale: "id",
    theme: "dark",
  });
  await mobile.page.goto(route, { waitUntil: "networkidle" });
  assert.equal(
    await mobile.page.evaluate(() => document.documentElement.scrollWidth),
    390
  );
  await mobile.page
    .getByRole("button", { name: "Pratinjau Modern", exact: true })
    .click();
  await mobile.page
    .getByRole("dialog", { name: "Modern", exact: true })
    .getByRole("button", { name: "Mulai dengan contoh", exact: true })
    .click();
  const phone = mobile.page.getByRole("dialog", { name: "CV Studio", exact: true });
  await phone
    .getByRole("textbox", { name: "Nama lengkap", exact: true })
    .fill("Ayu Pratama");
  await phone.getByRole("textbox", { name: "Nama lengkap", exact: true }).press("Enter");
  await phone
    .getByRole("navigation", { name: "CV Studio", exact: true })
    .filter({ visible: true })
    .getByRole("button", { name: "Desain", exact: true })
    .click();
  await phone.getByRole("combobox", { name: "Ukuran halaman", exact: true }).waitFor();
  await mobile.page.keyboard.press("Escape");
  const mobilePaper = phone.locator("[data-cv-page] > .cv-page").first();
  assert.ok((await mobilePaper.boundingBox()).width > 300);
  await mobile.page.screenshot({ path: join(output, "mobile.png"), caret: "initial" });
  assert.deepEqual(mobile.errors, []);
  assert.deepEqual(mobile.external, []);

  const legacy = await setup();
  await legacy.page.addInitScript(
    ({ key }) => {
      if (
        localStorage.getItem(key) ||
        localStorage.getItem("ramupod.cvStudio.documents.v2")
      )
        return;
      localStorage.setItem(
        key,
        JSON.stringify({
          version: 1,
          language: "id",
          profile: {
            name: "Nara Legacy",
            headline: "Analis",
            email: "nara@example.com",
            phone: "",
            location: "",
            website: "",
          },
          summary: "Pengalaman riset.",
          entries: {
            experience: [],
            education: [
              {
                id: "edu",
                title: "S1",
                organization: "Kampus",
                period: "2025",
                details: "Lulus.",
              },
            ],
            projects: [],
            certifications: [],
          },
          text: { skills: "SQL", languages: "Indonesia" },
        })
      );
    },
    { key: legacyKey }
  );
  await legacy.page.goto(route, { waitUntil: "networkidle" });
  await legacy.page
    .getByRole("region", { name: "My CVs" })
    .getByRole("heading", { name: "Nara Legacy" })
    .waitFor();
  await legacy.page.getByRole("button", { name: "Open", exact: true }).click();
  await legacy.page
    .getByRole("dialog", { name: "CV Studio", exact: true })
    .getByText("Ringkasan profesional", { exact: true })
    .first()
    .waitFor();
  assert.equal(
    await legacy.page.evaluate((key) => localStorage.getItem(key), legacyKey),
    null
  );
  assert.deepEqual(legacy.errors, []);

  const long = await setup();
  const fixture = structuredClone(library[0]);
  fixture.title = "Senior engineering CV";
  fixture.profile.name = "Senior Engineering Portfolio with Long Multilingual Name 東京";
  fixture.profile.website = "https://example.com/" + "long-url-segment-".repeat(25);
  fixture.template = "essential";
  fixture.sections.find((section) => section.kind === "experience").entries = Array.from(
    { length: 12 },
    (_, index) => ({
      id: "role-" + index,
      title: "Engineering leader " + (index + 1),
      organization: "Research and systems team",
      period: "2016–2026",
      body: "<p>Coordinated cross-functional engineering teams and led accessible documentation initiatives.</p><ul><li>Improved deployment practices with product and platform teams.</li><li>Documented public interfaces and operational handoffs.</li></ul>",
    })
  );
  await long.page.addInitScript(
    ({ key, fixture }) => localStorage.setItem(key, JSON.stringify([fixture])),
    { key: libraryKey, fixture }
  );
  await long.page.goto(route, { waitUntil: "networkidle" });
  await long.page.getByRole("button", { name: "Open", exact: true }).click();
  const longEditor = long.page.getByRole("dialog", { name: "CV Studio", exact: true });
  await longEditor.getByRole("button", { name: "Export CV", exact: true }).click();
  const longExport = long.page.getByRole("dialog", { name: "Export CV", exact: true });
  const exportPages = longExport.locator(".cv-export > [data-cv-page]");
  await exportPages.nth(2).waitFor({ state: "attached" });
  const count = await exportPages.count();
  assert.equal(count, 3);
  await long.page.evaluate(() => {
    const append = document.body.appendChild.bind(document.body);
    document.body.appendChild = (node) => {
      const result = append(node);
      if (node instanceof HTMLIFrameElement) {
        node.contentWindow.focus = () => {};
        node.contentWindow.print = () => {
          window.cvPrint = node.contentDocument.documentElement.outerHTML;
          node.contentWindow.dispatchEvent(new Event("afterprint"));
        };
      }
      return result;
    };
  });
  await longExport.getByRole("button", { name: "PDF / Print", exact: true }).click();
  await long.page.waitForFunction(() => Boolean(window.cvPrint));
  const print = await long.page.evaluate(() => window.cvPrint);
  assert.match(print, /Engineering leader 12/);
  assert.doesNotMatch(print, /contenteditable=|Back to templates|Local save failed/);
  const exported = await long.context.newPage();
  await exported.setContent(print);
  await exported.screenshot({
    path: join(output, "export.png"),
    caret: "initial",
    clip: { x: 0, y: 0, width: 816, height: 960 },
  });
  const pdf = await exported.pdf({
    preferCSSPageSize: true,
    printBackground: true,
    path: join(output, "cv-studio.pdf"),
  });
  const parsed = await PDFDocument.load(pdf);
  assert.equal(parsed.getPageCount(), count);
  assert.ok(parsed.getPage(0).node.Resources().has(PDFName.of("Font")));
  const task = getDocument({ data: new Uint8Array(pdf), useSystemFonts: true });
  try {
    const pdfDoc = await task.promise;
    const extracted = [];
    for (let index = 1; index <= pdfDoc.numPages; index++) {
      const text = await (await pdfDoc.getPage(index)).getTextContent();
      extracted.push(text.items.map((item) => ("str" in item ? item.str : "")).join(" "));
    }
    const documentText = extracted.join("\n");
    assert.match(documentText, /Engineering leader 12/);
    assert.match(documentText, /東京/);
    assert.doesNotMatch(documentText, /Back to templates|More actions/);
  } finally {
    await task.destroy();
  }
  const oversized = await setup();
  const largeParagraph = {
    ...fixture,
    title: "Long paragraph check",
    sections: [
      {
        id: "long",
        kind: "summary",
        title: "",
        hidden: false,
        entries: [
          {
            id: "only",
            title: "",
            organization: "",
            period: "",
            body: `<p><strong>Start of paragraph.</strong> ${"Measured printable text wraps without losing the original content. ".repeat(155)} Ending marker.</p>`,
          },
        ],
      },
    ],
  };
  await oversized.page.addInitScript(
    ({ key, doc }) => localStorage.setItem(key, JSON.stringify([doc])),
    { key: libraryKey, doc: largeParagraph }
  );
  await oversized.page.goto(route, { waitUntil: "networkidle" });
  await oversized.page.getByRole("button", { name: "Open", exact: true }).click();
  const oversizedEditor = oversized.page.getByRole("dialog", {
    name: "CV Studio",
    exact: true,
  });
  await oversizedEditor.getByRole("button", { name: "Export CV", exact: true }).click();
  const overflowPages = oversized.page
    .getByRole("dialog", { name: "Export CV", exact: true })
    .locator(".cv-export > [data-cv-page]");
  await overflowPages.nth(2).waitFor({ state: "attached" });
  const overflowText = (await overflowPages.allTextContents()).join(" ");
  assert.match(overflowText, /Ending marker/);
  assert.equal((overflowText.match(/Measured printable text/g) ?? []).length, 155);
  assert.deepEqual(oversized.errors, []);
  assert.deepEqual(long.errors, []);
  assert.deepEqual(errors, []);
  assert.deepEqual(external, []);
  console.log(
    `CV Studio checks passed. ${count} selectable-text pages printed. Artifacts: ${output}`
  );
} finally {
  await browser.close();
}
