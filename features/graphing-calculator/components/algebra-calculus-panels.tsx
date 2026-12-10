"use client";

import { useState } from "react";
import {
  ArrowUpRight,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Copy,
  HelpCircle,
  LineChart,
  XCircle,
} from "lucide-react";
import type {
  AlgebraOperation,
  AngleMode,
  CalculusOperation,
  SymbolicResult,
  VerificationResult,
} from "../types";
import {
  runAlgebraOperation,
  runCalculusOperation,
  verifyStudentAnswer,
} from "../lib/symbolic-engine";
import {
  compileRealExpression,
  formatMathNumber,
  numericalDerivative,
} from "../lib/numerical-engine";
import { ActionButton } from "@/components/ui/action-button";
import { MathTex } from "./math-tex";
import type { IntegralShadeOverlay, TangentOverlay } from "./graph-canvas";
import styles from "../styles.module.css";

interface AlgebraPanelProps {
  isIndonesian: boolean;
  initialExpr?: string;
  onSendToGraph: (expr: string, label?: string) => void;
  onCopyText: (text: string) => void;
}

export function AlgebraPanel({
  isIndonesian,
  initialExpr = "x^2 - 5x + 6",
  onSendToGraph,
  onCopyText,
}: AlgebraPanelProps) {
  const [subMode, setSubMode] = useState<"solve" | "verify">("solve");
  const [operation, setOperation] = useState<AlgebraOperation>("factor");
  const [expr, setExpr] = useState(initialExpr);
  const [variable, setVariable] = useState("x");
  const [subValue, setSubValue] = useState("3");
  const [result, setResult] = useState<SymbolicResult | null>(() =>
    runAlgebraOperation("factor", initialExpr)
  );
  const [showSteps, setShowSteps] = useState(true);

  // Check My Answer state
  const [verifyOp, setVerifyOp] = useState<
    "simplify" | "expand" | "factor" | "solve" | "derivative" | "integral-indefinite"
  >("factor");
  const [problemInput, setProblemInput] = useState("x^2 - 5x + 6");
  const [studentAnswer, setStudentAnswer] = useState("(x - 3)(x - 2)");
  const [verifyResult, setVerifyResult] = useState<VerificationResult | null>(null);

  function handleRun() {
    const res = runAlgebraOperation(operation, expr, {
      variable,
      substituteValue: subValue,
    });
    setResult(res);
  }

  function handleVerify() {
    const res = verifyStudentAnswer({
      problem: problemInput,
      studentAnswer,
      operation: verifyOp,
      variable,
    });
    setVerifyResult(res);
  }

  const opLabels: Array<{ id: AlgebraOperation; en: string; idLabel: string }> = [
    { id: "simplify", en: "Simplify", idLabel: "Sederhanakan" },
    { id: "expand", en: "Expand", idLabel: "Ekspansi" },
    { id: "factor", en: "Factor", idLabel: "Faktorisasi" },
    { id: "solve", en: "Solve", idLabel: "Selesaikan" },
    { id: "substitute", en: "Substitute", idLabel: "Substitusi" },
    { id: "evaluate", en: "Evaluate", idLabel: "Hitung Nilai" },
  ];

  return (
    <div className={styles.modePane}>
      <div className={styles.subModeRow}>
        <button
          type="button"
          className={`${styles.subModeBtn} ${subMode === "solve" ? styles.subModeBtnActive : ""}`}
          onClick={() => setSubMode("solve")}
        >
          {isIndonesian ? "Aljabar Simbolik" : "Symbolic Algebra"}
        </button>
        <button
          type="button"
          className={`${styles.subModeBtn} ${subMode === "verify" ? styles.subModeBtnActive : ""}`}
          onClick={() => setSubMode("verify")}
        >
          {isIndonesian ? "Periksa Jawaban" : "Check My Answer"}
        </button>
      </div>

      {subMode === "solve" ? (
        <div className={styles.paneStack}>
          <div className={styles.opPills} role="radiogroup" aria-label="Algebra operation">
            {opLabels.map((op) => (
              <button
                key={op.id}
                type="button"
                role="radio"
                aria-checked={operation === op.id}
                className={`${styles.opPill} ${operation === op.id ? styles.opPillActive : ""}`}
                onClick={() => setOperation(op.id)}
              >
                {isIndonesian ? op.idLabel : op.en}
              </button>
            ))}
          </div>

          <div className={styles.inputRow}>
            <label className={styles.fieldGrow}>
              <span>{isIndonesian ? "Ekspresi atau Persamaan" : "Expression or Equation"}</span>
              <input
                type="text"
                value={expr}
                onChange={(e) => setExpr(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter") handleRun();
                }}
                placeholder={operation === "solve" ? "2x + 5 = 15" : "x^2 - 5x + 6"}
              />
            </label>
            <label className={styles.fieldSmall}>
              <span>{isIndonesian ? "Variabel" : "Var"}</span>
              <input
                type="text"
                maxLength={3}
                value={variable}
                onChange={(e) => setVariable(e.target.value || "x")}
              />
            </label>
            {operation === "substitute" && (
              <label className={styles.fieldSmall}>
                <span>{variable} =</span>
                <input
                  type="text"
                  value={subValue}
                  onChange={(e) => setSubValue(e.target.value)}
                />
              </label>
            )}
          </div>

          <ActionButton variant="primary" onClick={handleRun}>
            {isIndonesian ? "Hitung" : "Compute"}
          </ActionButton>

          {result && (
            <div className={styles.resultCard} aria-live="polite">
              {result.error ? (
                <p className={styles.errorBanner} role="alert">
                  {result.error}
                </p>
              ) : (
                <>
                  <div className={styles.resultTop}>
                    <span className={styles.resultBadge}>
                      {result.exact
                        ? isIndonesian
                          ? "Eksak"
                          : "Exact"
                        : isIndonesian
                          ? "Aproksimasi"
                          : "Approximate"}
                    </span>
                    <div className={styles.resultActions}>
                      <button
                        type="button"
                        className={styles.smallBtn}
                        onClick={() => onCopyText(result.result)}
                      >
                        <Copy size={13} /> {isIndonesian ? "Teks" : "Text"}
                      </button>
                      <button
                        type="button"
                        className={styles.smallBtn}
                        onClick={() => onCopyText(result.latex)}
                      >
                        <Copy size={13} /> LaTeX
                      </button>
                      {result.plottableBody && (
                        <button
                          type="button"
                          className={styles.smallBtn}
                          onClick={() => onSendToGraph(result.plottableBody!)}
                        >
                          <LineChart size={13} /> {isIndonesian ? "Plot ke Grafik" : "Plot"}
                        </button>
                      )}
                    </div>
                  </div>

                  <div className={styles.primaryMathResult}>
                    <MathTex
                      latex={result.latex || result.result}
                      plainText={result.result}
                      displayMode
                    />
                  </div>

                  {result.numericApprox && (
                    <p className={styles.mutedHint}>≈ {result.numericApprox}</p>
                  )}

                  {result.domainRestriction && (
                    <p className={styles.domainWarning}>
                      {isIndonesian ? "Syarat domain:" : "Domain restriction:"}{" "}
                      <strong>{result.domainRestriction}</strong>
                    </p>
                  )}

                  {result.alternativeForms && (
                    <div className={styles.altForms}>
                      {result.alternativeForms.simplified && (
                        <div>
                          <span>{isIndonesian ? "Sederhana:" : "Simplified:"}</span>{" "}
                          <code>{result.alternativeForms.simplified}</code>
                        </div>
                      )}
                      {result.alternativeForms.expanded && (
                        <div>
                          <span>{isIndonesian ? "Ekspansi:" : "Expanded:"}</span>{" "}
                          <code>{result.alternativeForms.expanded}</code>
                        </div>
                      )}
                      {result.alternativeForms.factored && (
                        <div>
                          <span>{isIndonesian ? "Faktor:" : "Factored:"}</span>{" "}
                          <code>{result.alternativeForms.factored}</code>
                        </div>
                      )}
                    </div>
                  )}

                  {result.steps && result.steps.length > 0 ? (
                    <div className={styles.stepsBlock}>
                      <button
                        type="button"
                        className={styles.stepsToggle}
                        onClick={() => setShowSteps(!showSteps)}
                      >
                        {isIndonesian ? "Langkah Penyelesaian" : "Step-by-Step"}
                        {showSteps ? <ChevronUp size={15} /> : <ChevronDown size={15} />}
                      </button>
                      {showSteps && (
                        <ol className={styles.stepsList}>
                          {result.steps.map((s, idx) => (
                            <li key={idx}>
                              <div className={styles.stepRule}>{s.rule}</div>
                              <p>{isIndonesian ? s.explanationId : s.explanationEn}</p>
                              <div className={styles.stepTransform}>
                                <code>{s.before}</code> → <code>{s.after}</code>
                              </div>
                            </li>
                          ))}
                        </ol>
                      )}
                    </div>
                  ) : (
                    result.stepsUnavailableReason && (
                      <p className={styles.mutedHint}>
                        {isIndonesian
                          ? "Langkah detail belum tersedia untuk bentuk ekspresi ini."
                          : "Step-by-step derivation is unavailable for this expression form."}
                      </p>
                    )
                  )}
                </>
              )}
            </div>
          )}
        </div>
      ) : (
        <div className={styles.paneStack}>
          <div className={styles.opPills}>
            {(
              [
                ["factor", isIndonesian ? "Faktorisasi" : "Factor"],
                ["simplify", isIndonesian ? "Sederhanakan" : "Simplify"],
                ["expand", isIndonesian ? "Ekspansi" : "Expand"],
                ["solve", isIndonesian ? "Persamaan" : "Solve"],
                ["derivative", isIndonesian ? "Turunan" : "Derivative"],
                ["integral-indefinite", "Integral"],
              ] as const
            ).map(([opId, label]) => (
              <button
                key={opId}
                type="button"
                className={`${styles.opPill} ${verifyOp === opId ? styles.opPillActive : ""}`}
                onClick={() => setVerifyOp(opId)}
              >
                {label}
              </button>
            ))}
          </div>

          <label className={styles.fieldGrow}>
            <span>{isIndonesian ? "Soal Asli" : "Original Problem"}</span>
            <input
              type="text"
              value={problemInput}
              onChange={(e) => setProblemInput(e.target.value)}
            />
          </label>
          <label className={styles.fieldGrow}>
            <span>{isIndonesian ? "Jawaban Anda" : "Your Answer"}</span>
            <input
              type="text"
              value={studentAnswer}
              onChange={(e) => setStudentAnswer(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter") handleVerify();
              }}
            />
          </label>

          <div className={styles.rowBtns}>
            <ActionButton variant="primary" onClick={handleVerify}>
              {isIndonesian ? "Periksa Jawaban" : "Check My Answer"}
            </ActionButton>
            <ActionButton
              variant="secondary"
              onClick={() => {
                onSendToGraph(problemInput);
                if (verifyOp !== "solve") onSendToGraph(studentAnswer);
              }}
            >
              <LineChart size={14} />
              {isIndonesian ? "Bandingkan di Grafik" : "Compare on Graph"}
            </ActionButton>
          </div>

          {verifyResult && (
            <div
              className={styles.verifyCard}
              data-status={verifyResult.status}
              role="status"
            >
              <div className={styles.verifyHeader}>
                {verifyResult.status === "correct" ? (
                  <CheckCircle2 size={18} />
                ) : verifyResult.status === "incorrect" ? (
                  <XCircle size={18} />
                ) : (
                  <HelpCircle size={18} />
                )}
                <strong>
                  {verifyResult.status === "correct"
                    ? isIndonesian
                      ? "Benar"
                      : "Correct"
                    : verifyResult.status === "incorrect"
                      ? isIndonesian
                        ? "Perlu diperbaiki"
                        : "Incorrect"
                      : isIndonesian
                        ? "Belum dapat dipastikan"
                        : "Could not verify conclusively"}
                </strong>
              </div>
              <p>{isIndonesian ? verifyResult.reasonId : verifyResult.reasonEn}</p>
              {verifyResult.expected && verifyResult.status !== "correct" && (
                <p className={styles.mutedHint}>
                  {isIndonesian ? "Hasil referensi:" : "Reference result:"}{" "}
                  <code>{verifyResult.expected}</code>
                </p>
              )}
            </div>
          )}
        </div>
      )}
    </div>
  );
}

