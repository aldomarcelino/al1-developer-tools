import { HTTP_METHODS, type HttpMethod } from "./types.ts";

export interface ProxyLimitsConfig {
  enabled: boolean;
  maxRequestsPerMinute: number;
  maxRequestsPerDay: number;
  maxConcurrentPerIp: number;
  timeoutMs: number;
  maxRequestBodyBytes: number;
  maxResponseBodyBytes: number;
  allowedPorts: Set<number>;
}

function parsePositiveInt(raw: string | undefined, fallback: number): number {
  if (!raw) return fallback;
  const n = Number.parseInt(raw, 10);
  return Number.isFinite(n) && n > 0 ? n : fallback;
}

export function loadProxyConfig(
  env: Record<string, string | undefined> = process.env
): ProxyLimitsConfig {
  const portsRaw = env.API_CLIENT_PROXY_ALLOWED_PORTS ?? "80,443";
  const allowedPorts = new Set<number>(
    portsRaw
      .split(",")
      .map((p) => Number.parseInt(p.trim(), 10))
      .filter((p) => Number.isFinite(p) && p > 0 && p <= 65535)
  );
  if (allowedPorts.size === 0) {
    allowedPorts.add(80);
    allowedPorts.add(443);
  }

  const isDev = env.NODE_ENV === "development";
  return {
    enabled:
      env.API_CLIENT_PROXY_ENABLED === "true" ||
      (isDev && env.API_CLIENT_PROXY_ENABLED !== "false"),
    maxRequestsPerMinute: parsePositiveInt(env.API_CLIENT_PROXY_RPM, 20),
    maxRequestsPerDay: parsePositiveInt(env.API_CLIENT_PROXY_RPD, 200),
    maxConcurrentPerIp: parsePositiveInt(env.API_CLIENT_PROXY_MAX_CONCURRENT, 3),
    timeoutMs: parsePositiveInt(env.API_CLIENT_PROXY_TIMEOUT_MS, 15_000),
    maxRequestBodyBytes: parsePositiveInt(env.API_CLIENT_PROXY_MAX_REQ_BYTES, 1_048_576),
    maxResponseBodyBytes: parsePositiveInt(env.API_CLIENT_PROXY_MAX_RES_BYTES, 5_242_880),
    allowedPorts,
  };
}

function parseIpv4Octets(ip: string): [number, number, number, number] | null {
  const match = /^(\d{1,3})\.(\d{1,3})\.(\d{1,3})\.(\d{1,3})$/.exec(ip);
  if (!match) return null;
  const octets = match.slice(1).map(Number) as [number, number, number, number];
  if (octets.some((n) => n < 0 || n > 255)) return null;
  return octets;
}

/**
 * Checks whether an IPv4 or IPv6 address is loopback, private, link-local,
 * CGNAT, multicast, reserved, or cloud metadata.
 */
export function isBlockedIpAddress(rawIp: string): boolean {
  const ip = rawIp
    .trim()
    .toLowerCase()
    .replace(/^\[|\]$/g, "");
  if (!ip) return true;

  // Strip IPv6 zone index (e.g. fe80::1%eth0)
  const clean = ip.split("%")[0];

  // IPv4-mapped IPv6 (e.g. ::ffff:127.0.0.1 or ::ffff:7f00:1)
  if (clean.startsWith("::ffff:")) {
    const rest = clean.slice(7);
    const v4FromMapped = parseIpv4Octets(rest);
    if (v4FromMapped) {
      return isBlockedIpv4(v4FromMapped);
    }
    const hexMatch = /^([0-9a-f]{1,4}):([0-9a-f]{1,4})$/.exec(rest);
    if (hexMatch) {
      const hi = Number.parseInt(hexMatch[1], 16);
      const lo = Number.parseInt(hexMatch[2], 16);
      return isBlockedIpv4([(hi >> 8) & 0xff, hi & 0xff, (lo >> 8) & 0xff, lo & 0xff]);
    }
    return true;
  }

  const v4 = parseIpv4Octets(clean);
  if (v4) {
    return isBlockedIpv4(v4);
  }

  // IPv6 checks
  if (!clean.includes(":")) {
    // Unknown/non-standard literal (e.g. decimal/hex/octal IP encoding) — reject by default
    return true;
  }

  if (clean === "::" || clean === "::1" || /^0+:0+:0+:0+:0+:0+:0+:[01]$/.test(clean)) {
    return true;
  }

  const firstHextet = clean.split(":")[0];
  const firstVal = firstHextet ? Number.parseInt(firstHextet, 16) : 0;
  if (Number.isNaN(firstVal)) return true;

  // fc00::/7 (Unique Local Address)
  if ((firstVal & 0xfe00) === 0xfc00) return true;
  // fe80::/10 (Link-local)
  if ((firstVal & 0xffc0) === 0xfe80) return true;
  // fec0::/10 (Deprecated site-local)
  if ((firstVal & 0xffc0) === 0xfec0) return true;
  // ff00::/8 (Multicast)
  if ((firstVal & 0xff00) === 0xff00) return true;
  // 2001:db8::/32 (Documentation)
  if (clean.startsWith("2001:db8:") || clean.startsWith("2001:0db8:")) return true;
  // 100::/64 (Discard-only)
  if (clean.startsWith("100::") || clean.startsWith("0100::")) return true;

  return false;
}

