import { autoLayoutTables } from "./layout.ts";
import type {
  ColumnDef,
  ReferentialAction,
  RelationshipDef,
  TableColorKey,
  TableNode,
} from "./types.ts";

const COLORS: TableColorKey[] = ["lime", "orange", "lilac", "green", "pink", "neutral"];

export interface SqlImportResult {
  tables: TableNode[];
  relationships: RelationshipDef[];
  unsupportedStatements: string[];
  warnings: string[];
}

function stripSqlComments(sql: string): string {
  return sql.replace(/\/\*[\s\S]*?\*\//g, " ").replace(/--[^\n]*/g, " ");
}

function splitTopLevelCommas(body: string): string[] {
  const parts: string[] = [];
  let depth = 0;
  let inSingle = false;
  let inDouble = false;
  let start = 0;

  for (let i = 0; i < body.length; i++) {
    const ch = body[i];
    if (ch === "'" && !inDouble) inSingle = !inSingle;
    else if (ch === '"' && !inSingle) inDouble = !inDouble;
    else if (!inSingle && !inDouble) {
      if (ch === "(") depth++;
      else if (ch === ")") depth = Math.max(0, depth - 1);
      else if (ch === "," && depth === 0) {
        parts.push(body.slice(start, i).trim());
        start = i + 1;
      }
    }
  }
  const tail = body.slice(start).trim();
  if (tail) parts.push(tail);
  return parts;
}

function splitStatements(sql: string): string[] {
  const stmts: string[] = [];
  let inSingle = false;
  let inDouble = false;
  let start = 0;

  for (let i = 0; i < sql.length; i++) {
    const ch = sql[i];
    if (ch === "'" && !inDouble) inSingle = !inSingle;
    else if (ch === '"' && !inSingle) inDouble = !inDouble;
    else if (ch === ";" && !inSingle && !inDouble) {
      const s = sql.slice(start, i).trim();
      if (s) stmts.push(s);
      start = i + 1;
    }
  }
  const tail = sql.slice(start).trim();
  if (tail) stmts.push(tail);
  return stmts;
}

function unquoteIdent(ident: string): string {
  return ident.trim().replace(/^["`\[]|["`\]]$/g, "");
}

function parseRefAction(raw?: string): ReferentialAction {
  const up = (raw ?? "").trim().toUpperCase();
  if (up === "CASCADE") return "CASCADE";
  if (up === "SET NULL") return "SET NULL";
  if (up === "SET DEFAULT") return "SET DEFAULT";
  if (up === "RESTRICT") return "RESTRICT";
  return "NO ACTION";
}

export function importSqlDdl(rawSql: string): SqlImportResult {
  const cleaned = stripSqlComments(rawSql);
  const stmts = splitStatements(cleaned);

  const tables: TableNode[] = [];
  const pendingFks: {
    srcTable: string;
    srcCols: string[];
    tgtTable: string;
    tgtCols: string[];
    onDelete: ReferentialAction;
    onUpdate: ReferentialAction;
    name?: string;
  }[] = [];
  const unsupportedStatements: string[] = [];
  const warnings: string[] = [];

  for (const stmt of stmts) {
    const createTableMatch = stmt.match(
      /^CREATE\s+TABLE\s+(?:IF\s+NOT\s+EXISTS\s+)?([^\s(]+)\s*\(([\s\S]+)\)$/i
    );

    if (createTableMatch) {
      const rawTableName = createTableMatch[1];
      const nameParts = rawTableName.split(".").map(unquoteIdent);
      const schema = nameParts.length > 1 ? nameParts[0] : undefined;
      const tableName = nameParts[nameParts.length - 1];
      const body = createTableMatch[2];
      const items = splitTopLevelCommas(body);

      const columns: ColumnDef[] = [];
      const tableId = `tbl-${Date.now()}-${tables.length}`;
      const pkColNames: string[] = [];
      const uniqueColNames: string[] = [];

      for (const item of items) {
        const upper = item.toUpperCase();
        // Table-level constraints
        if (/^(CONSTRAINT\s+\S+\s+)?PRIMARY\s+KEY\s*\(([^)]+)\)/i.test(item)) {
          const m = item.match(/PRIMARY\s+KEY\s*\(([^)]+)\)/i);
          if (m) {
            pkColNames.push(...m[1].split(",").map(unquoteIdent));
          }
          continue;
        }
        if (/^(CONSTRAINT\s+\S+\s+)?UNIQUE\s*\(([^)]+)\)/i.test(item)) {
          const m = item.match(/UNIQUE\s*\(([^)]+)\)/i);
          if (m) {
            uniqueColNames.push(...m[1].split(",").map(unquoteIdent));
          }
          continue;
        }
        if (/^(CONSTRAINT\s+\S+\s+)?FOREIGN\s+KEY/i.test(item)) {
          const fkMatch = item.match(
            /^(?:CONSTRAINT\s+([^\s]+)\s+)?FOREIGN\s+KEY\s*\(([^)]+)\)\s*REFERENCES\s+([^\s(]+)\s*\(([^)]+)\)(.*)$/i
          );
          if (fkMatch) {
            const tail = fkMatch[5] ?? "";
            const delM = tail.match(
              /ON\s+DELETE\s+(CASCADE|SET\s+NULL|SET\s+DEFAULT|RESTRICT|NO\s+ACTION)/i
            );
            const updM = tail.match(
              /ON\s+UPDATE\s+(CASCADE|SET\s+NULL|SET\s+DEFAULT|RESTRICT|NO\s+ACTION)/i
            );
            pendingFks.push({
              name: fkMatch[1] ? unquoteIdent(fkMatch[1]) : undefined,
              srcTable: tableName,
              srcCols: fkMatch[2].split(",").map(unquoteIdent),
              tgtTable: unquoteIdent(fkMatch[3].split(".").pop() ?? fkMatch[3]),
              tgtCols: fkMatch[4].split(",").map(unquoteIdent),
              onDelete: parseRefAction(delM?.[1]),
              onUpdate: parseRefAction(updM?.[1]),
            });
          }
          continue;
        }
        if (upper.startsWith("CHECK")) {
          continue;
        }

        // Column definition: name type[(args)] [constraints...]
        const colMatch = item.match(
          /^([^\s]+)\s+([a-zA-Z0-9_]+(?:\s+precision)?(?:\s*\(\s*\d+(?:\s*,\s*\d+)?\s*\))?)([\s\S]*)$/i
        );
        if (!colMatch) {
          warnings.push(`Skipped unrecognized column item in "${tableName}": ${item}`);
          continue;
        }

        const colName = unquoteIdent(colMatch[1]);
        const rawType = colMatch[2].trim();
        const rest = colMatch[3] ?? "";

        const typeParam = rawType.match(/^([^(]+)\(\s*(\d+)(?:\s*,\s*(\d+))?\s*\)$/);
        const baseType = (typeParam ? typeParam[1] : rawType).trim().toLowerCase();
        const length = typeParam && !typeParam[3] ? Number(typeParam[2]) : undefined;
        const precision = typeParam && typeParam[3] ? Number(typeParam[2]) : undefined;
        const scale = typeParam && typeParam[3] ? Number(typeParam[3]) : undefined;

        const isPk = /\bPRIMARY\s+KEY\b/i.test(rest);
        const isNotNull = /\bNOT\s+NULL\b/i.test(rest) || isPk;
        const isUnique = /\bUNIQUE\b/i.test(rest);
        const isAutoInc =
          /\b(AUTO_INCREMENT|AUTOINCREMENT|IDENTITY\s*\(|GENERATED\s+(ALWAYS|BY\s+DEFAULT)\s+AS\s+IDENTITY)\b/i.test(
            rest
          ) || baseType.includes("serial");

        const defMatch = rest.match(/\bDEFAULT\s+('(?:[^']|'')*'|\([^)]+\)|[^\s,]+)/i);
        const inlineRefMatch = rest.match(/\bREFERENCES\s+([^\s(]+)\s*\(([^)]+)\)/i);
        if (inlineRefMatch) {
          pendingFks.push({
            srcTable: tableName,
            srcCols: [colName],
            tgtTable: unquoteIdent(
              inlineRefMatch[1].split(".").pop() ?? inlineRefMatch[1]
            ),
            tgtCols: [unquoteIdent(inlineRefMatch[2])],
            onDelete: "NO ACTION",
            onUpdate: "NO ACTION",
          });
        }

        columns.push({
          id: `col-${tableId}-${columns.length}`,
          name: colName,
          type: baseType,
          length,
          precision,
          scale,
          nullable: !isNotNull,
          primaryKey: isPk,
          unique: isUnique,
          autoIncrement: isAutoInc,
          defaultValue: defMatch ? defMatch[1] : "",
          description: "",
        });
      }

      for (const pkName of pkColNames) {
        const c = columns.find((col) => col.name.toLowerCase() === pkName.toLowerCase());
        if (c) {
          c.primaryKey = true;
          c.nullable = false;
        }
      }
      for (const uqName of uniqueColNames) {
        const c = columns.find((col) => col.name.toLowerCase() === uqName.toLowerCase());
        if (c) c.unique = true;
      }

      tables.push({
        id: tableId,
        name: tableName,
        schema,
        description: "",
        color: COLORS[tables.length % COLORS.length],
        groupId: null,
        x: 80 + (tables.length % 4) * 320,
        y: 80 + Math.floor(tables.length / 4) * 260,
        columns,
        indexes: [],
        checkConstraints: [],
      });
      continue;
    }

    // CREATE INDEX
    const idxMatch = stmt.match(
      /^CREATE\s+(UNIQUE\s+)?INDEX\s+(?:IF\s+NOT\s+EXISTS\s+)?([^\s]+)\s+ON\s+([^\s(]+)\s*\(([^)]+)\)/i
    );
    if (idxMatch) {
      const unique = Boolean(idxMatch[1]);
      const idxName = unquoteIdent(idxMatch[2]);
      const tblName = unquoteIdent(idxMatch[3].split(".").pop() ?? idxMatch[3]);
      const colNames = idxMatch[4].split(",").map(unquoteIdent);
      const tbl = tables.find((t) => t.name.toLowerCase() === tblName.toLowerCase());
      if (tbl) {
        const colIds = colNames
          .map(
            (cn) => tbl.columns.find((c) => c.name.toLowerCase() === cn.toLowerCase())?.id
          )
          .filter((id): id is string => Boolean(id));
        if (colIds.length > 0) {
          tbl.indexes.push({
            id: `idx-${tbl.id}-${tbl.indexes.length}`,
            name: idxName,
            columnIds: colIds,
            unique,
          });
        }
      }
      continue;
    }

    // ALTER TABLE ... ADD FOREIGN KEY
    const alterFkMatch = stmt.match(
      /^ALTER\s+TABLE\s+([^\s]+)\s+ADD\s+(?:CONSTRAINT\s+([^\s]+)\s+)?FOREIGN\s+KEY\s*\(([^)]+)\)\s*REFERENCES\s+([^\s(]+)\s*\(([^)]+)\)(.*)$/i
    );
    if (alterFkMatch) {
      const tail = alterFkMatch[6] ?? "";
      const delM = tail.match(
        /ON\s+DELETE\s+(CASCADE|SET\s+NULL|SET\s+DEFAULT|RESTRICT|NO\s+ACTION)/i
      );
      const updM = tail.match(
        /ON\s+UPDATE\s+(CASCADE|SET\s+NULL|SET\s+DEFAULT|RESTRICT|NO\s+ACTION)/i
      );
      pendingFks.push({
        name: alterFkMatch[2] ? unquoteIdent(alterFkMatch[2]) : undefined,
        srcTable: unquoteIdent(alterFkMatch[1].split(".").pop() ?? alterFkMatch[1]),
        srcCols: alterFkMatch[3].split(",").map(unquoteIdent),
        tgtTable: unquoteIdent(alterFkMatch[4].split(".").pop() ?? alterFkMatch[4]),
        tgtCols: alterFkMatch[5].split(",").map(unquoteIdent),
        onDelete: parseRefAction(delM?.[1]),
        onUpdate: parseRefAction(updM?.[1]),
      });
      continue;
    }

    unsupportedStatements.push(stmt.slice(0, 120));
  }

  const tableByName = new Map(tables.map((t) => [t.name.toLowerCase(), t]));
  const relationships: RelationshipDef[] = [];

  for (let i = 0; i < pendingFks.length; i++) {
    const fk = pendingFks[i];
    const src = tableByName.get(fk.srcTable.toLowerCase());
    const tgt = tableByName.get(fk.tgtTable.toLowerCase());
    if (!src || !tgt) {
      warnings.push(
        `Foreign key from "${fk.srcTable}" to "${fk.tgtTable}" could not be resolved.`
      );
      continue;
    }
    const srcIds = fk.srcCols
      .map((cn) => src.columns.find((c) => c.name.toLowerCase() === cn.toLowerCase())?.id)
      .filter((id): id is string => Boolean(id));
    const tgtIds = fk.tgtCols
      .map((cn) => tgt.columns.find((c) => c.name.toLowerCase() === cn.toLowerCase())?.id)
      .filter((id): id is string => Boolean(id));

    if (srcIds.length === 0 || srcIds.length !== tgtIds.length) {
      warnings.push(`Foreign key columns on "${src.name}" could not be resolved.`);
      continue;
    }

    relationships.push({
      id: `rel-${Date.now()}-${i}`,
      name: fk.name,
      sourceTableId: src.id,
      sourceColumnIds: srcIds,
      targetTableId: tgt.id,
      targetColumnIds: tgtIds,
      cardinality: "1:n",
      onDelete: fk.onDelete,
      onUpdate: fk.onUpdate,
    });
  }

  return {
    tables: autoLayoutTables(tables, relationships, "detailed"),
    relationships,
    unsupportedStatements,
    warnings,
  };
}
