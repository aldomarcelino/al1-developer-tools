"use client";

import { BRAND_COLORS } from "../../../lib/brand-colors.ts";
import React from "react";
import {
  Plus,
  Trash2,
  ArrowUp,
  ArrowDown,
  GraduationCap,
  ChevronRight,
  GitMerge,
} from "lucide-react";
import { DIALECTS } from "../lib/dialects";
import { useI18n } from "@/lib/i18n/context";
import type {
  Cardinality,
  ColumnDef,
  ReferentialAction,
  RelationshipDef,
  SchemaProject,
  TableColorKey,
  TableNode,
} from "../lib/types";
import s from "../styles.module.css";

interface PropertiesInspectorProps {
  project: SchemaProject;
  selectedTable: TableNode | null;
  selectedColumn: ColumnDef | null;
  selectedRel: RelationshipDef | null;
  learningMode: boolean;
  onToggleLearningMode: () => void;
  onCollapse: () => void;
  onUpdateTable: (tableId: string, updater: (t: TableNode) => TableNode) => void;
  onAddColumn: (tableId: string) => void;
  onUpdateColumn: (tableId: string, colId: string, updater: (c: ColumnDef) => ColumnDef) => void;
  onMoveColumn: (tableId: string, index: number, delta: -1 | 1) => void;
  onDeleteColumn: (tableId: string, colId: string) => void;
  onUpdateRel: (relId: string, updater: (r: RelationshipDef) => RelationshipDef) => void;
  onDeleteRel: (relId: string) => void;
  onConvertManyToMany: (relId: string) => void;
  onAddIndex: (tableId: string, colId: string) => void;
}

const COLORS: { key: TableColorKey; hex: string }[] = [
  { key: "lime", hex: BRAND_COLORS.lime },
  { key: "orange", hex: BRAND_COLORS.orange },
  { key: "lilac", hex: BRAND_COLORS.lilac },
  { key: "green", hex: BRAND_COLORS.green },
  { key: "pink", hex: BRAND_COLORS.lilac },
  { key: "neutral", hex: BRAND_COLORS.mutedDark },
];

