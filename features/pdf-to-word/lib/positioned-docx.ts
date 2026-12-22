import { columns, grid, regionTable, type Rule } from "./word-regions";
import {
  ExternalHyperlink,
  HorizontalPositionRelativeFrom,
  ImageRun,
  LineRuleType,
  PageOrientation,
  Paragraph,
  Table,
  Tab,
  TabStopType,
  TextRun,
  TextWrappingType,
  VerticalPositionRelativeFrom,
} from "docx";
import type { PDFPageProxy } from "pdfjs-dist";
import type { ExtractedImage } from "./pdf-to-word";

type TextContent = Awaited<ReturnType<PDFPageProxy["getTextContent"]>>;
interface Span {
  text: string;
  x: number;
  width: number;
  size: number;
  font: string;
  bold: boolean;
  italic: boolean;
  color: string;
  scale: number;
  link?: string;
}
interface Line {
  baseline: number;
  spans: Span[];
}
export interface PageLayout {
  width: number;
  height: number;
  lines: Line[];
  rules?: Rule[];
}

function wordFont(name: string, fallback: string) {
  const font = name.replace(/^[A-Z]{6}\+/, "");
  const heavy = /black|heavy/i.test(font);
  return {
    font: heavy
      ? "Arial Black"
      : /courier|mono/i.test(font)
        ? "Courier New"
        : /garamond|times|(?<!sans)serif|georgia/i.test(font) || fallback === "serif"
          ? "Times New Roman"
          : "Arial",
    bold: !heavy && /bold|demi/i.test(font),
    italic: /italic|oblique/i.test(font),
  };
}

