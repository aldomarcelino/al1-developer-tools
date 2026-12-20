import type { SolutionStep } from "../types";
import { normalizeMathNotation } from "./expression-normalizer.ts";
import { math } from "./numerical-engine.ts";

/**
 * Generates deterministic, mathematically validated step-by-step solutions
 * for supported linear equations, quadratic equations, and basic derivatives.
 * Returns undefined when the expression falls outside validated rule patterns.
 */
export function generateAlgebraSteps(
  operation: "solve" | "simplify" | "expand" | "factor",
  rawInput: string,
  variable = "x"
): SolutionStep[] | undefined {
  const normalized = normalizeMathNotation(rawInput);

  if (operation === "solve" && normalized.includes("=")) {
    return generateLinearOrQuadraticSolveSteps(normalized, variable);
  }

  if (operation === "expand") {
    return generateBinomialExpandSteps(normalized, variable);
  }

  return undefined;
}

export function generateDerivativeSteps(
  rawExpr: string,
  variable = "x",
  order = 1
): SolutionStep[] | undefined {
  if (order !== 1) return undefined;
  const normalized = normalizeMathNotation(rawExpr);
  try {
    const node = math.parse(normalized);
    // Only generate validated steps for sums/differences of power/trig/exp/ln terms
    const terms = splitAdditiveTerms(node);
    if (!terms || terms.length === 0 || terms.length > 6) return undefined;

    const steps: SolutionStep[] = [];
    const derivedTerms: string[] = [];

    for (const term of terms) {
      const deriv = math.derivative(term, variable).toString();
      derivedTerms.push(deriv);
      if (terms.length > 1) {
        steps.push({
          before: `d/d${variable}(${term.toString()})`,
          after: deriv,
          rule: "Term differentiation",
          explanationEn: `Differentiate term ${term.toString()} with respect to ${variable}.`,
          explanationId: `Turunkan suku ${term.toString()} terhadap ${variable}.`,
        });
      }
    }

    const combined = math.simplify(derivedTerms.join(" + ")).toString();
    steps.push({
      before: `d/d${variable}(${normalized})`,
      after: combined,
      rule: terms.length > 1 ? "Sum / difference rule" : "Differentiation rule",
      explanationEn:
        terms.length > 1
          ? "Combine the derivatives of each term and simplify."
          : `Apply the differentiation rule to get ${combined}.`,
      explanationId:
        terms.length > 1
          ? "Gabungkan turunan setiap suku lalu sederhanakan."
          : `Terapkan aturan turunan untuk memperoleh ${combined}.`,
    });

    return steps;
  } catch {
    return undefined;
  }
}

function splitAdditiveTerms(node: math.MathNode): math.MathNode[] | null {
  if (node.type === "OperatorNode") {
    const opNode = node as math.OperatorNode;
    if (opNode.op === "+" && opNode.args.length === 2) {
      const left = splitAdditiveTerms(opNode.args[0]);
      const right = splitAdditiveTerms(opNode.args[1]);
      if (left && right) return [...left, ...right];
      return null;
    }
    if (opNode.op === "-" && opNode.args.length === 2) {
      const left = splitAdditiveTerms(opNode.args[0]);
      const right = splitAdditiveTerms(opNode.args[1]);
      if (left && right) {
        return [
          ...left,
          ...right.map((r) => new math.OperatorNode("-", "unaryMinus", [r])),
        ];
      }
      return null;
    }
  }
  return [node];
}

