import { detectCitationInput, type DetectedInput } from "./input-detector.ts";
import {
  cleanString,
  createCitationId,
  normalizeCrossrefWork,
  normalizeDateParts,
  normalizeOpenAlexWork,
  normalizeWebsiteMetadata,
  parseIsoDateToCsl,
} from "./normalizer.ts";
import type { CslItem, CslName } from "./types.ts";

export interface LookupResponse {
  detected: DetectedInput;
  items: CslItem[];
  providerUsed?: string;
  error?: string;
}

const MEMORY_CACHE = new Map<string, CslItem[]>();

async function fetchJsonWithTimeout(url: string, timeoutMs = 6500): Promise<Response> {
  return await fetch(url, {
    signal: AbortSignal.timeout(timeoutMs),
    headers: { Accept: "application/json" },
  });
}

export async function lookupByDoi(
  doi: string
): Promise<{ items: CslItem[]; provider?: string }> {
  const cacheKey = `doi:${doi.toLowerCase()}`;
  const cached = MEMORY_CACHE.get(cacheKey);
  if (cached) return { items: cached, provider: cached[0]?._provider };

  // 1. Crossref (Polite pool)
  try {
    const res = await fetchJsonWithTimeout(
      `https://api.crossref.org/works/${encodeURIComponent(doi)}?mailto=tools@ramupod.com`
    );
    if (res.ok) {
      const data = (await res.json()) as { message?: Record<string, unknown> };
      if (data.message) {
        const item = normalizeCrossrefWork(data.message);
        MEMORY_CACHE.set(cacheKey, [item]);
        return { items: [item], provider: "Crossref" };
      }
    }
  } catch {
    // Fall through to DataCite
  }

  // 2. DataCite
  try {
    const res = await fetchJsonWithTimeout(
      `https://api.datacite.org/dois/${encodeURIComponent(doi)}`
    );
    if (res.ok) {
      const json = (await res.json()) as {
        data?: { attributes?: Record<string, unknown> };
      };
      const attr = json.data?.attributes;
      if (attr) {
        const titles = Array.isArray(attr.titles) ? attr.titles : [];
        const title =
          cleanString((titles[0] as Record<string, unknown>)?.title) ?? "Untitled Work";
        const creators = Array.isArray(attr.creators) ? attr.creators : [];
        const author: CslName[] = creators
          .map((c): CslName | null => {
            const obj = c as Record<string, unknown>;
            const family = cleanString(obj.familyName);
            const given = cleanString(obj.givenName);
            const name = cleanString(obj.name);
            if (family && given) return { family, given };
            if (name) return { literal: name };
            return null;
          })
          .filter((a): a is CslName => a !== null);

        const item: CslItem = {
          id: createCitationId(),
          type: "dataset",
          title,
          ...(author.length > 0 ? { author } : {}),
          ...(cleanString(attr.publisher)
            ? { publisher: cleanString(attr.publisher) }
            : {}),
          ...(typeof attr.publicationYear === "number"
            ? { issued: normalizeDateParts(attr.publicationYear) }
            : {}),
          DOI: doi,
          _provider: "DataCite",
          _verified: true,
          _createdAt: Date.now(),
        };
        MEMORY_CACHE.set(cacheKey, [item]);
        return { items: [item], provider: "DataCite" };
      }
    }
  } catch {
    // Fall through to OpenAlex
  }

  // 3. OpenAlex fallback
  try {
    const res = await fetchJsonWithTimeout(
      `https://api.openalex.org/works/https://doi.org/${encodeURIComponent(doi)}`
    );
    if (res.ok) {
      const work = (await res.json()) as Record<string, unknown>;
      const item = normalizeOpenAlexWork(work);
      MEMORY_CACHE.set(cacheKey, [item]);
      return { items: [item], provider: "OpenAlex" };
    }
  } catch {
    // Exhausted providers
  }

  return { items: [] };
}

