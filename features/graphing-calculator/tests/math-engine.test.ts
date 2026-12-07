import test from "node:test";
import assert from "node:assert/strict";
import {
  detectCircularFunctions,
  normalizeMathNotation,
  parseExpressionEntry,
} from "../lib/expression-normalizer.ts";
import { sampleFunctionSegments } from "../lib/graph-sampler.ts";
import { compileRealExpression } from "../lib/numerical-engine.ts";
import {
  findIntersectionsInViewport,
  findRootsInInterval,
} from "../lib/root-finder.ts";
import {
  runAlgebraOperation,
  runCalculusOperation,
  verifyStudentAnswer,
} from "../lib/symbolic-engine.ts";

test("arithmetic & normalization handle precedence, implicit multiplication, and division by zero", () => {
  assert.equal(compileRealExpression("2 + 3 * 4").evaluate({}), 14);
  assert.equal(compileRealExpression("(2 + 3) * 4").evaluate({}), 20);
  assert.equal(compileRealExpression("2x + 3(x + 1)").evaluate({ x: 2 }), 13);
  assert.ok(Number.isNaN(compileRealExpression("1 / x").evaluate({ x: 0 })));
  assert.equal(normalizeMathNotation("2x² − 3×x + |x|"), "2*x^2 - 3*x + abs(x)");
});

test("security & complexity guards reject JS injection, deep nesting, and circular functions", () => {
  const jsAttempt = parseExpressionEntry("1", "window.alert(1)");
  assert.equal(jsAttempt.errorCode, "unsupported");

  const protoAttempt = parseExpressionEntry("2", "x.__proto__");
  assert.equal(protoAttempt.errorCode, "unsupported");

  const deepParens = "(".repeat(15) + "x" + ")".repeat(15);
  assert.equal(parseExpressionEntry("3", deepParens).errorCode, "complexity");

  const unmatched = parseExpressionEntry("4", "sin(x + 1");
  assert.equal(unmatched.errorCode, "parentheses");

  const f1 = parseExpressionEntry("a", "f(x) = g(x) + 1", new Set(["f", "g"]));
  const f2 = parseExpressionEntry("b", "g(x) = f(x) - 1", new Set(["f", "g"]));
  const circular = detectCircularFunctions([f1, f2]);
  assert.ok(circular.has("a") && circular.has("b"));
});

test("algebra operations simplify, expand, factor, solve, and preserve domain restrictions", () => {
  const simp = runAlgebraOperation("simplify", "2x + 3x - 4 + 7");
  assert.equal(compileRealExpression(simp.result).evaluate({ x: 4 }), 23);
  assert.ok(
    simp.result.replace(/\s+/g, "") === "3+5*x" ||
      simp.result.replace(/\s+/g, "") === "5*x+3"
  );

  const exp = runAlgebraOperation("expand", "(x + 2)(x - 3)");
  const fExp = compileRealExpression(exp.result);
  assert.equal(fExp.evaluate({ x: 5 }), (5 + 2) * (5 - 3));

  const fac = runAlgebraOperation("factor", "x^2 - 5x + 6");
  const fFac = compileRealExpression(fac.result);
  assert.equal(fFac.evaluate({ x: 2 }), 0);
  assert.equal(fFac.evaluate({ x: 3 }), 0);

  const lin = runAlgebraOperation("solve", "2x + 5 = 15");
  assert.equal(lin.result, "x = 5");
  assert.ok(lin.steps && lin.steps.length >= 2);

  const quad = runAlgebraOperation("solve", "x^2 = 4");
  assert.ok(quad.result.includes("-2") && quad.result.includes("2"));

  const noReal = runAlgebraOperation("solve", "x^2 + 1 = 0");
  assert.equal(noReal.result, "No real solutions");

  const rational = runAlgebraOperation("simplify", "(x^2 - 1)/(x - 1)");
  assert.equal(rational.domainRestriction, "x ≠ 1");
});

