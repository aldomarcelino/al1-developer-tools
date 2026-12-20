import type {
  ColumnDef,
  DatabaseDialect,
  ReferentialAction,
  SchemaProject,
} from "./types.ts";

export interface DialectSpec {
  id: DatabaseDialect;
  label: string;
  quoteChar: [string, string];
  commonTypes: string[];
  allTypes: string[];
  supportsSchemas: boolean;
  supportsCheckConstraints: boolean;
  supportedReferentialActions: ReferentialAction[];
  autoIncrementKeyword: string;
  defaultNowExpression: string;
  defaultUuidExpression: string;
}

export const DIALECTS: Record<DatabaseDialect, DialectSpec> = {
  postgresql: {
    id: "postgresql",
    label: "PostgreSQL",
    quoteChar: ['"', '"'],
    commonTypes: [
      "bigint",
      "integer",
      "smallint",
      "varchar",
      "text",
      "boolean",
      "uuid",
      "timestamptz",
      "timestamp",
      "date",
      "numeric",
      "jsonb",
    ],
    allTypes: [
      "bigint",
      "integer",
      "smallint",
      "serial",
      "bigserial",
      "varchar",
      "char",
      "text",
      "boolean",
      "uuid",
      "timestamptz",
      "timestamp",
      "date",
      "time",
      "numeric",
      "decimal",
      "real",
      "double precision",
      "json",
      "jsonb",
      "bytea",
      "inet",
    ],
    supportsSchemas: true,
    supportsCheckConstraints: true,
    supportedReferentialActions: [
      "CASCADE",
      "SET NULL",
      "SET DEFAULT",
      "RESTRICT",
      "NO ACTION",
    ],
    autoIncrementKeyword: "GENERATED ALWAYS AS IDENTITY",
    defaultNowExpression: "now()",
    defaultUuidExpression: "gen_random_uuid()",
  },
  mysql: {
    id: "mysql",
    label: "MySQL",
    quoteChar: ["`", "`"],
    commonTypes: [
      "bigint",
      "int",
      "smallint",
      "varchar",
      "text",
      "tinyint(1)",
      "boolean",
      "char(36)",
      "datetime",
      "timestamp",
      "date",
      "decimal",
      "json",
    ],
    allTypes: [
      "bigint",
      "int",
      "mediumint",
      "smallint",
      "tinyint",
      "tinyint(1)",
      "varchar",
      "char",
      "char(36)",
      "text",
      "mediumtext",
      "longtext",
      "boolean",
      "datetime",
      "timestamp",
      "date",
      "time",
      "decimal",
      "float",
      "double",
      "json",
      "blob",
      "enum",
    ],
    supportsSchemas: false,
    supportsCheckConstraints: true,
    supportedReferentialActions: ["CASCADE", "SET NULL", "RESTRICT", "NO ACTION"],
    autoIncrementKeyword: "AUTO_INCREMENT",
    defaultNowExpression: "CURRENT_TIMESTAMP",
    defaultUuidExpression: "(UUID())",
  },
  sqlite: {
    id: "sqlite",
    label: "SQLite",
    quoteChar: ['"', '"'],
    commonTypes: ["integer", "text", "real", "blob", "numeric"],
    allTypes: ["integer", "text", "real", "blob", "numeric", "boolean", "datetime"],
    supportsSchemas: false,
    supportsCheckConstraints: true,
    supportedReferentialActions: [
      "CASCADE",
      "SET NULL",
      "SET DEFAULT",
      "RESTRICT",
      "NO ACTION",
    ],
    autoIncrementKeyword: "AUTOINCREMENT",
    defaultNowExpression: "CURRENT_TIMESTAMP",
    defaultUuidExpression: "",
  },
  mssql: {
    id: "mssql",
    label: "SQL Server",
    quoteChar: ["[", "]"],
    commonTypes: [
      "bigint",
      "int",
      "smallint",
      "nvarchar",
      "varchar",
      "bit",
      "uniqueidentifier",
      "datetime2",
      "date",
      "decimal",
    ],
    allTypes: [
      "bigint",
      "int",
      "smallint",
      "tinyint",
      "nvarchar",
      "varchar",
      "nchar",
      "char",
      "text",
      "bit",
      "uniqueidentifier",
      "datetime2",
      "datetimeoffset",
      "datetime",
      "date",
      "time",
      "decimal",
      "numeric",
      "float",
      "varbinary",
    ],
    supportsSchemas: true,
    supportsCheckConstraints: true,
    supportedReferentialActions: ["CASCADE", "SET NULL", "SET DEFAULT", "NO ACTION"],
    autoIncrementKeyword: "IDENTITY(1,1)",
    defaultNowExpression: "SYSUTCDATETIME()",
    defaultUuidExpression: "NEWID()",
  },
};

