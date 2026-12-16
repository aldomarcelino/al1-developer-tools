"use client";

import { useToolFile, stageToolFile, type StagedToolFile } from "@/hooks/use-tool-file";
import React, {
  type ReactNode,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import {
  ArrowLeft,
  Undo2,
  Redo2,
  Upload,
  Download,
  Network,
  AlertTriangle,
  CheckCircle2,
  Maximize,
  Minimize,
  Keyboard,
  Grid,
  LayoutTemplate,
  PanelLeftOpen,
  PanelRightOpen,
} from "lucide-react";
import { ActionButton } from "@/components/ui/action-button";
import { Alert } from "@/components/ui/alert";
import { CustomSelect } from "@/components/ui/custom-select";
import { SegmentedTabs } from "@/components/ui/segmented-tabs";
import { Snackbar } from "@/components/ui/snackbar";
import { TextField } from "@/components/ui/text-field";
import { useSnackbar } from "@/hooks/use-snackbar";
import { trackToolUsed } from "@/lib/browser/analytics";
import { useI18n } from "@/lib/i18n/context";
import { checkDialectCompatibility } from "../lib/dialects";
import { autoLayoutTables, fitViewportToTables, snapToGrid } from "../lib/layout";
import {
  parseSchemaProject,
  SCHEMA_TEMPLATES,
  SchemaHistory,
  serializeSchemaProject,
} from "../lib/templates";
import type {
  ColumnDef,
  DatabaseDialect,
  RelationshipDef,
  SchemaProject,
  TableColorKey,
  TableNode,
  ValidationIssue,
  WorkspaceMode,
} from "../lib/types";
import { validateSchema } from "../lib/validation";
import { CodePanel } from "./code-panel";
import { ErdCanvas } from "./erd-canvas";
import { InitialScreen } from "./initial-screen";
import {
  ExportModal,
  ImportModal,
  ShortcutsModal,
  TemplatesModal,
  ValidationModal,
} from "./modals";
import { PropertiesInspector } from "./properties-inspector";
import { SchemaExplorer } from "./schema-explorer";
import s from "../styles.module.css";

const STORAGE_KEY = "ramupod_db_schema_designer_v1";
const COLORS: TableColorKey[] = ["lime", "orange", "lilac", "green", "pink"];

interface SchemaDesignerWorkspaceProps {
  toolContext?: ReactNode;
}

export function SchemaDesignerWorkspace({ toolContext }: SchemaDesignerWorkspaceProps) {
  const { t } = useI18n();
  const copy = t.databaseSchemaDesigner.workspace;
  const [entered, setEntered] = useState(false);
  const [project, setProject] = useState<SchemaProject>(() =>
    SCHEMA_TEMPLATES[0].build()
  );
  const [hasSavedProject, setHasSavedProject] = useState(false);
  const [workspaceMode, setWorkspaceMode] = useState<WorkspaceMode>("design");
  const [showLeft, setShowLeft] = useState(true);
  const [showRight, setShowRight] = useState(true);
  const [snapEnabled, setSnapEnabled] = useState(true);
  const [learningMode, setLearningMode] = useState(false);
  const [showOnboarding, setShowOnboarding] = useState(true);
  const [isBrowserFullscreen, setIsBrowserFullscreen] = useState(false);

  const [selectedTableIds, setSelectedTableIds] = useState<string[]>([]);
  const [selectedColumnId, setSelectedColumnId] = useState<string | null>(null);
  const [selectedRelId, setSelectedRelId] = useState<string | null>(null);

  const [templatesOpen, setTemplatesOpen] = useState(false);
  const [importOpen, setImportOpen] = useState(false);
  const [stagedFile, setStagedFile] = useState<StagedToolFile>();
  useToolFile("database-schema-designer", (file) => {
    setStagedFile(stageToolFile(file));
    setImportOpen(true);
  });

  const [exportOpen, setExportOpen] = useState(false);
  const [validationOpen, setValidationOpen] = useState(false);
  const [shortcutsOpen, setShortcutsOpen] = useState(false);

  const [canUndo, setCanUndo] = useState(false);
  const [canRedo, setCanRedo] = useState(false);
  const historyRef = useRef(new SchemaHistory(50));
  const { snackbar, showSnackbar, dismissSnackbar } = useSnackbar();

  useEffect(() => {
    if (window.matchMedia("(max-width: 960px)").matches) {
      setShowLeft(false);
      setShowRight(false);
    }
  }, []);

  useEffect(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEY);
      if (saved && parseSchemaProject(saved)) {
        setHasSavedProject(true);
      }
    } catch {
      // Ignore storage errors
    }
  }, []);

  // Sync browser fullscreen state
  useEffect(() => {
    const onFsChange = () => setIsBrowserFullscreen(Boolean(document.fullscreenElement));
    document.addEventListener("fullscreenchange", onFsChange);
    return () => document.removeEventListener("fullscreenchange", onFsChange);
  }, []);

  const toggleBrowserFullscreen = useCallback(async () => {
    try {
      if (document.fullscreenElement) {
        await document.exitFullscreen();
      } else {
        await document.documentElement.requestFullscreen();
      }
    } catch {
      // Fullscreen API unavailable or blocked
    }
  }, []);

  // Auto-save whenever entered & project changes
  useEffect(() => {
    if (!entered) return;
    try {
      localStorage.setItem(STORAGE_KEY, serializeSchemaProject(project));
      setHasSavedProject(true);
    } catch {
      // Ignore quota errors
    }
  }, [entered, project]);

  const updateProject = useCallback(
    (updater: (prev: SchemaProject) => SchemaProject, recordHistory = true) => {
      setProject((prev) => {
        if (recordHistory) {
          historyRef.current.push(prev);
        }
        return { ...updater(prev), updatedAt: Date.now() };
      });
      if (recordHistory) {
        setCanUndo(true);
        setCanRedo(false);
      }
    },
    []
  );

  const handleUndo = useCallback(() => {
    setProject((curr) => {
      const prev = historyRef.current.undo(curr);
      setCanUndo(historyRef.current.canUndo());
      setCanRedo(historyRef.current.canRedo());
      return prev ?? curr;
    });
  }, []);

  const handleRedo = useCallback(() => {
    setProject((curr) => {
      const next = historyRef.current.redo(curr);
      setCanUndo(historyRef.current.canUndo());
      setCanRedo(historyRef.current.canRedo());
      return next ?? curr;
    });
  }, []);

  const issues = useMemo(() => validateSchema(project), [project]);
  const errorCount = issues.filter((i) => i.severity === "error").length;
  const warningCount = issues.filter((i) => i.severity === "warning").length;

  const selectedTable = useMemo(
    () =>
      selectedTableIds.length > 0
        ? (project.tables.find((t) => t.id === selectedTableIds[0]) ?? null)
        : null,
    [project.tables, selectedTableIds]
  );

  const selectedColumn = useMemo(
    () =>
      selectedTable && selectedColumnId
        ? (selectedTable.columns.find((c) => c.id === selectedColumnId) ?? null)
        : null,
    [selectedTable, selectedColumnId]
  );

  const selectedRel = useMemo(
    () =>
      selectedRelId
        ? (project.relationships.find((r) => r.id === selectedRelId) ?? null)
        : null,
    [project.relationships, selectedRelId]
  );

  const handleAddTable = useCallback(() => {
    const idx = project.tables.length + 1;
    const newId = `tbl-${Date.now()}-${idx}`;
    const newTable: TableNode = {
      id: newId,
      name: copy.defaultTableName.replace("{idx}", String(idx)),
      description: "",
      color: COLORS[(idx - 1) % COLORS.length],
      groupId: null,
      x: snapToGrid(320 + ((idx - 1) % 3) * 300),
      y: snapToGrid(120 + Math.floor((idx - 1) / 3) * 240),
      columns: [
        {
          id: `col-${newId}-id`,
          name: "id",
          type: project.dialect === "sqlite" ? "integer" : "bigint",
          nullable: false,
          primaryKey: true,
          unique: false,
          autoIncrement: true,
          defaultValue: "",
          description: "",
        },
      ],
      indexes: [],
      checkConstraints: [],
    };
    updateProject((p) => ({ ...p, tables: [...p.tables, newTable] }));
    setSelectedTableIds([newId]);
    setSelectedColumnId(null);
    setSelectedRelId(null);
    trackToolUsed("database-schema-designer");
  }, [copy.defaultTableName, project.dialect, project.tables.length, updateProject]);

  const handleDuplicateTable = useCallback(
    (tableId: string) => {
      const orig = project.tables.find((tbl) => tbl.id === tableId);
      if (!orig) return;
      const newId = `tbl-${Date.now()}`;
      const copyTable: TableNode = {
        ...structuredClone(orig),
        id: newId,
        name: copy.copySuffix.replace("{name}", orig.name),
        x: orig.x + 48,
        y: orig.y + 48,
        columns: orig.columns.map((c, idx) => ({ ...c, id: `col-${newId}-${idx}` })),
        indexes: [],
      };
      updateProject((p) => ({ ...p, tables: [...p.tables, copyTable] }));
      setSelectedTableIds([newId]);
    },
    [copy.copySuffix, project.tables, updateProject]
  );

  const handleDeleteTable = useCallback(
    (tableId: string) => {
      updateProject((p) => ({
        ...p,
        tables: p.tables.filter((t) => t.id !== tableId),
        relationships: p.relationships.filter(
          (r) => r.sourceTableId !== tableId && r.targetTableId !== tableId
        ),
      }));
      setSelectedTableIds((ids) => ids.filter((id) => id !== tableId));
    },
    [updateProject]
  );

  // Keyboard shortcuts
  useEffect(() => {
    if (!entered) return;
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (
        target &&
        (target.tagName === "INPUT" ||
          target.tagName === "TEXTAREA" ||
          target.tagName === "SELECT" ||
          target.isContentEditable)
      ) {
        return;
      }

      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "z") {
        e.preventDefault();
        if (e.shiftKey) handleRedo();
        else handleUndo();
      } else if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "d") {
        e.preventDefault();
        if (selectedTableIds[0]) handleDuplicateTable(selectedTableIds[0]);
      } else if (e.key === "Delete" || e.key === "Backspace") {
        if (selectedRelId) {
          e.preventDefault();
          updateProject((p) => ({
            ...p,
            relationships: p.relationships.filter((r) => r.id !== selectedRelId),
          }));
          setSelectedRelId(null);
        } else if (selectedTableIds.length > 0) {
          e.preventDefault();
          handleDeleteTable(selectedTableIds[0]);
        }
      } else if (e.key === "Escape") {
        setSelectedTableIds([]);
        setSelectedColumnId(null);
        setSelectedRelId(null);
      } else if (e.key.toLowerCase() === "f" && !e.metaKey && !e.ctrlKey) {
        e.preventDefault();
        const w = typeof window !== "undefined" ? window.innerWidth : 1200;
        const h = typeof window !== "undefined" ? window.innerHeight : 760;
        updateProject(
          (p) => ({
            ...p,
            viewport: fitViewportToTables(p.tables, p.displayMode, w, h),
          }),
          false
        );
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [
    entered,
    handleDeleteTable,
    handleDuplicateTable,
    handleRedo,
    handleUndo,
    selectedRelId,
    selectedTableIds,
    updateProject,
  ]);

  const handleApplyQuickFix = (issue: ValidationIssue) => {
    if (!issue.tableId) return;
    if (issue.quickFixType === "add-pk") {
      updateProject((p) => ({
        ...p,
        tables: p.tables.map((t) =>
          t.id === issue.tableId
            ? {
                ...t,
                columns: [
                  {
                    id: `col-${t.id}-pk-${Date.now()}`,
                    name: "id",
                    type: p.dialect === "sqlite" ? "integer" : "bigint",
                    nullable: false,
                    primaryKey: true,
                    unique: false,
                    autoIncrement: true,
                    defaultValue: "",
                    description: "",
                  },
                  ...t.columns,
                ],
              }
            : t
        ),
      }));
      showSnackbar(copy.addedPk, "success");
    } else if (issue.quickFixType === "add-fk-index" && issue.columnId) {
      updateProject((p) => ({
        ...p,
        tables: p.tables.map((tbl) => {
          if (tbl.id !== issue.tableId) return tbl;
          const col = tbl.columns.find((c) => c.id === issue.columnId);
          if (!col) return tbl;
          return {
            ...tbl,
            indexes: [
              ...tbl.indexes,
              {
                id: `idx-${Date.now()}`,
                name: `idx_${tbl.name}_${col.name}`,
                columnIds: [col.id],
                unique: false,
              },
            ],
          };
        }),
      }));
      showSnackbar(copy.addedFkIndex, "success");
    }
  };

  const handleConvertManyToMany = (relId: string) => {
    const rel = project.relationships.find((r) => r.id === relId);
    if (!rel) return;
    const src = project.tables.find((t) => t.id === rel.sourceTableId);
    const tgt = project.tables.find((t) => t.id === rel.targetTableId);
    if (!src || !tgt) return;

    const srcPk = src.columns.find((c) => c.primaryKey) ?? src.columns[0];
    const tgtPk = tgt.columns.find((c) => c.primaryKey) ?? tgt.columns[0];
    if (!srcPk || !tgtPk) return;

    const jId = `tbl-junc-${Date.now()}`;
    const c1Id = `col-${jId}-1`;
    const c2Id = `col-${jId}-2`;
    const junction: TableNode = {
      id: jId,
      name: `${src.name}_${tgt.name}`,
      description: copy.junctionComment
        .replace("{src}", src.name)
        .replace("{tgt}", tgt.name),
      color: "pink",
      x: snapToGrid(Math.round((src.x + tgt.x) / 2)),
      y: snapToGrid(Math.round((src.y + tgt.y) / 2) + 80),
      columns: [
        {
          id: c1Id,
          name: `${src.name}_id`,
          type: srcPk.type,
          nullable: false,
          primaryKey: true,
          unique: false,
          autoIncrement: false,
          defaultValue: "",
          description: "",
        },
        {
          id: c2Id,
          name: `${tgt.name}_id`,
          type: tgtPk.type,
          nullable: false,
          primaryKey: true,
          unique: false,
          autoIncrement: false,
          defaultValue: "",
          description: "",
        },
      ],
      indexes: [],
      checkConstraints: [],
    };

    const r1: RelationshipDef = {
      id: `rel-j1-${Date.now()}`,
      sourceTableId: jId,
      sourceColumnIds: [c1Id],
      targetTableId: src.id,
      targetColumnIds: [srcPk.id],
      cardinality: "1:n",
      onDelete: "CASCADE",
      onUpdate: "NO ACTION",
    };
    const r2: RelationshipDef = {
      id: `rel-j2-${Date.now() + 1}`,
      sourceTableId: jId,
      sourceColumnIds: [c2Id],
      targetTableId: tgt.id,
      targetColumnIds: [tgtPk.id],
      cardinality: "1:n",
      onDelete: "CASCADE",
      onUpdate: "NO ACTION",
    };

    updateProject((p) => ({
      ...p,
      tables: [...p.tables, junction],
      relationships: [...p.relationships.filter((r) => r.id !== relId), r1, r2],
    }));
    setSelectedRelId(null);
    setSelectedTableIds([jId]);
    showSnackbar(copy.createdJunction.replace("{name}", junction.name), "success");
  };

  const canvasProps = {
    project,
    selectedTableIds,
    selectedColumnId,
    selectedRelId,
    snapEnabled,
    onSelectTable: (id: string, additive?: boolean) => {
      setSelectedRelId(null);
      setSelectedColumnId(null);
      setSelectedTableIds((prev) =>
        additive ? (prev.includes(id) ? prev : [...prev, id]) : [id]
      );
    },
    onSelectColumn: (tId: string, cId: string) => {
      setSelectedRelId(null);
      setSelectedTableIds([tId]);
      setSelectedColumnId(cId);
    },
    onSelectRel: (rId: string) => {
      setSelectedTableIds([]);
      setSelectedColumnId(null);
      setSelectedRelId(rId);
    },
    onClearSelection: () => {
      setSelectedTableIds([]);
      setSelectedColumnId(null);
      setSelectedRelId(null);
    },
    onMoveTables: (moves: { id: string; x: number; y: number }[], commit: boolean) => {
      const map = new Map(moves.map((m) => [m.id, m]));
      updateProject(
        (p) => ({
          ...p,
          tables: p.tables.map((t) => {
            const m = map.get(t.id);
            return m ? { ...t, x: m.x, y: m.y } : t;
          }),
        }),
        commit
      );
    },
    onCreateRelationship: (sT: string, sC: string, tT: string, tC: string) => {
      const newRel: RelationshipDef = {
        id: `rel-${Date.now()}`,
        sourceTableId: sT,
        sourceColumnIds: [sC],
        targetTableId: tT,
        targetColumnIds: [tC],
        cardinality: "1:n",
        onDelete: "NO ACTION",
        onUpdate: "NO ACTION",
      };
      updateProject((p) => ({ ...p, relationships: [...p.relationships, newRel] }));
      setSelectedRelId(newRel.id);
    },
    onDuplicateTable: handleDuplicateTable,
    onDeleteTable: handleDeleteTable,
    onViewportChange: (vp: SchemaProject["viewport"]) =>
      updateProject((p) => ({ ...p, viewport: vp }), false),
    onDisplayModeChange: (dm: SchemaProject["displayMode"]) =>
      updateProject((p) => ({ ...p, displayMode: dm })),
  };

  return (
    <>
      {!entered ? (
        <>
          <div className={`workspace-page page-width ${s.shell}`}>
            <InitialScreen
              onCreateBlank={() => {
                setProject(SCHEMA_TEMPLATES[0].build());
                setEntered(true);
              }}
              onOpenTemplates={() => setTemplatesOpen(true)}
              onSelectTemplate={(tpl) => {
                setProject(tpl);
                setEntered(true);
              }}
              onOpenImport={() => setImportOpen(true)}
              hasSavedProject={hasSavedProject}
              onRestoreLast={() => {
                try {
                  const raw = localStorage.getItem(STORAGE_KEY);
                  const parsed = raw ? parseSchemaProject(raw) : null;
                  if (parsed) {
                    setProject(parsed);
                    setEntered(true);
                  }
                } catch {
                  showSnackbar(copy.restoreError, "error");
                }
              }}
            />
          </div>
          {toolContext}
        </>
      ) : (
        <div className={s.designStage}>
          {/* Full-screen Board Layer */}
          {workspaceMode === "design" && (
            <ErdCanvas
              {...canvasProps}
              className={s.canvasFullscreen}
              minimapShiftedLeft={showRight}
            />
          )}

          {workspaceMode === "split" && (
            <div className={s.splitStage}>
              <ErdCanvas {...canvasProps} className={s.canvasFullscreen} />
              <div className={s.floatingSplitCode}>
                <CodePanel
                  project={project}
                  stacked
                  onApplyDbml={(parsed) =>
                    updateProject((p) => ({
                      ...p,
                      tables: parsed.tables,
                      relationships: parsed.relationships,
                      groups: parsed.groups,
                    }))
                  }
                  onNotice={(msg, kind) => showSnackbar(msg, kind ?? "info")}
                />
              </div>
            </div>
          )}

          {workspaceMode === "code" && (
            <div className={s.codeStage}>
              <CodePanel
                project={project}
                onApplyDbml={(parsed) =>
                  updateProject((p) => ({
                    ...p,
                    tables: parsed.tables,
                    relationships: parsed.relationships,
                    groups: parsed.groups,
                  }))
                }
                onNotice={(msg, kind) => showSnackbar(msg, kind ?? "info")}
              />
            </div>
          )}

          {/* Floating Top Bar (Figma-style floating islands) */}
          <header className={s.floatingTopBar}>
            <div className={s.floatingIsland}>
              <ActionButton
                variant="ghost"
                size="sm"
                iconOnly
                onClick={() => {
                  if (document.fullscreenElement) {
                    document.exitFullscreen().catch(() => {});
                  }
                  setEntered(false);
                }}
                title={copy.backToStart}
                aria-label={copy.backToStart}
              >
                <ArrowLeft size={15} />
              </ActionButton>
              {!showLeft && workspaceMode === "design" && (
                <ActionButton
                  variant="ghost"
                  size="sm"
                  iconOnly
                  onClick={() => {
                    setShowLeft(true);
                    if (window.matchMedia("(max-width: 960px)").matches) {
                      setShowRight(false);
                    }
                  }}
                  title={copy.showExplorer}
                  aria-label={copy.showExplorer}
                >
                  <PanelLeftOpen size={15} />
                </ActionButton>
              )}
              <TextField
                variant="compact"
                fieldClassName={s.projectNameField}
                value={project.name}
                onChange={(e) => setProject((p) => ({ ...p, name: e.target.value }))}
                aria-label={copy.projectNameAria}
              />
              <CustomSelect
                variant="compact"
                value={project.dialect}
                ariaLabel={copy.dialectAria}
                options={[
                  { value: "postgresql", label: "PostgreSQL" },
                  { value: "mysql", label: "MySQL" },
                  { value: "sqlite", label: "SQLite" },
                  { value: "mssql", label: "SQL Server" },
                ]}
                onChange={(value) => {
                  const nextDialect = value as DatabaseDialect;
                  const compat = checkDialectCompatibility(project, nextDialect);
                  if (compat.length > 0) {
                    showSnackbar(compat[0], "info");
                  }
                  updateProject((p) => ({ ...p, dialect: nextDialect }));
                }}
              />
            </div>

            <div className={`${s.floatingIsland} ${s.floatingIslandCenter}`}>
              <SegmentedTabs
                size="sm"
                value={workspaceMode}
                onChange={(m) => setWorkspaceMode(m)}
                options={[
                  { value: "design", label: copy.modeDesign },
                  { value: "split", label: copy.modeSplit },
                  { value: "code", label: copy.modeCode },
                ]}
              />
            </div>

            <div className={s.floatingIsland}>
              <ActionButton
                variant="ghost"
                size="sm"
                iconOnly
                onClick={handleUndo}
                disabled={!canUndo}
                title={copy.undo}
                aria-label={copy.undo}
              >
                <Undo2 size={14} />
              </ActionButton>
              <ActionButton
                variant="ghost"
                size="sm"
                iconOnly
                onClick={handleRedo}
                disabled={!canRedo}
                title={copy.redo}
                aria-label={copy.redo}
              >
                <Redo2 size={14} />
              </ActionButton>
              <ActionButton
                variant="ghost"
                size="sm"
                iconOnly
                active={snapEnabled}
                onClick={() => setSnapEnabled((v) => !v)}
                title={copy.snapToGrid}
                aria-label={copy.snapToGrid}
              >
                <Grid size={14} />
              </ActionButton>
              <ActionButton
                variant="secondary"
                size="sm"
                onClick={() =>
                  updateProject((p) => ({
                    ...p,
                    tables: autoLayoutTables(p.tables, p.relationships, p.displayMode),
                  }))
                }
                title={copy.autoLayout}
                aria-label={copy.autoLayout}
              >
                <Network size={14} />
                <span className={s.hideOnNarrow}>{copy.layoutBtn}</span>
              </ActionButton>
              <ActionButton
                variant="secondary"
                size="sm"
                onClick={() => setValidationOpen(true)}
              >
                {errorCount > 0 ? (
                  <AlertTriangle size={14} color="var(--error)" />
                ) : (
                  <CheckCircle2 size={14} color="var(--success)" />
                )}
                {copy.healthBadge
                  .replace("{errors}", String(errorCount))
                  .replace("{warnings}", String(warningCount))}
              </ActionButton>
              <ActionButton
                variant="ghost"
                size="sm"
                iconOnly
                onClick={() => setTemplatesOpen(true)}
                title={copy.templates}
                aria-label={copy.templates}
              >
                <LayoutTemplate size={14} />
              </ActionButton>
              <ActionButton
                variant="secondary"
                size="sm"
                onClick={() => setImportOpen(true)}
                title={copy.importBtn}
                aria-label={copy.importBtn}
              >
                <Upload size={14} />
                <span className={s.hideOnNarrow}>{copy.importBtn}</span>
              </ActionButton>
              <ActionButton
                variant="primary"
                size="sm"
                onClick={() => setExportOpen(true)}
                title={copy.exportBtn}
                aria-label={copy.exportBtn}
              >
                <Download size={14} />
                <span className={s.hideOnNarrow}>{copy.exportBtn}</span>
              </ActionButton>
              <ActionButton
                variant="ghost"
                size="sm"
                iconOnly
                onClick={() => setShortcutsOpen(true)}
                title={copy.shortcuts}
                aria-label={copy.shortcuts}
              >
                <Keyboard size={14} />
              </ActionButton>
              <ActionButton
                variant="ghost"
                size="sm"
                iconOnly
                onClick={toggleBrowserFullscreen}
                title={copy.toggleFullscreen}
                aria-label={copy.toggleFullscreen}
              >
                {isBrowserFullscreen ? <Minimize size={14} /> : <Maximize size={14} />}
              </ActionButton>
              {!showRight && workspaceMode === "design" && (
                <ActionButton
                  variant="ghost"
                  size="sm"
                  iconOnly
                  onClick={() => {
                    setShowRight(true);
                    if (window.matchMedia("(max-width: 960px)").matches) {
                      setShowLeft(false);
                    }
                  }}
                  title={copy.showInspector}
                  aria-label={copy.showInspector}
                >
                  <PanelRightOpen size={15} />
                </ActionButton>
              )}
            </div>
          </header>

          {/* Floating Beginner 5-Step Onboarding Strip */}
          {learningMode && showOnboarding && (
            <div className={s.floatingOnboarding}>
              <Alert variant="info" onDismiss={() => setShowOnboarding(false)}>
                {copy.learningChecklist}
              </Alert>
            </div>
          )}

          {/* Floating Left Explorer & Right Inspector in Design Mode */}
          {workspaceMode === "design" && showLeft && (
            <SchemaExplorer
              className={s.floatingLeftPanel}
              project={project}
              selectedTableId={selectedTableIds[0] ?? null}
              selectedRelId={selectedRelId}
              onSelectTable={(id) => {
                setSelectedRelId(null);
                setSelectedTableIds([id]);
              }}
              onSelectRel={(id) => {
                setSelectedTableIds([]);
                setSelectedRelId(id);
              }}
              onAddTable={handleAddTable}
              onCollapse={() => setShowLeft(false)}
            />
          )}

          {workspaceMode === "design" && showRight && (
            <PropertiesInspector
              className={s.floatingRightPanel}
              project={project}
              selectedTable={selectedTable}
              selectedColumn={selectedColumn}
              selectedRel={selectedRel}
              learningMode={learningMode}
              onToggleLearningMode={() => setLearningMode((v) => !v)}
              onCollapse={() => setShowRight(false)}
              onUpdateTable={(tId, updater) =>
                updateProject((p) => ({
                  ...p,
                  tables: p.tables.map((t) => (t.id === tId ? updater(t) : t)),
                }))
              }
              onAddColumn={(tId) => {
                const colId = `col-${Date.now()}`;
                updateProject((p) => ({
                  ...p,
                  tables: p.tables.map((t) =>
                    t.id === tId
                      ? {
                          ...t,
                          columns: [
                            ...t.columns,
                            {
                              id: colId,
                              name: copy.defaultColumnName.replace(
                                "{count}",
                                String(t.columns.length + 1)
                              ),
                              type: p.dialect === "sqlite" ? "text" : "varchar",
                              length: p.dialect === "sqlite" ? undefined : 255,
                              nullable: true,
                              primaryKey: false,
                              unique: false,
                              autoIncrement: false,
                              defaultValue: "",
                              description: "",
                            },
                          ],
                        }
                      : t
                  ),
                }));
                setSelectedColumnId(colId);
              }}
              onUpdateColumn={(tId, cId, updater) =>
                updateProject((p) => ({
                  ...p,
                  tables: p.tables.map((t) =>
                    t.id === tId
                      ? {
                          ...t,
                          columns: t.columns.map((c: ColumnDef) =>
                            c.id === cId ? updater(c) : c
                          ),
                        }
                      : t
                  ),
                }))
              }
              onMoveColumn={(tId, idx, delta) =>
                updateProject((p) => ({
                  ...p,
                  tables: p.tables.map((t) => {
                    if (t.id !== tId) return t;
                    const nextIdx = idx + delta;
                    if (nextIdx < 0 || nextIdx >= t.columns.length) return t;
                    const cols = [...t.columns];
                    const [moved] = cols.splice(idx, 1);
                    cols.splice(nextIdx, 0, moved);
                    return { ...t, columns: cols };
                  }),
                }))
              }
              onDeleteColumn={(tId, cId) =>
                updateProject((p) => ({
                  ...p,
                  tables: p.tables.map((t) =>
                    t.id === tId
                      ? { ...t, columns: t.columns.filter((c) => c.id !== cId) }
                      : t
                  ),
                  relationships: p.relationships.filter(
                    (r) =>
                      !r.sourceColumnIds.includes(cId) && !r.targetColumnIds.includes(cId)
                  ),
                }))
              }
              onUpdateRel={(rId, updater) =>
                updateProject((p) => ({
                  ...p,
                  relationships: p.relationships.map((r) =>
                    r.id === rId ? updater(r) : r
                  ),
                }))
              }
              onDeleteRel={(rId) => {
                updateProject((p) => ({
                  ...p,
                  relationships: p.relationships.filter((r) => r.id !== rId),
                }));
                setSelectedRelId(null);
              }}
              onConvertManyToMany={handleConvertManyToMany}
              onAddIndex={(tId, cId) =>
                updateProject((p) => ({
                  ...p,
                  tables: p.tables.map((t) => {
                    if (t.id !== tId) return t;
                    const col = t.columns.find((c) => c.id === cId);
                    if (!col) return t;
                    return {
                      ...t,
                      indexes: [
                        ...t.indexes,
                        {
                          id: `idx-${Date.now()}`,
                          name: `idx_${t.name}_${col.name}`,
                          columnIds: [col.id],
                          unique: false,
                        },
                      ],
                    };
                  }),
                }))
              }
            />
          )}
        </div>
      )}

      <TemplatesModal
        open={templatesOpen}
        onClose={() => setTemplatesOpen(false)}
        onSelectTemplate={(tplProj) => {
          setProject(tplProj);
          setEntered(true);
          setSelectedTableIds([]);
          setSelectedRelId(null);
          trackToolUsed("database-schema-designer");
        }}
      />

      <ImportModal
        stagedFile={stagedFile}
        open={importOpen}
        onClose={() => setImportOpen(false)}
        onApplyImport={(res, mode) => {
          if (res.project && mode === "replace") {
            setProject(res.project);
          } else if (mode === "replace") {
            updateProject((p) => ({
              ...p,
              tables: res.tables,
              relationships: res.relationships,
            }));
          } else {
            updateProject((p) => ({
              ...p,
              tables: [...p.tables, ...res.tables],
              relationships: [...p.relationships, ...res.relationships],
            }));
          }
          setEntered(true);
          showSnackbar(
            copy.importedTables.replace("{count}", String(res.tables.length)),
            "success"
          );
        }}
      />

      <ExportModal
        open={exportOpen}
        onClose={() => setExportOpen(false)}
        project={project}
      />

      <ValidationModal
        open={validationOpen}
        onClose={() => setValidationOpen(false)}
        issues={issues}
        learningMode={learningMode}
        onFocusIssue={(issue) => {
          if (issue.tableId) setSelectedTableIds([issue.tableId]);
          if (issue.columnId) setSelectedColumnId(issue.columnId);
          if (issue.relationshipId) setSelectedRelId(issue.relationshipId);
        }}
        onApplyQuickFix={handleApplyQuickFix}
      />

      <ShortcutsModal open={shortcutsOpen} onClose={() => setShortcutsOpen(false)} />

      <Snackbar snackbar={snackbar} onDismiss={dismissSnackbar} />
    </>
  );
}
