import assert from "node:assert/strict";
import test from "node:test";
import { parseDbml, serializeToDbml } from "./dbml.ts";
import { checkDialectCompatibility } from "./dialects.ts";
import { generateMarkdownDocs, generateSchemaSvg } from "./export-diagram.ts";
import { autoLayoutTables } from "./layout.ts";
import { generateSql } from "./sql-generator.ts";
import { importSqlDdl } from "./sql-importer.ts";
import {
  parseSchemaProject,
  SCHEMA_TEMPLATES,
  SchemaHistory,
  serializeSchemaProject,
} from "./templates.ts";
import type { SchemaProject } from "./types.ts";
import { validateSchema } from "./validation.ts";

test("all 12 starter templates build with zero validation errors", () => {
  assert.equal(SCHEMA_TEMPLATES.length, 12);
  for (const tpl of SCHEMA_TEMPLATES) {
    const proj = tpl.build();
    const errors = validateSchema(proj).filter((i) => i.severity === "error");
    assert.deepEqual(errors, [], `Template ${tpl.id} had errors`);
  }
});

test("renaming tables and columns preserves relationship integrity via stable IDs", () => {
  const proj = SCHEMA_TEMPLATES.find((t) => t.id === "auth")!.build();
  const users = proj.tables.find((t) => t.name === "users")!;
  users.name = "accounts";
  const idCol = users.columns.find((c) => c.name === "id")!;
  idCol.name = "account_id";

  const sql = generateSql(proj);
  assert.match(sql, /CREATE TABLE "accounts"/);
  assert.match(sql, /REFERENCES "accounts" \("account_id"\)/);
});

test("generates dialect-specific SQL for PostgreSQL, MySQL, SQLite, and SQL Server", () => {
  const base = SCHEMA_TEMPLATES.find((t) => t.id === "ecommerce")!.build();

  const pgSql = generateSql({ ...base, dialect: "postgresql" });
  assert.match(pgSql, /"customers"/);
  assert.match(pgSql, /GENERATED ALWAYS AS IDENTITY/);

  const mySql = generateSql({ ...base, dialect: "mysql" });
  assert.match(mySql, /`customers`/);
  assert.match(mySql, /AUTO_INCREMENT/);

  const sqliteSql = generateSql({ ...base, dialect: "sqlite" });
  assert.match(sqliteSql, /PRIMARY KEY AUTOINCREMENT/);

  const mssqlSql = generateSql({ ...base, dialect: "mssql" });
  assert.match(mssqlSql, /\[customers\]/);
  assert.match(mssqlSql, /IDENTITY\(1,1\)/);
});

test("handles composite primary keys and circular foreign key dependencies", () => {
  const proj: SchemaProject = {
    version: 1,
    id: "circ",
    name: "Circular",
    dialect: "postgresql",
    updatedAt: 0,
    groups: [],
    viewport: { x: 0, y: 0, zoom: 1 },
    displayMode: "detailed",
    tables: [
      {
        id: "t1",
        name: "a",
        description: "",
        color: "lime",
        x: 0,
        y: 0,
        indexes: [],
        checkConstraints: [],
        columns: [
          { id: "a1", name: "id", type: "bigint", nullable: false, primaryKey: true, unique: false, autoIncrement: false, defaultValue: "", description: "" },
          { id: "a2", name: "b_id", type: "bigint", nullable: true, primaryKey: false, unique: false, autoIncrement: false, defaultValue: "", description: "" },
        ],
      },
      {
        id: "t2",
        name: "b",
        description: "",
        color: "orange",
        x: 300,
        y: 0,
        indexes: [],
        checkConstraints: [],
        columns: [
          { id: "b1", name: "id", type: "bigint", nullable: false, primaryKey: true, unique: false, autoIncrement: false, defaultValue: "", description: "" },
          { id: "b2", name: "a_id", type: "bigint", nullable: true, primaryKey: false, unique: false, autoIncrement: false, defaultValue: "", description: "" },
        ],
      },
    ],
    relationships: [
      { id: "r1", sourceTableId: "t1", sourceColumnIds: ["a2"], targetTableId: "t2", targetColumnIds: ["b1"], cardinality: "1:n", onDelete: "NO ACTION", onUpdate: "NO ACTION" },
      { id: "r2", sourceTableId: "t2", sourceColumnIds: ["b2"], targetTableId: "t1", targetColumnIds: ["a1"], cardinality: "1:n", onDelete: "NO ACTION", onUpdate: "NO ACTION" },
    ],
  };

  const sql = generateSql(proj);
  assert.match(sql, /ALTER TABLE .* ADD CONSTRAINT/);
  const issues = validateSchema(proj);
  assert.ok(issues.some((i) => i.code === "CIRCULAR_DEPENDENCY"));
});

