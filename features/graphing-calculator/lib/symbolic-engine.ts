import nerdamer from "nerdamer";
import type {
  AlgebraOperation,
  AngleMode,
  CalculusOperation,
  FunctionAnalysisResult,
  GraphViewport,
  SymbolicResult,
  VerificationResult,
} from "../types";
import { normalizeMathNotation } from "./expression-normalizer.ts";
import {
  compileRealExpression,
  formatMathNumber,
  math,
  numericalIntegrate,
} from "./numerical-engine.ts";
import { findExtremaInInterval, findRootsInInterval } from "./root-finder.ts";
import { generateAlgebraSteps, generateDerivativeSteps } from "./solution-step-engine.ts";

function toLatexSafe(expr: string): string {
  try {
    return nerdamer.convertToLaTeX(expr);
  } catch {
    try {
      return math.parse(expr).toTex();
    } catch {
      return expr;
    }
  }
}

/**
 * Extracts denominator expressions to preserve domain restrictions (e.g. (x^2-1)/(x-1) => x ≠ 1).
 */
export function extractDomainRestrictions(
  normalizedExpr: string,
  variable = "x"
): string | undefined {
  try {
    const node = math.parse(normalizedExpr);
    const denominators: string[] = [];

    node.traverse((child) => {
      if (child.type === "OperatorNode" && (child as math.OperatorNode).op === "/") {
        const denom = (child as math.OperatorNode).args[1];
        if (denom) {
          denominators.push(denom.toString());
        }
      }
    });

    if (denominators.length === 0) return undefined;

    const excludedValues = new Set<string>();
    for (const denom of denominators) {
      if (!denom.includes(variable)) continue;
      try {
        const solStr = nerdamer.solve(`${denom}=0`, variable).toString();
        const cleaned = solStr.replace(/^\{|\}$/g, "").trim();
        if (cleaned) {
          for (const root of cleaned.split(",")) {
            const trimmed = root.trim();
            if (trimmed && !trimmed.includes("i")) {
              excludedValues.add(trimmed);
            }
          }
        }
      } catch {
        /* ignore unsolvable denominator */
      }
    }

    if (excludedValues.size === 0) return undefined;
    const list = Array.from(excludedValues).map((v) => `${variable} ≠ ${v}`);
    return list.join(", ");
  } catch {
    return undefined;
  }
}

function parseNerdamerSolutions(rawSol: string): string[] {
  const trimmed = rawSol.replace(/^[\[{]|[\]}]$/g, "").trim();
  if (!trimmed) return [];
  return trimmed
    .split(",")
    .map((s) => s.trim())
    .filter(Boolean);
}

/**
 * Executes an algebra operation (simplify, expand, factor, solve, substitute, evaluate)
 * locally using nerdamer + mathjs with domain restriction preservation.
 */
