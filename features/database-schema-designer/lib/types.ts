export type DatabaseDialect = "postgresql" | "mysql" | "sqlite" | "mssql";

export type DisplayMode = "detailed" | "compact" | "overview";
export type WorkspaceMode = "design" | "code" | "split";

export type Cardinality = "1:1" | "1:n" | "n:m";
export type ReferentialAction =
  "CASCADE" | "SET NULL" | "SET DEFAULT" | "RESTRICT" | "NO ACTION";

export type TableColorKey = "lime" | "orange" | "lilac" | "green" | "pink" | "neutral";

export interface ColumnDef {
  id: string;
  name: string;
  type: string;
  length?: number | null;
  precision?: number | null;
  scale?: number | null;
  nullable: boolean;
  primaryKey: boolean;
  unique: boolean;
  autoIncrement: boolean;
  defaultValue: string;
  description: string;
}

export interface IndexDef {
  id: string;
  name: string;
  columnIds: string[];
  unique: boolean;
}

export interface TableNode {
  id: string;
  name: string;
  schema?: string;
  description: string;
  color: TableColorKey;
  groupId?: string | null;
  x: number;
  y: number;
  columns: ColumnDef[];
  indexes: IndexDef[];
  checkConstraints: string[];
}

export interface RelationshipDef {
  id: string;
  name?: string;
  sourceTableId: string;
  sourceColumnIds: string[];
  targetTableId: string;
  targetColumnIds: string[];
  cardinality: Cardinality;
  onDelete: ReferentialAction;
  onUpdate: ReferentialAction;
}

export interface TableGroup {
  id: string;
  name: string;
  color: TableColorKey;
}

export interface ViewportState {
  x: number;
  y: number;
  zoom: number;
}

export interface SchemaProject {
  version: 1;
  id: string;
  name: string;
  dialect: DatabaseDialect;
  updatedAt: number;
  tables: TableNode[];
  relationships: RelationshipDef[];
  groups: TableGroup[];
  viewport: ViewportState;
  displayMode: DisplayMode;
}

export type ValidationSeverity = "error" | "warning" | "info";

export interface ValidationIssue {
  id: string;
  severity: ValidationSeverity;
  code: string;
  message: string;
  beginnerTip?: string;
  tableId?: string;
  columnId?: string;
  relationshipId?: string;
  quickFixLabel?: string;
  quickFixType?: "add-pk" | "add-fk-index";
}

export interface SqlExportOptions {
  includeComments: boolean;
  includeIndexes: boolean;
  includeForeignKeys: boolean;
  includeDropStatements: boolean;
  formatSql: boolean;
}
