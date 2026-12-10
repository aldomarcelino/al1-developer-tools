"use client";

import { BRAND_COLORS } from "../../../lib/brand-colors.ts";
import { useEffect, useRef, useState } from "react";
import {
  AlertTriangle,
  ChevronLeft,
  ChevronRight,
  Download,
  Eye,
  EyeOff,
  FolderArchive,
  Info,
  Maximize2,
  RotateCw,
  Share2,
  X,
  ZoomIn,
  ZoomOut,
} from "lucide-react";
import { ActionButton } from "@/components/ui/action-button";
import { Checkbox } from "@/components/ui/checkbox";
import { RangeInput } from "@/components/ui/range-input";
import { SegmentedTabs } from "@/components/ui/segmented-tabs";
import { formatBytes } from "@/lib/format/file-size";
import { useI18n } from "@/lib/i18n/context";
import { renderWatermarkedPage } from "../lib/renderer";
import {
  clampNormalizedPosition,
  evaluateWatermarkWarnings,
} from "../lib/watermark-text";
import type {
  ExportFormat,
  LoadedDocument,
  RedactionBox,
  WatermarkConfig,
} from "../types";
import styles from "../watermark.module.css";

interface PreviewExportPanelProps {
  documents: LoadedDocument[];
  activeDoc: LoadedDocument;
  activeDocIndex: number;
  activePageIndex: number;
  config: WatermarkConfig;
  redactionMode: boolean;
  redactionColor: string;
  exportFormat: ExportFormat;
  jpegQuality: number;
  exportFilename: string;
  isExporting: boolean;
  exportProgress: { done: number; total: number } | null;
  selectedPdfPages: number[];
  applyToAllPdfPages: boolean;
  onSelectDocIndex: (index: number) => void;
  onSelectPageIndex: (index: number) => void;
  onRotateDoc: () => void;
  onMoveWatermarkPosition: (pos: { x: number; y: number }) => void;
  onAddRedactionBox: (box: RedactionBox) => void;
  onChangeExportFormat: (fmt: ExportFormat) => void;
  onChangeJpegQuality: (q: number) => void;
  onChangeFilename: (name: string) => void;
  onToggleApplyAllPdfPages: (val: boolean) => void;
  onTogglePdfPageSelection: (pageIdx: number) => void;
  onDownloadOne: () => void;
  onDownloadZip: () => void;
  onShareOne: () => void;
  onCancelExport: () => void;
}

