import { BRAND_COLORS } from "../../../lib/brand-colors.ts";
import { DIALECTS, formatColumnTypeSql } from "./dialects.ts";
import { computeSchemaBounds, estimateTableHeight, TABLE_WIDTH } from "./layout.ts";
import type { SchemaProject, TableColorKey, TableNode } from "./types.ts";

export interface DiagramExportOptions {
  selectedTableIds?: string[];
  background: "light" | "dark" | "transparent";
  scale: 1 | 2 | 3;
  includeTitle: boolean;
  includeBranding: boolean;
}

const COLOR_HEX: Record<TableColorKey, string> = {
  lime: BRAND_COLORS.lime,
  orange: BRAND_COLORS.orange,
  lilac: BRAND_COLORS.lilac,
  green: BRAND_COLORS.green,
  pink: BRAND_COLORS.lilac,
  neutral: BRAND_COLORS.mutedDark,
};

function escapeXml(str: string): string {
  return str
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

export function generateSchemaSvg(
  project: SchemaProject,
  options: DiagramExportOptions = {
    background: "light",
    scale: 2,
    includeTitle: true,
    includeBranding: true,
  }
): string {
  const tables =
    options.selectedTableIds && options.selectedTableIds.length > 0
      ? project.tables.filter((t) => options.selectedTableIds!.includes(t.id))
      : project.tables;

  const tableSet = new Set(tables.map((t) => t.id));
  const rels = project.relationships.filter(
    (r) => tableSet.has(r.sourceTableId) && tableSet.has(r.targetTableId)
  );

  const bounds = computeSchemaBounds(tables, project.displayMode);
  const pad = 48;
  const headerOffset = options.includeTitle ? 54 : 0;
  const footerOffset = options.includeBranding ? 32 : 0;
  const width = Math.ceil(bounds.width + pad * 2);
  const height = Math.ceil(bounds.height + pad * 2 + headerOffset + footerOffset);
  const ox = -bounds.minX + pad;
  const oy = -bounds.minY + pad + headerOffset;

  const isDark = options.background === "dark";
  const bgFill =
    options.background === "transparent"
      ? "none"
      : isDark
        ? BRAND_COLORS.ink
        : BRAND_COLORS.orange;
  const cardBg = isDark ? BRAND_COLORS.ink : BRAND_COLORS.surface;
  const borderCol = isDark ? BRAND_COLORS.muted : BRAND_COLORS.ink;
  const textCol = isDark ? BRAND_COLORS.surface : BRAND_COLORS.ink;
  const mutedCol = isDark ? BRAND_COLORS.mutedDark : BRAND_COLORS.muted;
  const lineCol = isDark ? BRAND_COLORS.lime : BRAND_COLORS.ink;

  const svgParts: string[] = [
    `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}">`,
    `<defs>`,
    `<marker id="crow-many" viewBox="0 0 12 12" refX="10" refY="6" markerWidth="10" markerHeight="10" orient="auto-start-reverse">`,
    `<path d="M 0 1 L 10 6 L 0 11 M 10 1 L 10 11" fill="none" stroke="${lineCol}" stroke-width="1.6"/>`,
    `</marker>`,
    `<marker id="crow-one" viewBox="0 0 12 12" refX="8" refY="6" markerWidth="10" markerHeight="10" orient="auto-start-reverse">`,
    `<path d="M 6 1 L 6 11 M 10 1 L 10 11" fill="none" stroke="${lineCol}" stroke-width="1.6"/>`,
    `</marker>`,
    `</defs>`,
  ];

  if (bgFill !== "none") {
    svgParts.push(`<rect width="${width}" height="${height}" fill="${bgFill}" />`);
  }

  if (options.includeTitle) {
    svgParts.push(
      `<text x="${pad}" y="${pad + 8}" font-family="Manrope, sans-serif" font-size="22" font-weight="800" fill="${textCol}">${escapeXml(project.name)} (${escapeXml(DIALECTS[project.dialect].label)})</text>`
    );
  }

  // Draw relationship paths
  const tableMap = new Map(tables.map((t) => [t.id, t]));
  for (const rel of rels) {
    const src = tableMap.get(rel.sourceTableId);
    const tgt = tableMap.get(rel.targetTableId);
    if (!src || !tgt) continue;

    const srcIdx = Math.max(
      0,
      src.columns.findIndex((c) => c.id === rel.sourceColumnIds[0])
    );
    const tgtIdx = Math.max(
      0,
      tgt.columns.findIndex((c) => c.id === rel.targetColumnIds[0])
    );
    const rowH = project.displayMode === "compact" ? 26 : 30;
    const sy =
      oy +
      src.y +
      (project.displayMode === "overview" ? 24 : 42 + srcIdx * rowH + rowH / 2);
    const ty =
      oy +
      tgt.y +
      (project.displayMode === "overview" ? 24 : 42 + tgtIdx * rowH + rowH / 2);

    const srcLeft = ox + src.x;
    const srcRight = srcLeft + TABLE_WIDTH;
    const tgtLeft = ox + tgt.x;
    const tgtRight = tgtLeft + TABLE_WIDTH;

    let sx = srcRight;
    let tx = tgtLeft;
    if (srcLeft > tgtRight) {
      sx = srcLeft;
      tx = tgtRight;
    } else if (Math.abs(srcLeft - tgtLeft) < TABLE_WIDTH * 0.6) {
      sx = srcRight;
      tx = tgtRight;
    }

    const midX = (sx + tx) / 2;
    const d = `M ${sx} ${sy} C ${midX} ${sy}, ${midX} ${ty}, ${tx} ${ty}`;
    const startMarker = rel.cardinality === "1:1" ? "url(#crow-one)" : "url(#crow-many)";
    const endMarker = rel.cardinality === "n:m" ? "url(#crow-many)" : "url(#crow-one)";

    svgParts.push(
      `<path d="${d}" fill="none" stroke="${lineCol}" stroke-width="1.8" marker-start="${startMarker}" marker-end="${endMarker}" />`
    );
  }

  // Draw tables
  for (const table of tables) {
    const x = ox + table.x;
    const y = oy + table.y;
    const h = estimateTableHeight(table, project.displayMode);
    const headerBg = COLOR_HEX[table.color] ?? COLOR_HEX.lime;

    svgParts.push(
      `<rect x="${x}" y="${y}" width="${TABLE_WIDTH}" height="${h}" rx="12" fill="${cardBg}" stroke="${borderCol}" stroke-width="1.8" />`
    );
    svgParts.push(
      `<path d="M ${x} ${y + 12} Q ${x} ${y} ${x + 12} ${y} L ${x + TABLE_WIDTH - 12} ${y} Q ${x + TABLE_WIDTH} ${y} ${x + TABLE_WIDTH} ${y + 12} L ${x + TABLE_WIDTH} ${y + 40} L ${x} ${y + 40} Z" fill="${headerBg}" stroke="${borderCol}" stroke-width="1.5" />`
    );
    svgParts.push(
      `<text x="${x + 12}" y="${y + 25}" font-family="Manrope, sans-serif" font-size="13" font-weight="800" fill="${BRAND_COLORS.ink}">${escapeXml(table.name)}</text>`
    );
    svgParts.push(
      `<text x="${x + TABLE_WIDTH - 12}" y="${y + 25}" text-anchor="end" font-family="JetBrains Mono, monospace" font-size="11" font-weight="700" fill="${BRAND_COLORS.ink}">${table.columns.length}</text>`
    );

    if (project.displayMode !== "overview") {
      const rowH = project.displayMode === "compact" ? 26 : 30;
      table.columns.forEach((col, idx) => {
        const ry = y + 42 + idx * rowH + 19;
        const badge = col.primaryKey ? "PK " : col.unique ? "UQ " : "";
        svgParts.push(
          `<text x="${x + 12}" y="${ry}" font-family="JetBrains Mono, monospace" font-size="11" font-weight="${col.primaryKey ? "700" : "500"}" fill="${textCol}">${escapeXml(badge + col.name)}</text>`
        );
        if (project.displayMode === "detailed") {
          const typeLabel =
            formatColumnTypeSql(col, project.dialect) + (col.nullable ? "?" : "");
          svgParts.push(
            `<text x="${x + TABLE_WIDTH - 12}" y="${ry}" text-anchor="end" font-family="JetBrains Mono, monospace" font-size="10.5" fill="${mutedCol}">${escapeXml(typeLabel)}</text>`
          );
        }
      });
    }
  }

  if (options.includeBranding) {
    svgParts.push(
      `<text x="${width - pad}" y="${height - 14}" text-anchor="end" font-family="Manrope, sans-serif" font-size="11" font-weight="700" fill="${mutedCol}">Ramupod Database Schema Designer</text>`
    );
  }

  svgParts.push(`</svg>`);
  return svgParts.join("\n");
}

export async function exportSchemaPng(
  project: SchemaProject,
  options: DiagramExportOptions
): Promise<Blob> {
  const svg = generateSchemaSvg(project, options);
  const svgBlob = new Blob([svg], { type: "image/svg+xml;charset=utf-8" });
  const url = URL.createObjectURL(svgBlob);

  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const el = new Image();
      el.onload = () => resolve(el);
      el.onerror = () => reject(new Error("Failed to rasterize schema SVG."));
      el.src = url;
    });

    const scale = options.scale ?? 2;
    const canvas = document.createElement("canvas");
    canvas.width = img.naturalWidth * scale;
    canvas.height = img.naturalHeight * scale;
    const ctx = canvas.getContext("2d");
    if (!ctx) throw new Error("Canvas 2D context unavailable.");
    ctx.scale(scale, scale);
    ctx.drawImage(img, 0, 0);

    const pngBlob = await new Promise<Blob | null>((resolve) =>
      canvas.toBlob(resolve, "image/png")
    );
    canvas.width = 0;
    canvas.height = 0;
    if (!pngBlob) throw new Error("Failed to encode PNG.");
    return pngBlob;
  } finally {
    URL.revokeObjectURL(url);
  }
}