export async function lookupByIsbn(
  isbn: string
): Promise<{ items: CslItem[]; provider?: string }> {
  const cacheKey = `isbn:${isbn}`;
  const cached = MEMORY_CACHE.get(cacheKey);
  if (cached) return { items: cached, provider: cached[0]?._provider };

  // 1. Open Library
  try {
    const res = await fetchJsonWithTimeout(
      `https://openlibrary.org/api/books?bibkeys=ISBN:${encodeURIComponent(isbn)}&format=json&jscmd=data`
    );
    if (res.ok) {
      const json = (await res.json()) as Record<string, Record<string, unknown>>;
      const book = json[`ISBN:${isbn}`];
      if (book) {
        const authorsRaw = Array.isArray(book.authors) ? book.authors : [];
        const author: CslName[] = authorsRaw
          .map((a): CslName | null => {
            const name = cleanString((a as Record<string, unknown>)?.name);
            if (!name) return null;
            const parts = name.split(" ");
            if (parts.length === 1) return { literal: parts[0] };
            const family = parts.pop()!;
            return { family, given: parts.join(" ") };
          })
          .filter((a): a is CslName => a !== null);

        const publishers = Array.isArray(book.publishers) ? book.publishers : [];
        const pubName = cleanString((publishers[0] as Record<string, unknown>)?.name);
        const yearMatch = /\d{4}/.exec(cleanString(book.publish_date) ?? "");

        const item: CslItem = {
          id: createCitationId(),
          type: "book",
          title: cleanString(book.title) ?? "Untitled Book",
          ...(author.length > 0 ? { author } : {}),
          ...(pubName ? { publisher: pubName } : {}),
          ...(yearMatch ? { issued: normalizeDateParts(Number(yearMatch[0])) } : {}),
          ISBN: isbn,
          _provider: "Open Library",
          _verified: true,
          _createdAt: Date.now(),
        };
        MEMORY_CACHE.set(cacheKey, [item]);
        return { items: [item], provider: "Open Library" };
      }
    }
  } catch {
    // Fall through to Google Books
  }

  // 2. Google Books API
  try {
    const res = await fetchJsonWithTimeout(
      `https://www.googleapis.com/books/v1/volumes?q=isbn:${encodeURIComponent(isbn)}`
    );
    if (res.ok) {
      const json = (await res.json()) as {
        items?: Array<{ volumeInfo?: Record<string, unknown> }>;
      };
      const info = json.items?.[0]?.volumeInfo;
      if (info) {
        const rawAuthors = Array.isArray(info.authors) ? info.authors : [];
        const author: CslName[] = rawAuthors
          .map((n): CslName | null => {
            const name = cleanString(n);
            if (!name) return null;
            const parts = name.split(" ");
            if (parts.length === 1) return { literal: parts[0] };
            const family = parts.pop()!;
            return { family, given: parts.join(" ") };
          })
          .filter((a): a is CslName => a !== null);

        const item: CslItem = {
          id: createCitationId(),
          type: "book",
          title: cleanString(info.title) ?? "Untitled Book",
          ...(author.length > 0 ? { author } : {}),
          ...(cleanString(info.publisher)
            ? { publisher: cleanString(info.publisher) }
            : {}),
          ...(parseIsoDateToCsl(cleanString(info.publishedDate))
            ? { issued: parseIsoDateToCsl(cleanString(info.publishedDate)) }
            : {}),
          ISBN: isbn,
          _provider: "Google Books",
          _verified: true,
          _createdAt: Date.now(),
        };
        MEMORY_CACHE.set(cacheKey, [item]);
        return { items: [item], provider: "Google Books" };
      }
    }
  } catch {
    // Exhausted
  }

  return { items: [] };
}

export async function lookupByPmid(
  pmid: string
): Promise<{ items: CslItem[]; provider?: string }> {
  try {
    const res = await fetchJsonWithTimeout(
      `https://eutils.ncbi.nlm.nih.gov/entrez/eutils/esummary.fcgi?db=pubmed&id=${encodeURIComponent(
        pmid
      )}&retmode=json&tool=ramupod&email=tools@ramupod.com`
    );
    if (!res.ok) return { items: [] };
    const json = (await res.json()) as {
      result?: Record<string, Record<string, unknown>>;
    };
    const record = json.result?.[pmid];
    if (!record || !record.title) return { items: [] };

    const rawAuthors = Array.isArray(record.authors) ? record.authors : [];
    const author: CslName[] = rawAuthors
      .map((a): CslName | null => {
        const name = cleanString((a as Record<string, unknown>)?.name);
        if (!name) return null;
        const parts = name.split(" ");
        if (parts.length === 1) return { literal: parts[0] };
        return { family: parts[0], given: parts.slice(1).join(" ") };
      })
      .filter((a): a is CslName => a !== null);

    const yearMatch = /\d{4}/.exec(cleanString(record.pubdate) ?? "");
    const articleIds = Array.isArray(record.articleids) ? record.articleids : [];
    const doiObj = articleIds.find(
      (x) => (x as Record<string, unknown>)?.idtype === "doi"
    ) as Record<string, unknown> | undefined;

    const item: CslItem = {
      id: createCitationId(),
      type: "article-journal",
      title: cleanString(record.title)?.replace(/\.$/, "") ?? "Untitled Article",
      ...(author.length > 0 ? { author } : {}),
      ...(cleanString(record.fulljournalname)
        ? { "container-title": cleanString(record.fulljournalname) }
        : {}),
      ...(yearMatch ? { issued: normalizeDateParts(Number(yearMatch[0])) } : {}),
      ...(cleanString(record.volume) ? { volume: cleanString(record.volume) } : {}),
      ...(cleanString(record.issue) ? { issue: cleanString(record.issue) } : {}),
      ...(cleanString(record.pages) ? { page: cleanString(record.pages) } : {}),
      ...(cleanString(doiObj?.value) ? { DOI: cleanString(doiObj?.value) } : {}),
      PMID: pmid,
      _provider: "PubMed",
      _verified: true,
      _createdAt: Date.now(),
    };
    return { items: [item], provider: "PubMed" };
  } catch {
    return { items: [] };
  }
}

