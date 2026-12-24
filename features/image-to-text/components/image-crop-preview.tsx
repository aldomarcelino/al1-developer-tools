"use client";

import { useEffect, useRef, useState } from "react";
import ReactCrop, { type PercentCrop } from "react-image-crop";
import "react-image-crop/dist/ReactCrop.css";
import {
  Crop,
  Maximize2,
  RotateCcw,
  RotateCw,
  Scan,
  X,
  ZoomIn,
  ZoomOut,
} from "lucide-react";
import { ActionButton } from "@/components/ui/action-button";
import { useI18n } from "@/lib/i18n/context";
import { getPreviewFilterCss, type OcrPreprocessOptions } from "../lib/image-preprocess";
import styles from "../styles.module.css";

const ZOOM_STEPS = [50, 75, 100, 125, 150, 200, 250, 300] as const;

interface ImageCropPreviewProps {
  url: string;
  name: string;
  width: number;
  height: number;
  rotation: 0 | 90 | 180 | 270;
  cropMode: boolean;
  crop: PercentCrop | null;
  zoom: number;
  preprocess: OcrPreprocessOptions;
  disabled?: boolean;
  onZoomChange: (zoom: number) => void;
  onRotate: (delta: -90 | 90) => void;
  onCropModeChange: (enabled: boolean) => void;
  onCropChange: (crop: PercentCrop | null) => void;
}