export function runAlgebraOperation(
  operation: AlgebraOperation,
  rawInput: string,
  options: {
    variable?: string;
    substituteValue?: string;
    precision?: number;
  } = {}
): SymbolicResult {
  const variable = options.variable || "x";
  const precision = options.precision ?? 6;
  const normalized = normalizeMathNotation(rawInput);

  if (!normalized) {
    return {
      operation,
      input: rawInput,
      result: "",
      latex: "",
      exact: true,
      error: "Enter a mathematical expression.",
    };
  }

  try {
    if (operation === "solve") {
      const equation = normalized.includes("=") ? normalized : `${normalized} = 0`;
      const [lhs, rhs] = equation.split("=").map((s) => s.trim());
      if (!lhs || !rhs) {
        return {
          operation,
          input: rawInput,
          result: "",
          latex: "",
          exact: true,
          error: "Enter a valid equation such as 2x + 5 = 15.",
        };
      }

      const rawSol = nerdamer.solve(equation, variable).toString();
      const allSolutions = parseNerdamerSolutions(rawSol);
      const realSolutions = allSolutions.filter((sol) => !/\bi\b/.test(sol));

      if (realSolutions.length === 0) {
        return {
          operation,
          input: rawInput,
          result: "No real solutions",
          latex: "\\text{No real solutions}",
          exact: true,
          steps: generateAlgebraSteps("solve", equation, variable),
        };
      }

      const formatted = realSolutions.map((s) => `${variable} = ${s}`).join(", ");
      const latex = realSolutions
        .map((s) => `${variable} = ${toLatexSafe(s)}`)
        .join(",\\; ");
      const domainRestriction = extractDomainRestrictions(
        `(${lhs}) - (${rhs})`,
        variable
      );
      const steps = generateAlgebraSteps("solve", equation, variable);

      return {
        operation,
        input: rawInput,
        result: formatted,
        latex,
        exact: true,
        domainRestriction,
        steps,
        stepsUnavailableReason: steps ? undefined : "unsupported",
      };
    }

    if (operation === "substitute") {
      const subVal = normalizeMathNotation(options.substituteValue ?? "0");
      if (!subVal) {
        return {
          operation,
          input: rawInput,
          result: "",
          latex: "",
          exact: true,
          error: `Enter a value for ${variable}.`,
        };
      }
      // Strip optional f(x) = or y = prefix
      const body = stripAssignmentPrefix(normalized);
      const substituted = nerdamer(body, { [variable]: subVal }).toString();
      const exactText = nerdamer(substituted).text();
      let approx: string | undefined;
      try {
        const val = compileRealExpression(exactText, "rad").evaluate({});
        if (Number.isFinite(val)) approx = formatMathNumber(val, precision);
      } catch {
        /* ignore */
      }

      return {
        operation,
        input: rawInput,
        result: exactText,
        latex: toLatexSafe(exactText),
        numericApprox: approx && approx !== exactText ? approx : undefined,
        exact: true,
        domainRestriction: extractDomainRestrictions(body, variable),
      };
    }

    if (operation === "evaluate") {
      const body = stripAssignmentPrefix(normalized);
      const compiled = compileRealExpression(body, "rad");
      const val = compiled.evaluate({});
      if (!Number.isFinite(val)) {
        return {
          operation,
          input: rawInput,
          result: "Undefined",
          latex: "\\text{Undefined}",
          exact: false,
          error: "Expression is undefined or requires variable values.",
        };
      }
      let exactText: string | undefined;
      try {
        exactText = nerdamer(body).toString();
      } catch {
        /* ignore */
      }
      const approx = formatMathNumber(val, precision);
      return {
        operation,
        input: rawInput,
        result: exactText && exactText.includes("/") ? exactText : approx,
        latex: toLatexSafe(exactText && exactText.includes("/") ? exactText : approx),
        numericApprox: exactText && exactText.includes("/") ? approx : undefined,
        exact: Boolean(exactText && !exactText.includes(".")),
        plottableBody: body,
      };
    }

    // simplify, expand, factor
    const body = stripAssignmentPrefix(normalized);
    const domainRestriction = extractDomainRestrictions(body, variable);
    let primary = "";

    if (operation === "simplify") {
      primary = nerdamer(body).toString();
      // Also try mathjs simplify if nerdamer kept unsimplified rational
      try {
        const mSimp = math.simplify(body).toString();
        if (mSimp.length < primary.length) primary = mSimp;
      } catch {
        /* keep nerdamer result */
      }
    } else if (operation === "expand") {
      primary = nerdamer(body).expand().toString();
    } else if (operation === "factor") {
      primary = nerdamer(body).factor().toString();
    }

    const simplified = safeNerdamer(() => nerdamer(body).toString());
    const expanded = safeNerdamer(() => nerdamer(body).expand().toString());
    const factored = safeNerdamer(() => nerdamer(body).factor().toString());
    const steps = generateAlgebraSteps(operation, body, variable);

    return {
      operation,
      input: rawInput,
      result: primary,
      latex: toLatexSafe(primary),
      exact: true,
      domainRestriction,
      alternativeForms: {
        simplified,
        expanded,
        factored,
      },
      steps,
      stepsUnavailableReason: steps ? undefined : "unsupported",
      plottableBody: primary,
    };
  } catch (error) {
    return {
      operation,
      input: rawInput,
      result: "",
      latex: "",
      exact: false,
      error:
        error instanceof Error
          ? error.message
          : "Could not process this algebraic expression.",
    };
  }
}

