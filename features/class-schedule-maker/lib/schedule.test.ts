import test from "node:test";
import assert from "node:assert/strict";
import {
  compareSchedules,
  computeAcademicInsights,
  computeDayOverlapLanes,
  detectScheduleConflicts,
} from "./engine.ts";
import { createEmptySchedule, createExampleSchedule } from "./templates.ts";
import {
  commitImportedRows,
  exportScheduleToCsv,
  exportScheduleToIcs,
  parseManualScheduleLines,
  parseScheduleCsv,
  previewCsvRows,
  SAMPLE_CSV_TEMPLATE,
} from "./import-export.ts";
import { migrateScheduleDocument, parseScheduleBackupJson } from "./storage.ts";
import { formatMinutes, parseTimeToMinutes } from "./time.ts";
import tools from "../../../config/tools.json" with { type: "json" };
import { toolSeo } from "../../../lib/seo/tool-metadata.ts";
import { toolGuides } from "../../../lib/seo/tool-guides.ts";

test("counts credits once per course even with multiple weekly sessions", () => {
  const sched = createExampleSchedule();
  // Example has 5 courses: 3+3+3+3+1 = 13 credits, 7 sessions (Pemrograman Web has 2 sessions, Basis Data has 2)
  const insights = computeAcademicInsights(sched);
  assert.equal(insights.totalSubjects, 5);
  assert.equal(insights.totalSessions, 7);
  assert.equal(insights.totalCredits, 13);
  assert.equal(insights.conflictCount, 0);
});

test("detects overlapping classes, adjacent classes without overlap, and short breaks", () => {
  const sched = createEmptySchedule("Test");
  sched.settings.minBreakMin = 15;
  sched.courses = [
    { id: "c1", name: "Database Systems", defaultType: "lecture", color: "#ff861f", credits: 3 },
    { id: "c2", name: "Web Programming", defaultType: "lecture", color: "#26d88d", credits: 3 },
    { id: "c3", name: "Linear Algebra", defaultType: "lecture", color: "#eea6f2", credits: 2 },
  ];
  sched.sessions = [
    { id: "s1", courseId: "c1", day: 1, startMin: 540, endMin: 630 }, // Mon 09:00-10:30
    { id: "s2", courseId: "c2", day: 1, startMin: 600, endMin: 720 }, // Mon 10:00-12:00 (overlaps 10:00-10:30)
    { id: "s3", courseId: "c3", day: 1, startMin: 720, endMin: 810 }, // Mon 12:00-13:30 (adjacent, NO overlap)
    { id: "s4", courseId: "c1", day: 2, startMin: 480, endMin: 540 }, // Tue 08:00-09:00
    { id: "s5", courseId: "c2", day: 2, startMin: 545, endMin: 605 }, // Tue 09:05-10:05 (5m short break)
  ];

  const conflicts = detectScheduleConflicts(sched);
  const overlap = conflicts.find((c) => c.kind === "overlap");
  assert.ok(overlap);
  assert.match(overlap.message, /10:00 to 10:30/);

  // Adjacent s2 & s3 must NOT trigger overlap
  assert.equal(
    conflicts.filter((c) => c.kind === "overlap" && c.sessionIds.includes("s3")).length,
    0
  );

  // Short break between s4 and s5
  const shortBreak = conflicts.find((c) => c.kind === "short_break");
  assert.ok(shortBreak);
  assert.match(shortBreak.message, /5m/);

  // Merged occupied time on Monday: 09:00-13:30 = 270 min (not 90+120+90=300)
  const insights = computeAcademicInsights(sched);
  assert.equal(insights.minutesByDay[1], 270);
  assert.equal(insights.minutesByDay[2], 120);
  assert.equal(insights.totalScheduledMinutes, 390);
});

test("supports overnight classes and overlap lane layout", () => {
  const sched = createEmptySchedule("Night");
  sched.settings.startMin = 18 * 60;
  sched.settings.endMin = 23 * 60;
  sched.courses = [
    { id: "c1", name: "Observatory Lab", defaultType: "lab", color: "#38bdf8" },
    { id: "c2", name: "Night Seminar", defaultType: "seminar", color: "#ff861f" },
  ];
  sched.sessions = [
    { id: "s1", courseId: "c1", day: 5, startMin: 22 * 60, endMin: 60, overnight: true },
    { id: "s2", courseId: "c2", day: 5, startMin: 22 * 60 + 30, endMin: 23 * 60 + 30 },
  ];

  const insights = computeAcademicInsights(sched);
  // 22:00 to 01:00 (next day) = 180 min
  assert.equal(insights.minutesByDay[5], 180);

  const lanes = computeDayOverlapLanes(sched.sessions);
  assert.equal(lanes.length, 2);
  assert.equal(lanes[0].laneCount, 2);
  assert.notEqual(lanes[0].lane, lanes[1].lane);
});

