import type { ParsedPageGeometry, RawAnnotation, RawTextItem } from "./pdf-geometry.ts";
import {
  detectBorderedTables,
  detectBorderlessTables,
  type TableRegion,
} from "./table-extractor.ts";

export interface MarkdownLayoutOptions {
  headingDetection: boolean;
  detectLists: boolean;
  detectLinks: boolean;
  detectCodeBlocks: boolean;
  preserveLineBreaks: boolean;
  detectTables?: boolean;
  removeHeadersFooters?: boolean;
}

export interface TextLine {
  y: number;
  x: number;
  right: number;
  fontSize: number;
  isBold: boolean;
  isMonospace: boolean;
  items: RawTextItem[];
  rawText: string;
}

const CAPTION_RE =
  /^(Figure|Fig\.?|Gambar|Table|Tabel|Chart|Grafik|Diagram)\s+\d+[:.\-–]/i;

const PAGE_NUMBER_RE =
  /^(?:page|hal(?:aman)?\.?)\s*\d+(?:\s*(?:of|dari|\/)\s*\d+)?$|^\d+\s*\/\s*\d+$|^\d{1,4}$/i;

function normalizeFurniture(text: string): string {
  return text
    .replace(/\b\d+\b/g, "#")
    .replace(/\s+/g, " ")
    .trim()
    .toLowerCase();
}

/**
 * Groups raw text items on a horizontal baseline, preserving small
 * superscript/subscript offsets (for math formulas like E = mc^2).
 */
export function groupItemsIntoLines(items: RawTextItem[], tolerance = 3.5): TextLine[] {
  const nonEmpty = items.filter((it) => it.str.length > 0);
  if (!nonEmpty.length) return [];

  const sorted = [...nonEmpty].sort((a, b) => {
    const yDiff = b.y - a.y;
    if (Math.abs(yDiff) > tolerance) return yDiff;
    return a.x - b.x;
  });

  const groups: RawTextItem[][] = [];
  for (const item of sorted) {
    // Try to match an existing line baseline (allowing small superscript/subscript shift
    // in either direction when font size is noticeably smaller and X is adjacent).
    let matched: RawTextItem[] | undefined;
    for (const grp of groups) {
      const base = grp.reduce(
        (best, g) => (g.fontSize > best.fontSize ? g : best),
        grp[0]
      );
      const dy = item.y - base.y;
      if (Math.abs(dy) <= tolerance) {
        matched = grp;
        break;
      }
      // Incoming small superscript/subscript immediately after an existing larger item.
      if (
        item.fontSize < base.fontSize * 0.82 &&
        Math.abs(dy) <= base.fontSize * 0.7 &&
        grp.some(
          (g) =>
            item.x >= g.x + g.width - 3 && item.x <= g.x + g.width + base.fontSize * 0.9
        )
      ) {
        matched = grp;
        break;
      }
      // Existing group only has a small superscript/subscript belonging right after this larger item.
      if (
        grp.every((g) => g.fontSize < item.fontSize * 0.82) &&
        Math.abs(dy) <= item.fontSize * 0.7 &&
        grp.some(
          (g) =>
            g.x >= item.x + item.width - 3 &&
            g.x <= item.x + item.width + item.fontSize * 0.9
        )
      ) {
        matched = grp;
        break;
      }
    }
    if (matched) matched.push(item);
    else groups.push([item]);
  }

  return groups
    .map((grp) => {
      grp.sort((a, b) => a.x - b.x);
      const nonSpace = grp.filter((it) => it.str.trim());
      const maxSize = Math.max(...nonSpace.map((it) => it.fontSize), 0);
      const baseItems = nonSpace.filter((it) => it.fontSize >= maxSize * 0.82);
      const weightedSize =
        (baseItems.length ? baseItems : nonSpace).reduce((s, it) => s + it.fontSize, 0) /
        Math.max(1, baseItems.length || nonSpace.length);
      let rawText = "";
      for (let i = 0; i < grp.length; i++) {
        const it = grp[i];
        const prev = i > 0 ? grp[i - 1] : null;
        let str = it.str;
        if (
          prev &&
          it.x > prev.x + prev.width + 1.5 &&
          !str.startsWith(" ") &&
          !rawText.endsWith(" ")
        ) {
          str = " " + str;
        }
        rawText += str;
      }
      const x = Math.min(...grp.map((g) => g.x));
      const right = Math.max(...grp.map((g) => g.x + g.width));
      const y =
        (baseItems.length ? baseItems : nonSpace).reduce((sum, g) => sum + g.y, 0) /
        Math.max(1, baseItems.length || nonSpace.length);
      return {
        y,
        x,
        right,
        fontSize: weightedSize,
        isBold: nonSpace.length > 0 && nonSpace.every((g) => g.isBold),
        isMonospace: nonSpace.length > 0 && nonSpace.every((g) => g.isMonospace),
        items: grp,
        rawText: rawText.trim(),
      };
    })
    .filter((l) => l.rawText.length > 0)
    .sort((a, b) => b.y - a.y || a.x - b.x);
}

