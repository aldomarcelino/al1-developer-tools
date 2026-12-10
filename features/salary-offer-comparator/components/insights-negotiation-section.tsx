"use client";

import { useState } from "react";
import {
  AlertTriangle,
  Calculator,
  CheckCircle2,
  Lightbulb,
  RotateCcw,
  Sparkles,
} from "lucide-react";
import { formatCurrency, type CurrencyCode } from "@/lib/format/currency";
import { useI18n } from "@/lib/i18n/context";
import {
  evaluateOfferRedFlags,
  simulateOfferScenario,
  solveNegotiationTarget,
  type CalculationOptions,
} from "../lib/calculator";
import type { SmartInsight } from "../lib/insights";
import type { JobOffer, OfferMetrics } from "../lib/types";
import local from "../styles.module.css";

interface InsightsNegotiationSectionProps {
  offers: JobOffer[];
  metrics: OfferMetrics[];
  insights: SmartInsight[];
  comparisonCurrency: CurrencyCode;
  calcOptions: CalculationOptions;
  onUpdateOffer: (updated: JobOffer) => void;
}

export function InsightsNegotiationSection({
  offers,
  metrics,
  insights,
  comparisonCurrency,
  calcOptions,
  onUpdateOffer,
}: InsightsNegotiationSectionProps) {
  const { t } = useI18n();
  const copy = t.salaryComparator;
  const fmt = (val: number) => formatCurrency(Math.round(val), comparisonCurrency);

  // Negotiation state
  const [refOfferIdx, setRefOfferIdx] = useState(0);
  const [targetOfferIdx, setTargetOfferIdx] = useState(Math.min(1, offers.length - 1));
  const [goalMode, setGoalMode] = useState<"match" | "pct" | "custom">("match");
  const [desiredPctIncrease, setDesiredPctIncrease] = useState(15);
  const [customMonthlyTarget, setCustomMonthlyTarget] = useState(15_000_000);

  const safeRefIdx = refOfferIdx % Math.max(1, offers.length);
  const safeTargetIdx = targetOfferIdx % Math.max(1, offers.length);
  const refMetrics = metrics[safeRefIdx];
  const targetOffer = offers[safeTargetIdx];

  const desiredMonthlyReal =
    goalMode === "match"
      ? refMetrics?.realMonthlyIncome ?? 0
      : goalMode === "pct"
        ? (refMetrics?.realMonthlyIncome ?? 0) * (1 + desiredPctIncrease / 100)
        : customMonthlyTarget;

  const negResult = targetOffer
    ? solveNegotiationTarget(targetOffer, desiredMonthlyReal, calcOptions)
    : null;

  // What-if Scenario Simulator state
  const [simOfferIdx, setSimOfferIdx] = useState(0);
  const safeSimIdx = simOfferIdx % Math.max(1, offers.length);
  const simOffer = offers[safeSimIdx];
  const [simState, setSimState] = useState({
    salaryRaisePct: 0,
    bonusPayoutPct: 100,
    officeDaysPerWeek: simOffer?.officeDaysPerWeek ?? 3,
    commuteMinutesPerDay: simOffer?.commuteMinutesPerDay ?? 60,
    monthlyExpensesDelta: 0,
    workingHoursPerWeek: simOffer?.workingHoursPerWeek ?? 40,
    annualGrowthPct: 5,
    inflationPct: 3,
    years: 3 as 1 | 3 | 5,
  });

  const simProjection = simOffer
    ? simulateOfferScenario(simOffer, simState, calcOptions)
    : null;

  return (
    <div style={{ display: "grid", gap: "20px" }}>
      {/* Smart Insights */}
      {insights.length > 0 && (
        <section className={local.card} aria-label={copy.insightsTitle}>
          <h2 className={local.cardTitle}>
            <Lightbulb size={18} />
            {copy.insightsTitle}
          </h2>
          <div className={local.insightsGrid}>
            {insights.map((ins) => (
              <div
                key={ins.id}
                className={`${local.insightCard} ${
                  ins.tone === "success"
                    ? local.insightSuccess
                    : ins.tone === "warning"
                      ? local.insightWarning
                      : local.insightInfo
                }`}
              >
                <Sparkles size={16} style={{ flexShrink: 0, marginTop: "2px" }} />
                <span>{ins.text}</span>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* Negotiation & Break-Even Calculator + What-If Simulator */}
      <div className={local.chartsGrid}>
        {/* Negotiation */}
        <section className={local.card} aria-label={copy.negotiationTitle}>
          <h2 className={local.cardTitle}>
            <Calculator size={18} />
            {copy.negotiationTitle}
          </h2>
          <p className={local.disclaimer}>{copy.negotiationSubtitle}</p>

          <div className={local.fieldGrid}>
            <label className={local.field}>
              <span>{copy.referenceOffer}</span>
              <select
                className={local.select}
                value={safeRefIdx}
                onChange={(e) => setRefOfferIdx(Number(e.target.value))}
              >
                {offers.map((o, i) => (
                  <option key={o.id} value={i}>
                    {o.companyName || `Offer ${String.fromCharCode(65 + i)}`}
                  </option>
                ))}
              </select>
            </label>
            <label className={local.field}>
              <span>{copy.targetOffer}</span>
              <select
                className={local.select}
                value={safeTargetIdx}
                onChange={(e) => setTargetOfferIdx(Number(e.target.value))}
              >
                {offers.map((o, i) => (
                  <option key={o.id} value={i}>
                    {o.companyName || `Offer ${String.fromCharCode(65 + i)}`}
                  </option>
                ))}
              </select>
            </label>
          </div>

          <div className={local.fieldGrid}>
            <label className={local.field}>
              <span>{copy.goalModeLabel}</span>
              <select
                className={local.select}
                value={goalMode}
                onChange={(e) => setGoalMode(e.target.value as "match" | "pct" | "custom")}
              >
                <option value="match">{copy.goalMatchRef}</option>
                <option value="pct">{copy.goalPctIncrease}</option>
                <option value="custom">{copy.goalCustomMonthly}</option>
              </select>
            </label>
            {goalMode === "pct" ? (
              <label className={local.field}>
                <span>{copy.desiredPctLabel} (%)</span>
                <input
                  type="number"
                  className={`${local.input} ${local.inputMono}`}
                  value={desiredPctIncrease}
                  onChange={(e) => setDesiredPctIncrease(Number(e.target.value) || 0)}
                />
              </label>
            ) : goalMode === "custom" ? (
              <label className={local.field}>
                <span>{copy.desiredMonthlyReal}</span>
                <input
                  type="number"
                  min={0}
                  className={`${local.input} ${local.inputMono}`}
                  value={customMonthlyTarget || ""}
                  onChange={(e) => setCustomMonthlyTarget(Math.max(0, Number(e.target.value) || 0))}
                />
              </label>
            ) : (
              <div />
            )}
          </div>

          {negResult && (
            <div style={{ display: "grid", gap: "8px", padding: "14px", borderRadius: "14px", background: "var(--surface-inset)", border: "1px solid var(--border)" }}>
              <div className={local.metricLine} style={{ borderTop: "none", paddingTop: 0 }}>
                <span>{copy.targetMonthlyRealLabel}</span>
                <strong className={local.inputMono}>{fmt(negResult.targetMonthlyReal)}</strong>
              </div>
              <div className={local.metricLine}>
                <span>{copy.requiredAnnualTakeHome}</span>
                <strong className={local.inputMono}>{fmt(negResult.requiredAnnualTakeHome)}</strong>
              </div>
              <div className={local.metricLine}>
                <span>{copy.requiredGrossMonthly}</span>
                <strong className={local.inputMono}>
                  {negResult.requiredGrossMonthlySalary !== null
                    ? fmt(negResult.requiredGrossMonthlySalary)
                    : copy.netModeGrossUnknown}
                </strong>
              </div>
              <div className={local.metricLine}>
                <span>{copy.breakEvenMonths}</span>
                <strong className={local.inputMono}>
                  {negResult.breakEvenMonths !== null
                    ? `${negResult.breakEvenMonths.toFixed(1)} ${copy.monthsUnit}`
                    : negResult.canRecoverSwitchingCosts
                      ? copy.noSwitchingCost
                      : copy.cannotRecoverCosts}
                </strong>
              </div>
            </div>
          )}

          <p className={local.disclaimer}>{copy.negotiationDisclaimer}</p>
        </section>

        {/* What-If Scenario Simulator */}
        <section className={local.card} aria-label={copy.simulatorTitle}>
          <div className={local.cardHeader}>
            <h2 className={local.cardTitle}>{copy.simulatorTitle}</h2>
            <div className={local.controlRow}>
              <select
                className={local.select}
                style={{ width: "auto" }}
                value={safeSimIdx}
                onChange={(e) => {
                  const idx = Number(e.target.value);
                  setSimOfferIdx(idx);
                  const next = offers[idx];
                  if (next) {
                    setSimState((s) => ({
                      ...s,
                      officeDaysPerWeek: next.officeDaysPerWeek,
                      commuteMinutesPerDay: next.commuteMinutesPerDay,
                      workingHoursPerWeek: next.workingHoursPerWeek,
                    }));
                  }
                }}
              >
                {offers.map((o, i) => (
                  <option key={o.id} value={i}>
                    {o.companyName || `Offer ${String.fromCharCode(65 + i)}`}
                  </option>
                ))}
              </select>
              <button
                type="button"
                className={local.btnSmall}
                onClick={() =>
                  setSimState({
                    salaryRaisePct: 0,
                    bonusPayoutPct: 100,
                    officeDaysPerWeek: simOffer?.officeDaysPerWeek ?? 3,
                    commuteMinutesPerDay: simOffer?.commuteMinutesPerDay ?? 60,
                    monthlyExpensesDelta: 0,
                    workingHoursPerWeek: simOffer?.workingHoursPerWeek ?? 40,
                    annualGrowthPct: 5,
                    inflationPct: 3,
                    years: 3,
                  })
                }
              >
                <RotateCcw size={13} />
                {copy.resetLabel}
              </button>
            </div>
          </div>

          <div className={local.fieldGrid}>
            <label className={local.field}>
              <span>{copy.simSalaryRaise} ({simState.salaryRaisePct}%)</span>
              <input
                type="range"
                min={-20}
                max={50}
                value={simState.salaryRaisePct}
                onChange={(e) => setSimState((s) => ({ ...s, salaryRaisePct: Number(e.target.value) }))}
              />
            </label>
            <label className={local.field}>
              <span>{copy.simOfficeDays} ({simState.officeDaysPerWeek})</span>
              <input
                type="range"
                min={0}
                max={7}
                value={simState.officeDaysPerWeek}
                onChange={(e) => setSimState((s) => ({ ...s, officeDaysPerWeek: Number(e.target.value) }))}
              />
            </label>
            <label className={local.field}>
              <span>{copy.simAnnualGrowth} ({simState.annualGrowthPct}%)</span>
              <input
                type="range"
                min={0}
                max={20}
                value={simState.annualGrowthPct}
                onChange={(e) => setSimState((s) => ({ ...s, annualGrowthPct: Number(e.target.value) }))}
              />
            </label>
            <label className={local.field}>
              <span>{copy.simInflation} ({simState.inflationPct}%)</span>
              <input
                type="range"
                min={0}
                max={15}
                value={simState.inflationPct}
                onChange={(e) => setSimState((s) => ({ ...s, inflationPct: Number(e.target.value) }))}
              />
            </label>
          </div>

          <div className={local.controlRow}>
            {([1, 3, 5] as const).map((yr) => (
              <button
                key={yr}
                type="button"
                className={`${local.btnSmall} ${simState.years === yr ? local.btnActive : ""}`}
                onClick={() => setSimState((s) => ({ ...s, years: yr }))}
              >
                {yr} {copy.yearsUnit}
              </button>
            ))}
          </div>

          {simProjection && (
            <div style={{ display: "grid", gap: "8px", padding: "14px", borderRadius: "14px", background: "var(--surface-inset)", border: "1px solid var(--border)" }}>
              <div className={local.metricLine} style={{ borderTop: "none", paddingTop: 0 }}>
                <span>{copy.simMonthlyReal}</span>
                <strong className={local.inputMono}>{fmt(simProjection.simulatedMonthlyReal)}</strong>
              </div>
              <div className={local.metricLine}>
                <span>{copy.simNominalCumulative} ({simProjection.years}y)</span>
                <strong className={local.inputMono}>{fmt(simProjection.nominalCumulativeReal)}</strong>
              </div>
              <div className={local.metricLine}>
                <span>{copy.simInflationAdjusted} ({simProjection.years}y)</span>
                <strong className={local.inputMono}>{fmt(simProjection.inflationAdjustedCumulativeReal)}</strong>
              </div>
            </div>
          )}

          <p className={local.disclaimer}>{copy.simulatorDisclaimer}</p>
        </section>
      </div>

      {/* Job Offer Red Flags & Clarification Checklist */}
      <section className={local.card} aria-label={copy.redFlagsTitle}>
        <h2 className={local.cardTitle}>
          <AlertTriangle size={18} />
          {copy.redFlagsTitle}
        </h2>
        <div className={local.offersGrid}>
          {offers.map((offer, i) => {
            const flags = evaluateOfferRedFlags(offer);
            return (
              <div
                key={offer.id}
                style={{ padding: "14px", borderRadius: "14px", border: "1px solid var(--border)", background: "var(--surface-inset)", display: "grid", gap: "10px" }}
              >
                <strong style={{ fontSize: "13px" }}>
                  {offer.companyName || `Offer ${String.fromCharCode(65 + i)}`}
                </strong>
                {flags.length === 0 ? (
                  <div style={{ display: "flex", alignItems: "center", gap: "6px", fontSize: "12px", color: "var(--success)" }}>
                    <CheckCircle2 size={15} />
                    <span>{copy.noRedFlags}</span>
                  </div>
                ) : (
                  flags.map((flag) => {
                    const checked = Boolean(offer.clarifiedRedFlags[flag.id]);
                    const label = copy[flag.labelKey as keyof typeof copy] as string;
                    return (
                      <label
                        key={flag.id}
                        style={{ display: "flex", alignItems: "flex-start", gap: "8px", fontSize: "12px", cursor: "pointer", textDecoration: checked ? "line-through" : "none", opacity: checked ? 0.65 : 1 }}
                      >
                        <input
                          type="checkbox"
                          checked={checked}
                          onChange={(e) =>
                            onUpdateOffer({
                              ...offer,
                              clarifiedRedFlags: {
                                ...offer.clarifiedRedFlags,
                                [flag.id]: e.target.checked,
                              },
                            })
                          }
                        />
                        <span>{label}</span>
                      </label>
                    );
                  })
                )}
              </div>
            );
          })}
        </div>
      </section>
    </div>
  );
}
