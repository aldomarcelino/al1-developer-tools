import assert from "node:assert/strict";
import test from "node:test";
import { tools } from "../../../config/tools.ts";
import { toolIcons } from "../../../components/cummon/tool-icons.ts";
import { toolGuides } from "../../../lib/seo/tool-guides.ts";
import { toolSeo } from "../../../lib/seo/tool-metadata.ts";
import {
  addDays,
  addMonths,
  addYears,
  isOverdueTask,
  monthGridDates,
  resolveZonedDateTime,
  weekDates,
} from "./dates.ts";
import {
  assignOverlapLanes,
  computeDayWorkload,
  computeInsights,
  expandBlocksInRange,
  parseQuickAdd,
} from "./engine.ts";
import {
  exportWorkspaceJson,
  parseAndValidateBackupJson,
  renderPlannerStudioSvg,
} from "./exports.ts";
import { exportBlocksToIcs, parseIcsPreview } from "./ics.ts";
import {
  emptyWorkspace,
  newTask,
  newTimeBlock,
  restoreWorkspace,
} from "./model.ts";

test("task creation, completion, and derived overdue state", () => {
  const today = "2026-04-10";
  const overdueTask = newTask({ title: "Submit report", dueDate: "2026-04-08" });
  const dueTodayTask = newTask({ title: "Review PR", dueDate: "2026-04-10" });
  const completedOld = newTask({
    title: "Old task",
    dueDate: "2026-04-01",
    status: "completed",
  });
  const cancelledOld = newTask({
    title: "Cancelled",
    dueDate: "2026-04-01",
    status: "cancelled",
  });

  assert.equal(isOverdueTask(overdueTask, today), true);
  assert.equal(isOverdueTask(dueTodayTask, today), false);
  assert.equal(isOverdueTask(completedOld, today), false);
  assert.equal(isOverdueTask(cancelledOld, today), false);
});

test("date navigation handles month boundaries, leap years, and DST transitions", () => {
  assert.equal(addDays("2026-01-31", 1), "2026-02-01");
  assert.equal(addMonths("2024-01-31", 1), "2024-02-29"); // leap year
  assert.equal(addMonths("2025-01-31", 1), "2025-02-28"); // non-leap year
  assert.equal(addYears("2024-02-29", 1), "2025-02-28");

  const week = weekDates("2026-04-10", 1, true);
  assert.equal(week.length, 7);
  assert.equal(week[0], "2026-04-06");
  assert.equal(week[6], "2026-04-12");

  const grid = monthGridDates(2026, 4, 1);
  assert.equal(grid.length, 42);

  // DST Spring Forward in America/New_York: 2025-03-09 02:30 does not exist
  const dst = resolveZonedDateTime("2025-03-09", 2 * 60 + 30, "America/New_York");
  assert.equal(dst.hasDstAmbiguity, true);
  assert.equal(dst.resolvedMinutes, 3 * 60 + 30);
});

test("scheduling a task onto a time block does not mutate its dueDate", () => {
  const task = newTask({ title: "Write thesis", dueDate: "2026-04-17" });
  const block = newTimeBlock({
    kind: "task_block",
    taskId: task.id,
    title: task.title,
    date: "2026-04-13",
    startMinutes: 9 * 60,
    endMinutes: 11 * 60,
  });

  assert.equal(task.dueDate, "2026-04-17");
  assert.equal(block.date, "2026-04-13");
  assert.equal(block.taskId, task.id);
});

test("recurrence expansion and occurrence-level exceptions work accurately", () => {
  const blk = newTimeBlock({
    title: "Standup",
    date: "2026-04-06", // Monday
    startMinutes: 9 * 60,
    endMinutes: 9 * 60 + 30,
    recurrence: { freq: "weekdays", interval: 1, endType: "never" },
  });

  const occs = expandBlocksInRange(
    [blk],
    [
      {
        id: "exc_1",
        parentId: blk.id,
        targetType: "block",
        occurrenceDate: "2026-04-07",
        action: "completed",
      },
      {
        id: "exc_2",
        parentId: blk.id,
        targetType: "block",
        occurrenceDate: "2026-04-08",
        action: "skip",
      },
    ],
    new Map(),
    "2026-04-06",
    "2026-04-12"
  );

  // Mon, Tue, Thu, Fri (Wed skipped, Sat/Sun excluded)
  assert.equal(occs.length, 4);
  assert.equal(occs.find((o) => o.date === "2026-04-07")?.isCompleted, true);
  assert.equal(occs.find((o) => o.date === "2026-04-06")?.isCompleted, false);
  assert.equal(occs.some((o) => o.date === "2026-04-08"), false);
});

