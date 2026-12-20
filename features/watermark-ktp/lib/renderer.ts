import { BRAND_COLORS } from "../../../lib/brand-colors.ts";
import type { RedactionBox, WatermarkConfig, WatermarkFontFamily } from "../types.ts";
import { resolveWatermarkLines } from "./watermark-text.ts";

function resolveFontStack(family: WatermarkFontFamily): string {
  switch (family) {
    case "mono":
      return '"JetBrains Mono", ui-monospace, SFMono-Regular, monospace';
    case "serif":
      return 'Georgia, "Times New Roman", serif';
    case "sans":
    default:
      return '"Manrope", system-ui, -apple-system, sans-serif';
  }
}

export function getRotatedDimensions(
  width: number,
  height: number,
  rotation: number
): { width: number; height: number } {
  const normalized = ((rotation % 360) + 360) % 360;
  if (normalized === 90 || normalized === 270) {
    return { width: height, height: width };
  }
  return { width, height };
}

function drawTextWithSpacing(
  ctx: CanvasRenderingContext2D,
  text: string,
  x: number,
  y: number,
  letterSpacingPx: number,
  stroke: boolean
) {
  if (Math.abs(letterSpacingPx) < 0.25 || text.length <= 1) {
    if (stroke) ctx.strokeText(text, x, y);
    ctx.fillText(text, x, y);
    return;
  }

  const widths = [...text].map((ch) => ctx.measureText(ch).width);
  const totalWidth =
    widths.reduce((sum, w) => sum + w, 0) + letterSpacingPx * (text.length - 1);

  let cursorX = x;
  if (ctx.textAlign === "center") cursorX = x - totalWidth / 2;
  else if (ctx.textAlign === "right") cursorX = x - totalWidth;

  const prevAlign = ctx.textAlign;
  ctx.textAlign = "left";
  for (let i = 0; i < text.length; i += 1) {
    const ch = text[i];
    if (stroke) ctx.strokeText(ch, cursorX, y);
    ctx.fillText(ch, cursorX, y);
    cursorX += widths[i] + letterSpacingPx;
  }
  ctx.textAlign = prevAlign;
}

function drawWatermarkBlock(
  ctx: CanvasRenderingContext2D,
  lines: string[],
  centerX: number,
  centerY: number,
  angleDeg: number,
  fontSize: number,
  config: WatermarkConfig
) {
  if (lines.length === 0) return;

  const lineHeightPx = fontSize * config.lineHeight;
  const letterSpacingPx = fontSize * config.letterSpacing;
  const blockHeight = lines.length * lineHeightPx;

  ctx.save();
  ctx.translate(centerX, centerY);
  ctx.rotate((angleDeg * Math.PI) / 180);
  ctx.font = `${config.fontWeight} ${fontSize}px ${resolveFontStack(config.fontFamily)}`;
  ctx.textBaseline = "middle";
  ctx.textAlign = config.textAlign;

  const maxLineWidth = Math.max(
    ...lines.map(
      (line) =>
        ctx.measureText(line).width + Math.max(0, line.length - 1) * letterSpacingPx
    )
  );

  let textOffsetX = 0;
  if (config.textAlign === "left") textOffsetX = -maxLineWidth / 2;
  else if (config.textAlign === "right") textOffsetX = maxLineWidth / 2;

  if (config.textBackground) {
    const padX = fontSize * 0.65;
    const padY = fontSize * 0.4;
    ctx.save();
    ctx.fillStyle = BRAND_COLORS.surface;
    ctx.globalAlpha = Math.min(0.85, config.opacity * 1.4);
    ctx.fillRect(
      -maxLineWidth / 2 - padX,
      -blockHeight / 2 - padY,
      maxLineWidth + padX * 2,
      blockHeight + padY * 2
    );
    ctx.restore();
  }

  ctx.fillStyle = config.color;
  ctx.strokeStyle = BRAND_COLORS.surface;
  ctx.lineWidth = Math.max(1.5, fontSize * 0.08);
  ctx.lineJoin = "round";

  lines.forEach((line, idx) => {
    const y = -blockHeight / 2 + lineHeightPx * (idx + 0.5);
    drawTextWithSpacing(ctx, line, textOffsetX, y, letterSpacingPx, config.textOutline);
  });

  ctx.restore();
}

export interface RenderOptions {
  rotation?: number;
  maxDimension?: number;
  showWatermark?: boolean;
  positionOverride?: { x: number; y: number };
}

/**
 * Shared rendering model used for both live preview and final full-resolution export.
 */