function isBlockedIpv4([a, b, c]: [number, number, number, number]): boolean {
  if (a === 0) return true; // 0.0.0.0/8 "This network"
  if (a === 10) return true; // 10.0.0.0/8 RFC1918
  if (a === 100 && b >= 64 && b <= 127) return true; // 100.64.0.0/10 CGNAT
  if (a === 127) return true; // 127.0.0.0/8 Loopback
  if (a === 169 && b === 254) return true; // 169.254.0.0/16 Link-local & cloud metadata
  if (a === 172 && b >= 16 && b <= 31) return true; // 172.16.0.0/12 RFC1918
  if (a === 192 && b === 0 && c === 0) return true; // 192.0.0.0/24 IETF protocol assignments
  if (a === 192 && b === 0 && c === 2) return true; // 192.0.2.0/24 TEST-NET-1
  if (a === 192 && b === 88 && c === 99) return true; // 192.88.99.0/24 6to4 relay
  if (a === 192 && b === 168) return true; // 192.168.0.0/16 RFC1918
  if (a === 198 && (b === 18 || b === 19)) return true; // 198.18.0.0/15 Benchmark
  if (a === 198 && b === 51 && c === 100) return true; // 198.51.100.0/24 TEST-NET-2
  if (a === 203 && b === 0 && c === 113) return true; // 203.0.113.0/24 TEST-NET-3
  if (a >= 224) return true; // Multicast (224.0.0.0/4) & Reserved (240.0.0.0/4)
  return false;
}

const BLOCKED_HOSTNAMES = new Set([
  "localhost",
  "localhost.localdomain",
  "metadata",
  "metadata.google.internal",
  "metadata.goog",
  "instance-data",
]);

/**
 * Validates target URL for server-side proxy execution.
 */
export function validateProxyTargetUrl(
  rawUrl: string,
  allowedPorts: Set<number> = new Set([80, 443])
): { valid: boolean; url?: URL; port?: number; error?: string } {
  const trimmed = rawUrl.trim();
  if (!trimmed || trimmed.length > 4096) {
    return { valid: false, error: "Invalid or overly long URL." };
  }

  let parsed: URL;
  try {
    parsed = new URL(trimmed);
  } catch {
    return { valid: false, error: "Malformed URL." };
  }

  if (parsed.protocol !== "http:" && parsed.protocol !== "https:") {
    return { valid: false, error: "Only HTTP and HTTPS protocols are allowed." };
  }

  if (parsed.username || parsed.password) {
    return { valid: false, error: "Embedded URL credentials are not allowed." };
  }

  const effectivePort = parsed.port
    ? Number.parseInt(parsed.port, 10)
    : parsed.protocol === "https:"
      ? 443
      : 80;

  if (!allowedPorts.has(effectivePort)) {
    return {
      valid: false,
      error: `Destination port ${effectivePort} is not permitted.`,
    };
  }

  const hostname = parsed.hostname.toLowerCase().replace(/\.$/, "");
  if (!hostname) {
    return { valid: false, error: "Missing target hostname." };
  }

  if (
    BLOCKED_HOSTNAMES.has(hostname) ||
    hostname.endsWith(".localhost") ||
    hostname.endsWith(".local") ||
    hostname.endsWith(".internal") ||
    hostname.endsWith(".home.arpa")
  ) {
    return { valid: false, error: "Private or local hostnames are blocked." };
  }

  // If hostname looks like an IP literal (IPv4, IPv6, or numeric/hex obfuscation)
  const bareHost =
    hostname.startsWith("[") && hostname.endsWith("]") ? hostname.slice(1, -1) : hostname;
  if (
    bareHost.includes(":") ||
    /^[\d.]+$/.test(bareHost) ||
    /^0x[0-9a-f]+$/i.test(bareHost)
  ) {
    if (isBlockedIpAddress(bareHost)) {
      return { valid: false, error: "Private or reserved IP addresses are blocked." };
    }
  }

  return { valid: true, url: parsed, port: effectivePort };
}

