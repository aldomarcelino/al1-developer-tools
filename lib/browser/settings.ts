import { LOCALE_COOKIE_NAME, LOCALE_RESET_EVENT } from "../i18n/config.ts";
export type ThemePreference = "light" | "dark" | "system";

export const THEME_STORAGE_KEY = "al1-theme";
export const RECENT_FILES_ENABLED_KEY = "ramupod-recent-files-enabled";
export const RECENT_FILES_DATA_KEY = "ramupod-recent-files";
export const KEEP_FILE_COPIES_KEY = "ramupod-keep-file-copies";
export const RECENT_TOOLS_KEY = "ramupod-recent-tools";
export const FAVORITE_TOOLS_KEY = "ramupod-favorite-tools";
export const SETTINGS_CHANGE_EVENT = "ramupod:settings-change";
export const MAX_RECENT_TOOLS_STORED = 20;
export const MAX_RECENT_TOOLS_HOME = 8;
export const MAX_RECENT_TOOLS_SEARCH = 6;

export function isThemePreference(value: string | null): value is ThemePreference {
  return value === "light" || value === "dark" || value === "system";
}

export function getStoredThemePreference(): ThemePreference {
  if (typeof window === "undefined") return "light";
  try {
    const stored = localStorage.getItem(THEME_STORAGE_KEY);
    return isThemePreference(stored) ? stored : "light";
  } catch {
    return "light";
  }
}

export function resolveTheme(preference: ThemePreference): "light" | "dark" {
  if (preference === "dark") return "dark";
  if (preference === "light") return "light";
  if (typeof window !== "undefined" && window.matchMedia) {
    return window.matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light";
  }
  return "light";
}

export function applyThemePreference(preference: ThemePreference): "light" | "dark" {
  const resolved = resolveTheme(preference);
  if (typeof document !== "undefined") {
    document.documentElement.dataset.theme = resolved;
    const meta = document.querySelector<HTMLMetaElement>('meta[name="color-scheme"]');
    if (meta) {
      meta.content = resolved;
    } else {
      const newMeta = document.createElement("meta");
      newMeta.name = "color-scheme";
      newMeta.content = resolved;
      document.head.appendChild(newMeta);
    }
  }
  return resolved;
}

export function setThemePreference(preference: ThemePreference): "light" | "dark" {
  try {
    localStorage.setItem(THEME_STORAGE_KEY, preference);
  } catch {
    /* Storage may be disabled. */
  }
  const resolved = applyThemePreference(preference);
  if (typeof window !== "undefined") {
    window.dispatchEvent(new CustomEvent(SETTINGS_CHANGE_EVENT));
  }
  return resolved;
}

export function getBooleanSetting(key: string, defaultValue: boolean): boolean {
  if (typeof window === "undefined") return defaultValue;
  try {
    const raw = localStorage.getItem(key);
    if (raw === null) return defaultValue;
    return raw === "true";
  } catch {
    return defaultValue;
  }
}

export function setBooleanSetting(key: string, value: boolean): void {
  try {
    localStorage.setItem(key, value ? "true" : "false");
  } catch {
    /* Storage may be disabled. */
  }
  if (typeof window !== "undefined") {
    window.dispatchEvent(new CustomEvent(SETTINGS_CHANGE_EVENT));
  }
}

export function getRecentTools(): string[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = localStorage.getItem(RECENT_TOOLS_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed)
      ? parsed.filter((item): item is string => typeof item === "string")
      : [];
  } catch {
    return [];
  }
}

export function recordRecentTool(slug: string): void {
  if (!slug || typeof window === "undefined") return;
  try {
    const current = getRecentTools().filter((item) => item !== slug);
    const next = [slug, ...current].slice(0, MAX_RECENT_TOOLS_STORED);
    localStorage.setItem(RECENT_TOOLS_KEY, JSON.stringify(next));
    window.dispatchEvent(new CustomEvent(SETTINGS_CHANGE_EVENT));
  } catch {
    /* Storage may be disabled. */
  }
}

export function clearRecentTools(): void {
  try {
    localStorage.removeItem(RECENT_TOOLS_KEY);
  } catch {
    /* Storage may be disabled. */
  }
  if (typeof window !== "undefined") {
    window.dispatchEvent(new CustomEvent(SETTINGS_CHANGE_EVENT));
  }
}

export function getFavoriteTools(): string[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = localStorage.getItem(FAVORITE_TOOLS_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed)
      ? parsed.filter((item): item is string => typeof item === "string")
      : [];
  } catch {
    return [];
  }
}

export function isFavoriteTool(slug: string): boolean {
  if (!slug) return false;
  return getFavoriteTools().includes(slug);
}

export function toggleFavoriteTool(slug: string): boolean {
  if (!slug || typeof window === "undefined") return false;
  const current = getFavoriteTools();
  const exists = current.includes(slug);
  const next = exists ? current.filter((item) => item !== slug) : [slug, ...current];
  try {
    localStorage.setItem(FAVORITE_TOOLS_KEY, JSON.stringify(next));
  } catch {
    /* Storage may be disabled. */
  }
  window.dispatchEvent(new CustomEvent(SETTINGS_CHANGE_EVENT));
  return !exists;
}

export function clearFavoriteTools(): void {
  try {
    localStorage.removeItem(FAVORITE_TOOLS_KEY);
  } catch {
    /* Storage may be disabled. */
  }
  if (typeof window !== "undefined") {
    window.dispatchEvent(new CustomEvent(SETTINGS_CHANGE_EVENT));
  }
}

export function getRecentFilesCount(): number {
  if (typeof window === "undefined") return 0;
  try {
    const raw = localStorage.getItem(RECENT_FILES_DATA_KEY);
    if (!raw) return 0;
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed.length : 0;
  } catch {
    return 0;
  }
}

export function clearRecentFiles(): void {
  try {
    localStorage.removeItem(RECENT_FILES_DATA_KEY);
  } catch {
    /* Storage may be disabled. */
  }
  if (typeof window !== "undefined") {
    window.dispatchEvent(new CustomEvent(SETTINGS_CHANGE_EVENT));
  }
}

export function getLocalStorageBytes(): number {
  if (typeof window === "undefined") return 0;
  try {
    let totalBytes = 0;
    for (let i = 0; i < localStorage.length; i += 1) {
      const key = localStorage.key(i);
      if (key === null) continue;
      const value = localStorage.getItem(key) ?? "";
      // UTF-16 code units * 2 approximates browser storage footprint.
      totalBytes += (key.length + value.length) * 2;
    }
    return totalBytes;
  } catch {
    return 0;
  }
}

export function formatStorageBytes(bytes: number): string {
  if (bytes <= 0) return "0 B";
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

export function eraseAllLocalData(): void {
  if (typeof window === "undefined") return;
  if (typeof document !== "undefined") {
    document.cookie = `${LOCALE_COOKIE_NAME}=; path=/; max-age=0; SameSite=Lax`;
  }
  try {
    localStorage.clear();
    sessionStorage.clear();
  } catch {
    /* Storage may be disabled. */
  }
  window.dispatchEvent(new Event(LOCALE_RESET_EVENT));
  applyThemePreference("light");
  window.dispatchEvent(new CustomEvent(SETTINGS_CHANGE_EVENT));
}
