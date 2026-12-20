import { autoLayoutTables } from "./layout.ts";
import type {
  Cardinality,
  ColumnDef,
  ReferentialAction,
  RelationshipDef,
  SchemaProject,
  TableColorKey,
  TableGroup,
  TableNode,
} from "./types.ts";

const COLORS: TableColorKey[] = ["lime", "orange", "lilac", "green", "pink", "neutral"];

export function serializeToDbml(project: SchemaProject): string {
  const tableMap = new Map(project.tables.map((t) => [t.id, t]));
  const lines: string[] = [];

  for (const table of project.tables) {
    const headerName = table.schema ? `${table.schema}.${table.name}` : table.name;
    lines.push(`Table ${headerName} {`);
    for (const col of table.columns) {
      const attrs: string[] = [];
      if (col.primaryKey) attrs.push("pk");
      if (col.autoIncrement) attrs.push("increment");
      if (col.unique) attrs.push("unique");
      if (!col.nullable && !col.primaryKey) attrs.push("not null");
      if (col.defaultValue.trim()) attrs.push(`default: \`${col.defaultValue.trim()}\``);
      if (col.description.trim())
        attrs.push(`note: '${col.description.replace(/'/g, "\\'")}'`);

      let typeStr = col.type;
      if (col.length && !typeStr.includes("(")) typeStr += `(${col.length})`;
      else if (col.precision && !typeStr.includes("(")) {
        typeStr +=
          col.scale !== null && col.scale !== undefined
            ? `(${col.precision},${col.scale})`
            : `(${col.precision})`;
      }

      const attrStr = attrs.length ? ` [${attrs.join(", ")}]` : "";
      lines.push(`  ${col.name} ${typeStr}${attrStr}`);
    }

    if (table.indexes.length > 0) {
      lines.push("");
      lines.push("  indexes {");
      for (const idx of table.indexes) {
        const cols = idx.columnIds
          .map((id) => table.columns.find((c) => c.id === id)?.name)
          .filter(Boolean);
        if (cols.length === 0) continue;
        const colPart = cols.length === 1 ? cols[0]! : `(${cols.join(", ")})`;
        const idxAttrs = [`name: '${idx.name}'`];
        if (idx.unique) idxAttrs.push("unique");
        lines.push(`    ${colPart} [${idxAttrs.join(", ")}]`);
      }
      lines.push("  }");
    }

    if (table.description.trim()) {
      lines.push(`  Note: '${table.description.replace(/'/g, "\\'")}'`);
    }
    lines.push("}\n");
  }

  for (const rel of project.relationships) {
    const src = tableMap.get(rel.sourceTableId);
    const tgt = tableMap.get(rel.targetTableId);
    if (!src || !tgt) continue;
    const srcCols = rel.sourceColumnIds
      .map((id) => src.columns.find((c) => c.id === id)?.name)
      .filter(Boolean);
    const tgtCols = rel.targetColumnIds
      .map((id) => tgt.columns.find((c) => c.id === id)?.name)
      .filter(Boolean);
    if (srcCols.length === 0 || srcCols.length !== tgtCols.length) continue;

    const srcExpr =
      srcCols.length === 1
        ? `${src.name}.${srcCols[0]}`
        : `${src.name}.(${srcCols.join(", ")})`;
    const tgtExpr =
      tgtCols.length === 1
        ? `${tgt.name}.${tgtCols[0]}`
        : `${tgt.name}.(${tgtCols.join(", ")})`;
    const sym = rel.cardinality === "1:1" ? "-" : rel.cardinality === "n:m" ? "<>" : ">";

    const opts: string[] = [];
    if (rel.onDelete !== "NO ACTION") opts.push(`delete: ${rel.onDelete.toLowerCase()}`);
    if (rel.onUpdate !== "NO ACTION") opts.push(`update: ${rel.onUpdate.toLowerCase()}`);
    const optStr = opts.length ? ` [${opts.join(", ")}]` : "";
    lines.push(`Ref: ${srcExpr} ${sym} ${tgtExpr}${optStr}`);
  }

  for (const grp of project.groups) {
    const members = project.tables.filter((t) => t.groupId === grp.id).map((t) => t.name);
    if (members.length > 0) {
      lines.push(`\nTableGroup ${grp.name} {\n  ${members.join("\n  ")}\n}`);
    }
  }

  return lines.join("\n").trim() + "\n";
}

function parseRefAction(raw?: string): ReferentialAction {
  const clean = (raw ?? "").trim().toUpperCase();
  if (clean === "CASCADE") return "CASCADE";
  if (clean === "SET NULL") return "SET NULL";
  if (clean === "SET DEFAULT") return "SET DEFAULT";
  if (clean === "RESTRICT") return "RESTRICT";
  return "NO ACTION";
}

export interface DbmlParseResult {
  tables: TableNode[];
  relationships: RelationshipDef[];
  groups: TableGroup[];
  errors: string[];
}

