import {
  DEFAULT_TIMEOUT_MS,
  HTTP_METHODS,
  MAX_CLIENT_DISPLAY_BYTES,
  type ApiRequestConfig,
  type ApiResponseState,
  type AuthConfig,
  type BodyFormat,
  type HttpMethod,
  type KeyValueRow,
  type RequestErrorState,
  type RequestMode,
  type ResponseHeaderEntry,
} from "./types.ts";

let rowCounter = 0;

export function createRowId(prefix = "kv"): string {
  rowCounter += 1;
  return `${prefix}-${Date.now().toString(36)}-${rowCounter}`;
}

export function createEmptyRow(key = "", value = "", enabled = true): KeyValueRow {
  return { id: createRowId(), key, value, enabled };
}

export function createDefaultAuth(): AuthConfig {
  return {
    type: "none",
    bearerToken: "",
    basicUsername: "",
    basicPassword: "",
    apiKeyName: "X-API-Key",
    apiKeyValue: "",
    apiKeyIn: "header",
  };
}

export function createDefaultRequest(): ApiRequestConfig {
  return {
    method: "GET",
    url: "",
    params: [createEmptyRow()],
    headers: [createEmptyRow("Accept", "application/json", true)],
    bodyFormat: "none",
    bodyText: "",
    formParams: [createEmptyRow()],
    auth: createDefaultAuth(),
  };
}

export function isHttpMethod(value: string): value is HttpMethod {
  return (HTTP_METHODS as readonly string[]).includes(value);
}

/**
 * Validates and normalizes an HTTP(S) URL before sending.
 */
export function validateRequestUrl(raw: string): {
  valid: boolean;
  url?: URL;
  error?: string;
} {
  const trimmed = raw.trim();
  if (!trimmed) {
    return { valid: false, error: "Enter a request URL." };
  }

  let parsed: URL;
  try {
    parsed = new URL(trimmed);
  } catch {
    return {
      valid: false,
      error: "Invalid URL format. Include http:// or https://.",
    };
  }

  if (parsed.protocol !== "http:" && parsed.protocol !== "https:") {
    return { valid: false, error: "Only http:// and https:// URLs are supported." };
  }

  if (!parsed.hostname) {
    return { valid: false, error: "URL must include a hostname." };
  }

  if (parsed.username || parsed.password) {
    return {
      valid: false,
      error: "Embedded URL credentials are not allowed. Use the Auth tab instead.",
    };
  }

  return { valid: true, url: parsed };
}

/**
 * Extracts query parameters from a URL string into KeyValueRow entries.
 */
export function parseQueryParamsFromUrl(rawUrl: string): KeyValueRow[] | null {
  try {
    const parsed = new URL(rawUrl.trim());
    const rows: KeyValueRow[] = [];
    parsed.searchParams.forEach((value, key) => {
      rows.push(createEmptyRow(key, value, true));
    });
    return rows.length > 0 ? rows : [createEmptyRow()];
  } catch {
    return null;
  }
}

/**
 * Synchronizes enabled query parameter rows back into a URL string.
 */
export function syncParamsToUrl(rawUrl: string, params: KeyValueRow[]): string {
  const trimmed = rawUrl.trim();
  if (!trimmed) return rawUrl;

  try {
    const parsed = new URL(trimmed);
    const nextSearch = new URLSearchParams();
    for (const row of params) {
      if (row.enabled && row.key.trim()) {
        nextSearch.append(row.key.trim(), row.value);
      }
    }
    const qs = nextSearch.toString();
    parsed.search = qs ? `?${qs}` : "";
    return parsed.toString();
  } catch {
    const base = trimmed.split("?")[0];
    const nextSearch = new URLSearchParams();
    for (const row of params) {
      if (row.enabled && row.key.trim()) {
        nextSearch.append(row.key.trim(), row.value);
      }
    }
    const qs = nextSearch.toString();
    return qs ? `${base}?${qs}` : base;
  }
}

export function defaultContentTypeForBody(format: BodyFormat): string | null {
  switch (format) {
    case "json":
      return "application/json";
    case "text":
      return "text/plain; charset=utf-8";
    case "form-urlencoded":
      return "application/x-www-form-urlencoded";
    default:
      return null;
  }
}

