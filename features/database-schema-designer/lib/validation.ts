import { DIALECTS, isTypeSupportedInDialect, normalizeBaseType } from "./dialects.ts";
import type { SchemaProject, TableNode, ValidationIssue } from "./types.ts";

function areTypesFkCompatible(typeA: string, typeB: string): boolean {
  const a = normalizeBaseType(typeA);
  const b = normalizeBaseType(typeB);
  if (a === b) return true;
  // Treat serial/integer families as compatible
  const int32 = new Set(["int", "integer", "serial"]);
  const int64 = new Set(["bigint", "bigserial"]);
  if (int32.has(a) && int32.has(b)) return true;
  if (int64.has(a) && int64.has(b)) return true;
  if ((a === "varchar" && b === "text") || (a === "text" && b === "varchar")) return true;
  return false;
}

export function validateSchema(project: SchemaProject): ValidationIssue[] {
  const issues: ValidationIssue[] = [];
  const dialectSpec = DIALECTS[project.dialect];
  const tableMap = new Map<string, TableNode>();
  const seenTableKeys = new Set<string>();

  for (const table of project.tables) {
    tableMap.set(table.id, table);
    const nsKey = `${(table.schema ?? "").toLowerCase()}.${table.name.trim().toLowerCase()}`;
    if (!table.name.trim()) {
      issues.push({
        id: `err-empty-table-${table.id}`,
        severity: "error",
        code: "EMPTY_TABLE_NAME",
        message: "A table has an empty name.",
        tableId: table.id,
      });
    } else if (seenTableKeys.has(nsKey)) {
      issues.push({
        id: `err-dup-table-${table.id}`,
        severity: "error",
        code: "DUPLICATE_TABLE",
        message: `Duplicate table name "${table.name}" in the same namespace.`,
        tableId: table.id,
      });
    } else {
      seenTableKeys.add(nsKey);
    }

    const seenCols = new Set<string>();
    let hasPk = false;

    for (const col of table.columns) {
      const colKey = col.name.trim().toLowerCase();
      if (!colKey) {
        issues.push({
          id: `err-empty-col-${col.id}`,
          severity: "error",
          code: "EMPTY_COLUMN_NAME",
          message: `Table "${table.name}" has a column with an empty name.`,
          tableId: table.id,
          columnId: col.id,
        });
      } else if (seenCols.has(colKey)) {
        issues.push({
          id: `err-dup-col-${col.id}`,
          severity: "error",
          code: "DUPLICATE_COLUMN",
          message: `Duplicate column "${col.name}" in table "${table.name}".`,
          tableId: table.id,
          columnId: col.id,
        });
      } else {
        seenCols.add(colKey);
      }

      if (!isTypeSupportedInDialect(col.type, project.dialect)) {
        issues.push({
          id: `err-type-${col.id}`,
          severity: "error",
          code: "UNSUPPORTED_TYPE",
          message: `Column "${table.name}.${col.name}" uses type "${col.type}", which is not valid in ${dialectSpec.label}.`,
          tableId: table.id,
          columnId: col.id,
        });
      }

      if (col.primaryKey) {
        hasPk = true;
        if (col.nullable) {
          issues.push({
            id: `err-pk-null-${col.id}`,
            severity: "error",
            code: "NULLABLE_PRIMARY_KEY",
            message: `Primary key column "${table.name}.${col.name}" should be NOT NULL.`,
            beginnerTip:
              "Primary keys uniquely identify each row and cannot contain NULL values.",
            tableId: table.id,
            columnId: col.id,
          });
        }
      }
    }

    if (!hasPk) {
      issues.push({
        id: `warn-no-pk-${table.id}`,
        severity: "warning",
        code: "MISSING_PRIMARY_KEY",
        message: `Table "${table.name}" has no primary key.`,
        beginnerTip:
          "Every relational table should have a primary key (like an 'id' column) so rows can be uniquely referenced.",
        tableId: table.id,
        quickFixLabel: "Add id Primary Key",
        quickFixType: "add-pk",
      });
    }

    if (table.columns.length > 25) {
      issues.push({
        id: `warn-wide-table-${table.id}`,
        severity: "warning",
        code: "WIDE_TABLE",
        message: `Table "${table.name}" has ${table.columns.length} columns; consider normalizing into related tables.`,
        beginnerTip:
          "Splitting large tables into smaller focused entities reduces redundancy (3NF).",
        tableId: table.id,
      });
    }

    // Validate indexes
    const colIds = new Set(table.columns.map((c) => c.id));
    for (const idx of table.indexes) {
      if (idx.columnIds.length === 0 || idx.columnIds.some((id) => !colIds.has(id))) {
        issues.push({
          id: `err-idx-${idx.id}`,
          severity: "error",
          code: "INVALID_INDEX_REF",
          message: `Index "${idx.name}" on "${table.name}" references a missing column.`,
          tableId: table.id,
        });
      }
    }
  }

  // Validate relationships
  const connectedTables = new Set<string>();
  const adjacency = new Map<string, Set<string>>();

  for (const rel of project.relationships) {
    const srcTable = tableMap.get(rel.sourceTableId);
    const tgtTable = tableMap.get(rel.targetTableId);

    if (!srcTable || !tgtTable) {
      issues.push({
        id: `err-rel-missing-${rel.id}`,
        severity: "error",
        code: "MISSING_FK_TARGET",
        message: "A relationship references a deleted or missing table.",
        relationshipId: rel.id,
      });
      continue;
    }

    connectedTables.add(srcTable.id);
    connectedTables.add(tgtTable.id);
    if (!adjacency.has(srcTable.id)) adjacency.set(srcTable.id, new Set());
    if (srcTable.id !== tgtTable.id) adjacency.get(srcTable.id)!.add(tgtTable.id);

    if (
      rel.sourceColumnIds.length === 0 ||
      rel.sourceColumnIds.length !== rel.targetColumnIds.length
    ) {
      issues.push({
        id: `err-rel-cols-${rel.id}`,
        severity: "error",
        code: "INVALID_FK_COLUMNS",
        message: `Relationship from "${srcTable.name}" to "${tgtTable.name}" has mismatched column counts.`,
        relationshipId: rel.id,
      });
      continue;
    }

    for (let i = 0; i < rel.sourceColumnIds.length; i++) {
      const srcCol = srcTable.columns.find((c) => c.id === rel.sourceColumnIds[i]);
      const tgtCol = tgtTable.columns.find((c) => c.id === rel.targetColumnIds[i]);
      if (!srcCol || !tgtCol) {
        issues.push({
          id: `err-rel-col-missing-${rel.id}-${i}`,
          severity: "error",
          code: "MISSING_FK_COLUMN",
          message: `Relationship between "${srcTable.name}" and "${tgtTable.name}" references a missing column.`,
          relationshipId: rel.id,
        });
        continue;
      }

      if (!areTypesFkCompatible(srcCol.type, tgtCol.type)) {
        issues.push({
          id: `err-rel-type-${rel.id}-${i}`,
          severity: "error",
          code: "INCOMPATIBLE_FK_TYPE",
          message: `Foreign key "${srcTable.name}.${srcCol.name}" (${srcCol.type}) is incompatible with "${tgtTable.name}.${tgtCol.name}" (${tgtCol.type}).`,
          beginnerTip:
            "A foreign key column must match the data type of the primary/unique key it points to.",
          tableId: srcTable.id,
          columnId: srcCol.id,
          relationshipId: rel.id,
        });
      }

      // Check if FK column has an index (PostgreSQL doesn't auto-index FKs)
      const isIndexed =
        srcCol.primaryKey ||
        srcCol.unique ||
        srcTable.indexes.some((idx) => idx.columnIds[0] === srcCol.id);
      if (!isIndexed && project.dialect === "postgresql") {
        issues.push({
          id: `warn-fk-idx-${rel.id}-${srcCol.id}`,
          severity: "warning",
          code: "UNINDEXED_FOREIGN_KEY",
          message: `Foreign key "${srcTable.name}.${srcCol.name}" has no index.`,
          beginnerTip:
            "Indexing foreign key columns speeds up JOIN queries and parent row deletions.",
          tableId: srcTable.id,
          columnId: srcCol.id,
          quickFixLabel: "Add FK Index",
          quickFixType: "add-fk-index",
        });
      }
    }

    if (!dialectSpec.supportedReferentialActions.includes(rel.onDelete)) {
      issues.push({
        id: `err-rel-ondelete-${rel.id}`,
        severity: "error",
        code: "INVALID_REFERENTIAL_ACTION",
        message: `ON DELETE ${rel.onDelete} is not supported in ${dialectSpec.label}.`,
        relationshipId: rel.id,
      });
    }
  }

  // Isolated tables (info/warning only when > 1 table exists)
  if (project.tables.length > 1) {
    for (const table of project.tables) {
      if (!connectedTables.has(table.id)) {
        issues.push({
          id: `info-isolated-${table.id}`,
          severity: "info",
          code: "ISOLATED_TABLE",
          message: `Table "${table.name}" has no relationships to other tables.`,
          tableId: table.id,
        });
      }
    }
  }

  // Detect circular FK dependencies
  const visited = new Set<string>();
  const stack = new Set<string>();
  const hasCycle = (id: string): boolean => {
    if (stack.has(id)) return true;
    if (visited.has(id)) return false;
    visited.add(id);
    stack.add(id);
    for (const next of adjacency.get(id) ?? []) {
      if (hasCycle(next)) return true;
    }
    stack.delete(id);
    return false;
  };
  for (const t of project.tables) {
    if (hasCycle(t.id)) {
      issues.push({
        id: "warn-circular-fk",
        severity: "warning",
        code: "CIRCULAR_DEPENDENCY",
        message:
          "Schema contains circular foreign key dependencies; SQL export will emit deferred ALTER TABLE constraints.",
      });
      break;
    }
  }

  return issues;
}
