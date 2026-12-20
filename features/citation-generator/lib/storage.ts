import { createCitationId } from "./normalizer.ts";
import type { BibliographyProject } from "./types.ts";

const DB_NAME = "ramupod-citations-v1";
const STORE_NAME = "store";
const STORE_KEY = "projects";
const LS_FALLBACK_KEY = "ramupod-citations-fallback-v1";

export interface CitationStoreState {
  version: 1;
  activeProjectId: string;
  projects: BibliographyProject[];
}

export function createEmptyProject(name = "My Bibliography"): BibliographyProject {
  return {
    id: createCitationId("proj"),
    name,
    styleId: "apa-7",
    locale: "en-US",
    items: [],
    customStyles: [],
    updatedAt: Date.now(),
  };
}

export function createDefaultCitationStore(): CitationStoreState {
  const proj = createEmptyProject("My Bibliography");
  return {
    version: 1,
    activeProjectId: proj.id,
    projects: [proj],
  };
}

function openDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(DB_NAME, 1);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(STORE_NAME)) {
        db.createObjectStore(STORE_NAME);
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

export async function loadCitationStore(): Promise<CitationStoreState> {
  if (typeof window === "undefined") return createDefaultCitationStore();

  try {
    if ("indexedDB" in window) {
      const db = await openDb();
      const result = await new Promise<CitationStoreState | undefined>(
        (resolve, reject) => {
          const tx = db.transaction(STORE_NAME, "readonly");
          const store = tx.objectStore(STORE_NAME);
          const req = store.get(STORE_KEY);
          req.onsuccess = () => resolve(req.result as CitationStoreState | undefined);
          req.onerror = () => reject(req.error);
        }
      );
      db.close();
      if (result && Array.isArray(result.projects) && result.projects.length > 0) {
        return result;
      }
    }
  } catch {
    // Fallback to localStorage
  }

  try {
    const raw = localStorage.getItem(LS_FALLBACK_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as CitationStoreState;
      if (Array.isArray(parsed.projects) && parsed.projects.length > 0) {
        return parsed;
      }
    }
  } catch {
    // Ignore
  }

  return createDefaultCitationStore();
}

export async function saveCitationStore(state: CitationStoreState): Promise<boolean> {
  if (typeof window === "undefined") return false;
  let saved = false;

  try {
    if ("indexedDB" in window) {
      const db = await openDb();
      await new Promise<void>((resolve, reject) => {
        const tx = db.transaction(STORE_NAME, "readwrite");
        const store = tx.objectStore(STORE_NAME);
        store.put(state, STORE_KEY);
        tx.oncomplete = () => resolve();
        tx.onerror = () => reject(tx.error);
      });
      db.close();
      saved = true;
    }
  } catch {
    // Try localStorage fallback
  }

  try {
    localStorage.setItem(LS_FALLBACK_KEY, JSON.stringify(state));
    saved = true;
  } catch {
    // Ignore quota error
  }

  return saved;
}

export async function clearCitationStore(): Promise<void> {
  if (typeof window === "undefined") return;
  try {
    localStorage.removeItem(LS_FALLBACK_KEY);
  } catch {
    // Ignore
  }
  try {
    if ("indexedDB" in window) {
      const db = await openDb();
      await new Promise<void>((resolve, reject) => {
        const tx = db.transaction(STORE_NAME, "readwrite");
        tx.objectStore(STORE_NAME).delete(STORE_KEY);
        tx.oncomplete = () => resolve();
        tx.onerror = () => reject(tx.error);
      });
      db.close();
    }
  } catch {
    // Ignore
  }
}
