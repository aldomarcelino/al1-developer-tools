"use client";

import { BRAND_COLORS } from "../../../lib/brand-colors.ts";
import React, { useEffect, useMemo, useRef, useState } from "react";
import { KeyRound, Link2, ZoomIn, ZoomOut, Maximize2, Copy, Trash2 } from "lucide-react";
import { ActionButton } from "@/components/ui/action-button";
import { SegmentedTabs } from "@/components/ui/segmented-tabs";
import { formatColumnTypeSql } from "../lib/dialects";
import { useI18n } from "@/lib/i18n/context";
import {
  computeSchemaBounds,
  estimateTableHeight,
  fitViewportToTables,
  snapToGrid,
  TABLE_WIDTH,
} from "../lib/layout";
import type {
  DisplayMode,
  SchemaProject,
  TableColorKey,
  TableNode,
  ViewportState,
} from "../lib/types";
import s from "../styles.module.css";

interface ErdCanvasProps {
  project: SchemaProject;
  selectedTableIds: string[];
  selectedColumnId: string | null;
  selectedRelId: string | null;
  snapEnabled: boolean;
  minimapShiftedLeft?: boolean;
  className?: string;
  onSelectTable: (tableId: string, additive?: boolean) => void;
  onSelectColumn: (tableId: string, columnId: string) => void;
  onSelectRel: (relId: string) => void;
  onClearSelection: () => void;
  onMoveTables: (moves: { id: string; x: number; y: number }[], commit: boolean) => void;
  onCreateRelationship: (
    sourceTableId: string,
    sourceColumnId: string,
    targetTableId: string,
    targetColumnId: string
  ) => void;
  onDuplicateTable: (tableId: string) => void;
  onDeleteTable: (tableId: string) => void;
  onViewportChange: (viewport: ViewportState) => void;
  onDisplayModeChange: (mode: DisplayMode) => void;
}

const HEADER_CLASS: Record<TableColorKey, string> = {
  lime: s.hdrLime,
  orange: s.hdrOrange,
  lilac: s.hdrLilac,
  green: s.hdrGreen,
  pink: s.hdrPink,
  neutral: s.hdrNeutral,
};

