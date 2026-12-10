import type { Brand, Project, Theme } from "./project";

type BrandKit = { id: string; name: string; brand: Brand; theme: Theme };
type Store = "projects" | "kits";

function openStudio() {
  return new Promise<IDBDatabase>((resolve, reject) => {
    const request = indexedDB.open("ramupod-carousel", 1);
    request.onupgradeneeded = () => {
      const database = request.result;
      database.createObjectStore("projects", { keyPath: "id" });
      database.createObjectStore("kits", { keyPath: "id" });
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
    request.onblocked = () => reject(new Error("storage-blocked"));
  });
}

async function runTransaction<T>(
  name: Store,
  mode: IDBTransactionMode,
  operation: (store: IDBObjectStore) => IDBRequest<T>
) {
  const database = await openStudio();
  try {
    return await new Promise<T>((resolve, reject) => {
      const transaction = database.transaction(name, mode);
      const request = operation(transaction.objectStore(name));
      transaction.oncomplete = () => resolve(request.result);
      transaction.onabort = () => reject(transaction.error);
      transaction.onerror = () => reject(transaction.error);
    });
  } finally {
    database.close();
  }
}
export function listProjects() {
  return runTransaction<Project[]>("projects", "readonly", (store) => store.getAll());
}
export function saveProject(project: Project) {
  return runTransaction("projects", "readwrite", (store) => store.put(project));
}
export function deleteProject(id: string) {
  return runTransaction("projects", "readwrite", (store) => store.delete(id));
}
export function listKits() {
  return runTransaction<BrandKit[]>("kits", "readonly", (store) => store.getAll());
}
export function saveKit(kit: BrandKit) {
  return runTransaction("kits", "readwrite", (store) => store.put(kit));
}
export function deleteKit(id: string) {
  return runTransaction("kits", "readwrite", (store) => store.delete(id));
}
export async function clearStudio() {
  await Promise.all([
    runTransaction("projects", "readwrite", (store) => store.clear()),
    runTransaction("kits", "readwrite", (store) => store.clear()),
  ]);
}
export type { BrandKit };
