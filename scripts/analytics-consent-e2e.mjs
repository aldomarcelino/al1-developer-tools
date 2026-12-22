import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { fileURLToPath, pathToFileURL } from "node:url";

const { chromium } = await import(
  process.env.QA_PLAYWRIGHT_PATH
    ? pathToFileURL(process.env.QA_PLAYWRIGHT_PATH).href
    : "playwright"
);
const origin = new URL(process.env.QA_ANALYTICS_ORIGIN ?? "http://127.0.0.1:8787").origin;
const measurementId = "G-RAMUPODTEST";
const browser = await chromium.launch({
  executablePath: process.env.QA_CHROMIUM_EXECUTABLE,
});
const googleTag = `
  const commands = window.dataLayer;
  function collect(command) {
    if (command[0] !== "event" || window["ga-disable-${measurementId}"]) return;
    fetch("https://www.google-analytics.com/g/collect", {
      method: "POST",
      body: JSON.stringify([command[1], command[2]]),
    }).catch(() => {});
  }
  commands.forEach(collect);
  commands.push = function (...events) {
    events.forEach(collect);
    return Array.prototype.push.apply(this, events);
  };
`;

async function setup() {
  const context = await browser.newContext();
  const requests = [];
  const events = [];
  await context.addCookies([{ url: origin, name: "ramupod-locale", value: "en" }]);
  // Fulfill every Google request locally. Tests never send data to the real GA property.
  await context.route(
    /https:\/\/([^/]+\.)?(googletagmanager\.com|google-analytics\.com|google\.com)\//,
    async (route) => {
      const request = route.request();
      requests.push(request.url());
      if (
        request.url() === `https://www.googletagmanager.com/gtag/js?id=${measurementId}`
      ) {
        await route.fulfill({ contentType: "text/javascript", body: googleTag });
      } else if (request.url() === "https://www.google-analytics.com/g/collect") {
        events.push(JSON.parse(request.postData()));
        await route.fulfill({
          status: 204,
          headers: { "access-control-allow-origin": origin },
        });
      } else {
        await route.abort();
      }
    }
  );
  return { context, requests, events };
}

const button = (page, name) => page.getByRole("button", { name, exact: true });
const pauseForRequests = (page) => page.waitForTimeout(150);
const commands = (page) =>
  page.evaluate(() => (window.dataLayer ?? []).map((entry) => Array.from(entry)));

async function visit(page, path) {
  const response = await page.goto(origin + path);
  assert.equal(response?.status(), 200, path);
  return response;
}

async function expectUses(page, slug) {
  await page.waitForFunction(
    (id) =>
      window.dataLayer?.some(
        (item) => item[1] === "tool_used" && item[2]?.tool_id === id
      ),
    slug
  );
  const entries = await commands(page);
  assert.deepEqual(
    entries.filter((c) => c[1] === "tool_used" && c[2]?.tool_id === slug),
    [["event", "tool_used", { tool_id: slug, tool_language: "en" }]]
  );
}

