"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { Pause, Play, RotateCcw } from "lucide-react";
import { RangeInput } from "@/components/ui/range-input";
import { ActionButton } from "@/components/ui/action-button";
import { useI18n } from "@/lib/i18n/context";
import type { Dictionary } from "@/lib/i18n/dictionaries";
import type { DocumentSide } from "../hooks/use-pdf-compare";
import { computePixelDiff } from "../lib/visual-diff";

type PdfCompareCopy = Dictionary["pdfCompare"];
import type {
  CompareMode,
  CompareSettings,
  PagePair,
  VisualSensitivity,
} from "../types";
import styles from "../styles.module.css";

const extraCopyByLocale = {
  en: {
    originalPageAlt: (p: number | null) => `Original page ${p ?? ""}`,
    revisedPageAlt: (p: number | null) => `Revised page ${p ?? ""}`,
    aVisible: "A: Visible",
    aHidden: "A: Hidden",
    originalOverlay: "Original overlay",
    revisedOverlay: "Revised overlay",
    revisedPage: "Revised page",
    originalPage: "Original page",
    swipeDividerAria: "Swipe comparison divider",
    activeSide: (side: "A" | "B", label: string) => `Active: ${side} (${label})`,
    blinkPreview: (side: "A" | "B") => `Blink preview ${side}`,
    sensitivity: {
      low: "low",
      balanced: "balanced",
      high: "high",
    },
    pxChanged: (px: string, pct: string) => `${px} px changed (${pct}%)`,
    visualMaskAlt: "Visual pixel difference mask",
  },
  id: {
    originalPageAlt: (p: number | null) => `Halaman asli ${p ?? ""}`,
    revisedPageAlt: (p: number | null) => `Halaman revisi ${p ?? ""}`,
    aVisible: "A: Tampil",
    aHidden: "A: Tersembunyi",
    originalOverlay: "Overlay asli",
    revisedOverlay: "Overlay revisi",
    revisedPage: "Halaman revisi",
    originalPage: "Halaman asli",
    swipeDividerAria: "Pembatas geser perbandingan",
    activeSide: (side: "A" | "B", label: string) => `Aktif: ${side} (${label})`,
    blinkPreview: (side: "A" | "B") => `Pratinjau kedip ${side}`,
    sensitivity: {
      low: "rendah",
      balanced: "seimbang",
      high: "tinggi",
    },
    pxChanged: (px: string, pct: string) => `${px} piksel berubah (${pct}%)`,
    visualMaskAlt: "Masker perbedaan piksel visual",
  },
} as const;

type Props = {
  copy: PdfCompareCopy;
  mode: CompareMode;
  pair: PagePair;
  zoom: number;
  syncScroll: boolean;
  settings: CompareSettings;
  onUpdateSettings: (next: CompareSettings) => void;
  getCachedPageCanvas: (
    side: DocumentSide,
    pageNumber: number,
    scale: number
  ) => Promise<HTMLCanvasElement | null>;
};

function CanvasPreview({
  canvas,
  alt,
  highlightRegions,
}: {
  canvas: HTMLCanvasElement | null;
  alt: string;
  highlightRegions?: Array<{ x: number; y: number; width: number; height: number }>;
}) {
  const hostRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const host = hostRef.current;
    if (!host) return;
    host.innerHTML = "";
    if (!canvas) return;
    const copyCanvas = document.createElement("canvas");
    copyCanvas.width = canvas.width;
    copyCanvas.height = canvas.height;
    copyCanvas.className = styles.pageCanvas;
    copyCanvas.setAttribute("aria-label", alt);
    const ctx = copyCanvas.getContext("2d");
    if (ctx) ctx.drawImage(canvas, 0, 0);
    host.appendChild(copyCanvas);
  }, [canvas, alt]);

  if (!canvas) {
    return <p className={styles.dropDesc}>—</p>;
  }

  return (
    <div className={styles.canvasWrap}>
      <div ref={hostRef} />
      {highlightRegions?.length ? (
        <svg
          className={styles.overlayLayer}
          viewBox="0 0 1 1"
          preserveAspectRatio="none"
          aria-hidden="true"
        >
          {highlightRegions.map((r, i) => (
            <rect
              key={i}
              x={r.x}
              y={r.y}
              width={r.width}
              height={r.height}
              fill="rgba(168, 85, 247, 0.22)"
              stroke="rgba(168, 85, 247, 0.75)"
              strokeWidth={0.003}
            />
          ))}
        </svg>
      ) : null}
    </div>
  );
}

