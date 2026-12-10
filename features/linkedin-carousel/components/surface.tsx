"use client";

import { useEffect, useMemo, useRef, useState, type PointerEvent } from "react";
import { loadBitmaps, renderSlide } from "../lib/render";
import type { Element, Project, Slide } from "../lib/project";
import type { Dictionary } from "@/lib/i18n/dictionaries";
import styles from "../studio.module.css";

type Labels = Dictionary["linkedinCarousel"];

export type CanvasFlags = { overflow: boolean; lowContrast: boolean };
export function Surface({
  project,
  slide,
  position,
  total,
  preview = 900,
  label,
  onQuality,
  defer = false,
}: {
  project: Project;
  slide: Slide;
  position: number;
  total: number;
  preview?: number;
  label: string;
  onQuality?: (flags: CanvasFlags | null) => void;
  defer?: boolean;
}) {
  const ref = useRef<HTMLCanvasElement>(null);
  const [visible, setVisible] = useState(!defer);
  const { width, height, theme, brand, title } = project;
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    if (visible || !ref.current) return;
    const watcher = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting) {
          setVisible(true);
          watcher.disconnect();
        }
      },
      { rootMargin: "180px" }
    );
    watcher.observe(ref.current);
    return () => watcher.disconnect();
  }, [visible]);

  useEffect(() => {
    if (!visible) return;
    let active = true;
    const canvas = ref.current;
    if (!canvas) return;
    const renderProject = { width, height, theme, brand, title } as Project;
    void loadBitmaps(renderProject, slide)
      .then((bitmaps) => {
        if (!active) return;
        const scale = Math.min(1, preview / Math.max(width, height));
        const flags = renderSlide(
          canvas,
          renderProject,
          slide,
          position,
          total,
          scale,
          bitmaps
        );
        setFailed(false);
        onQuality?.(flags);
      })
      .catch(() => {
        if (active) {
          setFailed(true);
          onQuality?.(null);
        }
      });
    return () => {
      active = false;
    };
  }, [
    width,
    height,
    theme,
    brand,
    title,
    slide,
    visible,
    preview,
    position,
    total,
    onQuality,
  ]);

  return (
    <canvas
      ref={ref}
      className={styles.surface}
      style={{
        aspectRatio: `${width} / ${height}`,
        background: slide.override.background ?? theme.background,
      }}
      role="img"
      aria-label={label}
      aria-hidden={!label || undefined}
      data-error={failed || undefined}
    />
  );
}

type PointerState = {
  id: number;
  x: number;
  y: number;
  element: Element;
  mode: "move" | "resize";
};
export function CanvasEditor({
  project,
  slide,
  position,
  total,
  labels,
  selected,
  onSelect,
  onUpdate,
  onQuality,
  zoom,
  snap,
  safe,
}: {
  project: Project;
  slide: Slide;
  position: number;
  total: number;
  labels: Labels;
  selected: string | null;
  onSelect: (id: string) => void;
  onUpdate: (element: Element) => void;
  onQuality: (flags: CanvasFlags | null) => void;
  zoom: number;
  snap: boolean;
  safe: boolean;
}) {
  const canvas = useRef<HTMLDivElement>(null);
  const pointer = useRef<PointerState | null>(null);
  const [draft, setDraft] = useState<Element | null>(null);
  const shape = slide.elements.find(({ id }) => id === selected);
  const previewSlide = useMemo(
    () =>
      draft
        ? {
            ...slide,
            elements: slide.elements.map((element) =>
              element.id === draft.id ? draft : element
            ),
          }
        : slide,
    [draft, slide]
  );

  function start(
    event: PointerEvent<HTMLElement>,
    element: Element,
    mode: PointerState["mode"]
  ) {
    if (event.button !== 0) return;
    event.stopPropagation();
    onSelect(element.id);
    if (element.locked) return;
    event.currentTarget.setPointerCapture(event.pointerId);
    pointer.current = {
      id: event.pointerId,
      x: event.clientX,
      y: event.clientY,
      element,
      mode,
    };
    setDraft(element);
  }
  function move(event: PointerEvent) {
    const start = pointer.current;
    const bounds = canvas.current?.getBoundingClientRect();
    if (!start || start.id !== event.pointerId || !bounds) return;
    const dx = ((event.clientX - start.x) / bounds.width) * 100;
    const dy = ((event.clientY - start.y) / bounds.height) * 100;
    const round = (value: number) =>
      snap ? Math.round(value / 2) * 2 : Math.round(value * 10) / 10;
    const clamp = (value: number, min: number, max: number) =>
      Math.min(max, Math.max(min, round(value)));
    const item = start.element;
    setDraft(
      start.mode === "move"
        ? {
            ...item,
            x: clamp(item.x + dx, 0, 100 - item.width),
            y: clamp(item.y + dy, 0, 100 - item.height),
          }
        : {
            ...item,
            width: clamp(item.width + dx, 2, 100 - item.x),
            height: clamp(item.height + dy, 2, 100 - item.y),
          }
    );
  }
  function end(event: PointerEvent, cancelled = false) {
    if (pointer.current?.id !== event.pointerId) return;
    const old = pointer.current.element;
    pointer.current = null;
    if (
      !cancelled &&
      draft &&
      (draft.x !== old.x ||
        draft.y !== old.y ||
        draft.width !== old.width ||
        draft.height !== old.height)
    )
      onUpdate(draft);
    setDraft(null);
  }

  return (
    <div className={styles.canvasViewport}>
      <div
        ref={canvas}
        className={styles.canvasStage}
        style={{
          width: `${zoom}%`,
          maxWidth:
            zoom <= 100
              ? `${Math.min(700, (550 * project.width) / project.height)}px`
              : undefined,
          aspectRatio: `${project.width} / ${project.height}`,
        }}
      >
        <Surface
          project={project}
          slide={previewSlide}
          position={position}
          total={total}
          label={slide.title || `${labels.slide} ${position}`}
          onQuality={onQuality}
        />
        {safe && (
          <div
            className={styles.safeArea}
            aria-hidden="true"
            style={{ inset: `${project.theme.spacing}%` }}
          />
        )}
        {previewSlide.elements.map((element, index) => (
          <div
            key={element.id}
            className={styles.elementBounds}
            data-selected={element.id === selected}
            style={{
              left: `${element.x}%`,
              top: `${element.y}%`,
              width: `${element.width}%`,
              height: `${element.height}%`,
              transform: `rotate(${element.rotation}deg)`,
            }}
          >
            <button
              type="button"
              className={styles.elementHit}
              aria-label={`${labels.elements} ${index + 1} · ${element.type}`}
              aria-pressed={element.id === selected}
              onClick={() => onSelect(element.id)}
              onPointerDown={(event) => start(event, element, "move")}
              onPointerMove={move}
              onPointerUp={end}
              onPointerCancel={(event) => end(event, true)}
            />
            {shape?.id === element.id && !element.locked && (
              <button
                type="button"
                className={styles.resizeHandle}
                tabIndex={-1}
                aria-label={labels.width}
                onPointerDown={(event) => start(event, element, "resize")}
                onPointerMove={move}
                onPointerUp={end}
                onPointerCancel={(event) => end(event, true)}
              />
            )}
          </div>
        ))}
      </div>
    </div>
  );
}
