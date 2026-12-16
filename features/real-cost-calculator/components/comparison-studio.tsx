"use client";

import React, { useMemo, useState } from "react";
import { ArrowUpRight, Copy, Plus, RefreshCw, Scale } from "lucide-react";
import { useI18n } from "@/lib/i18n/context";
import { ActionButton } from "@/components/ui/action-button";
import { Alert } from "@/components/ui/alert";
import { CurrencyTextField } from "@/components/ui/currency-text-field";
import { NumberInput } from "@/components/ui/number-input";
import { formatCurrency } from "../lib/currency";
import { calculateLinearBreakEven, calculateRealCost } from "../lib/tco-engine";
import type { CalculationResult, CostScenario, CurrencyCode } from "../lib/types";
import { BreakEvenChart } from "./cost-charts";
import { ProductIllustration } from "./product-illustration";
import styles from "../styles.module.css";

function defaultBreakEvenAmounts(currency: CurrencyCode) {
  if (currency === "IDR") return { fixedA: 4_500_000, varA: 8_000, varB: 35_000 };
  if (currency === "JPY") return { fixedA: 45_000, varA: 80, varB: 350 };
  return { fixedA: 300, varA: 1, varB: 5 };
}

export interface ComparisonStudioProps {
  scenarios: CostScenario[];
  activeScenario: CostScenario;
  activeResult: CalculationResult;
  onSelectScenarioForEdit: (scenarioId: string) => void;
  onDuplicateScenario: () => void;
  onAddBlankScenario: () => void;
  onNotify: (msg: string, variant?: "success" | "error" | "info") => void;
}