function generateLinearOrQuadraticSolveSteps(
  equation: string,
  variable: string
): SolutionStep[] | undefined {
  const parts = equation.split("=");
  if (parts.length !== 2) return undefined;
  const [lhsRaw, rhsRaw] = parts.map((p) => p.trim());
  if (!lhsRaw || !rhsRaw) return undefined;

  try {
    // Express as lhs - rhs = 0 and inspect polynomial coefficients in `variable`
    const diffExpr = `(${lhsRaw}) - (${rhsRaw})`;
    const coeffs = extractQuadraticCoefficients(diffExpr, variable);
    if (!coeffs) return undefined;

    const { a, b, c } = coeffs;
    const steps: SolutionStep[] = [];

    // Linear: a = 0, b != 0
    if (Math.abs(a) < 1e-12 && Math.abs(b) > 1e-12) {
      // Check if simple form m*x + k = rhsConst
      const lhsCoeffs = extractQuadraticCoefficients(lhsRaw, variable);
      const rhsCoeffs = extractQuadraticCoefficients(rhsRaw, variable);
      if (
        lhsCoeffs &&
        rhsCoeffs &&
        Math.abs(lhsCoeffs.a) < 1e-12 &&
        Math.abs(rhsCoeffs.a) < 1e-12
      ) {
        let curLhsB = lhsCoeffs.b;
        let curLhsC = lhsCoeffs.c;
        let curRhsB = rhsCoeffs.b;
        let curRhsC = rhsCoeffs.c;

        if (Math.abs(curRhsB) > 1e-12) {
          const nextB = curLhsB - curRhsB;
          const prevStr = `${formatLinear(curLhsB, curLhsC, variable)} = ${formatLinear(curRhsB, curRhsC, variable)}`;
          curLhsB = nextB;
          curRhsB = 0;
          const nextStr = `${formatLinear(curLhsB, curLhsC, variable)} = ${formatLinear(curRhsB, curRhsC, variable)}`;
          steps.push({
            before: prevStr,
            after: nextStr,
            rule: "Collect variable terms",
            explanationEn: `Move ${variable} terms to the left-hand side.`,
            explanationId: `Pindahkan suku ${variable} ke ruas kiri.`,
          });
        }

        if (Math.abs(curLhsC) > 1e-12) {
          const prevStr = `${formatLinear(curLhsB, curLhsC, variable)} = ${formatNum(curRhsC)}`;
          const opWordEn =
            curLhsC > 0 ? `Subtract ${formatNum(curLhsC)}` : `Add ${formatNum(-curLhsC)}`;
          const opWordId =
            curLhsC > 0
              ? `Kurangi ${formatNum(curLhsC)}`
              : `Tambah ${formatNum(-curLhsC)}`;
          curRhsC = curRhsC - curLhsC;
          curLhsC = 0;
          const nextStr = `${formatLinear(curLhsB, 0, variable)} = ${formatNum(curRhsC)}`;
          steps.push({
            before: prevStr,
            after: nextStr,
            rule: "Isolate variable term",
            explanationEn: `${opWordEn} from both sides.`,
            explanationId: `${opWordId} pada kedua ruas.`,
          });
        }

        if (Math.abs(curLhsB - 1) > 1e-12) {
          const prevStr = `${formatLinear(curLhsB, 0, variable)} = ${formatNum(curRhsC)}`;
          const sol = curRhsC / curLhsB;
          steps.push({
            before: prevStr,
            after: `${variable} = ${formatNum(sol)}`,
            rule: "Divide by coefficient",
            explanationEn: `Divide both sides by ${formatNum(curLhsB)}.`,
            explanationId: `Bagi kedua ruas dengan ${formatNum(curLhsB)}.`,
          });
        }

        return steps.length > 0 ? steps : undefined;
      }
    }

    // Quadratic: a != 0
    if (Math.abs(a) > 1e-12) {
      const standard = `${formatQuadratic(a, b, c, variable)} = 0`;
      if (lhsRaw !== formatQuadratic(a, b, c, variable) || rhsRaw !== "0") {
        steps.push({
          before: equation,
          after: standard,
          rule: "Standard quadratic form",
          explanationEn: "Rearrange into standard form ax^2 + bx + c = 0.",
          explanationId: "Susun ke bentuk baku ax^2 + bx + c = 0.",
        });
      }

      const disc = b * b - 4 * a * c;
      steps.push({
        before: standard,
        after: `Δ = (${formatNum(b)})^2 - 4(${formatNum(a)})(${formatNum(c)}) = ${formatNum(disc)}`,
        rule: "Discriminant",
        explanationEn: "Compute the discriminant Δ = b^2 - 4ac.",
        explanationId: "Hitung diskriminan Δ = b^2 - 4ac.",
      });

      if (disc < -1e-12) {
        steps.push({
          before: `Δ = ${formatNum(disc)} < 0`,
          after: "No real solutions",
          rule: "Real domain check",
          explanationEn: "Since Δ < 0, there are no real solutions.",
          explanationId: "Karena Δ < 0, persamaan tidak memiliki solusi bilangan real.",
        });
      } else if (Math.abs(disc) <= 1e-12) {
        const root = -b / (2 * a);
        steps.push({
          before: standard,
          after: `${variable} = ${formatNum(root)}`,
          rule: "Quadratic formula (Δ = 0)",
          explanationEn: "One repeated real root at x = -b / (2a).",
          explanationId: "Satu akar real kembar pada x = -b / (2a).",
        });
      } else {
        const sqrtD = Math.sqrt(disc);
        const r1 = (-b - sqrtD) / (2 * a);
        const r2 = (-b + sqrtD) / (2 * a);
        steps.push({
          before: standard,
          after: `${variable} = ${formatNum(r1)}, ${variable} = ${formatNum(r2)}`,
          rule: "Quadratic formula",
          explanationEn: "Apply x = (-b ± sqrt(Δ)) / (2a).",
          explanationId: "Gunakan rumus kuadrat x = (-b ± sqrt(Δ)) / (2a).",
        });
      }

      return steps;
    }

    return undefined;
  } catch {
    return undefined;
  }
}

