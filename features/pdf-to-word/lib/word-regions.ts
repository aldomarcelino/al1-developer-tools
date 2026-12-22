import {
  ExternalHyperlink,
  LineRuleType,
  TextRun,
  HeightRule,
  Paragraph,
  Table,
  TableBorders,
  TableCell,
  TableLayoutType,
  TableRow,
  WidthType,
} from "docx";
import type { PageLayout } from "./positioned-docx";

type Line = PageLayout["lines"][number];
export type Rule = { x: number; y: number; right: number; bottom: number };
type Region = {
  top: number;
  bottom: number;
  rows: TableRow[];
  edges: number[];
  reading: Line[];
};
const units = (pt: number) => Math.round(pt * 20);
const center = (s: Line["spans"][number]) => s.x + s.width / 2;

export function regionTable({ edges, rows }: Region) {
  const widths = edges.slice(1).map((x, i) => units(x) - units(edges[i]));
  return new Table({
    rows,
    columnWidths: widths,
    layout: TableLayoutType.FIXED,
    width: { type: WidthType.DXA, size: units(edges.at(-1)!) - units(edges[0]) },
    indent: { type: WidthType.DXA, size: units(edges[0]) },
    borders: TableBorders.NONE,
    margins: { top: 0, bottom: 0, left: 0, right: 0 },
  });
}

// Only accept repeated full-height dividers and regular body rows. Partial
// rules delimit spanning headers and grouped row labels.
export function grid(layout: PageLayout): Region | undefined {
  const rules = layout.rules ?? [];
  const vertical = rules.filter((r) => r.bottom - r.y > 60 && r.right - r.x <= 2);
  if (vertical.length < 3 || vertical.length > 64 || rules.length > 500) return;
  const bottom = vertical[0].bottom;
  if (vertical.some((r) => Math.abs(r.bottom - bottom) > 1)) return;
  vertical.sort((a, b) => a.x - b.x);
  const edges = vertical.map((v) => v.x);
  if (edges.some((x, i) => i && x - edges[i - 1] < 16)) return;
  const top = Math.min(...vertical.map((v) => v.y));
  const horizontal = rules
    .filter(
      (r) =>
        r.bottom - r.y <= 2 && r.y > top + 4 && r.y <= bottom + 1 && r.right - r.x > 16
    )
    .sort((a, b) => a.y - b.y);
  if (horizontal.length < 3 || Math.abs(horizontal.at(-1)!.y - bottom) > 1) return;
  const base = horizontal.at(-1)!.y;
  const step = base - horizontal.at(-2)!.y;
  if (step < 12 || step > 80) return;
  const body = horizontal.filter(
    (r) => Math.abs((base - r.y) / step - Math.round((base - r.y) / step)) < 0.03
  );
  if (
    body.length < 3 ||
    body.some((r, i) => Math.abs(base - r.y - (body.length - i - 1) * step) > 1)
  )
    return;
  const headerEnd = body[0].y - step;
  if (headerEnd < top - 1) return;
  const ys = [
    top,
    ...horizontal.filter((r) => r.y < headerEnd - 2).map((r) => r.y),
    ...(headerEnd > top + 2 ? [headerEnd] : []),
    ...body.map((r) => r.y),
  ];
  if (ys.some((y, i) => i && y - ys[i - 1] < 9)) return;
  const inside = layout.lines.filter((l) => l.baseline > top && l.baseline <= bottom);
  if (
    !inside.length ||
    inside.some((l) =>
      l.spans.some((s) => s.x < edges[0] - 1 || s.x + s.width > edges.at(-1)! + 1)
    )
  )
    return;
  const rows: TableRow[] = [],
    reading: Line[] = [];
  const until = edges.map(() => 0);
  for (let i = 0; i < ys.length - 1; i++) {
    const cells: TableCell[] = [];
    for (let j = 0; j < edges.length - 1;) {
      if (until[j] > i) {
        j++;
        continue;
      }
      let k = j + 1;
      while (k < edges.length - 1 && vertical[k].y > ys[i] + 2) k++;
      let end = i + 1;
      while (
        end < ys.length - 1 &&
        Math.abs(ys[end] - headerEnd) > 1 &&
        !horizontal.some(
          (h) =>
            Math.abs(h.y - ys[end]) < 1 && h.x <= edges[j] + 1 && h.right >= edges[k] - 1
        )
      )
        end++;
      until.fill(end, j, k);
      const content = inside
        .filter((l) => l.baseline > ys[i] && l.baseline <= ys[end])
        .map((l) => ({
          ...l,
          spans: l.spans.filter((s) => center(s) >= edges[j] && center(s) < edges[k]),
        }))
        .filter((l) => l.spans.length);
      reading.push(...content);
      cells.push(
        new TableCell({
          columnSpan: k - j,
          rowSpan: end - i,
          children: paragraphs(content, edges[j], ys[i]),
        })
      );
      j = k;
    }
    rows.push(
      new TableRow({
        children: cells,
        height: { value: units(ys[i + 1] - ys[i]), rule: HeightRule.EXACT },
      })
    );
  }
  if (
    reading.reduce((n, l) => n + l.spans.length, 0) !==
    inside.reduce((n, l) => n + l.spans.length, 0)
  )
    return;
  return { top, bottom, edges, rows, reading };
}