interface CalculusPanelProps {
  isIndonesian: boolean;
  angleMode: AngleMode;
  onSendToGraph: (expr: string) => void;
  onSetTangent: (tangent: TangentOverlay | null) => void;
  onSetIntegralShade: (shade: IntegralShadeOverlay | null) => void;
  onCopyText: (text: string) => void;
}

export function CalculusPanel({
  isIndonesian,
  angleMode,
  onSendToGraph,
  onSetTangent,
  onSetIntegralShade,
  onCopyText,
}: CalculusPanelProps) {
  const [operation, setOperation] = useState<CalculusOperation>("derivative");
  const [expr, setExpr] = useState("x^3 - 3x");
  const [order, setOrder] = useState(1);
  const [tangentX, setTangentX] = useState("1");
  const [lowerBound, setLowerBound] = useState("0");
  const [upperBound, setUpperBound] = useState("2");
  const [limitPoint, setLimitPoint] = useState("0");
  const [limitDir, setLimitDir] = useState<"both" | "left" | "right">("both");
  const [result, setResult] = useState<SymbolicResult | null>(() =>
    runCalculusOperation("derivative", "x^3 - 3x", { order: 1 })
  );

  function handleCompute() {
    const res = runCalculusOperation(operation, expr, {
      order,
      lowerBound,
      upperBound,
      limitPoint,
      limitDirection: limitDir,
      angleMode,
    });
    setResult(res);

    if (!res.error && operation === "integral-definite") {
      const a = Number(lowerBound);
      const b = Number(upperBound);
      if (Number.isFinite(a) && Number.isFinite(b) && b > a) {
        try {
          const fn = compileRealExpression(expr, angleMode);
          const pts = [];
          for (let i = 0; i <= 80; i++) {
            const x = a + (i / 80) * (b - a);
            const y = fn.evaluate({ x });
            if (Number.isFinite(y)) pts.push({ x, y });
          }
          onSetIntegralShade({ color: "var(--palette-orange)", points: pts });
        } catch {
          onSetIntegralShade(null);
        }
      }
    } else {
      onSetIntegralShade(null);
    }
  }

  function handleShowTangent() {
    const x0 = Number(tangentX);
    if (!Number.isFinite(x0)) return;
    try {
      const fn = compileRealExpression(expr, angleMode);
      const y0 = fn.evaluate({ x: x0 });
      const slope = numericalDerivative((x) => fn.evaluate({ x }), x0);
      if (Number.isFinite(y0) && Number.isFinite(slope)) {
        onSendToGraph(expr);
        onSetTangent({ x: x0, y: y0, slope, color: "var(--success)" });
      }
    } catch {
      onSetTangent(null);
    }
  }

  return (
    <div className={styles.modePane}>
      <div className={styles.paneStack}>
        <div className={styles.opPills} role="radiogroup" aria-label="Calculus operation">
          {(
            [
              ["derivative", isIndonesian ? "Turunan" : "Derivative"],
              ["integral-definite", isIndonesian ? "Integral Tentu" : "Definite Integral"],
              ["integral-indefinite", isIndonesian ? "Integral Tak Tentu" : "Indefinite Integral"],
              ["limit", isIndonesian ? "Limit" : "Limit"],
            ] as const
          ).map(([opId, label]) => (
            <button
              key={opId}
              type="button"
              role="radio"
              aria-checked={operation === opId}
              className={`${styles.opPill} ${operation === opId ? styles.opPillActive : ""}`}
              onClick={() => setOperation(opId)}
            >
              {label}
            </button>
          ))}
        </div>

        <label className={styles.fieldGrow}>
          <span>f(x)</span>
          <input
            type="text"
            value={expr}
            onChange={(e) => setExpr(e.target.value)}
            placeholder="x^3 - 3x"
          />
        </label>

        {operation === "derivative" && (
          <div className={styles.inputRow}>
            <label className={styles.fieldSmall}>
              <span>{isIndonesian ? "Orde" : "Order"}</span>
              <input
                type="number"
                min={1}
                max={4}
                value={order}
                onChange={(e) => setOrder(Math.max(1, Math.min(4, Number(e.target.value) || 1)))}
              />
            </label>
            <label className={styles.fieldSmall}>
              <span>{isIndonesian ? "Garis singgung x₀" : "Tangent x₀"}</span>
              <input
                type="number"
                step="any"
                value={tangentX}
                onChange={(e) => setTangentX(e.target.value)}
              />
            </label>
          </div>
        )}

        {operation === "integral-definite" && (
          <div className={styles.inputRow}>
            <label className={styles.fieldSmall}>
              <span>{isIndonesian ? "Batas bawah (a)" : "Lower (a)"}</span>
              <input
                type="text"
                value={lowerBound}
                onChange={(e) => setLowerBound(e.target.value)}
              />
            </label>
            <label className={styles.fieldSmall}>
              <span>{isIndonesian ? "Batas atas (b)" : "Upper (b)"}</span>
              <input
                type="text"
                value={upperBound}
                onChange={(e) => setUpperBound(e.target.value)}
              />
            </label>
          </div>
        )}

        {operation === "limit" && (
          <div className={styles.inputRow}>
            <label className={styles.fieldSmall}>
              <span>x →</span>
              <input
                type="text"
                value={limitPoint}
                onChange={(e) => setLimitPoint(e.target.value)}
                placeholder="0, inf, -inf"
              />
            </label>
            <label className={styles.fieldGrow}>
              <span>{isIndonesian ? "Arah" : "Direction"}</span>
              <select
                value={limitDir}
                onChange={(e) => setLimitDir(e.target.value as "both" | "left" | "right")}
              >
                <option value="both">{isIndonesian ? "Dua sisi" : "Two-sided"}</option>
                <option value="left">{isIndonesian ? "Kiri (x⁻)" : "Left (x⁻)"}</option>
                <option value="right">{isIndonesian ? "Kanan (x⁺)" : "Right (x⁺)"}</option>
              </select>
            </label>
          </div>
        )}

        <div className={styles.rowBtns}>
          <ActionButton variant="primary" onClick={handleCompute}>
            {isIndonesian ? "Hitung" : "Calculate"}
          </ActionButton>
          {operation === "derivative" && (
            <ActionButton variant="secondary" onClick={handleShowTangent}>
              <LineChart size={14} />
              {isIndonesian ? "Garis Singgung" : "Plot Tangent"}
            </ActionButton>
          )}
        </div>

        {result && (
          <div className={styles.resultCard} aria-live="polite">
            {result.error ? (
              <p className={styles.errorBanner} role="alert">
                {result.error}
              </p>
            ) : (
              <>
                <div className={styles.resultTop}>
                  <span className={styles.resultBadge}>
                    {result.exact
                      ? isIndonesian
                        ? "Eksak"
                        : "Exact"
                      : isIndonesian
                        ? "Estimasi Numerik"
                        : "Numerical Estimate"}
                  </span>
                  <div className={styles.resultActions}>
                    <button
                      type="button"
                      className={styles.smallBtn}
                      onClick={() => onCopyText(result.result)}
                    >
                      <Copy size={13} /> {isIndonesian ? "Salin" : "Copy"}
                    </button>
                    {result.plottableBody && (
                      <button
                        type="button"
                        className={styles.smallBtn}
                        onClick={() => {
                          onSendToGraph(expr);
                          if (operation === "derivative") {
                            onSendToGraph(result.plottableBody!);
                          }
                        }}
                      >
                        <LineChart size={13} /> {isIndonesian ? "Plot" : "Plot"}
                      </button>
                    )}
                  </div>
                </div>
                <div className={styles.primaryMathResult}>
                  <MathTex
                    latex={result.latex || result.result}
                    plainText={result.result}
                    displayMode
                  />
                </div>
                {result.numericApprox && (
                  <p className={styles.mutedHint}>≈ {result.numericApprox}</p>
                )}
              </>
            )}
          </div>
        )}
      </div>
    </div>
  );
}