export function PreviewExportPanel({
  documents,
  activeDoc,
  activeDocIndex,
  activePageIndex,
  config,
  redactionMode,
  redactionColor,
  exportFormat,
  jpegQuality,
  exportFilename,
  isExporting,
  exportProgress,
  selectedPdfPages,
  applyToAllPdfPages,
  onSelectDocIndex,
  onSelectPageIndex,
  onRotateDoc,
  onMoveWatermarkPosition,
  onAddRedactionBox,
  onChangeExportFormat,
  onChangeJpegQuality,
  onChangeFilename,
  onToggleApplyAllPdfPages,
  onTogglePdfPageSelection,
  onDownloadOne,
  onDownloadZip,
  onShareOne,
  onCancelExport,
}: PreviewExportPanelProps) {
  const { t } = useI18n();
  const copy = t.watermarkKtp;
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const fullscreenCanvasRef = useRef<HTMLCanvasElement>(null);
  const [compareBefore, setCompareBefore] = useState(false);
  const [zoom, setZoom] = useState(1);
  const [fullscreen, setFullscreen] = useState(false);
  const [estimatedBytes, setEstimatedBytes] = useState<number | null>(null);
  const [draftBox, setDraftBox] = useState<{
    startX: number;
    startY: number;
    curX: number;
    curY: number;
  } | null>(null);
  const draggingWatermarkRef = useRef(false);

  const page = activeDoc.pages[activePageIndex];
  const warnings = evaluateWatermarkWarnings(config);
  const isSingleDraggable =
    !redactionMode &&
    !compareBefore &&
    (config.layout === "diagonal" ||
      config.layout === "centered" ||
      config.layout === "horizontal");

  // Render preview canvas whenever document, page, config, redactions, or compare state changes
  useEffect(() => {
    if (!page) return;

    const previewBoxes = draftBox
      ? [
          ...page.redactions,
          {
            id: "draft",
            x: Math.min(draftBox.startX, draftBox.curX),
            y: Math.min(draftBox.startY, draftBox.curY),
            w: Math.abs(draftBox.curX - draftBox.startX),
            h: Math.abs(draftBox.curY - draftBox.startY),
            color: redactionColor,
          },
        ]
      : page.redactions;

    const rendered = renderWatermarkedPage(page.sourceCanvas, config, previewBoxes, {
      rotation: activeDoc.rotation,
      maxDimension: 1280,
      showWatermark: !compareBefore,
      positionOverride: page.customPosition,
    });

    const paintTo = (target: HTMLCanvasElement | null) => {
      if (!target) return;
      target.width = rendered.width;
      target.height = rendered.height;
      const ctx = target.getContext("2d");
      ctx?.drawImage(rendered, 0, 0);
    };

    paintTo(canvasRef.current);
    if (fullscreen) paintTo(fullscreenCanvasRef.current);

    rendered.width = 0;
    rendered.height = 0;
  }, [page, config, activeDoc.rotation, compareBefore, fullscreen, draftBox, redactionColor]);

  // Estimate output file size for JPG/PNG (debounced)
  useEffect(() => {
    if (!page || exportFormat === "pdf") {
      setEstimatedBytes(null);
      return;
    }
    const timer = window.setTimeout(() => {
      const rendered = renderWatermarkedPage(page.sourceCanvas, config, page.redactions, {
        rotation: activeDoc.rotation,
        positionOverride: page.customPosition,
      });
      const mime = exportFormat === "png" ? "image/png" : "image/jpeg";
      rendered.toBlob(
        (blob) => {
          setEstimatedBytes(blob ? blob.size : null);
          rendered.width = 0;
          rendered.height = 0;
        },
        mime,
        exportFormat === "jpg" ? jpegQuality : undefined
      );
    }, 280);

    return () => window.clearTimeout(timer);
  }, [page, config, activeDoc.rotation, exportFormat, jpegQuality]);

  useEffect(() => {
    if (!fullscreen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") setFullscreen(false);
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [fullscreen]);

  const getNormalizedCoords = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    if (!rect.width || !rect.height) return { x: 0.5, y: 0.5 };
    return {
      x: Math.max(0, Math.min(1, (e.clientX - rect.left) / rect.width)),
      y: Math.max(0, Math.min(1, (e.clientY - rect.top) / rect.height)),
    };
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (redactionMode) {
      e.currentTarget.setPointerCapture(e.pointerId);
      const pt = getNormalizedCoords(e);
      setDraftBox({ startX: pt.x, startY: pt.y, curX: pt.x, curY: pt.y });
      return;
    }
    if (isSingleDraggable) {
      e.currentTarget.setPointerCapture(e.pointerId);
      draggingWatermarkRef.current = true;
      onMoveWatermarkPosition(clampNormalizedPosition(getNormalizedCoords(e)));
    }
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (redactionMode && draftBox) {
      const pt = getNormalizedCoords(e);
      setDraftBox((prev) => (prev ? { ...prev, curX: pt.x, curY: pt.y } : null));
      return;
    }
    if (draggingWatermarkRef.current && isSingleDraggable) {
      onMoveWatermarkPosition(clampNormalizedPosition(getNormalizedCoords(e)));
    }
  };

  const handlePointerUp = () => {
    if (redactionMode && draftBox) {
      const w = Math.abs(draftBox.curX - draftBox.startX);
      const h = Math.abs(draftBox.curY - draftBox.startY);
      if (w > 0.015 && h > 0.015) {
        onAddRedactionBox({
          id: `red_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`,
          x: Math.min(draftBox.startX, draftBox.curX),
          y: Math.min(draftBox.startY, draftBox.curY),
          w,
          h,
          color: redactionColor,
        });
      }
      setDraftBox(null);
      return;
    }
    draggingWatermarkRef.current = false;
  };

  const canShare =
    typeof navigator !== "undefined" && typeof navigator.share === "function";

  return (
    <div className={styles.previewColumn}>
      <section className={styles.panel} aria-label={copy.preview.title}>
        {activeDoc.isSample && (
          <div className={styles.sampleBanner}>{copy.upload.sampleBadge}</div>
        )}

        {/* Toolbar */}
        <div className={styles.previewToolbar}>
          <div className={styles.toolGroup}>
            <button
              type="button"
              className={`${styles.miniBtn} ${compareBefore ? styles.miniBtnActive : ""}`}
              onClick={() => setCompareBefore((b) => !b)}
            >
              {compareBefore ? <EyeOff size={13} /> : <Eye size={13} />}
              {compareBefore ? copy.preview.compareAfter : copy.preview.compareBefore}
            </button>
            <button
              type="button"
              className={styles.miniBtn}
              onClick={onRotateDoc}
              aria-label={copy.preview.rotate}
            >
              <RotateCw size={13} /> {copy.preview.rotate}
            </button>
          </div>

          <div className={styles.toolGroup}>
            <button
              type="button"
              className={styles.miniBtn}
              onClick={() => setZoom((z) => Math.max(0.5, Math.round((z - 0.15) * 100) / 100))}
              aria-label={copy.preview.zoomOut}
            >
              <ZoomOut size={13} />
            </button>
            <span style={{ fontSize: 12, fontWeight: 700, fontVariantNumeric: "tabular-nums" }}>
              {Math.round(zoom * 100)}%
            </span>
            <button
              type="button"
              className={styles.miniBtn}
              onClick={() => setZoom((z) => Math.min(2.5, Math.round((z + 0.15) * 100) / 100))}
              aria-label={copy.preview.zoomIn}
            >
              <ZoomIn size={13} />
            </button>
            {zoom !== 1 && (
              <button type="button" className={styles.miniBtn} onClick={() => setZoom(1)}>
                {copy.preview.zoomReset}
              </button>
            )}
            <button
              type="button"
              className={styles.miniBtn}
              onClick={() => setFullscreen(true)}
              aria-label={copy.preview.fullscreen}
            >
              <Maximize2 size={13} />
            </button>
          </div>
        </div>

        {/* Interactive Canvas */}
        <div className={styles.canvasStage}>
          <canvas
            ref={canvasRef}
            className={styles.previewCanvas}
            style={{
              width: zoom === 1 ? undefined : `${Math.round(zoom * 100)}%`,
              maxWidth: zoom === 1 ? "100%" : "none",
              cursor: redactionMode
                ? "crosshair"
                : isSingleDraggable
                  ? "grab"
                  : "default",
            }}
            onPointerDown={handlePointerDown}
            onPointerMove={handlePointerMove}
            onPointerUp={handlePointerUp}
            onPointerCancel={handlePointerUp}
          />
        </div>

        {/* Navigation & Hint */}
        <div
          style={{
            display: "flex",
            flexWrap: "wrap",
            alignItems: "center",
            justifyContent: "space-between",
            gap: 8,
          }}
        >
          <p className={styles.hintText}>
            {redactionMode
              ? copy.preview.redactHint
              : isSingleDraggable
                ? copy.preview.dragHint
                : ""}
          </p>

          <div className={styles.toolGroup}>
            {activeDoc.pages.length > 1 && (
              <>
                <button
                  type="button"
                  className={styles.miniBtn}
                  disabled={activePageIndex === 0}
                  onClick={() => onSelectPageIndex(activePageIndex - 1)}
                  aria-label={copy.preview.prevPageAria}
                >
                  <ChevronLeft size={13} />
                </button>
                <span style={{ fontSize: 12, fontWeight: 700, fontVariantNumeric: "tabular-nums" }}>
                  {copy.preview.pageOf
                    .replace("{current}", String(activePageIndex + 1))
                    .replace("{total}", String(activeDoc.pages.length))}
                </span>
                <button
                  type="button"
                  className={styles.miniBtn}
                  disabled={activePageIndex >= activeDoc.pages.length - 1}
                  onClick={() => onSelectPageIndex(activePageIndex + 1)}
                  aria-label={copy.preview.nextPageAria}
                >
                  <ChevronRight size={13} />
                </button>
              </>
            )}

            {documents.length > 1 && (
              <>
                <button
                  type="button"
                  className={styles.miniBtn}
                  disabled={activeDocIndex === 0}
                  onClick={() => onSelectDocIndex(activeDocIndex - 1)}
                  aria-label={copy.preview.prevDocAria}
                >
                  <ChevronLeft size={13} />
                </button>
                <span style={{ fontSize: 12, fontWeight: 700, fontVariantNumeric: "tabular-nums" }}>
                  {copy.preview.docOf
                    .replace("{current}", String(activeDocIndex + 1))
                    .replace("{total}", String(documents.length))}
                </span>
                <button
                  type="button"
                  className={styles.miniBtn}
                  disabled={activeDocIndex >= documents.length - 1}
                  onClick={() => onSelectDocIndex(activeDocIndex + 1)}
                  aria-label={copy.preview.nextDocAria}
                >
                  <ChevronRight size={13} />
                </button>
              </>
            )}
          </div>
        </div>

        {/* Live Effectiveness Warnings */}
        {warnings.map((w) => (
          <div
            key={w.code}
            role={w.severity === "warning" ? "alert" : "status"}
            className={`${styles.warningBox} ${w.severity === "info" ? styles.infoBox : ""}`}
          >
            {w.severity === "warning" ? (
              <AlertTriangle size={15} style={{ flex: "none", marginTop: 1 }} />
            ) : (
              <Info size={15} style={{ flex: "none", marginTop: 1 }} />
            )}
            <span>{copy.warnings[w.code]}</span>
          </div>
        ))}
        {/* Export & Download Section */}
        <div className={styles.panelSection} aria-label={copy.exportPanel.title}>
          <h2 className={styles.panelTitle}>{copy.exportPanel.title}</h2>

        <div
          style={{
            display: "grid",
            gridTemplateColumns: "repeat(auto-fit, minmax(180px, 1fr))",
            gap: 12,
            alignItems: "end",
          }}
        >
          <div className={styles.field}>
            <span className={styles.fieldLabel}>{copy.exportPanel.formatLabel}</span>
            <SegmentedTabs
              size="sm"
              value={exportFormat}
              onChange={(val) => onChangeExportFormat(val as ExportFormat)}
              options={[
                { value: "jpg", label: "JPG" },
                { value: "png", label: "PNG" },
                { value: "pdf", label: "PDF" },
              ]}
            />
          </div>

          <label className={styles.field}>
            <span className={styles.fieldLabel}>{copy.exportPanel.filenameLabel}</span>
            <input
              type="text"
              className={styles.input}
              value={exportFilename}
              onChange={(e) => onChangeFilename(e.target.value)}
            />
          </label>
        </div>

        {exportFormat !== "png" && (
          <div className={styles.field}>
            <span className={styles.fieldLabel}>
              <span>{copy.exportPanel.qualityLabel}</span>
              <span>
                {Math.round(jpegQuality * 100)}%
                {estimatedBytes !== null ? ` · ~${formatBytes(estimatedBytes)}` : ""}
              </span>
            </span>
            <RangeInput
              aria-label={copy.exportPanel.qualityLabel}
              min={45}
              max={98}
              value={Math.round(jpegQuality * 100)}
              onChange={(e) => onChangeJpegQuality(Number(e.target.value) / 100)}
            />
          </div>
        )}

        {exportFormat === "png" && estimatedBytes !== null && (
          <p className={styles.hintText}>
            {copy.exportPanel.estimatedSize}: ~{formatBytes(estimatedBytes)}
          </p>
        )}

        {/* PDF page selection when exporting multi-page PDF */}
        {activeDoc.kind === "pdf" && activeDoc.pages.length > 1 && exportFormat === "pdf" && (
          <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
            <label style={{ display: "flex", alignItems: "center", gap: 8, fontSize: 12, fontWeight: 700 }}>
              <Checkbox
                checked={applyToAllPdfPages}
                onChange={(e) => onToggleApplyAllPdfPages(e.target.checked)}
              />
              {copy.preview.pdfPagesApplyAll}
            </label>
            {!applyToAllPdfPages && (
              <div style={{ display: "flex", flexWrap: "wrap", gap: 6 }}>
                {activeDoc.pages.map((p) => {
                  const selected = selectedPdfPages.includes(p.pageIndex);
                  return (
                    <button
                      key={p.pageIndex}
                      type="button"
                      className={`${styles.miniBtn} ${selected ? styles.miniBtnActive : ""}`}
                      onClick={() => onTogglePdfPageSelection(p.pageIndex)}
                    >
                      {copy.preview.pageShort.replace("{num}", String(p.pageIndex + 1))}
                    </button>
                  );
                })}
              </div>
            )}
          </div>
        )}

        {isExporting && exportProgress && (
          <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 8 }}>
            <span style={{ fontSize: 12, fontWeight: 700 }}>
              {copy.exportPanel.processing} ({exportProgress.done}/{exportProgress.total})
            </span>
            <button type="button" className={styles.miniBtn} onClick={onCancelExport}>
              {copy.upload.cancelLoad}
            </button>
          </div>
        )}

        <div style={{ display: "flex", flexWrap: "wrap", gap: 8 }}>
          <ActionButton
            variant="primary"
            disabled={isExporting}
            loading={isExporting}
            onClick={onDownloadOne}
          >
            <Download size={16} />
            {copy.exportPanel.downloadOne}
          </ActionButton>

          {documents.length > 1 && (
            <ActionButton
              variant="secondary"
              disabled={isExporting}
              onClick={onDownloadZip}
            >
              <FolderArchive size={16} />
              {copy.exportPanel.downloadAllZip.replace("{count}", String(documents.length))}
            </ActionButton>
          )}

          {canShare && (
            <ActionButton
              variant="secondary"
              disabled={isExporting}
              onClick={onShareOne}
            >
              <Share2 size={15} />
              {copy.exportPanel.share}
            </ActionButton>
          )}
        </div>

        <p className={styles.hintText}>{copy.exportPanel.flattenedNote}</p>
        <p className={styles.hintText}>{copy.exportPanel.legalNote}</p>
        </div>
      </section>

      {/* Fullscreen Preview Modal */}
      {fullscreen && (
        <div
          className={styles.fullscreenBackdrop}
          role="dialog"
          aria-modal="true"
          aria-label={copy.preview.fullscreen}
        >
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
            <span style={{ color: BRAND_COLORS.surface, fontWeight: 800, fontSize: 14 }}>
              {activeDoc.name}
            </span>
            <ActionButton size="sm" variant="secondary" onClick={() => setFullscreen(false)}>
              <X size={15} /> {copy.preview.closeFullscreen}
            </ActionButton>
          </div>
          <div className={styles.fullscreenBody}>
            <canvas ref={fullscreenCanvasRef} className={styles.previewCanvas} />
          </div>
        </div>
      )}
    </div>
  );
}
