import { SALARY_SESSIONS_KEY as STORAGE_KEY } from "@/lib/browser/tool-storage-keys";
import type { SavedComparisonSession } from "./types.ts";

export function loadSavedSessions(): SavedComparisonSession[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter((item): item is SavedComparisonSession =>
      Boolean(item && typeof item.id === "string" && Array.isArray(item.offers))
    );
  } catch {
    return [];
  }
}

export function persistSavedSessions(sessions: SavedComparisonSession[]): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(sessions));
  } catch {
    // Ignore storage quota errors gracefully
  }
}

export function clearAllSavedSessions(): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.removeItem(STORAGE_KEY);
  } catch {
    // Ignore
  }
}
