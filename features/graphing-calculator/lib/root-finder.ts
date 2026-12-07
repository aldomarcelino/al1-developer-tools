import type { GraphViewport, Point2D } from "../types";
import type { RealEvaluator } from "./graph-sampler";

const ROOT_TOLERANCE = 1e-8;
const MAX_BISECT_ITERS = 48;
const DEDUP_EPSILON = 1e-4;

/**
 * Finds roots of g(x) = 0 on [xMin, xMax], handling sign changes and tangent touches
 * while rejecting discontinuities (e.g. 1/x at x = 0).
 */
export function findRootsInInterval(
  evaluate: RealEvaluator,
  xMin: number,
  xMax: number,
  samples = 360
): number[] {
  if (!Number.isFinite(xMin) || !Number.isFinite(xMax) || xMax <= xMin) {
    return [];
  }

  const dx = (xMax - xMin) / samples;
  const candidates: number[] = [];

  let prevX = xMin;
  let prevY = safeEval(evaluate, prevX);

  for (let i = 1; i <= samples; i++) {
    const x = xMin + i * dx;
    const y = safeEval(evaluate, x);

    if (Number.isFinite(prevY) && Number.isFinite(y)) {
      if (Math.abs(prevY) < 1e-10) {
        candidates.push(prevX);
      } else if (prevY * y < 0) {
        // Sign change: refine via bisection and verify residual is near 0 (not a jump discontinuity)
        const root = bisectRoot(evaluate, prevX, x, prevY, y);
        if (root !== null) candidates.push(root);
      } else if (i >= 2) {
        // Check for local extremum near zero (tangent root like x^2 = 0)
        const prev2X = xMin + (i - 2) * dx;
        const prev2Y = safeEval(evaluate, prev2X);
        if (
          Number.isFinite(prev2Y) &&
          ((prevY <= prev2Y && prevY <= y && Math.abs(prevY) < dx * 4) ||
            (prevY >= prev2Y && prevY >= y && Math.abs(prevY) < dx * 4))
        ) {
          const tangentRoot = refineTangentZero(evaluate, prev2X, x);
          if (tangentRoot !== null) candidates.push(tangentRoot);
        }
      }
    }

    prevX = x;
    prevY = y;
  }

  if (Number.isFinite(prevY) && Math.abs(prevY) < 1e-10) {
    candidates.push(prevX);
  }

  return deduplicateSorted(candidates, Math.max(DEDUP_EPSILON, (xMax - xMin) * 1e-5));
}

/**
 * Finds intersection points between two functions f(x) and g(x) over the viewport x-range.
 * Returns null for `coincident` if the two functions appear identical across the interval.
 */
export function findIntersectionsInViewport(
  f: RealEvaluator,
  g: RealEvaluator,
  viewport: GraphViewport
): { points: Point2D[]; coincident: boolean } {
  const { xMin, xMax } = viewport;
  const diff: RealEvaluator = (x) => f(x) - g(x);

  // Check if functions are coincident across sample points
  let finiteSamples = 0;
  let zeroSamples = 0;
  for (let i = 0; i <= 24; i++) {
    const x = xMin + (i / 24) * (xMax - xMin);
    const d = safeEval(diff, x);
    if (Number.isFinite(d)) {
      finiteSamples++;
      if (Math.abs(d) < 1e-7) zeroSamples++;
    }
  }
  if (finiteSamples >= 12 && zeroSamples === finiteSamples) {
    return { points: [], coincident: true };
  }

  const xs = findRootsInInterval(diff, xMin, xMax, 400);
  const points: Point2D[] = [];
  for (const x of xs) {
    const y1 = safeEval(f, x);
    const y2 = safeEval(g, x);
    if (Number.isFinite(y1) && Number.isFinite(y2) && Math.abs(y1 - y2) < 1e-3) {
      points.push({ x: snapNearZero(x), y: snapNearZero((y1 + y2) / 2) });
    }
  }
  return { points, coincident: false };
}

/**
 * Detects local minima and maxima in the given interval.
 */