export function ComparisonStudio({
  scenarios,
  activeScenario,
  activeResult,
  onSelectScenarioForEdit,
  onDuplicateScenario,
  onAddBlankScenario,
  onNotify,
}: ComparisonStudioProps) {
  const { t } = useI18n();
  const c = t.realCostCalculator.comparison;
  const initialAmounts = defaultBreakEvenAmounts(activeScenario.currency);

  // Break-even inputs
  const [fixedA, setFixedA] = useState(initialAmounts.fixedA);
  const [varA, setVarA] = useState(initialAmounts.varA);
  const [fixedB, setFixedB] = useState(0);
  const [varB, setVarB] = useState(initialAmounts.varB);
  const [usesPerMonth, setUsesPerMonth] = useState(25);
  const [maxMonths, setMaxMonths] = useState(24);

  const breakEven = useMemo(
    () =>
      calculateLinearBreakEven({
        fixedCostA: fixedA,
        variablePerUseA: varA,
        fixedCostB: fixedB,
        variablePerUseB: varB,
        usesPerMonth,
        maxMonths,
        reasons: c.breakEvenReasons,
      }),
    [fixedA, varA, fixedB, varB, usesPerMonth, maxMonths, c.breakEvenReasons]
  );

  const compared = useMemo(
    () =>
      scenarios.slice(0, 3).map((s) => ({ scenario: s, result: calculateRealCost(s) })),
    [scenarios]
  );

  const lowestNetCost = useMemo(() => {
    const funded = compared.filter(
      ({ result }) => result.purchasePrice > 0 || result.netOwnershipCost > 0
    );
    if (funded.length < 2) return null;
    return Math.min(...funded.map(({ result }) => result.netOwnershipCost));
  }, [compared]);

  const handleSyncOptionA = () => {
    setFixedA(Math.max(0, activeScenario.purchasePrice - activeScenario.resaleValue));
    const perUseVar =
      activeResult.totalExpectedUses > 0
        ? Math.round(
            activeResult.totalAdditionalExpenses / activeResult.totalExpectedUses
          )
        : 0;
    setVarA(perUseVar);
    setMaxMonths(activeScenario.durationMonths);
    onNotify(c.syncedToast, "info");
  };

  return (
    <div className={styles.compareStack}>
      {/* Multi-Option Side-by-Side Scenario Comparison */}
      <section className={styles.panel} aria-label={c.compareAria}>
        <div className={styles.panelHeader}>
          <div>
            <h2 className={styles.panelTitle}>
              <Scale size={16} aria-hidden="true" />
              {c.compareTitle.replace("{count}", String(compared.length))}
            </h2>
            <p className={styles.panelSubtitle}>{c.compareSubtitle}</p>
          </div>
          <div className={styles.toolbarGroup}>
            <ActionButton
              size="sm"
              onClick={onDuplicateScenario}
              disabled={scenarios.length >= 3}
            >
              <Copy size={14} /> {c.duplicateBtn}
            </ActionButton>
            <ActionButton
              size="sm"
              onClick={onAddBlankScenario}
              disabled={scenarios.length >= 3}
            >
              <Plus size={14} /> {c.addBlankCompareBtn}
            </ActionButton>
          </div>
        </div>

        {/* Visual Option Cards */}
        <div className={styles.compareCardsGrid}>
          {compared.map(({ scenario, result }) => {
            const isLowest =
              lowestNetCost !== null && result.netOwnershipCost === lowestNetCost;
            const isActive = scenario.id === activeScenario.id;
            return (
              <div
                key={scenario.id}
                className={[
                  styles.compareOptionCard,
                  isLowest && styles.compareOptionWinner,
                ]
                  .filter(Boolean)
                  .join(" ")}
              >
                <div className={styles.compareOptionTop}>
                  <ProductIllustration category={scenario.category} size="sm" />
                  <div className={styles.compareOptionBadges}>
                    {isLowest ? (
                      <span className={styles.winnerPill}>{c.lowestNetBadge}</span>
                    ) : null}
                    {isActive ? (
                      <span className={styles.activeEditPill}>{c.activeBadge}</span>
                    ) : null}
                  </div>
                </div>

                <h3 className={styles.compareOptionTitle}>{scenario.name}</h3>
                <span className={styles.compareOptionCost}>
                  {formatCurrency(result.netOwnershipCost, scenario.currency)}
                </span>
                <span className={styles.compareOptionSub}>
                  {formatCurrency(result.monthlyEquivalent, scenario.currency)}
                  {c.perMonthSuffix} · {scenario.durationMonths}
                  {c.monthShort}
                </span>

                <ActionButton
                  size="sm"
                  variant={isActive ? "primary" : "secondary"}
                  onClick={() => onSelectScenarioForEdit(scenario.id)}
                >
                  {c.editScenarioBtn} <ArrowUpRight size={14} />
                </ActionButton>
              </div>
            );
          })}
        </div>

        {/* Accessible Responsive Data Table */}
        <div
          tabIndex={0}
          role="region"
          aria-label={c.compareAria}
          className={styles.tableWrapper}
        >
          <table className={styles.compareTable}>
            <thead>
              <tr>
                <th scope="col">{c.metricHeader}</th>
                {compared.map(({ scenario }) => (
                  <th key={scenario.id} scope="col">
                    {scenario.name} ({scenario.durationMonths}
                    {c.monthShort})
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              <tr>
                <th scope="row">{c.purchasePrice}</th>
                {compared.map(({ scenario, result }) => (
                  <td key={scenario.id} className={styles.tableMono}>
                    {formatCurrency(result.purchasePrice, scenario.currency)}
                  </td>
                ))}
              </tr>
              <tr>
                <th scope="row">{c.additionalExpenses}</th>
                {compared.map(({ scenario, result }) => (
                  <td key={scenario.id} className={styles.tableMono}>
                    +{formatCurrency(result.totalAdditionalExpenses, scenario.currency)}
                  </td>
                ))}
              </tr>
              <tr>
                <th scope="row">{c.resaleValue}</th>
                {compared.map(({ scenario, result }) => (
                  <td key={scenario.id} className={styles.tableMono}>
                    −{formatCurrency(result.resaleRecovery, scenario.currency)}
                  </td>
                ))}
              </tr>
              <tr className={styles.tableHighlightRow}>
                <th scope="row">{c.netOwnershipCost}</th>
                {compared.map(({ scenario, result }) => (
                  <td
                    key={scenario.id}
                    className={`${styles.tableMono} ${styles.tableStrong}`}
                  >
                    {formatCurrency(result.netOwnershipCost, scenario.currency)}
                  </td>
                ))}
              </tr>
              <tr>
                <th scope="row">{c.monthlyEquivalent}</th>
                {compared.map(({ scenario, result }) => (
                  <td key={scenario.id} className={styles.tableMono}>
                    {formatCurrency(result.monthlyEquivalent, scenario.currency)}
                    {c.perMonthSuffix}
                  </td>
                ))}
              </tr>
              <tr>
                <th scope="row">{c.costPerUse}</th>
                {compared.map(({ scenario, result }) => (
                  <td key={scenario.id} className={styles.tableMono}>
                    {result.costPerUse !== null
                      ? formatCurrency(result.costPerUse, scenario.currency)
                      : "-"}
                  </td>
                ))}
              </tr>
            </tbody>
          </table>
        </div>
      </section>

      {/* Break-Even Crossover Analyzer */}
      <section className={styles.panel} aria-label={c.breakEvenAria}>
        <div className={styles.panelHeader}>
          <div>
            <h2 className={styles.panelTitle}>
              <span className={styles.geoSquare} aria-hidden="true" />
              {c.breakEvenTitle}
            </h2>
            <p className={styles.panelSubtitle}>{c.breakEvenSubtitle}</p>
          </div>
          <ActionButton size="sm" onClick={handleSyncOptionA}>
            <RefreshCw size={14} /> {c.syncFromActiveBtn}
          </ActionButton>
        </div>

        <div className={styles.grid3}>
          <CurrencyTextField
            label={c.optAUpfront}
            currency={activeScenario.currency}
            prefixSymbol
            value={fixedA}
            onValueChange={setFixedA}
          />
          <CurrencyTextField
            label={c.optACostPerUse}
            currency={activeScenario.currency}
            prefixSymbol
            value={varA}
            onValueChange={setVarA}
          />
          <NumberInput
            label={c.usesPerMonth}
            min={1}
            value={usesPerMonth}
            onChange={(e) => setUsesPerMonth(Number(e.target.value) || 1)}
          />
          <CurrencyTextField
            label={c.optBUpfront}
            currency={activeScenario.currency}
            prefixSymbol
            value={fixedB}
            onValueChange={setFixedB}
          />
          <CurrencyTextField
            label={c.optBCostPerUse}
            currency={activeScenario.currency}
            prefixSymbol
            value={varB}
            onValueChange={setVarB}
          />
          <NumberInput
            label={c.analysisHorizon}
            min={1}
            value={maxMonths}
            onChange={(e) => setMaxMonths(Number(e.target.value) || 1)}
          />
        </div>

        <Alert variant={breakEven.exists ? "success" : "info"} size="sm">
          {breakEven.exists && breakEven.breakEvenUses !== null ? (
            <strong>
              {c.breakEvenSummary
                .replace("{uses}", String(breakEven.breakEvenUses))
                .replace("{months}", breakEven.breakEvenMonths?.toFixed(1) ?? "0.0")
                .replace("{perMonth}", String(usesPerMonth))}
            </strong>
          ) : (
            <span>{breakEven.reason}</span>
          )}
        </Alert>

        <BreakEvenChart breakEven={breakEven} currency={activeScenario.currency} />
      </section>
    </div>
  );
}