export function PropertiesInspector({
  project,
  selectedTable,
  selectedColumn,
  selectedRel,
  learningMode,
  onToggleLearningMode,
  onCollapse,
  onUpdateTable,
  onAddColumn,
  onUpdateColumn,
  onMoveColumn,
  onDeleteColumn,
  onUpdateRel,
  onDeleteRel,
  onConvertManyToMany,
  onAddIndex,
}: PropertiesInspectorProps) {
  const { t } = useI18n();
  const copy = t.databaseSchemaDesigner.inspector;
  const dialectSpec = DIALECTS[project.dialect];
  const tableMap = new Map(project.tables.map((tbl) => [tbl.id, tbl]));

  return (
    <aside className={s.sidebarCard} aria-label={copy.ariaLabel}>
      <div className={s.sidebarHeader}>
        <span>{copy.title}</span>
        <div style={{ display: "flex", gap: 4 }}>
          <button
            type="button"
            className={`${s.iconBtn} ${learningMode ? s.iconBtnActive : ""}`}
            onClick={onToggleLearningMode}
            title={copy.toggleLearnTitle}
          >
            <GraduationCap size={13} />
            {copy.learn}
          </button>
          <button type="button" className={s.iconBtn} onClick={onCollapse} title={copy.collapseTitle}>
            <ChevronRight size={14} />
          </button>
        </div>
      </div>

      <div className={s.sidebarBody}>
        {/* Relationship Inspector */}
        {selectedRel && (
          <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
            <div style={{ fontWeight: 800, fontSize: "0.86rem" }}>{copy.relationshipTitle}</div>
            <div style={{ fontFamily: "var(--font-code)", fontSize: "0.78rem" }}>
              {tableMap.get(selectedRel.sourceTableId)?.name} →{" "}
              {tableMap.get(selectedRel.targetTableId)?.name}
            </div>

            <label style={{ fontSize: "0.75rem", fontWeight: 700, color: "var(--muted)" }}>
              {copy.cardinalityLabel}
              <select
                className={s.selectInput}
                style={{ width: "100%", marginTop: 4 }}
                value={selectedRel.cardinality}
                onChange={(e) =>
                  onUpdateRel(selectedRel.id, (r) => ({
                    ...r,
                    cardinality: e.target.value as Cardinality,
                  }))
                }
              >
                <option value="1:n">{copy.oneToMany}</option>
                <option value="1:1">{copy.oneToOne}</option>
                <option value="n:m">{copy.manyToMany}</option>
              </select>
            </label>

            {selectedRel.cardinality === "n:m" && (
              <button
                type="button"
                className={`${s.iconBtn} ${s.iconBtnActive}`}
                onClick={() => onConvertManyToMany(selectedRel.id)}
              >
                <GitMerge size={14} /> {copy.generateJunction}
              </button>
            )}

            <label style={{ fontSize: "0.75rem", fontWeight: 700, color: "var(--muted)" }}>
              {copy.onDelete}
              <select
                className={s.selectInput}
                style={{ width: "100%", marginTop: 4 }}
                value={selectedRel.onDelete}
                onChange={(e) =>
                  onUpdateRel(selectedRel.id, (r) => ({
                    ...r,
                    onDelete: e.target.value as ReferentialAction,
                  }))
                }
              >
                {dialectSpec.supportedReferentialActions.map((act) => (
                  <option key={act} value={act}>
                    {act}
                  </option>
                ))}
              </select>
            </label>

            <label style={{ fontSize: "0.75rem", fontWeight: 700, color: "var(--muted)" }}>
              {copy.onUpdate}
              <select
                className={s.selectInput}
                style={{ width: "100%", marginTop: 4 }}
                value={selectedRel.onUpdate}
                onChange={(e) =>
                  onUpdateRel(selectedRel.id, (r) => ({
                    ...r,
                    onUpdate: e.target.value as ReferentialAction,
                  }))
                }
              >
                {dialectSpec.supportedReferentialActions.map((act) => (
                  <option key={act} value={act}>
                    {act}
                  </option>
                ))}
              </select>
            </label>

            {learningMode && (
              <div
                style={{
                  padding: 10,
                  borderRadius: 8,
                  background: "var(--surface-inset)",
                  border: "1px solid var(--border)",
                  fontSize: "0.76rem",
                  lineHeight: 1.45,
                }}
              >
                {copy.cardinalityTip}
              </div>
            )}

            <button
              type="button"
              className={s.iconBtn}
              style={{ color: "var(--error)" }}
              onClick={() => onDeleteRel(selectedRel.id)}
            >
              <Trash2 size={13} /> {copy.deleteRelationship}
            </button>
          </div>
        )}

        {/* Table & Column Inspector */}
        {selectedTable && !selectedRel && (
          <>
            <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
              <label style={{ fontSize: "0.75rem", fontWeight: 700, color: "var(--muted)" }}>
                {copy.tableName}
                <input
                  className={`${s.textInput} ${s.monoInput}`}
                  style={{ width: "100%", marginTop: 4 }}
                  value={selectedTable.name}
                  onChange={(e) =>
                    onUpdateTable(selectedTable.id, (tbl) => ({ ...tbl, name: e.target.value }))
                  }
                />
              </label>

              {dialectSpec.supportsSchemas && (
                <label style={{ fontSize: "0.75rem", fontWeight: 700, color: "var(--muted)" }}>
                  {copy.schemaNamespace}
                  <input
                    className={`${s.textInput} ${s.monoInput}`}
                    style={{ width: "100%", marginTop: 4 }}
                    placeholder={copy.schemaPlaceholder}
                    value={selectedTable.schema ?? ""}
                    onChange={(e) =>
                      onUpdateTable(selectedTable.id, (tbl) => ({
                        ...tbl,
                        schema: e.target.value || undefined,
                      }))
                    }
                  />
                </label>
              )}

              <div style={{ display: "flex", gap: 6, alignItems: "center" }}>
                <span style={{ fontSize: "0.75rem", fontWeight: 700, color: "var(--muted)" }}>
                  {copy.colorLabel}
                </span>
                {COLORS.map((c) => (
                  <button
                    key={c.key}
                    type="button"
                    aria-label={copy.colorAria.replace("{key}", c.key)}
                    onClick={() =>
                      onUpdateTable(selectedTable.id, (tbl) => ({ ...tbl, color: c.key }))
                    }
                    style={{
                      width: 20,
                      height: 20,
                      borderRadius: 999,
                      background: c.hex,
                      border:
                        selectedTable.color === c.key
                          ? "2.5px solid var(--ink)"
                          : "1px solid var(--border-strong)",
                      cursor: "pointer",
                    }}
                  />
                ))}
              </div>
            </div>

            {/* Columns List */}
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginTop: 6 }}>
              <span style={{ fontSize: "0.78rem", fontWeight: 800 }}>
                {copy.columnsCount.replace("{count}", String(selectedTable.columns.length))}
              </span>
              <button
                type="button"
                className={`${s.iconBtn} ${s.iconBtnActive}`}
                onClick={() => onAddColumn(selectedTable.id)}
              >
                <Plus size={13} /> {copy.addColumn}
              </button>
            </div>

            <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
              {selectedTable.columns.map((col, idx) => {
                const isActive = selectedColumn?.id === col.id;
                return (
                  <div
                    key={col.id}
                    style={{
                      padding: 8,
                      borderRadius: 8,
                      border: isActive ? "1.5px solid var(--ink)" : "1px solid var(--border)",
                      background: "var(--surface-inset)",
                      display: "flex",
                      flexDirection: "column",
                      gap: 6,
                    }}
                  >
                    <div style={{ display: "flex", gap: 4, alignItems: "center" }}>
                      <input
                        className={`${s.textInput} ${s.monoInput}`}
                        style={{ flex: 1, minWidth: 0 }}
                        value={col.name}
                        onChange={(e) =>
                          onUpdateColumn(selectedTable.id, col.id, (c) => ({
                            ...c,
                            name: e.target.value,
                          }))
                        }
                      />
                      <select
                        className={`${s.selectInput} ${s.monoInput}`}
                        style={{ width: 105 }}
                        value={col.type}
                        onChange={(e) =>
                          onUpdateColumn(selectedTable.id, col.id, (c) => ({
                            ...c,
                            type: e.target.value,
                          }))
                        }
                      >
                        {!dialectSpec.allTypes.includes(col.type) && (
                          <option value={col.type}>{col.type}</option>
                        )}
                        {dialectSpec.allTypes.map((dt) => (
                          <option key={dt} value={dt}>
                            {dt}
                          </option>
                        ))}
                      </select>
                    </div>

                    <div style={{ display: "flex", flexWrap: "wrap", gap: 8, fontSize: "0.74rem", alignItems: "center" }}>
                      <label style={{ display: "flex", alignItems: "center", gap: 3 }}>
                        <input
                          type="checkbox"
                          checked={col.primaryKey}
                          onChange={(e) =>
                            onUpdateColumn(selectedTable.id, col.id, (c) => ({
                              ...c,
                              primaryKey: e.target.checked,
                              nullable: e.target.checked ? false : c.nullable,
                            }))
                          }
                        />
                        {copy.pk}
                      </label>
                      <label style={{ display: "flex", alignItems: "center", gap: 3 }}>
                        <input
                          type="checkbox"
                          checked={!col.nullable}
                          disabled={col.primaryKey}
                          onChange={(e) =>
                            onUpdateColumn(selectedTable.id, col.id, (c) => ({
                              ...c,
                              nullable: !e.target.checked,
                            }))
                          }
                        />
                        {copy.nn}
                      </label>
                      <label style={{ display: "flex", alignItems: "center", gap: 3 }}>
                        <input
                          type="checkbox"
                          checked={col.unique}
                          onChange={(e) =>
                            onUpdateColumn(selectedTable.id, col.id, (c) => ({
                              ...c,
                              unique: e.target.checked,
                            }))
                          }
                        />
                        {copy.uq}
                      </label>
                      <label style={{ display: "flex", alignItems: "center", gap: 3 }}>
                        <input
                          type="checkbox"
                          checked={col.autoIncrement}
                          onChange={(e) =>
                            onUpdateColumn(selectedTable.id, col.id, (c) => ({
                              ...c,
                              autoIncrement: e.target.checked,
                            }))
                          }
                        />
                        {copy.ai}
                      </label>

                      <div style={{ marginLeft: "auto", display: "flex", gap: 2 }}>
                        <button
                          type="button"
                          className={s.iconBtn}
                          style={{ padding: 3 }}
                          disabled={idx === 0}
                          onClick={() => onMoveColumn(selectedTable.id, idx, -1)}
                          aria-label={copy.moveColumnUp}
                        >
                          <ArrowUp size={11} />
                        </button>
                        <button
                          type="button"
                          className={s.iconBtn}
                          style={{ padding: 3 }}
                          disabled={idx === selectedTable.columns.length - 1}
                          onClick={() => onMoveColumn(selectedTable.id, idx, 1)}
                          aria-label={copy.moveColumnDown}
                        >
                          <ArrowDown size={11} />
                        </button>
                        <button
                          type="button"
                          className={s.iconBtn}
                          style={{ padding: 3 }}
                          onClick={() => onAddIndex(selectedTable.id, col.id)}
                          title={copy.addIndexTitle}
                        >
                          {copy.idx}
                        </button>
                        <button
                          type="button"
                          className={s.iconBtn}
                          style={{ padding: 3 }}
                          onClick={() => onDeleteColumn(selectedTable.id, col.id)}
                          aria-label={copy.deleteColumn}
                        >
                          <Trash2 size={11} />
                        </button>
                      </div>
                    </div>

                    {isActive && (
                      <input
                        className={`${s.textInput} ${s.monoInput}`}
                        placeholder={copy.defaultPlaceholder}
                        value={col.defaultValue}
                        onChange={(e) =>
                          onUpdateColumn(selectedTable.id, col.id, (c) => ({
                            ...c,
                            defaultValue: e.target.value,
                          }))
                        }
                      />
                    )}
                  </div>
                );
              })}
            </div>

            {selectedTable.indexes.length > 0 && (
              <div style={{ marginTop: 6 }}>
                <div style={{ fontSize: "0.76rem", fontWeight: 800, marginBottom: 4 }}>
                  {copy.indexesCount.replace("{count}", String(selectedTable.indexes.length))}
                </div>
                {selectedTable.indexes.map((idx) => (
                  <div
                    key={idx.id}
                    style={{
                      display: "flex",
                      justifyContent: "space-between",
                      fontFamily: "var(--font-code)",
                      fontSize: "0.72rem",
                      padding: "4px 8px",
                      borderRadius: 6,
                      background: "var(--surface-inset)",
                      marginBottom: 4,
                    }}
                  >
                    <span>
                      {idx.name} {idx.unique ? copy.uniqueSuffix : ""}
                    </span>
                    <button
                      type="button"
                      onClick={() =>
                        onUpdateTable(selectedTable.id, (tbl) => ({
                          ...tbl,
                          indexes: tbl.indexes.filter((x) => x.id !== idx.id),
                        }))
                      }
                      style={{ background: "transparent", border: 0, cursor: "pointer" }}
                    >
                      <Trash2 size={11} />
                    </button>
                  </div>
                ))}
              </div>
            )}
          </>
        )}

        {!selectedTable && !selectedRel && (
          <div style={{ fontSize: "0.82rem", color: "var(--muted)", lineHeight: 1.5 }}>
            {copy.emptyState}
          </div>
        )}

        {learningMode && (
          <div
            style={{
              marginTop: "auto",
              padding: 10,
              borderRadius: 10,
              border: "1px solid var(--border-strong)",
              background: "var(--surface-inset)",
              fontSize: "0.75rem",
              lineHeight: 1.45,
            }}
          >
            <strong>{copy.quickGuideTitle}</strong>
            <ul style={{ margin: "4px 0 0", paddingLeft: 16 }}>
              <li>{copy.quickGuidePk}</li>
              <li>{copy.quickGuideNn}</li>
              <li>{copy.quickGuideUq}</li>
              <li>{copy.quickGuideIdx}</li>
            </ul>
          </div>
        )}
      </div>
    </aside>
  );
}
