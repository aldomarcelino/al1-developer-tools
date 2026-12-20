"use client";

import React, { useState } from "react";
import { Plus, Search, Table2, Link2, ChevronLeft } from "lucide-react";
import { ActionButton } from "@/components/ui/action-button";
import { FloatingPanel } from "@/components/ui/floating-panel";
import { TextField } from "@/components/ui/text-field";
import { useI18n } from "@/lib/i18n/context";
import type { SchemaProject } from "../lib/types";
import s from "../styles.module.css";

interface SchemaExplorerProps {
  project: SchemaProject;
  selectedTableId: string | null;
  selectedRelId: string | null;
  onSelectTable: (tableId: string) => void;
  onSelectRel: (relId: string) => void;
  onAddTable: () => void;
  onCollapse: () => void;
  className?: string;
}

export function SchemaExplorer({
  project,
  selectedTableId,
  selectedRelId,
  onSelectTable,
  onSelectRel,
  onAddTable,
  onCollapse,
  className = "",
}: SchemaExplorerProps) {
  const { t } = useI18n();
  const copy = t.databaseSchemaDesigner.explorer;
  const [query, setQuery] = useState("");
  const tableMap = new Map(project.tables.map((tbl) => [tbl.id, tbl]));
  const totalColumns = project.tables.reduce((sum, tbl) => sum + tbl.columns.length, 0);

  const filteredTables = project.tables.filter((tbl) =>
    tbl.name.toLowerCase().includes(query.trim().toLowerCase())
  );

  return (
    <FloatingPanel
      className={className}
      ariaLabel={copy.ariaLabel}
      title={copy.header
        .replace("{tables}", String(project.tables.length))
        .replace("{columns}", String(totalColumns))}
      headerActions={
        <ActionButton
          variant="ghost"
          size="sm"
          iconOnly
          onClick={onCollapse}
          title={copy.collapseTitle}
          aria-label={copy.collapseTitle}
        >
          <ChevronLeft size={14} />
        </ActionButton>
      }
    >
      <ActionButton
        variant="primary"
        size="sm"
        className={s.fullWidthBtn}
        onClick={onAddTable}
      >
        <Plus size={14} /> {copy.addTable}
      </ActionButton>

      <div className={s.searchBox}>
        <Search size={13} className={s.searchIcon} aria-hidden="true" />
        <TextField
          variant="compact"
          className={s.searchInput}
          placeholder={copy.searchPlaceholder}
          value={query}
          onChange={(e) => setQuery(e.target.value)}
        />
      </div>

      <div className={s.sectionLabel}>
        {copy.tablesCount.replace("{count}", String(filteredTables.length))}
      </div>
      <div className={s.explorerList}>
        {filteredTables.map((tbl) => (
          <button
            key={tbl.id}
            type="button"
            className={`${s.explorerItem} ${selectedTableId === tbl.id ? s.explorerItemActive : ""}`}
            onClick={() => onSelectTable(tbl.id)}
          >
            <span className={s.explorerItemLabel}>
              <Table2 size={13} aria-hidden="true" />
              <span className={s.truncate}>{tbl.name}</span>
            </span>
            <span className={s.explorerItemMeta}>{tbl.columns.length}</span>
          </button>
        ))}
      </div>

      {project.relationships.length > 0 && (
        <>
          <div className={s.sectionLabel} style={{ marginTop: 4 }}>
            {copy.relationshipsCount.replace(
              "{count}",
              String(project.relationships.length)
            )}
          </div>
          <div className={s.explorerList}>
            {project.relationships.map((rel) => {
              const src = tableMap.get(rel.sourceTableId)?.name ?? "?";
              const tgt = tableMap.get(rel.targetTableId)?.name ?? "?";
              return (
                <button
                  key={rel.id}
                  type="button"
                  className={`${s.explorerItem} ${selectedRelId === rel.id ? s.explorerItemActive : ""}`}
                  onClick={() => onSelectRel(rel.id)}
                >
                  <span className={s.explorerItemLabel}>
                    <Link2 size={12} aria-hidden="true" />
                    <span className={s.truncate}>
                      {src} → {tgt}
                    </span>
                  </span>
                  <span className={s.explorerItemMeta}>{rel.cardinality}</span>
                </button>
              );
            })}
          </div>
        </>
      )}
    </FloatingPanel>
  );
}