export function validateProxyMethod(rawMethod: unknown): HttpMethod | null {
  if (typeof rawMethod !== "string") return null;
  const upper = rawMethod.trim().toUpperCase();
  return (HTTP_METHODS as readonly string[]).includes(upper)
    ? (upper as HttpMethod)
    : null;
}

const BLOCKED_OUTBOUND_HEADERS = new Set([
  "host",
  "connection",
  "keep-alive",
  "proxy-authenticate",
  "proxy-authorization",
  "proxy-connection",
  "te",
  "trailer",
  "transfer-encoding",
  "upgrade",
  "forwarded",
  "via",
  "x-real-ip",
  "true-client-ip",
  "content-length",
  "cookie",
  "origin",
  "referer",
]);

const BLOCKED_OUTBOUND_PREFIXES = [
  "proxy-",
  "x-forwarded-",
  "cf-",
  "x-vercel-",
  "x-amzn-",
  "sec-fetch-",
  "sec-ch-",
];

/**
 * Sanitizes outbound request headers to prevent host overrides, hop-by-hop smuggling,
 * proxy spoofing, CRLF injection, or internal session cookie forwarding.
 */
export function sanitizeOutboundHeaders(input: unknown): Record<string, string> {
  const sanitized: Record<string, string> = {};
  if (!input || typeof input !== "object" || Array.isArray(input)) {
    return sanitized;
  }

  let count = 0;
  for (const [rawKey, rawVal] of Object.entries(input as Record<string, unknown>)) {
    if (count >= 60) break;
    if (typeof rawVal !== "string") continue;

    const key = rawKey.trim();
    const lower = key.toLowerCase();
    if (!key || !/^[A-Za-z0-9-]+$/.test(key)) continue;
    if (BLOCKED_OUTBOUND_HEADERS.has(lower)) continue;
    if (BLOCKED_OUTBOUND_PREFIXES.some((prefix) => lower.startsWith(prefix))) continue;

    // Strip CR/LF/NUL control characters
    const value = rawVal.replace(/[\r\n\0]/g, "").slice(0, 8192);
    sanitized[key] = value;
    count += 1;
  }

  return sanitized;
}

/**
 * Validates that an incoming request to the proxy endpoint is same-origin.
 */
export function isAllowedProxyOrigin(
  requestHeaders: Headers,
  requestUrl: string
): boolean {
  const secFetchSite = requestHeaders.get("sec-fetch-site")?.toLowerCase();
  if (secFetchSite && secFetchSite !== "same-origin" && secFetchSite !== "none") {
    return false;
  }

  const origin = requestHeaders.get("origin");
  if (!origin) {
    // Allow non-browser same-origin test clients only when Sec-Fetch-Site isn't cross-site
    return !secFetchSite || secFetchSite === "same-origin" || secFetchSite === "none";
  }

  try {
    const reqOrigin = new URL(requestUrl).origin;
    return origin === reqOrigin;
  } catch {
    return false;
  }
}

export interface RateLimitResult {
  allowed: boolean;
  reason?: "minute" | "day" | "concurrent" | "unavailable";
  retryAfterSeconds?: number;
}

export interface SharedRateLimiter {
  acquire(ip: string, limits: ProxyLimitsConfig): Promise<RateLimitResult>;
  release(ip: string): Promise<void>;
}

/**
 * Deployment-compatible shared rate limiter backed by Upstash Redis REST API.
 * Works across serverless / multi-instance deployments without relying on process-local memory.
 */