function encodeBase64Utf8(input: string): string {
  if (typeof TextEncoder !== "undefined" && typeof btoa === "function") {
    const bytes = new TextEncoder().encode(input);
    let binary = "";
    for (let i = 0; i < bytes.length; i += 1) {
      binary += String.fromCharCode(bytes[i]);
    }
    return btoa(binary);
  }
  return Buffer.from(input, "utf8").toString("base64");
}

export interface CompiledRequest {
  url: string;
  method: HttpMethod;
  headers: Record<string, string>;
  body: string | null;
  hasSensitiveData: boolean;
}

const SENSITIVE_HEADER_PATTERNS = [
  "authorization",
  "proxy-authorization",
  "cookie",
  "set-cookie",
  "x-api-key",
  "api-key",
  "apikey",
  "x-auth-token",
  "x-access-token",
  "x-secret",
  "token",
  "secret",
];

export function isSensitiveHeaderName(name: string): boolean {
  const lower = name.trim().toLowerCase();
  return SENSITIVE_HEADER_PATTERNS.some(
    (pattern) =>
      lower === pattern ||
      lower.includes("token") ||
      lower.includes("secret") ||
      lower.includes("api-key") ||
      lower.includes("apikey")
  );
}

/**
 * Compiles request configuration (URL + params + headers + auth + body) into an outbound payload.
 */
export function compileRequest(config: ApiRequestConfig): {
  compiled?: CompiledRequest;
  error?: string;
} {
  const urlCheck = validateRequestUrl(config.url);
  if (!urlCheck.valid || !urlCheck.url) {
    return { error: urlCheck.error ?? "Invalid URL." };
  }

  const target = new URL(urlCheck.url.toString());

  // Apply API key in query if configured
  let hasSensitiveData = false;
  if (
    config.auth.type === "api-key" &&
    config.auth.apiKeyIn === "query" &&
    config.auth.apiKeyName.trim() &&
    config.auth.apiKeyValue
  ) {
    target.searchParams.set(config.auth.apiKeyName.trim(), config.auth.apiKeyValue);
    hasSensitiveData = true;
  }

  const headers: Record<string, string> = {};
  let hasContentType = false;

  for (const row of config.headers) {
    const key = row.key.trim();
    if (!row.enabled || !key) continue;
    headers[key] = row.value;
    if (key.toLowerCase() === "content-type") {
      hasContentType = true;
    }
    if (isSensitiveHeaderName(key) && row.value.trim()) {
      hasSensitiveData = true;
    }
  }

  // Apply Auth headers
  if (config.auth.type === "bearer" && config.auth.bearerToken.trim()) {
    headers["Authorization"] = `Bearer ${config.auth.bearerToken.trim()}`;
    hasSensitiveData = true;
  } else if (
    config.auth.type === "basic" &&
    (config.auth.basicUsername || config.auth.basicPassword)
  ) {
    const encoded = encodeBase64Utf8(
      `${config.auth.basicUsername}:${config.auth.basicPassword}`
    );
    headers["Authorization"] = `Basic ${encoded}`;
    hasSensitiveData = true;
  } else if (
    config.auth.type === "api-key" &&
    config.auth.apiKeyIn === "header" &&
    config.auth.apiKeyName.trim() &&
    config.auth.apiKeyValue
  ) {
    headers[config.auth.apiKeyName.trim()] = config.auth.apiKeyValue;
    hasSensitiveData = true;
  }

  // Body handling
  let body: string | null = null;
  const allowsBody = config.method !== "GET" && config.method !== "HEAD";

  if (allowsBody && config.bodyFormat !== "none") {
    if (config.bodyFormat === "json") {
      if (config.bodyText.trim()) {
        try {
          JSON.parse(config.bodyText);
        } catch (err) {
          const msg = err instanceof Error ? err.message : "Invalid JSON body.";
          return { error: `Invalid JSON body: ${msg}` };
        }
      }
      body = config.bodyText;
    } else if (config.bodyFormat === "text") {
      body = config.bodyText;
    } else if (config.bodyFormat === "form-urlencoded") {
      const form = new URLSearchParams();
      for (const row of config.formParams) {
        if (row.enabled && row.key.trim()) {
          form.append(row.key.trim(), row.value);
        }
      }
      body = form.toString();
    }

    if (!hasContentType) {
      const autoCt = defaultContentTypeForBody(config.bodyFormat);
      if (autoCt) {
        headers["Content-Type"] = autoCt;
      }
    }
  }

  return {
    compiled: {
      url: target.toString(),
      method: config.method,
      headers,
      body,
      hasSensitiveData,
    },
  };
}

