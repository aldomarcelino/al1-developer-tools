import { BRAND_COLORS } from "../../../lib/brand-colors.ts";
import { computeStudioLayout, getArrowHeadPoints } from "./geometry.ts";
import type { Annotation, ShadowPreset, StudioSettings } from "./types.ts";

const SHADOW_SPECS: Record<
  ShadowPreset,
  { blur: number; offsetY: number; color: string } | null
> = {
  none: null,
  subtle: { blur: 18, offsetY: 6, color: "rgba(15, 23, 42, 0.14)" },
  medium: { blur: 36, offsetY: 14, color: "rgba(15, 23, 42, 0.22)" },
  deep: { blur: 64, offsetY: 24, color: "rgba(15, 23, 42, 0.34)" },
};

function traceRoundedRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  width: number,
  height: number,
  radius: number
) {
  const r = Math.min(Math.max(0, radius), width / 2, height / 2);
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.lineTo(x + width - r, y);
  ctx.quadraticCurveTo(x + width, y, x + width, y + r);
  ctx.lineTo(x + width, y + height - r);
  ctx.quadraticCurveTo(x + width, y + height, x + width - r, y + height);
  ctx.lineTo(x + r, y + height);
  ctx.quadraticCurveTo(x, y + height, x, y + height - r);
  ctx.lineTo(x, y + r);
  ctx.quadraticCurveTo(x, y, x + r, y);
  ctx.closePath();
}

function drawBackground(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  settings: StudioSettings
) {
  if (settings.background.kind === "transparent") return;

  if (settings.background.kind === "solid") {
    ctx.fillStyle = settings.background.value;
    ctx.fillRect(0, 0, width, height);
    return;
  }

  const rad = ((settings.background.angle - 90) * Math.PI) / 180;
  const halfDiag = Math.hypot(width, height) / 2;
  const cx = width / 2;
  const cy = height / 2;
  const dx = Math.cos(rad) * halfDiag;
  const dy = Math.sin(rad) * halfDiag;
  const gradient = ctx.createLinearGradient(cx - dx, cy - dy, cx + dx, cy + dy);
  gradient.addColorStop(0, settings.background.from);
  gradient.addColorStop(1, settings.background.to);
  ctx.fillStyle = gradient;
  ctx.fillRect(0, 0, width, height);
}

function drawBrowserFrame(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  width: number,
  height: number,
  theme: "light" | "dark",
  title: string
) {
  const isDark = theme === "dark";
  ctx.fillStyle = isDark ? BRAND_COLORS.ink : BRAND_COLORS.lilac;
  ctx.fillRect(x, y, width, height);

  ctx.fillStyle = isDark ? "rgba(255, 255, 255, 0.08)" : "rgba(15, 23, 42, 0.08)";
  ctx.fillRect(x, y + height - 1, width, 1);

  const dotY = y + height / 2;
  const dots = [
    { offset: 18, color: BRAND_COLORS.error },
    { offset: 36, color: BRAND_COLORS.orange },
    { offset: 54, color: BRAND_COLORS.green },
  ];
  for (const dot of dots) {
    ctx.beginPath();
    ctx.arc(x + dot.offset, dotY, 5.5, 0, Math.PI * 2);
    ctx.fillStyle = dot.color;
    ctx.fill();
  }

  const cleanTitle = title.trim();
  if (cleanTitle) {
    ctx.save();
    ctx.font = "500 12px Inter, system-ui, -apple-system, sans-serif";
    ctx.fillStyle = isDark ? BRAND_COLORS.lilac : BRAND_COLORS.lilac;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(cleanTitle, x + width / 2, dotY, Math.max(80, width - 160));
    ctx.restore();
  }
}

