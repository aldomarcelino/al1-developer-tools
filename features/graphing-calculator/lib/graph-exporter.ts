import type { GraphMarker, GraphSettings, GraphViewport, LineStyle } from "../types";
import type { PlotSegment } from "./graph-sampler";

export interface PlottedSeries {
  id: string;
  label: string;
  color: string;
  lineStyle: LineStyle;
  lineWidth: number;
  segments: PlotSegment[];
}

export interface GraphExportOptions {
  width: number;
  height: number;
  viewport: GraphViewport;
  settings: GraphSettings;
  series: PlottedSeries[];
  markers: GraphMarker[];
  includeLegend: boolean;
  includeMarkers: boolean;
  transparentBackground: boolean;
  backgroundColor: string;
  gridColor: string;
  axisColor: string;
  textColor: string;
}

export function niceTickStep(span: number, targetTicks = 8): number {
  if (!Number.isFinite(span) || span <= 0) return 1;
  const raw = span / targetTicks;
  const mag = Math.pow(10, Math.floor(Math.log10(raw)));
  const norm = raw / mag;
  let step = 1;
  if (norm >= 5) step = 5;
  else if (norm >= 2) step = 2;
  return step * mag;
}

export function formatTickLabel(value: number): string {
  if (Math.abs(value) < 1e-10) return "0";
  if (Math.abs(value) >= 1e5 || (Math.abs(value) < 1e-3 && value !== 0)) {
    return value.toExponential(1);
  }
  return String(Number(value.toPrecision(4)));
}

