import CSL from "citeproc";
import { BUILTIN_CSL_XML, CSL_LOCALES } from "./csl-styles.ts";
import type {
  BuiltinCitationStyleId,
  CslItem,
  CustomCslStyle,
  FormattedCitationOutput,
} from "./types.ts";

function stripHtml(html: string): string {
  return html
    .replace(/<[^>]+>/g, "")
    .replaceAll("&amp;", "&")
    .replaceAll("&lt;", "<")
    .replaceAll("&gt;", ">")
    .replaceAll("&quot;", '"')
    .replaceAll("&#39;", "'")
    .replace(/\s+/g, " ")
    .trim();
}

export function resolveStyleXml(
  styleId: string,
  customStyles: CustomCslStyle[] = []
): string {
  const custom = customStyles.find((s) => s.id === styleId);
  if (custom) return custom.xml;
  if (styleId in BUILTIN_CSL_XML) {
    return BUILTIN_CSL_XML[styleId as BuiltinCitationStyleId];
  }
  return BUILTIN_CSL_XML["apa-7"];
}

export function formatSingleCitation(
  item: CslItem,
  styleId: string,
  locale: "en-US" | "id-ID" = "en-US",
  customStyles: CustomCslStyle[] = []
): FormattedCitationOutput {
  const batch = formatBibliographyBatch([item], styleId, locale, customStyles);
  return (
    batch.byId[item.id] ?? {
      bibliographyHtml: item.title,
      bibliographyText: item.title,
      inTextParenthetical: `(${item.title})`,
      inTextNarrative: item.title,
    }
  );
}

export interface BatchBibliographyResult {
  orderedIds: string[];
  entriesHtml: string[];
  entriesText: string[];
  byId: Record<string, FormattedCitationOutput>;
  isNoteStyle: boolean;
}

/**
 * Formats an entire bibliography list using citeproc-js so numbering, sorting,
 * same-author/same-year disambiguation (2024a, 2024b), and hanging indents are accurate.
 */
export function formatBibliographyBatch(
  items: CslItem[],
  styleId: string,
  locale: "en-US" | "id-ID" = "en-US",
  customStyles: CustomCslStyle[] = []
): BatchBibliographyResult {
  if (items.length === 0) {
    return {
      orderedIds: [],
      entriesHtml: [],
      entriesText: [],
      byId: {},
      isNoteStyle: styleId === "chicago-note" || styleId === "turabian",
    };
  }

  const styleXml = resolveStyleXml(styleId, customStyles);
  const itemMap = new Map<string, CslItem>(items.map((item) => [item.id, item]));
  const isNoteStyle =
    styleId === "chicago-note" || styleId === "turabian" || /class="note"/.test(styleXml);

  const sys = {
    retrieveLocale: (lang: string) =>
      lang.startsWith("id") ? CSL_LOCALES["id-ID"] : CSL_LOCALES["en-US"],
    retrieveItem: (id: string) => itemMap.get(id),
  };

  const citeproc = new CSL.Engine(sys, styleXml, locale);
  citeproc.updateItems(items.map((i) => i.id));

  // First compute full bibliography so all items are registered & disambiguated together
  const bibResult = citeproc.makeBibliography();
  const orderedIds: string[] = [];
  const entriesHtml: string[] = [];
  const entriesText: string[] = [];
  const byId: Record<string, FormattedCitationOutput> = {};

  for (const item of items) {
    byId[item.id] = {
      bibliographyHtml: item.title,
      bibliographyText: item.title,
      inTextParenthetical: `(${item.title})`,
      inTextNarrative: item.title,
    };
  }

  if (
    bibResult &&
    Array.isArray(bibResult[0]?.entry_ids) &&
    Array.isArray(bibResult[1])
  ) {
    const rawIds = bibResult[0].entry_ids as string[][];
    const rawEntries = bibResult[1] as string[];
    rawEntries.forEach((html, idx) => {
      const id = rawIds[idx]?.[0] ?? items[idx]?.id ?? String(idx);
      const text = stripHtml(html);
      orderedIds.push(id);
      entriesHtml.push(html);
      entriesText.push(text);
      if (byId[id]) {
        byId[id].bibliographyHtml = html;
        byId[id].bibliographyText = text;
      }
    });
  }

  // Register all items in a single sequence so numeric indices ([1], [2], [3]) and
  // year-suffix disambiguation (2024a, 2024b) reflect the whole bibliography
  const preClusters: Array<[string, number]> = [];
  for (let i = 0; i < items.length; i++) {
    const item = items[i];
    const clusterId = `c-${item.id}`;
    const res = citeproc.processCitationCluster(
      {
        citationID: clusterId,
        citationItems: [{ id: item.id }],
        properties: { noteIndex: i + 1 },
      },
      preClusters,
      []
    );
    const renderedPair = res?.[1]?.find(
      (entry: [number, string, string]) => entry[2] === clusterId
    );
    const parentheticalHtml = renderedPair?.[1] ?? "";
    const parenthetical = stripHtml(parentheticalHtml);
    preClusters.push([clusterId, i + 1]);

    const firstAuthor = item.author?.[0];
    const authorDisplay = firstAuthor
      ? firstAuthor.literal || firstAuthor.family || firstAuthor.given || item.title
      : item.title;

    // Derive narrative form by stripping outer parentheses for author-date styles
    let inTextNarrative = parenthetical;
    if (!isNoteStyle && parenthetical.startsWith("(") && parenthetical.endsWith(")")) {
      const inner = parenthetical.slice(1, -1);
      const yearMatch = /(\d{4}[a-z]?|n\.d\.|t\.t\.)$/i.exec(inner);
      if (yearMatch) {
        inTextNarrative = `${authorDisplay} (${yearMatch[1]})`;
      }
    }

    byId[item.id] = {
      ...byId[item.id],
      inTextParenthetical: parenthetical,
      inTextNarrative,
      ...(isNoteStyle
        ? { footnoteHtml: parentheticalHtml, footnoteText: parenthetical }
        : {}),
    };
  }

  return { orderedIds, entriesHtml, entriesText, byId, isNoteStyle };
}
