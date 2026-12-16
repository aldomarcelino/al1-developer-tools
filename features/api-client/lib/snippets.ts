import { parseCurl } from "../../curl-to-code/lib/curl.ts";
import {
  compileRequest,
  createDefaultAuth,
  createEmptyRow,
  isHttpMethod,
  parseQueryParamsFromUrl,
} from "./request-engine.ts";
import type { ApiRequestConfig, AuthConfig, BodyFormat, KeyValueRow } from "./types.ts";

function shellSingleQuote(value: string): string {
  return `'${value.replaceAll("'", "'\\''")}'`;
}

/**
 * Generates a cURL command from the current request configuration.
 * Also reports whether sensitive credentials are embedded in the output.
 */
export function buildCurlSnippet(config: ApiRequestConfig): {
  code?: string;
  hasSensitiveData?: boolean;
  error?: string;
} {
  const { compiled, error } = compileRequest(config);
  if (error || !compiled) {
    return { error: error ?? "Invalid request." };
  }

  const parts: string[] = ["curl"];
  if (compiled.method !== "GET") {
    parts.push(`-X ${compiled.method}`);
  }
  parts.push(shellSingleQuote(compiled.url));

  for (const [key, val] of Object.entries(compiled.headers)) {
    parts.push(`-H ${shellSingleQuote(`${key}: ${val}`)}`);
  }

  if (compiled.body !== null && compiled.body !== "") {
    parts.push(`--data-raw ${shellSingleQuote(compiled.body)}`);
  }

  return {
    code: parts.join(" \\\n  "),
    hasSensitiveData: compiled.hasSensitiveData,
  };
}

/**
 * Generates a clean JavaScript Fetch snippet from the current request configuration.
 */
export function buildFetchSnippet(config: ApiRequestConfig): {
  code?: string;
  hasSensitiveData?: boolean;
  error?: string;
} {
  const { compiled, error } = compileRequest(config);
  if (error || !compiled) {
    return { error: error ?? "Invalid request." };
  }

  const lines: string[] = [];
  lines.push(`const response = await fetch(${JSON.stringify(compiled.url)}, {`);
  lines.push(`  method: ${JSON.stringify(compiled.method)},`);

  const headerEntries = Object.entries(compiled.headers);
  if (headerEntries.length > 0) {
    lines.push("  headers: {");
    for (const [key, val] of headerEntries) {
      lines.push(`    ${JSON.stringify(key)}: ${JSON.stringify(val)},`);
    }
    lines.push("  },");
  }

  if (compiled.body !== null && compiled.body !== "") {
    if (config.bodyFormat === "json") {
      try {
        const parsed = JSON.parse(compiled.body) as unknown;
        const formatted = JSON.stringify(parsed, null, 2)
          .split("\n")
          .map((line, i) => (i === 0 ? line : `  ${line}`))
          .join("\n");
        lines.push(`  body: JSON.stringify(${formatted}),`);
      } catch {
        lines.push(`  body: ${JSON.stringify(compiled.body)},`);
      }
    } else {
      lines.push(`  body: ${JSON.stringify(compiled.body)},`);
    }
  }

  lines.push("});");
  lines.push("");
  lines.push("const data = await response.text();");
  lines.push("console.log(response.status, data);");

  return {
    code: lines.join("\n"),
    hasSensitiveData: compiled.hasSensitiveData,
  };
}

/**
 * Safely parses a cURL command as data (never executes shell commands) into an ApiRequestConfig.
 */
export function importFromCurlCommand(rawCommand: string): {
  config?: ApiRequestConfig;
  warnings: string[];
  error?: string;
} {
  const { parsed, error } = parseCurl(rawCommand);
  if (error || !parsed) {
    return { warnings: [], error: error ?? "Could not parse cURL command." };
  }

  const warnings: string[] = [];
  if (parsed.unsupportedFlags.length > 0) {
    warnings.push(`Ignored unsupported flags: ${parsed.unsupportedFlags.join(", ")}`);
  }

  const upperMethod = parsed.method.toUpperCase();
  const method = isHttpMethod(upperMethod) ? upperMethod : "GET";
  if (!isHttpMethod(upperMethod)) {
    warnings.push(`Method "${parsed.method}" is not supported; defaulted to GET.`);
  }

  const auth: AuthConfig = createDefaultAuth();
  const headers: KeyValueRow[] = [];
  let contentTypeHeader = "";

  if (parsed.basicAuth) {
    auth.type = "basic";
    auth.basicUsername = parsed.basicAuth.username;
    auth.basicPassword = parsed.basicAuth.password ?? "";
  }

  for (const [key, value] of Object.entries(parsed.headers)) {
    const lower = key.toLowerCase();
    if (lower === "content-type") {
      contentTypeHeader = value.toLowerCase();
    }

    if (lower === "authorization" && auth.type === "none") {
      if (/^bearer\s+/i.test(value)) {
        auth.type = "bearer";
        auth.bearerToken = value.replace(/^bearer\s+/i, "").trim();
        continue;
      }
      if (/^basic\s+/i.test(value)) {
        try {
          const decoded =
            typeof atob === "function"
              ? atob(value.replace(/^basic\s+/i, "").trim())
              : Buffer.from(value.replace(/^basic\s+/i, "").trim(), "base64").toString(
                  "utf8"
                );
          const idx = decoded.indexOf(":");
          auth.type = "basic";
          auth.basicUsername = idx >= 0 ? decoded.slice(0, idx) : decoded;
          auth.basicPassword = idx >= 0 ? decoded.slice(idx + 1) : "";
          continue;
        } catch {
          // Keep as regular header if malformed base64
        }
      }
    }

    headers.push(createEmptyRow(key, value, true));
  }

  if (headers.length === 0) {
    headers.push(createEmptyRow("Accept", "application/json", true));
  }

  let bodyFormat: BodyFormat = "none";
  let bodyText = "";
  let formParams: KeyValueRow[] = [createEmptyRow()];

  if (parsed.data) {
    if (contentTypeHeader.includes("multipart/form-data")) {
      warnings.push(
        "Multipart file uploads are not supported; body imported as plain text."
      );
      bodyFormat = "text";
      bodyText = parsed.data;
    } else if (contentTypeHeader.includes("application/x-www-form-urlencoded")) {
      bodyFormat = "form-urlencoded";
      const sp = new URLSearchParams(parsed.data);
      const rows: KeyValueRow[] = [];
      sp.forEach((v, k) => rows.push(createEmptyRow(k, v, true)));
      formParams = rows.length > 0 ? rows : [createEmptyRow()];
    } else if (parsed.isJsonBody || contentTypeHeader.includes("json")) {
      bodyFormat = "json";
      try {
        bodyText = JSON.stringify(JSON.parse(parsed.data), null, 2);
      } catch {
        bodyText = parsed.data;
      }
    } else {
      bodyFormat = "text";
      bodyText = parsed.data;
    }
  }

  const params = parseQueryParamsFromUrl(parsed.url) ?? [createEmptyRow()];

  return {
    config: {
      method,
      url: parsed.url,
      params,
      headers,
      bodyFormat,
      bodyText,
      formParams,
      auth,
    },
    warnings,
  };
}
