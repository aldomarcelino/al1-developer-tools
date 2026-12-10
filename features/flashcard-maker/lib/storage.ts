import type { FlashcardStoreState } from "./types.ts";

const DB_NAME = "ramupod-flashcards-v1";
const STORE_NAME = "store";
const STORE_KEY = "root";
const LS_FALLBACK_KEY = "ramupod-flashcards-fallback-v1";

export function createEmptyFlashcardStore(): FlashcardStoreState {
  return {
    version: 1,
    decks: [],
    cards: [],
    reviewItems: [],
    reviewLogs: [],
    examPlans: [],
    preferences: {
      dailyNewLimit: 20,
      simpleAssessmentMode: false,
      keyboardShortcuts: true,
      speechRate: 1,
    },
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

export function migrateFlashcardStore(raw: unknown): FlashcardStoreState | null {
  if (!raw || typeof raw !== "object") return null;
  const obj = raw as Partial<FlashcardStoreState>;
  if (!Array.isArray(obj.decks) || !Array.isArray(obj.cards)) return null;
  const base = createEmptyFlashcardStore();
  return {
    ...base,
    decks: obj.decks,
    cards: obj.cards,
    reviewItems: Array.isArray(obj.reviewItems) ? obj.reviewItems : [],
    reviewLogs: Array.isArray(obj.reviewLogs) ? obj.reviewLogs : [],
    examPlans: Array.isArray(obj.examPlans) ? obj.examPlans : [],
    preferences: { ...base.preferences, ...(obj.preferences ?? {}) },
  };
}

export async function loadFlashcardStore(): Promise<FlashcardStoreState> {
  if (typeof window === "undefined") return createEmptyFlashcardStore();

  try {
    if ("indexedDB" in window) {
      const db = await openDb();
      const result = await new Promise<unknown>((resolve, reject) => {
        const tx = db.transaction(STORE_NAME, "readonly");
        const req = tx.objectStore(STORE_NAME).get(STORE_KEY);
        req.onsuccess = () => resolve(req.result);
        req.onerror = () => reject(req.error);
      });
      db.close();
      const migrated = migrateFlashcardStore(result);
      if (migrated) return migrated;
    }
  } catch {
    // Fallback to localStorage
  }

  try {
    const raw = localStorage.getItem(LS_FALLBACK_KEY);
    if (raw) {
      const migrated = migrateFlashcardStore(JSON.parse(raw));
      if (migrated) return migrated;
    }
  } catch {
    // Ignore
  }

  return createEmptyFlashcardStore();
}

export async function saveFlashcardStore(state: FlashcardStoreState): Promise<boolean> {
  if (typeof window === "undefined") return false;
  let saved = false;

  try {
    if ("indexedDB" in window) {
      const db = await openDb();
      await new Promise<void>((resolve, reject) => {
        const tx = db.transaction(STORE_NAME, "readwrite");
        tx.objectStore(STORE_NAME).put(state, STORE_KEY);
        tx.oncomplete = () => resolve();
        tx.onerror = () => reject(tx.error);
      });
      db.close();
      saved = true;
    }
  } catch {
    // Fallback
  }

  try {
    localStorage.setItem(LS_FALLBACK_KEY, JSON.stringify(state));
    saved = true;
  } catch {
    // Quota error
  }

  return saved;
}

export async function clearFlashcardStore(): Promise<void> {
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
