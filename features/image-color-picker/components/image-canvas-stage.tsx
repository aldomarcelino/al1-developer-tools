"use client";

import { BRAND_COLORS } from "../../../lib/brand-colors.ts";
import { useCallback, useEffect, useRef, useState } from "react";
import {
  BoxSelect,
  Crosshair,
  Hand,
  Maximize2,
  Minimize2,
  Pipette,
  RotateCcw,
  Scan,
  ZoomIn,
  ZoomOut,
} from "lucide-react";
import { useI18n } from "@/lib/i18n/context";
import { rgbToHex, type Rgba } from "../lib/color-math";
import {
  sampleImagePixel,
  type ExtractionRegion,
  type SamplingSize,
} from "../lib/palette-extractor";
import type { LoadedImageAsset } from "../lib/image-loader";
import local from "../styles.module.css";

type InteractionMode = "pick" | "pan" | "region";

interface ImageCanvasStageProps {
  asset: LoadedImageAsset;
  samplingSize: SamplingSize;
  region: ExtractionRegion | null;
  activeSamplePoint: { x: number; y: number; hex: string } | null;
  onPickColor: (color: Rgba, coords: { x: number; y: number }) => void;
  onRegionChange: (region: ExtractionRegion | null) => void;
  onNativeEyedropperPick?: (hex: string) => void;
}

interface EyeDropperResult {
  sRGBHex: string;
}

interface EyeDropperConstructor {
  new (): { open: () => Promise<EyeDropperResult> };
}

