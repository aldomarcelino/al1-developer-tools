import http from "node:http";
import https from "node:https";
import { lookup } from "node:dns/promises";
import zlib from "node:zlib";
import { NextResponse, type NextRequest } from "next/server";
import {
  createLocalDevRateLimiter,
  createUpstashRateLimiter,
  isAllowedProxyOrigin,
  isBlockedIpAddress,
  loadProxyConfig,
  sanitizeOutboundHeaders,
  validateProxyMethod,
  validateProxyTargetUrl,
} from "@/features/api-client/lib/proxy-security";
import type { HttpMethod, ResponseHeaderEntry } from "@/features/api-client/lib/types";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

interface ResolvedDestination {
  address: string;
  family: 4 | 6;
}

async function resolveAndPinHost(hostname: string): Promise<ResolvedDestination | null> {
  try {
    const records = await lookup(hostname, { all: true });
    if (!records || records.length === 0) return null;

    // Every resolved IP must be public; reject if any record points to a blocked range
    for (const record of records) {
      if (isBlockedIpAddress(record.address)) {
        return null;
      }
    }

    const chosen = records[0];
    return {
      address: chosen.address,
      family: chosen.family === 6 ? 6 : 4,
    };
  } catch {
    return null;
  }
}

interface PinnedFetchResult {
  status: number;
  statusText: string;
  headers: ResponseHeaderEntry[];
  bodyText: string;
  sizeBytes: number;
  truncated: boolean;
  redirectLocation: string | null;
}

/**
 * Executes an outbound HTTP(S) request pinned to the pre-validated IP address
 * to prevent DNS rebinding, with redirects disabled and streaming + decompressed size limits.
 */
function executePinnedHttpRequest(params: {
  url: URL;
  port: number;
  method: HttpMethod;
  headers: Record<string, string>;
  body: string | null;
  pinned: ResolvedDestination;
  timeoutMs: number;
  maxResponseBytes: number;
}): Promise<PinnedFetchResult> {
  return new Promise((resolve, reject) => {
    const isHttps = params.url.protocol === "https:";
    const transport = isHttps ? https : http;
    const outboundHeaders: Record<string, string> = {
      ...params.headers,
      Host: params.url.host,
      "Accept-Encoding": "gzip, deflate, br",
    };

    const bodyBuffer =
      params.body !== null && params.method !== "GET" && params.method !== "HEAD"
        ? Buffer.from(params.body, "utf8")
        : null;

    if (bodyBuffer) {
      outboundHeaders["Content-Length"] = String(bodyBuffer.byteLength);
    }

    const req = transport.request(
      {
        protocol: params.url.protocol,
        hostname: params.url.hostname,
        port: params.port,
        path: `${params.url.pathname}${params.url.search}`,
        method: params.method,
        headers: outboundHeaders,
        // Pin socket connection directly to the validated IP (prevents DNS rebinding)
        lookup: (_host, _opts, cb) => {
          cb(null, params.pinned.address, params.pinned.family);
        },
        ...(isHttps ? { servername: params.url.hostname } : {}),
      },
      (res) => {
        const status = res.statusCode ?? 0;
        const statusText = res.statusMessage ?? "";

        const responseHeaders: ResponseHeaderEntry[] = [];
        for (const [k, v] of Object.entries(res.headers)) {
          if (v === undefined) continue;
          responseHeaders.push({
            key: k,
            value: Array.isArray(v) ? v.join(", ") : v,
          });
        }

        // Redirects are disabled — return 3xx status & Location header without following
        const redirectLocation =
          status >= 300 && status < 400 && typeof res.headers.location === "string"
            ? res.headers.location
            : null;

        const encoding = (res.headers["content-encoding"] ?? "").toLowerCase().trim();
        let stream: NodeJS.ReadableStream = res;

        if (encoding === "gzip") {
          stream = res.pipe(zlib.createGunzip());
        } else if (encoding === "deflate") {
          stream = res.pipe(zlib.createInflate());
        } else if (encoding === "br") {
          stream = res.pipe(zlib.createBrotliDecompress());
        }

        const chunks: Buffer[] = [];
        let totalBytes = 0;
        let settled = false;

        const failWithSizeLimit = () => {
          if (settled) return;
          settled = true;
          res.destroy();
          req.destroy();
          reject(new Error("RESPONSE_TOO_LARGE"));
        };

        stream.on("data", (chunk: Buffer | string) => {
          if (settled) return;
          const buf = Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk);
          totalBytes += buf.byteLength;
          if (totalBytes > params.maxResponseBytes) {
            failWithSizeLimit();
            return;
          }
          chunks.push(buf);
        });

        stream.on("end", () => {
          if (settled) return;
          settled = true;
          const combined = Buffer.concat(chunks);
          resolve({
            status,
            statusText,
            headers: responseHeaders,
            bodyText: combined.toString("utf8"),
            sizeBytes: combined.byteLength,
            truncated: false,
            redirectLocation,
          });
        });

        stream.on("error", () => {
          if (settled) return;
          settled = true;
          reject(new Error("UPSTREAM_STREAM_ERROR"));
        });
      }
    );

    req.setTimeout(params.timeoutMs, () => {
      req.destroy(new Error("UPSTREAM_TIMEOUT"));
    });

    req.on("error", (err) => {
      reject(err);
    });

    if (bodyBuffer) {
      req.write(bodyBuffer);
    }
    req.end();
  });
}

function getClientIp(request: NextRequest): string {
  const cfIp = request.headers.get("cf-connecting-ip")?.trim();
  if (cfIp) return cfIp;
  const xff = request.headers.get("x-forwarded-for")?.split(",")[0]?.trim();
  if (xff) return xff;
  return "unknown";
}

