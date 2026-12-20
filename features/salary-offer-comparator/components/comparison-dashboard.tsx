"use client";

import { useState } from "react";
import { Award, BarChart3, Clock, Table2, TrendingUp } from "lucide-react";
import { Checkbox } from "@/components/ui/checkbox";
import { SegmentedTabs } from "@/components/ui/segmented-tabs";
import { formatCurrency, type CurrencyCode } from "@/lib/format/currency";
import { useI18n } from "@/lib/i18n/context";
import type { JobOffer, OfferMetrics } from "../lib/types";
import local from "../styles.module.css";

interface ComparisonDashboardProps {
  offers: JobOffer[];
  metrics: OfferMetrics[];
  baselineOfferId: string;
  comparisonCurrency: CurrencyCode;
  includeCommuteInHourly: boolean;
  onToggleIncludeCommute: (val: boolean) => void;
}

const OFFER_TONES = [
  local.offerTone0,
  local.offerTone1,
  local.offerTone2,
  local.offerTone3,
  local.offerTone4,
];

function findLeader(
  offers: JobOffer[],
  metrics: OfferMetrics[],
  getter: (m: OfferMetrics) => number | null,
  mode: "max" | "min" = "max",
  tieLabel: string
): { label: string; value: number | null; badgeLetter: string | null } {
  const valid = metrics
    .map((m, i) => ({
      m,
      offer: offers[i],
      val: getter(m),
      letter: String.fromCharCode(65 + i),
    }))
    .filter(
      (item): item is typeof item & { val: number } =>
        item.val !== null && Number.isFinite(item.val)
    );

  if (valid.length === 0) return { label: "-", value: null, badgeLetter: null };

  const bestVal =
    mode === "max"
      ? Math.max(...valid.map((v) => v.val))
      : Math.min(...valid.map((v) => v.val));
  const winners = valid.filter((v) => Math.abs(v.val - bestVal) < 0.01);

  if (winners.length > 1) {
    return {
      label: `${tieLabel} (${winners.map((w) => w.letter).join(", ")})`,
      value: bestVal,
      badgeLetter: null,
    };
  }
  return {
    label: winners[0].offer.companyName || `Offer ${winners[0].letter}`,
    value: bestVal,
    badgeLetter: winners[0].letter,
  };
}

