import { BRAND_COLORS } from "../../../lib/brand-colors.ts";
import type { ParsedExpressionInfo } from "../types";

export const MAX_EXPRESSION_LENGTH = 300;
export const MAX_PAREN_DEPTH = 12;

export const FUNCTION_COLORS = [
  BRAND_COLORS.orange, // Ramupod Orange
  BRAND_COLORS.success, // Deep Emerald
  BRAND_COLORS.lilac, // Violet
  BRAND_COLORS.lilac, // Sky Blue
  BRAND_COLORS.lilac, // Berry
  BRAND_COLORS.orange, // Amber
  BRAND_COLORS.lilac, // Teal
  BRAND_COLORS.ink, // Ink (light) / high-contrast fallback
] as const;

export const BUILTIN_FUNCTIONS = new Set([
  "sin",
  "cos",
  "tan",
  "asin",
  "acos",
  "atan",
  "sinh",
  "cosh",
  "tanh",
  "sec",
  "csc",
  "cot",
  "sqrt",
  "cbrt",
  "nthroot",
  "abs",
  "log",
  "log10",
  "log2",
  "ln",
  "exp",
  "floor",
  "ceil",
  "round",
  "sign",
  "max",
  "min",
]);

export const BUILTIN_CONSTANTS = new Set(["pi", "e", "tau", "phi", "infinity", "inf"]);