export function findExtremaInInterval(
  evaluate: RealEvaluator,
  xMin: number,
  xMax: number,
  samples = 300
): Array<{ x: number; y: number; kind: "min" | "max" }> {
  const dx = (xMax - xMin) / samples;
  const results: Array<{ x: number; y: number; kind: "min" | "max" }> = [];

  for (let i = 1; i < samples; i++) {
    const x0 = xMin + (i - 1) * dx;
    const x1 = xMin + i * dx;
    const x2 = xMin + (i + 1) * dx;
    const y0 = safeEval(evaluate, x0);
    const y1 = safeEval(evaluate, x1);
    const y2 = safeEval(evaluate, x2);
    if (!Number.isFinite(y0) || !Number.isFinite(y1) || !Number.isFinite(y2)) continue;

    if (y1 < y0 && y1 < y2) {
      const refined = goldenSectionSearch(evaluate, x0, x2, "min");
      if (refined) results.push({ ...refined, kind: "min" });
    } else if (y1 > y0 && y1 > y2) {
      const refined = goldenSectionSearch(evaluate, x0, x2, "max");
      if (refined) results.push({ ...refined, kind: "max" });
    }
  }

  // Deduplicate nearby extrema
  const deduped: Array<{ x: number; y: number; kind: "min" | "max" }> = [];
  for (const item of results.sort((a, b) => a.x - b.x)) {
    const last = deduped[deduped.length - 1];
    if (!last || Math.abs(item.x - last.x) > Math.max(1e-3, (xMax - xMin) * 1e-4)) {
      deduped.push({ x: snapNearZero(item.x), y: snapNearZero(item.y), kind: item.kind });
    }
  }
  return deduped;
}

function bisectRoot(
  evaluate: RealEvaluator,
  a: number,
  b: number,
  fa: number,
  fb: number
): number | null {
  let lo = a;
  let hi = b;
  let flo = fa;
  let fhi = fb;

  for (let i = 0; i < MAX_BISECT_ITERS; i++) {
    const mid = (lo + hi) / 2;
    const fmid = safeEval(evaluate, mid);
    if (!Number.isFinite(fmid)) return null;
    if (Math.abs(fmid) < ROOT_TOLERANCE || Math.abs(hi - lo) < ROOT_TOLERANCE) {
      // Reject asymptote jumps: residual must be small
      return Math.abs(fmid) < 1e-3 ? snapNearZero(mid) : null;
    }
    if (flo * fmid <= 0) {
      hi = mid;
      fhi = fmid;
    } else {
      lo = mid;
      flo = fmid;
    }
    void fhi;
  }
  const finalX = (lo + hi) / 2;
  const finalY = safeEval(evaluate, finalX);
  return Number.isFinite(finalY) && Math.abs(finalY) < 1e-3 ? snapNearZero(finalX) : null;
}

function refineTangentZero(
  evaluate: RealEvaluator,
  a: number,
  b: number
): number | null {
  const minPt = goldenSectionSearch(
    (x) => Math.abs(safeEval(evaluate, x)),
    a,
    b,
    "min"
  );
  if (!minPt) return null;
  const val = safeEval(evaluate, minPt.x);
  return Number.isFinite(val) && Math.abs(val) < 1e-4 ? snapNearZero(minPt.x) : null;
}

function goldenSectionSearch(
  evaluate: RealEvaluator,
  a: number,
  b: number,
  mode: "min" | "max"
): Point2D | null {
  const phi = (Math.sqrt(5) - 1) / 2;
  let lo = a;
  let hi = b;
  let x1 = hi - phi * (hi - lo);
  let x2 = lo + phi * (hi - lo);
  let f1 = safeEval(evaluate, x1);
  let f2 = safeEval(evaluate, x2);
  if (!Number.isFinite(f1) || !Number.isFinite(f2)) return null;

  for (let i = 0; i < 36; i++) {
    const pickLeft = mode === "min" ? f1 < f2 : f1 > f2;
    if (pickLeft) {
      hi = x2;
      x2 = x1;
      f2 = f1;
      x1 = hi - phi * (hi - lo);
      f1 = safeEval(evaluate, x1);
    } else {
      lo = x1;
      x1 = x2;
      f1 = f2;
      x2 = lo + phi * (hi - lo);
      f2 = safeEval(evaluate, x2);
    }
    if (!Number.isFinite(f1) || !Number.isFinite(f2)) return null;
  }

  const x = (lo + hi) / 2;
  const y = safeEval(evaluate, x);
  return Number.isFinite(y) ? { x, y } : null;
}

function safeEval(evaluate: RealEvaluator, x: number): number {
  try {
    const y = evaluate(x);
    return typeof y === "number" && Number.isFinite(y) ? y : Number.NaN;
  } catch {
    return Number.NaN;
  }
}

function snapNearZero(n: number): number {
  return Math.abs(n) < 1e-9 ? 0 : n;
}

function deduplicateSorted(values: number[], tol: number): number[] {
  const sorted = [...values].sort((a, b) => a - b);
  const out: number[] = [];
  for (const v of sorted) {
    if (out.length === 0 || Math.abs(v - out[out.length - 1]) > tol) {
      out.push(v);
    }
  }
  return out;
}