export function createUpstashRateLimiter(
  restUrl: string,
  restToken: string
): SharedRateLimiter {
  async function pipeline(commands: Array<Array<string | number>>): Promise<unknown[]> {
    const res = await fetch(`${restUrl.replace(/\/$/, "")}/pipeline`, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${restToken}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify(commands),
      signal: AbortSignal.timeout(3000),
    });
    if (!res.ok) {
      throw new Error(`Rate limiter store error (${res.status})`);
    }
    const data = (await res.json()) as Array<{ result?: unknown }>;
    return data.map((item) => item.result);
  }

  return {
    async acquire(ip, limits) {
      const now = Date.now();
      const minuteBucket = Math.floor(now / 60_000);
      const dayBucket = Math.floor(now / 86_400_000);
      const keyMin = `ramupod:api-proxy:m:${ip}:${minuteBucket}`;
      const keyDay = `ramupod:api-proxy:d:${ip}:${dayBucket}`;
      const keyConc = `ramupod:api-proxy:c:${ip}`;

      try {
        const results = await pipeline([
          ["INCR", keyMin],
          ["EXPIRE", keyMin, 120],
          ["INCR", keyDay],
          ["EXPIRE", keyDay, 90_000],
          ["INCR", keyConc],
          ["EXPIRE", keyConc, Math.ceil(limits.timeoutMs / 1000) + 15],
        ]);

        const minCount = Number(results[0] ?? 0);
        const dayCount = Number(results[2] ?? 0);
        const concCount = Number(results[4] ?? 0);

        if (concCount > limits.maxConcurrentPerIp) {
          await pipeline([["DECR", keyConc]]).catch(() => undefined);
          return { allowed: false, reason: "concurrent", retryAfterSeconds: 5 };
        }
        if (minCount > limits.maxRequestsPerMinute) {
          await pipeline([["DECR", keyConc]]).catch(() => undefined);
          return { allowed: false, reason: "minute", retryAfterSeconds: 60 };
        }
        if (dayCount > limits.maxRequestsPerDay) {
          await pipeline([["DECR", keyConc]]).catch(() => undefined);
          return { allowed: false, reason: "day", retryAfterSeconds: 3600 };
        }

        return { allowed: true };
      } catch {
        return { allowed: false, reason: "unavailable" };
      }
    },

    async release(ip) {
      const keyConc = `ramupod:api-proxy:c:${ip}`;
      await pipeline([["DECR", keyConc]]).catch(() => undefined);
    },
  };
}

const devMinuteCounts = new Map<string, number>();
const devDayCounts = new Map<string, number>();
const devConcurrentCounts = new Map<string, number>();

/**
 * Process-local rate limiter used ONLY in local development (NODE_ENV=development)
 * when no shared Redis store is configured. Never used in production.
 */
export function createLocalDevRateLimiter(): SharedRateLimiter {
  return {
    async acquire(ip, limits) {
      const now = Date.now();
      const minKey = `${ip}:${Math.floor(now / 60_000)}`;
      const dayKey = `${ip}:${Math.floor(now / 86_400_000)}`;

      const nextConc = (devConcurrentCounts.get(ip) ?? 0) + 1;
      if (nextConc > limits.maxConcurrentPerIp) {
        return { allowed: false, reason: "concurrent", retryAfterSeconds: 5 };
      }

      const nextMin = (devMinuteCounts.get(minKey) ?? 0) + 1;
      if (nextMin > limits.maxRequestsPerMinute) {
        return { allowed: false, reason: "minute", retryAfterSeconds: 60 };
      }

      const nextDay = (devDayCounts.get(dayKey) ?? 0) + 1;
      if (nextDay > limits.maxRequestsPerDay) {
        return { allowed: false, reason: "day", retryAfterSeconds: 3600 };
      }

      devConcurrentCounts.set(ip, nextConc);
      devMinuteCounts.set(minKey, nextMin);
      devDayCounts.set(dayKey, nextDay);
      return { allowed: true };
    },

    async release(ip) {
      const cur = devConcurrentCounts.get(ip) ?? 0;
      if (cur <= 1) devConcurrentCounts.delete(ip);
      else devConcurrentCounts.set(ip, cur - 1);
    },
  };
}
