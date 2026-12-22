"use client";

import { useEffect, useRef, useState } from "react";
import {
  ChevronLeft,
  ChevronRight,
  Eye,
  EyeOff,
  Maximize2,
  RotateCw,
  ZoomIn,
  ZoomOut,
} from "lucide-react";
import { ActionButton } from "@/components/ui/action-button";
import { Alert } from "@/components/ui/alert";
import { Checkbox } from "@/components/ui/checkbox";
import { ModalDialog } from "@/components/ui/modal-dialog";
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
  isExporting: boolean;
  exportProgress: { done: number; total: number } | null;
  selectedPdfPages: number[];
  applyToAllPdfPages: boolean;
  onSelectDocIndex: (index: number) => void;
  onSelectPageIndex: (index: number) => void;
  onRotateDoc: () => void;
  onMoveWatermarkPosition: (pos: { x: number; y: number }) => void;
  onAddRedactionBox: (box: RedactionBox) => void;
  onToggleApplyAllPdfPages: (val: boolean) => void;
  onTogglePdfPageSelection: (pageIdx: number) => void;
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
  isExporting,
  exportProgress,
  selectedPdfPages,
  applyToAllPdfPages,
  onSelectDocIndex,
  onSelectPageIndex,
  onRotateDoc,
  onMoveWatermarkPosition,
  onAddRedactionBox,
  onToggleApplyAllPdfPages,
  onTogglePdfPageSelection,
  onCancelExport,
}: PreviewExportPanelProps) {
  const { t } = useI18n();
  const copy = t.watermarkKtp;
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const fullscreenCanvasRef = useRef<HTMLCanvasElement>(null);
  const [compareBefore, setCompareBefore] = useState(false);
  const [zoom, setZoom] = useState(1);
  const [fullscreen, setFullscreen] = useState(false);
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
  }, [
    page,
    config,
    activeDoc.rotation,
    compareBefore,
    fullscreen,
    draftBox,
    redactionColor,
  ]);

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

  return (
    <div className={styles.previewWorkspace}>
      {/* Canva-style Docked Canvas Action Bar */}
      <div className={styles.canvasToolbar} aria-label={copy.preview.title}>
        <div className={styles.toolGroup}>
          {activeDoc.pages.length > 1 && (
            <div className={styles.pageNavGroup}>
              <ActionButton
                size="sm"
                variant="ghost"
                iconOnly
                disabled={activePageIndex === 0}
                onClick={() => onSelectPageIndex(activePageIndex - 1)}
                aria-label={copy.preview.prevPageAria}
              >
                <ChevronLeft size={14} />
              </ActionButton>
              <span className={styles.zoomLabel}>
                {copy.preview.pageOf
                  .replace("{current}", String(activePageIndex + 1))
                  .replace("{total}", String(activeDoc.pages.length))}
              </span>
              <ActionButton
                size="sm"
                variant="ghost"
                iconOnly
                disabled={activePageIndex >= activeDoc.pages.length - 1}
                onClick={() => onSelectPageIndex(activePageIndex + 1)}
                aria-label={copy.preview.nextPageAria}
              >
                <ChevronRight size={14} />
              </ActionButton>
            </div>
          )}
          {documents.length > 1 && (
            <div className={styles.pageNavGroup}>
              <ActionButton
                size="sm"
                variant="ghost"
                iconOnly
                disabled={activeDocIndex === 0}
                onClick={() => onSelectDocIndex(activeDocIndex - 1)}
                aria-label={copy.preview.prevDocAria}
              >
                <ChevronLeft size={14} />
              </ActionButton>
              <span className={styles.zoomLabel}>
                {copy.preview.docOf
                  .replace("{current}", String(activeDocIndex + 1))
                  .replace("{total}", String(documents.length))}
              </span>
              <ActionButton
                size="sm"
                variant="ghost"
                iconOnly
                disabled={activeDocIndex >= documents.length - 1}
                onClick={() => onSelectDocIndex(activeDocIndex + 1)}
                aria-label={copy.preview.nextDocAria}
              >
                <ChevronRight size={14} />
              </ActionButton>
            </div>
          )}
        </div>

        <div className={styles.toolGroup}>
          <ActionButton
            size="sm"
            variant="ghost"
            aria-label={
              compareBefore ? copy.preview.compareAfter : copy.preview.compareBefore
            }
            active={compareBefore}
            onClick={() => setCompareBefore((b) => !b)}
          >
            {compareBefore ? <EyeOff size={13} /> : <Eye size={13} />}
            <span className={styles.hideOnMobile}>
              {compareBefore ? copy.preview.compareAfter : copy.preview.compareBefore}
            </span>
          </ActionButton>
          <ActionButton
            size="sm"
            variant="ghost"
            iconOnly
            onClick={onRotateDoc}
            title={copy.preview.rotate}
            aria-label={copy.preview.rotate}
          >
            <RotateCw size={14} />
          </ActionButton>
          <span className={styles.toolbarDivider} aria-hidden="true" />
          <ActionButton
            size="sm"
            variant="ghost"
            iconOnly
            onClick={() =>
              setZoom((z) => Math.max(0.5, Math.round((z - 0.15) * 100) / 100))
            }
            title={copy.preview.zoomOut}
            aria-label={copy.preview.zoomOut}
          >
            <ZoomOut size={14} />
          </ActionButton>
          <span className={styles.zoomLabel}>{Math.round(zoom * 100)}%</span>
          <ActionButton
            size="sm"
            variant="ghost"
            iconOnly
            onClick={() =>
              setZoom((z) => Math.min(2.5, Math.round((z + 0.15) * 100) / 100))
            }
            title={copy.preview.zoomIn}
            aria-label={copy.preview.zoomIn}
          >
            <ZoomIn size={14} />
          </ActionButton>
          {zoom !== 1 && (
            <ActionButton size="sm" variant="ghost" onClick={() => setZoom(1)}>
              {copy.preview.zoomReset}
            </ActionButton>
          )}
          <ActionButton
            size="sm"
            variant="ghost"
            iconOnly
            onClick={() => setFullscreen(true)}
            title={copy.preview.fullscreen}
            aria-label={copy.preview.fullscreen}
          >
            <Maximize2 size={14} />
          </ActionButton>
        </div>
      </div>

      {/* Multi-page PDF export page selector (only shown when relevant) */}
      {activeDoc.kind === "pdf" &&
        activeDoc.pages.length > 1 &&
        exportFormat === "pdf" && (
          <div className={styles.pdfPagesBar}>
            <label className={styles.checkRow}>
              <Checkbox
                checked={applyToAllPdfPages}
                onChange={(e) => onToggleApplyAllPdfPages(e.target.checked)}
              />
              <span>{copy.preview.pdfPagesApplyAll}</span>
            </label>
            {!applyToAllPdfPages && (
              <div className={styles.toolGroup}>
                {activeDoc.pages.map((p) => {
                  const selected = selectedPdfPages.includes(p.pageIndex);
                  return (
                    <ActionButton
                      key={p.pageIndex}
                      size="sm"
                      variant="secondary"
                      active={selected}
                      onClick={() => onTogglePdfPageSelection(p.pageIndex)}
                    >
                      {copy.preview.pageShort.replace("{num}", String(p.pageIndex + 1))}
                    </ActionButton>
                  );
                })}
              </div>
            )}
          </div>
        )}

      {/* Calm Canva-style Studio Stage (solid surface, centered document) */}
      <div className={styles.canvasStageWrapper}>
        {activeDoc.isSample && (
          <div className={styles.stageBanner}>
            <span className={styles.sampleLabel}>{copy.upload.sampleBadge}</span>
            <div className={styles.sampleAlert}>
              <Alert variant="info">{copy.upload.sampleBadge}</Alert>
            </div>
          </div>
        )}

        {isExporting && exportProgress && (
          <div className={styles.stageBanner}>
            <Alert
              variant="info"
              action={
                <ActionButton size="sm" variant="secondary" onClick={onCancelExport}>
                  {copy.upload.cancelLoad}
                </ActionButton>
              }
            >
              {copy.exportPanel.processing} ({exportProgress.done}/{exportProgress.total})
            </Alert>
          </div>
        )}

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

        {warnings.length > 0 && (
          <div className={styles.warningsStack}>
            {warnings.map((w) => (
              <Alert key={w.code} variant={w.severity === "warning" ? "warning" : "info"}>
                {copy.warnings[w.code]}
              </Alert>
            ))}
          </div>
        )}

        <p className={styles.stageHint} data-redacting={redactionMode}>
          {redactionMode
            ? copy.preview.redactHint
            : isSingleDraggable
              ? copy.preview.dragHint
              : copy.exportPanel.legalNote}
        </p>
      </div>

      {/* Fullscreen Preview Modal using reusable ModalDialog */}
      <ModalDialog
        open={fullscreen}
        onClose={() => setFullscreen(false)}
        title={activeDoc.name}
        ariaLabel={copy.preview.fullscreen}
        maxWidth={1120}
        bodyClassName={styles.fullscreenModalBody}
      >
        <canvas ref={fullscreenCanvasRef} className={styles.previewCanvas} />
      </ModalDialog>
    </div>
  );
}