const FORBIDDEN_PATTERNS = [
  /__proto__/i,
  /\bconstructor\b/i,
  /\bprototype\b/i,
  /\bwindow\b/i,
  /\bdocument\b/i,
  /\bglobalThis\b/i,
  /\beval\b/i,
  /\bFunction\b/,
  /\bimport\b/i,
  /\brequire\b/i,
  /\bfetch\b/i,
  /[;{}[\]$`\\]/,
];

/**
 * Normalizes Unicode mathematical notation, implicit multiplication, and pipe abs(|x|)
 * into standard ASCII math syntax suitable for mathjs & symbolic adapters.
 */
export function normalizeMathNotation(raw: string): string {
  let s = raw.trim();
  if (!s) return "";

  s = s
    .replace(/[×·]/g, "*")
    .replace(/÷/g, "/")
    .replace(/[−–\u2014]/g, "-")
    .replace(/²/g, "^2")
    .replace(/³/g, "^3")
    .replace(/⁴/g, "^4")
    .replace(/π/g, "pi")
    .replace(/√\s*\(/g, "sqrt(")
    .replace(/√([a-zA-Z0-9]+)/g, "sqrt($1)");

  // Convert |expr| pairs to abs(expr)
  let pipeCount = 0;
  let pipeResult = "";
  for (let i = 0; i < s.length; i++) {
    if (s[i] === "|") {
      pipeCount++;
      pipeResult += pipeCount % 2 === 1 ? "abs(" : ")";
    } else {
      pipeResult += s[i];
    }
  }
  s = pipeResult;

  // Replace ln( with log( for mathjs (we treat ln as natural log, log10 as base-10)
  // Note: keep "ln" intact in normalizeMathNotation; engine adapters map log/ln consistently.
  return insertImplicitMultiplication(s);
}

/**
 * Inserts explicit `*` for implicit multiplication like `2x`, `3(x+1)`, `(x+1)(x-1)`, `2sin(x)`, `x(x+1)`.
 */
export function insertImplicitMultiplication(expr: string): string {
  // Protect multi-char function names followed by `(` from getting split
  let out = "";
  let i = 0;
  while (i < expr.length) {
    const ch = expr[i];

    // Read identifier
    if (/[a-zA-Z_]/.test(ch)) {
      let ident = "";
      while (i < expr.length && /[a-zA-Z0-9_]/.test(expr[i])) {
        ident += expr[i];
        i++;
      }
      // Check if previous char in `out` was a digit or `)` -> insert `*`
      const prev = out[out.length - 1];
      if (prev && (/\d/.test(prev) || prev === ")")) {
        out += "*";
      }
      // Handle e.g. `ax^2` or `2ax` when `a` and `x` are adjacent single-letter tokens
      // Only split if ident is NOT a known function or constant and has length > 1
      const lower = ident.toLowerCase();
      if (
        !BUILTIN_FUNCTIONS.has(lower) &&
        !BUILTIN_CONSTANTS.has(lower) &&
        ident.length > 1 &&
        /^[a-zA-Z]+$/.test(ident)
      ) {
        // Check if followed by `(` -> could be user-defined function like `f(x)`
        const nextNonSpace = expr.slice(i).match(/^\s*\(/);
        if (nextNonSpace) {
          out += ident;
        } else {
          // Split multi-letter product like `ax` -> `a*x`, `bx` -> `b*x`
          out += ident.split("").join("*");
        }
      } else {
        out += ident;
      }
      continue;
    }

    // Number literal
    if (/\d/.test(ch) || (ch === "." && i + 1 < expr.length && /\d/.test(expr[i + 1]))) {
      let num = "";
      while (i < expr.length && /[\d.]/.test(expr[i])) {
        num += expr[i];
        i++;
      }
      const prev = out[out.length - 1];
      if (prev && (prev === ")" || /[a-zA-Z]/.test(prev))) {
        out += "*";
      }
      out += num;
      continue;
    }

    if (ch === "(") {
      const prev = out[out.length - 1];
      if (prev && (/\d/.test(prev) || prev === ")")) {
        out += "*";
      } else if (prev && /[a-zA-Z_]/.test(prev)) {
        // Check trailing identifier in `out`
        const match = out.match(/([a-zA-Z_][a-zA-Z0-9_]*)$/);
        const trailing = match?.[1] ?? "";
        const lower = trailing.toLowerCase();
        // Only insert `*` if trailing is single variable like `x(x+1)` or constant `pi(2)`
        // NOT if it's a built-in function like `sin(` or single-letter user function `f(x)` when defining
        if (
          trailing &&
          !BUILTIN_FUNCTIONS.has(lower) &&
          (BUILTIN_CONSTANTS.has(lower) || trailing === "x")
        ) {
          out += "*";
        }
      }
      out += "(";
      i++;
      continue;
    }

    out += ch;
    i++;
  }
  return out;
}

export function checkBalancedParensAndDepth(expr: string): {
  ok: boolean;
  maxDepth: number;
} {
  let depth = 0;
  let maxDepth = 0;
  for (const ch of expr) {
    if (ch === "(") {
      depth++;
      if (depth > maxDepth) maxDepth = depth;
    } else if (ch === ")") {
      depth--;
      if (depth < 0) return { ok: false, maxDepth };
    }
  }
  return { ok: depth === 0, maxDepth };
}

export function extractIdentifiers(expr: string): string[] {
  const matches = expr.match(/[a-zA-Z_][a-zA-Z0-9_]*/g);
  return matches ? Array.from(new Set(matches)) : [];
}

/**
 * Parses and validates a user expression entry for the Graphing & Algebra workspace.
 */
export function parseExpressionEntry(
  id: string,
  raw: string,
  definedFunctions: Set<string> = new Set()
): ParsedExpressionInfo {
  const trimmed = raw.trim();
  if (!trimmed) {
    return {
      id,
      raw,
      normalized: "",
      kind: "empty",
      variable: "x",
      body: "",
      parameters: [],
      errorCode: "empty",
    };
  }

  if (trimmed.length > MAX_EXPRESSION_LENGTH) {
    return {
      id,
      raw,
      normalized: "",
      kind: "empty",
      variable: "x",
      body: "",
      parameters: [],
      error: "Expression is too long (maximum 300 characters).",
      errorCode: "complexity",
    };
  }

  for (const pattern of FORBIDDEN_PATTERNS) {
    if (pattern.test(trimmed)) {
      return {
        id,
        raw,
        normalized: "",
        kind: "empty",
        variable: "x",
        body: "",
        parameters: [],
        error: "Expression contains unsupported or unsafe syntax.",
        errorCode: "unsupported",
      };
    }
  }

  // Check balanced parentheses on normalized string
  const normalizedFull = normalizeMathNotation(trimmed);
  const parenCheck = checkBalancedParensAndDepth(normalizedFull);
  if (!parenCheck.ok) {
    return {
      id,
      raw,
      normalized: normalizedFull,
      kind: "empty",
      variable: "x",
      body: "",
      parameters: [],
      error: "Unmatched parentheses in expression.",
      errorCode: "parentheses",
    };
  }
  if (parenCheck.maxDepth > MAX_PAREN_DEPTH) {
    return {
      id,
      raw,
      normalized: normalizedFull,
      kind: "empty",
      variable: "x",
      body: "",
      parameters: [],
      error: "Expression nesting is too deep (maximum 12 levels).",
      errorCode: "complexity",
    };
  }

  // Check explicit coordinate point `(x, y)`
  const pointMatch = normalizedFull.match(/^\(\s*([^,()]+)\s*,\s*([^,()]+)\s*\)$/);
  if (pointMatch) {
    const px = Number(pointMatch[1]);
    const py = Number(pointMatch[2]);
    if (Number.isFinite(px) && Number.isFinite(py)) {
      return {
        id,
        raw,
        normalized: normalizedFull,
        kind: "point",
        variable: "x",
        body: normalizedFull,
        parameters: [],
        point: { x: px, y: py },
      };
    }
  }

  // Check function definition `f(x) = ...` or `y = ...`
  let fnName: string | undefined;
  let variable = "x";
  let body = normalizedFull;

  const fnDefMatch = trimmed.match(
    /^\s*([a-zA-Z][a-zA-Z0-9_]*)\s*\(\s*([a-zA-Z])\s*\)\s*=\s*(.+)$/
  );
  const yDefMatch = trimmed.match(/^\s*y\s*=\s*(.+)$/i);

  if (fnDefMatch) {
    fnName = fnDefMatch[1];
    variable = fnDefMatch[2];
    body = normalizeMathNotation(fnDefMatch[3]);
  } else if (yDefMatch) {
    body = normalizeMathNotation(yDefMatch[1]);
  } else if (trimmed.includes("=")) {
    return {
      id,
      raw,
      normalized: normalizedFull,
      kind: "empty",
      variable: "x",
      body: "",
      parameters: [],
      error: "Use y = ... or f(x) = ... for plotting functions.",
      errorCode: "syntax",
    };
  }

  const idents = extractIdentifiers(body);
  const parameters: string[] = [];
  for (const ident of idents) {
    const lower = ident.toLowerCase();
    if (
      ident === variable ||
      BUILTIN_FUNCTIONS.has(lower) ||
      BUILTIN_CONSTANTS.has(lower) ||
      definedFunctions.has(ident)
    ) {
      continue;
    }
    parameters.push(ident);
  }

  return {
    id,
    raw,
    normalized: normalizedFull,
    kind: "function",
    fnName,
    variable,
    body,
    parameters,
  };
}

/**
 * Detects circular references among named function definitions like f(x) = g(x), g(x) = f(x).
 */
export function detectCircularFunctions(items: ParsedExpressionInfo[]): Set<string> {
  const fnBodies = new Map<string, { id: string; refs: string[] }>();
  const allFnNames = new Set<string>();
  for (const item of items) {
    if (item.fnName) allFnNames.add(item.fnName);
  }
  for (const item of items) {
    if (!item.fnName) continue;
    const refs = extractIdentifiers(item.body).filter(
      (id) => allFnNames.has(id) && id !== item.fnName
    );
    // Also detect direct self-recursion f(x) = f(x) + 1
    if (extractIdentifiers(item.body).includes(item.fnName)) {
      refs.push(item.fnName);
    }
    fnBodies.set(item.fnName, { id: item.id, refs });
  }

  const circularIds = new Set<string>();
  for (const [name, info] of fnBodies) {
    const visited = new Set<string>();
    const stack = [...info.refs];
    while (stack.length > 0) {
      const current = stack.pop()!;
      if (current === name) {
        circularIds.add(info.id);
        break;
      }
      if (visited.has(current)) continue;
      visited.add(current);
      const next = fnBodies.get(current);
      if (next) stack.push(...next.refs);
    }
  }
  return circularIds;
}