test("computes free-time windows and schedule comparison", () => {
  const a = createExampleSchedule();
  const b = createExampleSchedule();
  b.settings.name = "Scenario B";
  b.sessions = b.sessions.slice(0, 3);

  const insights = computeAcademicInsights(a);
  // Wednesday (3) only has 13:00-15:00 in freeTimeStart 08:00..17:00
  assert.deepEqual(insights.freeTimeByDay[3], [
    { startMin: 480, endMin: 780 },
    { startMin: 900, endMin: 1020 },
  ]);

  const cmp = compareSchedules([a, b]);
  assert.equal(cmp.length, 2);
  assert.equal(cmp[0].insights.totalSessions, 7);
  assert.equal(cmp[1].insights.totalSessions, 3);
});

test("manual paste, CSV import/export, and JSON backup migration", () => {
  const manual = parseManualScheduleLines(
    "Senin, 08:00, 10:00, Algoritma, R.101\nBadLine\nRabu, 13:00-15:00, Jaringan, Lab 2"
  );
  assert.equal(manual.length, 3);
  assert.equal(manual[0].day, 1);
  assert.ok(manual[1].error);
  assert.equal(manual[2].day, 3);

  const csv = parseScheduleCsv(SAMPLE_CSV_TEMPLATE);
  const preview = previewCsvRows(csv.rows, csv.mapping);
  assert.equal(preview.length, 3);
  assert.equal(preview.every((r) => !r.error), true);

  const committed = commitImportedRows(preview, []);
  // Pemrograman Web appears twice in template, so 2 unique courses and 3 sessions
  assert.equal(committed.courses.length, 2);
  assert.equal(committed.sessions.length, 3);

  const example = createExampleSchedule();
  const exportedCsv = exportScheduleToCsv(example);
  assert.match(exportedCsv, /Pemrograman Web/);

  const backupOk = parseScheduleBackupJson(JSON.stringify([example]));
  assert.equal(backupOk.schedules.length, 1);
  const backupBad = parseScheduleBackupJson("{not json");
  assert.ok(backupBad.error);
  assert.equal(migrateScheduleDocument({ foo: "bar" }), null);
});

test("exports standards-compliant ICS bounded to academic period", () => {
  const sched = createExampleSchedule();
  const res = exportScheduleToIcs(sched, {
    reminderMinutes: 15,
    excludedDates: ["2026-10-12"],
  });
  assert.equal(res.error, undefined);
  assert.match(res.ics, /BEGIN:VCALENDAR/);
  assert.match(res.ics, /RRULE:FREQ=WEEKLY;BYDAY=MO;UNTIL=20261220T235959/);
  assert.match(res.ics, /BEGIN:VALARM/);
  assert.match(res.ics, /EXDATE;TZID=/);

  const bad = createExampleSchedule();
  bad.settings.periodStart = "2026-12-20";
  bad.settings.periodEnd = "2026-09-01";
  assert.ok(exportScheduleToIcs(bad).error);
});

test("time parsing and formatting handle 12h and 24h formats", () => {
  assert.equal(parseTimeToMinutes("08:30"), 510);
  assert.equal(parseTimeToMinutes("2:15 PM"), 14 * 60 + 15);
  assert.equal(formatMinutes(510, "24h"), "08:30");
  assert.equal(formatMinutes(14 * 60 + 15, "12h"), "2:15 PM");
});

test("class-schedule-maker is registered with SEO metadata and guide without em-dashes", () => {
  const tool = tools.find((t) => t.slug === "class-schedule-maker");
  assert.ok(tool);
  assert.equal(tool.status, "available");
  const seo = toolSeo["class-schedule-maker"];
  assert.ok(seo);
  assert.ok(!seo.title.includes("\u2014"));
  assert.ok(!seo.description.includes("\u2014"));
  const guide = toolGuides["class-schedule-maker"];
  assert.ok(guide);
  assert.ok(guide.steps.length >= 3);
});