// A persistent central gutter plus prose on both sides distinguishes
// newspaper columns from short labels, numeric tables and page furniture.
export function columns({ lines, width }: PageLayout): Region | undefined {
  const mid = width / 2;
  let group: Line[] = [];
  for (const line of lines) {
    const prev = group.at(-1);
    if (
      (prev && line.baseline - prev.baseline > 42) ||
      line.spans.some((s) => s.x < mid + 4 && s.x + s.width > mid - 4)
    ) {
      if (group.length >= 5) break;
      group = [];
      if (line.spans.some((s) => s.x < mid + 4 && s.x + s.width > mid - 4)) continue;
    }
    group.push(line);
  }
  const parts = [false, true].map((right) =>
    group
      .map((l) => ({ ...l, spans: l.spans.filter((s) => s.x > mid === right) }))
      .filter((l) => l.spans.length)
  );
  if (
    parts.some(
      (p) =>
        p.filter((l) => l.spans.some((s) => s.text.trim().split(/\s+/).length >= 3))
          .length < 4
    )
  )
    return;
  const top = group[0].baseline - Math.max(...group[0].spans.map((s) => s.size));
  const bottom = group.at(-1)!.baseline + 5;
  // Never consume a nearby caption or heading outside the detected block.
  if (lines.some((l) => !group.includes(l) && l.baseline > top && l.baseline <= bottom))
    return;
  const cells = parts.map(
    (p, i) => new TableCell({ children: paragraphs(p, i * mid, top) })
  );
  return {
    top,
    bottom,
    edges: [0, mid, width],
    reading: parts.flat(),
    rows: [
      new TableRow({
        children: cells,
        height: { value: units(bottom - top), rule: HeightRule.EXACT },
      }),
    ],
  };
}

function paragraphs(lines: Line[], left: number, top: number) {
  if (!lines.length)
    return [new Paragraph({ spacing: { line: 20, lineRule: LineRuleType.EXACT } })];
  let cursor = top;
  return lines.map((l) => {
    const size = Math.max(...l.spans.map((s) => s.size));
    const end = l.baseline + size * 0.24;
    const height = Math.max(0.5, Math.min(end - cursor, size * 1.2));
    const before = Math.max(0, end - cursor - height);
    cursor = end;
    return new Paragraph({
      indent: { left: units(Math.max(0, l.spans[0].x - left)) },
      spacing: {
        before: units(before),
        after: 0,
        line: units(height),
        lineRule: LineRuleType.EXACT,
      },
      children: l.spans.map((s, i) => {
        const prev = l.spans[i - 1];
        const space =
          prev &&
          s.x - prev.x - prev.width > s.size * 0.12 &&
          !prev.text.endsWith(" ") &&
          !s.text.startsWith(" ");
        const run = new TextRun({
          text: (space ? " " : "") + s.text,
          size: s.size * 2,
          font: s.font,
          bold: s.bold,
          italics: s.italic,
          color: s.color,
          scale: s.scale,
        });
        return s.link ? new ExternalHyperlink({ link: s.link, children: [run] }) : run;
      }),
    });
  });
}

export function readingText(layout: PageLayout, fallback: string) {
  const region = grid(layout) ?? columns(layout);
  if (!region) return fallback;
  return [
    ...layout.lines.filter((l) => l.baseline <= region.top),
    ...region.reading,
    ...layout.lines.filter((l) => l.baseline > region.bottom),
  ]
    .map((l) => l.spans.map((s) => s.text.trim()).join(" "))
    .join("\n");
}
