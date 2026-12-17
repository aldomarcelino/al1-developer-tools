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
import { ActionButton } from "@/components/ui/action-button";
import { Alert } from "@/components/ui/alert";
import { Checkbox } from "@/components/ui/checkbox";
import { CustomSelect } from "@/components/ui/custom-select";
import { FloatingPanel } from "@/components/ui/floating-panel";
import { TextField } from "@/components/ui/text-field";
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
  onUpdateColumn: (
    tableId: string,
    colId: string,
    updater: (c: ColumnDef) => ColumnDef
  ) => void;
  onMoveColumn: (tableId: string, index: number, delta: -1 | 1) => void;
  onDeleteColumn: (tableId: string, colId: string) => void;
  onUpdateRel: (relId: string, updater: (r: RelationshipDef) => RelationshipDef) => void;
  onDeleteRel: (relId: string) => void;
  onConvertManyToMany: (relId: string) => void;
  onAddIndex: (tableId: string, colId: string) => void;
  className?: string;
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
  className = "",
}: PropertiesInspectorProps) {
  const { t } = useI18n();
  const copy = t.databaseSchemaDesigner.inspector;
  const dialectSpec = DIALECTS[project.dialect];
  const tableMap = new Map(project.tables.map((tbl) => [tbl.id, tbl]));

  const refActionOptions = dialectSpec.supportedReferentialActions.map((act) => ({
    value: act,
    label: act,
  }));

  return (
    <FloatingPanel
      className={className}
      ariaLabel={copy.ariaLabel}
      title={copy.title}
      headerActions={
        <>
          <ActionButton
            variant="secondary"
            size="sm"
            active={learningMode}
            onClick={onToggleLearningMode}
            title={copy.toggleLearnTitle}
          >
            <GraduationCap size={13} />
            {copy.learn}
          </ActionButton>
          <ActionButton
            variant="ghost"
            size="sm"
            iconOnly
            onClick={onCollapse}
            title={copy.collapseTitle}
            aria-label={copy.collapseTitle}
          >
            <ChevronRight size={14} />
          </ActionButton>
        </>
      }
    >
      {/* Relationship Inspector */}
      {selectedRel && (
        <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
          <div style={{ fontWeight: 800, fontSize: "0.86rem" }}>
            {copy.relationshipTitle}
          </div>
          <div style={{ fontFamily: "var(--font-code)", fontSize: "0.78rem" }}>
            {tableMap.get(selectedRel.sourceTableId)?.name} →{" "}
            {tableMap.get(selectedRel.targetTableId)?.name}
          </div>

          <CustomSelect
            variant="compact"
            layout="stacked"
            className={s.fullSelect}
            label={copy.cardinalityLabel}
            value={selectedRel.cardinality}
            options={[
              { value: "1:n", label: copy.oneToMany },
              { value: "1:1", label: copy.oneToOne },
              { value: "n:m", label: copy.manyToMany },
            ]}
            onChange={(value) =>
              onUpdateRel(selectedRel.id, (r) => ({
                ...r,
                cardinality: value as Cardinality,
              }))
            }
          />

          {selectedRel.cardinality === "n:m" && (
            <ActionButton
              variant="primary"
              size="sm"
              onClick={() => onConvertManyToMany(selectedRel.id)}
            >
              <GitMerge size={14} /> {copy.generateJunction}
            </ActionButton>
          )}

          <CustomSelect
            variant="compact"
            layout="stacked"
            className={s.fullSelect}
            label={copy.onDelete}
            value={selectedRel.onDelete}
            options={refActionOptions}
            onChange={(value) =>
              onUpdateRel(selectedRel.id, (r) => ({
                ...r,
                onDelete: value as ReferentialAction,
              }))
            }
          />

          <CustomSelect
            variant="compact"
            layout="stacked"
            className={s.fullSelect}
            label={copy.onUpdate}
            value={selectedRel.onUpdate}
            options={refActionOptions}
            onChange={(value) =>
              onUpdateRel(selectedRel.id, (r) => ({
                ...r,
                onUpdate: value as ReferentialAction,
              }))
            }
          />

          {learningMode && <Alert variant="info">{copy.cardinalityTip}</Alert>}

          <ActionButton
            variant="danger"
            size="sm"
            onClick={() => onDeleteRel(selectedRel.id)}
          >
            <Trash2 size={13} /> {copy.deleteRelationship}
          </ActionButton>
        </div>
      )}

      {/* Table & Column Inspector */}
      {selectedTable && !selectedRel && (
        <>
          <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
            <TextField
              variant="basic"
              label={copy.tableName}
              mono
              value={selectedTable.name}
              onChange={(e) =>
                onUpdateTable(selectedTable.id, (tbl) => ({
                  ...tbl,
                  name: e.target.value,
                }))
              }
            />

            {dialectSpec.supportsSchemas && (
              <TextField
                variant="basic"
                label={copy.schemaNamespace}
                mono
                placeholder={copy.schemaPlaceholder}
                value={selectedTable.schema ?? ""}
                onChange={(e) =>
                  onUpdateTable(selectedTable.id, (tbl) => ({
                    ...tbl,
                    schema: e.target.value || undefined,
                  }))
                }
              />
            )}

            <div style={{ display: "flex", gap: 6, alignItems: "center" }}>
              <span
                style={{ fontSize: "0.75rem", fontWeight: 700, color: "var(--muted)" }}
              >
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
          <div
            style={{
              display: "flex",
              justifyContent: "space-between",
              alignItems: "center",
              marginTop: 4,
            }}
          >
            <span style={{ fontSize: "0.78rem", fontWeight: 800 }}>
              {copy.columnsCount.replace("{count}", String(selectedTable.columns.length))}
            </span>
            <ActionButton
              variant="primary"
              size="sm"
              onClick={() => onAddColumn(selectedTable.id)}
            >
              <Plus size={13} /> {copy.addColumn}
            </ActionButton>
          </div>

          <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
            {selectedTable.columns.map((col, idx) => {
              const isActive = selectedColumn?.id === col.id;
              const typeOptions = (
                dialectSpec.allTypes.includes(col.type)
                  ? dialectSpec.allTypes
                  : [col.type, ...dialectSpec.allTypes]
              ).map((dt) => ({ value: dt, label: dt }));

              return (
                <div
                  key={col.id}
                  style={{
                    padding: 8,
                    borderRadius: 10,
                    border: isActive
                      ? "1.5px solid var(--ink)"
                      : "1px solid var(--border)",
                    background: "var(--surface-inset)",
                    display: "flex",
                    flexDirection: "column",
                    gap: 6,
                  }}
                >
                  <div style={{ display: "flex", gap: 6, alignItems: "center" }}>
                    <TextField
                      variant="compact"
                      mono
                      fieldClassName={s.colNameField}
                      value={col.name}
                      aria-label={col.name}
                      onChange={(e) =>
                        onUpdateColumn(selectedTable.id, col.id, (c) => ({
                          ...c,
                          name: e.target.value,
                        }))
                      }
                    />
                    <CustomSelect
                      variant="compact"
                      className={s.colTypeSelect}
                      ariaLabel={copy.columnTypeAria}
                      value={col.type}
                      options={typeOptions}
                      onChange={(value) =>
                        onUpdateColumn(selectedTable.id, col.id, (c) => ({
                          ...c,
                          type: value,
                        }))
                      }
                    />
                  </div>

                  <div
                    style={{
                      display: "flex",
                      flexWrap: "wrap",
                      gap: 8,
                      fontSize: "0.72rem",
                      alignItems: "center",
                    }}
                  >
                    <label className={s.checkLabel}>
                      <Checkbox
                        checked={col.primaryKey}
                        onChange={(e) =>
                          onUpdateColumn(selectedTable.id, col.id, (c) => ({
                            ...c,
                            primaryKey: e.target.checked,
                            nullable: e.target.checked ? false : c.nullable,
                          }))
                        }
                      />
                      <span>{copy.pk}</span>
                    </label>
                    <label className={s.checkLabel}>
                      <Checkbox
                        checked={!col.nullable}
                        disabled={col.primaryKey}
                        onChange={(e) =>
                          onUpdateColumn(selectedTable.id, col.id, (c) => ({
                            ...c,
                            nullable: !e.target.checked,
                          }))
                        }
                      />
                      <span>{copy.nn}</span>
                    </label>
                    <label className={s.checkLabel}>
                      <Checkbox
                        checked={col.unique}
                        onChange={(e) =>
                          onUpdateColumn(selectedTable.id, col.id, (c) => ({
                            ...c,
                            unique: e.target.checked,
                          }))
                        }
                      />
                      <span>{copy.uq}</span>
                    </label>
                    <label className={s.checkLabel}>
                      <Checkbox
                        checked={col.autoIncrement}
                        onChange={(e) =>
                          onUpdateColumn(selectedTable.id, col.id, (c) => ({
                            ...c,
                            autoIncrement: e.target.checked,
                          }))
                        }
                      />
                      <span>{copy.ai}</span>
                    </label>

                    <div style={{ marginInlineStart: "auto", display: "flex", gap: 2 }}>
                      <ActionButton
                        variant="ghost"
                        size="sm"
                        iconOnly
                        className={s.miniIconBtn}
                        disabled={idx === 0}
                        onClick={() => onMoveColumn(selectedTable.id, idx, -1)}
                        aria-label={copy.moveColumnUp}
                      >
                        <ArrowUp size={12} />
                      </ActionButton>
                      <ActionButton
                        variant="ghost"
                        size="sm"
                        iconOnly
                        className={s.miniIconBtn}
                        disabled={idx === selectedTable.columns.length - 1}
                        onClick={() => onMoveColumn(selectedTable.id, idx, 1)}
                        aria-label={copy.moveColumnDown}
                      >
                        <ArrowDown size={12} />
                      </ActionButton>
                      <ActionButton
                        variant="ghost"
                        size="sm"
                        className={s.miniTextBtn}
                        onClick={() => onAddIndex(selectedTable.id, col.id)}
                        title={copy.addIndexTitle}
                      >
                        {copy.idx}
                      </ActionButton>
                      <ActionButton
                        variant="ghost"
                        size="sm"
                        iconOnly
                        dangerHover
                        className={s.miniIconBtn}
                        onClick={() => onDeleteColumn(selectedTable.id, col.id)}
                        aria-label={copy.deleteColumn}
                      >
                        <Trash2 size={12} />
                      </ActionButton>
                    </div>
                  </div>

                  {isActive && (
                    <TextField
                      variant="compact"
                      mono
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
            <div style={{ marginTop: 4 }}>
              <div style={{ fontSize: "0.76rem", fontWeight: 800, marginBottom: 4 }}>
                {copy.indexesCount.replace(
                  "{count}",
                  String(selectedTable.indexes.length)
                )}
              </div>
              {selectedTable.indexes.map((idx) => (
                <div
                  key={idx.id}
                  style={{
                    display: "flex",
                    justifyContent: "space-between",
                    alignItems: "center",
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
                  <ActionButton
                    variant="ghost"
                    size="sm"
                    iconOnly
                    dangerHover
                    className={s.miniIconBtn}
                    aria-label={copy.deleteIndexAria}
                    onClick={() =>
                      onUpdateTable(selectedTable.id, (tbl) => ({
                        ...tbl,
                        indexes: tbl.indexes.filter((x) => x.id !== idx.id),
                      }))
                    }
                  >
                    <Trash2 size={11} />
                  </ActionButton>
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
        <Alert variant="info" title={copy.quickGuideTitle}>
          <ul style={{ margin: "4px 0 0", paddingLeft: 16 }}>
            <li>{copy.quickGuidePk}</li>
            <li>{copy.quickGuideNn}</li>
            <li>{copy.quickGuideUq}</li>
            <li>{copy.quickGuideIdx}</li>
          </ul>
        </Alert>
      )}
    </FloatingPanel>
  );
}