/**
 * Executes a calculus operation (derivative, definite/indefinite integral, limit).
 */
export function runCalculusOperation(
  operation: CalculusOperation,
  rawInput: string,
  options: {
    variable?: string;
    order?: number;
    lowerBound?: string;
    upperBound?: string;
    limitPoint?: string;
    limitDirection?: "both" | "left" | "right";
    angleMode?: AngleMode;
  } = {}
): SymbolicResult {
  const variable = options.variable || "x";
  const body = stripAssignmentPrefix(normalizeMathNotation(rawInput));

  if (!body) {
    return {
      operation,
      input: rawInput,
      result: "",
      latex: "",
      exact: true,
      error: "Enter a mathematical function or expression.",
    };
  }

  try {
    if (operation === "derivative") {
      const order = Math.max(1, Math.min(5, options.order ?? 1));
      let current = body;
      for (let i = 0; i < order; i++) {
        current = nerdamer.diff(current, variable).toString();
      }
      const steps = generateDerivativeSteps(body, variable, order);
      return {
        operation,
        input: rawInput,
        result: current,
        latex: toLatexSafe(current),
        exact: true,
        steps,
        stepsUnavailableReason: steps ? undefined : "unsupported",
        plottableBody: current,
      };
    }

    if (operation === "integral-indefinite") {
      const anti = nerdamer.integrate(body, variable).toString();
      // nerdamer returns `integrate(...)` when no elementary antiderivative exists
      if (anti.includes("integrate(")) {
        return {
          operation,
          input: rawInput,
          result: "",
          latex: "",
          exact: false,
          error:
            "No elementary symbolic antiderivative could be found for this expression. Use Definite Integral for numerical evaluation.",
        };
      }
      return {
        operation,
        input: rawInput,
        result: `${anti} + C`,
        latex: `${toLatexSafe(anti)} + C`,
        exact: true,
        plottableBody: anti,
      };
    }

    if (operation === "integral-definite") {
      const a = Number(
        compileRealExpression(options.lowerBound || "0", "rad").evaluate({})
      );
      const b = Number(
        compileRealExpression(options.upperBound || "1", "rad").evaluate({})
      );
      if (!Number.isFinite(a) || !Number.isFinite(b)) {
        return {
          operation,
          input: rawInput,
          result: "",
          latex: "",
          exact: false,
          error: "Enter valid numeric integration bounds.",
        };
      }

      // Try symbolic definite integral first
      try {
        const sym = nerdamer.defint(body, a, b, variable).toString();
        if (sym && !sym.includes("defint(") && !sym.includes("integrate(")) {
          const approxVal = compileRealExpression(sym, "rad").evaluate({});
          const approx = Number.isFinite(approxVal)
            ? formatMathNumber(approxVal, 6)
            : undefined;
          return {
            operation,
            input: rawInput,
            result: sym,
            latex: toLatexSafe(sym),
            numericApprox: approx && approx !== sym ? approx : undefined,
            exact: true,
            plottableBody: body,
          };
        }
      } catch {
        /* fall back to numerical integration */
      }

      const compiled = compileRealExpression(body, options.angleMode ?? "rad");
      const numeric = numericalIntegrate(
        (x) => compiled.evaluate({ [variable]: x }),
        a,
        b
      );
      if (!Number.isFinite(numeric)) {
        return {
          operation,
          input: rawInput,
          result: "",
          latex: "",
          exact: false,
          error: "Definite integral could not be evaluated over the given interval.",
        };
      }
      const formatted = formatMathNumber(numeric, 6);
      return {
        operation,
        input: rawInput,
        result: formatted,
        latex: formatted,
        exact: false,
        plottableBody: body,
      };
    }

    if (operation === "limit") {
      const rawPoint = (options.limitPoint ?? "0").trim().toLowerCase();
      const target =
        rawPoint === "inf" || rawPoint === "infinity" || rawPoint === "+inf"
          ? "Infinity"
          : rawPoint === "-inf" || rawPoint === "-infinity"
            ? "-Infinity"
            : normalizeMathNotation(rawPoint);

      try {
        const lim = nerdamer.limit(body, variable, target).toString();
        if (lim && !lim.includes("limit(")) {
          return {
            operation,
            input: rawInput,
            result: lim,
            latex: toLatexSafe(lim),
            exact: true,
            plottableBody: body,
          };
        }
      } catch {
        /* fall back to directional numerical check */
      }

      const compiled = compileRealExpression(body, options.angleMode ?? "rad");
      if (target === "Infinity" || target === "-Infinity") {
        const sign = target === "Infinity" ? 1 : -1;
        const v1 = compiled.evaluate({ [variable]: sign * 1e3 });
        const v2 = compiled.evaluate({ [variable]: sign * 1e5 });
        if (Number.isFinite(v1) && Number.isFinite(v2) && Math.abs(v1 - v2) < 1e-4) {
          const approx = formatMathNumber(v2, 6);
          return {
            operation,
            input: rawInput,
            result: approx,
            latex: approx,
            exact: false,
            plottableBody: body,
          };
        }
      } else {
        const x0 = Number(compileRealExpression(target, "rad").evaluate({}));
        if (Number.isFinite(x0)) {
          const left = compiled.evaluate({ [variable]: x0 - 1e-6 });
          const right = compiled.evaluate({ [variable]: x0 + 1e-6 });
          const dir = options.limitDirection ?? "both";
          if (dir === "left" && Number.isFinite(left)) {
            const approx = formatMathNumber(left, 6);
            return {
              operation,
              input: rawInput,
              result: approx,
              latex: approx,
              exact: false,
            };
          }
          if (dir === "right" && Number.isFinite(right)) {
            const approx = formatMathNumber(right, 6);
            return {
              operation,
              input: rawInput,
              result: approx,
              latex: approx,
              exact: false,
            };
          }
          if (
            dir === "both" &&
            Number.isFinite(left) &&
            Number.isFinite(right) &&
            Math.abs(left - right) < 1e-3
          ) {
            const approx = formatMathNumber((left + right) / 2, 6);
            return {
              operation,
              input: rawInput,
              result: approx,
              latex: approx,
              exact: false,
            };
          }
          if (
            Number.isFinite(left) &&
            Number.isFinite(right) &&
            Math.abs(left - right) > 1e-2
          ) {
            return {
              operation,
              input: rawInput,
              result: "Does not exist (left ≠ right)",
              latex: "\\text{Does not exist}",
              exact: false,
            };
          }
        }
      }

      return {
        operation,
        input: rawInput,
        result: "Could not determine",
        latex: "\\text{Could not determine}",
        exact: false,
      };
    }

    return {
      operation,
      input: rawInput,
      result: "",
      latex: "",
      exact: false,
      error: "Unsupported calculus operation.",
    };
  } catch (error) {
    return {
      operation,
      input: rawInput,
      result: "",
      latex: "",
      exact: false,
      error:
        error instanceof Error ? error.message : "Could not evaluate calculus operation.",
    };
  }
}

