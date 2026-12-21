"use client";

import { ColorPicker } from "@/components/ui/color-picker";
import { BRAND_COLORS } from "../../../lib/brand-colors.ts";
import { useEffect, useMemo, useRef, useState } from "react";
import {
  AlertTriangle,
  ArrowLeft,
  Brush,
  CheckCircle2,
  Download,
  Eraser,
  Eye,
  EyeOff,
  FlipHorizontal,
  Grid,
  ImagePlus,
  Maximize2,
  Move,
  PaintBucket,
  Printer,
  Redo2,
  RotateCcw,
  RotateCw,
  Ruler,
  ScanLine,
  SlidersHorizontal,
  Undo2,
  X,
  ZoomIn,
  ZoomOut,
} from "lucide-react";
import { ActionButton } from "@/components/ui/action-button";
import { Alert } from "@/components/ui/alert";
import { Checkbox } from "@/components/ui/checkbox";
import { CustomSelect } from "@/components/ui/custom-select";
import { NumberInput } from "@/components/ui/number-input";
import { RangeInput } from "@/components/ui/range-input";
import { SegmentedTabs } from "@/components/ui/segmented-tabs";
import {
  PAPER_PRESETS,
  computePrintSheetPlan,
  renderPrintSheetPageCanvas,
} from "../lib/print-layout";
import { renderPasFoto } from "../lib/renderer";
import {
  computeSmartFitTransform,
  evaluatePhotoQuality,
  segmentPortraitLocally,
} from "../lib/segmentation";
import {
  BACKGROUND_PRESETS,
  PHOTO_SIZE_PRESETS,
  createDefaultAdjustments,
  createDefaultTransform,
} from "../lib/size-math";
import type {
  BackgroundPresetId,
  CompositionGuides,
  CropTransform,
  EditorTool,
  LoadedPortrait,
  PhotoAdjustments,
  PhotoSizePresetId,
  PrintSheetConfig,
  SizeUnit,
} from "../types";
import { useI18n } from "@/lib/i18n/context";
import styles from "../studio.module.css";

interface StudioEditorProps {
  portraits: LoadedPortrait[];
  activePortrait: LoadedPortrait;
  activeTool: EditorTool;
  presetId: PhotoSizePresetId;
  customDim: { width: number; height: number; unit: SizeUnit };
  dpi: number;
  widthPx: number;
  heightPx: number;
  widthCm: number;
  heightCm: number;
  printConfig: PrintSheetConfig;
  onSelectPortrait: (id: string) => void;
  onAddPhotos: () => void;
  onChangeTool: (tool: EditorTool) => void;
  onChangePreset: (id: PhotoSizePresetId) => void;
  onChangeCustomDim: (dim: { width: number; height: number; unit: SizeUnit }) => void;
  onChangeDpi: (dpi: number) => void;
  onUpdatePortrait: (id: string, updater: (p: LoadedPortrait) => LoadedPortrait) => void;
  onUpdatePrintConfig: (patch: Partial<PrintSheetConfig>) => void;
  onBackToUpload: () => void;
  onGoToExport: () => void;
  onShowNotice: (msg: string) => void;
}

const TOOL_ICONS: Record<EditorTool, React.ReactNode> = {
  size: <Ruler size={18} />,
  background: <PaintBucket size={18} />,
  position: <Move size={18} />,
  adjust: <SlidersHorizontal size={18} />,
  refine: <Brush size={18} />,
  print: <Printer size={18} />,
};