try {
  {
    const { context, requests } = await setup();
    try {
      const page = await context.newPage();
      await page.setViewportSize({ width: 320, height: 568 });
      await visit(page, "/tools/timer");
      const banner = page.getByRole("region", { name: "Optional analytics" });
      assert.ok(
        await banner.getByRole("checkbox", { name: /Google Analytics/ }).isChecked()
      );
      const close = button(banner, "Close and decline analytics");
      const save = button(banner, "Save");
      const bounds = await banner.boundingBox();
      const x = await close.boundingBox();
      const submit = await save.boundingBox();
      assert.ok(bounds.x >= 0 && bounds.x + bounds.width <= 320);
      assert.ok(x.x > bounds.x + bounds.width / 2 && x.y < submit.y);
      assert.ok(submit.x > bounds.x + bounds.width / 2);
      await close.click();
      await banner.waitFor({ state: "hidden" });
      await page.reload();
      assert.equal(
        await page.evaluate(() => localStorage.getItem("ramupod-analytics-consent")),
        "denied"
      );
      assert.deepEqual(requests, []);
    } finally {
      await context.close();
    }
  }
  {
    const { context, requests } = await setup();
    try {
      const page = await context.newPage();
      await visit(page, "/tools/timer?utm_source=private-query");
      const banner = page.getByRole("region", { name: "Optional analytics" });
      await banner.getByRole("checkbox", { name: /Google Analytics/ }).uncheck();
      await button(banner, "Save").click();
      await button(page, "Start").click();
      await button(page, "Pause").waitFor();
      await pauseForRequests(page);
      assert.deepEqual(requests, [], "declining and using a tool do not contact Google");

      await visit(page, "/settings");
      const settings = page.locator("#analytics");
      await settings
        .getByRole("button", { name: "Decline analytics", pressed: true })
        .waitFor();
      assert.equal(await button(page, "Allow analytics").count(), 1);
      assert.deepEqual(await commands(page), []);
      assert.deepEqual(requests, [], "the decline persists across a full navigation");
    } finally {
      await context.close();
    }
  }

  {
    const { context, requests, events } = await setup();
    try {
      const page = await context.newPage();
      const response = await visit(
        page,
        "/tools/pomodoro?utm_source=private-query#private-fragment"
      );
      assert.ok(!(await response.text()).includes("googletagmanager.com/gtag/js"));
      const banner = page.getByRole("region", { name: "Optional analytics" });
      assert.ok(
        await banner.getByRole("checkbox", { name: /Google Analytics/ }).isChecked()
      );
      await button(page, "Start Focus").click();
      await button(page, "Pause").waitFor();
      assert.deepEqual(
        requests,
        [],
        "using the app before consent does not contact Google"
      );

      await button(banner, "Save").click();
      await page.waitForFunction(() =>
        window.dataLayer?.some((c) => c[1] === "page_view")
      );
      const initial = await commands(page);
      assert.equal(initial[0][0], "consent");
      assert.equal(initial[0][1], "default");
      assert.equal(initial[0][2].analytics_storage, "denied");
      assert.equal(initial[1][1], "update");
      assert.deepEqual(initial[1][2], {
        analytics_storage: "granted",
        ad_storage: "denied",
        ad_user_data: "denied",
        ad_personalization: "denied",
      });
      assert.equal(
        initial.find((entry) => entry[0] === "config")[2].send_page_view,
        false
      );
      assert.deepEqual(
        initial
          .filter((entry) => entry[1] === "page_view")
          .map((entry) => entry[2].page_location),
        [origin + "/tools/pomodoro"]
      );
      assert.ok(
        initial.every((entry) => entry[1] !== "tool_used"),
        "pre-consent usage is not replayed"
      );
      await page.waitForFunction(
        () => document.querySelector('script[src*="googletagmanager"]')?.nonce
      );
      assert.ok(requests.every((url) => !url.includes("private-query")));

      await button(page, "Pause").click();
      await button(page, "Reset").click();
      await button(page, "Start Focus").click();
      await expectUses(page, "pomodoro");
      await button(page, "Pause").click();

      const timeNav = page.getByRole("navigation", { name: "Time tools navigation" });
      await timeNav.getByRole("link", { name: "Stopwatch" }).click();
      await page.waitForURL("**/tools/stopwatch");
      await button(page, "Start").click();
      await expectUses(page, "stopwatch");
      await button(page, "Pause").click();
      await button(page, "Resume").click();
      await expectUses(page, "stopwatch");
      await button(page, "Pause").click();

      await timeNav.getByRole("link", { name: "Timer", exact: true }).click();
      await page.waitForURL("**/tools/timer");
      await button(page, "Start").click();
      await expectUses(page, "timer");

      await visit(page, "/tools/exif-viewer-remover");
      await page.waitForFunction(() =>
        window.dataLayer?.some((c) => c[1] === "page_view")
      );
      const fixture = fileURLToPath(
        new URL("./fixtures/image-metadata/plain.jpg", import.meta.url)
      );
      const [picker] = await Promise.all([
        page.waitForEvent("filechooser"),
        button(page, "Choose images").click(),
      ]);
      await picker.setFiles({
        name: "private-file.jpg",
        mimeType: "image/jpeg",
        buffer: await readFile(fixture),
      });
      await expectUses(page, "exif-viewer-remover");
      assert.ok(!JSON.stringify(await commands(page)).includes("private-file.jpg"));
      assert.ok(
        events.some(([name]) => name === "page_view"),
        "the stub received a page view after consent"
      );

      const preferences = await context.newPage();
      await visit(preferences, "/settings");
      await preferences
        .locator("#analytics")
        .getByRole("button", { name: "Allow analytics", pressed: true })
        .waitFor();
      await preferences
        .locator("#analytics")
        .getByRole("button", { name: "Decline analytics" })
        .click();
      await page.waitForFunction(
        (id) => window[`ga-disable-${id}`] === true,
        measurementId
      );
      assert.equal((await commands(page)).at(-1)[2].analytics_storage, "denied");
      await pauseForRequests(page);

      const requestCount = requests.length;
      await visit(page, "/tools/stopwatch");
      assert.equal(
        await page.getByRole("checkbox", { name: /Google Analytics/ }).count(),
        0
      );
      await pauseForRequests(page);
      assert.equal(
        requests.length,
        requestCount,
        "withdrawal persists and blocks Google after reload"
      );
    } finally {
      await context.close();
    }
  }

  console.log(
    "Analytics checks passed: opt-in, decline, cross-tab withdrawal, sanitized URLs, and four tool events."
  );
} finally {
  await browser.close();
}