export function generateMarkdownDocs(project: SchemaProject): string {
  const tableMap = new Map<string, TableNode>(project.tables.map((t) => [t.id, t]));
  const lines: string[] = [
    `# ${project.name}`,
    "",
    `- **Dialect**: ${DIALECTS[project.dialect].label}`,
    `- **Tables**: ${project.tables.length}`,
    `- **Relationships**: ${project.relationships.length}`,
    "",
  ];

  for (const table of project.tables) {
    lines.push(`## ${table.schema ? `${table.schema}.` : ""}${table.name}`);
    if (table.description.trim()) lines.push("", table.description.trim());
    lines.push("");
    lines.push(
      "| Column | Type | Nullable | Key / Constraints | Default | Description |"
    );
    lines.push("| --- | --- | --- | --- | --- | --- |");

    for (const col of table.columns) {
      const keys: string[] = [];
      if (col.primaryKey) keys.push("PK");
      if (col.autoIncrement) keys.push("AUTO");
      if (col.unique) keys.push("UNIQUE");
      const isFk = project.relationships.some(
        (r) => r.sourceTableId === table.id && r.sourceColumnIds.includes(col.id)
      );
      if (isFk) keys.push("FK");

      lines.push(
        `| \`${col.name}\` | \`${formatColumnTypeSql(col, project.dialect)}\` | ${col.nullable ? "YES" : "NO"} | ${keys.join(", ") || "-"} | ${col.defaultValue ? `\`${col.defaultValue}\`` : "-"} | ${col.description || "-"} |`
      );
    }

    if (table.indexes.length > 0) {
      lines.push("", "**Indexes:**");
      for (const idx of table.indexes) {
        const cols = idx.columnIds
          .map((id) => table.columns.find((c) => c.id === id)?.name)
          .filter(Boolean);
        lines.push(
          `- \`${idx.name}\` (${cols.join(", ")})${idx.unique ? " [UNIQUE]" : ""}`
        );
      }
    }
    lines.push("");
  }

  if (project.relationships.length > 0) {
    lines.push("## Relationships", "");
    lines.push("| Source | Target | Cardinality | On Delete | On Update |");
    lines.push("| --- | --- | --- | --- | --- |");
    for (const rel of project.relationships) {
      const src = tableMap.get(rel.sourceTableId);
      const tgt = tableMap.get(rel.targetTableId);
      if (!src || !tgt) continue;
      const srcCols = rel.sourceColumnIds
        .map((id) => src.columns.find((c) => c.id === id)?.name)
        .join(", ");
      const tgtCols = rel.targetColumnIds
        .map((id) => tgt.columns.find((c) => c.id === id)?.name)
        .join(", ");
      lines.push(
        `| \`${src.name}.${srcCols}\` | \`${tgt.name}.${tgtCols}\` | ${rel.cardinality} | ${rel.onDelete} | ${rel.onUpdate} |`
      );
    }
    lines.push("");
  }

  return lines.join("\n");
}
