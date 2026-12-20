import { BRAND_COLORS } from "../../../lib/brand-colors.ts";
import {
  formatAllColors,
  getReadableTextColor,
  rgbToHsl,
  rgbToHsv,
  rgbToOklch,
} from "./color-math.ts";
import type { ExtractedSwatch } from "./palette-extractor.ts";

export type CopyFormatId =
  "hex" | "rgb" | "hsl" | "css" | "gradient" | "json" | "tailwind";

export type SortCriteria = "dominance" | "hue" | "brightness" | "saturation";

export function sortPaletteSwatches(
  swatches: ExtractedSwatch[],
  criteria: SortCriteria
): ExtractedSwatch[] {
  const copy = [...swatches];
  switch (criteria) {
    case "dominance":
      return copy.sort((a, b) => b.percentage - a.percentage);
    case "hue":
      return copy.sort((a, b) => rgbToHsl(a.rgb).h - rgbToHsl(b.rgb).h);
    case "brightness":
      return copy.sort((a, b) => rgbToOklch(b.rgb).L - rgbToOklch(a.rgb).L);
    case "saturation":
      return copy.sort((a, b) => rgbToHsv(b.rgb).s - rgbToHsv(a.rgb).s);
  }
}

export function formatPaletteForCopy(
  swatches: ExtractedSwatch[],
  format: CopyFormatId
): string {
  if (swatches.length === 0) return "";

  switch (format) {
    case "hex":
      return swatches.map((s) => s.hex).join("\n");
    case "rgb":
      return swatches.map((s) => formatAllColors(s.rgb).rgb).join("\n");
    case "hsl":
      return swatches.map((s) => formatAllColors(s.rgb).hsl).join("\n");
    case "css":
      return [
        ":root {",
        ...swatches.map((s, i) => `  --color-${i + 1}: ${s.hex};`),
        "}",
      ].join("\n");
    case "gradient":
      return swatches.length === 1
        ? `linear-gradient(135deg, ${swatches[0].hex}, ${swatches[0].hex})`
        : `linear-gradient(135deg, ${swatches.map((s) => s.hex).join(", ")})`;
    case "json":
      return JSON.stringify(
        swatches.map((s, i) => {
          const all = formatAllColors(s.rgb);
          return {
            name: `color-${i + 1}`,
            hex: all.hex,
            rgb: all.rgb,
            hsl: all.hsl,
            oklch: all.oklch,
            percentage: s.percentage,
          };
        }),
        null,
        2
      );
    case "tailwind":
      return [
        "@theme {",
        ...swatches.map((s, i) => `  --color-palette-${i + 1}: ${s.hex};`),
        "}",
      ].join("\n");
  }
}

function escapeXml(value: string): string {
  return value
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&apos;");
}

export function generatePaletteCsv(swatches: ExtractedSwatch[]): string {
  const header = "index,hex,rgb,hsl,oklch,percentage";
  const rows = swatches.map((s, i) => {
    const all = formatAllColors(s.rgb);
    return `${i + 1},"${all.hex}","${all.rgb}","${all.hsl}","${all.oklch}",${s.percentage}`;
  });
  return [header, ...rows].join("\n");
}

export function generatePaletteSvg(
  swatches: ExtractedSwatch[],
  options: { title?: string; imageDataUrl?: string | null; imageAspect?: number } = {}
): string {
  const count = Math.max(1, swatches.length);
  const pad = 28;
  const gap = 12;
  const swatchWidth = Math.max(
    96,
    Math.min(148, Math.floor((880 - pad * 2 - gap * (count - 1)) / count))
  );
  const totalWidth = Math.max(480, pad * 2 + count * swatchWidth + (count - 1) * gap);
  const hasImage = Boolean(options.imageDataUrl);
  const imgHeight = hasImage ? 220 : 0;
  const imgSectionGap = hasImage ? 20 : 0;
  const headerHeight = options.title ? 34 : 0;
  const swatchHeight = 156;
  const totalHeight = pad * 2 + headerHeight + imgHeight + imgSectionGap + swatchHeight;

  const parts: string[] = [
    `<svg xmlns="http://www.w3.org/2000/svg" width="${totalWidth}" height="${totalHeight}" viewBox="0 0 ${totalWidth} ${totalHeight}">`,
    `<rect width="${totalWidth}" height="${totalHeight}" rx="20" fill="${BRAND_COLORS.surface}" />`,
    `<rect x="1" y="1" width="${totalWidth - 2}" height="${totalHeight - 2}" rx="19" fill="none" stroke="${BRAND_COLORS.mutedDark}" stroke-width="2" />`,
  ];

  let yOffset = pad;
  if (options.title) {
    parts.push(
      `<text x="${pad}" y="${yOffset + 18}" font-family="system-ui, -apple-system, sans-serif" font-size="16" font-weight="700" fill="${BRAND_COLORS.ink}">${escapeXml(options.title)}</text>`
    );
    yOffset += headerHeight;
  }

  if (options.imageDataUrl) {
    parts.push(
      `<defs><clipPath id="img-clip"><rect x="${pad}" y="${yOffset}" width="${totalWidth - pad * 2}" height="${imgHeight}" rx="14" /></clipPath></defs>`,
      `<rect x="${pad}" y="${yOffset}" width="${totalWidth - pad * 2}" height="${imgHeight}" rx="14" fill="${BRAND_COLORS.mutedDark}" />`,
      `<image href="${escapeXml(options.imageDataUrl)}" x="${pad}" y="${yOffset}" width="${totalWidth - pad * 2}" height="${imgHeight}" preserveAspectRatio="xMidYMid meet" clip-path="url(#img-clip)" />`
    );
    yOffset += imgHeight + imgSectionGap;
  }

  swatches.forEach((swatch, index) => {
    const x = pad + index * (swatchWidth + gap);
    const textColor = getReadableTextColor(swatch.rgb);
    parts.push(
      `<rect x="${x}" y="${yOffset}" width="${swatchWidth}" height="${swatchHeight}" rx="14" fill="${swatch.hex}" stroke="rgba(25,26,21,0.12)" stroke-width="1" />`,
      `<text x="${x + 12}" y="${yOffset + swatchHeight - 30}" font-family="ui-monospace, SFMono-Regular, monospace" font-size="13" font-weight="700" fill="${textColor}">${swatch.hex}</text>`
    );
    if (swatch.percentage > 0) {
      parts.push(
        `<text x="${x + 12}" y="${yOffset + swatchHeight - 13}" font-family="system-ui, -apple-system, sans-serif" font-size="11" font-weight="600" fill="${textColor}" opacity="0.82">${swatch.percentage.toFixed(1)}%</text>`
      );
    }
  });

  parts.push("</svg>");
  return parts.join("\n");
}

