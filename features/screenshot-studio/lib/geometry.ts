import type { Annotation, ResizeHandle, StudioSettings } from "./types.ts";

export type StudioLayout = {
  totalWidth: number;
  totalHeight: number;
  padding: number;
  frameHeaderHeight: number;
  cardX: number;
  cardY: number;
  cardWidth: number;
  cardHeight: number;
  imageX: number;
  imageY: number;
  imageWidth: number;
  imageHeight: number;
};

export const MIN_BOX_SIZE = 8;
export const BROWSER_FRAME_HEIGHT = 40;

export function clamp(value: number, min: number, max: number): number {
  return Math.min(Math.max(value, min), max);
}

export function computeStudioLayout(
  imageWidth: number,
  imageHeight: number,
  settings: Pick<StudioSettings, "padding" | "browserFrame">
): StudioLayout {
  const padding = Math.max(0, Math.round(settings.padding));
  const frameHeaderHeight = settings.browserFrame ? BROWSER_FRAME_HEIGHT : 0;
  const cardWidth = imageWidth;
  const cardHeight = imageHeight + frameHeaderHeight;
  const totalWidth = cardWidth + padding * 2;
  const totalHeight = cardHeight + padding * 2;

  return {
    totalWidth,
    totalHeight,
    padding,
    frameHeaderHeight,
    cardX: padding,
    cardY: padding,
    cardWidth,
    cardHeight,
    imageX: padding,
    imageY: padding + frameHeaderHeight,
    imageWidth,
    imageHeight,
  };
}

export function normalizeRect(
  x1: number,
  y1: number,
  x2: number,
  y2: number
): { x: number; y: number; width: number; height: number } {
  const x = Math.min(x1, x2);
  const y = Math.min(y1, y2);
  const width = Math.abs(x2 - x1);
  const height = Math.abs(y2 - y1);
  return { x, y, width, height };
}

export function moveAnnotation(
  annotation: Annotation,
  dx: number,
  dy: number,
  boundsWidth: number,
  boundsHeight: number
): Annotation {
  if (annotation.type === "arrow") {
    const minX = Math.min(annotation.x1, annotation.x2);
    const maxX = Math.max(annotation.x1, annotation.x2);
    const minY = Math.min(annotation.y1, annotation.y2);
    const maxY = Math.max(annotation.y1, annotation.y2);

    const clampedDx = clamp(dx, -minX, boundsWidth - maxX);
    const clampedDy = clamp(dy, -minY, boundsHeight - maxY);

    return {
      ...annotation,
      x1: annotation.x1 + clampedDx,
      y1: annotation.y1 + clampedDy,
      x2: annotation.x2 + clampedDx,
      y2: annotation.y2 + clampedDy,
    };
  }

  const x = clamp(annotation.x + dx, 0, Math.max(0, boundsWidth - annotation.width));
  const y = clamp(annotation.y + dy, 0, Math.max(0, boundsHeight - annotation.height));
  return { ...annotation, x, y };
}

export function resizeAnnotation(
  annotation: Annotation,
  handle: ResizeHandle,
  dx: number,
  dy: number,
  boundsWidth: number,
  boundsHeight: number
): Annotation {
  if (annotation.type === "arrow") {
    if (handle === "start") {
      return {
        ...annotation,
        x1: clamp(annotation.x1 + dx, 0, boundsWidth),
        y1: clamp(annotation.y1 + dy, 0, boundsHeight),
      };
    }
    if (handle === "end") {
      return {
        ...annotation,
        x2: clamp(annotation.x2 + dx, 0, boundsWidth),
        y2: clamp(annotation.y2 + dy, 0, boundsHeight),
      };
    }
    return annotation;
  }

  const minW = Math.min(MIN_BOX_SIZE, boundsWidth);
  const minH = Math.min(MIN_BOX_SIZE, boundsHeight);

  let left = annotation.x;
  let top = annotation.y;
  let right = annotation.x + annotation.width;
  let bottom = annotation.y + annotation.height;

  if (handle.includes("w")) {
    left = clamp(left + dx, 0, right - minW);
  }
  if (handle.includes("e")) {
    right = clamp(right + dx, left + minW, boundsWidth);
  }
  if (handle.includes("n")) {
    top = clamp(top + dy, 0, bottom - minH);
  }
  if (handle.includes("s")) {
    bottom = clamp(bottom + dy, top + minH, boundsHeight);
  }

  return {
    ...annotation,
    x: left,
    y: top,
    width: right - left,
    height: bottom - top,
  };
}

export function getArrowHeadPoints(
  x1: number,
  y1: number,
  x2: number,
  y2: number,
  strokeWidth: number
): {
  tipX: number;
  tipY: number;
  leftX: number;
  leftY: number;
  rightX: number;
  rightY: number;
} {
  const angle = Math.atan2(y2 - y1, x2 - x1);
  const headLength = Math.max(12, strokeWidth * 3.4);
  const spread = Math.PI / 6.5;

  return {
    tipX: x2,
    tipY: y2,
    leftX: x2 - headLength * Math.cos(angle - spread),
    leftY: y2 - headLength * Math.sin(angle - spread),
    rightX: x2 - headLength * Math.cos(angle + spread),
    rightY: y2 - headLength * Math.sin(angle + spread),
  };
}
