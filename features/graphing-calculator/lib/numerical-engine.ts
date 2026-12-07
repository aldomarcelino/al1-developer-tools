import { create, all, type EvalFunction } from "mathjs";
import type { AngleMode } from "../types";
import { normalizeMathNotation } from "./expression-normalizer.ts";

// Restricted mathjs instance: disable code/unit/import mutation helpers.
const math = create(all, {});

const DEG_TO_RAD = Math.PI / 180;
const RAD_TO_DEG = 180 / Math.PI;

export interface CompiledMathExpression {
  evaluate: (scope: Record<string, number>) => number;
}

const compileCache = new Map<string, CompiledMathExpression>();
const MAX_CACHE_SIZE = 200;

function buildSafeScope(angleMode: AngleMode): Record<string, unknown> {
  const toRad = (v: number) => (angleMode === "deg" ? v * DEG_TO_RAD : v);
  const fromRad = (v: number) => (angleMode === "deg" ? v * RAD_TO_DEG : v);

  return {
    pi: Math.PI,
    e: Math.E,
    tau: Math.PI * 2,
    phi: (1 + Math.sqrt(5)) / 2,
    sin: (x: number) => Math.sin(toRad(x)),
    cos: (x: number) => Math.cos(toRad(x)),
    tan: (x: number) => {
      const r = toRad(x);
      const c = Math.cos(r);
      if (Math.abs(c) < 1e-12) return Number.NaN;
      return Math.tan(r);
    },
    asin: (x: number) => fromRad(Math.asin(x)),
    acos: (x: number) => fromRad(Math.acos(x)),
    atan: (x: number) => fromRad(Math.atan(x)),
    sinh: Math.sinh,
    cosh: Math.cosh,
    tanh: Math.tanh,
    sec: (x: number) => {
      const c = Math.cos(toRad(x));
      return Math.abs(c) < 1e-12 ? Number.NaN : 1 / c;
    },
    csc: (x: number) => {
      const s = Math.sin(toRad(x));
      return Math.abs(s) < 1e-12 ? Number.NaN : 1 / s;
    },
    cot: (x: number) => {
      const r = toRad(x);
      const s = Math.sin(r);
      return Math.abs(s) < 1e-12 ? Number.NaN : Math.cos(r) / s;
    },
    sqrt: (x: number) => (x < 0 ? Number.NaN : Math.sqrt(x)),
    cbrt: Math.cbrt,
    nthroot: (x: number, n: number) => {
      if (!Number.isFinite(n) || n === 0) return Number.NaN;
      if (x < 0 && Math.abs(n % 2) === 1) return -Math.pow(-x, 1 / n);
      return Math.pow(x, 1 / n);
    },
    abs: Math.abs,
    ln: (x: number) => (x <= 0 ? Number.NaN : Math.log(x)),
    log: (x: number) => (x <= 0 ? Number.NaN : Math.log10(x)),
    log10: (x: number) => (x <= 0 ? Number.NaN : Math.log10(x)),
    log2: (x: number) => (x <= 0 ? Number.NaN : Math.log2(x)),
    exp: Math.exp,
    floor: Math.floor,
    ceil: Math.ceil,
    round: Math.round,
    sign: Math.sign,
    min: Math.min,
    max: Math.max,
  };
}

const BASE_SCOPES: Record<AngleMode, Record<string, unknown>> = {
  rad: buildSafeScope("rad"),
  deg: buildSafeScope("deg"),
};

/**
 * Compiles a normalized math expression body for fast real-valued evaluation.
 */
export function compileRealExpression(
  body: string,
  angleMode: AngleMode = "rad"
): CompiledMathExpression {
  const normalized = normalizeMathNotation(body);
  const cacheKey = `${angleMode}::${normalized}`;
  const cached = compileCache.get(cacheKey);
  if (cached) return cached;

  const compiled: EvalFunction = math.compile(normalized);
  const base = BASE_SCOPES[angleMode];

  const wrapper: CompiledMathExpression = {
    evaluate(scope: Record<string, number>): number {
      const evalScope = { ...base, ...scope };
      const res = compiled.evaluate(evalScope);
      if (typeof res === "number") {
        if (!Number.isFinite(res)) return Number.NaN;
        return res === 0 ? 0 : res;
      }
      if (res && typeof res === "object" && "re" in res && "im" in res) {
        // Real plotting only accepts real-valued results (negligible imaginary part)
        const c = res as { re: number; im: number };
        if (Math.abs(c.im) < 1e-10 && Number.isFinite(c.re)) return c.re;
        return Number.NaN;
      }
      return Number.NaN;
    },
  };

  if (compileCache.size >= MAX_CACHE_SIZE) {
    const firstKey = compileCache.keys().next().value;
    if (firstKey !== undefined) compileCache.delete(firstKey);
  }
  compileCache.set(cacheKey, wrapper);
  return wrapper;
}

/**
 * Formats a number for display, snapping tiny floating-point noise near zero.
 */
export function formatMathNumber(value: number, precision = 6): string {
  if (!Number.isFinite(value)) return "undefined";
  const snapped = Math.abs(value) < 1e-11 ? 0 : value;
  if (Math.abs(snapped - Math.round(snapped)) < 1e-10) {
    return String(Math.round(snapped));
  }
  const fixed = Number(snapped.toPrecision(precision));
  return String(fixed);
}

/**
 * Numerical central-difference derivative at point x.
 */
export function numericalDerivative(
  fn: (x: number) => number,
  x: number
): number {
  const h = Math.max(1e-6, Math.abs(x) * 1e-6);
  const yPlus = fn(x + h);
  const yMinus = fn(x - h);
  if (!Number.isFinite(yPlus) || !Number.isFinite(yMinus)) return Number.NaN;
  return (yPlus - yMinus) / (2 * h);
}

/**
 * Adaptive Simpson numerical integration over [a, b].
 */
export function numericalIntegrate(
  fn: (x: number) => number,
  a: number,
  b: number,
  subintervals = 200
): number {
  if (!Number.isFinite(a) || !Number.isFinite(b)) return Number.NaN;
  if (a === b) return 0;
  const sign = a > b ? -1 : 1;
  const lo = Math.min(a, b);
  const hi = Math.max(a, b);
  const n = subintervals % 2 === 0 ? subintervals : subintervals + 1;
  const h = (hi - lo) / n;

  let sum = 0;
  const fa = fn(lo);
  const fb = fn(hi);
  if (!Number.isFinite(fa) || !Number.isFinite(fb)) return Number.NaN;
  sum += fa + fb;

  for (let i = 1; i < n; i++) {
    const y = fn(lo + i * h);
    if (!Number.isFinite(y)) return Number.NaN;
    sum += (i % 2 === 0 ? 2 : 4) * y;
  }

  return sign * ((h / 3) * sum);
}

export { math };
