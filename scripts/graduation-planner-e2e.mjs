import assert from "node:assert/strict";
import { mkdir, readFile } from "node:fs/promises";
import { join } from "node:path";
import { pathToFileURL } from "node:url";
import { buildRoadmap, defaults } from "../features/graduation-planner/plan.ts";

const { chromium } = await import(
  process.env.QA_PLAYWRIGHT_PATH
    ? pathToFileURL(process.env.QA_PLAYWRIGHT_PATH).href
    : "playwright"
);
const origin = process.env.QA_PLANNER_ORIGIN ?? "http://localhost:43187";
const output = process.env.QA_PLANNER_ARTIFACTS ?? "/tmp/ramupod-graduation-planner";
const axe = process.env.QA_AXE_PATH
  ? await readFile(process.env.QA_AXE_PATH, "utf8")
  : null;
const date = "2026-12-07";
const dateIn = (day) => `2026-12-${String(day).padStart(2, "0")}`;
const storageKey = "ramupod:graduation-planner:v1";
const plan = (config = {}, edits = {}) => ({
  version: 1,
  scenario: "fast",
  config: { ...defaults(date, true), ...config },
  edits,
});

await mkdir(output, { recursive: true });
const browser = await chromium.launch({
  headless: true,
  executablePath: process.env.QA_CHROMIUM_EXECUTABLE,
});
try {
  async function open(width, { locale = "en", theme = "light", seed } = {}) {
    const page = await browser.newPage({
      viewport: { width, height: 880 },
      reducedMotion: "reduce",
      timezoneId: "Asia/Jakarta",
    });
    const errors = [];
    page.on("pageerror", (error) => errors.push(error.message));
    page.assertClean = () => assert.deepEqual(errors, []);
    await page.clock.setFixedTime(new Date(date + "T12:00:00+07:00"));
    await page
      .context()
      .addCookies([{ name: "ramupod-locale", value: locale, url: origin }]);
    await page.addInitScript(
      ({ locale, theme, seed, storageKey }) => {
        localStorage.setItem("ramupod-locale", locale);
        localStorage.setItem("al1-theme", theme);
        if (seed && !localStorage.getItem(storageKey))
          localStorage.setItem(storageKey, JSON.stringify(seed));
      },
      { locale, theme, seed, storageKey }
    );
    await page.route("**/*", (route) =>
      new URL(route.request().url()).origin === origin ? route.continue() : route.abort()
    );
    const response = await page.goto(origin + "/tools/graduation-thesis-planner");
    assert.equal(response?.status(), 200);
    await page.locator(".workspace-page h1").waitFor();
    return page;
  }

  async function checkLayout(page, graph = false) {
    if (graph)
      await page.locator("svg path[data-kind]").first().waitFor({ state: "attached" });
    const problems = await page.evaluate((graph) => {
      const issues = [];
      if (document.documentElement.scrollWidth > innerWidth) issues.push("page overflow");
      const visible = (element) => Boolean(element.getClientRects().length);
      const buttons = [...document.querySelectorAll(".workspace-page button")].filter(
        visible
      );
      for (const button of buttons) {
        if (button.scrollWidth - button.clientWidth > 3)
          issues.push("clipped button: " + button.innerText);
      }
      if (!graph) return issues;
      const svg = document.querySelector("svg:has(path[data-kind])");
      const frame = svg.getBoundingClientRect();
      const boxes = [...document.querySelectorAll("[data-node]")].map((node) =>
        node.getBoundingClientRect()
      );
      for (const [index, box] of boxes.entries()) {
        if (
          boxes
            .slice(index + 1)
            .some(
              (other) =>
                box.top < other.bottom &&
                box.bottom > other.top &&
                box.left < other.right &&
                box.right > other.left
            )
        )
          issues.push("overlapping nodes");
      }
      for (const edge of svg.querySelectorAll("path")) {
        let x, y;
        for (const part of edge
          .getAttribute("d")
          .matchAll(/([MVH])(-?\d+)(?: (-?\d+))?/g)) {
          const [, type, a, b] = part;
          if (type === "M") {
            x = Number(a) + frame.left;
            y = Number(b) + frame.top;
            continue;
          }
          const strike =
            type === "V"
              ? boxes.some(
                  (box) =>
                    x > box.left + 2 &&
                    x < box.right - 2 &&
                    Math.min(y, Number(a) + frame.top) < box.bottom - 2 &&
                    Math.max(y, Number(a) + frame.top) > box.top + 2
                )
              : boxes.some(
                  (box) =>
                    y > box.top + 2 &&
                    y < box.bottom - 2 &&
                    Math.min(x, Number(a) + frame.left) < box.right - 2 &&
                    Math.max(x, Number(a) + frame.left) > box.left + 2
                );
          if (strike) issues.push("connector overlaps a node: " + edge.getAttribute("d"));
          if (type === "V") y = Number(a) + frame.top;
          else x = Number(a) + frame.left;
        }
      }
      return issues;
    }, graph);
    assert.deepEqual(problems, []);
    page.assertClean();
  }

  async function screenshot(page, name, fullPage = false) {
    await page.evaluate(() => document.fonts.ready);
    await page.screenshot({
      path: join(output, name + ".png"),
      animations: "disabled",
      fullPage,
    });
  }

  async function audit(page, label) {
    if (!axe) return;
    await page.evaluate(axe);
    const violations = await page.evaluate(async () => {
      const result = await window.axe.run(".workspace-page", {
        runOnly: ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"],
      });
      return result.violations.map(({ id, nodes }) => ({
        id,
        targets: nodes.map(({ target }) => target),
      }));
    });
    assert.deepEqual(violations, [], label);
    console.log("axe WCAG A/AA passed:", label);
  }

  async function choose(page, field, option) {
    await page.getByRole("combobox", { name: field, exact: true }).click();
    await page.getByRole("option", { name: option, exact: true }).click();
  }

  const first = await open(360, { locale: "id" });
  const generate = first.getByRole("button", { name: "Buat Roadmap Kelulusan" });
  await generate.waitFor();
  assert.match(
    await first.getByRole("combobox", { name: "Jenjang pendidikan" }).innerText(),
    /S1 · Sarjana/
  );
  await first
    .getByRole("heading", { name: "How to use Graduation & Thesis Planner" })
    .waitFor();
  assert.deepEqual(
    await first
      .locator(".workspace-page, .tool-context")
      .evaluateAll((elements) =>
        elements.map((element) => [
          element.getBoundingClientRect().left,
          element.getBoundingClientRect().width,
        ])
      ),
    [
      [0, 360],
      [0, 360],
    ]
  );
  assert.equal(await first.locator("[data-node]").count(), 0);
  await checkLayout(first);
  await audit(first, "Indonesian setup");
  assert.ok(
    (await generate.boundingBox()).y + (await generate.boundingBox()).height <= 880
  );
  await screenshot(first, "01-360-first-visit-id");
  await first.getByLabel("SKS selesai", { exact: true }).fill("145");
  await generate.click();
  await first.getByRole("alert").filter({ hasText: "Masukkan SKS" }).waitFor();
  await first.getByRole("button", { name: "Coba Contoh" }).click();
  await first.getByText("96 / 144 SKS").waitFor();
  await first.getByRole("tab", { name: "Ringkasan" }).focus();
  await first.keyboard.press("ArrowRight");
  assert.equal(
    await first.getByRole("tab", { name: "Roadmap" }).getAttribute("aria-selected"),
    "true"
  );
  await first.locator('[data-node="topic"] button').focus();
  await first.keyboard.press("Enter");
  await first
    .getByRole("dialog")
    .getByRole("heading", { name: "Cari topik penelitian" })
    .waitFor();
  await first.keyboard.press("Escape");
  assert.equal(
    await first
      .locator('[data-node="topic"] button')
      .evaluate((button) => button === document.activeElement),
    true
  );
  await checkLayout(first, true);
  await first.close();

  const desktop = await open(1440, { seed: plan() });
  await desktop.getByText("96 / 144 credits").waitFor();
  await checkLayout(desktop);
  await audit(desktop, "light overview");
  await screenshot(desktop, "02-1440-overview-light");
  assert.deepEqual(
    await desktop
      .locator(".workspace-page, .tool-context")
      .evaluateAll((elements) =>
        elements.map((element) => [
          element.getBoundingClientRect().left,
          getComputedStyle(element).paddingLeft,
        ])
      ),
    [
      [20, "60px"],
      [20, "60px"],
    ]
  );
  await desktop
    .locator(".tool-context")
    .screenshot({ path: join(output, "15-1440-related-tools.png") });
  await desktop.getByRole("button", { name: "Lighter path" }).click();
  await desktop.getByText("12/24 credits", { exact: true }).waitFor();
  await desktop.getByRole("button", { name: "Milestone details" }).click();
  await desktop
    .getByRole("dialog")
    .getByRole("heading", { name: "Explore research topics" })
    .waitFor();
  await desktop.getByRole("button", { name: "Mark started" }).click();
  await desktop.getByRole("dialog").getByText("In progress", { exact: true }).waitFor();
  const detail = desktop.getByRole("dialog", { name: "Explore research topics" });
  await detail.getByRole("button", { name: "Choose start date" }).click();
  const calendar = detail.getByRole("dialog", { name: "Choose start date" });
  await calendar.getByRole("button", { name: "December 9, 2026" }).click();
  assert.equal(
    await detail.getByLabel("Start date", { exact: true }).inputValue(),
    dateIn(9)
  );
  await detail.getByRole("button", { name: "Choose end date" }).click();
  await desktop.keyboard.press("Escape");
  await detail.waitFor();
  await desktop
    .getByRole("dialog")
    .getByLabel("End date", { exact: true })
    .fill(dateIn(8));
  await desktop.getByRole("button", { name: "Save changes" }).click();
  await desktop.getByRole("dialog").getByRole("alert").waitFor();
  await desktop
    .getByRole("dialog")
    .getByLabel("End date", { exact: true })
    .fill(dateIn(13));
  await desktop.getByLabel("Notes", { exact: true }).fill("Check with the supervisor.");
  await desktop.getByRole("button", { name: "Save changes" }).click();
  await desktop.getByRole("button", { name: "Mark complete" }).click();
  await desktop.getByRole("button", { name: "Close details" }).click();
  await desktop.getByRole("tab", { name: "Timeline" }).click();
  const topic = desktop.getByRole("button", { name: /Explore research topics/ });
  await topic.getByText("Dates locked").waitFor();
  await topic.click();
  assert.equal(
    await desktop.getByLabel("Notes", { exact: true }).inputValue(),
    "Check with the supervisor."
  );
  assert.equal(
    await desktop
      .getByRole("dialog")
      .getByLabel("Start date", { exact: true })
      .inputValue(),
    dateIn(9)
  );
  await desktop.getByRole("button", { name: "Close details" }).click();
  await choose(desktop, "Credit scenario", "Faster path");
  await topic.getByText("Dates locked").waitFor();
  await audit(desktop, "timeline");
  await screenshot(desktop, "03-1440-timeline-light");
  await desktop.reload();
  await desktop.getByRole("tab", { name: "Roadmap" }).click();
  await desktop.locator('[data-node="topic"] button').getByText("Completed").waitFor();
  await desktop.getByRole("button", { name: "Collapse semesters" }).click();
  assert.equal(await desktop.locator('[data-node="topic"]').count(), 0);
  await desktop.getByRole("button", { name: "Expand semesters" }).click();
  await desktop.getByRole("button", { name: "Incomplete only" }).click();
  assert.equal(await desktop.locator('[data-node="topic"]').count(), 0);
  await desktop.getByRole("button", { name: "Incomplete only" }).click();
  await desktop.getByRole("button", { name: "List view" }).click();
  await desktop
    .getByRole("tabpanel", { name: "Roadmap" })
    .getByRole("list")
    .first()
    .waitFor();
  await desktop.getByRole("button", { name: "Graph view" }).click();
  await checkLayout(desktop, true);
  await audit(desktop, "desktop graph");
  await screenshot(desktop, "04-1440-traditional-graph", true);
  await desktop.close();

  const complex = await open(768, {
    seed: plan({
      target: 6,
      overrides: [{ semester: 6, limit: 9 }],
      requirements: [
        {
          id: "course-method",
          title: "Research methodology and academic writing",
          gate: "registration",
        },
        {
          id: "course-ethics",
          title: "Research ethics committee approval",
          gate: "collection",
        },
        { id: "course-kkn", title: "Fieldwork and community service", gate: "defense" },
      ],
    }),
  });
  await complex.getByText("39 credits short at the target semester 6.").first().waitFor();
  await screenshot(complex, "05-768-impossible-target");
  await complex.getByRole("tab", { name: "Roadmap" }).click();
  await checkLayout(complex, true);
  await screenshot(complex, "06-768-complex-roadmap");
  await complex.locator('[data-node="registration"] button').click();
  await complex
    .getByRole("dialog")
    .getByRole("heading", { name: "Blocking requirements" })
    .waitFor();
  await complex.getByRole("button", { name: "Mark complete" }).click();
  await complex
    .getByText("Completion recorded with unresolved prerequisites.")
    .last()
    .waitFor();
  await complex
    .getByRole("dialog")
    .getByRole("button", { name: "Registration credit minimum" })
    .first()
    .click();
  await complex
    .getByRole("dialog")
    .getByText(/Required 120 credits/)
    .waitFor();
  await audit(complex, "blocker detail");
  await complex.getByRole("button", { name: "Close details" }).click();
  await complex.close();

  const mobile = await open(390, {
    locale: "id",
    theme: "dark",
    seed: plan({ completed: 144 }),
  });
  await mobile.getByText("Total SKS terpenuhi").first().waitFor();
  await checkLayout(mobile);
  await screenshot(mobile, "07-390-all-credits-dark-id");
  await mobile.getByRole("tab", { name: "Roadmap" }).click();
  await checkLayout(mobile, true);
  await mobile.locator('[data-node="literature"] button').scrollIntoViewIfNeeded();
  await screenshot(mobile, "11-390-mobile-roadmap-dark-id");
  await mobile.locator('[data-node="literature"] button').click();
  const sheet = mobile.getByRole("dialog");
  await sheet.waitFor();
  const bounds = await sheet.boundingBox();
  assert.ok(bounds.width >= 389 && bounds.y + bounds.height >= 879);
  await audit(mobile, "mobile dark bottom sheet");
  await screenshot(mobile, "08-390-mobile-detail-dark-id");
  await sheet.getByRole("button", { name: "Pilih tanggal mulai" }).click();
  const mobileCalendar = sheet.getByRole("dialog", { name: "Pilih tanggal mulai" });
  await mobileCalendar.getByRole("button", { name: "Hari ini" }).waitFor();
  const calendarBounds = await mobileCalendar.boundingBox();
  assert.ok(calendarBounds.x >= 0 && calendarBounds.x + calendarBounds.width <= 390);
  await screenshot(mobile, "16-390-calendar-dark-id");
  await mobileCalendar.getByRole("button", { name: "Hari ini" }).click();
  assert.equal(
    await sheet.getByLabel("Tanggal mulai", { exact: true }).inputValue(),
    date
  );
  await mobile.close();

  const journal = await open(1024, { theme: "dark", seed: plan() });
  await journal.getByRole("button", { name: "Academic setup" }).click();
  await journal.getByText("Academic rules & schedule").click();
  await choose(journal, "Thesis pathway", "Journal-based thesis");
  await journal.getByLabel("Article acceptance required for academic clearance").check();
  await journal.getByRole("button", { name: "Update plan" }).click();
  await journal.getByRole("dialog").getByRole("button", { name: "Update plan" }).click();
  await journal.getByRole("tab", { name: "Roadmap" }).click();
  await journal.locator('[data-node="publication"]').waitFor();
  assert.equal(await journal.locator('[data-node="defense"]').count(), 0);
  await checkLayout(journal, true);
  await audit(journal, "dark journal graph");
  await screenshot(journal, "09-1024-journal-dark", true);
  await journal.close();

  const large = await open(360, {
    seed: plan({
      pathway: "custom",
      minimum: null,
      custom: Array.from({ length: 55 }, (_, i) => ({
        id: "task-" + i,
        title:
          "A long custom milestone title for an interdisciplinary research project " +
          (i + 1),
        days: 3,
        prerequisites: i < 4 ? [] : ["task-" + (i - 4), "task-" + (i - 3)],
      })),
    }),
  });
  await large.getByRole("tab", { name: "Roadmap" }).click();
  assert.equal(await large.locator('[data-node^="task-"]').count(), 55);
  await checkLayout(large, true);
  await large.locator('[data-node="task-12"] button').scrollIntoViewIfNeeded();
  await screenshot(large, "10-360-large-custom");
  await large.close();
  const finishedPlan = plan({ completed: 144, defenseTarget: date });
  const finishedTasks = buildRoadmap(finishedPlan, date).nodes.filter(
    ({ actionable }) => actionable
  );
  finishedPlan.edits = Object.fromEntries(
    finishedTasks.map(({ id }) => [id, { status: "done", completedOn: date }])
  );
  const finished = await open(768, { seed: finishedPlan });
  await finished.getByText("All applicable tasks completed.").waitFor();
  await checkLayout(finished);
  await screenshot(finished, "12-768-completed-plan");
  await finished.getByRole("tab", { name: "Timeline" }).click();
  await finished.getByText("Estimated defense falls after the target date.").waitFor();
  await finished.close();
  for (const theme of ["light", "dark"]) {
    const statusPage = await open(768, {
      theme,
      seed: plan(
        {},
        {
          topic: { status: "started" },
          literature: { status: "done", completedOn: date },
          supervisor: { status: "idle", start: dateIn(10), end: dateIn(12) },
          preparation: { start: dateIn(2), end: dateIn(3) },
        }
      ),
    });
    await statusPage.getByRole("tab", { name: "Roadmap" }).click();
    for (const status of [
      "idle",
      "planned",
      "started",
      "done",
      "blocked",
      "overdue",
      "confirm",
    ]) {
      await statusPage
        .locator(`[data-node] button[data-status="${status}"]`)
        .first()
        .waitFor();
    }
    await audit(statusPage, "semantic states in " + theme);
    await statusPage.close();
  }
  const degreePage = await open(390, { locale: "id" });
  for (const [label, title, credits] of [
    ["S2 · Magister", "Perencana Kelulusan & Tesis", "36"],
    ["S3 · Doktor", "Perencana Kelulusan & Disertasi", "42"],
    ["Profesi", "Perencana Kelulusan Profesi", "24"],
  ]) {
    await choose(degreePage, "Jenjang pendidikan", label);
    assert.equal(await degreePage.getByLabel("Total SKS wajib").inputValue(), credits);
    await degreePage.getByRole("button", { name: "Buat Roadmap Kelulusan" }).click();
    await degreePage.getByRole("heading", { name: title }).waitFor();
    if (label === "Profesi") {
      await degreePage.getByRole("tab", { name: "Roadmap" }).click();
      await degreePage
        .getByRole("button", { name: /Rencanakan praktik profesi/ })
        .waitFor();
      await checkLayout(degreePage, true);
      await screenshot(degreePage, "13-390-professional-roadmap-id");
    }
    await degreePage.getByRole("button", { name: "Hapus rencana" }).click();
    const confirmation = degreePage.getByRole("dialog", {
      name: "Hapus rencana kelulusan ini?",
    });
    await confirmation.waitFor();
    await degreePage.keyboard.press("Escape");
    await confirmation.waitFor({ state: "hidden" });
    assert.equal(
      await degreePage.evaluate((key) => localStorage.getItem(key) !== null, storageKey),
      true
    );
    await degreePage.getByRole("button", { name: "Hapus rencana" }).click();
    await confirmation.waitFor();
    await screenshot(degreePage, "14-390-delete-plan-id");
    await confirmation.getByRole("button", { name: "Hapus rencana" }).click();
    await degreePage.getByRole("button", { name: "Buat Roadmap Kelulusan" }).waitFor();
  }
  await degreePage.reload();
  await degreePage.getByRole("button", { name: "Buat Roadmap Kelulusan" }).waitFor();
  assert.equal(
    await degreePage.evaluate((key) => localStorage.getItem(key), storageKey),
    null
  );
  assert.match(
    await degreePage.getByRole("combobox", { name: "Jenjang pendidikan" }).innerText(),
    /S1 · Sarjana/
  );
  await degreePage.close();
  console.log("Planner browser checks passed at 360, 390, 768, 1024, and 1440 px.");
} finally {
  await browser.close();
}