export function ComparisonDashboard({
  offers,
  metrics,
  baselineOfferId,
  comparisonCurrency,
  includeCommuteInHourly,
  onToggleIncludeCommute,
}: ComparisonDashboardProps) {
  const { t } = useI18n();
  const copy = t.salaryComparator;
  const [viewMode, setViewMode] = useState<"charts" | "table">("charts");

  const fmt = (val: number) => formatCurrency(Math.round(val), comparisonCurrency);
  const fmtDiff = (val: number, unit = "") => {
    const rounded = Math.round(val);
    if (rounded === 0) return `0${unit}`;
    return `${rounded > 0 ? "+" : "-"}${formatCurrency(Math.abs(rounded), comparisonCurrency)}${unit}`;
  };

  const bestGuaranteed = findLeader(
    offers,
    metrics,
    (m) => m.annualGuaranteedCash,
    "max",
    copy.tieLabel
  );
  const bestRealMonthly = findLeader(
    offers,
    metrics,
    (m) => m.realMonthlyIncome,
    "max",
    copy.tieLabel
  );
  const bestHourly = findLeader(
    offers,
    metrics,
    (m) => m.effectiveHourlyIncome,
    "max",
    copy.tieLabel
  );
  const lowestExpenses = findLeader(
    offers,
    metrics,
    (m) => m.monthlyRecurringExpenses,
    "min",
    copy.tieLabel
  );
  const leastCommute = findLeader(
    offers,
    metrics,
    (m) => m.annualCommutingHours,
    "min",
    copy.tieLabel
  );
  const bestPriority = findLeader(
    offers,
    metrics,
    (m) => m.weightedScore,
    "max",
    copy.tieLabel
  );

  const maxExpectedCash = Math.max(1, ...metrics.map((m) => m.annualExpectedCash));
  const maxWorkHours = Math.max(1, ...metrics.map((m) => m.totalWorkRelatedHours));
  const maxAbsDiff = Math.max(1, ...metrics.map((m) => Math.abs(m.diffAnnualReal)));

  return (
    <div style={{ display: "grid", gap: "20px" }}>
      {/* Summary Winner Cards */}
      <section className={local.card} aria-label={copy.dashboardTitle}>
        <div className={local.cardHeader}>
          <h2 className={local.cardTitle}>
            <Award size={18} />
            {copy.dashboardTitle}
          </h2>
          <div className={local.controlRow}>
            <label className={local.checkLabel}>
              <Checkbox
                checked={includeCommuteInHourly}
                onChange={(e) => onToggleIncludeCommute(e.target.checked)}
              />
              <span>{copy.includeCommuteHourly}</span>
            </label>
            <SegmentedTabs
              size="sm"
              value={viewMode}
              onChange={setViewMode}
              ariaLabel={copy.dashboardTitle}
              options={[
                {
                  value: "charts",
                  label: (
                    <span
                      style={{ display: "inline-flex", alignItems: "center", gap: "6px" }}
                    >
                      <BarChart3 size={14} />
                      <span>{copy.visualView}</span>
                    </span>
                  ),
                },
                {
                  value: "table",
                  label: (
                    <span
                      style={{ display: "inline-flex", alignItems: "center", gap: "6px" }}
                    >
                      <Table2 size={14} />
                      <span>{copy.tableView}</span>
                    </span>
                  ),
                },
              ]}
            />
          </div>
        </div>

        <div className={local.summaryGrid}>
          {[
            {
              label: copy.winRealMonthly,
              leader: bestRealMonthly,
              valText: bestRealMonthly.value !== null ? fmt(bestRealMonthly.value) : "-",
            },
            {
              label: copy.winGuaranteed,
              leader: bestGuaranteed,
              valText: bestGuaranteed.value !== null ? fmt(bestGuaranteed.value) : "-",
            },
            {
              label: copy.winEffectiveHourly,
              leader: bestHourly,
              valText: bestHourly.value !== null ? `${fmt(bestHourly.value)}/hr` : "-",
            },
            {
              label: copy.winLowestExpenses,
              leader: lowestExpenses,
              valText:
                lowestExpenses.value !== null ? `${fmt(lowestExpenses.value)}/mo` : "-",
            },
            {
              label: copy.winLeastCommute,
              leader: leastCommute,
              valText:
                leastCommute.value !== null
                  ? `${Math.round(leastCommute.value)} hrs/yr`
                  : "-",
            },
            {
              label: copy.winPriorityMatch,
              leader: bestPriority,
              valText:
                bestPriority.value !== null
                  ? `${bestPriority.value.toFixed(1)}/100`
                  : copy.incompleteLabel,
            },
          ].map((tile) => (
            <div key={tile.label} className={local.summaryTile}>
              <span className={local.summaryLabel}>{tile.label}</span>
              <div className={local.summaryWinner}>
                {tile.leader.badgeLetter && (
                  <span className={local.offerBadge}>{tile.leader.badgeLetter}</span>
                )}
                <span
                  style={{
                    overflow: "hidden",
                    textOverflow: "ellipsis",
                    whiteSpace: "nowrap",
                  }}
                >
                  {tile.leader.label}
                </span>
              </div>
              <span className={local.summaryValue}>{tile.valText}</span>
            </div>
          ))}
        </div>

        {/* Offer Comparison Result Cards */}
        <div className={local.resultCardsGrid}>
          {offers.map((offer, idx) => {
            const m = metrics[idx];
            const isBase = offer.id === baselineOfferId;
            const letter = String.fromCharCode(65 + idx);
            const toneClass = OFFER_TONES[idx % OFFER_TONES.length];

            return (
              <div key={offer.id} className={`${local.resultCard} ${toneClass}`}>
                <div className={local.offerAccentBar} />
                <div
                  style={{
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "space-between",
                    gap: "8px",
                  }}
                >
                  <div
                    style={{
                      display: "flex",
                      alignItems: "center",
                      gap: "8px",
                      minWidth: 0,
                    }}
                  >
                    <span className={local.offerBadge}>{letter}</span>
                    <div style={{ minWidth: 0 }}>
                      <div
                        style={{
                          fontWeight: 800,
                          fontSize: "14px",
                          overflow: "hidden",
                          textOverflow: "ellipsis",
                          whiteSpace: "nowrap",
                        }}
                      >
                        {offer.companyName || `${copy.offerLabel} ${letter}`}
                      </div>
                      <div style={{ fontSize: "12px", color: "var(--muted)" }}>
                        {offer.jobTitle || offer.workArrangement}
                      </div>
                    </div>
                  </div>
                  {isBase && (
                    <span className={local.baselineTag}>{copy.baselineBadge}</span>
                  )}
                </div>

                <div>
                  <div
                    style={{ fontSize: "11px", fontWeight: 700, color: "var(--muted)" }}
                  >
                    {copy.realMonthlyIncome}
                  </div>
                  <div className={local.bigFigure}>{fmt(m.realMonthlyIncome)}</div>
                  {!isBase && (
                    <div
                      className={
                        m.diffMonthlyReal > 0
                          ? local.diffPositive
                          : m.diffMonthlyReal < 0
                            ? local.diffNegative
                            : local.diffNeutral
                      }
                    >
                      {fmtDiff(m.diffMonthlyReal, ` / ${copy.monthShort}`)} (
                      {copy.vsBaseline})
                    </div>
                  )}
                </div>

                <div className={local.metricLine}>
                  <span>{copy.takeHomeMonthly}</span>
                  <strong className={local.inputMono}>
                    {fmt(m.estimatedMonthlyTakeHome)}
                  </strong>
                </div>
                <div className={local.metricLine}>
                  <span>{copy.expensesMonthly}</span>
                  <strong className={local.inputMono}>
                    {fmt(m.monthlyRecurringExpenses)}
                  </strong>
                </div>
                <div className={local.metricLine}>
                  <span>{copy.effectiveHourly}</span>
                  <strong className={local.inputMono}>
                    {m.effectiveHourlyIncome !== null
                      ? `${fmt(m.effectiveHourlyIncome)}/hr`
                      : "-"}
                  </strong>
                </div>
                <div className={local.metricLine}>
                  <span>{copy.firstYearReal}</span>
                  <strong className={local.inputMono}>
                    {fmt(m.firstYearRealIncome)}
                  </strong>
                </div>
                <div className={local.metricLine}>
                  <span>{copy.priorityScoreLabel}</span>
                  <strong className={local.inputMono}>
                    {m.weightedScore !== null
                      ? `${m.weightedScore.toFixed(1)}/100 (${m.scoreCompletenessPct}%)`
                      : copy.incompleteLabel}
                  </strong>
                </div>
              </div>
            );
          })}
        </div>

        {/* Visual Charts or Accessible Table */}
        {viewMode === "charts" ? (
          <div className={local.chartsGrid}>
            {/* 1. Compensation Breakdown */}
            <div className={local.chartBox}>
              <strong
                style={{
                  fontSize: "14px",
                  display: "flex",
                  alignItems: "center",
                  gap: "6px",
                }}
              >
                <TrendingUp size={15} />
                {copy.chartCompBreakdown}
              </strong>
              <div className={local.legendRow}>
                <span className={local.legendItem}>
                  <span
                    className={local.legendDot}
                    style={{ background: "var(--palette-green)" }}
                  />
                  {copy.legendBase}
                </span>
                <span className={local.legendItem}>
                  <span
                    className={local.legendDot}
                    style={{ background: "var(--palette-lime)" }}
                  />
                  {copy.legendGuaranteed}
                </span>
                <span className={local.legendItem}>
                  <span
                    className={local.legendDot}
                    style={{ background: "var(--palette-lilac)" }}
                  />
                  {copy.legendVariable}
                </span>
              </div>
              {offers.map((offer, i) => {
                const m = metrics[i];
                const basePct = (m.annualBaseCash / maxExpectedCash) * 100;
                const guarPct = (m.annualGuaranteedAdditional / maxExpectedCash) * 100;
                const varPct = (m.annualVariableExpected / maxExpectedCash) * 100;
                return (
                  <div key={offer.id} className={local.barRow}>
                    <div className={local.barLabelRow}>
                      <span>
                        {offer.companyName || `Offer ${String.fromCharCode(65 + i)}`}
                      </span>
                      <span className={local.inputMono}>{fmt(m.annualExpectedCash)}</span>
                    </div>
                    <div
                      className={local.barTrack}
                      role="img"
                      aria-label={`${offer.companyName}: ${fmt(m.annualExpectedCash)}`}
                    >
                      <div
                        className={local.barSegBase}
                        style={{ width: `${basePct}%` }}
                      />
                      <div
                        className={local.barSegGuaranteed}
                        style={{ width: `${guarPct}%` }}
                      />
                      <div
                        className={local.barSegVariable}
                        style={{ width: `${varPct}%` }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>

            {/* 2. Where Your Salary Goes */}
            <div className={local.chartBox}>
              <strong style={{ fontSize: "14px" }}>{copy.chartWhereSalaryGoes}</strong>
              <div className={local.legendRow}>
                <span className={local.legendItem}>
                  <span
                    className={local.legendDot}
                    style={{ background: "var(--palette-green)" }}
                  />
                  {copy.legendRealIncome}
                </span>
                <span className={local.legendItem}>
                  <span
                    className={local.legendDot}
                    style={{ background: "var(--palette-orange)" }}
                  />
                  {copy.legendDeductions}
                </span>
                <span className={local.legendItem}>
                  <span
                    className={local.legendDot}
                    style={{ background: "var(--palette-lilac)" }}
                  />
                  {copy.legendExpenses}
                </span>
              </div>
              {offers.map((offer, i) => {
                const m = metrics[i];
                const total = Math.max(1, m.annualExpectedCash);
                const realPct = Math.max(0, (m.realAnnualIncome / total) * 100);
                const taxPct = Math.max(0, (m.annualTaxesAndDeductions / total) * 100);
                const expPct = Math.max(0, (m.annualRecurringExpenses / total) * 100);
                return (
                  <div key={offer.id} className={local.barRow}>
                    <div className={local.barLabelRow}>
                      <span>
                        {offer.companyName || `Offer ${String.fromCharCode(65 + i)}`}
                      </span>
                      <span className={local.inputMono}>{fmt(m.realAnnualIncome)}</span>
                    </div>
                    <div className={local.barTrack}>
                      <div
                        className={local.barSegTakeHome}
                        style={{ width: `${realPct}%` }}
                      />
                      <div className={local.barSegTax} style={{ width: `${taxPct}%` }} />
                      <div
                        className={local.barSegExpense}
                        style={{ width: `${expPct}%` }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>

            {/* 3. Time Cost Comparison */}
            <div className={local.chartBox}>
              <strong
                style={{
                  fontSize: "14px",
                  display: "flex",
                  alignItems: "center",
                  gap: "6px",
                }}
              >
                <Clock size={15} />
                {copy.chartTimeCost}
              </strong>
              <div className={local.legendRow}>
                <span className={local.legendItem}>
                  <span
                    className={local.legendDot}
                    style={{ background: "var(--palette-green)" }}
                  />
                  {copy.legendWorkHours}
                </span>
                <span className={local.legendItem}>
                  <span
                    className={local.legendDot}
                    style={{ background: "var(--palette-orange)" }}
                  />
                  {copy.legendCommuteHours}
                </span>
              </div>
              {offers.map((offer, i) => {
                const m = metrics[i];
                const workPct = (m.annualWorkingHours / maxWorkHours) * 100;
                const commPct = (m.annualCommutingHours / maxWorkHours) * 100;
                return (
                  <div key={offer.id} className={local.barRow}>
                    <div className={local.barLabelRow}>
                      <span>
                        {offer.companyName || `Offer ${String.fromCharCode(65 + i)}`}
                      </span>
                      <span className={local.inputMono}>
                        {Math.round(m.totalWorkRelatedHours)} hrs/yr
                      </span>
                    </div>
                    <div className={local.barTrack}>
                      <div
                        className={local.barSegHours}
                        style={{ width: `${workPct}%` }}
                      />
                      <div
                        className={local.barSegCommute}
                        style={{ width: `${commPct}%` }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>

            {/* 4. Annual Financial Difference vs Baseline */}
            <div className={local.chartBox}>
              <strong style={{ fontSize: "14px" }}>{copy.chartAnnualDiff}</strong>
              {offers.map((offer, i) => {
                const m = metrics[i];
                const isBase = offer.id === baselineOfferId;
                const widthPct = (Math.abs(m.diffAnnualReal) / maxAbsDiff) * 100;
                return (
                  <div key={offer.id} className={local.barRow}>
                    <div className={local.barLabelRow}>
                      <span>
                        {offer.companyName || `Offer ${String.fromCharCode(65 + i)}`}
                      </span>
                      <span
                        className={
                          isBase
                            ? local.diffNeutral
                            : m.diffAnnualReal >= 0
                              ? local.diffPositive
                              : local.diffNegative
                        }
                      >
                        {isBase
                          ? copy.baselineBadge
                          : fmtDiff(m.diffAnnualReal, `/${copy.yearShort}`)}
                      </span>
                    </div>
                    <div className={local.barTrack}>
                      <div
                        style={{
                          width: `${isBase ? 0 : widthPct}%`,
                          height: "100%",
                          background:
                            m.diffAnnualReal >= 0 ? "var(--success)" : "var(--error)",
                        }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        ) : (
          <div className={local.tableWrap}>
            <table className={local.table}>
              <thead>
                <tr>
                  <th>{copy.metricHeader}</th>
                  {offers.map((o, idx) => (
                    <th key={o.id}>
                      {o.companyName || `Offer ${String.fromCharCode(65 + idx)}`}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {[
                  [
                    copy.annualExpectedCash,
                    (m: OfferMetrics) => fmt(m.annualExpectedCash),
                  ],
                  [
                    copy.annualDeductions,
                    (m: OfferMetrics) => fmt(m.annualTaxesAndDeductions),
                  ],
                  [
                    copy.takeHomeMonthly,
                    (m: OfferMetrics) => fmt(m.estimatedMonthlyTakeHome),
                  ],
                  [
                    copy.expensesMonthly,
                    (m: OfferMetrics) => fmt(m.monthlyRecurringExpenses),
                  ],
                  [copy.realMonthlyIncome, (m: OfferMetrics) => fmt(m.realMonthlyIncome)],
                  [copy.realAnnualIncome, (m: OfferMetrics) => fmt(m.realAnnualIncome)],
                  [copy.firstYearReal, (m: OfferMetrics) => fmt(m.firstYearRealIncome)],
                  [
                    copy.effectiveHourly,
                    (m: OfferMetrics) =>
                      m.effectiveHourlyIncome !== null
                        ? `${fmt(m.effectiveHourlyIncome)}/hr`
                        : "-",
                  ],
                  [
                    copy.annualCommuteHours,
                    (m: OfferMetrics) => `${Math.round(m.annualCommutingHours)} hrs`,
                  ],
                  [
                    copy.priorityScoreLabel,
                    (m: OfferMetrics) =>
                      m.weightedScore !== null
                        ? `${m.weightedScore.toFixed(1)}/100`
                        : "-",
                  ],
                ].map(([label, getter]) => (
                  <tr key={label as string}>
                    <td>
                      <strong>{label as string}</strong>
                    </td>
                    {metrics.map((m) => (
                      <td key={m.offerId} className={local.inputMono}>
                        {(getter as (m: OfferMetrics) => string)(m)}
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}
