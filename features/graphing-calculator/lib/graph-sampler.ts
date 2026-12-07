import type { GraphViewport, Point2D } from "../types";

export type PlotSegment = Point2D[];

export type RealEvaluator = (x: number) => number;

const BASE_SAMPLES = 420;
const MAX_REFINE_DEPTH = 4;

/**
 * Samples a real-valued function f(x) over [xMin, xMax] into disconnected PlotSegments,
 * breaking at domain boundaries, non-finite values, and vertical asymptotes (e.g. 1/x, tan(x)).
 */
export function sampleFunctionSegments(
  evaluate: RealEvaluator,
  viewport: GraphViewport,
  pixelWidth = 800
): PlotSegment[] {
  const { xMin, xMax, yMin, yMax } = viewport;
  const xSpan = xMax - xMin;
  const ySpan = yMax - yMin;
  if (!Number.isFinite(xSpan) || !Number.isFinite(ySpan) || xSpan <= 0 || ySpan <= 0) {
    return [];
  }

  const count = Math.max(240, Math.min(1200, Math.round(Math.max(BASE_SAMPLES, pixelWidth * 0.85))));
  const dx = xSpan / count;
  const jumpThreshold = ySpan * 1.4;

  const xs: number[] = [];
  const ys: number[] = [];
  for (let i = 0; i <= count; i++) {
    const x = xMin + i * dx;
    const y = safeEval(evaluate, x);
    xs.push(x);
    ys.push(y);
  }

  const segments: PlotSegment[] = [];
  let current: PlotSegment = [];

  const flush = () => {
    if (current.length >= 2) {
      segments.push(current);
    }
    current = [];
  };

  for (let i = 0; i < xs.length; i++) {
    const x = xs[i];
    const y = ys[i];

    if (!Number.isFinite(y)) {
      // Refine domain entry/exit if adjacent point was finite
      if (i > 0 && Number.isFinite(ys[i - 1])) {
        const edge = bisectDomainEdge(evaluate, xs[i - 1], x);
        if (edge) current.push(edge);
      }
      flush();
      continue;
    }

    if (i > 0 && !Number.isFinite(ys[i - 1])) {
      const edge = bisectDomainEdge(evaluate, x, xs[i - 1]);
      if (edge) current.push(edge);
    }

    if (current.length > 0) {
      const prev = current[current.length - 1];
      const dy = Math.abs(y - prev.y);
      const signFlip = (y > 0 && prev.y < 0) || (y < 0 && prev.y > 0);

      if (dy > jumpThreshold || (signFlip && dy > ySpan * 0.45)) {
        // Test midpoint to distinguish steep continuous curve from vertical asymptote
        const midX = (prev.x + x) / 2;
        const midY = safeEval(evaluate, midX);
        const expectedMid = (prev.y + y) / 2;
        const isAsymptote =
          !Number.isFinite(midY) ||
          (signFlip && Math.abs(midY - expectedMid) > ySpan * 0.35) ||
          Math.abs(midY) > Math.max(Math.abs(prev.y), Math.abs(y)) * 1.2;

        if (isAsymptote) {
          flush();
          current.push({ x, y });
          continue;
        }

        // Steep but continuous: adaptively insert midpoints
        const refined = refineSteepSegment(
          evaluate,
          prev.x,
          prev.y,
          x,
          y,
          ySpan,
          0
        );
        if (refined === null) {
          flush();
          current.push({ x, y });
          continue;
        }
        current.push(...refined);
        continue;
      }
    }

    current.push({ x, y });
  }

  flush();
  return segments;
}

function safeEval(evaluate: RealEvaluator, x: number): number {
  try {
    const y = evaluate(x);
    return typeof y === "number" && Number.isFinite(y) ? y : Number.NaN;
  } catch {
    return Number.NaN;
  }
}

function bisectDomainEdge(
  evaluate: RealEvaluator,
  validX: number,
  invalidX: number
): Point2D | null {
  let lo = validX;
  let hi = invalidX;
  let lastValid: Point2D | null = null;
  for (let i = 0; i < 10; i++) {
    const mid = (lo + hi) / 2;
    const y = safeEval(evaluate, mid);
    if (Number.isFinite(y)) {
      lo = mid;
      lastValid = { x: mid, y };
    } else {
      hi = mid;
    }
  }
  return lastValid;
}

/**
 * Returns refined intermediate points + endpoint, or null if a discontinuity is detected.
 */
function refineSteepSegment(
  evaluate: RealEvaluator,
  x1: number,
  y1: number,
  x2: number,
  y2: number,
  ySpan: number,
  depth: number
): Point2D[] | null {
  const midX = (x1 + x2) / 2;
  const midY = safeEval(evaluate, midX);
  if (!Number.isFinite(midY)) return null;

  const signFlip = (y1 > 0 && y2 < 0) || (y1 < 0 && y2 > 0);
  if (signFlip && Math.abs(y2 - y1) > ySpan * 2 && depth >= MAX_REFINE_DEPTH) {
    return null;
  }

  if (depth >= MAX_REFINE_DEPTH || Math.abs(y2 - y1) <= ySpan * 0.5) {
    return [{ x: midX, y: midY }, { x: x2, y: y2 }];
  }

  const left = refineSteepSegment(evaluate, x1, y1, midX, midY, ySpan, depth + 1);
  if (left === null) return null;
  const right = refineSteepSegment(evaluate, midX, midY, x2, y2, ySpan, depth + 1);
  if (right === null) return null;
  return [...left, ...right];
}
