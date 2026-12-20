"use client";

import { BRAND_COLORS } from "../../../lib/brand-colors.ts";
import { useCallback, useEffect, useRef, useState } from "react";
import type { GraphMarker, GraphSettings, GraphViewport, Point2D } from "../types";
import { formatTickLabel, niceTickStep, type PlottedSeries } from "../lib/graph-exporter";
import { formatMathNumber } from "../lib/numerical-engine";
import { useI18n } from "@/lib/i18n/context";
import styles from "../styles.module.css";

export interface IntegralShadeOverlay {
  color: string;
  points: Point2D[];
}

export interface TangentOverlay {
  x: number;
  y: number;
  slope: number;
  color: string;
}

interface GraphCanvasProps {
  viewport: GraphViewport;
  onViewportChange: (next: GraphViewport) => void;
  settings: GraphSettings;
  series: PlottedSeries[];
  explicitPoints: Array<{
    id: string;
    x: number;
    y: number;
    color: string;
    label: string;
  }>;
  markers: GraphMarker[];
  highlightedPoint: Point2D | null;
  selectedMarkerId: string | null;
  onSelectMarker: (marker: GraphMarker | null) => void;
  integralShade?: IntegralShadeOverlay | null;
  tangentOverlay?: TangentOverlay | null;
  onCanvasReady?: (canvas: HTMLCanvasElement | null) => void;
  emptyHint?: string;
}