export function formatJsonText(raw: string): {
  formatted?: string;
  error?: string;
} {
  if (!raw.trim()) return { formatted: "" };
  try {
    const parsed = JSON.parse(raw) as unknown;
    return { formatted: JSON.stringify(parsed, null, 2) };
  } catch (err) {
    return {
      error: err instanceof Error ? err.message : "Invalid JSON syntax.",
    };
  }
}

export function tryFormatResponseJson(
  bodyText: string,
  contentType: string
): { isJson: boolean; formattedJson: string | null } {
  const trimmed = bodyText.trim();
  if (!trimmed) return { isJson: false, formattedJson: null };

  const looksJson =
    contentType.toLowerCase().includes("json") ||
    trimmed.startsWith("{") ||
    trimmed.startsWith("[");

  if (!looksJson) return { isJson: false, formattedJson: null };

  try {
    const parsed = JSON.parse(trimmed) as unknown;
    return { isJson: true, formattedJson: JSON.stringify(parsed, null, 2) };
  } catch {
    return { isJson: false, formattedJson: null };
  }
}

export function formatByteSize(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes < 0) return "0 B";
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

export function formatDurationMs(ms: number): string {
  if (!Number.isFinite(ms) || ms < 0) return "0 ms";
  if (ms < 1000) return `${Math.round(ms)} ms`;
  return `${(ms / 1000).toFixed(2)} s`;
}

async function readStreamWithLimit(
  response: Response,
  maxBytes: number
): Promise<{ text: string; sizeBytes: number; truncated: boolean }> {
  if (!response.body) {
    const text = await response.text();
    const sizeBytes = new TextEncoder().encode(text).byteLength;
    return { text, sizeBytes, truncated: false };
  }

  const reader = response.body.getReader();
  const chunks: Uint8Array[] = [];
  let totalBytes = 0;
  let truncated = false;

  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      if (!value) continue;

      if (totalBytes + value.byteLength > maxBytes) {
        const remaining = maxBytes - totalBytes;
        if (remaining > 0) {
          chunks.push(value.subarray(0, remaining));
          totalBytes += remaining;
        }
        truncated = true;
        await reader.cancel();
        break;
      }

      chunks.push(value);
      totalBytes += value.byteLength;
    }
  } finally {
    reader.releaseLock();
  }

  const combined = new Uint8Array(totalBytes);
  let offset = 0;
  for (const chunk of chunks) {
    combined.set(chunk, offset);
    offset += chunk.byteLength;
  }

  const text = new TextDecoder("utf-8", { fatal: false }).decode(combined);
  return { text, sizeBytes: totalBytes, truncated };
}

/**
 * Executes an HTTP request in either Direct Mode (browser Fetch) or Proxy Mode (Ramupod endpoint).
 * Never auto-retries or silently switches modes.
 */
