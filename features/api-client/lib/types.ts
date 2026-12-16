export const HTTP_METHODS = [
  "GET",
  "POST",
  "PUT",
  "PATCH",
  "DELETE",
  "HEAD",
  "OPTIONS",
] as const;

export type HttpMethod = (typeof HTTP_METHODS)[number];

export type RequestMode = "direct" | "proxy";

export type BodyFormat = "none" | "json" | "text" | "form-urlencoded";

export type AuthType = "none" | "bearer" | "basic" | "api-key";

export type ApiKeyLocation = "header" | "query";

export interface KeyValueRow {
  id: string;
  key: string;
  value: string;
  enabled: boolean;
}

export interface AuthConfig {
  type: AuthType;
  bearerToken: string;
  basicUsername: string;
  basicPassword: string;
  apiKeyName: string;
  apiKeyValue: string;
  apiKeyIn: ApiKeyLocation;
}

export interface ApiRequestConfig {
  method: HttpMethod;
  url: string;
  params: KeyValueRow[];
  headers: KeyValueRow[];
  bodyFormat: BodyFormat;
  bodyText: string;
  formParams: KeyValueRow[];
  auth: AuthConfig;
}

export interface ResponseHeaderEntry {
  key: string;
  value: string;
}

export interface ApiResponseState {
  status: number;
  statusText: string;
  ok: boolean;
  durationMs: number;
  sizeBytes: number;
  headers: ResponseHeaderEntry[];
  bodyText: string;
  contentType: string;
  isJson: boolean;
  formattedJson: string | null;
  truncated?: boolean;
  mode: RequestMode;
  redirected?: boolean;
  redirectLocation?: string | null;
}

export type RequestErrorKind =
  | "validation"
  | "cors-or-network"
  | "timeout"
  | "aborted"
  | "proxy-disabled"
  | "proxy-error"
  | "unknown";

export interface RequestErrorState {
  kind: RequestErrorKind;
  message: string;
  status?: number;
}

export interface HistoryEntry {
  id: string;
  method: HttpMethod;
  sanitizedUrl: string;
  timestamp: number;
  status: number | null;
  params: KeyValueRow[];
  headers: KeyValueRow[];
  bodyFormat: BodyFormat;
}

export const COMMON_HEADER_SUGGESTIONS = [
  { key: "Accept", value: "application/json" },
  { key: "Content-Type", value: "application/json" },
  { key: "Cache-Control", value: "no-cache" },
  { key: "X-Requested-With", value: "XMLHttpRequest" },
  { key: "Accept-Language", value: "en-US,en;q=0.9" },
] as const;

export const DEFAULT_TIMEOUT_MS = 15_000;
export const MAX_CLIENT_DISPLAY_BYTES = 5 * 1024 * 1024;
export const MAX_SYNTAX_HIGHLIGHT_CHARS = 180_000;
