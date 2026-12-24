import type { Locale } from "../lib/i18n/config.ts";
import { indonesianCategories } from "./category-copy-id.ts";
import { indonesianTools } from "./tool-copy-id.ts";
import categoryData from "./tool-categories.json" with { type: "json" };
import toolsData from "./tools.json" with { type: "json" };
import { featuredToolSlugs, shortcutSlugs } from "./tool-presentation.ts";

export function toolCategoryLabel(category: string, locale: Locale = "en"): string {
  const entry = categoryData.find(({ name }) => name === category);
  if (!entry) return category;
  return categoryCopy(entry, locale).filterLabel;
}

export function categoryCopy<T extends (typeof categoryData)[number]>(
  category: T,
  locale: Locale
): T {
  const copy = locale === "id" ? indonesianCategories[category.slug] : undefined;
  return copy ? { ...category, ...copy } : category;
}

/** All valid icon keys - must stay in sync with toolIcons in tool-icons.ts. */
export type ToolIcon =
  | "heic"
  | "crop"
  | "eraser"
  | "video"
  | "bug"
  | "vector"
  | "network"
  | "mock"
  | "ruler"
  | "schedule"
  | "yaml"
  | "calendar"
  | "imagepdf"
  | "pdfcompress"
  | "pdf"
  | "palette"
  | "globe"
  | "table"
  | "percent"
  | "qr"
  | "clean"
  | "image"
  | "json"
  | "markdown"
  | "diff"
  | "key"
  | "token"
  | "binary"
  | "regex"
  | "clock"
  | "hash"
  | "types"
  | "webhook"
  | "database"
  | "terminal"
  | "notes"
  | "lorem"
  | "text"
  | "mic"
  | "volume"
  | "pdfimages"
  | "wordpdf"
  | "pdfword"
  | "pdfmarkdown"
  | "pdfeditor"
  | "calculator"
  | "markdownpdf"
  | "codeimage"
  | "htmlplay"
  | "graduation"
  | "folder"
  | "briefcase"
  | "megaphone"
  | "shield"
  | "archive"
  | "receipt"
  | "film"
  | "screenshot"
  | "exif"
  | "pdfcompare"
  | "caption"
  | "campaignlink"
  | "cv"
  | "latex"
  | "jobtracker"
  | "barcode"
  | "ktpwatermark"
  | "pasfoto"
  | "schedulegrid"
  | "quote"
  | "habit"
  | "videostudio"
  | "videotrim"
  | "videosplit"
  | "videomerge"
  | "videocompress"
  | "videoconvert"
  | "videoresize"
  | "videocrop"
  | "videogif"
  | "extractaudio"
  | "extractframes"
  | "removeaudio"
  | "videospeed"
  | "videowatermark"
  | "subtitleeditor"
  | "graphing"
  | "pomodoro"
  | "stopwatch"
  | "timer"
  | "keypair"
  | "totp"
  | "jwtsign"
  | "subnet"
  | "chmod"
  | "hexview"
  | "xml"
  | "jsonpath"
  | "favicon"
  | "ogimage"
  | "cssclamp"
  | "dbschema"
  | "carousel"
  | "pricetag"
  | "flashcards"
  | "planner"
  | "pptxsplit"
  | "pptxmerge"
  | "atsChecker"
  | "gpaSimulator"
  | "submissionAssistant"
  | "researchManager"
  | "teleprompter"
  | "pipette"
  | "scale"
  | "coverletter"
  | "subtitlestudio"
  | "journal"
  | "ocr"
  | "unzip";

export type Tool = {
  slug: string;
  name: string;
  description: string;
  highlights?: readonly string[];
  keywords: readonly string[];
  category: string;
  secondaryCategories?: readonly string[];
  icon: ToolIcon;
  phase: number;
  status: string;
};

export function toolCategoriesList(tool: Tool): readonly string[] {
  return tool.secondaryCategories?.length
    ? [tool.category, ...tool.secondaryCategories]
    : [tool.category];
}

export function toolHasCategory(tool: Tool, category: string): boolean {
  return (
    tool.category === category || (tool.secondaryCategories?.includes(category) ?? false)
  );
}

export function toolCopy(tool: Tool, locale: Locale): Tool {
  const copy = locale === "id" ? indonesianTools[tool.slug] : undefined;
  return copy ? { ...tool, ...copy } : tool;
}

export const tools = toolsData as readonly Tool[];

export const availableTools = tools.filter(({ status }) => status === "available");

const availableCategories = new Set(
  availableTools.flatMap((tool) => toolCategoriesList(tool))
);

export const categoryFilters = [
  { value: "All", label: "All" },
  ...categoryData
    .filter(({ name }) => availableCategories.has(name))
    .map(({ name, filterLabel }) => ({ value: name, label: filterLabel })),
];

export const headerTools = shortcutSlugs.flatMap((slug) => {
  const tool = availableTools.find((item) => item.slug === slug);
  return tool ? [tool] : [];
});

export function isFeaturedTool(slug: string): boolean {
  return featuredToolSlugs.includes(slug);
}

function normalizeSearch(value: string): string {
  return value
    .normalize("NFKD")
    .replace(/\p{M}/gu, "")
    .toLowerCase()
    .replace(/[^\p{L}\p{N}]+/gu, " ")
    .trim();
}

