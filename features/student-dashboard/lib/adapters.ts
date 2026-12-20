import { loadScheduleStore } from "../../class-schedule-maker/lib/storage";
import { loadFlashcardStore } from "../../flashcard-maker/lib/storage";
import { loadLocalGpaWorkspace } from "../../gpa-ipk-simulator/lib/storage";
import { readPlan, type Plan as GraduationPlan } from "../../graduation-planner/plan";
import {
  openStore as openHabitStore,
  readStore as readHabitStore,
} from "../../habit-tracker/lib/storage";
import type { Workspace as HabitWorkspace } from "../../habit-tracker/lib/model";
import {
  emptyWorkspace,
  newTask,
  type PlannerWorkspaceData,
  type Priority,
} from "../../planner/lib/model";
import {
  openPlannerStore,
  readLocalFallback as readPlannerFallback,
  readPlannerStore,
  savePlannerStore,
  writeLocalFallback as writePlannerFallback,
} from "../../planner/lib/storage";
import { loadTimeToolsState } from "../../time-tools/services/persistence-manager";
import { buildDashboardSnapshot } from "./engine";
import type { DashboardPreferences, StudentDashboardSnapshot } from "./types";

export const DASHBOARD_PREFS_STORAGE_KEY = "ramupod-student-dashboard-prefs-v1";
const GRADUATION_STORAGE_KEY = "ramupod:graduation-planner:v1";

export function createDefaultPreferences(): DashboardPreferences {
  return {
    version: 1,
    studentName: "",
    semesterLabel: "",
    onboardingDismissed: false,
    weekStartsOn: 1,
    visibleSections: {
      focus: true,
      schedule: true,
      deadlines: true,
      weekly: true,
      progress: true,
      studyActivity: true,
      quickAccess: true,
    },
  };
}

export function loadDashboardPreferences(): DashboardPreferences {
  const defaults = createDefaultPreferences();
  if (typeof window === "undefined") return defaults;
  try {
    const raw = localStorage.getItem(DASHBOARD_PREFS_STORAGE_KEY);
    if (!raw) return defaults;
    const parsed = JSON.parse(raw) as Partial<DashboardPreferences>;
    return {
      version: 1,
      studentName: typeof parsed.studentName === "string" ? parsed.studentName : "",
      semesterLabel: typeof parsed.semesterLabel === "string" ? parsed.semesterLabel : "",
      onboardingDismissed: Boolean(parsed.onboardingDismissed),
      weekStartsOn: parsed.weekStartsOn === 0 ? 0 : 1,
      visibleSections: {
        ...defaults.visibleSections,
        ...(parsed.visibleSections ?? {}),
      },
    };
  } catch {
    return defaults;
  }
}

export function saveDashboardPreferences(prefs: DashboardPreferences): void {
  if (typeof window === "undefined") return;
  try {
    localStorage.setItem(DASHBOARD_PREFS_STORAGE_KEY, JSON.stringify(prefs));
  } catch {
    // Ignore storage quota errors
  }
}

export function resetDashboardPreferences(): DashboardPreferences {
  const defaults = createDefaultPreferences();
  if (typeof window !== "undefined") {
    try {
      localStorage.removeItem(DASHBOARD_PREFS_STORAGE_KEY);
    } catch {
      // Ignore
    }
  }
  return defaults;
}

async function loadPlannerDataSafe(): Promise<PlannerWorkspaceData | null> {
  if (typeof window === "undefined") return null;
  try {
    const db = await openPlannerStore();
    try {
      const entry = await readPlannerStore(db);
      if (entry) return entry.data;
    } finally {
      db.close();
    }
  } catch {
    // Fall back to localStorage below
  }
  return readPlannerFallback() ?? null;
}

async function loadHabitDataSafe(): Promise<HabitWorkspace | null> {
  if (typeof window === "undefined" || typeof indexedDB === "undefined") return null;
  try {
    const db = await openHabitStore();
    try {
      const entry = await readHabitStore(db);
      return entry?.data ?? null;
    } finally {
      db.close();
    }
  } catch {
    return null;
  }
}

function loadGraduationPlanSafe(): GraduationPlan | null {
  if (typeof window === "undefined") return null;
  try {
    return readPlan(localStorage.getItem(GRADUATION_STORAGE_KEY));
  } catch {
    return null;
  }
}

export async function loadStudentDashboardSnapshot(
  weekStartsOn: 0 | 1 = 1
): Promise<StudentDashboardSnapshot> {
  const scheduleStore = loadScheduleStore();
  const gpa = loadLocalGpaWorkspace();
  const graduation = loadGraduationPlanSafe();
  const timeTools = typeof window !== "undefined" ? loadTimeToolsState() : null;

  const [planner, habits, flashcards] = await Promise.all([
    loadPlannerDataSafe(),
    loadHabitDataSafe(),
    loadFlashcardStore().catch(() => null),
  ]);

  return buildDashboardSnapshot({
    scheduleStore,
    planner,
    habits,
    gpa,
    graduation,
    timeTools,
    flashcards,
    weekStartsOn,
  });
}

async function updatePlannerData(
  updater: (current: PlannerWorkspaceData) => PlannerWorkspaceData
): Promise<boolean> {
  if (typeof window === "undefined") return false;
  try {
    const db = await openPlannerStore();
    try {
      const existing = await readPlannerStore(db);
      const baseData = existing?.data ?? readPlannerFallback() ?? emptyWorkspace();
      const nextData = updater(baseData);
      const nextRevision = (existing?.revision ?? 0) + 1;
      await savePlannerStore(db, { revision: nextRevision, data: nextData }, !existing);
      writePlannerFallback(nextData);
      return true;
    } finally {
      db.close();
    }
  } catch {
    const fallback = readPlannerFallback() ?? emptyWorkspace();
    const nextData = updater(fallback);
    writePlannerFallback(nextData);
    return true;
  }
}

export async function togglePlannerTaskCompletion(
  taskId: string,
  completed: boolean
): Promise<boolean> {
  const nowIso = new Date().toISOString();
  return updatePlannerData((workspace) => ({
    ...workspace,
    tasks: workspace.tasks.map((task) =>
      task.id === taskId && task.recurrence === null
        ? {
            ...task,
            status: completed ? "completed" : "todo",
            updatedAt: nowIso,
          }
        : task
    ),
  }));
}

export async function quickAddPlannerTask(params: {
  title: string;
  dueDate: string;
  priority: Priority;
}): Promise<boolean> {
  const trimmed = params.title.trim();
  if (!trimmed) return false;
  return updatePlannerData((workspace) => {
    const studyCategory =
      workspace.categories.find((c) => /study|academ|kuliah|tugas/i.test(c.name))?.id ??
      workspace.categories[0]?.id ??
      "work";
    const task = newTask({
      title: trimmed,
      dueDate: params.dueDate || null,
      priority: params.priority,
      categoryId: studyCategory,
    });
    return {
      ...workspace,
      tasks: [task, ...workspace.tasks],
    };
  });
}
