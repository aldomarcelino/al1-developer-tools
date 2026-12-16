"use client";

import React, { useId, useMemo, useState } from "react";
import { useI18n } from "@/lib/i18n/context";
import { formatCurrency } from "../lib/currency";
import type { CalculationResult, CurrencyCode } from "../lib/types";
import type { BreakEvenResult } from "../lib/tco-engine";
import styles from "../styles.module.css";

interface BreakdownProps {
  result: CalculationResult;
  currency: CurrencyCode;
}

type SegmentKey = keyof CalculationResult["categoryTotals"];

interface SegmentSpec {
  key: SegmentKey;
  baseFill: string;
  pattern?: "stripe" | "dots" | "grid";
  swatchClass: string;
}

const SEGMENTS: readonly SegmentSpec[] = [
  { key: "purchasePrice", baseFill: "var(--palette-lime)", swatchClass: "swatchLime" },
  { key: "accessories", baseFill: "var(--palette-lilac)", swatchClass: "swatchLilac" },
  { key: "maintenance", baseFill: "var(--palette-orange)", swatchClass: "swatchOrange" },
  { key: "consumables", baseFill: "var(--palette-green)", swatchClass: "swatchGreen" },
  {
    key: "energy",
    baseFill: "var(--palette-lime)",
    pattern: "stripe",
    swatchClass: "swatchEnergy",
  },
  {
    key: "subscriptions",
    baseFill: "var(--palette-lilac)",
    pattern: "dots",
    swatchClass: "swatchSubs",
  },
  {
    key: "financingFeesAndInterest",
    baseFill: "var(--palette-orange)",
    pattern: "stripe",
    swatchClass: "swatchFinancing",
  },
  { key: "oneTimeCosts", baseFill: "var(--palette-mint)", swatchClass: "swatchMint" },
  {
    key: "other",
    baseFill: "var(--palette-orange-hover)",
    pattern: "grid",
    swatchClass: "swatchOther",
  },
];

