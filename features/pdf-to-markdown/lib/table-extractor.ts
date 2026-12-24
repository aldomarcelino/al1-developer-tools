import type { RawTextItem, VectorRule } from "./pdf-geometry.ts";

export interface TableRegion {
  topY: number; // max Y (PDF coords)
  bottomY: number; // min Y (PDF coords)
  leftX: number;
  rightX: number;
  kind: "bordered" | "borderless";
  hasMergedCells: boolean;
  colCount: number;
  headers: string[];
  alignments: ("left" | "right")[];
  rows: string[][];
  html?: string;
  markdown: string;
}

function clusterCoords(values: number[], tolerance = 3): number[] {
  if (!values.length) return [];
  const sorted = [...values].sort((a, b) => a - b);
  const clusters: number[][] = [[sorted[0]]];
  for (let i = 1; i < sorted.length; i++) {
    const last = clusters[clusters.length - 1];
    if (sorted[i] - last[last.length - 1] <= tolerance) {
      last.push(sorted[i]);
    } else {
      clusters.push([sorted[i]]);
    }
  }
  return clusters.map((c) => c.reduce((a, b) => a + b, 0) / c.length);
}

function escapeMdCell(text: string): string {
  return text.replace(/\|/g, "\\|").replace(/\r?\n/g, "<br>").trim();
}

