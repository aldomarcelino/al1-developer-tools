import { BRAND_COLORS } from "@/lib/brand-colors";

export type ThemePreference = "light" | "dark" | "system";

export const THEME_STORAGE_KEY = "al1-theme";
export const RECENT_FILES_ENABLED_KEY = "ramupod-recent-files-enabled";
export const RECENT_FILES_DATA_KEY = "ramupod-recent-files";
export const KEEP_FILE_COPIES_KEY = "ramupod-keep-file-copies";
export const RECENT_TOOLS_KEY = "ramupod-recent-tools";
export const TOOL_USAGE_COUNTS_KEY = "ramupod-tool-usage-counts";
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

    const themeColor = resolved === "dark" ? BRAND_COLORS.ink : BRAND_COLORS.surface;
    const themeMetas = document.querySelectorAll<HTMLMetaElement>(
      'meta[name="theme-color"]'
    );
    if (themeMetas.length > 0) {
      themeMetas.forEach((entry) => {
        entry.removeAttribute("media");
        entry.content = themeColor;
      });
    } else {
      const themeMeta = document.createElement("meta");
      themeMeta.name = "theme-color";
      themeMeta.content = themeColor;
      document.head.appendChild(themeMeta);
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

export function getToolUsageCounts(): Record<string, number> {
  if (typeof window === "undefined") return {};
  try {
    const raw = localStorage.getItem(TOOL_USAGE_COUNTS_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw) as unknown;
    if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) return {};
    const counts: Record<string, number> = {};
    for (const [k, v] of Object.entries(parsed)) {
      if (typeof v === "number" && Number.isFinite(v) && v > 0) {
        counts[k] = v;
      }
    }
    return counts;
  } catch {
    return {};
  }
}

export function getTopUsedTools(): Array<{ slug: string; count: number }> {
  return Object.entries(getToolUsageCounts())
    .map(([slug, count]) => ({ slug, count }))
    .sort((a, b) => b.count - a.count);
}

export function recordRecentTool(slug: string): void {
  if (!slug || typeof window === "undefined") return;
  try {
    const current = getRecentTools().filter((item) => item !== slug);
    const next = [slug, ...current].slice(0, MAX_RECENT_TOOLS_STORED);
    localStorage.setItem(RECENT_TOOLS_KEY, JSON.stringify(next));

    const counts = getToolUsageCounts();
    counts[slug] = (counts[slug] ?? 0) + 1;
    localStorage.setItem(TOOL_USAGE_COUNTS_KEY, JSON.stringify(counts));

    window.dispatchEvent(new CustomEvent(SETTINGS_CHANGE_EVENT));
  } catch {
    /* Storage may be disabled. */
  }
}

export function clearRecentTools(): void {
  try {
    localStorage.removeItem(RECENT_TOOLS_KEY);
    localStorage.removeItem(TOOL_USAGE_COUNTS_KEY);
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
