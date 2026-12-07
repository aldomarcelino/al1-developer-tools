import type { CslItem, QualityIssue } from "./types.ts";

const DOI_RE = /^10\.\d{4,9}\/[^\s]+$/i;
const URL_RE = /^https?:\/\/[^\s/$.?#].[^\s]*$/i;

export interface QualityReport {
  score: number; // 0-100 completeness score
  issues: QualityIssue[];
  duplicateGroups: string[][];
}

export function evaluateCitationItem(item: CslItem): QualityIssue[] {
  const issues: QualityIssue[] = [];

  if (!item.title || item.title.trim() === "" || item.title === "Untitled Work") {
    issues.push({
      id: `${item.id}-title`,
      itemId: item.id,
      severity: "error",
      code: "missing_title",
      message: "Missing or placeholder title.",
    });
  }

  if (!item.author || item.author.length === 0) {
    issues.push({
      id: `${item.id}-author`,
      itemId: item.id,
      severity: "warning",
      code: "missing_author",
      message: "No author specified (citation will fall back to title).",
    });
  }

  if (!item.issued?.["date-parts"]?.[0]?.[0] && !item.issued?.literal) {
    issues.push({
      id: `${item.id}-date`,
      itemId: item.id,
      severity: "warning",
      code: "missing_date",
      message: "Missing publication year (formatted as n.d. / t.t.).",
    });
  }

  if (item.type === "article-journal") {
    const missing: string[] = [];
    if (!item["container-title"]) missing.push("journal name");
    if (!item.volume) missing.push("volume");
    if (!item.page && !item.DOI) missing.push("page range or DOI");
    if (missing.length > 0) {
      issues.push({
        id: `${item.id}-journal`,
        itemId: item.id,
        severity: "warning",
        code: "incomplete_journal",
        message: `Incomplete journal metadata: missing ${missing.join(", ")}.`,
      });
    }
  }

  if (item.DOI && !DOI_RE.test(item.DOI.trim())) {
    issues.push({
      id: `${item.id}-doi`,
      itemId: item.id,
      severity: "error",
      code: "invalid_doi",
      message: `DOI "${item.DOI}" does not match standard 10.xxxx/... format.`,
    });
  }

  if (item.URL && !URL_RE.test(item.URL.trim())) {
    issues.push({
      id: `${item.id}-url`,
      itemId: item.id,
      severity: "error",
      code: "invalid_url",
      message: `URL "${item.URL}" is not a valid http(s) URL.`,
    });
  }

  if (!item._verified) {
    issues.push({
      id: `${item.id}-unverified`,
      itemId: item.id,
      severity: "info",
      code: "unverified_source",
      message:
        "Formatting is generated from entered/scraped fields; verify details against the original source.",
    });
  }

  return issues;
}

export function evaluateBibliographyQuality(items: CslItem[]): QualityReport {
  if (items.length === 0) {
    return { score: 100, issues: [], duplicateGroups: [] };
  }

  const allIssues: QualityIssue[] = [];
  const byDoi = new Map<string, string[]>();
  const byTitle = new Map<string, string[]>();

  let totalChecks = 0;
  let passedChecks = 0;

  for (const item of items) {
    const itemIssues = evaluateCitationItem(item);
    allIssues.push(...itemIssues);

    // 4 core completeness checks per item: title, author, date, container/publisher or URL/DOI
    totalChecks += 4;
    if (item.title && item.title !== "Untitled Work") passedChecks++;
    if (item.author && item.author.length > 0) passedChecks++;
    if (item.issued?.["date-parts"]?.[0]?.[0] || item.issued?.literal) passedChecks++;
    if (item["container-title"] || item.publisher || item.DOI || item.URL) passedChecks++;

    if (item.DOI) {
      const key = item.DOI.trim().toLowerCase();
      byDoi.set(key, [...(byDoi.get(key) ?? []), item.id]);
    }
    const normTitle = item.title
      .toLowerCase()
      .replace(/[^a-z0-9\s]/g, "")
      .replace(/\s+/g, " ")
      .trim();
    if (normTitle.length > 6) {
      byTitle.set(normTitle, [...(byTitle.get(normTitle) ?? []), item.id]);
    }
  }

  const duplicateGroups: string[][] = [];
  const seenPairs = new Set<string>();

  for (const group of [...byDoi.values(), ...byTitle.values()]) {
    if (group.length > 1) {
      const key = [...group].sort().join(",");
      if (!seenPairs.has(key)) {
        seenPairs.add(key);
        duplicateGroups.push(group);
        allIssues.push({
          id: `dup-${key}`,
          itemId: group[0],
          severity: "warning",
          code: "duplicate_ref",
          message: `Potential duplicate reference detected (${group.length} matching entries).`,
        });
      }
    }
  }

  const score = totalChecks > 0 ? Math.round((passedChecks / totalChecks) * 100) : 100;
  return { score, issues: allIssues, duplicateGroups };
}
