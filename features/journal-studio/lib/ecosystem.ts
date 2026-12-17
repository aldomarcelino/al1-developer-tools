import { todayDateKey } from "./dates.ts";

export interface EcosystemImportBlock {
  source: "planner" | "habits" | "pomodoro" | "assignments" | "jobTracker";
  title: string;
  items: string[];
}

function readIndexedDbKey<T>(
  dbName: string,
  storeName: string,
  recordKey: string
): Promise<T | null> {
  if (typeof window === "undefined" || typeof indexedDB === "undefined") {
    return Promise.resolve(null);
  }
  return new Promise((resolve) => {
    try {
      const openReq = indexedDB.open(dbName);
      openReq.onerror = () => resolve(null);
      openReq.onsuccess = () => {
        const db = openReq.result;
        if (!db.objectStoreNames.contains(storeName)) {
          db.close();
          resolve(null);
          return;
        }
        try {
          const tx = db.transaction(storeName, "readonly");
          const getReq = tx.objectStore(storeName).get(recordKey);
          getReq.onsuccess = () => {
            db.close();
            resolve((getReq.result as T | undefined) ?? null);
          };
          getReq.onerror = () => {
            db.close();
            resolve(null);
          };
        } catch {
          db.close();
          resolve(null);
        }
      };
    } catch {
      resolve(null);
    }
  });
}

/**
 * Explicitly invoked only when the user clicks "Import from Ramupod".
 * Performs decoupled, read-only local storage snapshots without importing or coupling to other feature modules.
 */
export async function fetchEcosystemReflectionBlocks(
  targetDate = todayDateKey()
): Promise<EcosystemImportBlock[]> {
  if (typeof window === "undefined") return [];

  const blocks: EcosystemImportBlock[] = [];

  const [plannerBlock, habitBlock, assignmentBlock, pomodoroBlock, jobBlock] =
    await Promise.all([
      readPlannerReflection(targetDate),
      readHabitReflection(targetDate),
      readAssignmentReflection(targetDate),
      Promise.resolve(readPomodoroReflection()),
      Promise.resolve(readJobTrackerReflection()),
    ]);

  if (plannerBlock) blocks.push(plannerBlock);
  if (habitBlock) blocks.push(habitBlock);
  if (assignmentBlock) blocks.push(assignmentBlock);
  if (pomodoroBlock) blocks.push(pomodoroBlock);
  if (jobBlock) blocks.push(jobBlock);

  return blocks;
}

interface PlannerTaskSnapshot {
  title?: string;
  dueDate?: string | null;
  status?: string;
  updatedAt?: string;
}

async function readPlannerReflection(
  targetDate: string
): Promise<EcosystemImportBlock | null> {
  try {
    const entry = await readIndexedDbKey<{ data?: { tasks?: PlannerTaskSnapshot[] } }>(
      "ramupod-planner",
      "workspace",
      "current"
    );
    let tasks = entry?.data?.tasks;
    if (!Array.isArray(tasks)) {
      const raw = localStorage.getItem("ramupod-planner-fallback-v1");
      if (raw) {
        const parsed = JSON.parse(raw) as { tasks?: PlannerTaskSnapshot[] };
        tasks = parsed.tasks;
      }
    }
    if (!Array.isArray(tasks)) return null;

    const completed = tasks.filter(
      (task) =>
        task.status === "completed" &&
        (task.dueDate === targetDate ||
          (typeof task.updatedAt === "string" && task.updatedAt.startsWith(targetDate)))
    );
    const dueToday = tasks.filter(
      (task) =>
        task.dueDate === targetDate &&
        task.status !== "completed" &&
        task.status !== "cancelled"
    );

    const items: string[] = [];
    for (const task of completed.slice(0, 8)) {
      if (task.title) items.push(`Completed: ${task.title}`);
    }
    for (const task of dueToday.slice(0, 4)) {
      if (task.title) items.push(`In progress: ${task.title}`);
    }

    if (items.length === 0) return null;
    return {
      source: "planner",
      title: `Planner (${targetDate})`,
      items,
    };
  } catch {
    return null;
  }
}

interface HabitSnapshot {
  id?: string;
  name?: string;
  plans?: Array<{ state?: string }>;
}