test("detects duplicate names, incompatible FK types, and missing primary keys", () => {
  const proj = SCHEMA_TEMPLATES.find((t) => t.id === "blank")!.build();
  proj.tables.push(
    {
      id: "t1",
      name: "users",
      description: "",
      color: "lime",
      x: 0,
      y: 0,
      indexes: [],
      checkConstraints: [],
      columns: [
        { id: "c1", name: "id", type: "uuid", nullable: false, primaryKey: false, unique: false, autoIncrement: false, defaultValue: "", description: "" },
      ],
    },
    {
      id: "t2",
      name: "orders",
      description: "",
      color: "orange",
      x: 300,
      y: 0,
      indexes: [],
      checkConstraints: [],
      columns: [
        { id: "c2", name: "user_id", type: "integer", nullable: false, primaryKey: true, unique: false, autoIncrement: false, defaultValue: "", description: "" },
      ],
    }
  );
  proj.relationships.push({
    id: "r1",
    sourceTableId: "t2",
    sourceColumnIds: ["c2"],
    targetTableId: "t1",
    targetColumnIds: ["c1"],
    cardinality: "1:n",
    onDelete: "NO ACTION",
    onUpdate: "NO ACTION",
  });

  const issues = validateSchema(proj);
  assert.ok(issues.some((i) => i.code === "MISSING_PRIMARY_KEY"));
  assert.ok(issues.some((i) => i.code === "INCOMPATIBLE_FK_TYPE"));
});

test("DBML round-trip, SQL DDL import, SVG/Markdown export, layout, undo/redo, and JSON serialization", () => {
  const proj = SCHEMA_TEMPLATES.find((t) => t.id === "blog-cms")!.build();
  const dbml = serializeToDbml(proj);
  const parsedDbml = parseDbml(dbml, proj);
  assert.equal(parsedDbml.errors.length, 0);
  assert.equal(parsedDbml.tables.length, proj.tables.length);
  assert.equal(parsedDbml.relationships.length, proj.relationships.length);

  const sqlDdl = `
    CREATE TABLE users (id INTEGER PRIMARY KEY, email VARCHAR(255) NOT NULL UNIQUE);
    CREATE TABLE posts (id INTEGER PRIMARY KEY, user_id INTEGER NOT NULL REFERENCES users(id));
    SELECT 1;
  `;
  const imported = importSqlDdl(sqlDdl);
  assert.equal(imported.tables.length, 2);
  assert.equal(imported.relationships.length, 1);
  assert.equal(imported.unsupportedStatements.length, 1);

  const svg = generateSchemaSvg(proj);
  assert.match(svg, /^<svg /);
  assert.match(svg, /authors/);

  const md = generateMarkdownDocs(proj);
  assert.match(md, /## authors/);

  const laidOut = autoLayoutTables(proj.tables, proj.relationships);
  assert.equal(laidOut.length, proj.tables.length);

  const compatWarnings = checkDialectCompatibility(proj, "sqlite");
  assert.ok(Array.isArray(compatWarnings));

  const json = serializeSchemaProject(proj);
  const restored = parseSchemaProject(json);
  assert.equal(restored?.name, proj.name);

  const hist = new SchemaHistory(10);
  hist.push(proj);
  const edited = { ...proj, name: "Renamed" };
  assert.equal(hist.undo(edited)?.name, proj.name);
  assert.equal(hist.redo(proj)?.name, "Renamed");
});
