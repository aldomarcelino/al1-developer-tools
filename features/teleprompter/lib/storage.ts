import { BRAND_COLORS } from "../../../lib/brand-colors.ts";
import {
  createScriptFromTemplate,
  defaultDisplaySettings,
  makeTeleprompterId,
  SCRIPT_TEMPLATES,
} from "./templates.ts";
import type { TeleprompterScript, TeleprompterWorkspaceData } from "./types.ts";

const STORAGE_KEY = "ramupod-teleprompter-v1";

export function createEmptyScript(
  title = "Untitled Script",
  content = ""
): TeleprompterScript {
  const now = new Date().toISOString();
  return {
    id: makeTeleprompterId(),
    title,
    content,
    description: "",
    category: "General",
    tags: [],
    color: BRAND_COLORS.orange,
    favorite: false,
    wpm: 150,
    settings: defaultDisplaySettings(),
    lastScrollProgress: 0,
    createdAt: now,
    updatedAt: now,
  };
}

export function createInitialTeleprompterWorkspace(
  locale: "en" | "id" = "en"
): TeleprompterWorkspaceData {
  const starter = createScriptFromTemplate(SCRIPT_TEMPLATES[0], locale);
  return {
    schemaVersion: 1,
    activeScriptId: starter.id,
    scripts: [starter],
    sessions: [],
    onboardingDismissed: false,
  };
}

export function saveTeleprompterWorkspace(data: TeleprompterWorkspaceData): void {
  try {
    if (typeof localStorage === "undefined") return;
    localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
  } catch {
    // ignore storage quota errors
  }
}

export function loadTeleprompterWorkspace(
  locale: "en" | "id"
): TeleprompterWorkspaceData | null {
  try {
    if (typeof localStorage === "undefined") return null;
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as TeleprompterWorkspaceData;
    if (!parsed || typeof parsed !== "object" || !Array.isArray(parsed.scripts)) {
      return null;
    }
    if (parsed.scripts.length > 0) return parsed;
    const { scripts, activeScriptId } = createInitialTeleprompterWorkspace(locale);
    return { ...parsed, scripts, activeScriptId };
  } catch {
    return null;
  }
}

export function exportTeleprompterJson(data: TeleprompterWorkspaceData): string {
  return JSON.stringify(
    {
      ramupodTool: "teleprompter",
      exportedAt: new Date().toISOString(),
      ...data,
    },
    null,
    2
  );
}

export function parseTeleprompterBackupJson(rawText: string): TeleprompterWorkspaceData {
  const parsed = JSON.parse(rawText) as TeleprompterWorkspaceData;
  if (
    !parsed ||
    typeof parsed !== "object" ||
    !Array.isArray(parsed.scripts) ||
    parsed.scripts.length === 0
  ) {
    throw new Error("Invalid Teleprompter backup file.");
  }
  return {
    schemaVersion: 1,
    activeScriptId: parsed.activeScriptId || parsed.scripts[0].id,
    scripts: parsed.scripts,
    sessions: Array.isArray(parsed.sessions) ? parsed.sessions : [],
    onboardingDismissed: Boolean(parsed.onboardingDismissed),
  };
}