export function quoteIdentifier(name: string, dialect: DatabaseDialect): string {
  const [open, close] = DIALECTS[dialect].quoteChar;
  const escaped =
    open === "[" ? name.replace(/\]/g, "]]") : name.replaceAll(open, `${open}${open}`);
  return `${open}${escaped}${close}`;
}

export function normalizeBaseType(type: string): string {
  return type
    .trim()
    .toLowerCase()
    .replace(/\(.*\)$/, "")
    .trim();
}

export function isTypeSupportedInDialect(
  type: string,
  dialect: DatabaseDialect
): boolean {
  const clean = type.trim().toLowerCase();
  if (!clean) return false;
  const base = normalizeBaseType(clean);
  const spec = DIALECTS[dialect];
  return spec.allTypes.some((t) => t === clean || normalizeBaseType(t) === base);
}

export function formatColumnTypeSql(col: ColumnDef, dialect: DatabaseDialect): string {
  const base = col.type.trim();
  if (!base) return dialect === "sqlite" ? "text" : "varchar(255)";
  const lower = base.toLowerCase();

  if (
    lower === "varchar" ||
    lower === "nvarchar" ||
    lower === "char" ||
    lower === "nchar"
  ) {
    const len = col.length && col.length > 0 ? col.length : 255;
    return `${base}(${len})`;
  }
  if (lower === "decimal" || lower === "numeric") {
    if (col.precision && col.precision > 0) {
      return col.scale !== null && col.scale !== undefined
        ? `${base}(${col.precision}, ${col.scale})`
        : `${base}(${col.precision})`;
    }
  }
  return base;
}

export function checkDialectCompatibility(
  project: SchemaProject,
  targetDialect: DatabaseDialect
): string[] {
  const warnings: string[] = [];
  const spec = DIALECTS[targetDialect];

  for (const table of project.tables) {
    if (table.schema && !spec.supportsSchemas) {
      warnings.push(
        `Table "${table.name}" uses schema "${table.schema}", which ${spec.label} ignores.`
      );
    }
    for (const col of table.columns) {
      if (!isTypeSupportedInDialect(col.type, targetDialect)) {
        warnings.push(
          `Column "${table.name}.${col.name}" has type "${col.type}", which is not native in ${spec.label}.`
        );
      }
      if (
        col.autoIncrement &&
        targetDialect === "sqlite" &&
        normalizeBaseType(col.type) !== "integer"
      ) {
        warnings.push(
          `SQLite AUTOINCREMENT on "${table.name}.${col.name}" requires INTEGER PRIMARY KEY.`
        );
      }
    }
  }

  for (const rel of project.relationships) {
    if (!spec.supportedReferentialActions.includes(rel.onDelete)) {
      warnings.push(
        `Relationship ON DELETE ${rel.onDelete} is not supported in ${spec.label}.`
      );
    }
    if (!spec.supportedReferentialActions.includes(rel.onUpdate)) {
      warnings.push(
        `Relationship ON UPDATE ${rel.onUpdate} is not supported in ${spec.label}.`
      );
    }
  }

  return warnings;
}