export function drawAnnotationOnContext(
  ctx: CanvasRenderingContext2D,
  annotation: Annotation,
  offsetX: number,
  offsetY: number
) {
  ctx.save();
  ctx.translate(offsetX, offsetY);

  if (annotation.type === "censor") {
    // Solid opaque fill permanently overwrites underlying image pixels in the bitmap.
    ctx.globalCompositeOperation = "source-over";
    ctx.globalAlpha = 1;
    ctx.fillStyle = annotation.color;
    ctx.fillRect(
      Math.round(annotation.x),
      Math.round(annotation.y),
      Math.max(1, Math.round(annotation.width)),
      Math.max(1, Math.round(annotation.height))
    );
    ctx.restore();
    return;
  }

  if (annotation.type === "highlight") {
    ctx.strokeStyle = annotation.color;
    ctx.lineWidth = annotation.strokeWidth;
    ctx.lineJoin = "round";
    ctx.globalAlpha = 0.1;
    ctx.fillStyle = annotation.color;
    ctx.fillRect(annotation.x, annotation.y, annotation.width, annotation.height);
    ctx.globalAlpha = 1;
    ctx.strokeRect(annotation.x, annotation.y, annotation.width, annotation.height);
    ctx.restore();
    return;
  }

  // Arrow
  const { x1, y1, x2, y2, strokeWidth, color } = annotation;
  const head = getArrowHeadPoints(x1, y1, x2, y2, strokeWidth);
  const shaftEndX = (head.leftX + head.rightX) / 2;
  const shaftEndY = (head.leftY + head.rightY) / 2;

  ctx.strokeStyle = color;
  ctx.fillStyle = color;
  ctx.lineWidth = strokeWidth;
  ctx.lineCap = "round";
  ctx.beginPath();
  ctx.moveTo(x1, y1);
  ctx.lineTo(shaftEndX, shaftEndY);
  ctx.stroke();

  ctx.beginPath();
  ctx.moveTo(head.tipX, head.tipY);
  ctx.lineTo(head.leftX, head.leftY);
  ctx.lineTo(head.rightX, head.rightY);
  ctx.closePath();
  ctx.fill();

  ctx.restore();
}

export function renderStudioToCanvas(
  sourceImage: CanvasImageSource & {
    naturalWidth?: number;
    naturalHeight?: number;
    width: number;
    height: number;
  },
  annotations: readonly Annotation[],
  settings: StudioSettings,
  targetCanvas?: HTMLCanvasElement
): HTMLCanvasElement {
  const imageWidth = sourceImage.naturalWidth || sourceImage.width;
  const imageHeight = sourceImage.naturalHeight || sourceImage.height;
  const layout = computeStudioLayout(imageWidth, imageHeight, settings);

  const canvas = targetCanvas ?? document.createElement("canvas");
  canvas.width = layout.totalWidth;
  canvas.height = layout.totalHeight;

  const ctx = canvas.getContext("2d");
  if (!ctx) {
    throw new Error("Could not initialize 2D canvas context.");
  }

  ctx.clearRect(0, 0, layout.totalWidth, layout.totalHeight);
  drawBackground(ctx, layout.totalWidth, layout.totalHeight, settings);

  // Card shadow
  const shadow = SHADOW_SPECS[settings.shadow];
  if (shadow) {
    ctx.save();
    ctx.shadowColor = shadow.color;
    ctx.shadowBlur = shadow.blur;
    ctx.shadowOffsetX = 0;
    ctx.shadowOffsetY = shadow.offsetY;
    ctx.fillStyle = BRAND_COLORS.surface;
    traceRoundedRect(
      ctx,
      layout.cardX,
      layout.cardY,
      layout.cardWidth,
      layout.cardHeight,
      settings.borderRadius
    );
    ctx.fill();
    ctx.restore();
  }

  // Clipped card content (browser frame + screenshot + annotations)
  ctx.save();
  traceRoundedRect(
    ctx,
    layout.cardX,
    layout.cardY,
    layout.cardWidth,
    layout.cardHeight,
    settings.borderRadius
  );
  ctx.clip();

  if (settings.browserFrame) {
    drawBrowserFrame(
      ctx,
      layout.cardX,
      layout.cardY,
      layout.cardWidth,
      layout.frameHeaderHeight,
      settings.frameTheme,
      settings.frameTitle
    );
  }

  ctx.drawImage(
    sourceImage,
    layout.imageX,
    layout.imageY,
    layout.imageWidth,
    layout.imageHeight
  );

  for (const annotation of annotations) {
    drawAnnotationOnContext(ctx, annotation, layout.imageX, layout.imageY);
  }

  ctx.restore();
  return canvas;
}

export async function exportStudioPng(
  sourceImage: HTMLImageElement,
  annotations: readonly Annotation[],
  settings: StudioSettings
): Promise<Blob> {
  const canvas = renderStudioToCanvas(sourceImage, annotations, settings);
  const blob = await new Promise<Blob | null>((resolve) =>
    canvas.toBlob(resolve, "image/png")
  );
  if (!blob) {
    throw new Error("Could not encode PNG image.");
  }
  return blob;
}
