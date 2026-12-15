import { emptyWorkspace, restoreWorkspace, type PlannerWorkspaceData } from "./model.ts";

const DB_NAME = "ramupod-planner";
const STORE_NAME = "workspace";
const CURRENT_KEY = "current";
const LS_FALLBACK_KEY = "ramupod-planner-fallback-v1";

export type StoredEntry = {
  revision: number;
  data: PlannerWorkspaceData;
};

export function openPlannerStore(): Promise<IDBDatabase> {
  return new Promise<IDBDatabase>((resolve, reject) => {
    if (typeof indexedDB === "undefined") {
      reject(new Error("IndexedDB unavailable"));
      return;
    }
    const request = indexedDB.open(DB_NAME, 1);
    request.onupgradeneeded = () => {
      if (!request.result.objectStoreNames.contains(STORE_NAME)) {
        request.result.createObjectStore(STORE_NAME);
      }
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error ?? new Error("IndexedDB open error"));
    request.onblocked = () => reject(new Error("Storage blocked"));
  });
}

export function readPlannerStore(db: IDBDatabase): Promise<StoredEntry | undefined> {
  return new Promise<StoredEntry | undefined>((resolve, reject) => {
    const request = db.transaction(STORE_NAME).objectStore(STORE_NAME).get(CURRENT_KEY);
    request.onsuccess = () => {
      try {
        const entry = request.result;
        if (!entry) return resolve(undefined);
        if (!Number.isSafeInteger(entry.revision) || entry.revision < 1) {
          throw new Error("Invalid revision");
        }
        resolve({
          revision: entry.revision,
          data: restoreWorkspace(entry.data),
        });
      } catch (error) {
        reject(error);
      }
    };
    request.onerror = () => reject(request.error ?? new Error("IndexedDB read error"));
  });
}

export function savePlannerStore(
  db: IDBDatabase,
  entry: StoredEntry,
  replaceCorrupt = false
): Promise<void> {
  return new Promise<void>((resolve, reject) => {
    const transaction = db.transaction(STORE_NAME, "readwrite");
    const store = transaction.objectStore(STORE_NAME);
    const read = store.get(CURRENT_KEY);
    let conflict = false;

    read.onsuccess = () => {
      if (!replaceCorrupt && (read.result?.revision ?? 0) !== entry.revision - 1) {
        conflict = true;
        transaction.abort();
        return;
      }
      if (replaceCorrupt && Number.isSafeInteger(read.result?.revision)) {
        entry.revision = Math.max(entry.revision, read.result.revision + 1);
      }
      store.put(entry, CURRENT_KEY);
    };

    transaction.oncomplete = () => resolve();
    transaction.onabort = () =>
      reject(
        conflict ? new Error("conflict") : (transaction.error ?? new Error("Aborted"))
      );
    transaction.onerror = () => reject(transaction.error ?? new Error("Save error"));
  });
}

export function readLocalFallback(): PlannerWorkspaceData | undefined {
  try {
    if (typeof localStorage === "undefined") return undefined;
    const raw = localStorage.getItem(LS_FALLBACK_KEY);
    if (!raw) return undefined;
    return restoreWorkspace(JSON.parse(raw));
  } catch {
    return undefined;
  }
}

export function writeLocalFallback(data: PlannerWorkspaceData): void {
  try {
    if (typeof localStorage === "undefined") return;
    localStorage.setItem(LS_FALLBACK_KEY, JSON.stringify(data));
  } catch {
    // Ignore quota errors on fallback
  }
}

export function clearLocalFallback(): void {
  try {
    if (typeof localStorage === "undefined") return;
    localStorage.removeItem(LS_FALLBACK_KEY);
  } catch {
    // Ignore
  }
}

export function createInitialWorkspace(): PlannerWorkspaceData {
  return emptyWorkspace();
}