/**
 * Render a shareable PNG palette card on a browser canvas (no forced branding/watermark).
 */
export async function renderPalettePngBlob(
  swatches: ExtractedSwatch[],
  options: { title?: string; sourceCanvas?: HTMLCanvasElement | null } = {}
): Promise<Blob> {
  const count = Math.max(1, swatches.length);
  const scale = 2;
  const pad = 32;
  const gap = 14;
  const swatchWidth = Math.max(
    108,
    Math.min(160, Math.floor((960 - pad * 2 - gap * (count - 1)) / count))
  );
  const width = Math.max(520, pad * 2 + count * swatchWidth + (count - 1) * gap);
  const hasImage = Boolean(options.sourceCanvas);
  const imgHeight = hasImage ? 240 : 0;
  const imgGap = hasImage ? 22 : 0;
  const titleHeight = options.title ? 36 : 0;
  const swatchHeight = 168;
  const height = pad * 2 + titleHeight + imgHeight + imgGap + swatchHeight;

  const canvas = document.createElement("canvas");
  canvas.width = width * scale;
  canvas.height = height * scale;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("Canvas 2D context unavailable.");
  ctx.scale(scale, scale);

  // Card background
  ctx.fillStyle = BRAND_COLORS.surface;
  ctx.beginPath();
  ctx.roundRect(0, 0, width, height, 22);
  ctx.fill();
  ctx.strokeStyle = BRAND_COLORS.mutedDark;
  ctx.lineWidth = 1.5;
  ctx.stroke();

  let y = pad;
  if (options.title) {
    ctx.fillStyle = BRAND_COLORS.ink;
    ctx.font = "700 17px Manrope, system-ui, sans-serif";
    ctx.fillText(options.title, pad, y + 18);
    y += titleHeight;
  }

  if (options.sourceCanvas) {
    const boxW = width - pad * 2;
    const boxH = imgHeight;
    ctx.save();
    ctx.beginPath();
    ctx.roundRect(pad, y, boxW, boxH, 14);
    ctx.fillStyle = BRAND_COLORS.mutedDark;
    ctx.fill();
    ctx.clip();

    const src = options.sourceCanvas;
    const ratio = Math.min(boxW / src.width, boxH / src.height);
    const drawW = src.width * ratio;
    const drawH = src.height * ratio;
    const drawX = pad + (boxW - drawW) / 2;
    const drawY = y + (boxH - drawH) / 2;
    ctx.drawImage(src, drawX, drawY, drawW, drawH);
    ctx.restore();
    y += boxH + imgGap;
  }

  swatches.forEach((swatch, i) => {
    const x = pad + i * (swatchWidth + gap);
    ctx.fillStyle = swatch.hex;
    ctx.beginPath();
    ctx.roundRect(x, y, swatchWidth, swatchHeight, 14);
    ctx.fill();
    ctx.strokeStyle = "rgba(25, 26, 21, 0.12)";
    ctx.lineWidth = 1;
    ctx.stroke();

    const textColor = getReadableTextColor(swatch.rgb);
    ctx.fillStyle = textColor;
    ctx.font = '700 13px "JetBrains Mono", ui-monospace, monospace';
    ctx.fillText(swatch.hex, x + 12, y + swatchHeight - 30);

    if (swatch.percentage > 0) {
      ctx.globalAlpha = 0.82;
      ctx.font = "600 11px Manrope, system-ui, sans-serif";
      ctx.fillText(`${swatch.percentage.toFixed(1)}%`, x + 12, y + swatchHeight - 13);
      ctx.globalAlpha = 1;
    }
  });

  return new Promise<Blob>((resolve, reject) => {
    canvas.toBlob(
      (blob) => (blob ? resolve(blob) : reject(new Error("PNG export failed."))),
      "image/png"
    );
  });
}