async function readHabitReflection(
  targetDate: string
): Promise<EcosystemImportBlock | null> {
  try {
    const entry = await readIndexedDbKey<{
      data?: {
        habits?: HabitSnapshot[];
        records?: Record<string, Record<string, { status?: string; value?: number }>>;
      };
    }>("ramupod-habit-tracker", "workspace", "current");

    const workspace = entry?.data;
    if (!workspace || !Array.isArray(workspace.habits)) return null;

    const items: string[] = [];
    for (const habit of workspace.habits) {
      if (!habit.id || !habit.name) continue;
      const latestState = habit.plans?.[habit.plans.length - 1]?.state;
      if (latestState === "archived") continue;
      const rec = workspace.records?.[habit.id]?.[targetDate];
      if (!rec?.status) continue;
      const valNote = typeof rec.value === "number" ? ` (${rec.value})` : "";
      items.push(`${habit.name}: ${rec.status}${valNote}`);
    }
    if (items.length === 0) return null;
    return {
      source: "habits",
      title: `Habit Tracker (${targetDate})`,
      items: items.slice(0, 10),
    };
  } catch {
    return null;
  }
}

interface AssignmentSnapshot {
  title?: string;
  dueDate?: string;
  status?: string;
  submittedAt?: string | null;
}

async function readAssignmentReflection(
  targetDate: string
): Promise<EcosystemImportBlock | null> {
  try {
    let storeData = await readIndexedDbKey<{
      workspaces?: Array<{ assignments?: AssignmentSnapshot[] }>;
    }>("ramupod-assignment-tracker", "kv", "tracker-state-v1");

    if (!storeData) {
      const raw = localStorage.getItem("ramupod-assignment-tracker-state-v1");
      if (raw) {
        storeData = JSON.parse(raw) as {
          workspaces?: Array<{ assignments?: AssignmentSnapshot[] }>;
        };
      }
    }

    const workspaces = storeData?.workspaces;
    if (!Array.isArray(workspaces)) return null;

    const allAssignments = workspaces.flatMap((w) =>
      Array.isArray(w.assignments) ? w.assignments : []
    );
    if (allAssignments.length === 0) return null;

    const items: string[] = [];
    for (const item of allAssignments) {
      if (!item.title) continue;
      if (item.submittedAt && item.submittedAt.startsWith(targetDate)) {
        items.push(`Submitted: ${item.title}`);
      } else if (item.dueDate === targetDate) {
        items.push(`Due today (${item.status || "active"}): ${item.title}`);
      }
      if (items.length >= 6) break;
    }

    if (items.length === 0) return null;
    return {
      source: "assignments",
      title: `Assignment Tracker (${targetDate})`,
      items,
    };
  } catch {
    return null;
  }
}

function readPomodoroReflection(): EcosystemImportBlock | null {
  try {
    const raw = localStorage.getItem("ramupod-time-tools-v1");
    if (!raw) return null;
    const state = JSON.parse(raw) as {
      pomodoro?: { completedFocusSessions?: number };
      pomodoroConfig?: { focusMinutes?: number };
    };
    const sessions = state?.pomodoro?.completedFocusSessions ?? 0;
    const focusMins = state?.pomodoroConfig?.focusMinutes ?? 25;
    if (sessions <= 0) return null;
    return {
      source: "pomodoro",
      title: "Pomodoro Focus Sessions",
      items: [
        `Completed ${sessions} focus session${sessions === 1 ? "" : "s"} (${sessions * focusMins} min total)`,
      ],
    };
  } catch {
    return null;
  }
}

function readJobTrackerReflection(): EcosystemImportBlock | null {
  try {
    const raw = localStorage.getItem("ramupod:job-application-tracker:v1");
    if (!raw) return null;
    const parsed = JSON.parse(raw) as {
      applications?: Array<{
        company?: string;
        role?: string;
        stage?: string;
      }>;
    };
    const apps = parsed.applications ?? [];
    if (apps.length === 0) return null;
    const active = apps
      .filter((a) => a.stage && !["rejected", "withdrawn"].includes(a.stage))
      .slice(0, 5);
    if (active.length === 0) return null;
    return {
      source: "jobTracker",
      title: "Job Application Tracker",
      items: active.map(
        (a) => `${a.role || "Role"} @ ${a.company || "Company"} (${a.stage})`
      ),
    };
  } catch {
    return null;
  }
}