export function renderWatermarkedPage(
  sourceCanvas: HTMLCanvasElement,
  config: WatermarkConfig,
  redactions: RedactionBox[],
  options: RenderOptions = {}
): HTMLCanvasElement {
  const rotation = options.rotation ?? 0;
  const showWatermark = options.showWatermark ?? true;
  const dims = getRotatedDimensions(sourceCanvas.width, sourceCanvas.height, rotation);

  const scale = options.maxDimension
    ? Math.min(1, options.maxDimension / Math.max(dims.width, dims.height))
    : 1;

  const outWidth = Math.max(1, Math.round(dims.width * scale));
  const outHeight = Math.max(1, Math.round(dims.height * scale));

  const out = document.createElement("canvas");
  out.width = outWidth;
  out.height = outHeight;
  const ctx = out.getContext("2d");
  if (!ctx) return out;

  // 1. Draw rotated document image
  ctx.save();
  ctx.translate(outWidth / 2, outHeight / 2);
  ctx.rotate(((((rotation % 360) + 360) % 360) * Math.PI) / 180);
  const drawW = Math.abs((rotation % 180) / 90) === 1 ? outHeight : outWidth;
  const drawH = Math.abs((rotation % 180) / 90) === 1 ? outWidth : outHeight;
  ctx.drawImage(sourceCanvas, -drawW / 2, -drawH / 2, drawW, drawH);
  ctx.restore();

  // 2. Draw permanent solid redaction boxes (normalized 0..1)
  for (const box of redactions) {
    ctx.fillStyle = box.color || BRAND_COLORS.ink;
    ctx.fillRect(
      box.x * outWidth,
      box.y * outHeight,
      box.w * outWidth,
      box.h * outHeight
    );
  }

  if (!showWatermark) return out;

  const lines = resolveWatermarkLines(config);
  if (lines.length === 0) return out;

  const minSide = Math.min(outWidth, outHeight);
  const baseFontSize = Math.max(11, minSide * 0.046 * config.fontSizeScale);
  const pos = options.positionOverride ?? config.position;

  ctx.save();
  ctx.globalAlpha = Math.max(0.02, Math.min(1, config.opacity));

  if (config.layout === "diagonal") {
    drawWatermarkBlock(
      ctx,
      lines,
      pos.x * outWidth,
      pos.y * outHeight,
      config.rotation,
      baseFontSize,
      config
    );
  } else if (config.layout === "centered") {
    drawWatermarkBlock(
      ctx,
      lines,
      pos.x * outWidth,
      pos.y * outHeight,
      0,
      baseFontSize * 1.05,
      config
    );
  } else if (config.layout === "horizontal") {
    drawWatermarkBlock(
      ctx,
      lines,
      pos.x * outWidth,
      pos.y * outHeight,
      0,
      baseFontSize,
      config
    );
  } else if (config.layout === "repeated") {
    const densityFactor =
      config.patternDensity === 1 ? 1.35 : config.patternDensity === 3 ? 0.72 : 1;
    const tileFont = Math.max(10, baseFontSize * 0.78);
    const stepX = Math.max(120, tileFont * 11 * config.horizontalSpacing * densityFactor);
    const stepY = Math.max(80, tileFont * 4.5 * config.verticalSpacing * densityFactor);

    const diag = Math.hypot(outWidth, outHeight);
    for (let y = -diag * 0.25; y <= outHeight + diag * 0.25; y += stepY) {
      const rowOffset = Math.round(y / stepY) % 2 === 0 ? 0 : stepX * 0.5;
      for (let x = -diag * 0.25; x <= outWidth + diag * 0.25; x += stepX) {
        drawWatermarkBlock(
          ctx,
          lines,
          x + rowOffset,
          y,
          config.rotation,
          tileFont,
          config
        );
      }
    }
  } else if (config.layout === "border") {
    const edgeFont = Math.max(10, baseFontSize * 0.65);
    const joined = lines.join("  •  ");
    const margin = Math.max(16, minSide * 0.045);

    // Top & Bottom
    drawWatermarkBlock(ctx, [joined], outWidth / 2, margin, 0, edgeFont, config);
    drawWatermarkBlock(
      ctx,
      [joined],
      outWidth / 2,
      outHeight - margin,
      0,
      edgeFont,
      config
    );
    // Left & Right
    drawWatermarkBlock(ctx, [joined], margin, outHeight / 2, -90, edgeFont, config);
    drawWatermarkBlock(
      ctx,
      [joined],
      outWidth - margin,
      outHeight / 2,
      90,
      edgeFont,
      config
    );
  }

  ctx.restore();
  return out;
}