export function StudioEditor({
  portraits,
  activePortrait,
  activeTool,
  presetId,
  customDim,
  dpi,
  widthPx,
  heightPx,
  widthCm,
  heightCm,
  printConfig,
  onSelectPortrait,
  onAddPhotos,
  onChangeTool,
  onChangePreset,
  onChangeCustomDim,
  onChangeDpi,
  onUpdatePortrait,
  onUpdatePrintConfig,
  onBackToUpload,
  onGoToExport,
  onShowNotice,
}: StudioEditorProps) {
  const { t } = useI18n();
  const c = t.pasFotoStudio.editor;
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const fullscreenCanvasRef = useRef<HTMLCanvasElement>(null);
  const [compareBefore, setCompareBefore] = useState(false);
  const [fullscreen, setFullscreen] = useState(false);
  const [segmentingPct, setSegmentingPct] = useState<number | null>(null);
  const segmentAbortRef = useRef<AbortController | null>(null);
  const [guides, setGuides] = useState<CompositionGuides>({
    centerLine: true,
    ruleOfThirds: false,
    eyeLevel: true,
    headBoundary: true,
    shoulderLine: false,
    safeArea: false,
  });
  const [showGuidesMenu, setShowGuidesMenu] = useState(false);
  const guidesMenuRef = useRef<HTMLDivElement>(null);
  const [brushMode, setBrushMode] = useState<"erase" | "restore">("erase");
  const [brushSize, setBrushSize] = useState(26);
  const [brushHardness, setBrushHardness] = useState(0.75);
  const [inspectMask, setInspectMask] = useState(false);
  const [printPagePreview, setPrintPagePreview] = useState(0);

  const draggingRef = useRef<{
    startX: number;
    startY: number;
    origX: number;
    origY: number;
  } | null>(null);
  const paintingRef = useRef(false);

  const printPlan = useMemo(
    () => computePrintSheetPlan(printConfig, dpi),
    [printConfig, dpi]
  );

  const qualityChecks = useMemo(
    () => evaluatePhotoQuality(activePortrait, widthPx, heightPx, c.qualityMessages),
    [activePortrait, widthPx, heightPx, c.qualityMessages]
  );

  // Render main canvas (either portrait or print sheet when activeTool === "print")
  useEffect(() => {
    let rendered: HTMLCanvasElement;
    if (activeTool === "print" && !compareBefore) {
      const safePage = Math.min(printPagePreview, Math.max(0, printPlan.totalPages - 1));
      rendered = renderPrintSheetPageCanvas(
        activePortrait,
        printPlan,
        safePage,
        printConfig,
        dpi,
        900
      );
    } else if (activeTool === "refine" && inspectMask && activePortrait.maskCanvas) {
      rendered = document.createElement("canvas");
      const scale = Math.min(
        1,
        900 / Math.max(activePortrait.maskCanvas.width, activePortrait.maskCanvas.height)
      );
      rendered.width = Math.round(activePortrait.maskCanvas.width * scale);
      rendered.height = Math.round(activePortrait.maskCanvas.height * scale);
      const ctx = rendered.getContext("2d")!;
      ctx.fillStyle = BRAND_COLORS.ink;
      ctx.fillRect(0, 0, rendered.width, rendered.height);
      ctx.drawImage(activePortrait.maskCanvas, 0, 0, rendered.width, rendered.height);
    } else {
      rendered = renderPasFoto(activePortrait, widthPx, heightPx, {
        maxPreviewDimension: 900,
        forceOriginal: compareBefore,
      });
    }

    const paintTo = (target: HTMLCanvasElement | null) => {
      if (!target) return;
      target.width = rendered.width;
      target.height = rendered.height;
      target.getContext("2d")?.drawImage(rendered, 0, 0);
    };
    paintTo(canvasRef.current);
    if (fullscreen) paintTo(fullscreenCanvasRef.current);

    rendered.width = 0;
    rendered.height = 0;
  }, [
    activePortrait,
    activeTool,
    widthPx,
    heightPx,
    compareBefore,
    fullscreen,
    inspectMask,
    printPlan,
    printPagePreview,
    printConfig,
    dpi,
  ]);

  useEffect(() => {
    if (!showGuidesMenu) return;
    const onPointerDown = (e: MouseEvent) => {
      if (guidesMenuRef.current && !guidesMenuRef.current.contains(e.target as Node)) {
        setShowGuidesMenu(false);
      }
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setShowGuidesMenu(false);
    };
    window.addEventListener("mousedown", onPointerDown);
    window.addEventListener("keydown", onKey);
    return () => {
      window.removeEventListener("mousedown", onPointerDown);
      window.removeEventListener("keydown", onKey);
    };
  }, [showGuidesMenu]);

  useEffect(() => {
    if (!fullscreen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setFullscreen(false);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [fullscreen]);

  const pushTransform = (next: CropTransform) => {
    onUpdatePortrait(activePortrait.id, (p) => ({
      ...p,
      transformHistory: [...p.transformHistory.slice(-15), p.transform],
      transformFuture: [],
      transform: next,
    }));
  };

  const handleUndo = () => {
    if (
      activeTool === "refine" &&
      activePortrait.maskCanvas &&
      activePortrait.maskHistory.length > 0
    ) {
      onUpdatePortrait(activePortrait.id, (p) => {
        if (!p.maskCanvas || p.maskHistory.length === 0) return p;
        const ctx = p.maskCanvas.getContext("2d")!;
        const current = ctx.getImageData(0, 0, p.maskCanvas.width, p.maskCanvas.height);
        const prev = p.maskHistory[p.maskHistory.length - 1];
        ctx.putImageData(prev, 0, 0);
        return {
          ...p,
          maskHistory: p.maskHistory.slice(0, -1),
          maskFuture: [current, ...p.maskFuture.slice(0, 9)],
        };
      });
      return;
    }

    if (activePortrait.transformHistory.length > 0) {
      onUpdatePortrait(activePortrait.id, (p) => {
        const prev = p.transformHistory[p.transformHistory.length - 1];
        return {
          ...p,
          transformHistory: p.transformHistory.slice(0, -1),
          transformFuture: [p.transform, ...p.transformFuture.slice(0, 15)],
          transform: prev,
        };
      });
    }
  };

  const handleRedo = () => {
    if (
      activeTool === "refine" &&
      activePortrait.maskCanvas &&
      activePortrait.maskFuture.length > 0
    ) {
      onUpdatePortrait(activePortrait.id, (p) => {
        if (!p.maskCanvas || p.maskFuture.length === 0) return p;
        const ctx = p.maskCanvas.getContext("2d")!;
        const current = ctx.getImageData(0, 0, p.maskCanvas.width, p.maskCanvas.height);
        const next = p.maskFuture[0];
        ctx.putImageData(next, 0, 0);
        return {
          ...p,
          maskHistory: [...p.maskHistory.slice(-9), current],
          maskFuture: p.maskFuture.slice(1),
        };
      });
      return;
    }

    if (activePortrait.transformFuture.length > 0) {
      onUpdatePortrait(activePortrait.id, (p) => {
        const next = p.transformFuture[0];
        return {
          ...p,
          transformHistory: [...p.transformHistory.slice(-15), p.transform],
          transformFuture: p.transformFuture.slice(1),
          transform: next,
        };
      });
    }
  };

  const handleReset = () => {
    onUpdatePortrait(activePortrait.id, (p) => ({
      ...p,
      transform: createDefaultTransform(),
      adjustments: createDefaultAdjustments(),
      bgPreset: "original",
    }));
    onShowNotice(c.notices.reset);
  };

  const handleRemoveBackground = async (targetPreset?: BackgroundPresetId) => {
    segmentAbortRef.current?.abort();
    const ctrl = new AbortController();
    segmentAbortRef.current = ctrl;
    setSegmentingPct(5);

    try {
      const mask = await segmentPortraitLocally(activePortrait.sourceCanvas, {
        signal: ctrl.signal,
        onProgress: (pct) => setSegmentingPct(pct),
      });
      onUpdatePortrait(activePortrait.id, (p) => {
        if (p.maskCanvas) {
          p.maskCanvas.width = 0;
          p.maskCanvas.height = 0;
        }
        return {
          ...p,
          maskCanvas: mask,
          maskHistory: [],
          maskFuture: [],
          bgPreset: targetPreset ?? (p.bgPreset === "original" ? "red" : p.bgPreset),
        };
      });
      onShowNotice(c.notices.bgRemoved);
    } catch (err) {
      if (!(err instanceof Error && err.message === "CANCELLED")) {
        onShowNotice(c.notices.bgFailed);
      }
    } finally {
      setSegmentingPct(null);
    }
  };

  const selectBgPreset = async (bg: BackgroundPresetId, customHex?: string) => {
    if (bg === "original") {
      onUpdatePortrait(activePortrait.id, (p) => ({ ...p, bgPreset: "original" }));
      return;
    }

    if (customHex) {
      onUpdatePortrait(activePortrait.id, (p) => ({
        ...p,
        bgPreset: bg,
        customBgHex: customHex,
        recentBgColors: [
          customHex,
          ...p.recentBgColors.filter((c) => c !== customHex),
        ].slice(0, 5),
      }));
    } else {
      onUpdatePortrait(activePortrait.id, (p) => ({ ...p, bgPreset: bg }));
    }

    if (!activePortrait.maskCanvas) {
      await handleRemoveBackground(bg);
    }
  };

  const paintMaskAtEvent = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const mask = activePortrait.maskCanvas;
    if (!mask) return;
    const rect = e.currentTarget.getBoundingClientRect();
    if (!rect.width || !rect.height) return;

    const normX = (e.clientX - rect.left) / rect.width;
    const normY = (e.clientY - rect.top) / rect.height;

    const totalDeg =
      activePortrait.transform.baseRotation + activePortrait.transform.straighten;
    const rotNorm = ((activePortrait.transform.baseRotation % 360) + 360) % 360;
    const effSrcW =
      rotNorm === 90 || rotNorm === 270 ? activePortrait.height : activePortrait.width;
    const effSrcH =
      rotNorm === 90 || rotNorm === 270 ? activePortrait.width : activePortrait.height;

    const coverScale =
      Math.max(widthPx / effSrcW, heightPx / effSrcH) * activePortrait.transform.zoom;

    // Map normalized preview canvas point back to source mask coordinates
    const px = normX * widthPx - widthPx * (0.5 + activePortrait.transform.x * 0.5);
    const py = normY * heightPx - heightPx * (0.5 + activePortrait.transform.y * 0.5);
    const rad = (-totalDeg * Math.PI) / 180;
    const rx = px * Math.cos(rad) - py * Math.sin(rad);
    const ry = px * Math.sin(rad) + py * Math.cos(rad);
    const sx = (activePortrait.transform.flipX ? -rx : rx) / coverScale + mask.width / 2;
    const sy = ry / coverScale + mask.height / 2;

    const ctx = mask.getContext("2d")!;
    const r = (brushSize / coverScale) * (widthPx / Math.max(300, rect.width));
    const grad = ctx.createRadialGradient(sx, sy, r * brushHardness, sx, sy, r);

    ctx.save();
    if (brushMode === "erase") {
      ctx.globalCompositeOperation = "destination-out";
      grad.addColorStop(0, "rgba(0,0,0,1)");
      grad.addColorStop(1, "rgba(0,0,0,0)");
    } else {
      ctx.globalCompositeOperation = "source-over";
      grad.addColorStop(0, "rgba(255,255,255,1)");
      grad.addColorStop(1, "rgba(255,255,255,0)");
    }
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(sx, sy, r, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    // Force lightweight re-render
    onUpdatePortrait(activePortrait.id, (p) => ({ ...p }));
  };

  const handleCanvasPointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (activeTool === "print") return;
    if (activeTool === "refine") {
      if (!activePortrait.maskCanvas) return;
      e.currentTarget.setPointerCapture(e.pointerId);
      const ctx = activePortrait.maskCanvas.getContext("2d")!;
      const snap = ctx.getImageData(
        0,
        0,
        activePortrait.maskCanvas.width,
        activePortrait.maskCanvas.height
      );
      onUpdatePortrait(activePortrait.id, (p) => ({
        ...p,
        maskHistory: [...p.maskHistory.slice(-9), snap],
        maskFuture: [],
      }));
      paintingRef.current = true;
      paintMaskAtEvent(e);
      return;
    }

    e.currentTarget.setPointerCapture(e.pointerId);
    draggingRef.current = {
      startX: e.clientX,
      startY: e.clientY,
      origX: activePortrait.transform.x,
      origY: activePortrait.transform.y,
    };
  };

  const handleCanvasPointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (activeTool === "refine" && paintingRef.current) {
      paintMaskAtEvent(e);
      return;
    }
    const drag = draggingRef.current;
    if (!drag) return;
    const rect = e.currentTarget.getBoundingClientRect();
    const dx = ((e.clientX - drag.startX) / Math.max(100, rect.width)) * 2;
    const dy = ((e.clientY - drag.startY) / Math.max(100, rect.height)) * 2;
    const nextX = Math.max(-1, Math.min(1, drag.origX + dx));
    const nextY = Math.max(-1, Math.min(1, drag.origY + dy));
    onUpdatePortrait(activePortrait.id, (p) => ({
      ...p,
      transform: {
        ...p.transform,
        x: nextX,
        y: nextY,
      },
    }));
  };

  const handleCanvasPointerUp = () => {
    draggingRef.current = null;
    paintingRef.current = false;
  };

  const handleAutoEnhance = () => {
    onUpdatePortrait(activePortrait.id, (p) => ({
      ...p,
      adjustments: {
        ...p.adjustments,
        brightness: 6,
        contrast: 8,
        exposure: 4,
        shadows: 12,
        sharpness: 18,
      },
    }));
    onShowNotice(c.notices.autoEnhance);
  };

  const updateAdj = (patch: Partial<PhotoAdjustments>) => {
    onUpdatePortrait(activePortrait.id, (p) => ({
      ...p,
      adjustments: { ...p.adjustments, ...patch },
    }));
  };

  const canUndo =
    activeTool === "refine"
      ? activePortrait.maskHistory.length > 0
      : activePortrait.transformHistory.length > 0;
  const canRedo =
    activeTool === "refine"
      ? activePortrait.maskFuture.length > 0
      : activePortrait.transformFuture.length > 0;

  const undoRedoRef = useRef({ handleUndo, handleRedo, canUndo, canRedo });
  useEffect(() => {
    undoRedoRef.current = { handleUndo, handleRedo, canUndo, canRedo };
  });

  useEffect(() => {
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
        if (e.shiftKey) {
          if (undoRedoRef.current.canRedo) undoRedoRef.current.handleRedo();
        } else {
          if (undoRedoRef.current.canUndo) undoRedoRef.current.handleUndo();
        }
      } else if (e.ctrlKey && e.key.toLowerCase() === "y") {
        e.preventDefault();
        if (undoRedoRef.current.canRedo) undoRedoRef.current.handleRedo();
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, []);

  const bgPresetCopy = c.bgPresets as Record<string, string>;
  const activeBgLabel =
    activePortrait.bgPreset === "original"
      ? c.original
      : activePortrait.bgPreset === "transparent"
        ? c.transparentAria
        : activePortrait.bgPreset === "custom"
          ? activePortrait.customBgHex.toUpperCase()
          : (bgPresetCopy[activePortrait.bgPreset] ?? activePortrait.bgPreset);

  const guideColors: Record<keyof CompositionGuides, string> = {
    centerLine: "var(--palette-lime)",
    eyeLevel: "var(--palette-green)",
    headBoundary: "var(--outline)",
    shoulderLine: "var(--palette-orange)",
    ruleOfThirds: "var(--muted)",
    safeArea: "var(--error)",
  };

  const adjustZoom = (delta: number) => {
    const nextZoom = Math.max(
      0.5,
      Math.min(3, Math.round((activePortrait.transform.zoom + delta) * 100) / 100)
    );
    pushTransform({ ...activePortrait.transform, zoom: nextZoom });
  };

  return (
    <div className={styles.editorShell}>
      {/* Top Studio Toolbar */}
      <div className={styles.editorTopBar}>
        <div className={styles.toolGroup}>
          <ActionButton size="sm" variant="secondary" onClick={onBackToUpload}>
            <ArrowLeft size={14} /> {c.uploadBtn}
          </ActionButton>
          {portraits.length > 1 ? (
            <CustomSelect
              ariaLabel={c.selectPhotoAria}
              value={activePortrait.id}
              onChange={onSelectPortrait}
              options={portraits.map((p) => ({ value: p.id, label: p.name }))}
            />
          ) : (
            <span className={styles.fileNamePill} title={activePortrait.name}>
              {activePortrait.name}
            </span>
          )}
          <ActionButton
            iconOnly
            size="sm"
            variant="secondary"
            onClick={onAddPhotos}
            aria-label={c.uploadBtn}
            title={c.uploadBtn}
          >
            <ImagePlus size={14} />
          </ActionButton>
        </div>

        <div className={styles.toolGroup}>
          <ActionButton
            size="sm"
            variant="secondary"
            disabled={!canUndo}
            onClick={handleUndo}
            title={`${c.undo} (⌘Z)`}
          >
            <Undo2 size={13} /> {c.undo}
          </ActionButton>
          <ActionButton
            size="sm"
            variant="secondary"
            disabled={!canRedo}
            onClick={handleRedo}
            title={`${c.redo} (⇧⌘Z)`}
          >
            <Redo2 size={13} /> {c.redo}
          </ActionButton>
          <ActionButton
            size="sm"
            variant="secondary"
            onClick={handleReset}
            title={c.notices.reset}
          >
            <RotateCcw size={13} /> {c.reset}
          </ActionButton>
          <ActionButton
            size="sm"
            variant="secondary"
            active={compareBefore}
            onClick={() => setCompareBefore((b) => !b)}
          >
            {compareBefore ? <EyeOff size={13} /> : <Eye size={13} />}
            {compareBefore ? c.showResult : c.original}
          </ActionButton>
          <ActionButton
            iconOnly
            size="sm"
            variant="secondary"
            onClick={() => setFullscreen(true)}
            aria-label={c.fullscreenAria}
            title={c.fullscreenAria}
          >
            <Maximize2 size={13} />
          </ActionButton>
          <ActionButton size="sm" variant="primary" onClick={onGoToExport}>
            <Download size={14} /> {c.downloadPrintBtn}
          </ActionButton>
        </div>
      </div>

      {/* 3-Region Studio Grid */}
      <div className={styles.studioGrid}>
        {/* Left Tool Rail */}
        <nav className={styles.toolRail} aria-label={c.toolRailAria}>
          {(Object.keys(TOOL_ICONS) as EditorTool[]).map((toolId) => (
            <button
              key={toolId}
              type="button"
              className={`${styles.railBtn} ${
                activeTool === toolId ? styles.railBtnActive : ""
              }`}
              onClick={() => onChangeTool(toolId)}
            >
              {TOOL_ICONS[toolId]}
              <span>{c.toolLabels[toolId]}</span>
            </button>
          ))}
        </nav>

        {/* Center Canvas */}
        <div className={styles.canvasColumn}>
          <div className={styles.canvasWorkspace}>
            <div className={styles.canvasMetaBar}>
              <span>
                {activeTool === "print"
                  ? c.paperMeta
                      .replace("{paper}", printConfig.paper.toUpperCase())
                      .replace("{w}", printPlan.paperWidthCm.toFixed(1))
                      .replace("{h}", printPlan.paperHeightCm.toFixed(1))
                  : `${widthCm} × ${heightCm} cm · ${widthPx} × ${heightPx} px (${dpi} DPI)`}
              </span>

              <div
                ref={guidesMenuRef}
                className={styles.toolGroup}
                style={{ position: "relative" }}
              >
                {activeTool !== "print" && (
                  <button
                    type="button"
                    aria-expanded={showGuidesMenu}
                    className={`${styles.miniBtn} ${showGuidesMenu ? styles.miniBtnActive : ""}`}
                    onClick={() => setShowGuidesMenu((s) => !s)}
                  >
                    <Grid size={13} /> {c.guidesBtn}
                  </button>
                )}

                {showGuidesMenu && (
                  <div className={styles.guidesMenu}>
                    {(c.guideLabels as [keyof CompositionGuides, string][]).map(
                      ([key, label]) => (
                        <label key={key} className={styles.guideMenuRow}>
                          <Checkbox
                            checked={guides[key]}
                            onChange={(e) =>
                              setGuides((g) => ({ ...g, [key]: e.target.checked }))
                            }
                          />
                          <span>{label}</span>
                          <span
                            className={styles.guideSwatch}
                            style={{ borderTopColor: guideColors[key] }}
                            aria-hidden="true"
                          />
                        </label>
                      )
                    )}
                  </div>
                )}
              </div>
            </div>

            <div className={styles.canvasCheckerWrap}>
              <canvas
                ref={canvasRef}
                className={styles.studioCanvas}
                style={{
                  cursor:
                    activeTool === "print"
                      ? "default"
                      : activeTool === "refine"
                        ? "crosshair"
                        : "grab",
                }}
                onPointerDown={handleCanvasPointerDown}
                onPointerMove={handleCanvasPointerMove}
                onPointerUp={handleCanvasPointerUp}
                onPointerCancel={handleCanvasPointerUp}
              />

              {/* Non-exported Composition Guides Overlay */}
              {activeTool !== "print" && !compareBefore && (
                <svg
                  viewBox="0 0 100 100"
                  preserveAspectRatio="none"
                  className={styles.guidesOverlay}
                  aria-hidden="true"
                >
                  {guides.centerLine && (
                    <line
                      x1="50"
                      y1="0"
                      x2="50"
                      y2="100"
                      stroke="var(--palette-lime)"
                      strokeWidth="0.6"
                      strokeDasharray="2 2"
                    />
                  )}
                  {guides.eyeLevel && (
                    <line
                      x1="0"
                      y1="42"
                      x2="100"
                      y2="42"
                      stroke="var(--palette-green)"
                      strokeWidth="0.6"
                      strokeDasharray="3 2"
                    />
                  )}
                  {guides.headBoundary && (
                    <ellipse
                      cx="50"
                      cy="40"
                      rx="22"
                      ry="26"
                      fill="none"
                      stroke={BRAND_COLORS.surface}
                      strokeWidth="0.6"
                      strokeDasharray="2 2"
                      opacity="0.8"
                    />
                  )}
                  {guides.shoulderLine && (
                    <line
                      x1="0"
                      y1="74"
                      x2="100"
                      y2="74"
                      stroke="var(--palette-orange)"
                      strokeWidth="0.6"
                      strokeDasharray="3 2"
                    />
                  )}
                  {guides.ruleOfThirds && (
                    <g stroke={BRAND_COLORS.surface} strokeWidth="0.4" opacity="0.55">
                      <line x1="33.3" y1="0" x2="33.3" y2="100" />
                      <line x1="66.6" y1="0" x2="66.6" y2="100" />
                      <line x1="0" y1="33.3" x2="100" y2="33.3" />
                      <line x1="0" y1="66.6" x2="100" y2="66.6" />
                    </g>
                  )}
                  {guides.safeArea && (
                    <rect
                      x="6"
                      y="6"
                      width="88"
                      height="88"
                      fill="none"
                      stroke="var(--error)"
                      strokeWidth="0.7"
                      strokeDasharray="2 2"
                    />
                  )}
                </svg>
              )}
            </div>

            {activeTool === "print" ? (
              printPlan.totalPages > 1 ? (
                <div className={styles.toolGroup}>
                  <button
                    type="button"
                    className={styles.miniBtn}
                    disabled={printPagePreview === 0}
                    onClick={() => setPrintPagePreview((p) => Math.max(0, p - 1))}
                  >
                    {c.prevPage}
                  </button>
                  <span style={{ fontSize: 12, fontWeight: 700 }}>
                    {c.pageOf
                      .replace("{cur}", String(printPagePreview + 1))
                      .replace("{total}", String(printPlan.totalPages))}
                  </span>
                  <button
                    type="button"
                    className={styles.miniBtn}
                    disabled={printPagePreview >= printPlan.totalPages - 1}
                    onClick={() => setPrintPagePreview((p) => p + 1)}
                  >
                    {c.nextPage}
                  </button>
                </div>
              ) : null
            ) : (
              <div className={styles.canvasFooterBar}>
                <span className={styles.hintText}>{c.dragHint}</span>
                <div className={styles.toolGroup}>
                  <div className={styles.zoomQuickBar}>
                    <button
                      type="button"
                      className={styles.iconMiniBtn}
                      aria-label={`${c.zoomLabel} -`}
                      onClick={() => adjustZoom(-0.1)}
                    >
                      <ZoomOut size={13} />
                    </button>
                    <span className={styles.zoomPct}>
                      {Math.round(activePortrait.transform.zoom * 100)}%
                    </span>
                    <button
                      type="button"
                      className={styles.iconMiniBtn}
                      aria-label={`${c.zoomLabel} +`}
                      onClick={() => adjustZoom(0.1)}
                    >
                      <ZoomIn size={13} />
                    </button>
                  </div>
                  <button
                    type="button"
                    className={styles.miniBtn}
                    onClick={() => {
                      const smart = computeSmartFitTransform(
                        activePortrait,
                        widthPx / heightPx
                      );
                      pushTransform(smart);
                      onShowNotice(c.notices.smartFit);
                    }}
                  >
                    <ScanLine size={12} /> {c.smartFitBtn}
                  </button>
                </div>
              </div>
            )}
          </div>

          {/* Photo Quality Assistant (compact above-the-fold status strip) */}
          <div className={styles.qualityStrip}>
            {qualityChecks.map((qc) => (
              <div
                key={qc.id}
                className={`${styles.qualityPill} ${
                  qc.status === "ok" ? "" : styles.qualityPillWarn
                }`}
              >
                {qc.status === "ok" ? (
                  <CheckCircle2 size={14} aria-hidden="true" />
                ) : (
                  <AlertTriangle size={14} aria-hidden="true" />
                )}
                <span>
                  {qc.message}{" "}
                  <em className={styles.qualityKind}>
                    ({qc.kind === "deterministic" ? c.kindDimension : c.kindVisual})
                  </em>
                </span>
              </div>
            ))}
          </div>
        </div>

        {/* Right Contextual Properties Panel */}
        <aside className={styles.propsPanel} aria-label={c.propsAria}>
          {activeTool === "size" && (
            <>
              <h2 className={styles.propsTitle}>{c.sizeTitle}</h2>

              <div className={styles.field}>
                <span className={styles.fieldLabel}>
                  <span>{c.dpiLabel}</span>
                  <span className={styles.fieldValueTag}>{dpi} DPI</span>
                </span>
                <div style={{ display: "grid", gridTemplateColumns: "1fr 72px", gap: 6 }}>
                  <SegmentedTabs
                    size="sm"
                    value={[150, 300, 600].includes(dpi) ? String(dpi) : "custom"}
                    onChange={(v) => {
                      if (v !== "custom") onChangeDpi(Number(v));
                    }}
                    options={[
                      { value: "150", label: "150" },
                      { value: "300", label: "300" },
                      { value: "600", label: "600" },
                    ]}
                  />
                  <NumberInput
                    className={styles.input}
                    aria-label={c.dpiLabel}
                    min={72}
                    max={1200}
                    value={dpi}
                    onChange={(e) =>
                      onChangeDpi(
                        Math.max(72, Math.min(1200, Number(e.target.value) || 300))
                      )
                    }
                  />
                </div>
              </div>

              <div className={styles.sizeGrid}>
                {PHOTO_SIZE_PRESETS.filter((p) => p.id !== "custom").map((preset) => {
                  const isActive = presetId === preset.id;
                  const ratio = preset.width / preset.height;
                  const frameH = 22;
                  const frameW = Math.max(14, Math.min(28, Math.round(frameH * ratio)));
                  const translated =
                    c.sizePresets[preset.id as keyof typeof c.sizePresets];
                  return (
                    <button
                      key={preset.id}
                      type="button"
                      aria-pressed={isActive}
                      className={`${styles.sizeCard} ${
                        isActive ? styles.sizeCardActive : ""
                      }`}
                      onClick={() => onChangePreset(preset.id)}
                    >
                      <span
                        className={styles.sizeFrame}
                        style={{ width: frameW, height: frameH }}
                        aria-hidden="true"
                      />
                      <strong style={{ fontSize: 12 }}>
                        {translated?.label ?? preset.label}
                      </strong>
                      <span
                        style={{ fontSize: 10, color: "var(--muted)", lineHeight: 1.3 }}
                      >
                        {translated?.useCase ?? preset.useCase}
                      </span>
                    </button>
                  );
                })}
                <button
                  type="button"
                  aria-pressed={presetId === "custom"}
                  className={`${styles.sizeCard} ${styles.sizeCardFull} ${
                    presetId === "custom" ? styles.sizeCardActive : ""
                  }`}
                  onClick={() => onChangePreset("custom")}
                >
                  <Ruler size={15} aria-hidden="true" />
                  <strong style={{ fontSize: 12 }}>{c.customSize}</strong>
                  <span style={{ fontSize: 10.5, color: "var(--muted)" }}>
                    ({c.customUnitsHint})
                  </span>
                </button>
              </div>

              {presetId === "custom" && (
                <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 8 }}>
                  <label className={styles.field}>
                    <span className={styles.fieldLabel}>{c.widthLabel}</span>
                    <NumberInput
                      className={styles.input}
                      min={1}
                      value={customDim.width}
                      onChange={(e) =>
                        onChangeCustomDim({
                          ...customDim,
                          width: Math.max(1, Number(e.target.value) || 1),
                        })
                      }
                    />
                  </label>
                  <label className={styles.field}>
                    <span className={styles.fieldLabel}>{c.heightLabel}</span>
                    <NumberInput
                      className={styles.input}
                      min={1}
                      value={customDim.height}
                      onChange={(e) =>
                        onChangeCustomDim({
                          ...customDim,
                          height: Math.max(1, Number(e.target.value) || 1),
                        })
                      }
                    />
                  </label>
                  <div style={{ gridColumn: "1 / -1" }}>
                    <SegmentedTabs
                      size="sm"
                      value={customDim.unit}
                      onChange={(u) =>
                        onChangeCustomDim({ ...customDim, unit: u as SizeUnit })
                      }
                      options={[...c.unitOptions]}
                    />
                  </div>
                </div>
              )}

              <p className={styles.hintText}>{c.sizeHint}</p>
            </>
          )}

          {activeTool === "background" && (
            <>
              <h2 className={styles.propsTitle}>{c.bgTitle}</h2>

              {segmentingPct !== null ? (
                <Alert
                  variant="info"
                  action={
                    <ActionButton
                      size="sm"
                      variant="secondary"
                      onClick={() => segmentAbortRef.current?.abort()}
                    >
                      {c.cancel}
                    </ActionButton>
                  }
                >
                  {c.removingBg.replace("{pct}", String(segmentingPct))}
                </Alert>
              ) : (
                <ActionButton
                  variant="primary"
                  onClick={() => void handleRemoveBackground()}
                >
                  <Eraser size={15} />
                  {activePortrait.maskCanvas ? c.reprocessBg : c.autoRemoveBg}
                </ActionButton>
              )}

              <div className={styles.field}>
                <span className={styles.fieldLabel}>
                  <span>{c.bgColorLabel}</span>
                  <span className={styles.fieldValueTag}>{activeBgLabel}</span>
                </span>
                <div className={styles.swatchRow}>
                  <button
                    type="button"
                    aria-pressed={activePortrait.bgPreset === "original"}
                    className={`${styles.miniBtn} ${
                      activePortrait.bgPreset === "original" ? styles.miniBtnActive : ""
                    }`}
                    onClick={() => void selectBgPreset("original")}
                  >
                    {c.original}
                  </button>
                  {BACKGROUND_PRESETS.map((bg) => {
                    const label =
                      c.bgPresets[bg.id as keyof typeof c.bgPresets] ?? bg.label;
                    return (
                      <button
                        key={bg.id}
                        type="button"
                        aria-label={label}
                        aria-pressed={activePortrait.bgPreset === bg.id}
                        title={label}
                        className={`${styles.swatchBtn} ${
                          activePortrait.bgPreset === bg.id ? styles.swatchBtnActive : ""
                        }`}
                        style={{ background: bg.hex }}
                        onClick={() => void selectBgPreset(bg.id)}
                      />
                    );
                  })}
                  <button
                    type="button"
                    aria-label={c.transparentAria}
                    title={c.transparentTitle}
                    className={`${styles.swatchBtn} ${
                      activePortrait.bgPreset === "transparent"
                        ? styles.swatchBtnActive
                        : ""
                    }`}
                    style={{
                      background: `repeating-conic-gradient(${BRAND_COLORS.mutedDark} 0% 25%, ${BRAND_COLORS.white} 0% 50%) 50% / 10px 10px`,
                    }}
                    onClick={() => void selectBgPreset("transparent")}
                  />
                  <ColorPicker
                    aria-label={c.customColorAria}
                    value={activePortrait.customBgHex}
                    onChange={(hex) => void selectBgPreset("custom", hex)}
                    style={{
                      width: 32,
                      height: 32,
                      border: "none",
                      background: "none",
                      cursor: "pointer",
                    }}
                  />
                </div>
              </div>

              {activePortrait.recentBgColors.length > 0 && (
                <div className={styles.field}>
                  <span className={styles.fieldLabel}>{c.recentColors}</span>
                  <div className={styles.swatchRow}>
                    {activePortrait.recentBgColors.map((hex) => (
                      <button
                        key={hex}
                        type="button"
                        className={styles.swatchBtn}
                        style={{ background: hex }}
                        onClick={() => void selectBgPreset("custom", hex)}
                      />
                    ))}
                  </div>
                </div>
              )}

              <p className={styles.hintText}>{c.bgHint}</p>
            </>
          )}

          {activeTool === "position" && (
            <>
              <h2 className={styles.propsTitle}>{c.positionTitle}</h2>
              <ActionButton
                variant="secondary"
                onClick={() => {
                  const smart = computeSmartFitTransform(
                    activePortrait,
                    widthPx / heightPx
                  );
                  pushTransform(smart);
                  onShowNotice(c.notices.smartFit);
                }}
              >
                <ScanLine size={15} /> {c.smartFitBtn}
              </ActionButton>

              <div className={styles.field}>
                <span className={styles.fieldLabel}>
                  <span>{c.zoomLabel}</span>
                  <span>{Math.round(activePortrait.transform.zoom * 100)}%</span>
                </span>
                <div className={styles.sliderRow}>
                  <RangeInput
                    min={50}
                    max={300}
                    value={Math.round(activePortrait.transform.zoom * 100)}
                    onChange={(e) =>
                      onUpdatePortrait(activePortrait.id, (p) => ({
                        ...p,
                        transform: { ...p.transform, zoom: Number(e.target.value) / 100 },
                      }))
                    }
                  />
                  <NumberInput
                    className={styles.input}
                    min={50}
                    max={300}
                    value={Math.round(activePortrait.transform.zoom * 100)}
                    onChange={(e) =>
                      onUpdatePortrait(activePortrait.id, (p) => ({
                        ...p,
                        transform: {
                          ...p.transform,
                          zoom:
                            Math.max(50, Math.min(300, Number(e.target.value) || 100)) /
                            100,
                        },
                      }))
                    }
                  />
                </div>
              </div>

              <div className={styles.field}>
                <span className={styles.fieldLabel}>
                  <span>{c.straightenLabel}</span>
                  <span>{activePortrait.transform.straighten}°</span>
                </span>
                <RangeInput
                  min={-30}
                  max={30}
                  value={activePortrait.transform.straighten}
                  onChange={(e) =>
                    onUpdatePortrait(activePortrait.id, (p) => ({
                      ...p,
                      transform: { ...p.transform, straighten: Number(e.target.value) },
                    }))
                  }
                />
              </div>

              <div className={styles.toolGroup}>
                <button
                  type="button"
                  className={styles.miniBtn}
                  onClick={() =>
                    pushTransform({
                      ...activePortrait.transform,
                      baseRotation: (activePortrait.transform.baseRotation + 90) % 360,
                    })
                  }
                >
                  <RotateCw size={13} /> {c.rotate90}
                </button>
                <button
                  type="button"
                  className={styles.miniBtn}
                  onClick={() =>
                    pushTransform({
                      ...activePortrait.transform,
                      flipX: !activePortrait.transform.flipX,
                    })
                  }
                >
                  <FlipHorizontal size={13} /> {c.flipHorizontal}
                </button>
                <button
                  type="button"
                  className={styles.miniBtn}
                  onClick={() => pushTransform(createDefaultTransform())}
                >
                  {c.recenter}
                </button>
              </div>
              <p className={styles.hintText}>{c.dragHint}</p>
            </>
          )}

          {activeTool === "adjust" && (
            <>
              <h2 className={styles.propsTitle}>{c.adjustTitle}</h2>
              <ActionButton variant="secondary" size="sm" onClick={handleAutoEnhance}>
                <SlidersHorizontal size={14} /> {c.autoEnhanceBtn}
              </ActionButton>

              {(
                c.adjustSliders as [keyof PhotoAdjustments, string, number, number][]
              ).map(([key, label, min, max]) => (
                <div key={key} className={styles.field}>
                  <span className={styles.fieldLabel}>
                    <span>{label}</span>
                    <span>{activePortrait.adjustments[key]}</span>
                  </span>
                  <RangeInput
                    min={min}
                    max={max}
                    value={activePortrait.adjustments[key]}
                    onChange={(e) => updateAdj({ [key]: Number(e.target.value) })}
                  />
                </div>
              ))}

              <button
                type="button"
                className={styles.miniBtn}
                onClick={() =>
                  onUpdatePortrait(activePortrait.id, (p) => ({
                    ...p,
                    adjustments: createDefaultAdjustments(),
                  }))
                }
              >
                {c.resetAdjustments}
              </button>
            </>
          )}

          {activeTool === "refine" && (
            <>
              <h2 className={styles.propsTitle}>{c.refineTitle}</h2>
              {!activePortrait.maskCanvas ? (
                <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
                  <p className={styles.hintText}>{c.refineNeedBg}</p>
                  <ActionButton
                    variant="primary"
                    onClick={() => void handleRemoveBackground()}
                  >
                    <Eraser size={14} /> {c.removeBgBtn}
                  </ActionButton>
                </div>
              ) : (
                <>
                  <div className={styles.toolGroup}>
                    <ActionButton
                      size="sm"
                      variant={brushMode === "erase" ? "primary" : "secondary"}
                      onClick={() => setBrushMode("erase")}
                    >
                      <Eraser size={13} /> {c.eraseBgBtn}
                    </ActionButton>
                    <ActionButton
                      size="sm"
                      variant={brushMode === "restore" ? "primary" : "secondary"}
                      onClick={() => setBrushMode("restore")}
                    >
                      <Brush size={13} /> {c.restoreSubjectBtn}
                    </ActionButton>
                  </div>

                  <div className={styles.field}>
                    <span className={styles.fieldLabel}>
                      <span>{c.brushSize}</span>
                      <span>{brushSize} px</span>
                    </span>
                    <RangeInput
                      min={6}
                      max={80}
                      value={brushSize}
                      onChange={(e) => setBrushSize(Number(e.target.value))}
                    />
                  </div>

                  <div className={styles.field}>
                    <span className={styles.fieldLabel}>
                      <span>{c.edgeHardness}</span>
                      <span>{Math.round(brushHardness * 100)}%</span>
                    </span>
                    <RangeInput
                      min={20}
                      max={100}
                      value={Math.round(brushHardness * 100)}
                      onChange={(e) => setBrushHardness(Number(e.target.value) / 100)}
                    />
                  </div>

                  <label
                    style={{
                      display: "flex",
                      alignItems: "center",
                      gap: 8,
                      fontSize: 12,
                      fontWeight: 700,
                    }}
                  >
                    <Checkbox
                      checked={inspectMask}
                      onChange={(e) => setInspectMask(e.target.checked)}
                    />
                    {c.inspectMask}
                  </label>

                  <button
                    type="button"
                    className={styles.miniBtn}
                    onClick={() => void handleRemoveBackground()}
                  >
                    {c.resetMask}
                  </button>
                </>
              )}
            </>
          )}

          {activeTool === "print" && (
            <>
              <h2 className={styles.propsTitle}>{c.printDesignerTitle}</h2>
              <div className={styles.field}>
                <span className={styles.fieldLabel}>{c.paperSizeLabel}</span>
                <CustomSelect
                  ariaLabel={c.paperSizeLabel}
                  value={printConfig.paper}
                  onChange={(v) =>
                    onUpdatePrintConfig({ paper: v as PrintSheetConfig["paper"] })
                  }
                  options={[
                    ...PAPER_PRESETS.map((p) => ({
                      value: p.id,
                      label:
                        c.paperPresets[p.id as keyof typeof c.paperPresets] ?? p.label,
                    })),
                    { value: "custom", label: c.customCm },
                  ]}
                />
              </div>

              {printConfig.paper === "custom" && (
                <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 8 }}>
                  <label className={styles.field}>
                    <span className={styles.fieldLabel}>{c.widthCmLabel}</span>
                    <NumberInput
                      className={styles.input}
                      min={4}
                      max={60}
                      value={printConfig.customWidthCm}
                      onChange={(e) =>
                        onUpdatePrintConfig({
                          customWidthCm: Math.max(4, Number(e.target.value) || 10),
                        })
                      }
                    />
                  </label>
                  <label className={styles.field}>
                    <span className={styles.fieldLabel}>{c.heightCmLabel}</span>
                    <NumberInput
                      className={styles.input}
                      min={4}
                      max={60}
                      value={printConfig.customHeightCm}
                      onChange={(e) =>
                        onUpdatePrintConfig({
                          customHeightCm: Math.max(4, Number(e.target.value) || 15),
                        })
                      }
                    />
                  </label>
                </div>
              )}

              <SegmentedTabs
                size="sm"
                value={printConfig.orientation}
                onChange={(o) =>
                  onUpdatePrintConfig({
                    orientation: o as PrintSheetConfig["orientation"],
                  })
                }
                options={[...c.orientations]}
              />

              <div className={styles.field}>
                <span className={styles.fieldLabel}>{c.sizeQtyMix}</span>
                {(["2x3", "3x4", "4x6"] as const).map((pid) => {
                  const currentQty =
                    printConfig.items.find((i) => i.presetId === pid)?.quantity ?? 0;
                  return (
                    <div
                      key={pid}
                      style={{
                        display: "flex",
                        alignItems: "center",
                        justifyContent: "space-between",
                        gap: 8,
                        fontSize: 12,
                      }}
                    >
                      <strong>{pid.replace("x", " × ")} cm</strong>
                      <NumberInput
                        className={styles.input}
                        style={{ width: 72 }}
                        min={0}
                        max={40}
                        value={currentQty}
                        onChange={(e) => {
                          const qty = Math.max(
                            0,
                            Math.min(40, Number(e.target.value) || 0)
                          );
                          const others = printConfig.items.filter(
                            (i) => i.presetId !== pid
                          );
                          onUpdatePrintConfig({
                            items: [...others, { presetId: pid, quantity: qty }],
                          });
                        }}
                      />
                    </div>
                  );
                })}
              </div>

              <label
                style={{
                  display: "flex",
                  alignItems: "center",
                  gap: 8,
                  fontSize: 12,
                  fontWeight: 600,
                }}
              >
                <Checkbox
                  checked={printConfig.cutGuides}
                  onChange={(e) => onUpdatePrintConfig({ cutGuides: e.target.checked })}
                />
                {c.cutGuides}
              </label>
              <label
                style={{
                  display: "flex",
                  alignItems: "center",
                  gap: 8,
                  fontSize: 12,
                  fontWeight: 600,
                }}
              >
                <Checkbox
                  checked={printConfig.cropMarks}
                  onChange={(e) => onUpdatePrintConfig({ cropMarks: e.target.checked })}
                />
                {c.cropMarks}
              </label>
              <label
                style={{
                  display: "flex",
                  alignItems: "center",
                  gap: 8,
                  fontSize: 12,
                  fontWeight: 600,
                }}
              >
                <Checkbox
                  checked={printConfig.allowRotatePacking}
                  onChange={(e) =>
                    onUpdatePrintConfig({ allowRotatePacking: e.target.checked })
                  }
                />
                {c.autoRotatePack}
              </label>

              <ActionButton variant="primary" onClick={onGoToExport}>
                <Download size={15} /> {c.continueExport}
              </ActionButton>
            </>
          )}
        </aside>
      </div>

      {/* Mobile Bottom Navigation */}
      <nav className={styles.mobileNav} aria-label={c.mobileNavAria}>
        {(Object.keys(TOOL_ICONS) as EditorTool[]).map((toolId) => (
          <button
            key={toolId}
            type="button"
            className={`${styles.mobileNavBtn} ${
              activeTool === toolId ? styles.mobileNavBtnActive : ""
            }`}
            onClick={() => onChangeTool(toolId)}
          >
            {TOOL_ICONS[toolId]}
            <span>{c.toolLabels[toolId]}</span>
          </button>
        ))}
      </nav>

      {/* Fullscreen Preview */}
      {fullscreen && (
        <div
          className={styles.modalBackdrop}
          role="dialog"
          aria-modal="true"
          aria-label={c.fullscreenDialogAria}
        >
          <div
            style={{
              display: "flex",
              flexDirection: "column",
              gap: 12,
              maxWidth: "92vw",
              maxHeight: "92vh",
            }}
          >
            <div style={{ display: "flex", justifyContent: "flex-end" }}>
              <ActionButton
                size="sm"
                variant="secondary"
                onClick={() => setFullscreen(false)}
              >
                <X size={15} /> {c.close}
              </ActionButton>
            </div>
            <canvas
              ref={fullscreenCanvasRef}
              style={{
                maxWidth: "100%",
                maxHeight: "82vh",
                width: "auto",
                height: "auto",
                borderRadius: 8,
              }}
            />
          </div>
        </div>
      )}
    </div>
  );
}
