import {
  createDefaultDesign,
  createDefaultSettings,
  createEmptySchedule,
} from "./templates.ts";
import type { ScheduleDocument } from "./types.ts";

export const SCHEDULE_STORAGE_KEY = "ramupod-class-schedules-v1";

export interface StoredScheduleStore {
  version: 1;
  activeId: string;
  schedules: ScheduleDocument[];
}

export function migrateScheduleDocument(raw: unknown): ScheduleDocument | null {
  if (!raw || typeof raw !== "object") return null;
  const obj = raw as Partial<ScheduleDocument>;
  if (
    !obj.id ||
    !obj.settings ||
    !Array.isArray(obj.courses) ||
    !Array.isArray(obj.sessions)
  ) {
    return null;
  }
  return {
    id: String(obj.id),
    version: 1,
    archived: Boolean(obj.archived),
    updatedAt: typeof obj.updatedAt === "number" ? obj.updatedAt : Date.now(),
    settings: { ...createDefaultSettings(), ...obj.settings },
    design: { ...createDefaultDesign(), ...(obj.design ?? {}) },
    courses: obj.courses,
    sessions: obj.sessions,
  };
}

export function loadScheduleStore(): StoredScheduleStore | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = localStorage.getItem(SCHEDULE_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<StoredScheduleStore>;
    if (!Array.isArray(parsed.schedules)) return null;
    const migrated = parsed.schedules
      .map(migrateScheduleDocument)
      .filter((s): s is ScheduleDocument => s !== null);
    if (migrated.length === 0) return null;
    const activeId = migrated.some((s) => s.id === parsed.activeId)
      ? String(parsed.activeId)
      : migrated[0].id;
    return {
      version: 1,
      activeId,
      schedules: migrated,
    };
  } catch {
    return null;
  }
}

export function saveScheduleStore(store: StoredScheduleStore): boolean {
  if (typeof window === "undefined") return false;
  try {
    localStorage.setItem(SCHEDULE_STORAGE_KEY, JSON.stringify(store));
    return true;
  } catch {
    return false;
  }
}

export function clearScheduleStore(): void {
  if (typeof window === "undefined") return;
  try {
    localStorage.removeItem(SCHEDULE_STORAGE_KEY);
  } catch {
    // Ignore storage errors
  }
}

export function parseScheduleBackupJson(jsonText: string): {
  schedules: ScheduleDocument[];
  error?: string;
} {
  try {
    const parsed = JSON.parse(jsonText) as unknown;
    if (Array.isArray(parsed)) {
      const list = parsed
        .map(migrateScheduleDocument)
        .filter((s): s is ScheduleDocument => s !== null);
      if (list.length === 0)
        return { schedules: [], error: "No valid schedules found in backup." };
      return { schedules: list };
    }
    if (parsed && typeof parsed === "object" && "schedules" in parsed) {
      const list = ((parsed as { schedules: unknown[] }).schedules ?? [])
        .map(migrateScheduleDocument)
        .filter((s): s is ScheduleDocument => s !== null);
      if (list.length === 0)
        return { schedules: [], error: "No valid schedules found in backup." };
      return { schedules: list };
    }
    const single = migrateScheduleDocument(parsed);
    if (single) return { schedules: [single] };
    return { schedules: [], error: "Unsupported JSON backup format." };
  } catch {
    return { schedules: [], error: "Invalid JSON file." };
  }
}

export function createInitialStore(): StoredScheduleStore {
  const existing = loadScheduleStore();
  if (existing) return existing;
  const empty = createEmptySchedule();
  return {
    version: 1,
    activeId: empty.id,
    schedules: [empty],
  };
}