interface CalculatorPanelProps {
  isIndonesian: boolean;
  angleMode: AngleMode;
  onToggleAngleMode: (mode: AngleMode) => void;
  onSendToGraph: (expr: string) => void;
  onSendToAlgebra: (expr: string) => void;
  onCopyText: (text: string) => void;
}

export function CalculatorPanel({
  isIndonesian,
  angleMode,
  onToggleAngleMode,
  onSendToGraph,
  onSendToAlgebra,
  onCopyText,
}: CalculatorPanelProps) {
  const [expr, setExpr] = useState("sin(pi / 4) * 2");
  const [output, setOutput] = useState<string>(() => {
    try {
      const val = compileRealExpression("sin(pi / 4) * 2", "rad").evaluate({});
      return Number.isFinite(val) ? formatMathNumber(val, 10) : "";
    } catch {
      return "";
    }
  });
  const [error, setError] = useState("");
  const [history, setHistory] = useState<Array<{ expr: string; result: string }>>([]);

  function handleEval() {
    setError("");
    try {
      const val = compileRealExpression(expr, angleMode).evaluate({});
      if (!Number.isFinite(val)) {
        setError(isIndonesian ? "Hasil tidak terdefinisi." : "Result is undefined.");
        return;
      }
      const formatted = formatMathNumber(val, 10);
      setOutput(formatted);
      setHistory((prev) => [{ expr, result: formatted }, ...prev.slice(0, 14)]);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Invalid expression.");
    }
  }

  return (
    <div className={styles.modePane}>
      <div className={styles.paneStack}>
        <div className={styles.calcHeaderRow}>
          <div className={styles.opPills}>
            {(["rad", "deg"] as const).map((m) => (
              <button
                key={m}
                type="button"
                className={`${styles.opPill} ${angleMode === m ? styles.opPillActive : ""}`}
                onClick={() => onToggleAngleMode(m)}
              >
                {m.toUpperCase()}
              </button>
            ))}
          </div>
          <span className={styles.mutedHint}>
            {isIndonesian ? "Menggunakan engine ilmiah Ramupod" : "Powered by Ramupod Scientific Engine"}
          </span>
        </div>

        <label className={styles.fieldGrow}>
          <span>{isIndonesian ? "Ekspresi Ilmiah" : "Scientific Expression"}</span>
          <input
            type="text"
            value={expr}
            onChange={(e) => setExpr(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter") handleEval();
            }}
            placeholder="2 * sin(pi / 6) + sqrt(16)"
          />
        </label>

        <div className={styles.rowBtns}>
          <ActionButton variant="primary" onClick={handleEval}>
            = {isIndonesian ? "Hitung" : "Calculate"}
          </ActionButton>
          <ActionButton variant="secondary" onClick={() => onSendToGraph(expr)}>
            <ArrowUpRight size={14} /> {isIndonesian ? "Ke Grafik" : "To Graph"}
          </ActionButton>
          <ActionButton variant="secondary" onClick={() => onSendToAlgebra(expr)}>
            <ArrowUpRight size={14} /> {isIndonesian ? "Ke Aljabar" : "To Algebra"}
          </ActionButton>
        </div>

        {error && (
          <p className={styles.errorBanner} role="alert">
            {error}
          </p>
        )}

        {output && !error && (
          <div className={styles.resultCard} aria-live="polite">
            <div className={styles.resultTop}>
              <span className={styles.resultBadge}>{angleMode.toUpperCase()}</span>
              <button
                type="button"
                className={styles.smallBtn}
                onClick={() => onCopyText(output)}
              >
                <Copy size={13} /> {isIndonesian ? "Salin" : "Copy"}
              </button>
            </div>
            <div className={styles.calcBigOutput}>{output}</div>
          </div>
        )}

        {history.length > 0 && (
          <div className={styles.calcHistory}>
            <h4>{isIndonesian ? "Riwayat Terbaru" : "Recent Calculations"}</h4>
            <ul>
              {history.map((item, idx) => (
                <li key={idx}>
                  <button
                    type="button"
                    onClick={() => {
                      setExpr(item.expr);
                      setOutput(item.result);
                    }}
                  >
                    <span>{item.expr}</span>
                    <strong>= {item.result}</strong>
                  </button>
                </li>
              ))}
            </ul>
          </div>
        )}
      </div>
    </div>
  );
}
