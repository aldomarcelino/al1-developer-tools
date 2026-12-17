import assert from "node:assert/strict";
import {
  addDaysToKey,
  buildMonthGrid,
  daysInMonth,
  isLeapYear,
  isValidDateKey,
  makeDateKey,
} from "../features/journal-studio/lib/dates.ts";
import {
  buildDaySummaryMap,
  buildYearPixelsData,
  calculateStreaks,
  computeJournalInsights,
  computeOverviewStats,
} from "../features/journal-studio/lib/analytics.ts";
import {
  createVaultCredentials,
  decryptJsonPayload,
  encryptJsonPayload,
  verifyAndUnlockVault,
} from "../features/journal-studio/lib/crypto.ts";
import {
  createEmptyWorkspace,
  createMoodCheckIn,
  createNewEntry,
  mergeWorkspaceData,
  normalizeCollection,
  normalizeTags,
  normalizeTemplate,
  parseBackupEnvelope,
} from "../features/journal-studio/lib/model.ts";
import {
  countWordsAndChars,
  extractPlainText,
  richDocumentToMarkdown,
  sanitizeHtmlFragment,
  templateQuestionsToRichDocument,
} from "../features/journal-studio/lib/rich-text.ts";
import { getBuiltInTemplates } from "../features/journal-studio/lib/templates.ts";

console.log("Running Personal Journal Studio unit & security tests...");

// 1. Dates & Leap Year accuracy
assert.equal(isLeapYear(2024), true, "2024 is a leap year");
assert.equal(isLeapYear(2026), false, "2026 is not a leap year");
assert.equal(daysInMonth(2024, 2), 29, "Feb 2024 has 29 days");
assert.equal(daysInMonth(2026, 2), 28, "Feb 2026 has 28 days");
assert.equal(makeDateKey(2024, 2, 29), "2024-02-29", "Leap day valid");
assert.equal(makeDateKey(2026, 2, 29), null, "Non-leap Feb 29 invalid");
assert.equal(makeDateKey(2026, 4, 31), null, "Apr 31 invalid");
assert.equal(isValidDateKey("2026-12-17"), true);
assert.equal(isValidDateKey("2026-02-30"), false);
assert.equal(addDaysToKey("2024-02-28", 1), "2024-02-29");
assert.equal(addDaysToKey("2024-02-29", 1), "2024-03-01");

const feb2024Grid = buildMonthGrid(2024, 2, 1);
assert.equal(
  feb2024Grid.filter((c) => c.inCurrentMonth).length,
  29,
  "Feb 2024 month grid has 29 in-month days"
);

// 2. Multiple entries per day & latest mood check-in rule
const e1 = createNewEntry({
  title: "Morning coffee",
  journalDate: "2026-06-10",
  journalTime: "08:15",
  mood: "calm",
  tags: ["Morning", "#clarity", "morning"],
  isDraft: false,
});
assert.deepEqual(e1.tags, ["morning", "clarity"], "Tags deduplicated and normalized");

const e2 = createNewEntry({
  title: "Evening wrap-up",
  journalDate: "2026-06-10",
  journalTime: "21:30",
  mood: "happy",
  isDraft: false,
});
e2.updatedAt = "2026-06-10T21:30:00.000Z";
e1.updatedAt = "2026-06-10T08:15:00.000Z";

const ci1 = createMoodCheckIn({
  date: "2026-06-10",
  mood: "anxious",
  note: "Before talk",
});
ci1.updatedAt = "2026-06-10T10:00:00.000Z";
const ci2 = createMoodCheckIn({
  date: "2026-06-10",
  mood: "amazing",
  note: "Went great!",
});
ci2.updatedAt = "2026-06-10T22:00:00.000Z";

const dayMap = buildDaySummaryMap([e1, e2], [ci1, ci2]);
const june10 = dayMap.get("2026-06-10");
assert.ok(june10, "Day summary exists");
assert.equal(june10.entries.length, 2, "Multiple entries on same date preserved");
assert.equal(june10.primaryMood, "amazing", "Latest primary mood wins for the day");

// 3. Year in Pixels leap year vs regular year cell validation
const leapPixels = buildYearPixelsData(2024, dayMap, "2024-06-10");
assert.equal(leapPixels.totalValidDays, 366, "2024 Year in Pixels has 366 valid days");
assert.equal(leapPixels.months[1][28].valid, true, "Feb 29 2024 valid");
assert.equal(leapPixels.months[1][29].valid, false, "Feb 30 2024 invalid");

const regularPixels = buildYearPixelsData(2026, dayMap, "2026-06-10");
assert.equal(regularPixels.totalValidDays, 365, "2026 Year in Pixels has 365 valid days");
assert.equal(regularPixels.months[1][28].valid, false, "Feb 29 2026 invalid");
assert.equal(
  regularPixels.trackedMoodDays,
  1,
  "June 10 mood reflected in 2026 Year in Pixels"
);

// 4. Gentle Streaks (unfinished today does not break yesterday's streak)
const streakYesterday = calculateStreaks(
  ["2026-06-07", "2026-06-08", "2026-06-09"],
  "2026-06-10"
);
assert.equal(
  streakYesterday.currentStreak,
  3,
  "Active streak preserved when today is in progress"
);
assert.equal(streakYesterday.longestStreak, 3);