export async function searchByTitle(
  query: string
): Promise<{ items: CslItem[]; provider?: string }> {
  try {
    const res = await fetchJsonWithTimeout(
      `https://api.openalex.org/works?search=${encodeURIComponent(
        query
      )}&per_page=6&select=id,doi,title,publication_year,publication_date,type,authorships,primary_location,biblio`
    );
    if (res.ok) {
      const json = (await res.json()) as { results?: Array<Record<string, unknown>> };
      if (json.results && json.results.length > 0) {
        return {
          items: json.results.map(normalizeOpenAlexWork),
          provider: "OpenAlex",
        };
      }
    }
  } catch {
    // Fallback to Crossref
  }

  try {
    const res = await fetchJsonWithTimeout(
      `https://api.crossref.org/works?query.title=${encodeURIComponent(
        query
      )}&rows=6&mailto=tools@ramupod.com`
    );
    if (res.ok) {
      const json = (await res.json()) as {
        message?: { items?: Array<Record<string, unknown>> };
      };
      const items = json.message?.items ?? [];
      if (items.length > 0) {
        return { items: items.map(normalizeCrossrefWork), provider: "Crossref" };
      }
    }
  } catch {
    // Ignore
  }

  return { items: [] };
}

export async function lookupByUrl(url: string): Promise<{
  items: CslItem[];
  provider?: string;
  error?: string;
}> {
  try {
    const res = await fetch(`/api/citation-metadata?url=${encodeURIComponent(url)}`, {
      signal: AbortSignal.timeout(8000),
    });
    const json = (await res.json()) as {
      url?: string;
      title?: string;
      siteName?: string;
      author?: string;
      publishedDate?: string;
      doi?: string;
      error?: string;
    };
    if (!res.ok) {
      return { items: [], error: json.error ?? "Failed to fetch website metadata." };
    }
    if (json.doi) {
      const doiRes = await lookupByDoi(json.doi);
      if (doiRes.items.length > 0) {
        return { items: doiRes.items, provider: `${doiRes.provider} (via URL DOI)` };
      }
    }
    const item = normalizeWebsiteMetadata({
      url: json.url ?? url,
      title: json.title,
      siteName: json.siteName,
      author: json.author,
      publishedDate: json.publishedDate,
      doi: json.doi,
    });
    return { items: [item], provider: "Website Metadata" };
  } catch {
    return {
      items: [],
      error: "Could not retrieve website metadata. Please enter the source manually.",
    };
  }
}

export async function universalCitationLookup(rawInput: string): Promise<LookupResponse> {
  const detected = detectCitationInput(rawInput);
  if (!detected.normalized) {
    return {
      detected,
      items: [],
      error: "Enter a URL, DOI, ISBN, PMID, or title to search.",
    };
  }

  if (detected.kind === "doi") {
    const res = await lookupByDoi(detected.normalized);
    return {
      detected,
      items: res.items,
      providerUsed: res.provider,
      ...(res.items.length === 0
        ? { error: `No metadata found for DOI "${detected.normalized}".` }
        : {}),
    };
  }

  if (detected.kind === "isbn") {
    const res = await lookupByIsbn(detected.normalized);
    return {
      detected,
      items: res.items,
      providerUsed: res.provider,
      ...(res.items.length === 0
        ? { error: `No book metadata found for ISBN "${detected.normalized}".` }
        : {}),
    };
  }

  if (detected.kind === "pmid") {
    const res = await lookupByPmid(detected.normalized);
    return {
      detected,
      items: res.items,
      providerUsed: res.provider,
      ...(res.items.length === 0
        ? { error: `No article found for PMID "${detected.normalized}".` }
        : {}),
    };
  }

  if (detected.kind === "url") {
    const res = await lookupByUrl(detected.normalized);
    return {
      detected,
      items: res.items,
      providerUsed: res.provider,
      ...(res.error ? { error: res.error } : {}),
    };
  }

  const res = await searchByTitle(detected.normalized);
  return {
    detected,
    items: res.items,
    providerUsed: res.provider,
    ...(res.items.length === 0
      ? { error: `No matching works found for "${detected.normalized}".` }
      : {}),
  };
}
