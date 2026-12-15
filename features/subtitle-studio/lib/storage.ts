import { SUBTITLE_PROJECTS_KEY as PROJECTS_KEY } from "@/lib/browser/tool-storage-keys";
import type { SubtitleProject } from "./types.ts";

export function loadSavedProjects(): SubtitleProject[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = window.localStorage.getItem(PROJECTS_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter((p): p is SubtitleProject =>
      Boolean(p && typeof p.id === "string" && Array.isArray(p.tracks))
    );
  } catch {
    return [];
  }
}

export function persistProjects(projects: SubtitleProject[]): boolean {
  if (typeof window === "undefined") return false;
  try {
    window.localStorage.setItem(PROJECTS_KEY, JSON.stringify(projects));
    return true;
  } catch {
    return false;
  }
}

export function clearAllSubtitleProjects(): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.removeItem(PROJECTS_KEY);
  } catch {
    // Ignore
  }
}

export function validateProjectBackupJson(raw: string): SubtitleProject {
  const parsed = JSON.parse(raw);
  if (!parsed || typeof parsed.id !== "string" || !Array.isArray(parsed.tracks)) {
    throw new Error("Invalid Subtitle Studio project backup.");
  }
  return parsed as SubtitleProject;
}
