import { BRAND_COLORS } from "../../../lib/brand-colors.ts";
import { formatMinutes } from "../../class-schedule-maker/lib/time.ts";
import type { StoredScheduleStore } from "../../class-schedule-maker/lib/storage.ts";
import type { Weekday } from "../../class-schedule-maker/lib/types.ts";
import { calculateCumulativeMetrics } from "../../gpa-ipk-simulator/lib/calculators.ts";
import type { GpaWorkspaceData } from "../../gpa-ipk-simulator/lib/types.ts";
import {
  buildRoadmap,
  calculate,
  type Plan as GraduationPlan,
} from "../../graduation-planner/plan.ts";
import { dailySummary } from "../../habit-tracker/lib/engine.ts";
import type { Workspace as HabitWorkspace } from "../../habit-tracker/lib/model.ts";
import { expandBlocksInRange, isTaskActive } from "../../planner/lib/engine.ts";
import type { PlannerWorkspaceData, Priority } from "../../planner/lib/model.ts";
import type { FlashcardStoreState } from "../../flashcard-maker/lib/types.ts";
import type { PersistedTimeToolsState } from "../../time-tools/types/index.ts";
import type {
  AcademicProgressSummary,
  AggregatedClassItem,
  AggregatedDeadlineItem,
  DeadlineBucket,
  FocusItem,
  StudentDashboardSnapshot,
  StudyActivitySummary,
  WeeklyDayItem,
  WeeklyDaySummary,
} from "./types.ts";