export function CostBreakdownChart({ result, currency }: BreakdownProps) {
  const { t } = useI18n();
  const c = t.realCostCalculator.charts;
  const uid = useId().replace(/:/g, "");
  const [activeKey, setActiveKey] = useState<SegmentKey | null>(null);

  const gross = Math.max(1, result.grossSpending);
  const active = useMemo(
    () => SEGMENTS.filter((s) => result.categoryTotals[s.key] > 0),
    [result.categoryTotals]
  );

  const barW = 480;
  const barH = 26;

  const rects = useMemo(() => {
    const items: Array<SegmentSpec & { val: number; pct: number; x: number; w: number }> =
      [];
    let cursor = 0;
    for (let idx = 0; idx < active.length; idx += 1) {
      const seg = active[idx];
      const val = result.categoryTotals[seg.key];
      const pct = (val / gross) * 100;
      const w =
        idx === active.length - 1 ? Math.max(0, barW - cursor) : (val / gross) * barW;
      items.push({ ...seg, val, pct, x: cursor, w });
      cursor += w;
    }
    return items;
  }, [active, gross, result.categoryTotals]);

  const focusedSeg = rects.find((r) => r.key === activeKey) ?? null;

  return (
    <div className={styles.chartBlock}>
      <div className={styles.chartMetaRow}>
        <span className={styles.chartSubtleLabel}>
          {focusedSeg
            ? `${c.segments[focusedSeg.key]}: ${formatCurrency(focusedSeg.val, currency)} (${focusedSeg.pct.toFixed(1)}%)`
            : c.grossAria.replace(
                "{total}",
                formatCurrency(result.grossSpending, currency)
              )}
        </span>
      </div>

      <svg
        viewBox={`0 0 ${barW} ${barH}`}
        className={styles.breakdownSvg}
        role="img"
        aria-label={c.grossAria.replace(
          "{total}",
          formatCurrency(result.grossSpending, currency)
        )}
      >
        <defs>
          <clipPath id={`${uid}-pill`}>
            <rect x="1" y="1" width={barW - 2} height={barH - 2} rx="12" />
          </clipPath>
          <pattern
            id={`${uid}-stripe`}
            width="8"
            height="8"
            patternUnits="userSpaceOnUse"
            patternTransform="rotate(45)"
          >
            <line
              x1="0"
              y1="0"
              x2="0"
              y2="8"
              stroke="var(--ink)"
              strokeWidth="2.2"
              strokeOpacity="0.28"
            />
          </pattern>
          <pattern id={`${uid}-dots`} width="7" height="7" patternUnits="userSpaceOnUse">
            <circle cx="3.5" cy="3.5" r="1.35" fill="var(--ink)" fillOpacity="0.34" />
          </pattern>
          <pattern id={`${uid}-grid`} width="8" height="8" patternUnits="userSpaceOnUse">
            <path
              d="M 8 0 L 0 0 0 8"
              fill="none"
              stroke="var(--ink)"
              strokeWidth="1.4"
              strokeOpacity="0.28"
            />
          </pattern>
        </defs>

        <rect
          x="1"
          y="1"
          width={barW - 2}
          height={barH - 2}
          rx="12"
          fill="var(--surface-inset)"
        />

        <g clipPath={`url(#${uid}-pill)`}>
          {rects.map((seg, idx) => {
            const dimmed = activeKey !== null && activeKey !== seg.key;
            return (
              <g
                key={seg.key}
                onMouseEnter={() => setActiveKey(seg.key)}
                onMouseLeave={() => setActiveKey(null)}
                className={styles.chartInteractiveSeg}
              >
                <rect
                  x={seg.x}
                  y={0}
                  width={Math.max(seg.w, 2)}
                  height={barH}
                  fill={seg.baseFill}
                  fillOpacity={dimmed ? 0.42 : 1}
                />
                {seg.pattern ? (
                  <rect
                    x={seg.x}
                    y={0}
                    width={Math.max(seg.w, 2)}
                    height={barH}
                    fill={`url(#${uid}-${seg.pattern})`}
                    fillOpacity={dimmed ? 0.35 : 1}
                  />
                ) : null}
                {idx < rects.length - 1 ? (
                  <line
                    x1={seg.x + seg.w}
                    y1={0}
                    x2={seg.x + seg.w}
                    y2={barH}
                    stroke="var(--ink)"
                    strokeWidth="1.6"
                  />
                ) : null}
              </g>
            );
          })}
        </g>

        <rect
          x="1"
          y="1"
          width={barW - 2}
          height={barH - 2}
          rx="12"
          fill="none"
          stroke="var(--outline)"
          strokeWidth="1.8"
        />
      </svg>

      <div className={styles.legendChipGrid}>
        {rects.map((seg) => {
          const isHighlighted = activeKey === seg.key;
          return (
            <button
              key={seg.key}
              type="button"
              className={[styles.legendChip, isHighlighted && styles.legendChipActive]
                .filter(Boolean)
                .join(" ")}
              onMouseEnter={() => setActiveKey(seg.key)}
              onMouseLeave={() => setActiveKey(null)}
              onFocus={() => setActiveKey(seg.key)}
              onBlur={() => setActiveKey(null)}
            >
              <span
                className={[styles.legendSwatch, styles[seg.swatchClass]]
                  .filter(Boolean)
                  .join(" ")}
                aria-hidden="true"
              />
              <span className={styles.legendChipName}>{c.segments[seg.key]}</span>
              <span className={styles.legendChipPct}>{seg.pct.toFixed(0)}%</span>
              <strong className={styles.legendChipVal}>
                {formatCurrency(seg.val, currency, true)}
              </strong>
            </button>
          );
        })}

        {result.resaleRecovery > 0 ? (
          <div className={`${styles.legendChip} ${styles.resaleChip}`}>
            <span
              className={`${styles.legendSwatch} ${styles.swatchGreen}`}
              aria-hidden="true"
            />
            <span className={styles.legendChipName}>{c.resaleRecovery}</span>
            <strong className={styles.legendChipVal}>
              −{formatCurrency(result.resaleRecovery, currency, true)}
            </strong>
          </div>
        ) : null}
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
  const [hoverIdx, setHoverIdx] = useState<number | null>(null);

  // Choose ~5-7 milestone indices for Linearity-style vector anchor nodes
  const milestoneIndices = useMemo(() => {
    const total = timeline.length;
    if (total < 2) return [];
    const set = new Set<number>([0, total - 1]);
    const step = total <= 12 ? 3 : total <= 36 ? 6 : 12;
    for (let i = step - 1; i < total - 1; i += step) {
      set.add(i);
    }
    return Array.from(set).sort((a, b) => a - b);
  }, [timeline.length]);

  if (timeline.length < 2) return null;

  const W = 520;
  const H = 204;
  const padX = 30;
  const padTop = 26;
  const padBottom = 30;
  const plotW = W - padX * 2;
  const plotH = H - padTop - padBottom;

  const maxVal = Math.max(
    1,
    ...timeline.map((p) => Math.max(p.cumulativeGross, p.cumulativeNet))
  );

  const xAt = (idx: number) => padX + (idx / (timeline.length - 1)) * plotW;
  const yAt = (val: number) => padTop + plotH - (Math.max(0, val) / maxVal) * plotH;

  const pointsGross = timeline
    .map((pt, i) => `${xAt(i).toFixed(1)},${yAt(pt.cumulativeGross).toFixed(1)}`)
    .join(" ");

  const pointsNet = timeline
    .map((pt, i) => `${xAt(i).toFixed(1)},${yAt(pt.cumulativeNet).toFixed(1)}`)
    .join(" ");

  const activeIndex =
    hoverIdx !== null && timeline[hoverIdx] ? hoverIdx : timeline.length - 1;
  const activePt = timeline[activeIndex];
  const last = timeline[timeline.length - 1];

  return (
    <div className={styles.chartBlock}>
      <div className={styles.timelineHeaderBar}>
        <div className={styles.seriesLegendRow}>
          <span className={styles.seriesPill}>
            <span
              className={`${styles.legendSwatch} ${styles.swatchOrange}`}
              aria-hidden="true"
            />
            {c.grossLegend}
          </span>
          <span className={styles.seriesPill}>
            <span
              className={`${styles.legendSwatch} ${styles.swatchGreen}`}
              aria-hidden="true"
            />
            {c.netLegend}
          </span>
        </div>

        <div className={styles.chartReadoutPill} aria-live="polite">
          <strong>{c.tooltipMonth.replace("{month}", String(activePt.month))}</strong>
          <span>·</span>
          <span>
            {c.tooltipGross.replace(
              "{val}",
              formatCurrency(activePt.cumulativeGross, currency, true)
            )}
          </span>
          <span>·</span>
          <span className={styles.readoutNet}>
            {c.tooltipNet.replace(
              "{val}",
              formatCurrency(activePt.cumulativeNet, currency, true)
            )}
          </span>
        </div>
      </div>

      <svg
        viewBox={`0 0 ${W} ${H}`}
        className={styles.timelineSvg}
        role="img"
        aria-label={c.timelineAria
          .replace("{gross}", formatCurrency(last.cumulativeGross, currency))
          .replace("{net}", formatCurrency(last.cumulativeNet, currency))
          .replace("{month}", String(last.month))}
        onMouseLeave={() => setHoverIdx(null)}
      >
        {/* Dashed vector gridlines */}
        {[0.25, 0.5, 0.75, 1].map((ratio) => {
          const gy = padTop + plotH * (1 - ratio);
          return (
            <line
              key={ratio}
              x1={padX}
              y1={gy}
              x2={W - padX}
              y2={gy}
              stroke="var(--border-strong)"
              strokeDasharray="4 4"
              strokeWidth="1"
            />
          );
        })}

        {/* Baseline */}
        <line
          x1={padX}
          y1={padTop + plotH}
          x2={W - padX}
          y2={padTop + plotH}
          stroke="var(--outline)"
          strokeWidth="1.5"
        />

        {/* Active vertical vector guide */}
        <line
          x1={xAt(activeIndex)}
          y1={padTop}
          x2={xAt(activeIndex)}
          y2={padTop + plotH}
          stroke="var(--outline)"
          strokeDasharray="3 3"
          strokeWidth="1.3"
        />

        {/* Gross Spending Curve */}
        <polyline
          fill="none"
          stroke="var(--palette-orange)"
          strokeWidth="3.2"
          strokeLinecap="round"
          strokeLinejoin="round"
          points={pointsGross}
        />

        {/* Net Cost Curve (dashed overlay so both Gross & Net remain clearly visible) */}
        <polyline
          fill="none"
          stroke="var(--palette-green)"
          strokeWidth="2.8"
          strokeDasharray="7 4"
          strokeLinecap="round"
          strokeLinejoin="round"
          points={pointsNet}
        />

        {/* Linearity-style vector anchor nodes at milestones */}
        {milestoneIndices.map((idx) => {
          const pt = timeline[idx];
          const cx = xAt(idx);
          const cyGross = yAt(pt.cumulativeGross);
          const cyNet = yAt(pt.cumulativeNet);
          const isSelected = idx === activeIndex;
          return (
            <g key={pt.month}>
              <circle
                cx={cx}
                cy={cyGross}
                r={isSelected ? 5.5 : 3.8}
                fill="var(--palette-orange)"
                stroke="var(--ink)"
                strokeWidth="1.8"
              />
              {Math.abs(cyNet - cyGross) > 2 ? (
                <rect
                  x={cx - 4.5}
                  y={cyNet - 4.5}
                  width="9"
                  height="9"
                  rx="2"
                  fill="var(--palette-green)"
                  stroke="var(--ink)"
                  strokeWidth="1.8"
                />
              ) : null}
              <text
                x={cx}
                y={H - 9}
                textAnchor={
                  idx === 0 ? "start" : idx === timeline.length - 1 ? "end" : "middle"
                }
                fontSize="10.5"
                fontWeight={isSelected ? "800" : "600"}
                fill="var(--muted)"
              >
                M{pt.month}
              </text>
            </g>
          );
        })}

        {/* Active cursor node highlight */}
        <circle
          cx={xAt(activeIndex)}
          cy={yAt(activePt.cumulativeGross)}
          r="6"
          fill="var(--palette-lime)"
          stroke="var(--ink)"
          strokeWidth="2"
        />
        <rect
          x={xAt(activeIndex) - 5}
          y={yAt(activePt.cumulativeNet) - 5}
          width="10"
          height="10"
          rx="2.5"
          fill="var(--palette-green)"
          stroke="var(--ink)"
          strokeWidth="2"
        />

        <text x={padX} y={16} fontSize="10.5" fontWeight="700" fill="var(--muted)">
          {c.maxLabel.replace("{val}", formatCurrency(maxVal, currency, true))}
        </text>

        {/* Invisible scrub hit slices for smooth hover & keyboard inspection */}
        {timeline.map((pt, idx) => {
          const sliceW = plotW / timeline.length;
          const sx = padX + idx * sliceW;
          return (
            <rect
              key={pt.month}
              x={sx}
              y={padTop}
              width={Math.max(sliceW, 4)}
              height={plotH}
              fill="transparent"
              onMouseEnter={() => setHoverIdx(idx)}
            />
          );
        })}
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
  const [hoverIdx, setHoverIdx] = useState<number | null>(null);

  if (breakEven.series.length < 2) return null;

  const W = 540;
  const H = 210;
  const padX = 32;
  const padTop = 28;
  const padBottom = 28;
  const plotW = W - padX * 2;
  const plotH = H - padTop - padBottom;

  const maxCost = Math.max(1, ...breakEven.series.map((p) => Math.max(p.costA, p.costB)));
  const maxUses = Math.max(
    1,
    breakEven.series[breakEven.series.length - 1]?.useCount ?? 1
  );

  const xForIndex = (i: number) => padX + (i / (breakEven.series.length - 1)) * plotW;
  const yForCost = (v: number) => padTop + plotH - (Math.max(0, v) / maxCost) * plotH;

  const coordsA = breakEven.series
    .map((s, i) => `${xForIndex(i).toFixed(1)},${yForCost(s.costA).toFixed(1)}`)
    .join(" ");
  const coordsB = breakEven.series
    .map((s, i) => `${xForIndex(i).toFixed(1)},${yForCost(s.costB).toFixed(1)}`)
    .join(" ");

  const activeIdx =
    hoverIdx !== null && breakEven.series[hoverIdx]
      ? hoverIdx
      : breakEven.series.length - 1;
  const activePt = breakEven.series[activeIdx];

  const crossoverX =
    breakEven.exists &&
    breakEven.breakEvenUses !== null &&
    breakEven.breakEvenUses <= maxUses
      ? padX + (breakEven.breakEvenUses / maxUses) * plotW
      : null;

  return (
    <div className={styles.chartBlock}>
      <div className={styles.timelineHeaderBar}>
        <div className={styles.seriesLegendRow}>
          <span className={styles.seriesPill}>
            <span
              className={`${styles.legendSwatch} ${styles.swatchOrange}`}
              aria-hidden="true"
            />
            {c.optionA}
          </span>
          <span className={styles.seriesPill}>
            <span
              className={`${styles.legendSwatch} ${styles.swatchGreen}`}
              aria-hidden="true"
            />
            {c.optionB}
          </span>
        </div>

        <div className={styles.chartReadoutPill} aria-live="polite">
          <strong>{c.tooltipUses.replace("{uses}", String(activePt.useCount))}</strong>
          <span>·</span>
          <span>A: {formatCurrency(activePt.costA, currency, true)}</span>
          <span>·</span>
          <span className={styles.readoutNet}>
            B: {formatCurrency(activePt.costB, currency, true)}
          </span>
        </div>
      </div>

      <svg
        viewBox={`0 0 ${W} ${H}`}
        className={styles.timelineSvg}
        role="img"
        aria-label={c.breakEvenAria}
        onMouseLeave={() => setHoverIdx(null)}
      >
        {[0.25, 0.5, 0.75, 1].map((ratio) => {
          const gy = padTop + plotH * (1 - ratio);
          return (
            <line
              key={ratio}
              x1={padX}
              y1={gy}
              x2={W - padX}
              y2={gy}
              stroke="var(--border-strong)"
              strokeDasharray="4 4"
              strokeWidth="1"
            />
          );
        })}

        <line
          x1={padX}
          y1={padTop + plotH}
          x2={W - padX}
          y2={padTop + plotH}
          stroke="var(--outline)"
          strokeWidth="1.5"
        />

        {crossoverX !== null ? (
          <g>
            <line
              x1={crossoverX}
              y1={padTop}
              x2={crossoverX}
              y2={padTop + plotH}
              stroke="var(--ink)"
              strokeDasharray="4 3"
              strokeWidth="1.6"
            />
            <rect
              x={crossoverX - 5}
              y={padTop - 2}
              width="10"
              height="10"
              rx="3"
              fill="var(--palette-lime)"
              stroke="var(--ink)"
              strokeWidth="1.8"
            />
          </g>
        ) : null}

        <polyline
          fill="none"
          stroke="var(--palette-orange)"
          strokeWidth="3"
          strokeLinecap="round"
          strokeLinejoin="round"
          points={coordsA}
        />
        <polyline
          fill="none"
          stroke="var(--palette-green)"
          strokeWidth="3"
          strokeLinecap="round"
          strokeLinejoin="round"
          points={coordsB}
        />

        {breakEven.series.map((pt, i) => {
          const cx = xForIndex(i);
          const isSelected = i === activeIdx;
          return (
            <g key={pt.useCount}>
              <circle
                cx={cx}
                cy={yForCost(pt.costA)}
                r={isSelected ? 5 : 3.2}
                fill="var(--palette-orange)"
                stroke="var(--ink)"
                strokeWidth="1.6"
              />
              <circle
                cx={cx}
                cy={yForCost(pt.costB)}
                r={isSelected ? 5 : 3.2}
                fill="var(--palette-green)"
                stroke="var(--ink)"
                strokeWidth="1.6"
              />
            </g>
          );
        })}

        <text
          x={W - padX}
          y={16}
          textAnchor="end"
          fontSize="10.5"
          fontWeight="700"
          fill="var(--muted)"
        >
          {c.peakLabel.replace("{val}", formatCurrency(maxCost, currency, true))}
        </text>

        {breakEven.series.map((pt, i) => {
          const sliceW = plotW / breakEven.series.length;
          return (
            <rect
              key={pt.useCount}
              x={padX + i * sliceW}
              y={padTop}
              width={Math.max(sliceW, 6)}
              height={plotH}
              fill="transparent"
              onMouseEnter={() => setHoverIdx(i)}
            />
          );
        })}
      </svg>
    </div>
  );
}