function escapeXml(str: string): string {
  return str
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function dashArrayForStyle(style: LineStyle, lineWidth: number): string | undefined {
  if (style === "dashed") return `${lineWidth * 4},${lineWidth * 2.5}`;
  if (style === "dotted") return `${lineWidth},${lineWidth * 2.2}`;
  return undefined;
}

/**
 * Generates a pure vector SVG representation matching the active graph configuration.
 */
export function generateGraphSvg(options: GraphExportOptions): string {
  const {
    width,
    height,
    viewport,
    settings,
    series,
    markers,
    includeLegend,
    includeMarkers,
    transparentBackground,
    backgroundColor,
    gridColor,
    axisColor,
    textColor,
  } = options;

  const toPxX = (x: number) =>
    ((x - viewport.xMin) / (viewport.xMax - viewport.xMin)) * width;
  const toPxY = (y: number) =>
    ((viewport.yMax - y) / (viewport.yMax - viewport.yMin)) * height;

  const parts: string[] = [
    `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}">`,
  ];

  if (!transparentBackground) {
    parts.push(
      `<rect x="0" y="0" width="${width}" height="${height}" fill="${escapeXml(backgroundColor)}" />`
    );
  }

  const targetTicks =
    settings.gridDensity === "dense" ? 12 : settings.gridDensity === "sparse" ? 5 : 8;
  const stepX = niceTickStep(viewport.xMax - viewport.xMin, targetTicks);
  const stepY = niceTickStep(viewport.yMax - viewport.yMin, targetTicks);

  // Grid
  if (settings.showGrid) {
    parts.push(`<g stroke="${escapeXml(gridColor)}" stroke-width="1">`);
    const startX = Math.ceil(viewport.xMin / stepX) * stepX;
    for (let x = startX; x <= viewport.xMax + stepX * 0.01; x += stepX) {
      const px = toPxX(x).toFixed(2);
      parts.push(`<line x1="${px}" y1="0" x2="${px}" y2="${height}" />`);
    }
    const startY = Math.ceil(viewport.yMin / stepY) * stepY;
    for (let y = startY; y <= viewport.yMax + stepY * 0.01; y += stepY) {
      const py = toPxY(y).toFixed(2);
      parts.push(`<line x1="0" y1="${py}" x2="${width}" y2="${py}" />`);
    }
    parts.push(`</g>`);
  }

  // Axes
  if (settings.showAxes) {
    parts.push(`<g stroke="${escapeXml(axisColor)}" stroke-width="1.5">`);
    if (viewport.xMin <= 0 && viewport.xMax >= 0) {
      const axisX = toPxX(0).toFixed(2);
      parts.push(`<line x1="${axisX}" y1="0" x2="${axisX}" y2="${height}" />`);
    }
    if (viewport.yMin <= 0 && viewport.yMax >= 0) {
      const axisY = toPxY(0).toFixed(2);
      parts.push(`<line x1="0" y1="${axisY}" x2="${width}" y2="${axisY}" />`);
    }
    parts.push(`</g>`);
  }

  // Axis Labels
  if (settings.showAxisLabels) {
    const axisY = Math.max(16, Math.min(height - 16, toPxY(0)));
    const axisX = Math.max(24, Math.min(width - 24, toPxX(0)));
    parts.push(
      `<g fill="${escapeXml(textColor)}" font-family="ui-monospace, SFMono-Regular, Menlo, monospace" font-size="11">`
    );
    const startX = Math.ceil(viewport.xMin / stepX) * stepX;
    for (let x = startX; x <= viewport.xMax + stepX * 0.01; x += stepX) {
      if (Math.abs(x) < 1e-10) continue;
      const px = toPxX(x);
      if (px < 18 || px > width - 18) continue;
      parts.push(
        `<text x="${px.toFixed(1)}" y="${(axisY + 14).toFixed(1)}" text-anchor="middle">${escapeXml(formatTickLabel(x))}</text>`
      );
    }
    const startY = Math.ceil(viewport.yMin / stepY) * stepY;
    for (let y = startY; y <= viewport.yMax + stepY * 0.01; y += stepY) {
      if (Math.abs(y) < 1e-10) continue;
      const py = toPxY(y);
      if (py < 14 || py > height - 14) continue;
      parts.push(
        `<text x="${(axisX - 6).toFixed(1)}" y="${(py + 4).toFixed(1)}" text-anchor="end">${escapeXml(formatTickLabel(y))}</text>`
      );
    }
    parts.push(`</g>`);
  }

  // Curves
  parts.push(`<g fill="none" stroke-linecap="round" stroke-linejoin="round">`);
  for (const item of series) {
    const dash = dashArrayForStyle(item.lineStyle, item.lineWidth);
    const dashAttr = dash ? ` stroke-dasharray="${dash}"` : "";
    for (const seg of item.segments) {
      if (seg.length < 2) continue;
      const d = seg
        .map(
          (pt, idx) =>
            `${idx === 0 ? "M" : "L"}${toPxX(pt.x).toFixed(2)},${toPxY(pt.y).toFixed(2)}`
        )
        .join(" ");
      parts.push(
        `<path d="${d}" stroke="${escapeXml(item.color)}" stroke-width="${item.lineWidth}"${dashAttr} />`
      );
    }
  }
  parts.push(`</g>`);

  // Markers
  if (includeMarkers && markers.length > 0) {
    parts.push(`<g>`);
    for (const m of markers) {
      const px = toPxX(m.x);
      const py = toPxY(m.y);
      if (px < -10 || px > width + 10 || py < -10 || py > height + 10) continue;
      parts.push(
        `<circle cx="${px.toFixed(1)}" cy="${py.toFixed(1)}" r="4.5" fill="${escapeXml(m.color)}" stroke="${escapeXml(backgroundColor)}" stroke-width="1.5" />`
      );
    }
    parts.push(`</g>`);
  }

  // Legend
  if (includeLegend && series.length > 0) {
    const boxW = 220;
    const boxH = 16 + series.length * 20;
    parts.push(
      `<g transform="translate(14, 14)">` +
        `<rect width="${boxW}" height="${boxH}" rx="10" fill="${escapeXml(backgroundColor)}" fill-opacity="0.92" stroke="${escapeXml(axisColor)}" stroke-opacity="0.25" />`
    );
    series.forEach((s, idx) => {
      const y = 20 + idx * 20;
      parts.push(
        `<circle cx="14" cy="${y - 4}" r="4.5" fill="${escapeXml(s.color)}" />` +
          `<text x="26" y="${y}" fill="${escapeXml(textColor)}" font-family="ui-monospace, monospace" font-size="11">${escapeXml(s.label.slice(0, 26))}</text>`
      );
    });
    parts.push(`</g>`);
  }

  parts.push(`</svg>`);
  return parts.join("\n");
}
