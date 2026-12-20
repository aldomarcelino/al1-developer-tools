import { NextResponse, type NextRequest } from "next/server";
import { lookup } from "node:dns/promises";
import {
  isPrivateOrReservedIp,
  validateExternalHttpUrl,
} from "@/features/citation-generator/lib/ssrf";

const MAX_BODY_BYTES = 1_500_000;
const REQUEST_TIMEOUT_MS = 6000;
const MAX_REDIRECTS = 3;

const rateBucket = new Map<string, { count: number; resetAt: number }>();

function checkRateLimit(clientKey: string): boolean {
  const now = Date.now();
  const entry = rateBucket.get(clientKey);
  if (!entry || now > entry.resetAt) {
    rateBucket.set(clientKey, { count: 1, resetAt: now + 60_000 });
    return true;
  }
  if (entry.count >= 30) return false;
  entry.count++;
  return true;
}

async function resolveAndVerifyHost(hostname: string): Promise<boolean> {
  try {
    const records = await lookup(hostname, { all: true });
    if (!records || records.length === 0) return false;
    return records.every((r) => !isPrivateOrReservedIp(r.address));
  } catch {
    return false;
  }
}

function decodeHtmlEntities(str: string): string {
  return str
    .replaceAll("&amp;", "&")
    .replaceAll("&lt;", "<")
    .replaceAll("&gt;", ">")
    .replaceAll("&quot;", '"')
    .replaceAll("&#39;", "'")
    .replaceAll("&nbsp;", " ")
    .trim();
}

function extractMetaMap(html: string): Record<string, string> {
  const map: Record<string, string> = {};
  const metaRe = /<meta\s+([^>]+)>/gi;
  let match: RegExpExecArray | null;
  while ((match = metaRe.exec(html)) !== null) {
    const attrs = match[1];
    const nameMatch = /(?:name|property)=["']([^"']+)["']/i.exec(attrs);
    const contentMatch = /content=["']([^"']*)["']/i.exec(attrs);
    if (nameMatch && contentMatch) {
      const key = nameMatch[1].toLowerCase().trim();
      if (!(key in map) && contentMatch[1].trim()) {
        map[key] = decodeHtmlEntities(contentMatch[1]);
      }
    }
  }
  return map;
}

function extractJsonLd(html: string): Record<string, unknown> | null {
  const scriptRe =
    /<script[^>]+type=["']application\/ld\+json["'][^>]*>([\s\S]*?)<\/script>/gi;
  let match: RegExpExecArray | null;
  while ((match = scriptRe.exec(html)) !== null) {
    try {
      const parsed = JSON.parse(match[1]) as unknown;
      const candidate = Array.isArray(parsed) ? parsed[0] : parsed;
      if (candidate && typeof candidate === "object") {
        return candidate as Record<string, unknown>;
      }
    } catch {
      // Ignore malformed JSON-LD blocks
    }
  }
  return null;
}

export async function GET(request: NextRequest) {
  const clientIp =
    request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || "local";
  if (!checkRateLimit(clientIp)) {
    return NextResponse.json(
      { error: "Rate limit exceeded. Please wait a moment." },
      { status: 429 }
    );
  }

  const rawUrl = request.nextUrl.searchParams.get("url") ?? "";
  const initialCheck = validateExternalHttpUrl(rawUrl);
  if (!initialCheck.valid || !initialCheck.url) {
    return NextResponse.json(
      { error: initialCheck.error ?? "Invalid URL." },
      { status: 400 }
    );
  }

  let currentUrl = initialCheck.url;
  let response: Response | null = null;

  try {
    for (let hop = 0; hop <= MAX_REDIRECTS; hop++) {
      const safeDns = await resolveAndVerifyHost(currentUrl.hostname);
      if (!safeDns) {
        return NextResponse.json(
          { error: "Target host could not be verified as a public address." },
          { status: 400 }
        );
      }

      const res = await fetch(currentUrl.href, {
        method: "GET",
        redirect: "manual",
        signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
        headers: {
          "User-Agent": "RamupodCitationBot/1.0 (+https://ramupod.com)",
          Accept: "text/html,application/xhtml+xml",
        },
      });

      if (res.status >= 300 && res.status < 400) {
        const location = res.headers.get("location");
        if (!location || hop === MAX_REDIRECTS) {
          return NextResponse.json(
            { error: "Too many redirects while fetching website metadata." },
            { status: 400 }
          );
        }
        const resolved = new URL(location, currentUrl);
        const hopCheck = validateExternalHttpUrl(resolved.href);
        if (!hopCheck.valid || !hopCheck.url) {
          return NextResponse.json(
            { error: hopCheck.error ?? "Blocked redirect target." },
            { status: 400 }
          );
        }
        currentUrl = hopCheck.url;
        continue;
      }

      response = res;
      break;
    }

    if (!response || !response.ok) {
      return NextResponse.json(
        {
          error: `Website returned HTTP ${response?.status ?? 502}. Enter details manually.`,
        },
        { status: 502 }
      );
    }

    const reader = response.body?.getReader();
    if (!reader) {
      return NextResponse.json({ error: "Empty response body." }, { status: 502 });
    }

    const chunks: Uint8Array[] = [];
    let totalBytes = 0;
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      if (value) {
        totalBytes += value.byteLength;
        if (totalBytes > MAX_BODY_BYTES) {
          await reader.cancel();
          break;
        }
        chunks.push(value);
      }
    }

    const html = new TextDecoder("utf-8", { fatal: false }).decode(Buffer.concat(chunks));
    const meta = extractMetaMap(html);
    const jsonLd = extractJsonLd(html);

    const titleTagMatch = /<title[^>]*>([\s\S]*?)<\/title>/i.exec(html);
    const rawTitle =
      meta["citation_title"] ||
      meta["og:title"] ||
      meta["twitter:title"] ||
      (typeof jsonLd?.headline === "string" ? jsonLd.headline : "") ||
      (titleTagMatch ? decodeHtmlEntities(titleTagMatch[1]) : "");

    const jsonLdAuthor =
      jsonLd?.author && typeof jsonLd.author === "object"
        ? Array.isArray(jsonLd.author)
          ? (jsonLd.author[0] as Record<string, unknown>)?.name
          : (jsonLd.author as Record<string, unknown>)?.name
        : undefined;

    const author =
      meta["citation_author"] ||
      meta["author"] ||
      meta["article:author"] ||
      (typeof jsonLdAuthor === "string" ? jsonLdAuthor : undefined);

    const publishedDate =
      meta["citation_publication_date"] ||
      meta["citation_date"] ||
      meta["article:published_time"] ||
      meta["date"] ||
      (typeof jsonLd?.datePublished === "string" ? jsonLd.datePublished : undefined);

    const siteName =
      meta["citation_journal_title"] ||
      meta["og:site_name"] ||
      currentUrl.hostname.replace(/^www\./, "");

    return NextResponse.json({
      url: currentUrl.href,
      title: rawTitle || currentUrl.href,
      siteName,
      author,
      publishedDate,
      doi: meta["citation_doi"],
    });
  } catch {
    return NextResponse.json(
      {
        error: "Could not reach website within timeout. Please enter metadata manually.",
      },
      { status: 504 }
    );
  }
}