function generateBinomialExpandSteps(
  expr: string,
  variable: string
): SolutionStep[] | undefined {
  // Match (ax + b)(cx + d) or (x + b)^2
  const compiled = math.compile(expr);
  const f0 = Number(compiled.evaluate({ [variable]: 0 }));
  const f1 = Number(compiled.evaluate({ [variable]: 1 }));
  const fNeg1 = Number(compiled.evaluate({ [variable]: -1 }));
  const f2 = Number(compiled.evaluate({ [variable]: 2 }));
  if (![f0, f1, fNeg1, f2].every(Number.isFinite)) return undefined;

  const a = (f1 + fNeg1 - 2 * f0) / 2;
  const b = (f1 - fNeg1) / 2;
  const c = f0;
  // Verify quadratic match at x = 2
  if (Math.abs(a * 4 + b * 2 + c - f2) > 1e-9) return undefined;

  const expanded = formatQuadratic(a, b, c, variable);
  if (expanded === expr) return undefined;

  return [
    {
      before: expr,
      after: expanded,
      rule: "Distributive property",
      explanationEn: "Multiply each term and combine like terms.",
      explanationId: "Kalikan setiap suku lalu gabungkan suku-suku sejenis.",
    },
  ];
}

function extractQuadraticCoefficients(
  expr: string,
  variable: string
): { a: number; b: number; c: number } | null {
  try {
    const compiled = math.compile(expr);
    const f0 = Number(compiled.evaluate({ [variable]: 0 }));
    const f1 = Number(compiled.evaluate({ [variable]: 1 }));
    const fNeg1 = Number(compiled.evaluate({ [variable]: -1 }));
    const f2 = Number(compiled.evaluate({ [variable]: 2 }));
    const f3 = Number(compiled.evaluate({ [variable]: 3 }));
    if (![f0, f1, fNeg1, f2, f3].every(Number.isFinite)) return null;

    const a = (f1 + fNeg1 - 2 * f0) / 2;
    const b = (f1 - fNeg1) / 2;
    const c = f0;
    if (
      Math.abs(a * 4 + b * 2 + c - f2) > 1e-7 ||
      Math.abs(a * 9 + b * 3 + c - f3) > 1e-7
    ) {
      return null;
    }
    return { a, b, c };
  } catch {
    return null;
  }
}

function formatNum(n: number): string {
  const snapped = Math.abs(n) < 1e-11 ? 0 : n;
  return Number.isInteger(snapped)
    ? String(snapped)
    : String(Number(snapped.toPrecision(6)));
}

function formatLinear(b: number, c: number, variable: string): string {
  const parts: string[] = [];
  if (Math.abs(b) > 1e-12) {
    parts.push(
      b === 1 ? variable : b === -1 ? `-${variable}` : `${formatNum(b)}*${variable}`
    );
  }
  if (Math.abs(c) > 1e-12 || parts.length === 0) {
    if (parts.length === 0) parts.push(formatNum(c));
    else parts.push(c > 0 ? `+ ${formatNum(c)}` : `- ${formatNum(-c)}`);
  }
  return parts.join(" ");
}

function formatQuadratic(a: number, b: number, c: number, variable: string): string {
  const parts: string[] = [];
  if (Math.abs(a) > 1e-12) {
    parts.push(
      a === 1
        ? `${variable}^2`
        : a === -1
          ? `-${variable}^2`
          : `${formatNum(a)}*${variable}^2`
    );
  }
  if (Math.abs(b) > 1e-12) {
    if (parts.length === 0) {
      parts.push(
        b === 1 ? variable : b === -1 ? `-${variable}` : `${formatNum(b)}*${variable}`
      );
    } else {
      parts.push(
        b > 0
          ? `+ ${b === 1 ? variable : `${formatNum(b)}*${variable}`}`
          : `- ${b === -1 ? variable : `${formatNum(-b)}*${variable}`}`
      );
    }
  }
  if (Math.abs(c) > 1e-12 || parts.length === 0) {
    if (parts.length === 0) parts.push(formatNum(c));
    else parts.push(c > 0 ? `+ ${formatNum(c)}` : `- ${formatNum(-c)}`);
  }
  return parts.join(" ");
}
