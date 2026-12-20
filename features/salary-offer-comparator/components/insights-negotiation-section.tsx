"use client";

import { useState } from "react";
import {
  AlertTriangle,
  Calculator,
  CheckCircle2,
  Lightbulb,
  RotateCcw,
} from "lucide-react";
import { ActionButton } from "@/components/ui/action-button";
import { Checkbox } from "@/components/ui/checkbox";
import { CustomSelect } from "@/components/ui/custom-select";
import { RangeInput } from "@/components/ui/range-input";
import { SegmentedTabs } from "@/components/ui/segmented-tabs";
import { TextField } from "@/components/ui/text-field";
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
      ? (refMetrics?.realMonthlyIncome ?? 0)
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
                <Lightbulb size={16} style={{ flexShrink: 0, marginTop: "2px" }} />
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
            <CustomSelect
              variant="basic"
              layout="stacked"
              label={copy.referenceOffer}
              value={String(safeRefIdx)}
              onChange={(val) => setRefOfferIdx(Number(val))}
              options={offers.map((o, i) => ({
                value: String(i),
                label: o.companyName || `Offer ${String.fromCharCode(65 + i)}`,
              }))}
            />
            <CustomSelect
              variant="basic"
              layout="stacked"
              label={copy.targetOffer}
              value={String(safeTargetIdx)}
              onChange={(val) => setTargetOfferIdx(Number(val))}
              options={offers.map((o, i) => ({
                value: String(i),
                label: o.companyName || `Offer ${String.fromCharCode(65 + i)}`,
              }))}
            />
          </div>

          <div className={local.fieldGrid}>
            <CustomSelect
              variant="basic"
              layout="stacked"
              label={copy.goalModeLabel}
              value={goalMode}
              onChange={(val) => setGoalMode(val as "match" | "pct" | "custom")}
              options={[
                { value: "match", label: copy.goalMatchRef },
                { value: "pct", label: copy.goalPctIncrease },
                { value: "custom", label: copy.goalCustomMonthly },
              ]}
            />
            {goalMode === "pct" ? (
              <TextField
                variant="basic"
                mono
                type="number"
                label={`${copy.desiredPctLabel} (%)`}
                value={desiredPctIncrease}
                onChange={(e) => setDesiredPctIncrease(Number(e.target.value) || 0)}
              />
            ) : goalMode === "custom" ? (
              <TextField
                variant="basic"
                mono
                type="number"
                min={0}
                label={copy.desiredMonthlyReal}
                value={customMonthlyTarget || ""}
                onChange={(e) =>
                  setCustomMonthlyTarget(Math.max(0, Number(e.target.value) || 0))
                }
              />
            ) : (
              <div />
            )}
          </div>

          {negResult && (
            <div
              style={{
                display: "grid",
                gap: "8px",
                padding: "14px",
                borderRadius: "14px",
                background: "var(--surface-inset)",
                border: "1px solid var(--border)",
              }}
            >
              <div
                className={local.metricLine}
                style={{ borderTop: "none", paddingTop: 0 }}
              >
                <span>{copy.targetMonthlyRealLabel}</span>
                <strong className={local.inputMono}>
                  {fmt(negResult.targetMonthlyReal)}
                </strong>
              </div>
              <div className={local.metricLine}>
                <span>{copy.requiredAnnualTakeHome}</span>
                <strong className={local.inputMono}>
                  {fmt(negResult.requiredAnnualTakeHome)}
                </strong>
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
              <CustomSelect
                variant="basic"
                ariaLabel={copy.simulatorTitle}
                value={String(safeSimIdx)}
                onChange={(val) => {
                  const idx = Number(val);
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
                options={offers.map((o, i) => ({
                  value: String(i),
                  label: o.companyName || `Offer ${String.fromCharCode(65 + i)}`,
                }))}
              />
              <ActionButton
                type="button"
                size="sm"
                variant="secondary"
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
              </ActionButton>
            </div>
          </div>

          <div className={local.fieldGrid}>
            <label className={local.field}>
              <span>
                {copy.simSalaryRaise} ({simState.salaryRaisePct}%)
              </span>
              <RangeInput
                min={-20}
                max={50}
                value={simState.salaryRaisePct}
                onChange={(e) =>
                  setSimState((s) => ({ ...s, salaryRaisePct: Number(e.target.value) }))
                }
              />
            </label>
            <label className={local.field}>
              <span>
                {copy.simOfficeDays} ({simState.officeDaysPerWeek})
              </span>
              <RangeInput
                min={0}
                max={7}
                value={simState.officeDaysPerWeek}
                onChange={(e) =>
                  setSimState((s) => ({
                    ...s,
                    officeDaysPerWeek: Number(e.target.value),
                  }))
                }
              />
            </label>
            <label className={local.field}>
              <span>
                {copy.simAnnualGrowth} ({simState.annualGrowthPct}%)
              </span>
              <RangeInput
                min={0}
                max={20}
                value={simState.annualGrowthPct}
                onChange={(e) =>
                  setSimState((s) => ({ ...s, annualGrowthPct: Number(e.target.value) }))
                }
              />
            </label>
            <label className={local.field}>
              <span>
                {copy.simInflation} ({simState.inflationPct}%)
              </span>
              <RangeInput
                min={0}
                max={15}
                value={simState.inflationPct}
                onChange={(e) =>
                  setSimState((s) => ({ ...s, inflationPct: Number(e.target.value) }))
                }
              />
            </label>
          </div>

          <div className={local.controlRow}>
            <SegmentedTabs
              size="sm"
              ariaLabel={copy.simulatorTitle}
              value={String(simState.years)}
              onChange={(val) =>
                setSimState((s) => ({ ...s, years: Number(val) as 1 | 3 | 5 }))
              }
              options={([1, 3, 5] as const).map((yr) => ({
                value: String(yr),
                label: `${yr} ${copy.yearsUnit}`,
              }))}
            />
          </div>

          {simProjection && (
            <div
              style={{
                display: "grid",
                gap: "8px",
                padding: "14px",
                borderRadius: "14px",
                background: "var(--surface-inset)",
                border: "1px solid var(--border)",
              }}
            >
              <div
                className={local.metricLine}
                style={{ borderTop: "none", paddingTop: 0 }}
              >
                <span>{copy.simMonthlyReal}</span>
                <strong className={local.inputMono}>
                  {fmt(simProjection.simulatedMonthlyReal)}
                </strong>
              </div>
              <div className={local.metricLine}>
                <span>
                  {copy.simNominalCumulative} ({simProjection.years}y)
                </span>
                <strong className={local.inputMono}>
                  {fmt(simProjection.nominalCumulativeReal)}
                </strong>
              </div>
              <div className={local.metricLine}>
                <span>
                  {copy.simInflationAdjusted} ({simProjection.years}y)
                </span>
                <strong className={local.inputMono}>
                  {fmt(simProjection.inflationAdjustedCumulativeReal)}
                </strong>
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
                style={{
                  padding: "14px",
                  borderRadius: "14px",
                  border: "1px solid var(--border)",
                  background: "var(--surface-inset)",
                  display: "grid",
                  gap: "10px",
                }}
              >
                <strong style={{ fontSize: "13px" }}>
                  {offer.companyName || `Offer ${String.fromCharCode(65 + i)}`}
                </strong>
                {flags.length === 0 ? (
                  <div
                    style={{
                      display: "flex",
                      alignItems: "center",
                      gap: "6px",
                      fontSize: "12px",
                      color: "var(--success)",
                    }}
                  >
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
                        style={{
                          display: "flex",
                          alignItems: "flex-start",
                          gap: "8px",
                          fontSize: "12px",
                          cursor: "pointer",
                          textDecoration: checked ? "line-through" : "none",
                          opacity: checked ? 0.65 : 1,
                        }}
                      >
                        <Checkbox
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
