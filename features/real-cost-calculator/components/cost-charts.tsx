"use client";

import React from "react";
import { useI18n } from "@/lib/i18n/context";
import { formatCurrency } from "../lib/currency";
import type { CalculationResult, CurrencyCode } from "../lib/types";
import type { BreakEvenResult } from "../lib/tco-engine";
import styles from "../styles.module.css";

interface BreakdownProps {
  result: CalculationResult;
  currency: CurrencyCode;
}

const SEGMENTS: Array<{
  key: keyof CalculationResult["categoryTotals"];
  color: string;
}> = [
  { key: "purchasePrice", color: "var(--palette-lime)" },
  { key: "accessories", color: "var(--palette-lilac)" },
  { key: "maintenance", color: "var(--palette-orange)" },
  { key: "energy", color: "var(--palette-lilac)" },
  { key: "consumables", color: "var(--palette-green)" },
  { key: "subscriptions", color: "var(--palette-lilac)" },
  { key: "financingFeesAndInterest", color: "var(--error)" },
  { key: "oneTimeCosts", color: "var(--palette-orange)" },
  { key: "other", color: "var(--palette-lilac)" },
];

export function CostBreakdownChart({ result, currency }: BreakdownProps) {
  const { t } = useI18n();
  const c = t.realCostCalculator.charts;
  const gross = Math.max(1, result.grossSpending);
  const active = SEGMENTS.filter((s) => result.categoryTotals[s.key] > 0);

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: "10px" }}>
      <div
        className={styles.stackedBarTrack}
        role="img"
        aria-label={c.grossAria.replace("{total}", formatCurrency(result.grossSpending, currency))}
      >
        {active.map((seg) => {
          const val = result.categoryTotals[seg.key];
          const pct = (val / gross) * 100;
          const label = c.segments[seg.key];
          return (
            <div
              key={seg.key}
              title={`${label}: ${formatCurrency(val, currency)} (${pct.toFixed(1)}%)`}
              style={{
                width: `${pct}%`,
                backgroundColor: seg.color,
                borderRight: "1px solid var(--outline)",
              }}
            />
          );
        })}
      </div>

      <div className={styles.legendList}>
        {active.map((seg) => (
          <span key={seg.key} className={styles.legendItem}>
            <span className={styles.legendDot} style={{ background: seg.color }} />
            <span>
              {c.segments[seg.key]}: <strong>{formatCurrency(result.categoryTotals[seg.key], currency)}</strong>
            </span>
          </span>
        ))}
        {result.resaleRecovery > 0 && (
          <span className={styles.legendItem}>
            <span className={styles.legendDot} style={{ background: "var(--palette-green)" }} />
            <span>
              {c.resaleRecovery}: <strong>-{formatCurrency(result.resaleRecovery, currency)}</strong>
            </span>
          </span>
        )}
      </div>
    </div>
  );
}

export function CumulativeTimelineChart({
  timeline,
  currency,
}: {
  timeline: CalculationResult["cumulativeTimeline"];
  currency: CurrencyCode;
}) {
  const { t } = useI18n();
  const c = t.realCostCalculator.charts;
  if (timeline.length < 2) return null;

  const W = 520;
  const H = 180;
  const pad = 28;
  const maxVal = Math.max(1, ...timeline.map((p) => Math.max(p.cumulativeGross, p.cumulativeNet)));

  const pointsGross = timeline
    .map((pt, i) => {
      const x = pad + (i / (timeline.length - 1)) * (W - pad * 2);
      const y = H - pad - (pt.cumulativeGross / maxVal) * (H - pad * 2);
      return `${x.toFixed(1)},${y.toFixed(1)}`;
    })
    .join(" ");

  const last = timeline[timeline.length - 1];

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: "6px" }}>
      <svg
        viewBox={`0 0 ${W} ${H}`}
        style={{ width: "100%", height: "auto", display: "block" }}
        role="img"
        aria-label={c.timelineAria
          .replace("{gross}", formatCurrency(last.cumulativeGross, currency))
          .replace("{net}", formatCurrency(last.cumulativeNet, currency))
          .replace("{month}", String(last.month))}
      >
        <line x1={pad} y1={H - pad} x2={W - pad} y2={H - pad} stroke="var(--border-strong)" />
        <line x1={pad} y1={pad} x2={pad} y2={H - pad} stroke="var(--border-strong)" />
        <polyline
          fill="none"
          stroke="var(--palette-orange)"
          strokeWidth="3"
          strokeLinecap="round"
          strokeLinejoin="round"
          points={pointsGross}
        />
        <text x={pad} y={18} fontSize="11" fill="var(--muted)">
          {c.maxLabel.replace("{val}", formatCurrency(maxVal, currency, true))}
        </text>
        <text x={W - pad} y={H - 8} textAnchor="end" fontSize="11" fill="var(--muted)">
          {c.monthLabel.replace("{month}", String(last.month))}
        </text>
      </svg>
    </div>
  );
}

export function BreakEvenChart({
  breakEven,
  currency,
}: {
  breakEven: BreakEvenResult;
  currency: CurrencyCode;
}) {
  const { t } = useI18n();
  const c = t.realCostCalculator.charts;
  if (breakEven.series.length < 2) return null;
  const W = 520;
  const H = 190;
  const pad = 28;
  const maxCost = Math.max(
    1,
    ...breakEven.series.map((p) => Math.max(p.costA, p.costB))
  );

  const toCoords = (vals: number[]) =>
    vals
      .map((v, i) => {
        const x = pad + (i / (vals.length - 1)) * (W - pad * 2);
        const y = H - pad - (v / maxCost) * (H - pad * 2);
        return `${x.toFixed(1)},${y.toFixed(1)}`;
      })
      .join(" ");

  return (
    <svg
      viewBox={`0 0 ${W} ${H}`}
      style={{ width: "100%", height: "auto", display: "block" }}
      role="img"
      aria-label={c.breakEvenAria}
    >
      <line x1={pad} y1={H - pad} x2={W - pad} y2={H - pad} stroke="var(--border-strong)" />
      <polyline
        fill="none"
        stroke="var(--palette-orange)"
        strokeWidth="3"
        points={toCoords(breakEven.series.map((s) => s.costA))}
      />
      <polyline
        fill="none"
        stroke="var(--palette-green)"
        strokeWidth="3"
        points={toCoords(breakEven.series.map((s) => s.costB))}
      />
      <text x={pad} y={16} fontSize="11" fill="var(--palette-orange)" fontWeight="700">
        {c.optionA}
      </text>
      <text x={pad + 80} y={16} fontSize="11" fill="var(--palette-green)" fontWeight="700">
        {c.optionB}
      </text>
      <text x={W - pad} y={16} textAnchor="end" fontSize="11" fill="var(--muted)">
        {c.peakLabel.replace("{val}", formatCurrency(maxCost, currency, true))}
      </text>
    </svg>
  );
}
