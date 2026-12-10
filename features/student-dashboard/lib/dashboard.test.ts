import assert from "node:assert/strict";
import test from "node:test";
import { createEmptySchedule } from "../../class-schedule-maker/lib/templates.ts";
import { createDefaultProfile } from "../../gpa-ipk-simulator/lib/storage.ts";
import { defaults as gradDefaults } from "../../graduation-planner/plan.ts";
import { emptyWorkspace, newTask, newTimeBlock } from "../../planner/lib/model.ts";
import { createDefaultPersistedState } from "../../time-tools/services/persistence-manager.ts";
import { createEmptyFlashcardStore } from "../../flashcard-maker/lib/storage.ts";
import { buildDashboardSnapshot } from "./engine.ts";

test("empty workspace returns zero fictional metrics and clean empty states", () => {
  const snapshot = buildDashboardSnapshot({
    scheduleStore: null,
    planner: null,
    habits: null,
    gpa: null,
    graduation: null,
    timeTools: null,
    flashcards: null,
    now: new Date("2026-12-09T09:00:00"),
  });

  assert.equal(snapshot.hasScheduleData, false);
  assert.equal(snapshot.hasPlannerData, false);
  assert.equal(snapshot.todayClasses.length, 0);
  assert.equal(snapshot.deadlines.length, 0);
  assert.equal(snapshot.focusItems.length, 0);
  assert.equal(snapshot.weeklyDays.length, 7);
  assert.equal(snapshot.academicProgress.hasGpaData, false);
  assert.equal(snapshot.academicProgress.hasGraduationData, false);
  assert.equal(snapshot.studyActivity.hasPomodoroData, false);
  assert.equal(snapshot.studyActivity.hasHabitData, false);
  assert.equal(snapshot.studyActivity.hasFlashcardData, false);
});

test("aggregates today's classes, prioritizes overdue > ongoing class > exam > due today, and computes real metrics", () => {
  // 2026-12-09 is Wednesday (weekday 3)
  const now = new Date("2026-12-09T09:30:00");
  const schedule = createEmptySchedule("sched_1");
  schedule.settings.semester = "Semester 5";
  schedule.settings.studentName = "Aldo";
  schedule.courses = [
    {
      id: "c1",
      name: "Database Systems",
      code: "IF301",
      lecturer: "Dr. Budi",
      defaultRoom: "Lab 2",
      defaultType: "lecture",
      color: "#f6fa70",
    },
    {
      id: "c2",
      name: "Web Programming",
      code: "IF302",
      defaultRoom: "Room 401",
      defaultType: "lecture",
      color: "#62e6aa",
    },
  ];
  schedule.sessions = [
    { id: "s1", courseId: "c1", day: 3, startMin: 9 * 60, endMin: 10 * 60 + 30 },
    { id: "s2", courseId: "c2", day: 3, startMin: 13 * 60, endMin: 15 * 60 },
  ];

  const planner = emptyWorkspace();
  const overdueTask = newTask({
    id: "t_over",
    title: "Submit ER Diagram",
    dueDate: "2026-12-08",
    priority: "high",
    status: "todo",
  });
  const todayTask = newTask({
    id: "t_today",
    title: "Read Chapter 4",
    dueDate: "2026-12-09",
    priority: "medium",
    status: "todo",
  });
  const studyBlock = newTimeBlock({
    id: "b1",
    kind: "task_block",
    taskId: "t_today",
    title: "Study session: Chapter 4",
    date: "2026-12-09",
    startMinutes: 16 * 60,
    endMinutes: 17 * 60,
  });
  planner.tasks = [overdueTask, todayTask];
  planner.blocks = [studyBlock];

  const flashcards = createEmptyFlashcardStore();
  flashcards.examPlans = [
    {
      id: "ex1",
      title: "Software Engineering Quiz",
      examDate: "2026-12-10",
      deckIds: [],
      dailyMinutesAvailable: 30,
      targetNewPerDay: 10,
      targetReviewsPerDay: 20,
    },
  ];

  const gpaProfile = createDefaultProfile("Aldo", "p1");
  const gpa = {
    schemaVersion: 1 as const,
    activeProfileId: "p1",
    profiles: [gpaProfile],
    autoSave: true,
  };

  const grad = {
    version: 1 as const,
    config: { ...gradDefaults("2026-12-09", false, "s1"), completed: 96, semester: 5 },
    scenario: "fast" as const,
    edits: {},
  };

  const timeTools = createDefaultPersistedState();
  timeTools.focusHistory = [
    { id: "f1", completedAt: now.getTime(), dateKey: "2026-12-09", durationMs: 25 * 60_000 },
  ];

  const snapshot = buildDashboardSnapshot({
    scheduleStore: { version: 1, activeId: "sched_1", schedules: [schedule] },
    planner,
    habits: null,
    gpa,
    graduation: grad,
    timeTools,
    flashcards,
    now,
    weekStartsOn: 1,
  });

  assert.equal(snapshot.detectedStudentName, "Aldo");
  assert.equal(snapshot.detectedSemester, "Semester 5");
  assert.equal(snapshot.todayClasses.length, 2);
  assert.equal(snapshot.todayClasses[0].status, "ongoing");
  assert.equal(snapshot.todayClasses[1].status, "next");

  // Deterministic focus priority: overdue > ongoing class > exam (tomorrow) > due today > next class > study block
  assert.equal(snapshot.focusItems[0].type, "overdue");
  assert.equal(snapshot.focusItems[1].type, "class");
  assert.equal(snapshot.focusItems[1].title, "Database Systems");

  // Deadlines buckets
  assert.equal(snapshot.deadlines.find((d) => d.id === "planner-t_over")?.bucket, "overdue");
  assert.equal(snapshot.deadlines.find((d) => d.id === "planner-t_today")?.bucket, "today");
  assert.equal(snapshot.deadlines.find((d) => d.id === "exam-ex1")?.bucket, "tomorrow");

  // Weekly overview starts Monday (2026-12-07) and includes Wednesday classes + Thursday exam
  assert.equal(snapshot.weeklyDays[0].date, "2026-12-07");
  assert.equal(snapshot.weeklyDays[2].date, "2026-12-09");
  assert.equal(snapshot.weeklyDays[2].classesCount, 2);
  assert.equal(snapshot.weeklyDays[3].examsCount, 1);

  // Real academic & study metrics
  assert.equal(snapshot.academicProgress.hasGpaData, true);
  assert.ok((snapshot.academicProgress.cumulativeGpa ?? 0) > 3.0);
  assert.equal(snapshot.studyActivity.hasPomodoroData, true);
  assert.equal(snapshot.studyActivity.todayFocusMinutes, 25);
});