// PDF.js may merge many paint operations into a single text item. Match
// non-space glyphs in content-stream order before sorting lines spatially.
async function textColors(page: PDFPageProxy, rules: Rule[]) {
  const { OPS } = await import("pdfjs-dist");
  const viewport = page.getViewport({ scale: 1 });
  const ops = await page.getOperatorList();
  const stack: { color: string; matrix: DOMMatrix }[] = [];
  let matrix = new DOMMatrix();
  let color = "000000";
  const glyphs: string[] = [];
  const colors: string[] = [];
  for (let i = 0; i < ops.fnArray.length; i++) {
    const op = ops.fnArray[i],
      args = ops.argsArray[i];
    if (op === OPS.save) stack.push({ color, matrix });
    if (op === OPS.restore) {
      const state = stack.pop();
      if (state) ({ color, matrix } = state);
    }
    if (op === OPS.transform) matrix = matrix.multiply(new DOMMatrix(args));
    if (
      op === OPS.constructPath &&
      args[2] &&
      !page.rotate &&
      !matrix.b &&
      !matrix.c &&
      rules.length <= 500
    ) {
      const [a, b, c, d] = args[2];
      const [x, y] = viewport.convertToViewportPoint(
        a * matrix.a + matrix.e,
        b * matrix.d + matrix.f
      );
      const [right, bottom] = viewport.convertToViewportPoint(
        c * matrix.a + matrix.e,
        d * matrix.d + matrix.f
      );
      if (right >= x && y >= bottom && (right - x <= 2 || y - bottom <= 2))
        rules.push({ x, y: bottom, right, bottom: y });
    }
    if (op === OPS.setFillRGBColor && /^#[\da-f]{6}$/i.test(args[0]))
      color = args[0].slice(1);
    if (op !== OPS.showText) continue;
    for (const glyph of args[0]) {
      if (!glyph?.unicode) continue;
      for (const ch of glyph.unicode.normalize("NFKC")) {
        if (!ch.trim()) continue;
        glyphs.push(ch);
        colors.push(color);
      }
    }
  }
  let cursor = 0;
  return (text: string) => {
    const chars = Array.from(text.normalize("NFKC").replace(/\s/g, ""));
    let first: string | undefined;
    for (const char of chars) {
      for (let j = cursor; j < Math.min(cursor + 12, glyphs.length); j++) {
        if (glyphs[j] !== char) continue;
        first ??= colors[j];
        cursor = j + 1;
        break;
      }
    }
    return first ?? "000000";
  };
}

export async function readLayout(
  page: PDFPageProxy,
  content: TextContent,
  includeImages: boolean
): Promise<PageLayout> {
  const viewport = page.getViewport({ scale: 1 });
  const rules: Rule[] = [];
  const [colorFor, annotations] = await Promise.all([
    textColors(page, rules),
    page.getAnnotations(),
  ]);
  const links = annotations.flatMap(({ url, rect }) => {
    if (typeof url !== "string" || !/^(https?:\/\/|mailto:|tel:)/i.test(url) || !rect)
      return [];
    const [x, y] = viewport.convertToViewportPoint(rect[0], rect[1]);
    const [x2, y2] = viewport.convertToViewportPoint(rect[2], rect[3]);
    return [
      {
        url,
        left: Math.min(x, x2),
        right: Math.max(x, x2),
        top: Math.min(y, y2),
        bottom: Math.max(y, y2),
      },
    ];
  });
  const ctx = document.createElement("canvas").getContext("2d")!;
  const rows: Line[] = [];
  for (const item of content.items) {
    if (!("str" in item) || !item.str.trim()) continue;
    const { str, fontName, transform: t } = item;
    const [x, baseline] = viewport.convertToViewportPoint(t[4], t[5]);
    const size = Math.max(
      1,
      Math.round((item.height || Math.hypot(t[2], t[3])) * viewport.scale * 2) / 2
    );
    const width = item.width * viewport.scale;
    const info = page.commonObjs.has(fontName) ? page.commonObjs.get(fontName) : null;
    const face = wordFont(info?.name ?? "", content.styles[fontName]?.fontFamily);
    const fill = colorFor(str);
    const color = !includeImages && fill.toLowerCase() === "ffffff" ? "000000" : fill;
    ctx.font = `${face.italic ? "italic " : ""}${face.bold ? "bold " : ""}100px "${face.font}"`;
    const length = (text: string) => (ctx.measureText(text).width * size) / 100;
    const natural = length(str);
    const scale =
      natural && width
        ? Math.max(25, Math.min(300, Math.round((100 * width) / natural)))
        : 100;
    const active = links.filter(
      (a) =>
        baseline >= a.top - 1 &&
        baseline <= a.bottom + 1 &&
        x + width > a.left &&
        x < a.right
    );
    const spans: Span[] = [];
    const add = (text: string, left: number, right: number, link?: string) => {
      spans.push({
        ...face,
        text,
        x: left,
        width: right - left,
        size,
        color,
        scale,
        link,
      });
    };
    if (!active.length || !natural) add(str, x, x + width);
    else {
      // A single PDF text item can include several distinct hyperlinks.
      let start = x,
        pos = x,
        part = "",
        href: string | undefined;
      // Use word boundaries so font substitution can't cut a link mid-word.
      const parts = str.match(/[\p{L}\p{M}\p{N}]+|[^\p{L}\p{M}\p{N}]/gu) ?? [];
      const advances = parts.map(length);
      const total = advances.reduce((sum, value) => sum + value, 0) || natural;
      for (const [index, token] of parts.entries()) {
        const advance = (advances[index] * width) / total;
        const center = pos + advance / 2;
        const link = active.find((a) => center >= a.left && center <= a.right)?.url;
        if (part && link !== href) {
          add(part, start, pos, href);
          start = pos;
          part = "";
        }
        href = link;
        part += token;
        pos += advance;
      }
      if (part) add(part, start, x + width, href);
    }
    rows.push({ baseline, spans });
  }
  const lines: Line[] = [];
  for (const row of rows.sort((a, b) => a.baseline - b.baseline)) {
    const last = lines.at(-1);
    if (last && row.baseline - last.baseline < 2) last.spans.push(...row.spans);
    else lines.push(row);
  }
  for (const line of lines) line.spans.sort((a, b) => a.x - b.x);
  return { width: viewport.width, height: viewport.height, rules, lines };
}

const twips = (pt: number) => Math.round(pt * 20);
export function layoutSection(layout: PageLayout, image?: ExtractedImage) {
  const { width, height, lines } = layout;
  const background = image
    ? new ImageRun({
        type: "png",
        data: image.data,
        transformation: {
          width: (image.width * 96) / 72,
          height: (image.height * 96) / 72,
        },
        floating: {
          horizontalPosition: {
            relative: HorizontalPositionRelativeFrom.PAGE,
            offset: Math.round(image.x * 12700),
          },
          verticalPosition: {
            relative: VerticalPositionRelativeFrom.PAGE,
            offset: Math.round((height - image.topY) * 12700),
          },
          wrap: { type: TextWrappingType.NONE },
          behindDocument: true,
        },
      })
    : undefined;
  const children: (Paragraph | Table)[] = [
    new Paragraph({
      spacing: { before: 0, after: 0, line: 20, lineRule: LineRuleType.EXACT },
      children: background ? [background] : [],
    }),
  ];
  let cursor = 20;
  const region = grid(layout) ?? columns(layout);
  let inserted = false;
  for (const { baseline, spans } of lines) {
    if (region && baseline > region.top && baseline <= region.bottom) {
      if (!inserted) {
        const gap = Math.max(1, twips(region.top) - cursor);
        children.push(
          new Paragraph({
            spacing: { before: 0, after: 0, line: gap, lineRule: LineRuleType.EXACT },
          }),
          regionTable(region)
        );
        cursor = twips(region.bottom);
        inserted = true;
      }
      continue;
    }
    // Keep every baseline relative to the top of the page. Recomputing the
    // gap in twips avoids accumulating rounding errors across dense pages.
    const size = spans.reduce((largest, s) => Math.max(largest, s.size), 1);
    const end = Math.min(twips(height) - 2, twips(baseline + size * 0.24));
    const lineHeight = Math.max(1, Math.min(end - cursor, twips(size * 1.2)));
    const before = Math.max(0, end - cursor - lineHeight);
    cursor += before + lineHeight;
    const runs: (TextRun | ExternalHyperlink)[] = [];
    const tabStops: { type: typeof TabStopType.LEFT; position: number }[] = [];
    for (const [i, span] of spans.entries()) {
      const prev = spans[i - 1];
      const gap = prev ? span.x - prev.x - prev.width : 0;
      if (gap > span.size * 0.45) {
        tabStops.push({ type: TabStopType.LEFT, position: twips(span.x) });
        runs.push(new TextRun({ children: [new Tab()], size: span.size * 2 }));
      } else if (
        gap > span.size * 0.12 &&
        !prev.text.endsWith(" ") &&
        !span.text.startsWith(" ")
      ) {
        runs.push(new TextRun({ text: " ", size: span.size * 2, font: span.font }));
      }
      const run = new TextRun({
        text: span.text,
        size: span.size * 2,
        font: span.font,
        bold: span.bold,
        italics: span.italic,
        color: span.color,
        scale: span.scale,
        snapToGrid: false,
      });
      runs.push(
        span.link ? new ExternalHyperlink({ link: span.link, children: [run] }) : run
      );
    }
    children.push(
      new Paragraph({
        indent: { left: Math.max(0, twips(spans[0].x)) },
        spacing: { before, after: 0, line: lineHeight, lineRule: LineRuleType.EXACT },
        tabStops,
        children: runs,
        widowControl: false,
      })
    );
  }
  return {
    properties: {
      page: {
        size: {
          width: twips(Math.min(width, height)),
          height: twips(Math.max(width, height)),
          orientation:
            width > height ? PageOrientation.LANDSCAPE : PageOrientation.PORTRAIT,
        },
        margin: { top: 0, right: 0, bottom: 0, left: 0, header: 0, footer: 0, gutter: 0 },
      },
    },
    children,
  };
}
