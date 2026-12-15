import { createEmptyProject } from "./engine.ts";
import type { ResearchWorkspaceData } from "./types.ts";

const META_LS_KEY = "ramupod-research-manager-v1";
const PDF_DB_NAME = "ramupod-research-pdfs";
const PDF_STORE = "attachments";

export function saveResearchWorkspace(data: ResearchWorkspaceData): void {
  try {
    if (typeof localStorage === "undefined") return;
    localStorage.setItem(META_LS_KEY, JSON.stringify(data));
  } catch {
    // Handle quota errors gracefully
  }
}

export function loadResearchWorkspace(): ResearchWorkspaceData | null {
  try {
    if (typeof localStorage === "undefined") return null;
    const raw = localStorage.getItem(META_LS_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as ResearchWorkspaceData;
    if (
      !parsed ||
      typeof parsed !== "object" ||
      !Array.isArray(parsed.projects)
    ) {
      return null;
    }
    if (parsed.projects.length > 0) return parsed;
    const project = createEmptyProject();
    return { ...parsed, projects: [project], activeProjectId: project.id };
  } catch {
    return null;
  }
}

export function clearResearchWorkspace(): void {
  try {
    if (typeof localStorage !== "undefined") {
      localStorage.removeItem(META_LS_KEY);
    }
  } catch {
    // ignore
  }
}

function openPdfDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    if (typeof indexedDB === "undefined") {
      reject(new Error("IndexedDB unavailable"));
      return;
    }
    const req = indexedDB.open(PDF_DB_NAME, 1);
    req.onupgradeneeded = () => {
      if (!req.result.objectStoreNames.contains(PDF_STORE)) {
        req.result.createObjectStore(PDF_STORE);
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error ?? new Error("PDF DB open error"));
  });
}

export async function savePdfAttachment(
  referenceId: string,
  file: Blob
): Promise<void> {
  const db = await openPdfDb();
  try {
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(PDF_STORE, "readwrite");
      tx.objectStore(PDF_STORE).put(file, referenceId);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
  } finally {
    db.close();
  }
}

export async function loadPdfAttachment(referenceId: string): Promise<Blob | null> {
  const db = await openPdfDb();
  try {
    return await new Promise<Blob | null>((resolve, reject) => {
      const req = db.transaction(PDF_STORE).objectStore(PDF_STORE).get(referenceId);
      req.onsuccess = () => resolve((req.result as Blob | undefined) ?? null);
      req.onerror = () => reject(req.error);
    });
  } finally {
    db.close();
  }
}

export async function deletePdfAttachment(referenceId: string): Promise<void> {
  const db = await openPdfDb();
  try {
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(PDF_STORE, "readwrite");
      tx.objectStore(PDF_STORE).delete(referenceId);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
  } finally {
    db.close();
  }
}