/**
 * Identifies repeating running headers, footers, and standalone page numbers
 * across a multi-page PDF document.
 */
export function detectRepeatingFurniture(pages: ParsedPageGeometry[]): Set<string> {
  if (pages.length < 2) return new Set();
  const counts = new Map<string, Set<number>>();

  for (const page of pages) {
    const lines = groupItemsIntoLines(page.items);
    const headerBand = page.height * 0.9;
    const footerBand = page.height * 0.1;

    for (const line of lines) {
      if (line.y >= headerBand || line.y <= footerBand) {
        const norm = normalizeFurniture(line.rawText);
        if (!norm) continue;
        if (!counts.has(norm)) counts.set(norm, new Set());
        counts.get(norm)!.add(page.pageNumber);
      }
    }
  }

  const repeated = new Set<string>();
  const threshold = Math.max(2, Math.ceil(pages.length * 0.5));
  for (const [norm, pageSet] of counts) {
    if (pageSet.size >= threshold) repeated.add(norm);
  }
  return repeated;
}

export function isRunningFurniture(
  line: TextLine,
  pageHeight: number,
  repeated: Set<string>,
  multiPage: boolean
): boolean {
  if (!multiPage) return false;
  const inMargin = line.y >= pageHeight * 0.9 || line.y <= pageHeight * 0.1;
  if (!inMargin) return false;
  if (PAGE_NUMBER_RE.test(line.rawText)) return true;
  return repeated.has(normalizeFurniture(line.rawText));
}

/**
 * Computes document-wide body font size via character-count-weighted mode
 * so short documents with large headings remain accurate.
 */
export function computeDocumentBodyFontSize(pages: ParsedPageGeometry[]): number {
  const charCounts = new Map<number, number>();
  for (const page of pages) {
    for (const it of page.items) {
      const len = it.str.trim().length;
      if (len >= 1) {
        const bucket = Math.round(it.fontSize * 2) / 2;
        charCounts.set(bucket, (charCounts.get(bucket) ?? 0) + len);
      }
    }
  }
  if (!charCounts.size) return 11;
  let bestSize = 11;
  let bestCount = -1;
  for (const [size, count] of charCounts) {
    if (count > bestCount || (count === bestCount && size < bestSize)) {
      bestSize = size;
      bestCount = count;
    }
  }
  return bestSize;
}

/**
 * Formats a line's items into clean Markdown, merging adjacent identical styles
 * and links so output avoids noisy `**Hello** **World**` fragmentation.
 */