const streakGap = calculateStreaks(
  ["2026-06-05", "2026-06-06", "2026-06-08"],
  "2026-06-10"
);
assert.equal(streakGap.currentStreak, 0);
assert.equal(streakGap.longestStreak, 2);

// 5. Rich text, templates & XSS sanitization
const templates = getBuiltInTemplates("en");
assert.equal(templates.length, 10, "All 10 built-in journal templates present");
assert.equal(
  normalizeTemplate({ ...templates[0], icon: "sparkles" })?.icon,
  "lightbulb",
  "Legacy template icons are migrated"
);
assert.equal(
  normalizeCollection({ name: "Old collection", icon: "sparkles" })?.icon,
  "lightbulb",
  "Legacy collection icons are migrated"
);
const gratitudeDoc = templateQuestionsToRichDocument(templates[1].questions);
const gratitudeMd = richDocumentToMarkdown(gratitudeDoc);
assert.ok(gratitudeMd.includes("## Three things I am grateful for"));
const wc = countWordsAndChars(extractPlainText(gratitudeDoc));
assert.ok(wc.wordCount > 5);

const dirtyHtml =
  '<p>Safe text</p><script>alert("xss")</script><img src="javascript:alert(1)" onerror="evil()">';
const cleanedHtml = sanitizeHtmlFragment(dirtyHtml);
assert.ok(!cleanedHtml.includes("<script"), "Script tags stripped");
assert.ok(!cleanedHtml.includes("onerror"), "Event handlers stripped");
assert.ok(!cleanedHtml.includes("javascript:"), "JavaScript URLs stripped");

// 6. Backup validation & merge/replace
const ws1 = createEmptyWorkspace("en");
ws1.entries = [e1];
ws1.moodCheckIns = [ci1];

const ws2 = createEmptyWorkspace("en");
ws2.entries = [e2];
ws2.moodCheckIns = [ci2];

const merged = mergeWorkspaceData(ws1, ws2);
assert.equal(merged.entries.length, 2, "Merge preserves both entries");
assert.equal(merged.moodCheckIns.length, 2, "Merge preserves both check-ins");

assert.throws(
  () => parseBackupEnvelope("{not-json"),
  /not valid JSON/,
  "Malformed JSON safely rejected"
);
assert.throws(
  () => parseBackupEnvelope(JSON.stringify({ format: "other", schemaVersion: 1 })),
  /Unrecognized backup format/,
  "Unknown format safely rejected"
);

const validBackupJson = JSON.stringify({
  format: "ramupod-journal-backup",
  schemaVersion: 1,
  exportedAt: new Date().toISOString(),
  encrypted: false,
  data: merged,
});
const parsedBackup = parseBackupEnvelope(validBackupJson);
assert.equal(parsedBackup.encrypted, false);
assert.equal(parsedBackup.data?.entries.length, 2);

// 7. Overview & Insights calculation
const overview = computeOverviewStats(merged.entries, merged.moodCheckIns, "2026-06-10");
assert.equal(overview.totalEntries, 2);
assert.equal(overview.daysJournaled, 1);

const insights = computeJournalInsights({
  entries: merged.entries,
  moodCheckIns: merged.moodCheckIns,
  templates,
  range: "30d",
  today: "2026-06-10",
});
assert.equal(insights.trackedMoodDays, 1);
assert.equal(insights.topMood?.mood, "amazing");

// 8. Security-sensitive Web Crypto Vault tests (PBKDF2-SHA256 + AES-256-GCM)
const { metadata, key } = await createVaultCredentials("sanctuary-pass-2026");
assert.equal(metadata.algorithm, "AES-GCM");
assert.equal(metadata.kdf, "PBKDF2");
assert.equal(metadata.iterations, 310_000);

const unlockedKey = await verifyAndUnlockVault("sanctuary-pass-2026", metadata);
assert.ok(unlockedKey, "Correct passphrase unlocks vault");

const wrongKey = await verifyAndUnlockVault("wrong-passphrase", metadata);
assert.equal(wrongKey, null, "Wrong passphrase rejected");

const enc1 = await encryptJsonPayload({ secret: "Private reflection" }, key);
const enc2 = await encryptJsonPayload({ secret: "Private reflection" }, key);
assert.notEqual(enc1.iv, enc2.iv, "Fresh unique IV generated on every encryption");
assert.notEqual(
  enc1.ciphertext,
  enc2.ciphertext,
  "Identical plaintexts produce distinct ciphertexts"
);

const decrypted = await decryptJsonPayload(enc1.ciphertext, enc1.iv, unlockedKey);
assert.equal(decrypted.secret, "Private reflection", "Decryption recovers exact payload");

// Tampered ciphertext must fail AES-GCM authentication
const tamperedBytes = Buffer.from(enc1.ciphertext, "base64");
tamperedBytes[0] ^= 0xff;
await assert.rejects(
  () => decryptJsonPayload(tamperedBytes.toString("base64"), enc1.iv, unlockedKey),
  "Tampered ciphertext rejected by AES-GCM auth tag"
);

// Tag normalization safety
assert.deepEqual(normalizeTags(["  #Focus Time ", "focus-time", ""]), ["focus-time"]);

console.log("All Personal Journal Studio unit & security tests passed!");
