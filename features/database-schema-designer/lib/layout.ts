import type { DisplayMode, RelationshipDef, TableNode, ViewportState } from "./types.ts";

export const GRID_SIZE = 16;
export const TABLE_WIDTH = 260;

export function snapToGrid(value: number, grid = GRID_SIZE): number {
  return Math.round(value / grid) * grid;
}

export function estimateTableHeight(table: TableNode, mode: DisplayMode): number {
  const headerH = 42;
  if (mode === "overview") return headerH + 14;
  const rowH = mode === "compact" ? 26 : 30;
  return headerH + Math.max(1, table.columns.length) * rowH + 14;
}

export function autoLayoutTables(
  tables: TableNode[],
  relationships: RelationshipDef[],
  mode: DisplayMode = "detailed"
): TableNode[] {
  if (tables.length === 0) return tables;

  // Compute topological depth: target tables (parents) sit to the left/top of source tables (children)
  const parents = new Map<string, Set<string>>();
  for (const t of tables) parents.set(t.id, new Set());
  for (const rel of relationships) {
    if (rel.sourceTableId !== rel.targetTableId && parents.has(rel.sourceTableId)) {
      parents.get(rel.sourceTableId)!.add(rel.targetTableId);
    }
  }

  const depths = new Map<string, number>();
  const visiting = new Set<string>();

  const getDepth = (id: string): number => {
    if (depths.has(id)) return depths.get(id)!;
    if (visiting.has(id)) return 0; // break cycles safely
    visiting.add(id);
    let maxParent = -1;
    for (const pid of parents.get(id) ?? []) {
      maxParent = Math.max(maxParent, getDepth(pid));
    }
    visiting.delete(id);
    const d = maxParent + 1;
    depths.set(id, d);
    return d;
  };

  for (const t of tables) getDepth(t.id);

  // Group tables by layer (depth)
  const layers = new Map<number, TableNode[]>();
  for (const t of tables) {
    const d = depths.get(t.id) ?? 0;
    if (!layers.has(d)) layers.set(d, []);
    layers.get(d)!.push(t);
  }

  const sortedLayerKeys = [...layers.keys()].sort((a, b) => a - b);
  const colGap = 110;
  const rowGap = 48;
  const posMap = new Map<string, { x: number; y: number }>();

  let curX = 64;
  for (const layerIdx of sortedLayerKeys) {
    const layerTables = layers.get(layerIdx)!;
    let curY = 64;
    for (const table of layerTables) {
      posMap.set(table.id, { x: snapToGrid(curX), y: snapToGrid(curY) });
      curY += estimateTableHeight(table, mode) + rowGap;
    }
    curX += TABLE_WIDTH + colGap;
  }

  return tables.map((t) => {
    const pos = posMap.get(t.id);
    return pos ? { ...t, x: pos.x, y: pos.y } : t;
  });
}

export function computeSchemaBounds(
  tables: TableNode[],
  mode: DisplayMode
): {
  minX: number;
  minY: number;
  maxX: number;
  maxY: number;
  width: number;
  height: number;
} {
  if (tables.length === 0) {
    return { minX: 0, minY: 0, maxX: 800, maxY: 600, width: 800, height: 600 };
  }
  let minX = Infinity;
  let minY = Infinity;
  let maxX = -Infinity;
  let maxY = -Infinity;

  for (const t of tables) {
    const h = estimateTableHeight(t, mode);
    minX = Math.min(minX, t.x);
    minY = Math.min(minY, t.y);
    maxX = Math.max(maxX, t.x + TABLE_WIDTH);
    maxY = Math.max(maxY, t.y + h);
  }

  return {
    minX,
    minY,
    maxX,
    maxY,
    width: Math.max(200, maxX - minX),
    height: Math.max(200, maxY - minY),
  };
}

export function fitViewportToTables(
  tables: TableNode[],
  mode: DisplayMode,
  containerWidth: number,
  containerHeight: number
): ViewportState {
  if (tables.length === 0 || containerWidth <= 0 || containerHeight <= 0) {
    return { x: 40, y: 40, zoom: 1 };
  }
  const bounds = computeSchemaBounds(tables, mode);
  const pad = 64;
  const zoom = Math.max(
    0.25,
    Math.min(
      1.2,
      Math.min(
        (containerWidth - pad * 2) / bounds.width,
        (containerHeight - pad * 2) / bounds.height
      )
    )
  );

  const cx = bounds.minX + bounds.width / 2;
  const cy = bounds.minY + bounds.height / 2;
  return {
    x: Math.round(containerWidth / 2 - cx * zoom),
    y: Math.round(containerHeight / 2 - cy * zoom),
    zoom: Number(zoom.toFixed(3)),
  };
}