// Damerau-Levenshtein distance includes adjacent transpositions such as "fomratter".
function matchesTypo(term: string, word: string): boolean {
  if (term.length < 4) return false;
  const tolerance = term.length >= 8 ? 2 : 1;
  if (Math.abs(term.length - word.length) > tolerance) return false;
  const rows = Array.from({ length: term.length + 1 }, (_, index) =>
    Array.from({ length: word.length + 1 }, (_, column) =>
      index === 0 ? column : column === 0 ? index : 0
    )
  );
  for (let row = 1; row <= term.length; row++) {
    for (let column = 1; column <= word.length; column++) {
      rows[row][column] = Math.min(
        rows[row - 1][column] + 1,
        rows[row][column - 1] + 1,
        rows[row - 1][column - 1] + Number(term[row - 1] !== word[column - 1])
      );
      if (
        row > 1 &&
        column > 1 &&
        term[row - 1] === word[column - 2] &&
        term[row - 2] === word[column - 1]
      ) {
        rows[row][column] = Math.min(rows[row][column], rows[row - 2][column - 2] + 1);
      }
    }
  }
  return rows[term.length][word.length] <= tolerance;
}

// Shared by homepage discovery and the global search dialog. Keywords stay in code.
export function matchesToolQuery(
  tool: Tool,
  query: string,
  locale: Locale = "en"
): boolean {
  const terms = normalizeSearch(query).split(/\s+/).filter(Boolean);
  if (!terms.length) return !query.trim();
  const localized = toolCopy(tool, locale);
  const categories = toolCategoriesList(tool);
  const searchable = normalizeSearch(
    [
      tool.name,
      tool.description,
      ...categories,
      ...categories.map((cat) => toolCategoryLabel(cat)),
      tool.slug,
      ...(tool.highlights ?? []),
      ...tool.keywords,
      ...(localized === tool
        ? []
        : [
            localized.name,
            localized.description,
            ...categories.map((cat) => toolCategoryLabel(cat, locale)),
            ...(localized.highlights ?? []),
          ]),
    ].join(" ")
  );
  const words = searchable.split(" ");
  return terms.every(
    (term) => searchable.includes(term) || words.some((word) => matchesTypo(term, word))
  );
}

export function getToolSearchScore(tool: Tool, query: string): number {
  const normalizedQuery = normalizeSearch(query).trim();
  if (!normalizedQuery) return 0;

  const terms = normalizedQuery.split(/\s+/).filter(Boolean);
  if (terms.length === 0) return 0;

  let score = 0;
  const toolNameNorm = normalizeSearch(tool.name);
  const toolSlugNorm = normalizeSearch(tool.slug);
  const toolKeywordsNorm = tool.keywords.map(normalizeSearch);
  const toolDescNorm = normalizeSearch(tool.description);

  // 1. Direct Canonical Calculator Priority:
  // When user searches for "calculator", "kalkulator", "calc", "math calculator",
  // "Scientific Calculator" is the canonical math & computation tool and should be prioritized.
  if (
    tool.slug === "scientific-calculator" &&
    /^(calculator|kalkulator|calc|kalkulator ilmiah|scientific calculator|hitung math|math)$/i.test(
      normalizedQuery
    )
  ) {
    score += 5000;
  }

  // 2. Exact match on slug or name
  if (toolSlugNorm === normalizedQuery) {
    score += 3000;
  } else if (toolSlugNorm.startsWith(normalizedQuery)) {
    score += 1500;
  } else if (toolSlugNorm.includes(normalizedQuery)) {
    score += 800;
  }

  if (toolNameNorm === normalizedQuery) {
    score += 3000;
  } else if (toolNameNorm.startsWith(normalizedQuery)) {
    score += 2000;
  } else if (toolNameNorm.includes(normalizedQuery)) {
    score += 1000;
  }

  // 3. Exact match on keywords
  if (toolKeywordsNorm.includes(normalizedQuery)) {
    score += 1200;
  } else if (toolKeywordsNorm.some((k) => k.startsWith(normalizedQuery))) {
    score += 600;
  } else if (toolKeywordsNorm.some((k) => k.includes(normalizedQuery))) {
    score += 300;
  }

  // 4. Term matches in name vs description
  for (const term of terms) {
    const nameWords = toolNameNorm.split(/\s+/);
    if (nameWords.includes(term)) {
      score += 400;
    } else if (toolNameNorm.includes(term)) {
      score += 200;
    }

    if (toolDescNorm.includes(term)) {
      score += 50;
    }
  }

  return score;
}

export function searchTools(
  toolsList: readonly Tool[],
  query: string,
  category: string = "All",
  locale: Locale = "en"
): Tool[] {
  const q = query.trim();
  const matched = toolsList.filter((tool) => {
    const matchesCategory =
      category === "All" || category === "All tools" || toolHasCategory(tool, category);
    return matchesCategory && matchesToolQuery(tool, q, locale);
  });

  if (!q) return matched;

  return matched
    .map((tool, originalIndex) => {
      const localized = toolCopy(tool, locale);
      const canonicalScore = getToolSearchScore(tool, q);
      const score =
        localized === tool
          ? canonicalScore
          : Math.max(canonicalScore, getToolSearchScore(localized, q));
      return { tool, score, originalIndex };
    })
    .sort((a, b) => b.score - a.score || a.originalIndex - b.originalIndex)
    .map((item) => item.tool);
}