function formatLineMarkdown(
  line: TextLine,
  annotations: RawAnnotation[],
  options: MarkdownLayoutOptions
): string {
  const linkAnnotations = options.detectLinks
    ? annotations.filter((a) => a.subtype === "Link" && a.url && a.rect)
    : [];

  function findLink(item: RawTextItem): string | undefined {
    for (const ann of linkAnnotations) {
      if (!ann.rect || !ann.url) continue;
      const [x1, y1, x2, y2] = ann.rect;
      const minX = Math.min(x1, x2);
      const maxX = Math.max(x1, x2);
      const minY = Math.min(y1, y2);
      const maxY = Math.max(y1, y2);
      const cx = item.x + item.width / 2;
      const cy = item.y + item.height * 0.3;
      if (cx >= minX - 2 && cx <= maxX + 2 && cy >= minY - 3 && cy <= maxY + 3) {
        return ann.url;
      }
    }
    return undefined;
  }

  interface StyledRun {
    text: string;
    bold: boolean;
    italic: boolean;
    mono: boolean;
    sup: boolean;
    sub: boolean;
    link?: string;
  }

  const runs: StyledRun[] = [];

  for (let i = 0; i < line.items.length; i++) {
    const item = line.items[i];
    const prev = i > 0 ? line.items[i - 1] : null;
    const isSmall = item.fontSize < line.fontSize * 0.82 && line.items.length > 1;
    const sup = isSmall && item.y > line.y + line.fontSize * 0.18;
    const sub = isSmall && item.y < line.y - line.fontSize * 0.12;
    let str = item.str;
    if (
      prev &&
      !sup &&
      !sub &&
      item.x > prev.x + prev.width + 1.5 &&
      !str.startsWith(" ") &&
      !runs.at(-1)?.text.endsWith(" ")
    ) {
      str = " " + str;
    }

    const link = findLink(item);
    const bold = item.isBold;
    const italic = item.isItalic;
    const mono = item.isMonospace && options.detectCodeBlocks;

    const last = runs[runs.length - 1];
    if (
      last &&
      last.bold === bold &&
      last.italic === italic &&
      last.mono === mono &&
      last.sup === sup &&
      last.sub === sub &&
      last.link === link
    ) {
      last.text += str;
    } else {
      runs.push({ text: str, bold, italic, mono, sup, sub, link });
    }
  }

  const formatRunMono = (core: string) =>
    core.length >= 2 &&
    /[a-zA-Z0-9_]/.test(core) &&
    !/^[\w.+-]+@[\w.-]+$/.test(core) &&
    !/^[A-Z]$/.test(core);

  return runs
    .map((run) => {
      const lead = run.text.match(/^\s*/)?.[0] ?? "";
      const trail = run.text.match(/\s*$/)?.[0] ?? "";
      const core = run.text.trim();
      if (!core) return run.text;
      let out = core;
      if (run.sup && /^[\d+\-a-zA-Z()]+$/.test(core)) {
        return `^${out}${trail}`;
      } else if (run.sub && /^[\d+\-a-zA-Z()]+$/.test(core)) {
        return `_${out}${trail}`;
      }
      if (run.mono && formatRunMono(core)) out = `\`${out}\``;
      if (run.bold && run.italic) out = `***${out}***`;
      else if (run.bold) out = `**${out}**`;
      else if (run.italic) out = `*${out}*`;
      if (run.link) out = `[${out}](${run.link})`;
      return `${lead}${out}${trail}`;
    })
    .join("")
    .replace(/\s+(\^[\d+\-a-zA-Z()]+)/g, "$1")
    .trim();
}

/**
 * Splits a page's non-table lines into ordered vertical bands.
 * Any band exhibiting a clear two-column whitespace gutter is read
 * left-column-first, then right-column.
 */