export async function POST(request: NextRequest) {
  const config = loadProxyConfig();

  // Feature-flagged off unless explicitly enabled on a supported runtime
  if (!config.enabled) {
    return NextResponse.json(
      {
        code: "PROXY_DISABLED",
        error:
          "Proxy Mode is currently disabled on this deployment. Use Direct Mode instead.",
      },
      { status: 503 }
    );
  }

  // Cross-origin abuse protection
  if (!isAllowedProxyOrigin(request.headers, request.url)) {
    return NextResponse.json(
      { error: "Cross-origin proxy requests are not permitted." },
      { status: 403 }
    );
  }

  // Require a shared rate limiter store in production (in-memory only allowed in local dev)
  const redisUrl = process.env.UPSTASH_REDIS_REST_URL;
  const redisToken = process.env.UPSTASH_REDIS_REST_TOKEN;
  const isDev = process.env.NODE_ENV === "development";

  if ((!redisUrl || !redisToken) && !isDev) {
    return NextResponse.json(
      {
        code: "PROXY_DISABLED",
        error:
          "Proxy Mode requires a shared rate limiter store and is unavailable on this deployment.",
      },
      { status: 503 }
    );
  }

  const limiter =
    redisUrl && redisToken
      ? createUpstashRateLimiter(redisUrl, redisToken)
      : createLocalDevRateLimiter();
  const clientIp = getClientIp(request);

  const rateResult = await limiter.acquire(clientIp, config);
  if (!rateResult.allowed) {
    if (rateResult.reason === "unavailable") {
      return NextResponse.json(
        { error: "Proxy rate limiter is temporarily unavailable." },
        { status: 503 }
      );
    }
    const headers: Record<string, string> = {};
    if (rateResult.retryAfterSeconds) {
      headers["Retry-After"] = String(rateResult.retryAfterSeconds);
    }
    return NextResponse.json(
      { error: "Proxy rate limit exceeded. Please try again later." },
      { status: 429, headers }
    );
  }

  try {
    // Enforce streaming request size limit (envelope + payload)
    const maxEnvelopeBytes = config.maxRequestBodyBytes + 65_536;
    const contentLengthHeader = request.headers.get("content-length");
    if (contentLengthHeader) {
      const declared = Number.parseInt(contentLengthHeader, 10);
      if (Number.isFinite(declared) && declared > maxEnvelopeBytes) {
        return NextResponse.json(
          { error: "Request payload exceeds the maximum allowed size." },
          { status: 413 }
        );
      }
    }

    const rawBytes = await request.arrayBuffer();
    if (rawBytes.byteLength > maxEnvelopeBytes) {
      return NextResponse.json(
        { error: "Request payload exceeds the maximum allowed size." },
        { status: 413 }
      );
    }

    let parsedBody: {
      url?: unknown;
      method?: unknown;
      headers?: unknown;
      body?: unknown;
    };
    try {
      parsedBody = JSON.parse(new TextDecoder("utf-8").decode(rawBytes)) as {
        url?: unknown;
        method?: unknown;
        headers?: unknown;
        body?: unknown;
      };
    } catch {
      return NextResponse.json({ error: "Invalid JSON request body." }, { status: 400 });
    }

    const method = validateProxyMethod(parsedBody.method);
    if (!method) {
      return NextResponse.json({ error: "Unsupported HTTP method." }, { status: 400 });
    }

    if (typeof parsedBody.url !== "string") {
      return NextResponse.json({ error: "Missing target URL." }, { status: 400 });
    }

    const urlCheck = validateProxyTargetUrl(parsedBody.url, config.allowedPorts);
    if (!urlCheck.valid || !urlCheck.url || !urlCheck.port) {
      return NextResponse.json(
        { error: urlCheck.error ?? "Invalid target URL." },
        { status: 400 }
      );
    }

    const bodyStr = typeof parsedBody.body === "string" ? parsedBody.body : null;
    if (bodyStr && Buffer.byteLength(bodyStr, "utf8") > config.maxRequestBodyBytes) {
      return NextResponse.json(
        { error: "Request body exceeds the 1 MB limit." },
        { status: 413 }
      );
    }

    const pinned = await resolveAndPinHost(urlCheck.url.hostname);
    if (!pinned) {
      return NextResponse.json(
        { error: "Target host could not be verified as a public address." },
        { status: 400 }
      );
    }

    const sanitizedHeaders = sanitizeOutboundHeaders(parsedBody.headers);
    const startedAt = performance.now();

    const upstream = await executePinnedHttpRequest({
      url: urlCheck.url,
      port: urlCheck.port,
      method,
      headers: sanitizedHeaders,
      body: bodyStr,
      pinned,
      timeoutMs: config.timeoutMs,
      maxResponseBytes: config.maxResponseBodyBytes,
    });

    const durationMs = Math.round((performance.now() - startedAt) * 100) / 100;

    return NextResponse.json(
      {
        status: upstream.status,
        statusText: upstream.statusText,
        durationMs,
        sizeBytes: upstream.sizeBytes,
        headers: upstream.headers,
        bodyText: upstream.bodyText,
        truncated: upstream.truncated,
        redirectLocation: upstream.redirectLocation,
      },
      {
        status: 200,
        headers: { "Cache-Control": "no-store" },
      }
    );
  } catch (err) {
    const code = err instanceof Error ? err.message : "";
    if (code === "RESPONSE_TOO_LARGE") {
      return NextResponse.json(
        { error: "Target response exceeded the maximum allowed size." },
        { status: 413 }
      );
    }
    if (code === "UPSTREAM_TIMEOUT") {
      return NextResponse.json({ error: "Target server timed out." }, { status: 504 });
    }
    return NextResponse.json(
      { error: "Unable to complete the proxied request." },
      { status: 502 }
    );
  } finally {
    await limiter.release(clientIp);
  }
}
