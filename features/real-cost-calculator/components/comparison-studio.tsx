"use client";

import React, { useMemo, useState } from "react";
import { Copy, Download, Scale, Sparkles } from "lucide-react";
import { useI18n } from "@/lib/i18n/context";
import { formatCurrency } from "../lib/currency";
import { exportShareCardPngBlob, SHARE_CARD_DIMENSIONS, type ShareCardPreset } from "../lib/export";
import { calculateLinearBreakEven, calculateRealCost } from "../lib/tco-engine";
import type { CalculationResult, CostScenario } from "../lib/types";
import { downloadBlob } from "@/lib/browser/download";
import { CustomSelect } from "@/components/ui/custom-select";
import { NumberInput } from "@/components/ui/number-input";
import { Checkbox } from "@/components/ui/checkbox";
import { ActionButton } from "@/components/ui/action-button";
import { BreakEvenChart } from "./cost-charts";
import styles from "../styles.module.css";

interface ComparisonStudioProps {
  scenarios: CostScenario[];
  activeScenario: CostScenario;
  activeResult: CalculationResult;
  onDuplicateScenario: () => void;
  onNotify: (msg: string, variant?: "success" | "error" | "info") => void;
}

export function ComparisonStudio({
  scenarios,
  activeScenario,
  activeResult,
  onDuplicateScenario,
  onNotify,
}: ComparisonStudioProps) {
  const { t } = useI18n();
  const c = t.realCostCalculator.comparison;

  // Break-even inputs
  const [fixedA, setFixedA] = useState(4_500_000);
  const [varA, setVarA] = useState(8_000);
  const [fixedB, setFixedB] = useState(0);
  const [varB, setVarB] = useState(35_000);
  const [usesPerMonth, setUsesPerMonth] = useState(25);
  const [maxMonths, setMaxMonths] = useState(24);

  // Share Card state
  const [cardPreset, setCardPreset] = useState<ShareCardPreset>("1:1");
  const [cardTheme, setCardTheme] = useState<"light" | "dark">("light");
  const [cardTitle, setCardTitle] = useState<string>(c.defaultCardTitle);
  const [includeWorkHours, setIncludeWorkHours] = useState(false);
  const [includeAttribution, setIncludeAttribution] = useState(true);

  const breakEven = useMemo(
    () =>
      calculateLinearBreakEven({
        fixedCostA: fixedA,
        variablePerUseA: varA,
        fixedCostB: fixedB,
        variablePerUseB: varB,
        usesPerMonth,
        maxMonths,
      }),
    [fixedA, varA, fixedB, varB, usesPerMonth, maxMonths]
  );

  const compared = useMemo(
    () => scenarios.slice(0, 3).map((s) => ({ scenario: s, result: calculateRealCost(s) })),
    [scenarios]
  );

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: "18px" }}>
      {/* Multi-Option Comparison */}
      <section className={styles.panel} aria-label={c.compareAria}>
        <div className={styles.panelHeader}>
          <h2 className={styles.panelTitle}>
            <Scale size={16} /> {c.compareTitle.replace("{count}", String(compared.length))}
          </h2>
          <ActionButton size="sm" onClick={onDuplicateScenario} disabled={scenarios.length >= 3}>
            <Copy size={14} /> {c.duplicateBtn}
          </ActionButton>
        </div>

        <div style={{ overflowX: "auto" }}>
          <table style={{ width: "100%", borderCollapse: "collapse", fontSize: "13px" }}>
            <thead>
              <tr style={{ borderBottom: "1px solid var(--border)", textAlign: "left" }}>
                <th style={{ padding: "8px" }}>{c.metricHeader}</th>
                {compared.map(({ scenario }) => (
                  <th key={scenario.id} style={{ padding: "8px" }}>
                    {scenario.name} ({scenario.durationMonths}
                    {c.monthShort})
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              <tr style={{ borderBottom: "1px solid var(--border)" }}>
                <td style={{ padding: "8px", color: "var(--muted)" }}>{c.purchasePrice}</td>
                {compared.map(({ scenario, result }) => (
                  <td key={scenario.id} style={{ padding: "8px", fontWeight: 700 }}>
                    {formatCurrency(result.purchasePrice, scenario.currency)}
                  </td>
                ))}
              </tr>
              <tr style={{ borderBottom: "1px solid var(--border)" }}>
                <td style={{ padding: "8px", color: "var(--muted)" }}>{c.netOwnershipCost}</td>
                {compared.map(({ scenario, result }) => (
                  <td key={scenario.id} style={{ padding: "8px", fontWeight: 800 }}>
                    {formatCurrency(result.netOwnershipCost, scenario.currency)}
                  </td>
                ))}
              </tr>
              <tr style={{ borderBottom: "1px solid var(--border)" }}>
                <td style={{ padding: "8px", color: "var(--muted)" }}>{c.monthlyEquivalent}</td>
                {compared.map(({ scenario, result }) => (
                  <td key={scenario.id} style={{ padding: "8px" }}>
                    {formatCurrency(result.monthlyEquivalent, scenario.currency)}
                    {c.perMonthSuffix}
                  </td>
                ))}
              </tr>
              <tr>
                <td style={{ padding: "8px", color: "var(--muted)" }}>{c.costPerUse}</td>
                {compared.map(({ scenario, result }) => (
                  <td key={scenario.id} style={{ padding: "8px" }}>
                    {result.costPerUse !== null
                      ? formatCurrency(result.costPerUse, scenario.currency)
                      : "—"}
                  </td>
                ))}
              </tr>
            </tbody>
          </table>
        </div>
      </section>

      {/* Break-Even Calculator */}
      <section className={styles.panel} aria-label={c.breakEvenAria}>
        <div className={styles.panelHeader}>
          <h2 className={styles.panelTitle}>
            <span className={styles.geoSquare} aria-hidden="true" />
            {c.breakEvenTitle}
          </h2>
        </div>

        <div className={styles.grid3}>
          <div className={styles.field}>
            <label className={styles.label}>{c.optAUpfront}</label>
            <NumberInput
              className={styles.input}
              value={fixedA}
              onChange={(e) => setFixedA(Number(e.target.value) || 0)}
            />
          </div>
          <div className={styles.field}>
            <label className={styles.label}>{c.optACostPerUse}</label>
            <NumberInput
              className={styles.input}
              value={varA}
              onChange={(e) => setVarA(Number(e.target.value) || 0)}
            />
          </div>
          <div className={styles.field}>
            <label className={styles.label}>{c.usesPerMonth}</label>
            <NumberInput
              className={styles.input}
              min={1}
              value={usesPerMonth}
              onChange={(e) => setUsesPerMonth(Number(e.target.value) || 1)}
            />
          </div>
          <div className={styles.field}>
            <label className={styles.label}>{c.optBUpfront}</label>
            <NumberInput
              className={styles.input}
              value={fixedB}
              onChange={(e) => setFixedB(Number(e.target.value) || 0)}
            />
          </div>
          <div className={styles.field}>
            <label className={styles.label}>{c.optBCostPerUse}</label>
            <NumberInput
              className={styles.input}
              value={varB}
              onChange={(e) => setVarB(Number(e.target.value) || 0)}
            />
          </div>
          <div className={styles.field}>
            <label className={styles.label}>{c.analysisHorizon}</label>
            <NumberInput
              className={styles.input}
              min={1}
              value={maxMonths}
              onChange={(e) => setMaxMonths(Number(e.target.value) || 1)}
            />
          </div>
        </div>

        <div className={styles.insightItem}>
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
        </div>

        <BreakEvenChart breakEven={breakEven} currency={activeScenario.currency} />
      </section>

      {/* Shareable Real Cost Card */}
      <section className={styles.panel} aria-label={c.shareCardAria}>
        <div className={styles.panelHeader}>
          <h2 className={styles.panelTitle}>
            <Sparkles size={16} /> {c.shareCardTitle}
          </h2>
        </div>

        <div className={styles.grid3}>
          <div className={styles.field}>
            <label className={styles.label}>{c.cardHeadline}</label>
            <input
              type="text"
              className={styles.input}
              value={cardTitle}
              onChange={(e) => setCardTitle(e.target.value)}
            />
          </div>
          <CustomSelect
            label={c.aspectRatio}
            layout="stacked"
            value={cardPreset}
            onChange={(v) => setCardPreset(v as ShareCardPreset)}
            options={Object.entries(SHARE_CARD_DIMENSIONS).map(([id, spec]) => ({
              value: id,
              label: spec.label,
            }))}
          />
          <CustomSelect
            label={c.cardTheme}
            layout="stacked"
            value={cardTheme}
            onChange={(v) => setCardTheme(v as "light" | "dark")}
            options={[
              { value: "light", label: c.lightTheme },
              { value: "dark", label: c.darkTheme },
            ]}
          />
        </div>

        <div className={styles.toolbarGroup}>
          <label className={styles.checkboxLabel}>
            <Checkbox
              checked={includeWorkHours}
              onChange={(e) => setIncludeWorkHours(e.target.checked)}
            />
            <span>{c.includeWorkHours}</span>
          </label>
          <label className={styles.checkboxLabel}>
            <Checkbox
              checked={includeAttribution}
              onChange={(e) => setIncludeAttribution(e.target.checked)}
            />
            <span>{c.includeAttribution}</span>
          </label>
        </div>

        <div>
          <ActionButton
            variant="primary"
            onClick={async () => {
              const blob = await exportShareCardPngBlob(activeScenario, activeResult, {
                preset: cardPreset,
                theme: cardTheme,
                cardTitle,
                includeWorkHours,
                includeAttribution,
              });
              downloadBlob(blob, `real-cost-${cardPreset}.png`);
              onNotify(c.downloadSuccess, "success");
            }}
          >
            <Download size={15} /> {c.downloadBtn}
          </ActionButton>
        </div>
      </section>
    </div>
  );
}