export function GraphCanvas({
  viewport,
  onViewportChange,
  settings,
  series,
  explicitPoints,
  markers,
  highlightedPoint,
  selectedMarkerId,
  onSelectMarker,
  integralShade,
  tangentOverlay,
  onCanvasReady,
  emptyHint,
}: GraphCanvasProps) {
  const { t } = useI18n();
  const containerRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [size, setSize] = useState({ width: 720, height: 480 });
  const viewportRef = useRef(viewport);
  const sizeRef = useRef(size);
  const onViewportChangeRef = useRef(onViewportChange);

  useEffect(() => {
    viewportRef.current = viewport;
    sizeRef.current = size;
    onViewportChangeRef.current = onViewportChange;
  }, [viewport, size, onViewportChange]);
  const [hoverCoord, setHoverCoord] = useState<{
    screenX: number;
    screenY: number;
    x: number;
    y: number;
    snappedLabel?: string;
    snappedColor?: string;
  } | null>(null);

  const dragRef = useRef<{
    active: boolean;
    startX: number;
    startY: number;
    startViewport: GraphViewport;
    moved: boolean;
  } | null>(null);

  const pinchRef = useRef<{
    distance: number;
    center: Point2D;
    startViewport: GraphViewport;
  } | null>(null);

  useEffect(() => {
    onCanvasReady?.(canvasRef.current);
    return () => onCanvasReady?.(null);
  }, [onCanvasReady]);

  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;
    const observer = new ResizeObserver(([entry]) => {
      const w = Math.max(240, Math.floor(entry.contentRect.width));
      const h = Math.max(260, Math.floor(entry.contentRect.height));
      setSize({ width: w, height: h });
    });
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  // Re-render when theme changes
  const [themeTick, setThemeTick] = useState(0);
  useEffect(() => {
    const observer = new MutationObserver(() => setThemeTick((n) => n + 1));
    observer.observe(document.documentElement, {
      attributes: true,
      attributeFilter: ["data-theme"],
    });
    return () => observer.disconnect();
  }, []);

  const toScreenX = useCallback(
    (x: number) => ((x - viewport.xMin) / (viewport.xMax - viewport.xMin)) * size.width,
    [viewport, size.width]
  );
  const toScreenY = useCallback(
    (y: number) => ((viewport.yMax - y) / (viewport.yMax - viewport.yMin)) * size.height,
    [viewport, size.height]
  );
  const toMathX = useCallback(
    (px: number) => viewport.xMin + (px / size.width) * (viewport.xMax - viewport.xMin),
    [viewport, size.width]
  );
  const toMathY = useCallback(
    (py: number) => viewport.yMax - (py / size.height) * (viewport.yMax - viewport.yMin),
    [viewport, size.height]
  );

  // Draw Cartesian graph on Canvas 2D
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = size.width * dpr;
    canvas.height = size.height * dpr;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    ctx.save();
    ctx.scale(dpr, dpr);

    const cs = getComputedStyle(document.documentElement);
    const bg = cs.getPropertyValue("--surface").trim() || BRAND_COLORS.surface;
    const gridColor = cs.getPropertyValue("--border").trim() || BRAND_COLORS.mutedDark;
    const axisColor = cs.getPropertyValue("--ink").trim() || BRAND_COLORS.ink;
    const isDark = document.documentElement.dataset.theme === "dark";
    const effectiveAxis = isDark ? "rgba(255,255,255,0.45)" : axisColor;
    const labelColor = cs.getPropertyValue("--muted").trim() || BRAND_COLORS.muted;

    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, size.width, size.height);

    const targetTicks =
      settings.gridDensity === "dense" ? 12 : settings.gridDensity === "sparse" ? 5 : 8;
    const stepX = niceTickStep(viewport.xMax - viewport.xMin, targetTicks);
    const stepY = niceTickStep(viewport.yMax - viewport.yMin, targetTicks);

    // Grid lines
    if (settings.showGrid) {
      ctx.strokeStyle = gridColor;
      ctx.lineWidth = 1;
      ctx.beginPath();
      const startX = Math.ceil(viewport.xMin / stepX) * stepX;
      for (let x = startX; x <= viewport.xMax + stepX * 0.01; x += stepX) {
        const px = Math.round(toScreenX(x)) + 0.5;
        ctx.moveTo(px, 0);
        ctx.lineTo(px, size.height);
      }
      const startY = Math.ceil(viewport.yMin / stepY) * stepY;
      for (let y = startY; y <= viewport.yMax + stepY * 0.01; y += stepY) {
        const py = Math.round(toScreenY(y)) + 0.5;
        ctx.moveTo(0, py);
        ctx.lineTo(size.width, py);
      }
      ctx.stroke();
    }

    // Axes
    if (settings.showAxes) {
      ctx.strokeStyle = effectiveAxis;
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      if (viewport.xMin <= 0 && viewport.xMax >= 0) {
        const px = Math.round(toScreenX(0)) + 0.5;
        ctx.moveTo(px, 0);
        ctx.lineTo(px, size.height);
      }
      if (viewport.yMin <= 0 && viewport.yMax >= 0) {
        const py = Math.round(toScreenY(0)) + 0.5;
        ctx.moveTo(0, py);
        ctx.lineTo(size.width, py);
      }
      ctx.stroke();
    }

    // Axis Labels
    if (settings.showAxisLabels) {
      ctx.fillStyle = labelColor;
      ctx.font = "11px ui-monospace, SFMono-Regular, Menlo, monospace";
      const axisY = Math.max(14, Math.min(size.height - 18, toScreenY(0)));
      const axisX = Math.max(26, Math.min(size.width - 14, toScreenX(0)));

      ctx.textAlign = "center";
      ctx.textBaseline = "top";
      const startX = Math.ceil(viewport.xMin / stepX) * stepX;
      for (let x = startX; x <= viewport.xMax + stepX * 0.01; x += stepX) {
        if (Math.abs(x) < 1e-10) continue;
        const px = toScreenX(x);
        if (px < 20 || px > size.width - 20) continue;
        ctx.fillText(formatTickLabel(x), px, axisY + 5);
      }

      ctx.textAlign = "right";
      ctx.textBaseline = "middle";
      const startY = Math.ceil(viewport.yMin / stepY) * stepY;
      for (let y = startY; y <= viewport.yMax + stepY * 0.01; y += stepY) {
        if (Math.abs(y) < 1e-10) continue;
        const py = toScreenY(y);
        if (py < 14 || py > size.height - 14) continue;
        ctx.fillText(formatTickLabel(y), axisX - 6, py);
      }
    }

    // Definite integral shaded area
    if (integralShade && integralShade.points.length >= 2) {
      const zeroY = toScreenY(0);
      ctx.save();
      ctx.fillStyle = integralShade.color;
      ctx.globalAlpha = 0.22;
      ctx.beginPath();
      const first = integralShade.points[0];
      ctx.moveTo(toScreenX(first.x), zeroY);
      for (const pt of integralShade.points) {
        ctx.lineTo(toScreenX(pt.x), toScreenY(pt.y));
      }
      const last = integralShade.points[integralShade.points.length - 1];
      ctx.lineTo(toScreenX(last.x), zeroY);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    }

    // Plotted function curves
    for (const item of series) {
      ctx.save();
      ctx.strokeStyle = item.color;
      ctx.lineWidth = item.lineWidth;
      ctx.lineCap = "round";
      ctx.lineJoin = "round";
      if (item.lineStyle === "dashed") {
        ctx.setLineDash([item.lineWidth * 4, item.lineWidth * 2.5]);
      } else if (item.lineStyle === "dotted") {
        ctx.setLineDash([item.lineWidth, item.lineWidth * 2.2]);
      }

      for (const seg of item.segments) {
        if (seg.length < 2) continue;
        ctx.beginPath();
        for (let i = 0; i < seg.length; i++) {
          const px = toScreenX(seg[i].x);
          const py = toScreenY(seg[i].y);
          if (i === 0) ctx.moveTo(px, py);
          else ctx.lineTo(px, py);
        }
        ctx.stroke();
      }
      ctx.restore();
    }

    // Tangent line overlay
    if (tangentOverlay && Number.isFinite(tangentOverlay.slope)) {
      const x1 = viewport.xMin;
      const y1 = tangentOverlay.y + tangentOverlay.slope * (x1 - tangentOverlay.x);
      const x2 = viewport.xMax;
      const y2 = tangentOverlay.y + tangentOverlay.slope * (x2 - tangentOverlay.x);
      ctx.save();
      ctx.strokeStyle = tangentOverlay.color;
      ctx.lineWidth = 1.75;
      ctx.setLineDash([6, 4]);
      ctx.beginPath();
      ctx.moveTo(toScreenX(x1), toScreenY(y1));
      ctx.lineTo(toScreenX(x2), toScreenY(y2));
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.fillStyle = tangentOverlay.color;
      ctx.beginPath();
      ctx.arc(
        toScreenX(tangentOverlay.x),
        toScreenY(tangentOverlay.y),
        5,
        0,
        Math.PI * 2
      );
      ctx.fill();
      ctx.restore();
    }

    // Explicit coordinate points
    for (const pt of explicitPoints) {
      const px = toScreenX(pt.x);
      const py = toScreenY(pt.y);
      if (px < -20 || px > size.width + 20 || py < -20 || py > size.height + 20) continue;
      ctx.save();
      ctx.fillStyle = pt.color;
      ctx.strokeStyle = bg;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(px, py, 5.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = labelColor;
      ctx.font = "600 11px ui-monospace, monospace";
      ctx.textAlign = "left";
      ctx.fillText(pt.label, px + 9, py - 6);
      ctx.restore();
    }

    // Roots / Intercepts / Intersection markers
    for (const marker of markers) {
      const px = toScreenX(marker.x);
      const py = toScreenY(marker.y);
      if (px < -15 || px > size.width + 15 || py < -15 || py > size.height + 15) continue;
      const isSelected = marker.id === selectedMarkerId;
      ctx.save();
      ctx.fillStyle = isSelected ? BRAND_COLORS.lime : marker.color;
      ctx.strokeStyle = bg;
      ctx.lineWidth = isSelected ? 2.5 : 1.75;
      ctx.beginPath();
      ctx.arc(px, py, isSelected ? 6.5 : 4.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.restore();
    }

    // Highlighted point (from table row / analysis click)
    if (highlightedPoint) {
      const px = toScreenX(highlightedPoint.x);
      const py = toScreenY(highlightedPoint.y);
      ctx.save();
      ctx.strokeStyle = effectiveAxis;
      ctx.lineWidth = 2;
      ctx.fillStyle = BRAND_COLORS.lime;
      ctx.beginPath();
      ctx.arc(px, py, 7, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.restore();
    }

    // Hover crosshair
    if (hoverCoord) {
      ctx.save();
      ctx.strokeStyle = labelColor;
      ctx.globalAlpha = 0.35;
      ctx.lineWidth = 1;
      ctx.setLineDash([3, 3]);
      ctx.beginPath();
      ctx.moveTo(hoverCoord.screenX, 0);
      ctx.lineTo(hoverCoord.screenX, size.height);
      ctx.moveTo(0, hoverCoord.screenY);
      ctx.lineTo(size.width, hoverCoord.screenY);
      ctx.stroke();
      ctx.restore();

      if (hoverCoord.snappedColor) {
        ctx.save();
        ctx.fillStyle = hoverCoord.snappedColor;
        ctx.strokeStyle = bg;
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(hoverCoord.screenX, hoverCoord.screenY, 5, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        ctx.restore();
      }
    }

    ctx.restore();
  }, [
    size,
    viewport,
    settings,
    series,
    explicitPoints,
    markers,
    highlightedPoint,
    selectedMarkerId,
    integralShade,
    tangentOverlay,
    hoverCoord,
    themeTick,
    toScreenX,
    toScreenY,
  ]);

  // Two-finger trackpad pinch (ctrlKey/metaKey + wheel) zooms around cursor;
  // normal scrolling passes through to scroll the page without accidental zoom.
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const onWheel = (e: WheelEvent) => {
      if (!e.ctrlKey && !e.metaKey) return;
      e.preventDefault();
      const rect = canvas.getBoundingClientRect();
      const sx = e.clientX - rect.left;
      const sy = e.clientY - rect.top;
      const vp = viewportRef.current;
      const { width, height } = sizeRef.current;
      const mathX = vp.xMin + (sx / width) * (vp.xMax - vp.xMin);
      const mathY = vp.yMax - (sy / height) * (vp.yMax - vp.yMin);
      const clampedDelta = Math.max(-40, Math.min(40, e.deltaY));
      const factor = Math.exp(clampedDelta * 0.01);
      const newXMin = mathX - (mathX - vp.xMin) * factor;
      const newXMax = mathX + (vp.xMax - mathX) * factor;
      const newYMin = mathY - (mathY - vp.yMin) * factor;
      const newYMax = mathY + (vp.yMax - mathY) * factor;
      if (newXMax - newXMin < 1e-4 || newXMax - newXMin > 1e6) return;
      onViewportChangeRef.current({
        xMin: newXMin,
        xMax: newXMax,
        yMin: newYMin,
        yMax: newYMax,
      });
    };
    canvas.addEventListener("wheel", onWheel, { passive: false });
    return () => canvas.removeEventListener("wheel", onWheel);
  }, []);

  function handlePointerDown(e: React.PointerEvent<HTMLCanvasElement>) {
    e.currentTarget.setPointerCapture(e.pointerId);
    dragRef.current = {
      active: true,
      startX: e.clientX,
      startY: e.clientY,
      startViewport: viewport,
      moved: false,
    };
  }

  function handlePointerMove(e: React.PointerEvent<HTMLCanvasElement>) {
    const rect = e.currentTarget.getBoundingClientRect();
    const sx = e.clientX - rect.left;
    const sy = e.clientY - rect.top;

    if (dragRef.current?.active) {
      const dxPx = e.clientX - dragRef.current.startX;
      const dyPx = e.clientY - dragRef.current.startY;
      if (Math.abs(dxPx) > 3 || Math.abs(dyPx) > 3) {
        dragRef.current.moved = true;
      }
      const { startViewport } = dragRef.current;
      const xSpan = startViewport.xMax - startViewport.xMin;
      const ySpan = startViewport.yMax - startViewport.yMin;
      const dxMath = (dxPx / size.width) * xSpan;
      const dyMath = (dyPx / size.height) * ySpan;
      onViewportChange({
        xMin: startViewport.xMin - dxMath,
        xMax: startViewport.xMax - dxMath,
        yMin: startViewport.yMin + dyMath,
        yMax: startViewport.yMax + dyMath,
      });
      return;
    }

    // Hover crosshair + snap to nearest plotted point
    const mx = toMathX(sx);
    const my = toMathY(sy);
    let bestDist = 18;
    let snapped: {
      screenX: number;
      screenY: number;
      x: number;
      y: number;
      snappedLabel?: string;
      snappedColor?: string;
    } = { screenX: sx, screenY: sy, x: mx, y: my };

    for (const s of series) {
      for (const seg of s.segments) {
        for (const pt of seg) {
          const px = toScreenX(pt.x);
          const py = toScreenY(pt.y);
          const d = Math.hypot(px - sx, py - sy);
          if (d < bestDist) {
            bestDist = d;
            snapped = {
              screenX: px,
              screenY: py,
              x: pt.x,
              y: pt.y,
              snappedLabel: s.label,
              snappedColor: s.color,
            };
          }
        }
      }
    }
    setHoverCoord(snapped);
  }

  function handlePointerUp(e: React.PointerEvent<HTMLCanvasElement>) {
    const wasMoved = dragRef.current?.moved ?? false;
    dragRef.current = null;
    if (!wasMoved) {
      const rect = e.currentTarget.getBoundingClientRect();
      const sx = e.clientX - rect.left;
      const sy = e.clientY - rect.top;
      let hit: GraphMarker | null = null;
      let best = 14;
      for (const m of markers) {
        const d = Math.hypot(toScreenX(m.x) - sx, toScreenY(m.y) - sy);
        if (d < best) {
          best = d;
          hit = m;
        }
      }
      onSelectMarker(hit);
    }
  }

  function handleTouchStart(e: React.TouchEvent<HTMLCanvasElement>) {
    if (e.touches.length === 2) {
      const t1 = e.touches[0];
      const t2 = e.touches[1];
      const dist = Math.hypot(t2.clientX - t1.clientX, t2.clientY - t1.clientY);
      const rect = e.currentTarget.getBoundingClientRect();
      const cx = (t1.clientX + t2.clientX) / 2 - rect.left;
      const cy = (t1.clientY + t2.clientY) / 2 - rect.top;
      pinchRef.current = {
        distance: dist,
        center: { x: toMathX(cx), y: toMathY(cy) },
        startViewport: viewport,
      };
      dragRef.current = null;
    }
  }

  function handleTouchMove(e: React.TouchEvent<HTMLCanvasElement>) {
    if (e.touches.length === 2 && pinchRef.current) {
      e.preventDefault();
      const t1 = e.touches[0];
      const t2 = e.touches[1];
      const dist = Math.hypot(t2.clientX - t1.clientX, t2.clientY - t1.clientY);
      if (dist > 10) {
        const factor = pinchRef.current.distance / dist;
        const { center, startViewport } = pinchRef.current;
        const xMin = center.x - (center.x - startViewport.xMin) * factor;
        const xMax = center.x + (startViewport.xMax - center.x) * factor;
        const yMin = center.y - (center.y - startViewport.yMin) * factor;
        const yMax = center.y + (startViewport.yMax - center.y) * factor;
        if (xMax - xMin > 1e-4 && xMax - xMin < 1e6) {
          onViewportChange({ xMin, xMax, yMin, yMax });
        }
      }
    }
  }

  return (
    <div ref={containerRef} className={styles.canvasWrap}>
      <canvas
        ref={canvasRef}
        className={styles.graphCanvas}
        aria-label={t.graphingCalculator.graphRegionLabel}
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerUp}
        onPointerLeave={() => {
          dragRef.current = null;
          setHoverCoord(null);
        }}
        onTouchStart={handleTouchStart}
        onTouchMove={handleTouchMove}
        onTouchEnd={() => {
          pinchRef.current = null;
        }}
      />
      {hoverCoord && (
        <div className={styles.coordReadout} aria-hidden="true">
          {hoverCoord.snappedLabel && (
            <span
              className={styles.coordDot}
              style={{ background: hoverCoord.snappedColor }}
            />
          )}
          <span>
            ({formatMathNumber(hoverCoord.x, 4)}, {formatMathNumber(hoverCoord.y, 4)})
          </span>
        </div>
      )}
      {series.length === 0 && explicitPoints.length === 0 && emptyHint && (
        <div className={styles.canvasEmptyOverlay}>
          <span>{emptyHint}</span>
        </div>
      )}
    </div>
  );
}
