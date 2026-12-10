export interface ClampParams {
  minValPx: number;
  maxValPx: number;
  minViewportPx: number;
  maxViewportPx: number;
  rootFontPx: number;
  useRem: boolean;
}

export function computeCssClamp(params: ClampParams): {
  css: string;
  slopeVw: number;
  interceptRemOrPx: number;
} {
  const { minValPx, maxValPx, minViewportPx, maxViewportPx, rootFontPx, useRem } = params;
  const root = Math.max(1, rootFontPx || 16);
  const vpSpan = maxViewportPx - minViewportPx;
  if (vpSpan === 0) {
    throw new Error("Min and Max viewport widths must be different.");
  }

  const slope = (maxValPx - minValPx) / vpSpan;
  const slopeVw = Number((slope * 100).toFixed(4));
  const yAxisPx = -minViewportPx * slope + minValPx;

  const fmtUnit = (px: number) =>
    useRem ? `${Number((px / root).toFixed(4))}rem` : `${Number(px.toFixed(2))}px`;

  const intercept = useRem ? yAxisPx / root : yAxisPx;
  const interceptStr = useRem
    ? `${Number(intercept.toFixed(4))}rem`
    : `${Number(intercept.toFixed(2))}px`;

  const low = Math.min(minValPx, maxValPx);
  const high = Math.max(minValPx, maxValPx);
  const sign = intercept >= 0 ? "+" : "-";
  const absIntercept = useRem
    ? `${Math.abs(Number(intercept.toFixed(4)))}rem`
    : `${Math.abs(Number(intercept.toFixed(2)))}px`;

  const preferred =
    Math.abs(intercept) < 0.0001
      ? `${slopeVw}vw`
      : `${slopeVw}vw ${sign} ${absIntercept}`;

  return {
    css: `clamp(${fmtUnit(low)}, ${preferred}, ${fmtUnit(high)})`,
    slopeVw,
    interceptRemOrPx: Number(interceptStr.replace(/[^0-9.-]/g, "")),
  };
}