export function parseDbml(
  dbmlText: string,
  existingProject?: SchemaProject
): DbmlParseResult {
  const errors: string[] = [];
  const tables: TableNode[] = [];
  const groups: TableGroup[] = [];
  const pendingRefs: {
    srcTable: string;
    srcCols: string[];
    tgtTable: string;
    tgtCols: string[];
    cardinality: Cardinality;
    onDelete: ReferentialAction;
    onUpdate: ReferentialAction;
  }[] = [];

  const existingByName = new Map(
    (existingProject?.tables ?? []).map((t) => [t.name.toLowerCase(), t])
  );

  const lines = dbmlText.replace(/\r\n/g, "\n").split("\n");
  let i = 0;

  while (i < lines.length) {
    const line = lines[i].trim();
    i++;
    if (!line || line.startsWith("//")) continue;

    // Table block
    const tableMatch = line.match(/^Table\s+([^\s{]+)(?:\s+as\s+\w+)?\s*\{$/i);
    if (tableMatch) {
      const fullName = tableMatch[1].replace(/["`]/g, "");
      const [schemaPart, namePart] = fullName.includes(".")
        ? fullName.split(".", 2)
        : [undefined, fullName];
      const existing = existingByName.get(namePart.toLowerCase());
      const columns: ColumnDef[] = [];
      let description = "";
      let inIndexes = false;
      const pendingIndexes: { name: string; colNames: string[]; unique: boolean }[] = [];

      while (i < lines.length) {
        const inner = lines[i].trim();
        i++;
        if (inner === "}") {
          if (inIndexes) {
            inIndexes = false;
            continue;
          }
          break;
        }
        if (!inner || inner.startsWith("//")) continue;
        if (/^indexes\s*\{$/i.test(inner)) {
          inIndexes = true;
          continue;
        }
        if (inIndexes) {
          const idxMatch = inner.match(/^(\([^)]+\)|[^\s[]+)(?:\s*\[([^\]]+)\])?/);
          if (idxMatch) {
            const colNames = idxMatch[1]
              .replace(/[()]/g, "")
              .split(",")
              .map((s) => s.trim())
              .filter(Boolean);
            const attrStr = idxMatch[2] ?? "";
            const nameM = attrStr.match(/name:\s*'([^']+)'/i);
            pendingIndexes.push({
              name: nameM?.[1] ?? `idx_${namePart}_${colNames.join("_")}`,
              colNames,
              unique: /\bunique\b/i.test(attrStr),
            });
          }
          continue;
        }

        const noteMatch = inner.match(/^Note:\s*['"]([\s\S]*)['"]$/i);
        if (noteMatch) {
          description = noteMatch[1];
          continue;
        }

        const colMatch = inner.match(/^([^\s]+)\s+([^\s[]+)(?:\s*\[([^\]]+)\])?/);
        if (!colMatch) {
          errors.push(`Unrecognized column syntax in table "${namePart}": ${inner}`);
          continue;
        }

        const colName = colMatch[1].replace(/["`]/g, "");
        const rawType = colMatch[2];
        const typeParamMatch = rawType.match(/^([^(]+)\((\d+)(?:,(\d+))?\)$/);
        const baseType = typeParamMatch ? typeParamMatch[1] : rawType;
        const length =
          typeParamMatch && !typeParamMatch[3] ? Number(typeParamMatch[2]) : undefined;
        const precision =
          typeParamMatch && typeParamMatch[3] ? Number(typeParamMatch[2]) : undefined;
        const scale =
          typeParamMatch && typeParamMatch[3] ? Number(typeParamMatch[3]) : undefined;

        const attrStr = colMatch[3] ?? "";
        const pk = /\b(pk|primary key)\b/i.test(attrStr);
        const unique = /\bunique\b/i.test(attrStr);
        const notNull = /\bnot null\b/i.test(attrStr);
        const increment = /\bincrement\b/i.test(attrStr);
        const defMatch = attrStr.match(/default:\s*(?:`([^`]+)`|'([^']+)'|([^\s,\]]+))/i);
        const noteAttrMatch = attrStr.match(/note:\s*'([^']*)'/i);

        // Inline ref: ref: > users.id
        const inlineRef = attrStr.match(/ref:\s*(>|<>|-|<)\s*([^\s.,\]]+)\.([^\s,\]]+)/i);
        if (inlineRef) {
          pendingRefs.push({
            srcTable: namePart,
            srcCols: [colName],
            tgtTable: inlineRef[2],
            tgtCols: [inlineRef[3]],
            cardinality:
              inlineRef[1] === "-" ? "1:1" : inlineRef[1] === "<>" ? "n:m" : "1:n",
            onDelete: "NO ACTION",
            onUpdate: "NO ACTION",
          });
        }

        const existingCol = existing?.columns.find(
          (c) => c.name.toLowerCase() === colName.toLowerCase()
        );
        columns.push({
          id:
            existingCol?.id ??
            `col-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
          name: colName,
          type: baseType,
          length,
          precision,
          scale,
          nullable: pk ? false : !notNull,
          primaryKey: pk,
          unique,
          autoIncrement: increment,
          defaultValue: defMatch ? (defMatch[1] ?? defMatch[2] ?? defMatch[3] ?? "") : "",
          description: noteAttrMatch?.[1] ?? "",
        });
      }

      const tableId =
        existing?.id ?? `tbl-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
      tables.push({
        id: tableId,
        name: namePart,
        schema: schemaPart,
        description,
        color: existing?.color ?? COLORS[tables.length % COLORS.length],
        groupId: existing?.groupId ?? null,
        x: existing?.x ?? 80 + (tables.length % 4) * 320,
        y: existing?.y ?? 80 + Math.floor(tables.length / 4) * 260,
        columns,
        indexes: pendingIndexes.map((pi, idxNum) => ({
          id: `idx-${tableId}-${idxNum}`,
          name: pi.name,
          unique: pi.unique,
          columnIds: pi.colNames
            .map(
              (cn) => columns.find((c) => c.name.toLowerCase() === cn.toLowerCase())?.id
            )
            .filter((id): id is string => Boolean(id)),
        })),
        checkConstraints: existing?.checkConstraints ?? [],
      });
      continue;
    }

    // Standalone Ref
    const refMatch = line.match(
      /^Ref(?:\s+[^:]+)?:\s*([^.\s]+)\.(\([^)]+\)|[^\s]+)\s*(>|<>|-|<)\s*([^.\s]+)\.(\([^)]+\)|[^\s[]+)(?:\s*\[([^\]]+)\])?/i
    );
    if (refMatch) {
      const srcCols = refMatch[2]
        .replace(/[()]/g, "")
        .split(",")
        .map((s) => s.trim());
      const tgtCols = refMatch[5]
        .replace(/[()]/g, "")
        .split(",")
        .map((s) => s.trim());
      const sym = refMatch[3];
      const optStr = refMatch[6] ?? "";
      const delMatch = optStr.match(/delete:\s*([a-z ]+)/i);
      const updMatch = optStr.match(/update:\s*([a-z ]+)/i);

      pendingRefs.push({
        srcTable: sym === "<" ? refMatch[4] : refMatch[1],
        srcCols: sym === "<" ? tgtCols : srcCols,
        tgtTable: sym === "<" ? refMatch[1] : refMatch[4],
        tgtCols: sym === "<" ? srcCols : tgtCols,
        cardinality: sym === "-" ? "1:1" : sym === "<>" ? "n:m" : "1:n",
        onDelete: parseRefAction(delMatch?.[1]),
        onUpdate: parseRefAction(updMatch?.[1]),
      });
      continue;
    }

    // TableGroup
    const grpMatch = line.match(/^TableGroup\s+([^\s{]+)\s*\{$/i);
    if (grpMatch) {
      const grpId = `grp-${Date.now()}-${groups.length}`;
      const grp: TableGroup = {
        id: grpId,
        name: grpMatch[1],
        color: COLORS[groups.length % COLORS.length],
      };
      groups.push(grp);
      while (i < lines.length) {
        const inner = lines[i].trim();
        i++;
        if (inner === "}") break;
        const tbl = tables.find((t) => t.name.toLowerCase() === inner.toLowerCase());
        if (tbl) tbl.groupId = grpId;
      }
      continue;
    }

    errors.push(`Unrecognized DBML statement: ${line}`);
  }

  // Resolve relationships
  const tableByName = new Map(tables.map((t) => [t.name.toLowerCase(), t]));
  const relationships: RelationshipDef[] = [];

  for (let rIdx = 0; rIdx < pendingRefs.length; rIdx++) {
    const ref = pendingRefs[rIdx];
    const src = tableByName.get(ref.srcTable.toLowerCase());
    const tgt = tableByName.get(ref.tgtTable.toLowerCase());
    if (!src || !tgt) {
      errors.push(`Ref targets unknown table "${ref.srcTable}" or "${ref.tgtTable}".`);
      continue;
    }
    const srcColIds = ref.srcCols
      .map((cn) => src.columns.find((c) => c.name.toLowerCase() === cn.toLowerCase())?.id)
      .filter((id): id is string => Boolean(id));
    const tgtColIds = ref.tgtCols
      .map((cn) => tgt.columns.find((c) => c.name.toLowerCase() === cn.toLowerCase())?.id)
      .filter((id): id is string => Boolean(id));

    if (srcColIds.length === 0 || srcColIds.length !== tgtColIds.length) {
      errors.push(
        `Ref columns could not be resolved between "${src.name}" and "${tgt.name}".`
      );
      continue;
    }

    relationships.push({
      id: `rel-${Date.now()}-${rIdx}`,
      sourceTableId: src.id,
      sourceColumnIds: srcColIds,
      targetTableId: tgt.id,
      targetColumnIds: tgtColIds,
      cardinality: ref.cardinality,
      onDelete: ref.onDelete,
      onUpdate: ref.onUpdate,
    });
  }

  // Auto-layout only newly added tables that didn't exist before
  const finalTables = existingProject
    ? tables
    : autoLayoutTables(tables, relationships, "detailed");
  return { tables: finalTables, relationships, groups, errors };
}
