import assert from "node:assert/strict";
import test from "node:test";
import { tools } from "../../../config/tools.ts";
import { toolIcons } from "../../../components/cummon/tool-icons.ts";
import { toolGuides } from "../../../lib/seo/tool-guides.ts";
import { toolSeo } from "../../../lib/seo/tool-metadata.ts";
import {
  aspectDimensions,
  computeScrollStep,
  computeTimedScrollSpeed,
  mirrorTransformCss,
} from "./playback-engine.ts";
import {
  computeScriptStats,
  importSrtOrVtt,
  parseScriptLines,
} from "./script-parser.ts";
import {
  createInitialTeleprompterWorkspace,
  exportTeleprompterJson,
  parseTeleprompterBackupJson,
} from "./storage.ts";

test("word count excludes delivery cues while speaking duration includes timed pauses", () => {
  const script = `# Intro
Hello world today.

[SMILE]
[PAUSE 3s]

# Body
We build great tools.`;

  const stats = computeScriptStats(script, 120); // 2 words/sec
  // Spoken words: "Hello world today" (3) + "We build great tools" (4) = 7 words
  assert.equal(stats.wordCount, 7);
  assert.equal(stats.explicitPauseSeconds, 3);
  assert.equal(stats.sections.length, 2);
  assert.equal(stats.sections[0].title, "Intro");
  // 7 words at 120 WPM = 3.5s + 3s pause = 6.5s -> 7s
  assert.equal(stats.estimatedDurationSec, 7);

  const lines = parseScriptLines(script);
  assert.ok(lines.some((l) => l.kind === "cue" && l.pauseSeconds === 3));
});

test("SRT and VTT import strips timestamps and optionally inserts pause cues", () => {
  const srt = `1
00:00:01,000 --> 00:00:03,000
Hello everyone.

2
00:00:04,000 --> 00:00:06,000
Welcome back.`;

  const plain = importSrtOrVtt(srt, false);
  assert.equal(plain, "Hello everyone.\n\nWelcome back.");

  const withPauses = importSrtOrVtt(srt, true);
  assert.ok(withPauses.includes("[PAUSE 1s]"));
});

test("playback scroll step, timed delivery speed, mirror transform, and aspect ratios work", () => {
  const step1 = computeScrollStep({
    deltaMs: 100,
    speedPxPerSec: 60,
    currentOffset: 100,
    maxOffset: 500,
  });
  assert.equal(step1.nextOffset, 106);
  assert.equal(step1.reachedEnd, false);

  const stepEnd = computeScrollStep({
    deltaMs: 100,
    speedPxPerSec: 100,
    currentOffset: 495,
    maxOffset: 500,
  });
  assert.equal(stepEnd.nextOffset, 500);
  assert.equal(stepEnd.reachedEnd, true);

  assert.equal(computeTimedScrollSpeed(1800, 60), 30);
  assert.equal(mirrorTransformCss(false, false), undefined);
  assert.equal(mirrorTransformCss(true, false), "scale(-1, 1)");
  assert.equal(mirrorTransformCss(true, true), "scale(-1, -1)");

  assert.deepEqual(aspectDimensions("9:16"), { width: 720, height: 1280 });
  assert.deepEqual(aspectDimensions("4:5"), { width: 720, height: 900 });
});

test("teleprompter JSON backup round-trip validates schema", () => {
  const ws = createInitialTeleprompterWorkspace("en");
  const json = exportTeleprompterJson(ws);
  const restored = parseTeleprompterBackupJson(json);
  assert.equal(restored.scripts.length, 1);
  assert.throws(() => parseTeleprompterBackupJson("{}"));
});

test("teleprompter is registered with unique icon, SEO metadata, and guide without em-dashes", () => {
  const entry = tools.find((t) => t.slug === "teleprompter");
  assert.ok(entry);
  assert.equal(entry.status, "available");
  assert.ok(toolIcons[entry.icon]);

  const seo = toolSeo.teleprompter;
  assert.ok(seo.title.length > 0);
  assert.ok(!seo.title.includes("—") && !seo.description.includes("—") && !seo.note.includes("—"));

  const guide = toolGuides.teleprompter;
  assert.equal(guide.steps.length, 3);
  assert.ok(!guide.steps.some((s) => s.includes("—")));
});