function escapeHtml(text: string): string {
  return text
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function isNumericCell(value: string): boolean {
  const cleaned = value.trim();
  if (!cleaned) return false;
  return /^[+\-(]?[\d.,]+%?\)?$/.test(cleaned) || /^Rp\s*[\d.,]+$/i.test(cleaned);
}

function inferAlignments(rows: string[][], colCount: number): ("left" | "right")[] {
  const alignments: ("left" | "right")[] = [];
  const bodyRows = rows.slice(1);
  for (let c = 0; c < colCount; c++) {
    const nonEmpty = bodyRows.map((r) => (r[c] ?? "").trim()).filter(Boolean);
    if (nonEmpty.length === 0) {
      alignments.push("left");
      continue;
    }
    const numericCount = nonEmpty.filter(isNumericCell).length;
    alignments.push(numericCount / nonEmpty.length >= 0.7 ? "right" : "left");
  }
  return alignments;
}

export function buildMarkdownTable(
  headers: string[],
  bodyRows: string[][],
  alignments: ("left" | "right")[]
): string {
  const colCount = Math.max(
    headers.length,
    ...bodyRows.map((r) => r.length),
    alignments.length
  );
  const pad = (row: string[]) =>
    Array.from({ length: colCount }, (_, i) => escapeMdCell(row[i] ?? ""));
  const sep = Array.from({ length: colCount }, (_, i) =>
    alignments[i] === "right" ? "---:" : "---"
  );
  const lines = [
    `| ${pad(headers).join(" | ")} |`,
    `| ${sep.join(" | ")} |`,
    ...bodyRows.map((r) => `| ${pad(r).join(" | ")} |`),
  ];
  return lines.join("\n");
}

function joinCellItems(items: RawTextItem[]): string {
  if (!items.length) return "";
  // Sort top-to-bottom (Y descending), then left-to-right (X ascending).
  const sorted = [...items].sort((a, b) => {
    if (Math.abs(b.y - a.y) > 3.5) return b.y - a.y;
    return a.x - b.x;
  });
  const lines: string[] = [];
  let curLine: RawTextItem[] = [sorted[0]];
  for (let i = 1; i < sorted.length; i++) {
    const it = sorted[i];
    if (Math.abs(it.y - curLine[0].y) <= 3.5) {
      curLine.push(it);
    } else {
      curLine.sort((a, b) => a.x - b.x);
      lines.push(joinLineSpans(curLine));
      curLine = [it];
    }
  }
  curLine.sort((a, b) => a.x - b.x);
  lines.push(joinLineSpans(curLine));
  return lines.join(" ").replace(/\s+/g, " ").trim();
}

function joinLineSpans(spans: RawTextItem[]): string {
  let text = "";
  for (let i = 0; i < spans.length; i++) {
    const it = spans[i];
    const prev = i > 0 ? spans[i - 1] : null;
    let piece = it.str;
    if (
      prev &&
      it.x > prev.x + prev.width + 1.5 &&
      !piece.startsWith(" ") &&
      !text.endsWith(" ")
    ) {
      piece = " " + piece;
    }
    text += piece;
  }
  return text.trim();
}

function hasHorizontalRuleBetween(
  hRules: VectorRule[],
  yCoord: number,
  x0: number,
  x1: number,
  tol = 3
): boolean {
  const segLeft = x0 + 2;
  const segRight = x1 - 2;
  const segLen = Math.max(1, segRight - segLeft);
  let covered = 0;
  for (const r of hRules) {
    const ry = (r.y + r.top) / 2;
    if (Math.abs(ry - yCoord) > tol) continue;
    const overlap = Math.min(segRight, r.right) - Math.max(segLeft, r.x);
    if (overlap > 0) covered += overlap;
  }
  return covered / segLen >= 0.7;
}

function hasVerticalRuleBetween(
  vRules: VectorRule[],
  xCoord: number,
  yBottom: number,
  yTop: number,
  tol = 3
): boolean {
  const segBot = yBottom + 2;
  const segTop = yTop - 2;
  const segLen = Math.max(1, segTop - segBot);
  let covered = 0;
  for (const r of vRules) {
    const rx = (r.x + r.right) / 2;
    if (Math.abs(rx - xCoord) > tol) continue;
    const overlap = Math.min(segTop, r.top) - Math.max(segBot, r.y);
    if (overlap > 0) covered += overlap;
  }
  return covered / segLen >= 0.7;
}

/**
 * Detects bordered tables from vector rules, preserving colspan/rowspan via HTML fallback.
 */
export function detectBorderedTables(
  items: RawTextItem[],
  rules: VectorRule[]
): TableRegion[] {
  const hRules = rules.filter((r) => r.orientation === "h" && r.right - r.x >= 18);
  const vRules = rules.filter((r) => r.orientation === "v" && r.top - r.y >= 16);
  if (hRules.length < 3 || vRules.length < 3) return [];

  // Cluster connected grids by vertical/horizontal overlap.
  const allRules = [...hRules, ...vRules];
  const visited = new Set<number>();
  const components: VectorRule[][] = [];

  for (let i = 0; i < allRules.length; i++) {
    if (visited.has(i)) continue;
    const queue = [i];
    visited.add(i);
    const comp: VectorRule[] = [];
    while (queue.length) {
      const idx = queue.pop()!;
      const cur = allRules[idx];
      comp.push(cur);
      for (let j = 0; j < allRules.length; j++) {
        if (visited.has(j)) continue;
        const nxt = allRules[j];
        const touches = !(
          nxt.right < cur.x - 4 ||
          nxt.x > cur.right + 4 ||
          nxt.top < cur.y - 4 ||
          nxt.y > cur.top + 4
        );
        if (touches) {
          visited.add(j);
          queue.push(j);
        }
      }
    }
    components.push(comp);
  }

  const tables: TableRegion[] = [];

  for (const comp of components) {
    const ch = comp.filter((r) => r.orientation === "h");
    const cv = comp.filter((r) => r.orientation === "v");
    if (ch.length < 3 || cv.length < 3) continue;

    const ys = clusterCoords(
      ch.map((r) => (r.y + r.top) / 2),
      3
    ).sort((a, b) => b - a); // top-to-bottom (Y descending)
    const xs = clusterCoords(
      cv.map((r) => (r.x + r.right) / 2),
      3
    ).sort((a, b) => a - b); // left-to-right

    if (ys.length < 3 || xs.length < 3) continue;
    const rowCount = ys.length - 1;
    const colCount = xs.length - 1;
    if (rowCount > 200 || colCount > 32) continue;

    const leftX = xs[0];
    const rightX = xs[xs.length - 1];
    const topY = ys[0];
    const bottomY = ys[ys.length - 1];

    // Ensure at least one text item falls inside this table grid.
    const insideItems = items.filter((it) => {
      const cx = it.x + it.width / 2;
      const cy = it.y + it.height * 0.3;
      return (
        it.str.trim().length > 0 &&
        cx >= leftX - 4 &&
        cx <= rightX + 4 &&
        cy >= bottomY - 4 &&
        cy <= topY + 4
      );
    });
    if (insideItems.length < 2) continue;

    // Build cell span grid using missing internal horizontal/vertical borders.
    const covered = Array.from({ length: rowCount }, () =>
      Array<boolean>(colCount).fill(false)
    );
    let hasMergedCells = false;

    interface CellSpec {
      r: number;
      c: number;
      rowspan: number;
      colspan: number;
      text: string;
      items: RawTextItem[];
    }

    const rowCells: CellSpec[][] = Array.from({ length: rowCount }, () => []);

    for (let r = 0; r < rowCount; r++) {
      for (let c = 0; c < colCount; c++) {
        if (covered[r][c]) continue;

        let colspan = 1;
        while (
          c + colspan < colCount &&
          !hasVerticalRuleBetween(vRules, xs[c + colspan], ys[r + 1], ys[r])
        ) {
          colspan++;
        }

        let rowspan = 1;
        while (
          r + rowspan < rowCount &&
          !hasHorizontalRuleBetween(hRules, ys[r + rowspan], xs[c], xs[c + colspan])
        ) {
          rowspan++;
        }

        if (colspan > 1 || rowspan > 1) hasMergedCells = true;

        for (let rr = r; rr < r + rowspan; rr++) {
          for (let cc = c; cc < c + colspan; cc++) {
            covered[rr][cc] = true;
          }
        }

        const cellX0 = xs[c];
        const cellX1 = xs[c + colspan];
        const cellYTop = ys[r];
        const cellYBot = ys[r + rowspan];

        const cellItems = insideItems.filter((it) => {
          const cx = it.x + it.width / 2;
          const cy = it.y + it.height * 0.3;
          return (
            cx >= cellX0 - 2 &&
            cx <= cellX1 + 2 &&
            cy >= cellYBot - 2 &&
            cy <= cellYTop + 2
          );
        });

        rowCells[r].push({
          r,
          c,
          rowspan,
          colspan,
          text: joinCellItems(cellItems),
          items: cellItems,
        });
      }
    }

    // Split unruled inner sub-rows (e.g., FBI NICS / financial tables that only draw
    // horizontal dividers every 5 data rows) into separate table rows automatically.
    const expandedRows: CellSpec[][] = [];
    for (let r = 0; r < rowCells.length; r++) {
      const cells = rowCells[r];
      const canSplit =
        cells.length >= 2 &&
        cells.every((cell) => cell.rowspan === 1 && cell.colspan === 1);
      if (!canSplit) {
        expandedRows.push(cells);
        continue;
      }
      const lineClusters = cells.map((cell) =>
        clusterCoords(
          cell.items.filter((it) => it.str.trim()).map((it) => it.y),
          3.2
        ).sort((a, b) => b - a)
      );
      const counts = lineClusters.map((lc) => lc.length).filter((n) => n >= 2);
      const maxLines = counts.length ? Math.max(...counts) : 1;
      const modeCount = counts.length
        ? [...new Set(counts)].sort(
            (a, b) =>
              counts.filter((x) => x === b).length - counts.filter((x) => x === a).length
          )[0]
        : 1;
      const matchingCells = lineClusters.filter((lc) => lc.length === modeCount).length;

      if (
        modeCount >= 2 &&
        maxLines === modeCount &&
        matchingCells >= Math.max(2, Math.ceil(cells.length * 0.4))
      ) {
        const refYs = clusterCoords(
          cells.flatMap((cell) =>
            cell.items.filter((it) => it.str.trim()).map((it) => it.y)
          ),
          3.2
        ).sort((a, b) => b - a);
        if (refYs.length === modeCount) {
          for (let subIdx = 0; subIdx < modeCount; subIdx++) {
            expandedRows.push(
              cells.map((cell) => {
                const subItems = cell.items.filter((it) => {
                  if (!it.str.trim()) return false;
                  let best = 0;
                  let bestDist = Infinity;
                  for (let k = 0; k < refYs.length; k++) {
                    const d = Math.abs(it.y - refYs[k]);
                    if (d < bestDist) {
                      bestDist = d;
                      best = k;
                    }
                  }
                  return best === subIdx;
                });
                return {
                  ...cell,
                  r: expandedRows.length,
                  text: joinCellItems(subItems),
                  items: subItems,
                };
              })
            );
          }
          continue;
        }
      }
      expandedRows.push(cells);
    }

    // Build flat matrix for alignment inference and simple GFM serialization.
    const flatRows: string[][] = Array.from({ length: expandedRows.length }, () =>
      Array<string>(colCount).fill("")
    );
    for (let r = 0; r < expandedRows.length; r++) {
      for (const cell of expandedRows[r]) {
        flatRows[r][cell.c] = cell.text;
      }
    }

    const alignments = inferAlignments(flatRows, colCount);
    const headers = flatRows[0];
    const bodyRows = flatRows.slice(1);

    if (hasMergedCells) {
      // Detect how many header rows exist (if row 0 has colspan, include row 1 as thead).
      const headerRowCount =
        expandedRows[0].some((cell) => cell.colspan > 1) && expandedRows.length > 2
          ? 2
          : 1;
      const theadRows = expandedRows.slice(0, headerRowCount);
      const tbodyRows = expandedRows.slice(headerRowCount);

      const renderCells = (cells: CellSpec[], tag: "th" | "td") =>
        cells
          .map((cell) => {
            const attrs: string[] = [];
            if (cell.colspan > 1) attrs.push(`colspan="${cell.colspan}"`);
            if (cell.rowspan > 1) attrs.push(`rowspan="${cell.rowspan}"`);
            if (tag === "td" && cell.colspan === 1 && alignments[cell.c] === "right") {
              attrs.push(`style="text-align:right"`);
            }
            const attrStr = attrs.length ? " " + attrs.join(" ") : "";
            return `      <${tag}${attrStr}>${escapeHtml(cell.text)}</${tag}>`;
          })
          .join("\n");

      const htmlParts = [
        "<table>",
        "  <thead>",
        ...theadRows.map((cells) => `    <tr>\n${renderCells(cells, "th")}\n    </tr>`),
        "  </thead>",
        "  <tbody>",
        ...tbodyRows.map((cells) => `    <tr>\n${renderCells(cells, "td")}\n    </tr>`),
        "  </tbody>",
        "</table>",
      ];
      const html = htmlParts.join("\n");

      tables.push({
        topY,
        bottomY,
        leftX,
        rightX,
        kind: "bordered",
        hasMergedCells: true,
        colCount,
        headers,
        alignments,
        rows: flatRows,
        html,
        markdown: html,
      });
    } else {
      tables.push({
        topY,
        bottomY,
        leftX,
        rightX,
        kind: "bordered",
        hasMergedCells: false,
        colCount,
        headers,
        alignments,
        rows: flatRows,
        markdown: buildMarkdownTable(headers, bodyRows, alignments),
      });
    }
  }

  return tables.sort((a, b) => b.topY - a.topY);
}

/**
 * Detects borderless column-aligned tables from consecutive lines outside bordered tables.
 */
export function detectBorderlessTables(
  lines: { y: number; fontSize: number; items: RawTextItem[] }[]
): TableRegion[] {
  // Split each line into cell-chunks separated by wide horizontal gaps (>= 1.8 * fontSize).
  interface RowCandidate {
    y: number;
    fontSize: number;
    cells: { x: number; right: number; text: string }[];
  }

  const candidates: RowCandidate[] = lines.map((line) => {
    const sorted = [...line.items]
      .filter((it) => it.str.trim())
      .sort((a, b) => a.x - b.x);
    const cells: { x: number; right: number; text: string }[] = [];
    const gapThreshold = Math.max(18, line.fontSize * 1.8);

    for (const it of sorted) {
      const prev = cells[cells.length - 1];
      if (!prev) {
        cells.push({ x: it.x, right: it.x + it.width, text: it.str.trim() });
      } else if (it.x - prev.right >= gapThreshold) {
        cells.push({ x: it.x, right: it.x + it.width, text: it.str.trim() });
      } else {
        const space = it.x - prev.right > 1.2 && !prev.text.endsWith(" ") ? " " : "";
        prev.text += space + it.str.trim();
        prev.right = Math.max(prev.right, it.x + it.width);
      }
    }
    return { y: line.y, fontSize: line.fontSize, cells };
  });

  const tables: TableRegion[] = [];
  let i = 0;
  while (i < candidates.length) {
    if (candidates[i].cells.length < 3) {
      i++;
      continue;
    }

    // Gather a contiguous run of rows with consistent vertical spacing and >= 2 cells.
    const run: RowCandidate[] = [candidates[i]];
    let j = i + 1;
    while (j < candidates.length) {
      const prev = run[run.length - 1];
      const cur = candidates[j];
      const yGap = prev.y - cur.y;
      if (yGap <= 0 || yGap > Math.max(prev.fontSize * 3.2, 36)) break;
      if (cur.cells.length < 2) break;
      // Avoid absorbing long prose lines that happen to be 2-column paragraphs.
      if (cur.cells.some((c) => c.text.split(/\s+/).length >= 6)) break;
      run.push(cur);
      j++;
    }

    const multiColCount = run.filter((r) => r.cells.length >= 3).length;
    if (run.length >= 3 && multiColCount >= 2) {
      // Cluster left X positions across the run to infer column buckets.
      const colStarts = clusterCoords(
        run.flatMap((r) => r.cells.map((c) => c.x)),
        24
      ).sort((a, b) => a - b);

      if (colStarts.length >= 3 && colStarts.length <= 12) {
        // Require at least 2 distinct columns to have >= 2 aligned hits.
        const colHits = colStarts.map(
          (cx) => run.filter((r) => r.cells.some((c) => Math.abs(c.x - cx) <= 28)).length
        );
        const wellAligned = colHits.filter((h) => h >= 2).length;
        const maxPerRow = Math.max(...run.map((r) => r.cells.length));

        if (wellAligned >= 3 && maxPerRow >= 3) {
          const rows: string[][] = run.map((row) => {
            const out = Array<string>(colStarts.length).fill("");
            for (const cell of row.cells) {
              let bestIdx = 0;
              let bestDist = Infinity;
              for (let ci = 0; ci < colStarts.length; ci++) {
                const dist = Math.abs(cell.x - colStarts[ci]);
                if (dist < bestDist) {
                  bestDist = dist;
                  bestIdx = ci;
                }
              }
              out[bestIdx] = out[bestIdx] ? `${out[bestIdx]} ${cell.text}` : cell.text;
            }
            return out;
          });

          const alignments = inferAlignments(rows, colStarts.length);
          const headers = rows[0];
          const bodyRows = rows.slice(1);
          const leftX = Math.min(...run.flatMap((r) => r.cells.map((c) => c.x)));
          const rightX = Math.max(...run.flatMap((r) => r.cells.map((c) => c.right)));

          tables.push({
            topY: run[0].y + run[0].fontSize,
            bottomY: run[run.length - 1].y - 4,
            leftX,
            rightX,
            kind: "borderless",
            hasMergedCells: false,
            colCount: colStarts.length,
            headers,
            alignments,
            rows,
            markdown: buildMarkdownTable(headers, bodyRows, alignments),
          });
          i = j;
          continue;
        }
      }
    }

    i++;
  }

  return tables;
}

/**
 * Merges consecutive Markdown tables across page boundaries when they share
 * the same column count (and drops duplicated header rows automatically).
 */
export function mergeMultipageTableMarkdown(pages: string[]): string[] {
  const result = [...pages];
  const tableStartRe = /^(\|.+\|)\n(\|[\s:|\-]+\|)\n([\s\S]*)$/;
  const tableEndRe = /^([\s\S]*?\n)?(\|.+\|)\n(\|[\s:|\-]+\|)\n((?:\|.+\|\n?)+)$/;

  for (let p = 0; p < result.length - 1; p++) {
    const cur = result[p].trimEnd();
    const nxt = result[p + 1].trimStart();
    if (!cur || !nxt) continue;

    const endMatch = cur.match(tableEndRe);
    const startMatch = nxt.match(tableStartRe);
    if (!endMatch || !startMatch) continue;

    const curHeader = endMatch[2].trim();
    const curSep = endMatch[3].trim();
    const nxtHeader = startMatch[1].trim();
    const nxtSep = startMatch[2].trim();

    const curCols = curSep.split("|").filter((s) => s.trim()).length;
    const nxtCols = nxtSep.split("|").filter((s) => s.trim()).length;
    if (curCols !== nxtCols || curCols < 2) continue;

    // Extract body rows of next table.
    const nxtRest = startMatch[3];
    const nxtLines = nxtRest.split("\n");
    const nxtBodyRows: string[] = [];
    let afterIdx = 0;
    for (; afterIdx < nxtLines.length; afterIdx++) {
      const line = nxtLines[afterIdx];
      if (line.trim().startsWith("|") && line.trim().endsWith("|")) {
        nxtBodyRows.push(line);
      } else {
        break;
      }
    }

    if (!nxtBodyRows.length) continue;

    const repeatedHeader =
      curHeader.replace(/\s+/g, " ").toLowerCase() ===
      nxtHeader.replace(/\s+/g, " ").toLowerCase();

    const appendedRows = repeatedHeader ? nxtBodyRows : [nxtHeader, ...nxtBodyRows];

    result[p] = `${cur}\n${appendedRows.join("\n")}`;
    result[p + 1] = nxtLines.slice(afterIdx).join("\n").trim();
  }

  return result;
}
