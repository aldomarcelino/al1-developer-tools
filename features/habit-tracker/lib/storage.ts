import { restoreWorkspace, type Workspace } from "./model.ts";

type Entry = { revision: number; data: Workspace };

export function openStore() {
  return new Promise<IDBDatabase>((resolve, reject) => {
    const request = indexedDB.open("ramupod-habit-tracker", 1);
    request.onupgradeneeded = () => request.result.createObjectStore("workspace");
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
    request.onblocked = () => reject(new Error("Storage blocked"));
  });
}

export function readStore(db: IDBDatabase) {
  return new Promise<Entry | undefined>((resolve, reject) => {
    const request = db.transaction("workspace").objectStore("workspace").get("current");
    request.onsuccess = () => {
      try {
        const entry = request.result;
        if (!entry) return resolve(undefined);
        if (!Number.isSafeInteger(entry.revision) || entry.revision < 1)
          throw new Error("Invalid revision");
        resolve({ revision: entry.revision, data: restoreWorkspace(entry.data) });
      } catch (error) {
        reject(error);
      }
    };
    request.onerror = () => reject(request.error);
  });
}

export function saveStore(db: IDBDatabase, entry: Entry, replaceCorrupt = false) {
  return new Promise<void>((resolve, reject) => {
    const transaction = db.transaction("workspace", "readwrite");
    const store = transaction.objectStore("workspace");
    const read = store.get("current");
    let conflict = false;
    read.onsuccess = () => {
      if (!replaceCorrupt && (read.result?.revision ?? 0) !== entry.revision - 1) {
        conflict = true;
        transaction.abort();
        return;
      }
      if (replaceCorrupt && Number.isSafeInteger(read.result?.revision))
        entry.revision = Math.max(entry.revision, read.result.revision + 1);
      store.put(entry, "current");
    };
    transaction.oncomplete = () => resolve();
    transaction.onabort = () =>
      reject(conflict ? new Error("conflict") : transaction.error);
    transaction.onerror = () => reject(transaction.error);
  });
}