export async function executeApiRequest(
  config: ApiRequestConfig,
  mode: RequestMode,
  signal: AbortSignal,
  timeoutMs = DEFAULT_TIMEOUT_MS
): Promise<{ response?: ApiResponseState; error?: RequestErrorState }> {
  const { compiled, error: compileError } = compileRequest(config);
  if (compileError || !compiled) {
    return {
      error: {
        kind: "validation",
        message: compileError ?? "Invalid request configuration.",
      },
    };
  }

  const timeoutController = new AbortController();
  let timedOut = false;

  const onParentAbort = () => timeoutController.abort();
  if (signal.aborted) {
    return { error: { kind: "aborted", message: "Request cancelled." } };
  }
  signal.addEventListener("abort", onParentAbort, { once: true });

  const timer = setTimeout(() => {
    timedOut = true;
    timeoutController.abort();
  }, timeoutMs);

  const startedAt = performance.now();

  try {
    if (mode === "direct") {
      const init: RequestInit = {
        method: compiled.method,
        headers: compiled.headers,
        signal: timeoutController.signal,
        credentials: "omit",
      };
      if (
        compiled.body !== null &&
        compiled.method !== "GET" &&
        compiled.method !== "HEAD"
      ) {
        init.body = compiled.body;
      }

      const res = await fetch(compiled.url, init);
      const { text, sizeBytes, truncated } = await readStreamWithLimit(
        res,
        MAX_CLIENT_DISPLAY_BYTES
      );
      const durationMs = performance.now() - startedAt;

      const headers: ResponseHeaderEntry[] = [];
      res.headers.forEach((value, key) => {
        headers.push({ key, value });
      });

      const contentType = res.headers.get("content-type") ?? "";
      const { isJson, formattedJson } = tryFormatResponseJson(text, contentType);

      return {
        response: {
          status: res.status,
          statusText: res.statusText,
          ok: res.ok,
          durationMs,
          sizeBytes,
          headers,
          bodyText: text,
          contentType,
          isJson,
          formattedJson,
          truncated,
          mode: "direct",
          redirected: res.redirected,
        },
      };
    }

    // Proxy Mode — explicit user choice, never automatic
    const proxyRes = await fetch("/api/api-client/proxy", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      signal: timeoutController.signal,
      body: JSON.stringify({
        url: compiled.url,
        method: compiled.method,
        headers: compiled.headers,
        body: compiled.body,
      }),
    });

    const payload = (await proxyRes.json().catch(() => null)) as {
      error?: string;
      code?: string;
      status?: number;
      statusText?: string;
      durationMs?: number;
      sizeBytes?: number;
      headers?: ResponseHeaderEntry[];
      bodyText?: string;
      truncated?: boolean;
      redirectLocation?: string | null;
    } | null;

    if (!proxyRes.ok) {
      return {
        error: {
          kind: payload?.code === "PROXY_DISABLED" ? "proxy-disabled" : "proxy-error",
          status: proxyRes.status,
          message: payload?.error ?? `Proxy request failed with HTTP ${proxyRes.status}.`,
        },
      };
    }

    if (!payload || typeof payload.status !== "number") {
      return {
        error: {
          kind: "proxy-error",
          message: "Received an unexpected response from the proxy endpoint.",
        },
      };
    }

    const headers = Array.isArray(payload.headers) ? payload.headers : [];
    const contentType =
      headers.find((h) => h.key.toLowerCase() === "content-type")?.value ?? "";
    const bodyText = typeof payload.bodyText === "string" ? payload.bodyText : "";
    const { isJson, formattedJson } = tryFormatResponseJson(bodyText, contentType);

    return {
      response: {
        status: payload.status,
        statusText: payload.statusText ?? "",
        ok: payload.status >= 200 && payload.status < 300,
        durationMs:
          typeof payload.durationMs === "number"
            ? payload.durationMs
            : performance.now() - startedAt,
        sizeBytes:
          typeof payload.sizeBytes === "number"
            ? payload.sizeBytes
            : new TextEncoder().encode(bodyText).byteLength,
        headers,
        bodyText,
        contentType,
        isJson,
        formattedJson,
        truncated: Boolean(payload.truncated),
        mode: "proxy",
        redirectLocation: payload.redirectLocation ?? null,
      },
    };
  } catch (err) {
    if (timedOut) {
      return {
        error: {
          kind: "timeout",
          message: `Request timed out after ${Math.round(timeoutMs / 1000)} seconds.`,
        },
      };
    }
    if (signal.aborted || (err instanceof DOMException && err.name === "AbortError")) {
      return {
        error: {
          kind: "aborted",
          message: "Request cancelled.",
        },
      };
    }

    if (mode === "direct") {
      return {
        error: {
          kind: "cors-or-network",
          message:
            "Request failed in Direct Mode. This usually happens when the target server does not allow browser CORS requests, or the endpoint is unreachable.",
        },
      };
    }

    return {
      error: {
        kind: "unknown",
        message: "Unable to complete the request. Check the URL and try again.",
      },
    };
  } finally {
    clearTimeout(timer);
    signal.removeEventListener("abort", onParentAbort);
  }
}
