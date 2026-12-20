import type { CslDate, CslItem, CslItemType, CslName } from "./types.ts";

export function createCitationId(prefix = "cit"): string {
  if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
    return `${prefix}-${crypto.randomUUID().slice(0, 8)}`;
  }
  return `${prefix}-${Math.random().toString(36).slice(2, 10)}`;
}

export function cleanString(v: unknown): string | undefined {
  if (typeof v !== "string") return undefined;
  const trimmed = v.replace(/\s+/g, " ").trim();
  return trimmed.length > 0 ? trimmed : undefined;
}

export function normalizeDateParts(
  year?: number,
  month?: number,
  day?: number
): CslDate | undefined {
  if (!year || !Number.isFinite(year) || year < 100 || year > 2200) return undefined;
  const parts: number[] = [Math.trunc(year)];
  if (month && month >= 1 && month <= 12) {
    parts.push(Math.trunc(month));
    if (day && day >= 1 && day <= 31) {
      parts.push(Math.trunc(day));
    }
  }
  return { "date-parts": [parts] };
}

export function parseIsoDateToCsl(raw: string | undefined): CslDate | undefined {
  if (!raw) return undefined;
  const match = /^(\d{4})(?:-(\d{1,2})(?:-(\d{1,2}))?)?/.exec(raw.trim());
  if (!match) return undefined;
  return normalizeDateParts(
    Number(match[1]),
    match[2] ? Number(match[2]) : undefined,
    match[3] ? Number(match[3]) : undefined
  );
}

/**
 * Normalizes a Crossref REST API work record to CSL-JSON without fabricating missing fields.
 */
export function normalizeCrossrefWork(work: Record<string, unknown>): CslItem {
  const rawType = cleanString(work.type) ?? "";
  let type: CslItemType = "article-journal";
  if (rawType === "proceedings-article") type = "paper-conference";
  else if (rawType === "book" || rawType === "monograph") type = "book";
  else if (rawType === "book-chapter") type = "chapter";
  else if (rawType === "dissertation") type = "thesis";
  else if (rawType === "report") type = "report";
  else if (rawType === "dataset") type = "dataset";

  const titles = Array.isArray(work.title) ? work.title : [];
  const title = cleanString(titles[0]) ?? "Untitled Work";

  const containerTitles = Array.isArray(work["container-title"])
    ? work["container-title"]
    : [];
  const containerTitle = cleanString(containerTitles[0]);

  const rawAuthors = Array.isArray(work.author) ? work.author : [];
  const author: CslName[] = rawAuthors
    .map((a): CslName | null => {
      if (!a || typeof a !== "object") return null;
      const obj = a as Record<string, unknown>;
      const literal = cleanString(obj.name);
      if (literal) return { literal };
      const family = cleanString(obj.family);
      const given = cleanString(obj.given);
      if (!family && !given) return null;
      if (family && !given) return { literal: family };
      return { ...(family ? { family } : {}), ...(given ? { given } : {}) };
    })
    .filter((a): a is CslName => a !== null);

  let issued: CslDate | undefined;
  const issuedRaw = (work["published-print"] ??
    work["published-online"] ??
    work.issued) as { "date-parts"?: number[][] } | undefined;
  if (issuedRaw?.["date-parts"]?.[0]?.length) {
    const [y, m, d] = issuedRaw["date-parts"][0];
    issued = normalizeDateParts(y, m, d);
  }

  return {
    id: createCitationId(),
    type,
    title,
    ...(author.length > 0 ? { author } : {}),
    ...(containerTitle ? { "container-title": containerTitle } : {}),
    ...(cleanString(work.publisher) ? { publisher: cleanString(work.publisher) } : {}),
    ...(issued ? { issued } : {}),
    ...(cleanString(work.volume) ? { volume: cleanString(work.volume) } : {}),
    ...(cleanString(work.issue) ? { issue: cleanString(work.issue) } : {}),
    ...(cleanString(work.page) ? { page: cleanString(work.page) } : {}),
    ...(cleanString(work.DOI) ? { DOI: cleanString(work.DOI) } : {}),
    ...(cleanString(work.URL) ? { URL: cleanString(work.URL) } : {}),
    _provider: "Crossref",
    _verified: true,
    _createdAt: Date.now(),
  };
}

