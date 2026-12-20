"use client";

import { BRAND_COLORS } from "../../../lib/brand-colors.ts";
import {
  useEffect,
  useRef,
  useState,
  type PointerEvent as ReactPointerEvent,
} from "react";
import {
  clamp,
  computeStudioLayout,
  getArrowHeadPoints,
  moveAnnotation,
  normalizeRect,
  resizeAnnotation,
} from "../lib/geometry";
import type {
  Annotation,
  ResizeHandle,
  ShadowPreset,
  StudioSettings,
  StudioToolMode,
} from "../lib/types";
import styles from "../screenshot-studio.module.css";

type Props = {
  imageUrl: string;
  imageName: string;
  imageWidth: number;
  imageHeight: number;
  annotations: Annotation[];
  selectedId: string | null;
  toolMode: StudioToolMode;
  activeColor: string;
  activeStrokeWidth: number;
  settings: StudioSettings;
  onSelect: (id: string | null) => void;
  onCommitAnnotations: (next: Annotation[]) => void;
};

type Interaction =
  | {
      kind: "draw";
      startX: number;
      startY: number;
      draft: Annotation;
    }
  | {
      kind: "move";
      id: string;
      startX: number;
      startY: number;
      origin: Annotation;
      draft: Annotation;
    }
  | {
      kind: "resize";
      id: string;
      handle: ResizeHandle;
      startX: number;
      startY: number;
      origin: Annotation;
      draft: Annotation;
    };

const SHADOW_CSS: Record<ShadowPreset, string> = {
  none: "none",
  subtle: "0 6px 18px rgba(15, 23, 42, 0.14)",
  medium: "0 14px 36px rgba(15, 23, 42, 0.22)",
  deep: "0 24px 64px rgba(15, 23, 42, 0.34)",
};