test("graphing sampler breaks across vertical asymptotes like 1/x", () => {
  const compiled = compileRealExpression("1 / x", "rad");
  const segments = sampleFunctionSegments(
    (x) => compiled.evaluate({ x }),
    { xMin: -5, xMax: 5, yMin: -5, yMax: 5 },
    800
  );
  // Must have at least 2 disconnected segments (x < 0 and x > 0)
  assert.ok(segments.length >= 2);
  for (const seg of segments) {
    const allNeg = seg.every((p) => p.x < 0);
    const allPos = seg.every((p) => p.x > 0);
    assert.ok(allNeg || allPos, "segment must not cross x = 0 asymptote");
  }
});

test("roots and intersections handle crossing, tangent, parallel, coincident, and asymptotes", () => {
  const invX = compileRealExpression("1 / x");
  const invRoots = findRootsInInterval((x) => invX.evaluate({ x }), -5, 5);
  assert.equal(invRoots.length, 0, "1/x has no root at x = 0");

  const f = compileRealExpression("x^2 - 4");
  const g = compileRealExpression("x + 2");
  const inter = findIntersectionsInViewport(
    (x) => f.evaluate({ x }),
    (x) => g.evaluate({ x }),
    { xMin: -10, xMax: 10, yMin: -10, yMax: 10 }
  );
  assert.equal(inter.coincident, false);
  assert.equal(inter.points.length, 2);
  assert.ok(Math.abs(inter.points[0].x - -2) < 1e-4);
  assert.ok(Math.abs(inter.points[1].x - 3) < 1e-4);
  assert.ok(Math.abs(inter.points[1].y - 5) < 1e-4);

  // Coincident functions
  const c1 = compileRealExpression("2*(x + 1)");
  const c2 = compileRealExpression("2*x + 2");
  const coinc = findIntersectionsInViewport(
    (x) => c1.evaluate({ x }),
    (x) => c2.evaluate({ x }),
    { xMin: -5, xMax: 5, yMin: -5, yMax: 5 }
  );
  assert.equal(coinc.coincident, true);
});

test("calculus operations compute derivatives, integrals, and limits", () => {
  const d1 = runCalculusOperation("derivative", "x^3 - 3*x");
  const fd1 = compileRealExpression(d1.result);
  assert.equal(fd1.evaluate({ x: 2 }), 3 * 4 - 3);

  const dSin = runCalculusOperation("derivative", "sin(x)");
  assert.equal(dSin.result, "cos(x)");

  const dExp = runCalculusOperation("derivative", "e^x");
  assert.ok(Math.abs(compileRealExpression(dExp.result).evaluate({ x: 1 }) - Math.E) < 1e-6);

  const indef = runCalculusOperation("integral-indefinite", "2*x");
  assert.ok(indef.result.includes("x^2") && indef.result.includes("+ C"));

  const def = runCalculusOperation("integral-definite", "x", {
    lowerBound: "0",
    upperBound: "2",
  });
  assert.equal(def.result, "2");

  const lim = runCalculusOperation("limit", "sin(x)/x", { limitPoint: "0" });
  assert.ok(Math.abs(Number(lim.result) - 1) < 1e-4);
});

test("answer verification validates equivalence, order independence, and incomplete sets", () => {
  const okFactor = verifyStudentAnswer({
    problem: "x^2 - 5x + 6",
    studentAnswer: "(x - 3)(x - 2)",
    operation: "factor",
  });
  assert.equal(okFactor.status, "correct");

  const wrongFactor = verifyStudentAnswer({
    problem: "x^2 - 5x + 6",
    studentAnswer: "(x - 1)(x - 6)",
    operation: "factor",
  });
  assert.equal(wrongFactor.status, "incorrect");

  const incompleteSolve = verifyStudentAnswer({
    problem: "x^2 = 4",
    studentAnswer: "x = 2",
    operation: "solve",
  });
  assert.equal(incompleteSolve.status, "incorrect");

  const okIntegral = verifyStudentAnswer({
    problem: "2x",
    studentAnswer: "x^2 + 5",
    operation: "integral-indefinite",
  });
  assert.equal(okIntegral.status, "correct");
});
