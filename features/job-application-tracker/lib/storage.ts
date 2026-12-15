import {
  APPLICATION_PRIORITIES,
  APPLICATION_STAGES,
  type ApplicationStage,
  type TrackerStoreData,
  type UserPreferences,
} from "../types.ts";
import {
  createDefaultPreferences,
  createEmptyStore,
  DEFAULT_VISIBLE_COLUMNS,
  STORE_VERSION,
} from "./model.ts";

const DB_NAME = "ramupod-job-tracker";
const DB_VERSION = 1;
const STORE_NAME = "workspace";
const RECORD_KEY = "state";
export const LOCAL_STORAGE_KEY = "ramupod:job-application-tracker:v1";

function openTrackerDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    if (typeof indexedDB === "undefined") {
      reject(new Error("IndexedDB unavailable"));
      return;
    }
    const request = indexedDB.open(DB_NAME, DB_VERSION);
    request.onupgradeneeded = () => {
      const db = request.result;
      if (!db.objectStoreNames.contains(STORE_NAME)) {
        db.createObjectStore(STORE_NAME);
      }
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error ?? new Error("IndexedDB open failed"));
  });
}

export function migrateTrackerData(raw: unknown): TrackerStoreData | null {
  if (!raw || typeof raw !== "object") return null;
  const obj = raw as Record<string, unknown>;
  const base = createEmptyStore(Boolean(obj.isDemoMode));
  const defaultPrefs = createDefaultPreferences();

  const rawPrefs = (
    obj.preferences && typeof obj.preferences === "object" ? obj.preferences : {}
  ) as Partial<UserPreferences>;

  const validViews = new Set(["board", "list", "calendar", "insights"]);
  const preferredView =
    rawPrefs.preferredView && validViews.has(rawPrefs.preferredView)
      ? rawPrefs.preferredView
      : defaultPrefs.preferredView;

  const preferences: UserPreferences = {
    preferredView,
    followUpDays:
      typeof rawPrefs.followUpDays === "number" && rawPrefs.followUpDays >= 1
        ? Math.min(90, Math.round(rawPrefs.followUpDays))
        : defaultPrefs.followUpDays,
    followUpRemindersEnabled:
      typeof rawPrefs.followUpRemindersEnabled === "boolean"
        ? rawPrefs.followUpRemindersEnabled
        : defaultPrefs.followUpRemindersEnabled,
    hideTerminalStages:
      typeof rawPrefs.hideTerminalStages === "boolean"
        ? rawPrefs.hideTerminalStages
        : defaultPrefs.hideTerminalStages,
    collapsedStages: Array.isArray(rawPrefs.collapsedStages)
      ? rawPrefs.collapsedStages.filter((s): s is ApplicationStage =>
          (APPLICATION_STAGES as readonly string[]).includes(s)
        )
      : [],
    visibleColumns:
      Array.isArray(rawPrefs.visibleColumns) && rawPrefs.visibleColumns.length > 0
        ? rawPrefs.visibleColumns.filter((c): c is string => typeof c === "string")
        : [...DEFAULT_VISIBLE_COLUMNS],
    weeklyGoal: {
      enabled:
        typeof rawPrefs.weeklyGoal?.enabled === "boolean"
          ? rawPrefs.weeklyGoal.enabled
          : defaultPrefs.weeklyGoal.enabled,
      target:
        typeof rawPrefs.weeklyGoal?.target === "number" && rawPrefs.weeklyGoal.target >= 1
          ? Math.min(100, Math.round(rawPrefs.weeklyGoal.target))
          : defaultPrefs.weeklyGoal.target,
    },
  };

  const applications = Array.isArray(obj.applications)
    ? obj.applications
        .filter((item): item is Record<string, unknown> =>
          Boolean(item && typeof item === "object")
        )
        .filter(
          (item) =>
            typeof item.id === "string" &&
            typeof item.companyName === "string" &&
            typeof item.jobTitle === "string"
        )
        .map((item, idx) => {
          const stage = (APPLICATION_STAGES as readonly string[]).includes(
            String(item.stage)
          )
            ? (item.stage as ApplicationStage)
            : "applied";
          const priority = (APPLICATION_PRIORITIES as readonly string[]).includes(
            String(item.priority)
          )
            ? (item.priority as TrackerStoreData["applications"][number]["priority"])
            : "medium";
          const nowIso = new Date().toISOString();
          return {
            ...item,
            stage,
            priority,
            tags: Array.isArray(item.tags)
              ? item.tags.filter((t): t is string => typeof t === "string")
              : [],
            portfolioLinks: Array.isArray(item.portfolioLinks)
              ? item.portfolioLinks.filter((l): l is string => typeof l === "string")
              : [],
            archived: Boolean(item.archived),
            order: typeof item.order === "number" ? item.order : idx,
            createdAt: typeof item.createdAt === "string" ? item.createdAt : nowIso,
            updatedAt: typeof item.updatedAt === "string" ? item.updatedAt : nowIso,
            stageUpdatedAt:
              typeof item.stageUpdatedAt === "string" ? item.stageUpdatedAt : nowIso,
          } as TrackerStoreData["applications"][number];
        })
    : [];

  const appIds = new Set(applications.map((a) => a.id));

  const stageHistory = Array.isArray(obj.stageHistory)
    ? obj.stageHistory.filter(
        (h): h is TrackerStoreData["stageHistory"][number] =>
          Boolean(h && typeof h === "object") &&
          typeof h.id === "string" &&
          typeof h.applicationId === "string" &&
          appIds.has(h.applicationId) &&
          (APPLICATION_STAGES as readonly string[]).includes(String(h.toStage))
      )
    : [];

  const events = Array.isArray(obj.events)
    ? obj.events.filter(
        (e): e is TrackerStoreData["events"][number] =>
          Boolean(e && typeof e === "object") &&
          typeof e.id === "string" &&
          typeof e.applicationId === "string" &&
          appIds.has(e.applicationId) &&
          typeof e.title === "string" &&
          typeof e.dateTime === "string"
      )
    : [];

  const tasks = Array.isArray(obj.tasks)
    ? obj.tasks.filter(
        (t): t is TrackerStoreData["tasks"][number] =>
          Boolean(t && typeof t === "object") &&
          typeof t.id === "string" &&
          typeof t.applicationId === "string" &&
          appIds.has(t.applicationId) &&
          typeof t.title === "string"
      )
    : [];

  return {
    ...base,
    version: STORE_VERSION,
    applications,
    stageHistory,
    events,
    tasks,
    preferences,
    isDemoMode: Boolean(obj.isDemoMode),
  };
}