function orderLinesByColumns(lines: TextLine[], pageWidth: number): TextLine[] {
  if (lines.length < 4) return lines;
  const mid = pageWidth / 2;
  const gutterHalf = Math.max(8, pageWidth * 0.015);

  const splitAtGutter = (
    l: TextLine
  ): { left: RawTextItem[]; right: RawTextItem[] } | null => {
    const visible = l.items.filter((it) => it.str.trim().length > 0);
    const leftItems = visible.filter((it) => it.x + it.width / 2 < mid);
    const rightItems = visible.filter((it) => it.x + it.width / 2 >= mid);
    if (!leftItems.length || !rightItems.length) return null;
    const lMax = Math.max(...leftItems.map((it) => it.x + it.width));
    const rMin = Math.min(...rightItems.map((it) => it.x));
    if (rMin - lMax >= gutterHalf * 1.4) {
      return { left: leftItems, right: rightItems };
    }
    return null;
  };

  // A line is truly full-width only if it crosses the center gutter WITHOUT a wide blank gap.
  const isFullWidth = (l: TextLine) =>
    l.x < mid - gutterHalf && l.right > mid + gutterHalf && splitAtGutter(l) === null;

  // Segment lines into contiguous runs separated by true full-width lines or large vertical gaps.
  const bands: { fullWidth: boolean; lines: TextLine[] }[] = [];
  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];
    const prevLine = i > 0 ? lines[i - 1] : null;
    const largeGap = prevLine
      ? prevLine.y - line.y > Math.max(prevLine.fontSize * 3.0, 32)
      : false;
    const fw = isFullWidth(line);
    const prev = bands[bands.length - 1];
    if (prev && prev.fullWidth === fw && !largeGap) {
      prev.lines.push(line);
    } else {
      bands.push({ fullWidth: fw, lines: [line] });
    }
  }

  const ordered: TextLine[] = [];
  for (const band of bands) {
    if (band.fullWidth || band.lines.length < 3) {
      ordered.push(...band.lines);
      continue;
    }

    const leftLines: TextLine[] = [];
    const rightLines: TextLine[] = [];
    for (const line of band.lines) {
      const split = splitAtGutter(line);
      if (split) {
        leftLines.push(...groupItemsIntoLines(split.left));
        rightLines.push(...groupItemsIntoLines(split.right));
        continue;
      }
      if (line.x + (line.right - line.x) / 2 < mid) leftLines.push(line);
      else rightLines.push(line);
    }

    if (leftLines.length >= 2 && rightLines.length >= 2) {
      leftLines.sort((a, b) => b.y - a.y);
      rightLines.sort((a, b) => b.y - a.y);
      ordered.push(...leftLines, ...rightLines);
    } else {
      ordered.push(...band.lines);
    }
  }

  return ordered;
}

function dehyphenateJoin(prevLine: string, nextLine: string): string {
  // Only join word-break hyphenation like "conver-" + "sion" -> "conversion".
  if (/[a-zA-Z]-\s*$/.test(prevLine) && /^[a-z]/.test(nextLine.trim())) {
    return prevLine.replace(/-\s*$/, "") + nextLine.trimStart();
  }
  return `${prevLine} ${nextLine.trimStart()}`;
}

export interface PageLayoutResult {
  markdown: string;
  tablesCount: number;
  htmlTablesCount: number;
  imagesCount: number;
  captionsCount: number;
}

/**
 * Reconstructs one page's full semantic Markdown from geometry, tables,
 * reading order, headings, lists, code blocks, captions, and visual assets.
 */