test("workload calculation merges overlapping intervals and assigns overlap lanes", () => {
  const b1 = newTimeBlock({
    title: "Deep Work",
    date: "2026-04-10",
    startMinutes: 9 * 60,
    endMinutes: 11 * 60, // 120m
    categoryId: "focus",
  });
  const b2 = newTimeBlock({
    title: "Sync",
    date: "2026-04-10",
    startMinutes: 10 * 60,
    endMinutes: 11 * 60 + 30, // 90m, overlaps 60m with b1
    categoryId: "meetings",
  });

  const occs = expandBlocksInRange([b1, b2], [], new Map(), "2026-04-10", "2026-04-10");
  const workload = computeDayWorkload(occs, [], 8, 16); // 8h = 480m

  assert.equal(workload.totalScheduledMinutes, 210);
  assert.equal(workload.occupiedMinutes, 150); // 09:00..11:30 union
  assert.equal(workload.overlappingMinutes, 60);
  assert.equal(workload.remainingMinutes, 330);
  assert.equal(workload.isOverloaded, false);

  const lanes = assignOverlapLanes(occs);
  assert.equal(lanes.length, 2);
  assert.equal(lanes[0].laneCount, 2);
  assert.equal(lanes[0].hasConflict, true);
});

test("insights exclude cancelled tasks from completion rates", () => {
  const ws = emptyWorkspace();
  ws.tasks = [
    newTask({ title: "Done", dueDate: "2026-04-10", status: "completed" }),
    newTask({ title: "Todo", dueDate: "2026-04-10", status: "todo" }),
    newTask({ title: "Cancelled", dueDate: "2026-04-10", status: "cancelled" }),
  ];

  const insights = computeInsights(ws, "2026-04-10", "2026-04-10", 1);
  assert.equal(insights.completedToday, 1);
  assert.equal(insights.dailyCompletionRate, 0.5);
});

test("quick-add deterministic parser handles English and Indonesian expressions", () => {
  const en = parseQuickAdd("Study JavaScript tomorrow at 2pm for 1 hour", "2026-04-10");
  assert.equal(en.title, "Study JavaScript");
  assert.equal(en.date, "2026-04-11");
  assert.equal(en.startMinutes, 14 * 60);
  assert.equal(en.durationMinutes, 60);

  const id = parseQuickAdd("Rapat tim besok jam 09:30 selama 45 menit", "2026-04-10");
  assert.equal(id.title, "Rapat tim");
  assert.equal(id.date, "2026-04-11");
  assert.equal(id.startMinutes, 9 * 60 + 30);
  assert.equal(id.durationMinutes, 45);
});

test("ICS export and import round-trip with duplicate detection", () => {
  const blk = newTimeBlock({
    title: "Weekly Review",
    date: "2026-04-10",
    startMinutes: 16 * 60,
    endMinutes: 17 * 60,
    recurrence: { freq: "weekly", interval: 1, endType: "never" },
  });
  const ics = exportBlocksToIcs([blk]);
  assert.ok(ics.includes("BEGIN:VCALENDAR"));
  assert.ok(ics.includes("RRULE:FREQ=WEEKLY"));

  const preview = parseIcsPreview(ics, [blk]);
  assert.equal(preview.valid, true);
  assert.equal(preview.events.length, 1);
  assert.equal(preview.events[0].isDuplicate, true);
});

test("JSON backup export, validation, and Printable Studio SVG rendering", () => {
  const ws = emptyWorkspace();
  ws.tasks.push(newTask({ title: "Backup test", dueDate: "2026-04-10" }));
  const json = exportWorkspaceJson(ws);
  const restored = parseAndValidateBackupJson(json);
  assert.equal(restored.tasks.length, 1);
  assert.equal(restored.tasks[0].title, "Backup test");

  assert.throws(() => parseAndValidateBackupJson("{bad json"));
  assert.throws(() => restoreWorkspace("not an object"));

  const svg = renderPlannerStudioSvg(ws, ws.exportPreferences, "2026-04-10", "en");
  assert.ok(svg.startsWith("<svg"));
  assert.ok(svg.includes("Backup test"));
});

test("planner is registered with unique icon, SEO metadata, and guide without em-dashes", () => {
  const entry = tools.find((t) => t.slug === "planner");
  assert.ok(entry);
  assert.equal(entry.status, "available");
  assert.ok(toolIcons[entry.icon]);

  const seo = toolSeo.planner;
  assert.ok(seo.title.length > 0);
  assert.ok(!seo.title.includes("—") && !seo.description.includes("—") && !seo.note.includes("—"));

  const guide = toolGuides.planner;
  assert.equal(guide.steps.length, 3);
  assert.ok(!guide.steps.some((s) => s.includes("—")));
});
