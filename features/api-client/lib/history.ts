import { isHttpMethod, isSensitiveHeaderName } from "./request-engine.ts";
import type { ApiRequestConfig, HistoryEntry, KeyValueRow } from "./types.ts";

export const API_CLIENT_HISTORY_STORAGE_KEY = "ramupod.api-client.history.v1";
export const MAX_HISTORY_ENTRIES = 30;

const SENSITIVE_QUERY_KEYS = [
  "key",
  "api_key",
  "apikey",
  "token",
  "access_token",
  "refresh_token",
  "secret",
  "auth",
  "password",
  "passwd",
  "pwd",
  "signature",
  "sig",
  "session",
  "jwt",
];

export function isSensitiveQueryParam(name: string): boolean {
  const lower = name.trim().toLowerCase();
  return SENSITIVE_QUERY_KEYS.some(
    (s) =>
      lower === s ||
      lower.includes("token") ||
      lower.includes("secret") ||
      lower.includes("key") ||
      lower.includes("pass")
  );
}

/**
 * Strips sensitive query parameters and embedded credentials from a URL before persistence.
 */
export function sanitizeUrlForHistory(rawUrl: string): string {
  try {
    const parsed = new URL(rawUrl.trim());
    parsed.username = "";
    parsed.password = "";

    const keysToDelete: string[] = [];
    parsed.searchParams.forEach((_v, k) => {
      if (isSensitiveQueryParam(k)) {
        keysToDelete.push(k);
      }
    });
    for (const k of keysToDelete) {
      parsed.searchParams.delete(k);
    }

    return parsed.toString();
  } catch {
    return rawUrl.trim().split("?")[0] || "";
  }
}

export function sanitizeParamsForHistory(params: KeyValueRow[]): KeyValueRow[] {
  return params
    .filter((row) => row.key.trim() && !isSensitiveQueryParam(row.key))
    .map((row) => ({
      id: row.id,
      key: row.key.trim(),
      value: row.value,
      enabled: row.enabled,
    }));
}

export function sanitizeHeadersForHistory(headers: KeyValueRow[]): KeyValueRow[] {
  return headers
    .filter((row) => row.key.trim() && !isSensitiveHeaderName(row.key))
    .map((row) => ({
      id: row.id,
      key: row.key.trim(),
      value: row.value,
      enabled: row.enabled,
    }));
}

/**
 * Creates a sanitized history entry that excludes auth tokens, API keys,
 * cookies, sensitive headers, request bodies, and response bodies.
 */
export function buildHistoryEntry(
  config: ApiRequestConfig,
  status: number | null
): HistoryEntry {
  return {
    id: `hist-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`,
    method: config.method,
    sanitizedUrl: sanitizeUrlForHistory(config.url),
    timestamp: Date.now(),
    status,
    params: sanitizeParamsForHistory(config.params),
    headers: sanitizeHeadersForHistory(config.headers),
    bodyFormat: config.bodyFormat,
  };
}

export function loadRequestHistory(): HistoryEntry[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = window.localStorage.getItem(API_CLIENT_HISTORY_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as unknown;
    if (!Array.isArray(parsed)) return [];

    const valid: HistoryEntry[] = [];
    for (const item of parsed) {
      if (!item || typeof item !== "object") continue;
      const candidate = item as Partial<HistoryEntry>;
      if (
        typeof candidate.id !== "string" ||
        typeof candidate.method !== "string" ||
        !isHttpMethod(candidate.method) ||
        typeof candidate.sanitizedUrl !== "string" ||
        typeof candidate.timestamp !== "number"
      ) {
        continue;
      }
      valid.push({
        id: candidate.id,
        method: candidate.method,
        sanitizedUrl: sanitizeUrlForHistory(candidate.sanitizedUrl),
        timestamp: candidate.timestamp,
        status: typeof candidate.status === "number" ? candidate.status : null,
        params: Array.isArray(candidate.params)
          ? sanitizeParamsForHistory(candidate.params)
          : [],
        headers: Array.isArray(candidate.headers)
          ? sanitizeHeadersForHistory(candidate.headers)
          : [],
        bodyFormat:
          candidate.bodyFormat === "json" ||
          candidate.bodyFormat === "text" ||
          candidate.bodyFormat === "form-urlencoded"
            ? candidate.bodyFormat
            : "none",
      });
    }

    return valid.slice(0, MAX_HISTORY_ENTRIES);
  } catch {
    return [];
  }
}

export function saveRequestHistory(entries: HistoryEntry[]): void {
  if (typeof window === "undefined") return;
  try {
    const capped = entries.slice(0, MAX_HISTORY_ENTRIES);
    window.localStorage.setItem(API_CLIENT_HISTORY_STORAGE_KEY, JSON.stringify(capped));
  } catch {
    // Ignore storage quota errors
  }
}

export function clearRequestHistory(): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.removeItem(API_CLIENT_HISTORY_STORAGE_KEY);
  } catch {
    // Ignore storage errors
  }
}