/**
 * Normalizes an OpenAlex work record to CSL-JSON without fabricating missing fields.
 */
export function normalizeOpenAlexWork(work: Record<string, unknown>): CslItem {
  const title = cleanString(work.title) ?? "Untitled Work";
  const doiRaw = cleanString(work.doi);
  const doi = doiRaw ? doiRaw.replace(/^https?:\/\/doi\.org\//i, "") : undefined;

  const authorships = Array.isArray(work.authorships) ? work.authorships : [];
  const author: CslName[] = authorships
    .map((entry): CslName | null => {
      if (!entry || typeof entry !== "object") return null;
      const aObj = (entry as Record<string, unknown>).author as
        Record<string, unknown> | undefined;
      const displayName = cleanString(aObj?.display_name);
      if (!displayName) return null;
      const parts = displayName.split(" ");
      if (parts.length === 1) return { literal: parts[0] };
      const family = parts.pop()!;
      const given = parts.join(" ");
      return { family, given };
    })
    .filter((a): a is CslName => a !== null);

  const primaryLoc = work.primary_location as Record<string, unknown> | undefined;
  const source = primaryLoc?.source as Record<string, unknown> | undefined;
  const containerTitle = cleanString(source?.display_name);
  const biblio = work.biblio as Record<string, unknown> | undefined;
  const firstPage = cleanString(biblio?.first_page);
  const lastPage = cleanString(biblio?.last_page);
  const page = firstPage && lastPage ? `${firstPage}-${lastPage}` : firstPage;
  const pubYear =
    typeof work.publication_year === "number" ? work.publication_year : undefined;
  const issued =
    parseIsoDateToCsl(cleanString(work.publication_date)) ?? normalizeDateParts(pubYear);

  return {
    id: createCitationId(),
    type: cleanString(work.type) === "book" ? "book" : "article-journal",
    title,
    ...(author.length > 0 ? { author } : {}),
    ...(containerTitle ? { "container-title": containerTitle } : {}),
    ...(issued ? { issued } : {}),
    ...(cleanString(biblio?.volume) ? { volume: cleanString(biblio?.volume) } : {}),
    ...(cleanString(biblio?.issue) ? { issue: cleanString(biblio?.issue) } : {}),
    ...(page ? { page } : {}),
    ...(doi ? { DOI: doi } : {}),
    _provider: "OpenAlex",
    _verified: Boolean(doi),
    _createdAt: Date.now(),
  };
}

/**
 * Normalizes a website metadata payload into a CSL-JSON webpage item.
 */
export function normalizeWebsiteMetadata(meta: {
  url: string;
  title?: string;
  siteName?: string;
  author?: string;
  publishedDate?: string;
  doi?: string;
}): CslItem {
  const now = new Date();
  const author: CslName[] = meta.author ? [{ literal: meta.author }] : [];

  return {
    id: createCitationId(),
    type: "webpage",
    title: cleanString(meta.title) ?? meta.url,
    ...(author.length > 0 ? { author } : {}),
    ...(cleanString(meta.siteName)
      ? { "container-title": cleanString(meta.siteName) }
      : {}),
    ...(parseIsoDateToCsl(meta.publishedDate)
      ? { issued: parseIsoDateToCsl(meta.publishedDate) }
      : {}),
    accessed: normalizeDateParts(now.getFullYear(), now.getMonth() + 1, now.getDate()),
    URL: meta.url,
    ...(cleanString(meta.doi) ? { DOI: cleanString(meta.doi) } : {}),
    _provider: "Website Metadata",
    _verified: false,
    _createdAt: Date.now(),
  };
}