export function AnnotationCanvas({
  imageUrl,
  imageName,
  imageWidth,
  imageHeight,
  annotations,
  selectedId,
  toolMode,
  activeColor,
  activeStrokeWidth,
  settings,
  onSelect,
  onCommitAnnotations,
}: Props) {
  const stageRef = useRef<HTMLDivElement>(null);
  const svgRef = useRef<SVGSVGElement>(null);
  const [stageWidth, setStageWidth] = useState(0);
  const [interaction, setInteraction] = useState<Interaction | null>(null);

  const layout = computeStudioLayout(imageWidth, imageHeight, settings);

  useEffect(() => {
    const node = stageRef.current;
    if (!node) return;
    const update = () => setStageWidth(node.getBoundingClientRect().width);
    update();
    if (typeof ResizeObserver === "undefined") return;
    const observer = new ResizeObserver(update);
    observer.observe(node);
    return () => observer.disconnect();
  }, [layout.totalWidth, layout.totalHeight]);

  const previewScale = stageWidth > 0 ? stageWidth / layout.totalWidth : 1;
  const handleRadius = Math.max(6, Math.round(7 / Math.max(previewScale, 0.2)));

  const clientToImage = (clientX: number, clientY: number) => {
    const svg = svgRef.current;
    if (!svg) return { x: 0, y: 0 };
    const rect = svg.getBoundingClientRect();
    if (!rect.width || !rect.height) return { x: 0, y: 0 };
    return {
      x: clamp(((clientX - rect.left) / rect.width) * imageWidth, 0, imageWidth),
      y: clamp(((clientY - rect.top) / rect.height) * imageHeight, 0, imageHeight),
    };
  };

  const renderedAnnotations = annotations.map((ann) => {
    if (
      interaction &&
      (interaction.kind === "move" || interaction.kind === "resize") &&
      interaction.id === ann.id
    ) {
      return interaction.draft;
    }
    return ann;
  });

  const displayList =
    interaction?.kind === "draw"
      ? [...renderedAnnotations, interaction.draft]
      : renderedAnnotations;

  const handleBackgroundPointerDown = (e: ReactPointerEvent<SVGSVGElement>) => {
    if (e.button !== 0) return;
    const pt = clientToImage(e.clientX, e.clientY);

    if (toolMode === "select") {
      onSelect(null);
      return;
    }

    e.currentTarget.setPointerCapture(e.pointerId);
    const id = crypto.randomUUID();
    let draft: Annotation;
    if (toolMode === "arrow") {
      draft = {
        id,
        type: "arrow",
        x1: pt.x,
        y1: pt.y,
        x2: pt.x,
        y2: pt.y,
        color: activeColor,
        strokeWidth: activeStrokeWidth,
      };
    } else if (toolMode === "highlight") {
      draft = {
        id,
        type: "highlight",
        x: pt.x,
        y: pt.y,
        width: 0,
        height: 0,
        color: activeColor,
        strokeWidth: activeStrokeWidth,
      };
    } else {
      draft = {
        id,
        type: "censor",
        x: pt.x,
        y: pt.y,
        width: 0,
        height: 0,
        color: activeColor,
      };
    }

    setInteraction({
      kind: "draw",
      startX: pt.x,
      startY: pt.y,
      draft,
    });
  };

  const handleAnnotationPointerDown = (
    e: ReactPointerEvent<SVGElement>,
    annotation: Annotation
  ) => {
    if (e.button !== 0) return;
    e.stopPropagation();
    onSelect(annotation.id);
    const pt = clientToImage(e.clientX, e.clientY);
    svgRef.current?.setPointerCapture(e.pointerId);
    setInteraction({
      kind: "move",
      id: annotation.id,
      startX: pt.x,
      startY: pt.y,
      origin: annotation,
      draft: annotation,
    });
  };

  const handleResizePointerDown = (
    e: ReactPointerEvent<SVGCircleElement>,
    annotation: Annotation,
    handle: ResizeHandle
  ) => {
    if (e.button !== 0) return;
    e.stopPropagation();
    const pt = clientToImage(e.clientX, e.clientY);
    svgRef.current?.setPointerCapture(e.pointerId);
    setInteraction({
      kind: "resize",
      id: annotation.id,
      handle,
      startX: pt.x,
      startY: pt.y,
      origin: annotation,
      draft: annotation,
    });
  };

  const handlePointerMove = (e: ReactPointerEvent<SVGSVGElement>) => {
    if (!interaction) return;
    const pt = clientToImage(e.clientX, e.clientY);

    if (interaction.kind === "draw") {
      if (interaction.draft.type === "arrow") {
        setInteraction({
          ...interaction,
          draft: { ...interaction.draft, x2: pt.x, y2: pt.y },
        });
      } else {
        const rect = normalizeRect(interaction.startX, interaction.startY, pt.x, pt.y);
        setInteraction({
          ...interaction,
          draft: { ...interaction.draft, ...rect },
        });
      }
      return;
    }

    const dx = pt.x - interaction.startX;
    const dy = pt.y - interaction.startY;
    if (interaction.kind === "move") {
      setInteraction({
        ...interaction,
        draft: moveAnnotation(interaction.origin, dx, dy, imageWidth, imageHeight),
      });
      return;
    }

    setInteraction({
      ...interaction,
      draft: resizeAnnotation(
        interaction.origin,
        interaction.handle,
        dx,
        dy,
        imageWidth,
        imageHeight
      ),
    });
  };

  const handlePointerUp = () => {
    if (!interaction) return;
    const current = interaction;
    setInteraction(null);

    if (current.kind === "draw") {
      const d = current.draft;
      const isValid =
        d.type === "arrow"
          ? Math.hypot(d.x2 - d.x1, d.y2 - d.y1) >= 8
          : d.width >= 6 && d.height >= 6;
      if (!isValid) return;
      onCommitAnnotations([...annotations, d]);
      onSelect(d.id);
      return;
    }

    const changed = JSON.stringify(current.origin) !== JSON.stringify(current.draft);
    if (!changed) return;
    onCommitAnnotations(
      annotations.map((ann) => (ann.id === current.id ? current.draft : ann))
    );
  };

  const stageBackground =
    settings.background.kind === "transparent"
      ? "transparent"
      : settings.background.kind === "solid"
        ? settings.background.value
        : `linear-gradient(${settings.background.angle}deg, ${settings.background.from}, ${settings.background.to})`;

  return (
    <div className={styles.stageViewport}>
      <div
        ref={stageRef}
        className={styles.stageFrame}
        style={{
          width: `min(100cqw, calc(100cqh * ${layout.totalWidth / layout.totalHeight}))`,
          aspectRatio: `${layout.totalWidth} / ${layout.totalHeight}`,
          background: stageBackground,
        }}
      >
        <div
          className={styles.cardBox}
          style={{
            left: `${(layout.cardX / layout.totalWidth) * 100}%`,
            top: `${(layout.cardY / layout.totalHeight) * 100}%`,
            width: `${(layout.cardWidth / layout.totalWidth) * 100}%`,
            height: `${(layout.cardHeight / layout.totalHeight) * 100}%`,
            borderRadius: `${settings.borderRadius * previewScale}px`,
            boxShadow: SHADOW_CSS[settings.shadow],
          }}
        >
          {settings.browserFrame && (
            <div
              className={styles.browserBar}
              data-theme={settings.frameTheme}
              style={{
                height: `${(layout.frameHeaderHeight / layout.cardHeight) * 100}%`,
              }}
            >
              <span className={styles.browserDots} aria-hidden="true">
                <span
                  className={styles.browserDot}
                  style={{ background: "var(--error)" }}
                />
                <span
                  className={styles.browserDot}
                  style={{ background: "var(--palette-orange)" }}
                />
                <span
                  className={styles.browserDot}
                  style={{ background: "var(--palette-green)" }}
                />
              </span>
              {settings.frameTitle.trim() ? (
                <span className={styles.browserTitle}>{settings.frameTitle.trim()}</span>
              ) : null}
            </div>
          )}
          <div className={styles.imageLayer}>
            {/* eslint-disable-next-line @next/next/no-img-element -- Local raster stays in browser memory. */}
            <img
              src={imageUrl}
              alt={imageName}
              width={imageWidth}
              height={imageHeight}
              className={styles.sourceImg}
            />
            <svg
              ref={svgRef}
              className={styles.overlaySvg}
              viewBox={`0 0 ${imageWidth} ${imageHeight}`}
              preserveAspectRatio="none"
              style={{
                cursor: toolMode === "select" ? "default" : "crosshair",
              }}
              onPointerDown={handleBackgroundPointerDown}
              onPointerMove={handlePointerMove}
              onPointerUp={handlePointerUp}
              onPointerCancel={handlePointerUp}
            >
              {displayList.map((ann) => {
                const isSelected = ann.id === selectedId;
                if (ann.type === "censor") {
                  return (
                    <g key={ann.id}>
                      <rect
                        x={ann.x}
                        y={ann.y}
                        width={ann.width}
                        height={ann.height}
                        fill={ann.color}
                        style={{ cursor: "move" }}
                        onPointerDown={(e) => handleAnnotationPointerDown(e, ann)}
                      />
                      {isSelected && (
                        <>
                          <rect
                            x={ann.x}
                            y={ann.y}
                            width={ann.width}
                            height={ann.height}
                            fill="none"
                            stroke="var(--palette-lilac)"
                            strokeWidth={Math.max(2, 2 / Math.max(previewScale, 0.25))}
                            strokeDasharray={`${Math.max(4, 5 / Math.max(previewScale, 0.25))}`}
                            pointerEvents="none"
                          />
                          {(
                            [
                              ["nw", ann.x, ann.y, "nwse-resize"],
                              ["ne", ann.x + ann.width, ann.y, "nesw-resize"],
                              ["sw", ann.x, ann.y + ann.height, "nesw-resize"],
                              [
                                "se",
                                ann.x + ann.width,
                                ann.y + ann.height,
                                "nwse-resize",
                              ],
                            ] as const
                          ).map(([handle, cx, cy, cursor]) => (
                            <circle
                              key={handle}
                              cx={cx}
                              cy={cy}
                              r={handleRadius}
                              fill={BRAND_COLORS.surface}
                              stroke="var(--palette-lilac)"
                              strokeWidth={Math.max(2, 2 / Math.max(previewScale, 0.25))}
                              style={{ cursor }}
                              onPointerDown={(e) =>
                                handleResizePointerDown(e, ann, handle)
                              }
                            />
                          ))}
                        </>
                      )}
                    </g>
                  );
                }

                if (ann.type === "highlight") {
                  return (
                    <g key={ann.id}>
                      <rect
                        x={ann.x}
                        y={ann.y}
                        width={ann.width}
                        height={ann.height}
                        fill={ann.color}
                        fillOpacity={0.1}
                        stroke={ann.color}
                        strokeWidth={ann.strokeWidth}
                        strokeLinejoin="round"
                        style={{ cursor: "move" }}
                        onPointerDown={(e) => handleAnnotationPointerDown(e, ann)}
                      />
                      {isSelected && (
                        <>
                          <rect
                            x={ann.x}
                            y={ann.y}
                            width={ann.width}
                            height={ann.height}
                            fill="none"
                            stroke="var(--palette-lilac)"
                            strokeWidth={Math.max(2, 2 / Math.max(previewScale, 0.25))}
                            strokeDasharray={`${Math.max(4, 5 / Math.max(previewScale, 0.25))}`}
                            pointerEvents="none"
                          />
                          {(
                            [
                              ["nw", ann.x, ann.y, "nwse-resize"],
                              ["ne", ann.x + ann.width, ann.y, "nesw-resize"],
                              ["sw", ann.x, ann.y + ann.height, "nesw-resize"],
                              [
                                "se",
                                ann.x + ann.width,
                                ann.y + ann.height,
                                "nwse-resize",
                              ],
                            ] as const
                          ).map(([handle, cx, cy, cursor]) => (
                            <circle
                              key={handle}
                              cx={cx}
                              cy={cy}
                              r={handleRadius}
                              fill={BRAND_COLORS.surface}
                              stroke="var(--palette-lilac)"
                              strokeWidth={Math.max(2, 2 / Math.max(previewScale, 0.25))}
                              style={{ cursor }}
                              onPointerDown={(e) =>
                                handleResizePointerDown(e, ann, handle)
                              }
                            />
                          ))}
                        </>
                      )}
                    </g>
                  );
                }

                const head = getArrowHeadPoints(
                  ann.x1,
                  ann.y1,
                  ann.x2,
                  ann.y2,
                  ann.strokeWidth
                );
                const shaftEndX = (head.leftX + head.rightX) / 2;
                const shaftEndY = (head.leftY + head.rightY) / 2;
                return (
                  <g key={ann.id}>
                    {/* Wider transparent hit target for easy arrow selection */}
                    <line
                      x1={ann.x1}
                      y1={ann.y1}
                      x2={ann.x2}
                      y2={ann.y2}
                      stroke="transparent"
                      strokeWidth={Math.max(20, ann.strokeWidth * 4)}
                      style={{ cursor: "move" }}
                      onPointerDown={(e) => handleAnnotationPointerDown(e, ann)}
                    />
                    <line
                      x1={ann.x1}
                      y1={ann.y1}
                      x2={shaftEndX}
                      y2={shaftEndY}
                      stroke={ann.color}
                      strokeWidth={ann.strokeWidth}
                      strokeLinecap="round"
                      pointerEvents="none"
                    />
                    <polygon
                      points={`${head.tipX},${head.tipY} ${head.leftX},${head.leftY} ${head.rightX},${head.rightY}`}
                      fill={ann.color}
                      style={{ cursor: "move" }}
                      onPointerDown={(e) => handleAnnotationPointerDown(e, ann)}
                    />
                    {isSelected && (
                      <>
                        <circle
                          cx={ann.x1}
                          cy={ann.y1}
                          r={handleRadius}
                          fill={BRAND_COLORS.surface}
                          stroke="var(--palette-lilac)"
                          strokeWidth={Math.max(2, 2 / Math.max(previewScale, 0.25))}
                          style={{ cursor: "grab" }}
                          onPointerDown={(e) => handleResizePointerDown(e, ann, "start")}
                        />
                        <circle
                          cx={ann.x2}
                          cy={ann.y2}
                          r={handleRadius}
                          fill={BRAND_COLORS.surface}
                          stroke="var(--palette-lilac)"
                          strokeWidth={Math.max(2, 2 / Math.max(previewScale, 0.25))}
                          style={{ cursor: "grab" }}
                          onPointerDown={(e) => handleResizePointerDown(e, ann, "end")}
                        />
                      </>
                    )}
                  </g>
                );
              })}
            </svg>
          </div>
        </div>
      </div>
    </div>
  );
}