export function ImageCropPreview({
  url,
  name,
  width,
  height,
  rotation,
  cropMode,
  crop,
  zoom,
  preprocess,
  disabled = false,
  onZoomChange,
  onRotate,
  onCropModeChange,
  onCropChange,
}: ImageCropPreviewProps) {
  const { t } = useI18n();
  const c = t.imageToText;
  const viewportRef = useRef<HTMLDivElement>(null);
  const [space, setSpace] = useState({ width: 0, height: 0 });

  useEffect(() => {
    const element = viewportRef.current;
    if (!element) return;
    const observer = new ResizeObserver(([entry]) => {
      setSpace({
        width: entry.contentRect.width,
        height: entry.contentRect.height,
      });
    });
    observer.observe(element);
    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    if (zoom === 100) {
      viewportRef.current?.scrollTo({ top: 0, left: 0 });
    }
  }, [zoom, url]);

  const safeWidth = Math.max(1, width);
  const safeHeight = Math.max(1, height);
  const fittedWidth =
    space.width > 0 && space.height > 0
      ? Math.min(space.width, (space.height * safeWidth) / safeHeight)
      : space.width || 320;
  const displayWidth = Math.max(1, Math.floor((fittedWidth * zoom) / 100));
  const filterCss = getPreviewFilterCss(preprocess);
  const hasSelection = Boolean(crop && crop.width > 0.5 && crop.height > 0.5);

  function stepZoom(direction: -1 | 1) {
    if (direction === 1) {
      const next =
        ZOOM_STEPS.find((step) => step > zoom) ?? ZOOM_STEPS[ZOOM_STEPS.length - 1];
      onZoomChange(next);
    } else {
      const prev = [...ZOOM_STEPS].reverse().find((step) => step < zoom) ?? ZOOM_STEPS[0];
      onZoomChange(prev);
    }
  }

  return (
    <div className={styles.previewContainer}>
      <div className={styles.previewToolbar} role="toolbar" aria-label={c.previewToolbar}>
        <div className={styles.toolbarCluster}>
          <ActionButton
            size="sm"
            variant={!cropMode ? "primary" : "secondary"}
            onClick={() => onCropModeChange(false)}
            disabled={disabled}
            aria-pressed={!cropMode}
          >
            <Scan size={14} aria-hidden="true" />
            <span>{c.fullImageMode}</span>
          </ActionButton>
          <ActionButton
            size="sm"
            variant={cropMode ? "primary" : "secondary"}
            onClick={() => {
              onCropModeChange(true);
              if (!hasSelection) {
                onCropChange({ unit: "%", x: 10, y: 15, width: 80, height: 70 });
              }
            }}
            disabled={disabled}
            aria-pressed={cropMode}
          >
            <Crop size={14} aria-hidden="true" />
            <span>{c.cropAreaMode}</span>
          </ActionButton>
          {cropMode && hasSelection && (
            <ActionButton
              size="sm"
              variant="ghost"
              onClick={() => {
                onCropChange(null);
                onCropModeChange(false);
              }}
              disabled={disabled}
              aria-label={c.clearCrop}
              title={c.clearCrop}
            >
              <X size={14} aria-hidden="true" />
              <span>{c.clearCrop}</span>
            </ActionButton>
          )}
        </div>

        <div className={styles.toolbarCluster}>
          <ActionButton
            iconOnly
            size="sm"
            variant="secondary"
            onClick={() => onRotate(-90)}
            disabled={disabled}
            aria-label={c.rotateLeft}
            title={c.rotateLeft}
          >
            <RotateCcw size={14} aria-hidden="true" />
          </ActionButton>
          <ActionButton
            iconOnly
            size="sm"
            variant="secondary"
            onClick={() => onRotate(90)}
            disabled={disabled}
            aria-label={c.rotateRight}
            title={c.rotateRight}
          >
            <RotateCw size={14} aria-hidden="true" />
          </ActionButton>

          <span className={styles.toolbarDivider} aria-hidden="true" />

          <ActionButton
            iconOnly
            size="sm"
            variant="secondary"
            onClick={() => stepZoom(-1)}
            disabled={zoom <= ZOOM_STEPS[0]}
            aria-label={c.zoomOut}
            title={c.zoomOut}
          >
            <ZoomOut size={14} aria-hidden="true" />
          </ActionButton>
          <span className={styles.zoomValue} aria-live="polite">
            {zoom}%
          </span>
          <ActionButton
            iconOnly
            size="sm"
            variant="secondary"
            onClick={() => stepZoom(1)}
            disabled={zoom >= ZOOM_STEPS[ZOOM_STEPS.length - 1]}
            aria-label={c.zoomIn}
            title={c.zoomIn}
          >
            <ZoomIn size={14} aria-hidden="true" />
          </ActionButton>
          {zoom !== 100 && (
            <ActionButton
              iconOnly
              size="sm"
              variant="ghost"
              onClick={() => onZoomChange(100)}
              aria-label={c.zoomReset}
              title={c.zoomReset}
            >
              <Maximize2 size={14} aria-hidden="true" />
            </ActionButton>
          )}
        </div>
      </div>

      <div
        ref={viewportRef}
        className={styles.previewViewport}
        tabIndex={0}
        aria-label={c.previewViewportAria.replace("{name}", name)}
      >
        <div className={styles.zoomSurface}>
          <div className={styles.zoomStage} style={{ width: displayWidth }}>
            {cropMode ? (
              <ReactCrop
                crop={crop ?? undefined}
                onChange={(_pixels, percent) => onCropChange(percent)}
                minWidth={16}
                minHeight={16}
                ruleOfThirds
                disabled={disabled}
              >
                {/* Local object URL for interactive OCR area selection */}
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={url}
                  alt={name}
                  className={styles.previewImage}
                  style={{ filter: filterCss }}
                  draggable={false}
                />
              </ReactCrop>
            ) : (
              /* Local object URL for full-image OCR preview */
              /* eslint-disable-next-line @next/next/no-img-element */
              <img
                src={url}
                alt={name}
                className={styles.previewImage}
                style={{ filter: filterCss }}
                draggable={false}
              />
            )}
          </div>
        </div>
      </div>

      <div className={styles.previewMetaBar}>
        <span>
          {width} × {height} px
          {rotation !== 0 ? ` · ${rotation}°` : ""}
        </span>
        <span>
          {cropMode && hasSelection && crop
            ? c.selectionBadge
                .replace("{w}", String(Math.round(crop.width)))
                .replace("{h}", String(Math.round(crop.height)))
            : c.fullImageBadge}
        </span>
      </div>
    </div>
  );
}