/**
 * Verifies a student's proposed answer against a problem without raw string matching.
 */
export function verifyStudentAnswer(params: {
  problem: string;
  studentAnswer: string;
  operation:
    "simplify" | "expand" | "factor" | "solve" | "derivative" | "integral-indefinite";
  variable?: string;
}): VerificationResult {
  const variable = params.variable || "x";
  const problemNorm = stripAssignmentPrefix(normalizeMathNotation(params.problem));
  const answerNorm = stripAssignmentPrefix(normalizeMathNotation(params.studentAnswer));

  if (!problemNorm || !answerNorm) {
    return {
      status: "inconclusive",
      reasonEn: "Enter both the problem and your answer to check.",
      reasonId: "Masukkan soal dan jawaban Anda untuk diperiksa.",
    };
  }

  try {
    if (params.operation === "solve") {
      const eq = problemNorm.includes("=") ? problemNorm : `${problemNorm} = 0`;
      const expectedSols = parseNerdamerSolutions(
        nerdamer.solve(eq, variable).toString()
      ).filter((s) => !/\bi\b/.test(s));
      const studentParts = answerNorm
        .split(",")
        .map((part) =>
          part.replace(new RegExp(`^\\s*${variable}\\s*=\\s*`, "i"), "").trim()
        )
        .filter(Boolean);

      if (expectedSols.length === 0 && /no\s+real|none|empty/i.test(answerNorm)) {
        return {
          status: "correct",
          reasonEn: "Correct. The equation has no real solutions.",
          reasonId: "Benar. Persamaan ini tidak memiliki solusi real.",
        };
      }

      const expectedNums = expectedSols.map((s) =>
        compileRealExpression(s, "rad").evaluate({})
      );
      const studentNums = studentParts.map((s) =>
        compileRealExpression(s, "rad").evaluate({})
      );

      if (studentNums.some((n) => !Number.isFinite(n))) {
        return {
          status: "inconclusive",
          reasonEn: "Could not parse your solution values conclusively.",
          reasonId: "Nilai jawaban Anda belum dapat diverifikasi secara pasti.",
        };
      }

      const allStudentValid = studentNums.every((sn) =>
        expectedNums.some((en) => Math.abs(sn - en) < 1e-6)
      );
      const allExpectedPresent = expectedNums.every((en) =>
        studentNums.some((sn) => Math.abs(sn - en) < 1e-6)
      );

      if (allStudentValid && allExpectedPresent) {
        return {
          status: "correct",
          reasonEn: "Correct. Your solution set matches all real roots.",
          reasonId: "Benar. Himpunan penyelesaian Anda cocok dengan semua akar real.",
          expected: expectedSols.map((s) => `${variable} = ${s}`).join(", "),
        };
      }

      if (!allStudentValid) {
        return {
          status: "incorrect",
          reasonEn:
            "Incorrect. At least one submitted value does not satisfy the equation.",
          reasonId:
            "Salah. Minimal ada satu nilai jawaban yang tidak memenuhi persamaan.",
          expected: expectedSols.map((s) => `${variable} = ${s}`).join(", "),
        };
      }

      return {
        status: "incorrect",
        reasonEn: "Incomplete. Some valid solutions are missing from your answer.",
        reasonId: "Belum lengkap. Masih ada solusi valid yang belum disertakan.",
        expected: expectedSols.map((s) => `${variable} = ${s}`).join(", "),
      };
    }

    // Target expression for simplify/expand/factor/derivative/integral
    let targetExpr = problemNorm;
    if (params.operation === "derivative") {
      targetExpr = nerdamer.diff(problemNorm, variable).toString();
    } else if (params.operation === "integral-indefinite") {
      targetExpr = nerdamer.integrate(problemNorm, variable).toString();
      if (targetExpr.includes("integrate(")) {
        return {
          status: "inconclusive",
          reasonEn:
            "Symbolic antiderivative is not available for conclusive verification.",
          reasonId: "Antiturunan simbolik tidak tersedia untuk verifikasi pasti.",
        };
      }
      // Strip optional + C constant from student answer before comparing derivatives/difference
      const cleanedAns = answerNorm.replace(/\+\s*c\b/gi, "").trim();
      const diffDeriv = nerdamer
        .diff(`(${targetExpr}) - (${cleanedAns})`, variable)
        .toString();
      if (diffDeriv === "0") {
        return {
          status: "correct",
          reasonEn: "Correct. Your antiderivative differs only by a constant.",
          reasonId: "Benar. Antiturunan Anda ekuivalen (hingga konstanta integrasi C).",
          expected: `${targetExpr} + C`,
        };
      }
    }

    // Check domain restrictions mismatch
    const problemDom = extractDomainRestrictions(problemNorm, variable);
    const answerDom = extractDomainRestrictions(answerNorm, variable);

    // Symbolic difference check
    const symDiff = nerdamer(`(${targetExpr}) - (${answerNorm})`).expand().toString();
    if (symDiff === "0") {
      if (problemDom && !answerDom && params.operation === "simplify") {
        return {
          status: "correct",
          reasonEn: `Correct. The expressions are algebraically equivalent (keep restriction ${problemDom}).`,
          reasonId: `Benar. Ekspresi ekuivalen secara aljabar (perhatikan syarat domain ${problemDom}).`,
          expected: targetExpr,
        };
      }
      return {
        status: "correct",
        reasonEn: "Correct. The expressions are algebraically equivalent.",
        reasonId: "Benar. Kedua ekspresi ekuivalen secara aljabar.",
        expected: targetExpr,
      };
    }

    // Numerical counterexample check
    const fTarget = compileRealExpression(targetExpr, "rad");
    const fStudent = compileRealExpression(answerNorm, "rad");
    for (const testX of [-2.3, -1.1, 0.7, 1.9, 3.4]) {
      const yExpected = fTarget.evaluate({ [variable]: testX });
      const yActual = fStudent.evaluate({ [variable]: testX });
      if (
        Number.isFinite(yExpected) &&
        Number.isFinite(yActual) &&
        Math.abs(yExpected - yActual) > 1e-4
      ) {
        return {
          status: "incorrect",
          reasonEn: `Incorrect. At ${variable} = ${testX}, expected ${formatMathNumber(yExpected, 4)} but got ${formatMathNumber(yActual, 4)}.`,
          reasonId: `Salah. Pada ${variable} = ${testX}, seharusnya ${formatMathNumber(yExpected, 4)} tetapi jawaban Anda menghasilkan ${formatMathNumber(yActual, 4)}.`,
          expected: targetExpr,
          counterexample: { x: testX, expected: yExpected, actual: yActual },
        };
      }
    }

    return {
      status: "inconclusive",
      reasonEn: "Could not verify symbolic equivalence conclusively for this form.",
      reasonId:
        "Tidak dapat memverifikasi ekuivalensi simbolik secara pasti untuk bentuk ini.",
      expected: targetExpr,
    };
  } catch {
    return {
      status: "inconclusive",
      reasonEn: "Could not parse or verify one of the expressions.",
      reasonId: "Salah satu ekspresi tidak dapat diproses untuk verifikasi.",
    };
  }
}