export function ComparisonModeView({
  copy,
  mode,
  pair,
  zoom,
  syncScroll,
  settings,
  onUpdateSettings,
  getCachedPageCanvas,
}: Props) {
  const { locale } = useI18n();
  const extra = extraCopyByLocale[locale];
  const [canvasA, setCanvasA] = useState<HTMLCanvasElement | null>(null);
  const [canvasB, setCanvasB] = useState<HTMLCanvasElement | null>(null);
  const [overlayOpacity, setOverlayOpacity] = useState(50);
  const [overlayShowA, setOverlayShowA] = useState(true);
  const [swipePos, setSwipePos] = useState(50);
  const [blinkPlaying, setBlinkPlaying] = useState(false);
  const [blinkInterval, setBlinkInterval] = useState(900);
  const [blinkActive, setBlinkActive] = useState<"A" | "B">("A");
  const [textViewStyle, setTextViewStyle] = useState<"side-by-side" | "inline">("inline");
  const [changesOnly, setChangesOnly] = useState(false);

  const paneARef = useRef<HTMLDivElement>(null);
  const paneBRef = useRef<HTMLDivElement>(null);
  const syncingRef = useRef(false);

  useEffect(() => {
    let active = true;
    const renderScale = Math.max(0.5, Math.min(2.2, zoom * 1.25));

    void Promise.all([
      pair.originalPage
        ? getCachedPageCanvas("A", pair.originalPage, renderScale)
        : Promise.resolve(null),
      pair.revisedPage
        ? getCachedPageCanvas("B", pair.revisedPage, renderScale)
        : Promise.resolve(null),
    ]).then(([a, b]) => {
      if (!active) return;
      setCanvasA(a);
      setCanvasB(b);
    });

    return () => {
      active = false;
    };
  }, [pair.originalPage, pair.revisedPage, zoom, getCachedPageCanvas]);

  // Blink mode: paused by default, respects reduced motion and tab visibility
  useEffect(() => {
    if (mode !== "blink") {
      setBlinkPlaying(false);
      return;
    }
    const reduced =
      typeof window !== "undefined" &&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (reduced || !blinkPlaying) return;

    const onVisibility = () => {
      if (document.hidden) setBlinkPlaying(false);
    };
    document.addEventListener("visibilitychange", onVisibility);
    const id = setInterval(() => {
      setBlinkActive((prev) => (prev === "A" ? "B" : "A"));
    }, blinkInterval);

    return () => {
      clearInterval(id);
      document.removeEventListener("visibilitychange", onVisibility);
    };
  }, [mode, blinkPlaying, blinkInterval]);

  const handleSyncScroll = (source: "A" | "B") => {
    if (!syncScroll || syncingRef.current) return;
    const src = source === "A" ? paneARef.current : paneBRef.current;
    const dst = source === "A" ? paneBRef.current : paneARef.current;
    if (!src || !dst) return;

    syncingRef.current = true;
    const maxSrcY = Math.max(1, src.scrollHeight - src.clientHeight);
    const maxDstY = Math.max(1, dst.scrollHeight - dst.clientHeight);
    dst.scrollTop = (src.scrollTop / maxSrcY) * maxDstY;
    requestAnimationFrame(() => {
      syncingRef.current = false;
    });
  };

  const visualDiffCanvas = useMemo(() => {
    if (mode !== "visual-diff" || !canvasA || !canvasB) return null;
    const w = Math.min(canvasA.width, canvasB.width);
    const h = Math.min(canvasA.height, canvasB.height);
    const ctxA = canvasA.getContext("2d");
    const ctxB = canvasB.getContext("2d");
    if (!ctxA || !ctxB || w <= 0 || h <= 0) return null;

    const imgA = ctxA.getImageData(0, 0, w, h);
    const imgB = ctxB.getImageData(0, 0, w, h);
    const diff = computePixelDiff(
      imgA.data,
      imgB.data,
      w,
      h,
      settings.visual.sensitivity,
      settings.visual.antialiasingTolerance
    );

    const outCanvas = document.createElement("canvas");
    outCanvas.width = w;
    outCanvas.height = h;
    const outCtx = outCanvas.getContext("2d");
    if (outCtx) {
      if (settings.visual.showBackground) {
        outCtx.drawImage(canvasB, 0, 0, w, h);
      }
      if (settings.visual.showMask) {
        const maskCanvas = document.createElement("canvas");
        maskCanvas.width = w;
        maskCanvas.height = h;
        const mCtx = maskCanvas.getContext("2d");
        if (mCtx) {
          mCtx.putImageData(
            new ImageData(new Uint8ClampedArray(diff.maskPixels), w, h),
            0,
            0
          );
          outCtx.save();
          outCtx.globalAlpha = settings.visual.highlightOpacity;
          outCtx.drawImage(maskCanvas, 0, 0);
          outCtx.restore();
        }
      }
    }
    return { canvas: outCanvas, metrics: diff.metrics };
  }, [
    mode,
    canvasA,
    canvasB,
    settings.visual.sensitivity,
    settings.visual.antialiasingTolerance,
    settings.visual.showBackground,
    settings.visual.showMask,
    settings.visual.highlightOpacity,
  ]);

  if (mode === "side-by-side") {
    return (
      <div className={styles.sideBySideGrid}>
        <div
          ref={paneARef}
          className={styles.docPane}
          onScroll={() => handleSyncScroll("A")}
        >
          <div className={styles.docPaneHeader}>
            <span>A · {copy.originalLabel}</span>
            <span>{pair.originalPage ? `p.${pair.originalPage}` : "—"}</span>
          </div>
          <CanvasPreview
            canvas={canvasA}
            alt={extra.originalPageAlt(pair.originalPage)}
          />
        </div>

        <div
          ref={paneBRef}
          className={styles.docPane}
          onScroll={() => handleSyncScroll("B")}
        >
          <div className={styles.docPaneHeader}>
            <span>B · {copy.revisedLabel}</span>
            <span>{pair.revisedPage ? `p.${pair.revisedPage}` : "—"}</span>
          </div>
          <CanvasPreview
            canvas={canvasB}
            alt={extra.revisedPageAlt(pair.revisedPage)}
            highlightRegions={pair.visualDiff?.regions}
          />
        </div>
      </div>
    );
  }

  if (mode === "overlay") {
    return (
      <div className={styles.root}>
        <div className={styles.viewerSubbar}>
          <label className={styles.footerGroup}>
            <span>{copy.overlayOpacity}: {overlayOpacity}%</span>
            <RangeInput
              min={0}
              max={100}
              value={overlayOpacity}
              onChange={(e) => setOverlayOpacity(Number(e.target.value))}
            />
          </label>
          <ActionButton
            variant="secondary"
            onClick={() => setOverlayShowA((v) => !v)}
          >
            {overlayShowA ? extra.aVisible : extra.aHidden}
          </ActionButton>
        </div>

        <div className={styles.overlayStage}>
          {overlayShowA && <CanvasPreview canvas={canvasA} alt={extra.originalOverlay} />}
          {canvasB && (
            <div
              className={styles.overlayLayer}
              style={{ opacity: overlayOpacity / 100 }}
            >
              <CanvasPreview canvas={canvasB} alt={extra.revisedOverlay} />
            </div>
          )}
        </div>
      </div>
    );
  }

  if (mode === "swipe") {
    return (
      <div className={styles.root}>
        <div className={styles.viewerSubbar}>
          <span>
            {copy.originalLabel} ({swipePos}%) ↔ {copy.revisedLabel}
          </span>
          <ActionButton variant="secondary" onClick={() => setSwipePos(50)}>
            <RotateCcw size={13} />
            {copy.swipeReset}
          </ActionButton>
        </div>

        <div className={styles.swipeWrap}>
          <CanvasPreview canvas={canvasB} alt={extra.revisedPage} />
          <div
            className={styles.swipeClip}
            style={{ clipPath: `inset(0 ${100 - swipePos}% 0 0)` }}
          >
            <CanvasPreview canvas={canvasA} alt={extra.originalPage} />
          </div>
          <div className={styles.swipeDivider} style={{ left: `${swipePos}%` }}>
            <span className={styles.swipeHandle} aria-hidden="true">
              ↔
            </span>
          </div>
          <RangeInput
            min={0}
            max={100}
            value={swipePos}
            aria-label={extra.swipeDividerAria}
            overlay
            onChange={(e) => setSwipePos(Number(e.target.value))}
          />
        </div>
      </div>
    );
  }

  if (mode === "blink") {
    return (
      <div className={styles.root}>
        <div className={styles.viewerSubbar}>
          <div className={styles.footerGroup}>
            <ActionButton
              variant="primary"
              onClick={() => setBlinkPlaying((p) => !p)}
            >
              {blinkPlaying ? <Pause size={14} /> : <Play size={14} />}
              {blinkPlaying ? copy.blinkPause : copy.blinkPlay}
            </ActionButton>
            <ActionButton
              variant="secondary"
              onClick={() => {
                setBlinkPlaying(false);
                setBlinkActive((a) => (a === "A" ? "B" : "A"));
              }}
            >
              {blinkActive === "A"
                ? extra.activeSide("A", copy.originalLabel)
                : extra.activeSide("B", copy.revisedLabel)}
            </ActionButton>
          </div>
          <label className={styles.footerGroup}>
            <span>{copy.blinkInterval}: {blinkInterval} ms</span>
            <RangeInput
              min={500}
              max={2000}
              step={100}
              value={blinkInterval}
              onChange={(e) => setBlinkInterval(Number(e.target.value))}
            />
          </label>
        </div>

        <div className={styles.overlayStage}>
          <CanvasPreview
            canvas={blinkActive === "A" ? canvasA : canvasB}
            alt={extra.blinkPreview(blinkActive)}
          />
        </div>
      </div>
    );
  }

  if (mode === "visual-diff") {
    return (
      <div className={styles.root}>
        <div className={styles.viewerSubbar}>
          <div className={styles.footerGroup}>
            <span>{copy.visualSensitivity}:</span>
            {(["low", "balanced", "high"] as VisualSensitivity[]).map((lvl) => (
              <button
                key={lvl}
                type="button"
                className={styles.filterPill}
                aria-pressed={settings.visual.sensitivity === lvl}
                onClick={() =>
                  onUpdateSettings({
                    ...settings,
                    visual: { ...settings.visual, sensitivity: lvl },
                  })
                }
              >
                {extra.sensitivity[lvl]}
              </button>
            ))}
          </div>
          {visualDiffCanvas && (
            <span className={styles.fileMeta}>
              {extra.pxChanged(
                visualDiffCanvas.metrics.changedPixels.toLocaleString(),
                visualDiffCanvas.metrics.changePercent.toFixed(2)
              )}
            </span>
          )}
        </div>

        <p className={styles.dropDesc}>{copy.visualNotice}</p>

        <div className={styles.overlayStage}>
          <CanvasPreview
            canvas={visualDiffCanvas?.canvas ?? null}
            alt={extra.visualMaskAlt}
          />
        </div>
      </div>
    );
  }

  // Text Difference mode
  const spans = changesOnly
    ? pair.diffSpans.filter((s) => s.kind !== "equal")
    : pair.diffSpans;

  return (
    <div className={styles.root}>
      <div className={styles.viewerSubbar}>
        <div className={styles.footerGroup}>
          <button
            type="button"
            className={styles.filterPill}
            aria-pressed={textViewStyle === "inline"}
            onClick={() => setTextViewStyle("inline")}
          >
            {copy.textInline}
          </button>
          <button
            type="button"
            className={styles.filterPill}
            aria-pressed={textViewStyle === "side-by-side"}
            onClick={() => setTextViewStyle("side-by-side")}
          >
            {copy.textSideBySide}
          </button>
        </div>

        <button
          type="button"
          className={styles.filterPill}
          aria-pressed={changesOnly}
          onClick={() => setChangesOnly((v) => !v)}
        >
          {changesOnly ? copy.textChangesOnly : copy.textFullContext}
        </button>
      </div>

      {!pair.hasTextLayerA && !pair.hasTextLayerB ? (
        <p className={styles.banner} data-tone="warning">
          {copy.scannedNotice}
        </p>
      ) : !spans.length ? (
        <p className={styles.dropDesc}>{copy.noChangesFound}</p>
      ) : textViewStyle === "inline" ? (
        <div className={styles.textDiffBox}>
          {spans.map((s, idx) =>
            s.kind === "added" ? (
              <ins key={idx} className={styles.diffAdded}>
                {s.value}
              </ins>
            ) : s.kind === "removed" ? (
              <del key={idx} className={styles.diffRemoved}>
                {s.value}
              </del>
            ) : (
              <span key={idx}>{s.value}</span>
            )
          )}
        </div>
      ) : (
        <div className={styles.sideBySideGrid}>
          <div className={styles.textDiffBox}>
            {spans
              .filter((s) => s.kind !== "added")
              .map((s, idx) =>
                s.kind === "removed" ? (
                  <del key={idx} className={styles.diffRemoved}>
                    {s.value}
                  </del>
                ) : (
                  <span key={idx}>{s.value}</span>
                )
              )}
          </div>
          <div className={styles.textDiffBox}>
            {spans
              .filter((s) => s.kind !== "removed")
              .map((s, idx) =>
                s.kind === "added" ? (
                  <ins key={idx} className={styles.diffAdded}>
                    {s.value}
                  </ins>
                ) : (
                  <span key={idx}>{s.value}</span>
                )
              )}
          </div>
        </div>
      )}
    </div>
  );
}