export function toLocalDateKey(date: Date): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, "0");
  const d = String(date.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

export function addDaysToKey(dateKey: string, days: number): string {
  const [y, m, d] = dateKey.split("-").map(Number);
  const dt = new Date(y, m - 1, d);
  dt.setDate(dt.getDate() + days);
  return toLocalDateKey(dt);
}

export function diffDaysBetweenKeys(fromKey: string, toKey: string): number {
  const [fy, fm, fd] = fromKey.split("-").map(Number);
  const [ty, tm, td] = toKey.split("-").map(Number);
  const a = Date.UTC(fy, fm - 1, fd);
  const b = Date.UTC(ty, tm - 1, td);
  return Math.round((b - a) / 86_400_000);
}

export function startOfWeekKey(todayKey: string, weekStartsOn: 0 | 1): string {
  const [y, m, d] = todayKey.split("-").map(Number);
  const dt = new Date(y, m - 1, d);
  const day = dt.getDay();
  const delta = (day - weekStartsOn + 7) % 7;
  return addDaysToKey(todayKey, -delta);
}

const PRIORITY_WEIGHT: Record<Priority, number> = {
  urgent: 40,
  high: 30,
  medium: 20,
  low: 10,
  none: 0,
};

export function getActiveSchedule(store: StoredScheduleStore | null) {
  if (!store || store.schedules.length === 0) return null;
  return (
    store.schedules.find((s) => s.id === store.activeId && !s.archived) ??
    store.schedules.find((s) => !s.archived) ??
    store.schedules[0]
  );
}

export function buildClassesForWeekday(
  store: StoredScheduleStore | null,
  weekday: Weekday,
  nowMinutes: number | null
): AggregatedClassItem[] {
  const schedule = getActiveSchedule(store);
  if (!schedule) return [];

  const courseMap = new Map(schedule.courses.map((c) => [c.id, c]));
  const timeFormat = schedule.settings.timeFormat ?? "24h";

  const daySessions = schedule.sessions
    .filter((s) => s.day === weekday)
    .sort((a, b) => a.startMin - b.startMin);

  let foundNext = false;
  return daySessions.map((session) => {
    const course = courseMap.get(session.courseId);
    const effectiveEnd = session.overnight ? session.endMin + 1440 : session.endMin;
    let status: AggregatedClassItem["status"] = "upcoming";
    if (nowMinutes !== null) {
      if (nowMinutes >= effectiveEnd) {
        status = "completed";
      } else if (nowMinutes >= session.startMin && nowMinutes < effectiveEnd) {
        status = "ongoing";
      } else if (!foundNext) {
        status = "next";
        foundNext = true;
      }
    }

    const locationParts = [session.room || course?.defaultRoom, course?.building].filter(
      Boolean
    );

    return {
      id: session.id,
      courseId: session.courseId,
      courseName: course?.name ?? "Untitled Class",
      courseCode: course?.code,
      lecturer: session.lecturer || course?.lecturer,
      location: locationParts.join(" · ") || undefined,
      meetingUrl: course?.meetingUrl,
      color: course?.color ?? BRAND_COLORS.lime,
      startMin: session.startMin,
      endMin: session.endMin,
      timeLabel: `${formatMinutes(session.startMin, timeFormat)} – ${formatMinutes(session.endMin, timeFormat)}`,
      status,
      type: session.type || course?.defaultType || "lecture",
    };
  });
}

function classifyDeadlineBucket(
  daysDelta: number,
  completed: boolean
): DeadlineBucket | null {
  if (completed) return "completed";
  if (daysDelta < 0) return "overdue";
  if (daysDelta === 0) return "today";
  if (daysDelta === 1) return "tomorrow";
  if (daysDelta <= 7) return "thisWeek";
  return null;
}

export function buildDeadlines(
  planner: PlannerWorkspaceData | null,
  flashcards: FlashcardStoreState | null,
  todayStr: string
): AggregatedDeadlineItem[] {
  const items: AggregatedDeadlineItem[] = [];

  if (planner) {
    const catMap = new Map(planner.categories.map((c) => [c.id, c.name]));
    for (const task of planner.tasks) {
      if (task.archived || task.status === "cancelled" || !task.dueDate) continue;
      const completed = task.status === "completed";
      const daysDelta = diffDaysBetweenKeys(todayStr, task.dueDate);
      const bucket = classifyDeadlineBucket(daysDelta, completed);
      if (!bucket) continue;
      // Keep completed list focused on recent tasks
      if (completed && Math.abs(daysDelta) > 14) continue;

      items.push({
        id: `planner-${task.id}`,
        source: "planner",
        title: task.title,
        dueDate: task.dueDate,
        daysDelta,
        bucket,
        priority: task.priority,
        completed,
        canQuickComplete: task.recurrence === null,
        categoryLabel: catMap.get(task.categoryId),
        estimatedMinutes: task.estimatedMinutes > 0 ? task.estimatedMinutes : undefined,
        href: "/tools/planner",
      });
    }
  }

  if (flashcards) {
    for (const exam of flashcards.examPlans) {
      if (!exam.examDate) continue;
      const daysDelta = diffDaysBetweenKeys(todayStr, exam.examDate);
      const bucket = classifyDeadlineBucket(daysDelta, false);
      if (!bucket || bucket === "overdue") continue;

      items.push({
        id: `exam-${exam.id}`,
        source: "flashcard-exam",
        title: exam.title,
        dueDate: exam.examDate,
        daysDelta,
        bucket,
        priority: daysDelta <= 2 ? "urgent" : "high",
        completed: false,
        canQuickComplete: false,
        href: "/tools/flashcard-maker",
      });
    }
  }

  return items.sort((a, b) => {
    if (a.completed !== b.completed) return Number(a.completed) - Number(b.completed);
    if (a.daysDelta !== b.daysDelta) return a.daysDelta - b.daysDelta;
    return PRIORITY_WEIGHT[b.priority] - PRIORITY_WEIGHT[a.priority];
  });
}

export function buildTodaysFocus(
  todayClasses: AggregatedClassItem[],
  deadlines: AggregatedDeadlineItem[],
  planner: PlannerWorkspaceData | null,
  flashcards: FlashcardStoreState | null,
  todayStr: string,
  nowMs: number
): FocusItem[] {
  const items: FocusItem[] = [];

  // 1. Overdue & Today Planner tasks
  if (planner) {
    const catMap = new Map(planner.categories.map((c) => [c.id, c.name]));
    for (const task of planner.tasks) {
      if (task.archived || !isTaskActive(task.status) || !task.dueDate) continue;
      const delta = diffDaysBetweenKeys(todayStr, task.dueDate);
      if (delta < 0) {
        items.push({
          id: `focus-overdue-${task.id}`,
          type: "overdue",
          title: task.title,
          subtitle: catMap.get(task.categoryId),
          timeLabel: task.dueDate,
          score:
            1000 + Math.min(30, Math.abs(delta)) * 5 + PRIORITY_WEIGHT[task.priority],
          completed: false,
          canQuickComplete: task.recurrence === null,
          taskId: task.id,
          href: "/tools/planner",
        });
      } else if (delta === 0) {
        items.push({
          id: `focus-today-${task.id}`,
          type: "assignment",
          title: task.title,
          subtitle: catMap.get(task.categoryId),
          timeLabel: todayStr,
          score: 700 + PRIORITY_WEIGHT[task.priority],
          completed: false,
          canQuickComplete: task.recurrence === null,
          taskId: task.id,
          href: "/tools/planner",
        });
      }
    }

    // Today's scheduled study blocks from Planner
    const tasksById = new Map(planner.tasks.map((t) => [t.id, t]));
    const todayBlocks = expandBlocksInRange(
      planner.blocks,
      planner.exceptions,
      tasksById,
      todayStr,
      todayStr
    );
    for (const block of todayBlocks) {
      if (
        block.kind === "task_block" ||
        /study|belajar|review|quiz|exam/i.test(block.title)
      ) {
        const timeLabel =
          block.allDay || block.startMinutes === null || block.endMinutes === null
            ? "All day"
            : `${formatMinutes(block.startMinutes)} – ${formatMinutes(block.endMinutes)}`;
        items.push({
          id: `focus-block-${block.occurrenceKey}`,
          type: "study",
          title: block.title,
          timeLabel,
          score: 620,
          completed: block.isCompleted,
          canQuickComplete: false,
          href: "/tools/planner",
        });
      }
    }
  }

  // 2. Ongoing or upcoming classes today
  for (const cls of todayClasses) {
    if (cls.status === "completed") continue;
    items.push({
      id: `focus-class-${cls.id}`,
      type: "class",
      title: cls.courseName,
      subtitle: cls.location ?? cls.lecturer,
      timeLabel: cls.timeLabel,
      score: cls.status === "ongoing" ? 950 : cls.status === "next" ? 880 : 650,
      completed: false,
      canQuickComplete: false,
      href: "/tools/class-schedule-maker",
    });
  }

  // 3. Approaching exams (today .. +3 days)
  for (const dl of deadlines) {
    if (dl.source === "flashcard-exam" && dl.daysDelta >= 0 && dl.daysDelta <= 3) {
      items.push({
        id: `focus-exam-${dl.id}`,
        type: "exam",
        title: dl.title,
        timeLabel: dl.dueDate,
        score: dl.daysDelta === 0 ? 920 : 780 - dl.daysDelta * 20,
        completed: false,
        canQuickComplete: false,
        href: dl.href,
      });
    }
  }

  // 4. Due flashcard reviews
  if (flashcards) {
    const dueCount = flashcards.reviewItems.filter(
      (item) => !item.suspended && item.nextReviewAt <= nowMs
    ).length;
    if (dueCount > 0) {
      items.push({
        id: "focus-flashcards-due",
        type: "review",
        title: `${dueCount}`,
        timeLabel: todayStr,
        score: 580,
        completed: false,
        canQuickComplete: false,
        href: "/tools/flashcard-maker",
      });
    }
  }

  return items.sort((a, b) => b.score - a.score).slice(0, 7);
}

export function buildWeeklyOverview(
  scheduleStore: StoredScheduleStore | null,
  planner: PlannerWorkspaceData | null,
  flashcards: FlashcardStoreState | null,
  todayStr: string,
  weekStartsOn: 0 | 1
): WeeklyDaySummary[] {
  const weekStart = startOfWeekKey(todayStr, weekStartsOn);
  const weekEnd = addDaysToKey(weekStart, 6);
  const tasksById = planner ? new Map(planner.tasks.map((t) => [t.id, t])) : new Map();
  const expandedBlocks = planner
    ? expandBlocksInRange(
        planner.blocks,
        planner.exceptions,
        tasksById,
        weekStart,
        weekEnd
      )
    : [];

  return Array.from({ length: 7 }, (_, offset) => {
    const date = addDaysToKey(weekStart, offset);
    const [y, m, d] = date.split("-").map(Number);
    const weekday = new Date(y, m - 1, d).getDay() as Weekday;

    const items: WeeklyDayItem[] = [];
    const classes = buildClassesForWeekday(scheduleStore, weekday, null);
    for (const cls of classes) {
      items.push({
        id: `w-cls-${date}-${cls.id}`,
        type: "class",
        title: cls.courseName,
        timeLabel: cls.timeLabel,
        href: "/tools/class-schedule-maker",
      });
    }

    let assignmentsCount = 0;
    if (planner) {
      for (const task of planner.tasks) {
        if (task.archived || task.status === "cancelled" || task.dueDate !== date)
          continue;
        assignmentsCount++;
        items.push({
          id: `w-task-${task.id}`,
          type: "assignment",
          title: task.title,
          completed: task.status === "completed",
          href: "/tools/planner",
        });
      }
    }

    let studyCount = 0;
    for (const block of expandedBlocks) {
      if (block.date !== date) continue;
      studyCount++;
      items.push({
        id: `w-blk-${block.occurrenceKey}`,
        type: "study",
        title: block.title,
        completed: block.isCompleted,
        timeLabel:
          block.allDay || block.startMinutes === null || block.endMinutes === null
            ? undefined
            : `${formatMinutes(block.startMinutes)} – ${formatMinutes(block.endMinutes)}`,
        href: "/tools/planner",
      });
    }

    let examsCount = 0;
    if (flashcards) {
      for (const exam of flashcards.examPlans) {
        if (exam.examDate !== date) continue;
        examsCount++;
        items.push({
          id: `w-exam-${exam.id}`,
          type: "exam",
          title: exam.title,
          href: "/tools/flashcard-maker",
        });
      }
    }

    return {
      date,
      weekday,
      isToday: date === todayStr,
      classesCount: classes.length,
      assignmentsCount,
      examsCount,
      studyCount,
      items,
    };
  });
}

export function buildAcademicProgress(
  gpaWorkspace: GpaWorkspaceData | null,
  graduationPlan: GraduationPlan | null,
  scheduleStore: StoredScheduleStore | null,
  todayStr: string
): AcademicProgressSummary {
  const profile =
    gpaWorkspace?.profiles.find((p) => p.id === gpaWorkspace.activeProfileId) ??
    gpaWorkspace?.profiles[0] ??
    null;

  const gpaMetrics = profile
    ? calculateCumulativeMetrics(profile.semesters, profile.policy)
    : null;
  const gradCalc = graduationPlan
    ? calculate(graduationPlan.config, graduationPlan.scenario)
    : null;
  const gradRoadmap = graduationPlan ? buildRoadmap(graduationPlan, todayStr) : null;
  const activeSchedule = getActiveSchedule(scheduleStore);

  const earnedCredits =
    gpaMetrics && gpaMetrics.totalEarnedCredits > 0
      ? gpaMetrics.totalEarnedCredits
      : graduationPlan
        ? graduationPlan.config.completed
        : null;

  const requiredCredits =
    profile?.graduationCreditRequirement ?? graduationPlan?.config.total ?? null;

  const graduationPercent =
    earnedCredits !== null && requiredCredits && requiredCredits > 0
      ? Math.min(100, Math.round((earnedCredits / requiredCredits) * 100))
      : null;

  const nextMilestone =
    gradRoadmap?.nodes.find((n) => n.actionable && n.status !== "done") ?? null;

  const estimatedGraduation = gradCalc?.completion
    ? `Sem ${gradCalc.completion.semester} (${gradCalc.completion.year}/${gradCalc.completion.year + 1})`
    : null;

  const currentSemester =
    activeSchedule?.settings.semester ||
    (graduationPlan ? `Semester ${graduationPlan.config.semester}` : null);

  return {
    hasGpaData: Boolean(profile && gpaMetrics && gpaMetrics.cumulativeGpa !== null),
    hasGraduationData: Boolean(graduationPlan),
    cumulativeGpa: gpaMetrics?.cumulativeGpa ?? null,
    maxGpa: profile?.policy.maxGpa ?? 4,
    earnedCredits,
    requiredCredits,
    graduationPercent,
    currentSemester,
    estimatedGraduation,
    nextMilestoneTitle: nextMilestone?.title ?? null,
  };
}

export function buildStudyActivity(
  timeTools: PersistedTimeToolsState | null,
  habitWorkspace: HabitWorkspace | null,
  flashcards: FlashcardStoreState | null,
  todayStr: string,
  nowMs: number
): StudyActivitySummary {
  const weekStartStr = addDaysToKey(todayStr, -6);

  let todayFocusMinutes = 0;
  let weeklyFocusMinutes = 0;
  let todayFocusSessions = 0;
  const focusHistory = timeTools?.focusHistory ?? [];
  for (const record of focusHistory) {
    const mins = Math.round(record.durationMs / 60_000);
    if (record.dateKey === todayStr) {
      todayFocusMinutes += mins;
      todayFocusSessions += 1;
    }
    if (record.dateKey >= weekStartStr && record.dateKey <= todayStr) {
      weeklyFocusMinutes += mins;
    }
  }

  const habitStats = habitWorkspace
    ? dailySummary(habitWorkspace.habits, habitWorkspace, todayStr, todayStr)
    : null;
  const hasHabitData = Boolean(habitWorkspace && habitWorkspace.habits.length > 0);

  const flashcardsDueToday = flashcards
    ? flashcards.reviewItems.filter(
        (item) => !item.suspended && item.nextReviewAt <= nowMs
      ).length
    : 0;
  const weekStartMs = nowMs - 7 * 86_400_000;
  const flashcardsReviewedThisWeek = flashcards
    ? flashcards.reviewLogs.filter((log) => log.reviewedAt >= weekStartMs).length
    : 0;

  return {
    hasPomodoroData: focusHistory.length > 0,
    hasHabitData,
    hasFlashcardData: Boolean(
      flashcards && (flashcards.decks.length > 0 || flashcards.reviewLogs.length > 0)
    ),
    todayFocusMinutes,
    weeklyFocusMinutes,
    todayFocusSessions,
    habitsDoneToday: habitStats?.completed ?? 0,
    habitsScheduledToday: habitStats?.scheduled ?? 0,
    flashcardsDueToday,
    flashcardsReviewedThisWeek,
  };
}

export function buildDashboardSnapshot(params: {
  scheduleStore: StoredScheduleStore | null;
  planner: PlannerWorkspaceData | null;
  habits: HabitWorkspace | null;
  gpa: GpaWorkspaceData | null;
  graduation: GraduationPlan | null;
  timeTools: PersistedTimeToolsState | null;
  flashcards: FlashcardStoreState | null;
  now?: Date;
  weekStartsOn?: 0 | 1;
}): StudentDashboardSnapshot {
  const now = params.now ?? new Date();
  const todayStr = toLocalDateKey(now);
  const nowMinutes = now.getHours() * 60 + now.getMinutes();
  const weekday = now.getDay() as Weekday;
  const weekStartsOn = params.weekStartsOn ?? 1;

  const activeSchedule = getActiveSchedule(params.scheduleStore);
  const todayClasses = buildClassesForWeekday(params.scheduleStore, weekday, nowMinutes);
  const deadlines = buildDeadlines(params.planner, params.flashcards, todayStr);
  const focusItems = buildTodaysFocus(
    todayClasses,
    deadlines,
    params.planner,
    params.flashcards,
    todayStr,
    now.getTime()
  );
  const weeklyDays = buildWeeklyOverview(
    params.scheduleStore,
    params.planner,
    params.flashcards,
    todayStr,
    weekStartsOn
  );
  const academicProgress = buildAcademicProgress(
    params.gpa,
    params.graduation,
    params.scheduleStore,
    todayStr
  );
  const studyActivity = buildStudyActivity(
    params.timeTools,
    params.habits,
    params.flashcards,
    todayStr,
    now.getTime()
  );

  return {
    todayStr,
    nowMinutes,
    detectedSemester:
      activeSchedule?.settings.semester || academicProgress.currentSemester,
    detectedStudentName: activeSchedule?.settings.studentName || null,
    hasScheduleData: Boolean(
      activeSchedule &&
      (activeSchedule.courses.length > 0 || activeSchedule.sessions.length > 0)
    ),
    hasPlannerData: Boolean(
      params.planner &&
      (params.planner.tasks.length > 0 || params.planner.blocks.length > 0)
    ),
    todayClasses,
    deadlines,
    focusItems,
    weeklyDays,
    academicProgress,
    studyActivity,
  };
}