export async function loadTrackerStore(): Promise<{
  data: TrackerStoreData;
  storageFailed: boolean;
}> {
  try {
    const db = await openTrackerDb();
    const record = await new Promise<unknown>((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, "readonly");
      const store = tx.objectStore(STORE_NAME);
      const req = store.get(RECORD_KEY);
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => reject(req.error);
    });
    db.close();
    const migrated = migrateTrackerData(record);
    if (migrated) return { data: migrated, storageFailed: false };
  } catch {
    // Fall back to localStorage below
  }

  try {
    if (typeof localStorage !== "undefined") {
      const raw = localStorage.getItem(LOCAL_STORAGE_KEY);
      if (raw) {
        const parsed = migrateTrackerData(JSON.parse(raw));
        if (parsed) return { data: parsed, storageFailed: false };
      }
    }
    return { data: createEmptyStore(false), storageFailed: false };
  } catch {
    return { data: createEmptyStore(false), storageFailed: true };
  }
}

export async function saveTrackerStore(data: TrackerStoreData): Promise<boolean> {
  let saved = false;

  try {
    if (typeof localStorage !== "undefined") {
      localStorage.setItem(LOCAL_STORAGE_KEY, JSON.stringify(data));
      saved = true;
    }
  } catch {
    // Ignore localStorage quota or disabled errors; try IndexedDB
  }

  try {
    const db = await openTrackerDb();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, "readwrite");
      const store = tx.objectStore(STORE_NAME);
      store.put(data, RECORD_KEY);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
    db.close();
    saved = true;
  } catch {
    // Fallback already attempted
  }

  return saved;
}

export async function clearTrackerStore(): Promise<void> {
  try {
    if (typeof localStorage !== "undefined") {
      localStorage.removeItem(LOCAL_STORAGE_KEY);
    }
  } catch {
    // ignore
  }
  try {
    const db = await openTrackerDb();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, "readwrite");
      tx.objectStore(STORE_NAME).delete(RECORD_KEY);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
    db.close();
  } catch {
    // ignore
  }
}