/**
 * Computes supported function analysis properties for the Graphing Analysis panel.
 */
export function analyzeFunctionSymbolic(
  exprId: string,
  label: string,
  body: string,
  variable: string,
  evaluate: (x: number) => number,
  viewport: GraphViewport
): FunctionAnalysisResult {
  const functionType = classifyFunction(body, variable);
  const yInterceptRaw = (() => {
    try {
      const y = evaluate(0);
      return Number.isFinite(y) ? y : null;
    } catch {
      return null;
    }
  })();

  const roots = findRootsInInterval(evaluate, viewport.xMin, viewport.xMax).map((x) => ({
    x,
    exact: Math.abs(x - Math.round(x)) < 1e-8,
  }));

  const extrema = findExtremaInInterval(evaluate, viewport.xMin, viewport.xMax).map(
    (item) => ({
      ...item,
      exact: Math.abs(item.x - Math.round(item.x)) < 1e-6,
    })
  );

  const derivative = safeNerdamer(() => nerdamer.diff(body, variable).toString());
  const factoredForm =
    functionType === "polynomial" || functionType === "quadratic"
      ? safeNerdamer(() => nerdamer(body).factor().toString())
      : undefined;
  const expandedForm =
    functionType === "polynomial" || functionType === "quadratic"
      ? safeNerdamer(() => nerdamer(body).expand().toString())
      : undefined;

  const domainNote = extractDomainRestrictions(body, variable);
  const verticalAsymptotes: number[] = [];
  if (domainNote) {
    for (const part of domainNote.split(",")) {
      const val = Number(part.split("≠")[1]?.trim());
      if (Number.isFinite(val)) verticalAsymptotes.push(val);
    }
  }

  // Check even/odd symmetry numerically over sample points
  let isEven = true;
  let isOdd = true;
  let checked = 0;
  for (const sx of [0.5, 1.25, 2.5, 3.7]) {
    const pos = evaluate(sx);
    const neg = evaluate(-sx);
    if (Number.isFinite(pos) && Number.isFinite(neg)) {
      checked++;
      if (Math.abs(pos - neg) > 1e-5) isEven = false;
      if (Math.abs(pos + neg) > 1e-5) isOdd = false;
    }
  }
  const symmetry =
    checked >= 3 ? (isEven ? "even" : isOdd ? "odd" : "neither") : undefined;

  return {
    exprId,
    label,
    functionType,
    roots,
    yIntercept: yInterceptRaw,
    extrema,
    derivative,
    derivativeLatex: derivative ? toLatexSafe(derivative) : undefined,
    factoredForm: factoredForm !== body ? factoredForm : undefined,
    expandedForm: expandedForm !== body ? expandedForm : undefined,
    symmetry,
    domainNote,
    verticalAsymptotes,
  };
}