export function ImageCanvasStage({
  asset,
  samplingSize,
  region,
  activeSamplePoint,
  onPickColor,
  onRegionChange,
  onNativeEyedropperPick,
}: ImageCanvasStageProps) {
  const { t } = useI18n();
  const copy = t.imageColorPicker;

  const viewportRef = useRef<HTMLDivElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const loupeCanvasRef = useRef<HTMLCanvasElement | null>(null);

  const [mode, setMode] = useState<InteractionMode>("pick");
  const [fullscreen, setFullscreen] = useState(false);
  const [transform, setTransform] = useState({ scale: 1, offsetX: 0, offsetY: 0 });
  const [hoverState, setHoverState] = useState<{
    imgX: number;
    imgY: number;
    clientX: number;
    clientY: number;
    vpWidth: number;
    vpHeight: number;
    isTouch: boolean;
    color: Rgba;
  } | null>(null);
  const [selectedCoords, setSelectedCoords] = useState<{ x: number; y: number }>({
    x: Math.floor(asset.width / 2),
    y: Math.floor(asset.height / 2),
  });
  const [draftRegion, setDraftRegion] = useState<ExtractionRegion | null>(null);
  const [supportsEyeDropper, setSupportsEyeDropper] = useState(false);

  const dragRef = useRef<{
    type: "pan" | "region" | "pick";
    startX: number;
    startY: number;
    startOffsetX: number;
    startOffsetY: number;
    startImgX: number;
    startImgY: number;
  } | null>(null);

  useEffect(() => {
    setSupportsEyeDropper(typeof window !== "undefined" && "EyeDropper" in window);
  }, []);

  const fitToViewport = useCallback(() => {
    const vp = viewportRef.current;
    if (!vp) return;
    const rect = vp.getBoundingClientRect();
    if (!rect.width || !rect.height) return;
    const pad = 20;
    const fitScale = Math.min(
      (rect.width - pad * 2) / asset.width,
      (rect.height - pad * 2) / asset.height,
      4
    );
    const scale = Math.max(0.05, fitScale);
    const offsetX = (rect.width - asset.width * scale) / 2;
    const offsetY = (rect.height - asset.height * scale) / 2;
    setTransform({ scale, offsetX, offsetY });
  }, [asset.width, asset.height]);

  useEffect(() => {
    fitToViewport();
  }, [fitToViewport, fullscreen]);

  useEffect(() => {
    const vp = viewportRef.current;
    if (!vp) return;
    const observer = new ResizeObserver(() => {
      fitToViewport();
    });
    observer.observe(vp);
    return () => observer.disconnect();
  }, [fitToViewport]);

  const screenToImage = useCallback(
    (localX: number, localY: number) => {
      const ix = Math.floor((localX - transform.offsetX) / transform.scale);
      const iy = Math.floor((localY - transform.offsetY) / transform.scale);
      return {
        ix,
        iy,
        inBounds: ix >= 0 && iy >= 0 && ix < asset.width && iy < asset.height,
        clampedX: Math.max(0, Math.min(asset.width - 1, ix)),
        clampedY: Math.max(0, Math.min(asset.height - 1, iy)),
      };
    },
    [transform, asset.width, asset.height]
  );

  // Render main canvas
  useEffect(() => {
    const vp = viewportRef.current;
    const canvas = canvasRef.current;
    if (!vp || !canvas) return;
    const rect = vp.getBoundingClientRect();
    const dpr = window.devicePixelRatio || 1;
    canvas.width = Math.max(1, Math.round(rect.width * dpr));
    canvas.height = Math.max(1, Math.round(rect.height * dpr));

    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, rect.width, rect.height);

    ctx.save();
    ctx.translate(transform.offsetX, transform.offsetY);
    ctx.scale(transform.scale, transform.scale);
    ctx.imageSmoothingEnabled = transform.scale < 2;
    ctx.drawImage(asset.canvas, 0, 0);

    // Draw selected or draft region
    const activeReg = draftRegion ?? region;
    if (activeReg) {
      ctx.strokeStyle = BRAND_COLORS.lime;
      ctx.lineWidth = 2 / transform.scale;
      ctx.setLineDash([6 / transform.scale, 4 / transform.scale]);
      ctx.strokeRect(activeReg.x, activeReg.y, activeReg.width, activeReg.height);
      ctx.setLineDash([]);
      ctx.fillStyle = "rgba(246, 250, 112, 0.12)";
      ctx.fillRect(activeReg.x, activeReg.y, activeReg.width, activeReg.height);
    }

    // Draw representative marker from selected palette swatch
    if (activeSamplePoint) {
      const r = Math.max(5, 8 / transform.scale);
      const cx = activeSamplePoint.x + 0.5;
      const cy = activeSamplePoint.y + 0.5;
      ctx.beginPath();
      ctx.arc(cx, cy, r, 0, Math.PI * 2);
      ctx.fillStyle = activeSamplePoint.hex;
      ctx.fill();
      ctx.lineWidth = 2.5 / transform.scale;
      ctx.strokeStyle = BRAND_COLORS.surface;
      ctx.stroke();
      ctx.lineWidth = 1.2 / transform.scale;
      ctx.strokeStyle = BRAND_COLORS.ink;
      ctx.stroke();
    }

    // Draw picked crosshair
    const px = selectedCoords.x + 0.5;
    const py = selectedCoords.y + 0.5;
    const arm = Math.max(6, 10 / transform.scale);
    ctx.strokeStyle = BRAND_COLORS.surface;
    ctx.lineWidth = 2.5 / transform.scale;
    ctx.beginPath();
    ctx.moveTo(px - arm, py);
    ctx.lineTo(px + arm, py);
    ctx.moveTo(px, py - arm);
    ctx.lineTo(px, py + arm);
    ctx.stroke();

    ctx.strokeStyle = BRAND_COLORS.ink;
    ctx.lineWidth = 1.2 / transform.scale;
    ctx.beginPath();
    ctx.moveTo(px - arm, py);
    ctx.lineTo(px + arm, py);
    ctx.moveTo(px, py - arm);
    ctx.lineTo(px, py + arm);
    ctx.stroke();

    ctx.restore();
  }, [asset, transform, region, draftRegion, activeSamplePoint, selectedCoords]);

  // Render pixel magnifier loupe
  useEffect(() => {
    const loupe = loupeCanvasRef.current;
    if (!loupe || !hoverState) return;
    const ctx = loupe.getContext("2d");
    if (!ctx) return;

    const gridW = 15;
    const gridH = 11;
    const cell = 8;
    loupe.width = gridW * cell;
    loupe.height = gridH * cell;

    ctx.clearRect(0, 0, loupe.width, loupe.height);
    const halfX = Math.floor(gridW / 2);
    const halfY = Math.floor(gridH / 2);
    const { data, width, height } = asset.imageData;

    for (let gy = 0; gy < gridH; gy++) {
      for (let gx = 0; gx < gridW; gx++) {
        const sx = hoverState.imgX - halfX + gx;
        const sy = hoverState.imgY - halfY + gy;
        if (sx >= 0 && sy >= 0 && sx < width && sy < height) {
          const idx = (sy * width + sx) * 4;
          const a = data[idx + 3] / 255;
          ctx.fillStyle = `rgba(${data[idx]}, ${data[idx + 1]}, ${data[idx + 2]}, ${a})`;
          ctx.fillRect(gx * cell, gy * cell, cell, cell);
        } else {
          ctx.fillStyle = (gx + gy) % 2 === 0 ? BRAND_COLORS.mutedDark : BRAND_COLORS.mutedDark;
          ctx.fillRect(gx * cell, gy * cell, cell, cell);
        }
      }
    }

    // Subtle pixel grid
    ctx.strokeStyle = "rgba(0,0,0,0.14)";
    ctx.lineWidth = 0.5;
    for (let x = 0; x <= gridW; x++) {
      ctx.beginPath();
      ctx.moveTo(x * cell, 0);
      ctx.lineTo(x * cell, loupe.height);
      ctx.stroke();
    }
    for (let y = 0; y <= gridH; y++) {
      ctx.beginPath();
      ctx.moveTo(0, y * cell);
      ctx.lineTo(loupe.width, y * cell);
      ctx.stroke();
    }

    // Highlight sampling area (1x1, 3x3, or 5x5)
    const span = samplingSize;
    const offset = Math.floor(span / 2);
    const rx = (halfX - offset) * cell;
    const ry = (halfY - offset) * cell;
    ctx.strokeStyle = BRAND_COLORS.surface;
    ctx.lineWidth = 2;
    ctx.strokeRect(rx, ry, span * cell, span * cell);
    ctx.strokeStyle = BRAND_COLORS.ink;
    ctx.lineWidth = 1;
    ctx.strokeRect(rx + 1, ry + 1, span * cell - 2, span * cell - 2);
  }, [hoverState, asset.imageData, samplingSize]);

  const clampTransform = useCallback(
    (next: { scale: number; offsetX: number; offsetY: number }, vpWidth: number, vpHeight: number) => {
      const margin = 48;
      const imgW = asset.width * next.scale;
      const imgH = asset.height * next.scale;
      const minX = margin - imgW;
      const maxX = vpWidth - margin;
      const minY = margin - imgH;
      const maxY = vpHeight - margin;
      return {
        scale: next.scale,
        offsetX: Math.max(minX, Math.min(maxX, next.offsetX)),
        offsetY: Math.max(minY, Math.min(maxY, next.offsetY)),
      };
    },
    [asset.width, asset.height]
  );

  const zoomAtCenter = (factor: number) => {
    const vp = viewportRef.current;
    if (!vp) return;
    const rect = vp.getBoundingClientRect();
    const cx = rect.width / 2;
    const cy = rect.height / 2;
    setTransform((prev) => {
      const nextScale = Math.max(0.05, Math.min(32, prev.scale * factor));
      const ratio = nextScale / prev.scale;
      return clampTransform(
        {
          scale: nextScale,
          offsetX: cx - (cx - prev.offsetX) * ratio,
          offsetY: cy - (cy - prev.offsetY) * ratio,
        },
        rect.width,
        rect.height
      );
    });
  };

  const resetZoom100 = () => {
    const vp = viewportRef.current;
    if (!vp) return;
    const rect = vp.getBoundingClientRect();
    setTransform({
      scale: 1,
      offsetX: (rect.width - asset.width) / 2,
      offsetY: (rect.height - asset.height) / 2,
    });
  };

  useEffect(() => {
    const vp = viewportRef.current;
    if (!vp) return;
    const onWheel = (e: WheelEvent) => {
      // Allow normal page scrolling unless Ctrl/Cmd is held (or pinch-to-zoom) or in fullscreen
      if (!e.ctrlKey && !e.metaKey && !fullscreen) return;
      e.preventDefault();
      const rect = vp.getBoundingClientRect();
      const mx = e.clientX - rect.left;
      const my = e.clientY - rect.top;
      const clampedDelta = Math.max(-120, Math.min(120, e.deltaY));
      const factor = Math.exp(-clampedDelta * 0.004);

      setTransform((prev) => {
        const nextScale = Math.max(0.05, Math.min(32, prev.scale * factor));
        const ratio = nextScale / prev.scale;
        return clampTransform(
          {
            scale: nextScale,
            offsetX: mx - (mx - prev.offsetX) * ratio,
            offsetY: my - (my - prev.offsetY) * ratio,
          },
          rect.width,
          rect.height
        );
      });
    };

    vp.addEventListener("wheel", onWheel, { passive: false });
    return () => vp.removeEventListener("wheel", onWheel);
  }, [fullscreen, clampTransform]);

  const updateHoverAndOptionallyPick = (
    clientX: number,
    clientY: number,
    isTouch: boolean,
    shouldPick: boolean
  ) => {
    const vp = viewportRef.current;
    if (!vp) return;
    const rect = vp.getBoundingClientRect();
    const localX = clientX - rect.left;
    const localY = clientY - rect.top;
    const mapped = screenToImage(localX, localY);
    if (!mapped.inBounds) {
      setHoverState(null);
      return;
    }
    const color = sampleImagePixel(
      asset.imageData,
      mapped.clampedX,
      mapped.clampedY,
      samplingSize
    );
    setHoverState({
      imgX: mapped.clampedX,
      imgY: mapped.clampedY,
      clientX: localX,
      clientY: localY,
      vpWidth: rect.width,
      vpHeight: rect.height,
      isTouch,
      color,
    });
    if (shouldPick) {
      setSelectedCoords({ x: mapped.clampedX, y: mapped.clampedY });
      onPickColor(color, { x: mapped.clampedX, y: mapped.clampedY });
    }
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    e.currentTarget.setPointerCapture(e.pointerId);
    const vp = viewportRef.current;
    if (!vp) return;
    const rect = vp.getBoundingClientRect();
    const localX = e.clientX - rect.left;
    const localY = e.clientY - rect.top;
    const mapped = screenToImage(localX, localY);

    if (mode === "pan" || e.button === 1 || (e.button === 0 && e.altKey)) {
      dragRef.current = {
        type: "pan",
        startX: e.clientX,
        startY: e.clientY,
        startOffsetX: transform.offsetX,
        startOffsetY: transform.offsetY,
        startImgX: mapped.clampedX,
        startImgY: mapped.clampedY,
      };
      return;
    }

    if (mode === "region") {
      dragRef.current = {
        type: "region",
        startX: e.clientX,
        startY: e.clientY,
        startOffsetX: transform.offsetX,
        startOffsetY: transform.offsetY,
        startImgX: mapped.clampedX,
        startImgY: mapped.clampedY,
      };
      setDraftRegion({ x: mapped.clampedX, y: mapped.clampedY, width: 1, height: 1 });
      return;
    }

    dragRef.current = {
      type: "pick",
      startX: e.clientX,
      startY: e.clientY,
      startOffsetX: transform.offsetX,
      startOffsetY: transform.offsetY,
      startImgX: mapped.clampedX,
      startImgY: mapped.clampedY,
    };
    updateHoverAndOptionallyPick(
      e.clientX,
      e.clientY,
      e.pointerType === "touch",
      true
    );
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    const drag = dragRef.current;
    const vp = viewportRef.current;
    if (!vp) return;
    const rect = vp.getBoundingClientRect();

    if (drag?.type === "pan") {
      setTransform((prev) =>
        clampTransform(
          {
            ...prev,
            offsetX: drag.startOffsetX + (e.clientX - drag.startX),
            offsetY: drag.startOffsetY + (e.clientY - drag.startY),
          },
          rect.width,
          rect.height
        )
      );
      return;
    }

    if (drag?.type === "region") {
      const mapped = screenToImage(e.clientX - rect.left, e.clientY - rect.top);
      const x = Math.min(drag.startImgX, mapped.clampedX);
      const y = Math.min(drag.startImgY, mapped.clampedY);
      const width = Math.max(1, Math.abs(mapped.clampedX - drag.startImgX) + 1);
      const height = Math.max(1, Math.abs(mapped.clampedY - drag.startImgY) + 1);
      setDraftRegion({ x, y, width, height });
      return;
    }

    updateHoverAndOptionallyPick(
      e.clientX,
      e.clientY,
      e.pointerType === "touch",
      drag?.type === "pick"
    );
  };

  const handlePointerUp = () => {
    if (dragRef.current?.type === "region" && draftRegion) {
      if (draftRegion.width >= 4 && draftRegion.height >= 4) {
        onRegionChange(draftRegion);
      }
      setDraftRegion(null);
      setMode("pick");
    }
    dragRef.current = null;
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLDivElement>) => {
    const step = e.shiftKey ? 10 : 1;
    let dx = 0;
    let dy = 0;
    if (e.key === "ArrowLeft") dx = -step;
    else if (e.key === "ArrowRight") dx = step;
    else if (e.key === "ArrowUp") dy = -step;
    else if (e.key === "ArrowDown") dy = step;
    else if (e.key === "Enter" || e.key === " ") {
      e.preventDefault();
      const color = sampleImagePixel(
        asset.imageData,
        selectedCoords.x,
        selectedCoords.y,
        samplingSize
      );
      onPickColor(color, selectedCoords);
      return;
    } else {
      return;
    }

    e.preventDefault();
    const nx = Math.max(0, Math.min(asset.width - 1, selectedCoords.x + dx));
    const ny = Math.max(0, Math.min(asset.height - 1, selectedCoords.y + dy));
    setSelectedCoords({ x: nx, y: ny });
    const color = sampleImagePixel(asset.imageData, nx, ny, samplingSize);
    onPickColor(color, { x: nx, y: ny });
  };

  const handleNativeEyeDropper = async () => {
    if (!supportsEyeDropper) return;
    try {
      const EyeDropperApi = (window as unknown as { EyeDropper: EyeDropperConstructor })
        .EyeDropper;
      const dropper = new EyeDropperApi();
      const res = await dropper.open();
      if (res?.sRGBHex && onNativeEyedropperPick) {
        onNativeEyedropperPick(res.sRGBHex.toUpperCase());
      }
    } catch {
      // User cancelled EyeDropper
    }
  };

  // Compute loupe screen position without overflowing viewport
  let loupeLeft = 0;
  let loupeTop = 0;
  if (hoverState) {
    const lw = 136;
    const lh = 124;
    if (hoverState.isTouch) {
      loupeLeft = Math.max(8, Math.min(hoverState.vpWidth - lw - 8, hoverState.clientX - lw / 2));
      loupeTop =
        hoverState.clientY > lh + 32
          ? hoverState.clientY - lh - 28
          : Math.min(hoverState.vpHeight - lh - 8, hoverState.clientY + 32);
    } else {
      loupeLeft =
        hoverState.clientX + lw + 24 < hoverState.vpWidth
          ? hoverState.clientX + 18
          : Math.max(8, hoverState.clientX - lw - 18);
      loupeTop =
        hoverState.clientY + lh + 24 < hoverState.vpHeight
          ? hoverState.clientY + 18
          : Math.max(8, hoverState.clientY - lh - 18);
    }
  }

  return (
    <section
      className={`${local.card} ${fullscreen ? local.cardFullscreen : ""}`}
      aria-label={copy.imageWorkspace}
    >
      <div className={local.cardHeader}>
        <h2 className={local.cardTitle}>
          <Crosshair size={17} />
          {copy.imageWorkspace}
        </h2>
        <div className={local.toolbar}>
          <button
            type="button"
            className={`${local.iconBtn} ${mode === "pick" ? local.iconBtnActive : ""}`}
            onClick={() => setMode("pick")}
            title={copy.pickMode}
          >
            <Pipette size={14} />
            {copy.pickMode}
          </button>
          <button
            type="button"
            className={`${local.iconBtn} ${mode === "pan" ? local.iconBtnActive : ""}`}
            onClick={() => setMode("pan")}
            title={copy.panMode}
          >
            <Hand size={14} />
            {copy.panMode}
          </button>
          <button
            type="button"
            className={`${local.iconBtn} ${mode === "region" ? local.iconBtnActive : ""}`}
            onClick={() => setMode("region")}
            title={copy.regionMode}
          >
            <BoxSelect size={14} />
            {copy.regionMode}
          </button>
          {region && (
            <button
              type="button"
              className={local.iconBtn}
              onClick={() => onRegionChange(null)}
              title={copy.clearRegion}
            >
              <RotateCcw size={13} />
              {copy.clearRegion}
            </button>
          )}
          {supportsEyeDropper && (
            <button
              type="button"
              className={local.iconBtn}
              onClick={handleNativeEyeDropper}
              title={copy.browserEyedropper}
            >
              <Pipette size={14} />
              {copy.browserEyedropper}
            </button>
          )}
          <button
            type="button"
            className={local.iconBtn}
            onClick={() => zoomAtCenter(1.25)}
            aria-label={copy.zoomIn}
            title={copy.zoomIn}
          >
            <ZoomIn size={15} />
          </button>
          <button
            type="button"
            className={local.iconBtn}
            onClick={() => zoomAtCenter(0.8)}
            aria-label={copy.zoomOut}
            title={copy.zoomOut}
          >
            <ZoomOut size={15} />
          </button>
          <button
            type="button"
            className={local.iconBtn}
            onClick={fitToViewport}
            aria-label={copy.fitToScreen}
            title={copy.fitToScreen}
          >
            <Scan size={15} />
          </button>
          <button
            type="button"
            className={local.iconBtn}
            onClick={resetZoom100}
            title={copy.resetZoom}
          >
            100%
          </button>
          <button
            type="button"
            className={local.iconBtn}
            onClick={() => setFullscreen((prev) => !prev)}
            aria-label={fullscreen ? copy.exitFullscreen : copy.fullscreen}
            title={fullscreen ? copy.exitFullscreen : copy.fullscreen}
          >
            {fullscreen ? <Minimize2 size={15} /> : <Maximize2 size={15} />}
          </button>
        </div>
      </div>

      <div
        ref={viewportRef}
        className={local.viewport}
        tabIndex={0}
        role="application"
        aria-label={copy.canvasAria}
        style={{
          cursor:
            mode === "pan"
              ? "grab"
              : mode === "region"
                ? "crosshair"
                : "crosshair",
        }}
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerUp}
        onPointerLeave={() => {
          if (!dragRef.current) setHoverState(null);
        }}
        onKeyDown={handleKeyDown}
      >
        <canvas ref={canvasRef} className={local.stageCanvas} />

        {hoverState && mode === "pick" && (
          <div
            className={local.loupe}
            style={{ left: `${loupeLeft}px`, top: `${loupeTop}px` }}
            aria-hidden="true"
          >
            <canvas ref={loupeCanvasRef} className={local.loupeCanvas} />
            <div className={local.loupeFooter}>
              <span
                className={local.loupeDot}
                style={{ backgroundColor: rgbToHex(hoverState.color) }}
              />
              <span>{rgbToHex(hoverState.color)}</span>
            </div>
          </div>
        )}

        <div className={local.zoomPill}>{Math.round(transform.scale * 100)}%</div>
        <div className={local.coordPill}>
          {hoverState
            ? `X:${hoverState.imgX} Y:${hoverState.imgY}`
            : `X:${selectedCoords.x} Y:${selectedCoords.y}`}
        </div>
      </div>
    </section>
  );
}
