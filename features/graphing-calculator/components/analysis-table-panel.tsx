"use client";

import { NumberInput } from "@/components/ui/number-input";
import { useMemo, useState } from "react";
import { Copy, Download, LocateFixed, Table2 } from "lucide-react";
import type { FunctionAnalysisResult, GraphMarker, Point2D } from "../types";
import { formatMathNumber } from "../lib/numerical-engine";
import { downloadBlob } from "@/lib/browser/download";
import { MathTex } from "./math-tex";
import styles from "../styles.module.css";

interface TableSeriesInput {
  id: string;
  label: string;
  color: string;
  evaluate: (x: number) => number;
}

interface AnalysisTablePanelProps {
  analyses: FunctionAnalysisResult[];
  intersections: GraphMarker[];
  seriesForTable: TableSeriesInput[];
  onHighlightPoint: (pt: Point2D | null) => void;
  onZoomToPoint: (pt: Point2D) => void;
  onCopyText: (text: string) => void;
  isIndonesian: boolean;
}

export function AnalysisTablePanel({
  analyses,
  intersections,
  seriesForTable,
  onHighlightPoint,
  onZoomToPoint,
  onCopyText,
  isIndonesian,
}: AnalysisTablePanelProps) {
  const [tab, setTab] = useState<"analysis" | "intersections" | "table">("analysis");
  const [tableStart, setTableStart] = useState("-5");
  const [tableEnd, setTableEnd] = useState("5");
  const [tableStep, setTableStep] = useState("1");
  const [tablePrecision, setTablePrecision] = useState(4);
  const [customXInput, setCustomXInput] = useState("");
  const [customXs, setCustomXs] = useState<number[]>([]);

  const tableRows = useMemo(() => {
    const start = Number(tableStart);
    const end = Number(tableEnd);
    const step = Number(tableStep);
    const xValues: number[] = [];

    if (
      Number.isFinite(start) &&
      Number.isFinite(end) &&
      Number.isFinite(step) &&
      step > 0 &&
      end >= start
    ) {
      const maxRows = 120;
      for (
        let x = start, count = 0;
        x <= end + step * 1e-6 && count < maxRows;
        x += step, count++
      ) {
        xValues.push(Number(x.toPrecision(8)));
      }
    }

    for (const cx of customXs) {
      if (!xValues.some((x) => Math.abs(x - cx) < 1e-8)) {
        xValues.push(cx);
      }
    }
    xValues.sort((a, b) => a - b);

    return xValues.map((x) => ({
      x,
      values: seriesForTable.map((s) => {
        try {
          const y = s.evaluate(x);
          return Number.isFinite(y) ? y : null;
        } catch {
          return null;
        }
      }),
    }));
  }, [tableStart, tableEnd, tableStep, customXs, seriesForTable]);

  function exportCsv() {
    const header = [
      "x",
      ...seriesForTable.map((s) => `"${s.label.replace(/"/g, '""')}"`),
    ].join(",");
    const lines = tableRows.map((row) =>
      [
        formatMathNumber(row.x, tablePrecision),
        ...row.values.map((v) =>
          v === null ? "undefined" : formatMathNumber(v, tablePrecision)
        ),
      ].join(",")
    );
    const csv = [header, ...lines].join("\n");
    downloadBlob(
      new Blob([csv], { type: "text/csv;charset=utf-8" }),
      "function-table.csv"
    );
  }

  function copyTableText() {
    const header = ["x", ...seriesForTable.map((s) => s.label)].join("\t");
    const lines = tableRows.map((row) =>
      [
        formatMathNumber(row.x, tablePrecision),
        ...row.values.map((v) =>
          v === null ? "undefined" : formatMathNumber(v, tablePrecision)
        ),
      ].join("\t")
    );
    onCopyText([header, ...lines].join("\n"));
  }

  return (
    <section
      className={styles.analysisPanel}
      aria-label={isIndonesian ? "Analisis fungsi & tabel" : "Function analysis & table"}
    >
      <div className={styles.analysisHeader}>
        <div className={styles.analysisTabs} role="tablist">
          <button
            type="button"
            role="tab"
            aria-selected={tab === "analysis"}
            className={`${styles.analysisTab} ${tab === "analysis" ? styles.analysisTabActive : ""}`}
            onClick={() => setTab("analysis")}
          >
            {isIndonesian ? "Analisis Fungsi" : "Function Analysis"}
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={tab === "intersections"}
            className={`${styles.analysisTab} ${tab === "intersections" ? styles.analysisTabActive : ""}`}
            onClick={() => setTab("intersections")}
          >
            {isIndonesian ? "Titik Potong" : "Intersections"} ({intersections.length})
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={tab === "table"}
            className={`${styles.analysisTab} ${tab === "table" ? styles.analysisTabActive : ""}`}
            onClick={() => setTab("table")}
          >
            <Table2 size={14} aria-hidden="true" />
            {isIndonesian ? "Tabel Nilai" : "Value Table"}
          </button>
        </div>
      </div>

      {tab === "analysis" && (
        <div className={styles.analysisBody}>
          {analyses.length === 0 ? (
            <p className={styles.mutedHint}>
              {isIndonesian
                ? "Tambahkan fungsi untuk melihat akar, titik potong sumbu y, turunan, dan sifatnya."
                : "Add a plotted function to inspect roots, y-intercept, derivative, and properties."}
            </p>
          ) : (
            <div className={styles.analysisGrid}>
              {analyses.map((a) => (
                <article key={a.exprId} className={styles.analysisCard}>
                  <div className={styles.analysisCardTop}>
                    <span className={styles.analysisExpr}>{a.label}</span>
                    <span className={styles.typeChip}>{a.functionType}</span>
                  </div>
                  <dl className={styles.propList}>
                    <div>
                      <dt>{isIndonesian ? "Akar Persamaan" : "Roots (in view)"}</dt>
                      <dd>
                        {a.roots.length === 0
                          ? isIndonesian
                            ? "Tidak ada di area grafik"
                            : "None in viewport"
                          : a.roots.map((r, idx) => (
                              <button
                                key={`${r.x}-${idx}`}
                                type="button"
                                className={styles.coordChipBtn}
                                onClick={() => onHighlightPoint({ x: r.x, y: 0 })}
                              >
                                x {r.exact ? "=" : "≈"} {formatMathNumber(r.x, 4)}
                              </button>
                            ))}
                      </dd>
                    </div>
                    <div>
                      <dt>{isIndonesian ? "Titik Potong Y" : "Y-intercept"}</dt>
                      <dd>
                        {a.yIntercept === null ? (
                          isIndonesian ? (
                            "Tak terdefinisi di x = 0"
                          ) : (
                            "Undefined at x = 0"
                          )
                        ) : (
                          <button
                            type="button"
                            className={styles.coordChipBtn}
                            onClick={() => onHighlightPoint({ x: 0, y: a.yIntercept! })}
                          >
                            (0, {formatMathNumber(a.yIntercept, 4)})
                          </button>
                        )}
                      </dd>
                    </div>
                    {a.extrema.length > 0 && (
                      <div>
                        <dt>{isIndonesian ? "Titik Ekstrem" : "Local Extrema"}</dt>
                        <dd>
                          {a.extrema.slice(0, 4).map((ex, idx) => (
                            <button
                              key={`${ex.x}-${idx}`}
                              type="button"
                              className={styles.coordChipBtn}
                              onClick={() => onHighlightPoint({ x: ex.x, y: ex.y })}
                            >
                              {ex.kind}: ({formatMathNumber(ex.x, 3)},{" "}
                              {formatMathNumber(ex.y, 3)})
                            </button>
                          ))}
                        </dd>
                      </div>
                    )}
                    {a.derivative && (
                      <div>
                        <dt>{isIndonesian ? "Turunan" : "Derivative"}</dt>
                        <dd>
                          <MathTex
                            latex={a.derivativeLatex || a.derivative}
                            plainText={a.derivative}
                          />
                        </dd>
                      </div>
                    )}
                    {a.factoredForm && (
                      <div>
                        <dt>{isIndonesian ? "Bentuk Faktor" : "Factored form"}</dt>
                        <dd>
                          <code>{a.factoredForm}</code>
                        </dd>
                      </div>
                    )}
                    {a.symmetry && (
                      <div>
                        <dt>{isIndonesian ? "Simetri" : "Symmetry"}</dt>
                        <dd>{a.symmetry}</dd>
                      </div>
                    )}
                    {a.domainNote && (
                      <div>
                        <dt>{isIndonesian ? "Syarat Domain" : "Domain note"}</dt>
                        <dd>{a.domainNote}</dd>
                      </div>
                    )}
                  </dl>
                </article>
              ))}
            </div>
          )}
        </div>
      )}

      {tab === "intersections" && (
        <div className={styles.analysisBody}>
          {intersections.length === 0 ? (
            <p className={styles.mutedHint}>
              {isIndonesian
                ? "Tidak ada titik potong antar fungsi di area grafik saat ini."
                : "No function intersections detected in the current viewport."}
            </p>
          ) : (
            <ul className={styles.intersectionList}>
              {intersections.map((m) => (
                <li key={m.id} className={styles.intersectionItem}>
                  <div>
                    <strong>
                      ({formatMathNumber(m.x, 4)}, {formatMathNumber(m.y, 4)})
                    </strong>
                    <span className={styles.intersectionMeta}>
                      {m.labels.join(" ∩ ")} ·{" "}
                      {m.exact
                        ? isIndonesian
                          ? "Eksak"
                          : "Exact"
                        : isIndonesian
                          ? "Numerik"
                          : "Approx"}
                    </span>
                  </div>
                  <div className={styles.intersectionBtns}>
                    <button
                      type="button"
                      className={styles.smallBtn}
                      onClick={() =>
                        onCopyText(
                          `(${formatMathNumber(m.x, 6)}, ${formatMathNumber(m.y, 6)})`
                        )
                      }
                      aria-label={isIndonesian ? "Salin koordinat" : "Copy coordinate"}
                    >
                      <Copy size={13} />
                    </button>
                    <button
                      type="button"
                      className={styles.smallBtn}
                      onClick={() => onZoomToPoint({ x: m.x, y: m.y })}
                      aria-label={isIndonesian ? "Fokus ke titik" : "Zoom to point"}
                    >
                      <LocateFixed size={13} />
                    </button>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </div>
      )}

      {tab === "table" && (
        <div className={styles.analysisBody}>
          <div className={styles.tableControls}>
            <NumberInput
              variant="compact"
              value={tableStart}
              onChange={(e) => setTableStart(e.target.value)}
              label={isIndonesian ? "Mulai" : "Start"}
            />
            <NumberInput
              variant="compact"
              value={tableEnd}
              onChange={(e) => setTableEnd(e.target.value)}
              label={isIndonesian ? "Akhir" : "End"}
            />
            <NumberInput
              variant="compact"
              min="0.01"
              step="any"
              value={tableStep}
              onChange={(e) => setTableStep(e.target.value)}
              label={isIndonesian ? "Langkah" : "Step"}
            />
            <NumberInput
              variant="compact"
              min="1"
              max="10"
              value={tablePrecision}
              onChange={(e) =>
                setTablePrecision(Math.max(1, Math.min(10, Number(e.target.value) || 4)))
              }
              label={isIndonesian ? "Presisi" : "Decimals"}
            />
            <div className={styles.tableExportBtns}>
              <button type="button" className={styles.smallBtn} onClick={copyTableText}>
                <Copy size={13} /> {isIndonesian ? "Salin" : "Copy"}
              </button>
              <button type="button" className={styles.smallBtn} onClick={exportCsv}>
                <Download size={13} /> CSV
              </button>
            </div>
          </div>

          <div className={styles.customXRow}>
            <NumberInput
              variant="compact"
              step="any"
              placeholder={isIndonesian ? "Tambah nilai x…" : "Add custom x…"}
              value={customXInput}
              onChange={(e) => setCustomXInput(e.target.value)}
              aria-label={isIndonesian ? "Tambah nilai x…" : "Add custom x…"}
            />
            <button
              type="button"
              className={styles.smallBtn}
              onClick={() => {
                const n = Number(customXInput);
                if (Number.isFinite(n)) {
                  setCustomXs((prev) => [...prev, n]);
                  setCustomXInput("");
                }
              }}
            >
              + {isIndonesian ? "Tambah x" : "Add x"}
            </button>
          </div>

          <div className={styles.tableScroll}>
            <table className={styles.valueTable}>
              <thead>
                <tr>
                  <th>x</th>
                  {seriesForTable.map((s) => (
                    <th key={s.id}>
                      <span className={styles.tableDot} style={{ background: s.color }} />
                      {s.label}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {tableRows.map((row) => (
                  <tr
                    key={row.x}
                    onClick={() => {
                      const firstY = row.values.find((v) => v !== null);
                      if (firstY !== null && firstY !== undefined) {
                        onHighlightPoint({ x: row.x, y: firstY });
                      }
                    }}
                  >
                    <td>{formatMathNumber(row.x, tablePrecision)}</td>
                    {row.values.map((val, idx) => (
                      <td key={idx}>
                        {val === null ? (
                          <span className={styles.undefinedCell}>undefined</span>
                        ) : (
                          formatMathNumber(val, tablePrecision)
                        )}
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </section>
  );
}
