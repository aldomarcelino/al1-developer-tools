import test from "node:test";
import assert from "node:assert/strict";
import { tools } from "../../../config/tools.ts";
import { toolIcons } from "../../../components/cummon/tool-icons.ts";
import { toolSeo } from "../../../lib/seo/tool-metadata.ts";
import { toolGuides } from "../../../lib/seo/tool-guides.ts";
import {
  formatSrtTimestamp,
  parseSubtitleContent,
  parseTimestampMs,
  serializeAss,
  serializeCsv,
  serializeSrt,
  serializeVtt,
} from "./formats.ts";
import { DEFAULT_SUBTITLE_STYLE, VALIDATION_PROFILES } from "./presets.ts";
import { validateProjectBackupJson } from "./storage.ts";
import {
  applyTwoPointDrift,
  distributeTranscriptToCues,
  mergeAdjacentCues,
  removeOverlaps,
  searchAndReplaceCues,
  shiftCues,
  splitCueAtMs,
  validateSubtitleTrack,
} from "./timing-and-validation.ts";

test("required timing test: +1500ms offset shifts 00:00:02,000..00:00:05,000 to 00:00:03,500..00:00:06,500", () => {
  const srt = "1\n00:00:02,000 --> 00:00:05,000\nWelcome to Ramupod.\n";
  const parsed = parseSubtitleContent(srt, "srt");
  assert.equal(parsed.cues.length, 1);
  assert.equal(parsed.cues[0].startMs, 2000);
  assert.equal(parsed.cues[0].endMs, 5000);

  const shifted = shiftCues(parsed.cues, 1500, "all");
  assert.equal(shifted[0].startMs, 3500);
  assert.equal(shifted[0].endMs, 6500);
  assert.equal(shifted[0].endMs - shifted[0].startMs, 3000);
  assert.equal(formatSrtTimestamp(shifted[0].startMs), "00:00:03,500");
  assert.equal(formatSrtTimestamp(shifted[0].endMs), "00:00:06,500");

  const exportedSrt = serializeSrt(shifted);
  assert.ok(exportedSrt.includes("00:00:03,500 --> 00:00:06,500"));
});

test("parses BOM UTF-8, multiline cues, Unicode/Indonesian text, and serializes VTT/ASS/CSV", () => {
  const vtt = "\uFEFFWEBVTT\n\n00:00:01.250 --> 00:00:04.500\nHalo dunia! 🎬\nBaris kedua\n";
  const parsed = parseSubtitleContent(vtt, "vtt");
  assert.equal(parsed.cues.length, 1);
  assert.equal(parsed.cues[0].startMs, 1250);
  assert.ok(parsed.cues[0].text.includes("Halo dunia! 🎬\nBaris kedua"));

  const roundVtt = serializeVtt(parsed.cues);
  assert.ok(roundVtt.startsWith("WEBVTT"));
  assert.ok(roundVtt.includes("00:00:01.250 --> 00:00:04.500"));

  const ass = serializeAss(parsed.cues, DEFAULT_SUBTITLE_STYLE);
  assert.ok(ass.includes("[V4+ Styles]"));
  assert.ok(ass.includes("Dialogue: 0,0:00:01.25,0:00:04.50"));

  const assParsed = parseSubtitleContent(ass, "ass");
  assert.equal(assParsed.cues.length, 1);
  assert.equal(assParsed.cues[0].text, "Halo dunia! 🎬\nBaris kedua");

  const csv = serializeCsv(parsed.cues);
  const csvParsed = parseSubtitleContent(csv, "csv");
  assert.equal(csvParsed.cues.length, 1);
});

test("sanitizes unsafe HTML tags in imported subtitle text", () => {
  const srt = "1\n00:00:01,000 --> 00:00:03,000\nHello <script>alert(1)</script><i>world</i>\n";
  const parsed = parseSubtitleContent(srt, "srt");
  assert.equal(parsed.cues[0].text, "Hello alert(1)<i>world</i>");
});

test("two-point drift correction, split, merge, overlap removal, and search/replace work accurately", () => {
  const cues = [
    { id: "c1", startMs: 0, endMs: 3000, text: "First line here" },
    { id: "c2", startMs: 2500, endMs: 6000, text: "Second line here" },
  ];

  const noOverlap = removeOverlaps(cues, 100);
  assert.equal(noOverlap[0].endMs, 2400);

  const drifted = applyTwoPointDrift(noOverlap, 0, 0, 6000, 12000);
  assert.equal(drifted[1].endMs, 12000);

  const [s1, s2] = splitCueAtMs(drifted[1], 8000);
  assert.equal(s1.endMs, 8000);
  assert.equal(s2.startMs, 8000);

  const merged = mergeAdjacentCues([s1, s2], new Set([s1.id, s2.id]));
  assert.equal(merged.length, 1);

  const replaced = searchAndReplaceCues(merged, "Line", "Caption", {
    caseSensitive: false,
    wholeWord: true,
  });
  assert.equal(replaced.count, 1);
  assert.ok(replaced.nextCues[0].text.includes("Caption"));
});

test("transcript distribution marks cues as estimated timing and validator flags errors", () => {
  const cues = distributeTranscriptToCues("First sentence. Second sentence.", 0, 6000, 42);
  assert.equal(cues.length, 2);
  assert.equal(cues[0].isEstimatedTiming, true);

  const badCues = [
    { id: "b1", startMs: 1000, endMs: 4000, text: "A very fast line that exceeds normal reading speed easily when short" },
    { id: "b2", startMs: 3500, endMs: 5000, text: "" },
  ];
  const findings = validateSubtitleTrack(badCues, 4500, VALIDATION_PROFILES.general);
  assert.ok(findings.some((f) => f.code === "overlap"));
  assert.ok(findings.some((f) => f.code === "empty_text"));
  assert.ok(findings.some((f) => f.code === "outside_media"));
});

test("validates timestamp parser and project backup JSON", () => {
  assert.equal(parseTimestampMs("01:02:03,450"), 3723450);
  assert.equal(parseTimestampMs("invalid"), null);

  const valid = validateProjectBackupJson(
    JSON.stringify({ id: "p1", tracks: [{ id: "t1", cues: [] }] })
  );
  assert.equal(valid.id, "p1");
  assert.throws(() => validateProjectBackupJson("{bad"));
});

test("subtitle-studio is registered with unique icon, SEO metadata, and guide without em-dashes", () => {
  const tool = tools.find((entry) => entry.slug === "subtitle-studio");
  assert.ok(tool);
  assert.equal(tool.status, "available");
  assert.ok(tool.icon in toolIcons);

  const seo = toolSeo["subtitle-studio"];
  const guide = toolGuides["subtitle-studio"];
  assert.ok(seo);
  assert.ok(guide);
  for (const text of [seo.title, seo.description, seo.note, ...guide.steps, guide.example, guide.result]) {
    assert.ok(!text.includes("\u2014"), `Unexpected em-dash in: ${text}`);
  }
});
