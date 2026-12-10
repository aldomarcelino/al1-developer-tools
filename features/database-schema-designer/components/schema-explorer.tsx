"use client";

import React, { useState } from "react";
import { Plus, Search, Table2, Link2, ChevronLeft } from "lucide-react";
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
}

export function SchemaExplorer({
  project,
  selectedTableId,
  selectedRelId,
  onSelectTable,
  onSelectRel,
  onAddTable,
  onCollapse,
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
    <aside className={s.sidebarCard} aria-label={copy.ariaLabel}>
      <div className={s.sidebarHeader}>
        <span>
          {copy.header
            .replace("{tables}", String(project.tables.length))
            .replace("{columns}", String(totalColumns))}
        </span>
        <button type="button" className={s.iconBtn} onClick={onCollapse} title={copy.collapseTitle}>
          <ChevronLeft size={14} />
        </button>
      </div>

      <div className={s.sidebarBody}>
        <button type="button" className={`${s.iconBtn} ${s.iconBtnActive}`} onClick={onAddTable}>
          <Plus size={14} /> {copy.addTable}
        </button>

        <div style={{ position: "relative" }}>
          <Search
            size={13}
            style={{ position: "absolute", left: 9, top: 9, color: "var(--muted)" }}
          />
          <input
            className={s.textInput}
            style={{ width: "100%", paddingLeft: 28 }}
            placeholder={copy.searchPlaceholder}
            value={query}
            onChange={(e) => setQuery(e.target.value)}
          />
        </div>

        <div style={{ fontSize: "0.72rem", fontWeight: 800, color: "var(--muted)", textTransform: "uppercase" }}>
          {copy.tablesCount.replace("{count}", String(filteredTables.length))}
        </div>
        <div style={{ display: "flex", flexDirection: "column", gap: 4 }}>
          {filteredTables.map((tbl) => (
            <button
              key={tbl.id}
              type="button"
              className={`${s.iconBtn} ${selectedTableId === tbl.id ? s.iconBtnActive : ""}`}
              style={{ justifyContent: "space-between", width: "100%" }}
              onClick={() => onSelectTable(tbl.id)}
            >
              <span style={{ display: "inline-flex", alignItems: "center", gap: 6, overflow: "hidden", textOverflow: "ellipsis" }}>
                <Table2 size={13} />
                {tbl.name}
              </span>
              <span style={{ fontFamily: "var(--font-code)", fontSize: "0.72rem" }}>
                {tbl.columns.length}
              </span>
            </button>
          ))}
        </div>

        {project.relationships.length > 0 && (
          <>
            <div style={{ fontSize: "0.72rem", fontWeight: 800, color: "var(--muted)", textTransform: "uppercase", marginTop: 6 }}>
              {copy.relationshipsCount.replace("{count}", String(project.relationships.length))}
            </div>
            <div style={{ display: "flex", flexDirection: "column", gap: 4 }}>
              {project.relationships.map((rel) => {
                const src = tableMap.get(rel.sourceTableId)?.name ?? "?";
                const tgt = tableMap.get(rel.targetTableId)?.name ?? "?";
                return (
                  <button
                    key={rel.id}
                    type="button"
                    className={`${s.iconBtn} ${selectedRelId === rel.id ? s.iconBtnActive : ""}`}
                    style={{ justifyContent: "space-between", width: "100%", fontSize: "0.74rem" }}
                    onClick={() => onSelectRel(rel.id)}
                  >
                    <span style={{ display: "inline-flex", alignItems: "center", gap: 5, overflow: "hidden", textOverflow: "ellipsis" }}>
                      <Link2 size={12} />
                      {src} → {tgt}
                    </span>
                    <span style={{ fontFamily: "var(--font-code)" }}>{rel.cardinality}</span>
                  </button>
                );
              })}
            </div>
          </>
        )}
      </div>
    </aside>
  );
}