export function buildPageMarkdown(
  page: ParsedPageGeometry,
  bodyFontSize: number,
  repeatedFurniture: Set<string>,
  multiPage: boolean,
  options: MarkdownLayoutOptions,
  assetPathByVisualId: Map<string, string> = new Map(),
  assetOcrByVisualId: Map<string, string> = new Map()
): PageLayoutResult {
  const detectTables = options.detectTables !== false;
  const removeHF = options.removeHeadersFooters !== false;

  // 1. Filter out vertical margin stamps (e.g., arXiv stamps) and repeating headers/footers.
  const allItems = page.items.filter(
    (it) => !(it.isRotated && (it.x < page.width * 0.08 || it.x > page.width * 0.92))
  );
  const rawLines = groupItemsIntoLines(allItems);
  const keptLines = removeHF
    ? rawLines.filter(
        (l) => !isRunningFurniture(l, page.height, repeatedFurniture, multiPage)
      )
    : rawLines;
  const keptItems = keptLines.flatMap((l) => l.items);

  // 2. Detect bordered tables (with colspan/rowspan support).
  const borderedTables = detectTables ? detectBorderedTables(keptItems, page.rules) : [];

  const isInsideTable = (y: number, x: number, tables: TableRegion[]) =>
    tables.some(
      (t) =>
        y <= t.topY + 3 && y >= t.bottomY - 3 && x >= t.leftX - 4 && x <= t.rightX + 4
    );

  // Exclude items already belonging to bordered tables.
  const nonBorderedItems = keptItems.filter(
    (it) => !isInsideTable(it.y + it.height * 0.3, it.x + it.width / 2, borderedTables)
  );
  const nonBorderedLines = groupItemsIntoLines(nonBorderedItems);

  // 3. Detect borderless column-aligned tables.
  const borderlessTables = detectTables ? detectBorderlessTables(nonBorderedLines) : [];
  const allTables = [...borderedTables, ...borderlessTables].sort(
    (a, b) => b.topY - a.topY
  );

  // Remove lines consumed by borderless tables.
  const proseLines = nonBorderedLines.filter(
    (line) => !isInsideTable(line.y, line.x + (line.right - line.x) / 2, borderlessTables)
  );

  // 4. Filter meaningful visual assets (ignore tiny icons and full-page scan backgrounds).
  const significantVisuals = page.visuals.filter((v) => {
    if (
      v.kind === "image" &&
      v.coverageRatio >= 0.65 &&
      page.classification === "scanned"
    ) {
      return false;
    }
    return v.width >= 40 && v.height >= 30;
  });

  // 5. Associate captions with nearby visuals (within 50pt below or 24pt above).
  const visualCaptions = new Map<string, string>();
  const consumedCaptionYs = new Set<number>();
  for (const vis of significantVisuals) {
    const candidate = proseLines.find((l) => {
      if (!CAPTION_RE.test(l.rawText)) return false;
      const distBelow = vis.y - l.y;
      const distAbove = l.y - vis.top;
      return (distBelow >= -4 && distBelow <= 55) || (distAbove >= 0 && distAbove <= 24);
    });
    if (candidate) {
      visualCaptions.set(vis.id, candidate.rawText);
      consumedCaptionYs.add(candidate.y);
    }
  }

  interface OrderedItem {
    markdown: string;
    isList?: boolean;
  }

  // Build ordered segments separated by tables/visuals so multi-column order
  // inside each band is strictly preserved without global re-sorting by Y.
  const embeddedAnchors: { y: number; markdown: string }[] = [
    ...allTables.map((tbl) => ({ y: tbl.topY, markdown: tbl.markdown })),
    ...significantVisuals.map((vis) => {
      const caption = visualCaptions.get(vis.id);
      const ocrText = assetOcrByVisualId.get(vis.id);
      const assetPath = assetPathByVisualId.get(vis.id) ?? `assets/${vis.id}.png`;
      const alt = caption ?? (vis.kind === "chart" ? "Chart" : "Image");
      const parts = [`![${alt}](${assetPath})`];
      if (caption) parts.push(`*${caption}*`);
      if (ocrText) parts.push(`> Image text (OCR): ${ocrText}`);
      return {
        y: vis.top,
        markdown: parts.join("\n\n"),
      };
    }),
  ].sort((a, b) => b.y - a.y);

  const proseNoDupCaptions = proseLines.filter((l) => !consumedCaptionYs.has(l.y));

  // Detect base left margin for list nesting indentation.
  const listXs = proseNoDupCaptions
    .filter((l) =>
      /^[•\u2022\u25cf\u25cb\u25aa\u25ab]\s+|^\-\s+|^\*\s+|^\d+[\.\)]\s+/.test(l.rawText)
    )
    .map((l) => l.x);
  const baseListX = listXs.length ? Math.min(...listXs) : 50;

  const convertLinesToBlocks = (bandLines: TextLine[]): OrderedItem[] => {
    const ordered = orderLinesByColumns(bandLines, page.width);
    const itemsOut: OrderedItem[] = [];
    let currentPara: { text: string; fontSize: number } | null = null;
    let codeLines: { text: string; minX: number }[] = [];
    let inList = false;

    const flushPara = () => {
      if (!currentPara) return;
      itemsOut.push({ markdown: currentPara.text });
      currentPara = null;
    };

    const isEmailOnlyLine = (text: string) =>
      /^[\w.+-]+@[\w.-]+(\s+[\w.+-]+@[\w.-]+)*$/.test(text.trim());
    const looksLikeCodeLine = (text: string) =>
      /[{}();=]|=>|\b(?:const|let|var|function|return|import|export|def|class|if|for|while|print|mov|push|pop|jmp|cmp|test|call)\b/.test(
        text
      );

    const flushCode = () => {
      if (!codeLines.length) return;
      const minX = Math.min(...codeLines.map((c) => c.minX));
      const joinedText = codeLines.map((c) => c.text).join("\n");
      const allEmails = codeLines.every((c) => isEmailOnlyLine(c.text));
      const shouldFence =
        !allEmails && (codeLines.length >= 2 || looksLikeCodeLine(codeLines[0].text));
      if (!shouldFence) {
        itemsOut.push({ markdown: joinedText });
      } else {
        const body = codeLines
          .map((c) => {
            const indentSpaces = Math.max(0, Math.round((c.minX - minX) / 6));
            return " ".repeat(indentSpaces) + c.text;
          })
          .join("\n");
        itemsOut.push({ markdown: "```\n" + body + "\n```" });
      }
      codeLines = [];
    };

    for (let i = 0; i < ordered.length; i++) {
      const line = ordered[i];
      const prev = i > 0 ? ordered[i - 1] : null;
      const raw = line.rawText;

      // Fenced code blocks from consecutive monospace lines.
      if (options.detectCodeBlocks && line.isMonospace && !CAPTION_RE.test(raw)) {
        flushPara();
        inList = false;
        codeLines.push({ text: raw, minX: line.x });
        continue;
      } else if (codeLines.length) {
        flushCode();
      }

      const formatted = formatLineMarkdown(line, page.annotations, options);

      // Headings (document-relative font ratio + standalone semantic headers).
      let headingLevel: 1 | 2 | 3 | 0 = 0;
      if (
        options.headingDetection &&
        raw.length < 150 &&
        !CAPTION_RE.test(raw) &&
        !/^[a-z]/.test(raw.trim())
      ) {
        const ratio = line.fontSize / Math.max(1, bodyFontSize);
        const cleanTitle = raw.replace(/[:.]$/, "").trim();
        const isNumberedSection =
          /^\d+(?:\.\d+)*\.?\s+[A-Z]/.test(raw) &&
          raw.length < 64 &&
          !/[.?!]$/.test(raw.trim()) &&
          (line.isBold || ratio >= 1.05);
        const isNamedSection =
          /^(abstract|introduction|methodology|results|discussion|conclusion|references|ringkasan eksekutif|pendahuluan|metodologi|kesimpulan|daftar pustaka|daftar capaian(?: utama)?|key highlights|checklist)$/i.test(
            cleanTitle
          );

        if (ratio >= 1.65) headingLevel = 1;
        else if (ratio >= 1.24) headingLevel = 2;
        else if (ratio >= 1.12 && (line.isBold || raw.length < 72)) headingLevel = 3;
        else if (isNumberedSection || isNamedSection) headingLevel = 2;
      }

      if (headingLevel > 0) {
        flushPara();
        inList = false;
        const clean = formatted.replace(/^\*\*(.*)\*\*$/, "$1").trim();
        const prevItem = itemsOut[itemsOut.length - 1];
        const prefix = "#".repeat(headingLevel) + " ";
        if (
          prevItem &&
          prevItem.markdown.startsWith(prefix) &&
          prev &&
          prev.y - line.y <= Math.max(prev.fontSize * 1.8, 28)
        ) {
          prevItem.markdown = `${prevItem.markdown} ${clean}`;
        } else {
          itemsOut.push({ markdown: `${prefix}${clean}` });
        }
        continue;
      }

      // Bullet / numbered lists (require whitespace after - or * so "-12.5" stays prose!).
      if (options.detectLists) {
        const bulletMatch = raw.match(
          /^(?:[•\u2022\u25cf\u25cb\u25aa\u25ab]|\-|\*)\s+(.*)$/
        );
        const numberedMatch = raw.match(/^(\d+)[\.\)]\s+(.*)$/);
        if (bulletMatch || numberedMatch) {
          flushPara();
          const indentLevel = Math.min(
            4,
            Math.max(0, Math.round((line.x - baseListX) / 18))
          );
          const indent = "  ".repeat(indentLevel);
          let itemText: string;
          if (bulletMatch) {
            const clean = formatted.replace(
              /^(?:\*\*|\*|`)*(?:[•\u2022\u25cf\u25cb\u25aa\u25ab]|\-|\*)(?:\*\*|\*|`)*\s+/,
              ""
            );
            itemText = `${indent}- ${clean}`;
          } else {
            const num = numberedMatch![1];
            const clean = formatted.replace(
              /^(?:\*\*|\*|`)*\d+[\.\)](?:\*\*|\*|`)*\s+/,
              ""
            );
            itemText = `${indent}${num}. ${clean}`;
          }
          itemsOut.push({ markdown: itemText, isList: true });
          inList = true;
          continue;
        }
      }

      // Bibliography / citation entries "[1] ..." start their own block.
      if (/^\[\d+\]\s+/.test(raw)) {
        flushPara();
        inList = false;
        itemsOut.push({ markdown: formatted });
        continue;
      }

      // Captions kept standalone.
      if (CAPTION_RE.test(raw)) {
        flushPara();
        inList = false;
        itemsOut.push({ markdown: `*${formatted}*` });
        continue;
      }

      // Join flowing paragraph lines with de-hyphenation.
      const yGap = prev ? prev.y - line.y : 0;
      const columnJump = prev ? yGap < -20 : false;
      const largeGap = prev ? yGap > prev.fontSize * 1.65 : false;

      if (!currentPara || inList || largeGap || columnJump) {
        flushPara();
        inList = false;
        currentPara = { text: formatted, fontSize: line.fontSize };
      } else if (options.preserveLineBreaks) {
        currentPara.text += `  \n${formatted}`;
      } else {
        currentPara.text = dehyphenateJoin(currentPara.text, formatted);
      }
    }

    flushPara();
    flushCode();
    return itemsOut;
  };

  const finalBlocks: OrderedItem[] = [];
  let remaining = [...proseNoDupCaptions].sort((a, b) => b.y - a.y);

  for (const anchor of embeddedAnchors) {
    const above = remaining.filter((l) => l.y > anchor.y);
    remaining = remaining.filter((l) => l.y <= anchor.y);
    if (above.length) finalBlocks.push(...convertLinesToBlocks(above));
    finalBlocks.push({ markdown: anchor.markdown });
  }
  if (remaining.length) finalBlocks.push(...convertLinesToBlocks(remaining));

  const pieces: string[] = [];
  for (let i = 0; i < finalBlocks.length; i++) {
    const cur = finalBlocks[i];
    const prev = i > 0 ? finalBlocks[i - 1] : undefined;
    if (i > 0) {
      pieces.push(cur.isList && prev?.isList ? "\n" : "\n\n");
    }
    pieces.push(cur.markdown);
  }

  return {
    markdown: pieces.join("").trim(),
    tablesCount: allTables.length,
    htmlTablesCount: allTables.filter((t) => Boolean(t.html)).length,
    imagesCount: significantVisuals.length,
    captionsCount: visualCaptions.size,
  };
}