function classifyFunction(
  body: string,
  variable: string
): FunctionAnalysisResult["functionType"] {
  const lower = body.toLowerCase();
  if (/\b(sin|cos|tan|asin|acos|atan|sec|csc|cot)\s*\(/.test(lower))
    return "trigonometric";
  if (/\b(ln|log|log10|log2)\s*\(/.test(lower)) return "logarithmic";
  if (/\babs\s*\(/.test(lower)) return "absolute";
  if (/\b(sqrt|cbrt|nthroot)\s*\(/.test(lower)) return "radical";
  if (/\^/.test(lower) && new RegExp(`\\^\\s*[^0-9]*${variable}`).test(lower)) {
    return "exponential";
  }
  if (/\bexp\s*\(/.test(lower)) return "exponential";
  if (new RegExp(`/\\s*[^0-9]*${variable}`).test(lower)) return "rational";
  if (new RegExp(`${variable}\\s*\\^\\s*2`).test(lower)) return "quadratic";
  if (new RegExp(`${variable}\\s*\\^\\s*[3-9]`).test(lower)) return "polynomial";
  if (lower.includes(variable)) return "linear";
  return "general";
}

function stripAssignmentPrefix(expr: string): string {
  const fnMatch = expr.match(
    /^\s*[a-zA-Z][a-zA-Z0-9_]*\s*\(\s*[a-zA-Z]\s*\)\s*=\s*(.+)$/
  );
  if (fnMatch) return fnMatch[1].trim();
  const yMatch = expr.match(/^\s*y\s*=\s*(.+)$/i);
  if (yMatch) return yMatch[1].trim();
  return expr.trim();
}

function safeNerdamer(fn: () => string): string | undefined {
  try {
    const out = fn();
    return out || undefined;
  } catch {
    return undefined;
  }
}