export function ErdCanvas({
  project,
  selectedTableIds,
  selectedColumnId,
  selectedRelId,
  snapEnabled,
  minimapShiftedLeft = false,
  className = "",
  onSelectTable,
  onSelectColumn,
  onSelectRel,
  onClearSelection,
  onMoveTables,
  onCreateRelationship,
  onDuplicateTable,
  onDeleteTable,
  onViewportChange,
  onDisplayModeChange,
}: ErdCanvasProps) {
  const { t } = useI18n();
  const copy = t.databaseSchemaDesigner.canvas;
  const containerRef = useRef<HTMLDivElement>(null);
  const [panDrag, setPanDrag] = useState<{
    startX: number;
    startY: number;
    origX: number;
    origY: number;
  } | null>(null);

  const [tableDrag, setTableDrag] = useState<{
    startX: number;
    startY: number;
    origins: { id: string; x: number; y: number }[];
  } | null>(null);

  const [connectDrag, setConnectDrag] = useState<{
    sourceTableId: string;
    sourceColumnId: string;
    startX: number;
    startY: number;
    curX: number;
    curY: number;
  } | null>(null);

  const vp = project.viewport;
  const tableMap = useMemo(
    () => new Map(project.tables.map((tbl) => [tbl.id, tbl])),
    [project.tables]
  );

  const screenToCanvas = (clientX: number, clientY: number) => {
    const rect = containerRef.current?.getBoundingClientRect();
    if (!rect) return { x: 0, y: 0 };
    return {
      x: (clientX - rect.left - vp.x) / vp.zoom,
      y: (clientY - rect.top - vp.y) / vp.zoom,
    };
  };

  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;
    const onWheel = (e: WheelEvent) => {
      if (e.ctrlKey || e.metaKey || Math.abs(e.deltaY) > 0) {
        e.preventDefault();
        const factor = e.deltaY < 0 ? 1.08 : 0.92;
        const nextZoom = Math.max(
          0.25,
          Math.min(2, Number((vp.zoom * factor).toFixed(3)))
        );
        onViewportChange({ ...vp, zoom: nextZoom });
      }
    };
    el.addEventListener("wheel", onWheel, { passive: false });
    return () => el.removeEventListener("wheel", onWheel);
  }, [vp, onViewportChange]);

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (panDrag) {
      onViewportChange({
        ...vp,
        x: panDrag.origX + (e.clientX - panDrag.startX),
        y: panDrag.origY + (e.clientY - panDrag.startY),
      });
    } else if (tableDrag) {
      const dx = (e.clientX - tableDrag.startX) / vp.zoom;
      const dy = (e.clientY - tableDrag.startY) / vp.zoom;
      const moves = tableDrag.origins.map((o) => ({
        id: o.id,
        x: snapEnabled ? snapToGrid(o.x + dx) : Math.round(o.x + dx),
        y: snapEnabled ? snapToGrid(o.y + dy) : Math.round(o.y + dy),
      }));
      onMoveTables(moves, false);
    } else if (connectDrag) {
      const pt = screenToCanvas(e.clientX, e.clientY);
      setConnectDrag({ ...connectDrag, curX: pt.x, curY: pt.y });
    }
  };

  const handlePointerUp = () => {
    if (tableDrag) {
      const currentMoves = tableDrag.origins.map((o) => {
        const tbl = tableMap.get(o.id);
        return { id: o.id, x: tbl?.x ?? o.x, y: tbl?.y ?? o.y };
      });
      onMoveTables(currentMoves, true);
    }
    setPanDrag(null);
    setTableDrag(null);
    setConnectDrag(null);
  };

  const handleFitScreen = () => {
    const rect = containerRef.current?.getBoundingClientRect();
    if (!rect) return;
    onViewportChange(
      fitViewportToTables(project.tables, project.displayMode, rect.width, rect.height)
    );
  };

  const bounds = useMemo(
    () => computeSchemaBounds(project.tables, project.displayMode),
    [project.tables, project.displayMode]
  );

  const fkColSet = useMemo(() => {
    const set = new Set<string>();
    for (const r of project.relationships) {
      for (const cid of r.sourceColumnIds) set.add(cid);
    }
    return set;
  }, [project.relationships]);

  return (
    <div
      ref={containerRef}
      className={`${s.canvasViewport} ${className}`.trim()}
      onPointerDown={(e) => {
        if (e.target === containerRef.current) {
          onClearSelection();
          setPanDrag({ startX: e.clientX, startY: e.clientY, origX: vp.x, origY: vp.y });
        }
      }}
      onPointerMove={handlePointerMove}
      onPointerUp={handlePointerUp}
      onPointerLeave={handlePointerUp}
    >
      <div
        className={s.canvasTransformLayer}
        style={{ transform: `translate(${vp.x}px, ${vp.y}px) scale(${vp.zoom})` }}
      >
        {/* SVG Relationships Layer */}
        <svg className={s.svgOverlay} viewBox="-5000 -5000 10000 10000">
          <defs>
            <marker
              id="erd-crow-many"
              viewBox="0 0 12 12"
              refX="10"
              refY="6"
              markerWidth="10"
              markerHeight="10"
              orient="auto-start-reverse"
            >
              <path
                d="M 0 1 L 10 6 L 0 11 M 10 1 L 10 11"
                fill="none"
                stroke="currentColor"
                strokeWidth="1.6"
              />
            </marker>
            <marker
              id="erd-crow-one"
              viewBox="0 0 12 12"
              refX="8"
              refY="6"
              markerWidth="10"
              markerHeight="10"
              orient="auto-start-reverse"
            >
              <path
                d="M 6 1 L 6 11 M 10 1 L 10 11"
                fill="none"
                stroke="currentColor"
                strokeWidth="1.6"
              />
            </marker>
          </defs>

          {project.relationships.map((rel) => {
            const src = tableMap.get(rel.sourceTableId);
            const tgt = tableMap.get(rel.targetTableId);
            if (!src || !tgt) return null;

            const srcIdx = Math.max(
              0,
              src.columns.findIndex((c) => c.id === rel.sourceColumnIds[0])
            );
            const tgtIdx = Math.max(
              0,
              tgt.columns.findIndex((c) => c.id === rel.targetColumnIds[0])
            );
            const rowH = project.displayMode === "compact" ? 26 : 30;
            const sy =
              src.y +
              (project.displayMode === "overview" ? 24 : 42 + srcIdx * rowH + rowH / 2);
            const ty =
              tgt.y +
              (project.displayMode === "overview" ? 24 : 42 + tgtIdx * rowH + rowH / 2);

            let sx = src.x + TABLE_WIDTH;
            let tx = tgt.x;
            if (src.x > tgt.x + TABLE_WIDTH) {
              sx = src.x;
              tx = tgt.x + TABLE_WIDTH;
            } else if (src.id === tgt.id) {
              sx = src.x + TABLE_WIDTH;
              tx = tgt.x + TABLE_WIDTH;
            }

            const curveOffset =
              src.id === tgt.id ? 70 : Math.max(40, Math.abs(tx - sx) * 0.45);
            const c1x = sx === src.x ? sx - curveOffset : sx + curveOffset;
            const c2x = tx === tgt.x ? tx - curveOffset : tx + curveOffset;
            const d = `M ${sx} ${sy} C ${c1x} ${sy}, ${c2x} ${ty}, ${tx} ${ty}`;
            const isSelected = selectedRelId === rel.id;

            return (
              <g
                key={rel.id}
                style={{
                  color: isSelected ? BRAND_COLORS.orange : "var(--text)",
                  pointerEvents: "visibleStroke",
                  cursor: "pointer",
                }}
                onClick={(e) => {
                  e.stopPropagation();
                  onSelectRel(rel.id);
                }}
              >
                <path d={d} fill="none" stroke="transparent" strokeWidth={14} />
                <path
                  d={d}
                  fill="none"
                  stroke="currentColor"
                  strokeWidth={isSelected ? 3 : 1.8}
                  markerStart={
                    rel.cardinality === "1:1"
                      ? "url(#erd-crow-one)"
                      : "url(#erd-crow-many)"
                  }
                  markerEnd={
                    rel.cardinality === "n:m"
                      ? "url(#erd-crow-many)"
                      : "url(#erd-crow-one)"
                  }
                />
              </g>
            );
          })}

          {connectDrag && (
            <line
              x1={connectDrag.startX}
              y1={connectDrag.startY}
              x2={connectDrag.curX}
              y2={connectDrag.curY}
              stroke="var(--palette-orange)"
              strokeWidth={2.2}
              strokeDasharray="6 4"
            />
          )}
        </svg>

        {/* Table Nodes */}
        {project.tables.map((table: TableNode) => {
          const isSelected = selectedTableIds.includes(table.id);
          return (
            <div
              key={table.id}
              className={`${s.tableNode} ${isSelected ? s.tableNodeSelected : ""}`}
              style={{ left: table.x, top: table.y }}
              onPointerDown={(e) => {
                e.stopPropagation();
                onSelectTable(table.id, e.shiftKey);
                const movingIds =
                  e.shiftKey || isSelected
                    ? isSelected
                      ? selectedTableIds
                      : [...selectedTableIds, table.id]
                    : [table.id];
                const origins = movingIds
                  .map((id) => tableMap.get(id))
                  .filter((tbl): tbl is TableNode => Boolean(tbl))
                  .map((tbl) => ({ id: tbl.id, x: tbl.x, y: tbl.y }));
                setTableDrag({ startX: e.clientX, startY: e.clientY, origins });
              }}
            >
              <div
                className={`${s.tableHeader} ${HEADER_CLASS[table.color] ?? s.hdrLime}`}
              >
                <span
                  style={{
                    overflow: "hidden",
                    textOverflow: "ellipsis",
                    whiteSpace: "nowrap",
                  }}
                >
                  {table.schema ? `${table.schema}.` : ""}
                  {table.name}
                </span>
                <div style={{ display: "flex", alignItems: "center", gap: 4 }}>
                  <span
                    style={{
                      fontFamily: "var(--font-code)",
                      fontSize: "0.72rem",
                      opacity: 0.75,
                    }}
                  >
                    {table.columns.length}
                  </span>
                  <button
                    type="button"
                    onPointerDown={(e) => e.stopPropagation()}
                    onClick={(e) => {
                      e.stopPropagation();
                      onDuplicateTable(table.id);
                    }}
                    title={copy.duplicateTable}
                    aria-label={copy.duplicateTable}
                    className={s.tableHeaderIconBtn}
                  >
                    <Copy size={12} />
                  </button>
                  <button
                    type="button"
                    onPointerDown={(e) => e.stopPropagation()}
                    onClick={(e) => {
                      e.stopPropagation();
                      onDeleteTable(table.id);
                    }}
                    title={copy.deleteTable}
                    aria-label={copy.deleteTable}
                    className={s.tableHeaderIconBtn}
                  >
                    <Trash2 size={12} />
                  </button>
                </div>
              </div>

              {project.displayMode !== "overview" && (
                <div>
                  {table.columns.map((col) => {
                    const isColSelected = selectedColumnId === col.id;
                    const isFk = fkColSet.has(col.id);
                    return (
                      <div
                        key={col.id}
                        className={`${s.colRow} ${isColSelected ? s.colRowSelected : ""}`}
                        onPointerDown={(e) => {
                          e.stopPropagation();
                          onSelectColumn(table.id, col.id);
                        }}
                        onPointerUp={(e) => {
                          if (connectDrag && connectDrag.sourceColumnId !== col.id) {
                            e.stopPropagation();
                            onCreateRelationship(
                              connectDrag.sourceTableId,
                              connectDrag.sourceColumnId,
                              table.id,
                              col.id
                            );
                            setConnectDrag(null);
                          }
                        }}
                      >
                        <div
                          style={{
                            display: "flex",
                            alignItems: "center",
                            gap: 5,
                            minWidth: 0,
                          }}
                        >
                          {col.primaryKey && (
                            <KeyRound size={11} color="var(--palette-orange)" />
                          )}
                          {isFk && <Link2 size={11} color="var(--palette-green)" />}
                          <span
                            style={{
                              fontFamily: "var(--font-code)",
                              fontWeight: col.primaryKey ? 700 : 500,
                              whiteSpace: "nowrap",
                              overflow: "hidden",
                              textOverflow: "ellipsis",
                            }}
                          >
                            {col.name}
                          </span>
                        </div>

                        <div style={{ display: "flex", alignItems: "center", gap: 6 }}>
                          {project.displayMode === "detailed" && (
                            <span
                              style={{
                                fontFamily: "var(--font-code)",
                                fontSize: "0.7rem",
                                color: "var(--muted)",
                              }}
                            >
                              {formatColumnTypeSql(col, project.dialect)}
                              {col.nullable ? "?" : ""}
                            </span>
                          )}
                          <div
                            className={s.colHandle}
                            title={copy.dragHandleTitle}
                            onPointerDown={(e) => {
                              e.stopPropagation();
                              const pt = screenToCanvas(e.clientX, e.clientY);
                              setConnectDrag({
                                sourceTableId: table.id,
                                sourceColumnId: col.id,
                                startX: pt.x,
                                startY: pt.y,
                                curX: pt.x,
                                curY: pt.y,
                              });
                            }}
                          />
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          );
        })}
      </div>

      {/* Floating Bottom-Center HUD: Zoom, Fit, Display Mode */}
      <div className={s.canvasHudBottomCenter} onPointerDown={(e) => e.stopPropagation()}>
        <div className={s.hudZoomGroup}>
          <ActionButton
            variant="ghost"
            size="sm"
            iconOnly
            onClick={() =>
              onViewportChange({ ...vp, zoom: Math.max(0.25, vp.zoom - 0.1) })
            }
            aria-label={copy.zoomOut}
          >
            <ZoomOut size={14} />
          </ActionButton>
          <span className={s.hudZoomLabel}>{Math.round(vp.zoom * 100)}%</span>
          <ActionButton
            variant="ghost"
            size="sm"
            iconOnly
            onClick={() => onViewportChange({ ...vp, zoom: Math.min(2, vp.zoom + 0.1) })}
            aria-label={copy.zoomIn}
          >
            <ZoomIn size={14} />
          </ActionButton>
          <ActionButton
            variant="ghost"
            size="sm"
            iconOnly
            onClick={handleFitScreen}
            title={copy.fitToScreen}
            aria-label={copy.fitToScreen}
          >
            <Maximize2 size={14} />
          </ActionButton>
        </div>

        <span className={s.hudDivider} aria-hidden="true" />

        <SegmentedTabs
          size="xs"
          value={project.displayMode}
          onChange={onDisplayModeChange}
          options={[
            { value: "detailed", label: copy.modes.detailed },
            { value: "compact", label: copy.modes.compact },
            { value: "overview", label: copy.modes.overview },
          ]}
        />
      </div>

      {/* Floating Minimap */}
      {project.tables.length > 0 && (
        <div
          className={`${s.minimap} ${minimapShiftedLeft ? s.minimapShiftedLeft : ""}`}
          aria-hidden="true"
        >
          <svg
            width="150"
            height="100"
            viewBox={`${bounds.minX - 40} ${bounds.minY - 40} ${bounds.width + 80} ${bounds.height + 80}`}
          >
            {project.tables.map((tbl) => (
              <rect
                key={tbl.id}
                x={tbl.x}
                y={tbl.y}
                width={TABLE_WIDTH}
                height={estimateTableHeight(tbl, project.displayMode)}
                rx={10}
                fill={
                  selectedTableIds.includes(tbl.id)
                    ? BRAND_COLORS.lime
                    : BRAND_COLORS.orange
                }
                stroke="var(--ink)"
                strokeWidth={6}
              />
            ))}
          </svg>
        </div>
      )}
    </div>
  );
}
