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

const copyByLocale = {
  en: {
    compareAria: "Compare Purchase Options",
    compareTitle: (count: number) => `Compare Options (${count}/3)`,
    duplicateBtn: "Duplicate Active Option",
    metricHeader: "Metric",
    monthShort: "m",
    perMonthSuffix: "/mo",
    purchasePrice: "Purchase Price",
    netOwnershipCost: "Net Ownership Cost",
    monthlyEquivalent: "Monthly Equivalent",
    costPerUse: "Cost Per Use",
    breakEvenAria: "Break-Even Calculator",
    breakEvenTitle: "Break-Even Calculator (Option A vs Option B)",
    optAUpfront: "Option A Upfront / Fixed",
    optACostPerUse: "Option A Cost Per Use",
    usesPerMonth: "Uses Per Month",
    optBUpfront: "Option B Upfront / Fixed",
    optBCostPerUse: "Option B Cost Per Use",
    analysisHorizon: "Analysis Horizon (Months)",
    breakEvenSummary: (uses: number, months: string, perMonth: number) =>
      `Break-even point: ${uses} uses (${months} months at ${perMonth} uses/mo).`,
    shareCardAria: "Shareable Real Cost Card",
    shareCardTitle: "Shareable Real Cost Card (PNG)",
    cardHeadline: "Card Headline",
    defaultCardTitle: "Beyond the Price Tag",
    aspectRatio: "Aspect Ratio",
    cardTheme: "Card Theme",
    lightTheme: "Light Geometric",
    darkTheme: "Dark Geometric",
    includeWorkHours: "Include work hours (hidden by default for privacy)",
    includeAttribution: "Include Ramupod link",
    downloadSuccess: "Shareable Real Cost PNG card downloaded.",
    downloadBtn: "Download PNG Card",
  },
  id: {
    compareAria: "Bandingkan Opsi Pembelian",
    compareTitle: (count: number) => `Bandingkan Opsi (${count}/3)`,
    duplicateBtn: "Duplikasi Opsi Aktif",
    metricHeader: "Metrik",
    monthShort: " bln",
    perMonthSuffix: "/bln",
    purchasePrice: "Harga Beli",
    netOwnershipCost: "Biaya Kepemilikan Bersih",
    monthlyEquivalent: "Rata-rata per Bulan",
    costPerUse: "Biaya per Pemakaian",
    breakEvenAria: "Kalkulator Titik Impas",
    breakEvenTitle: "Kalkulator Titik Impas (Opsi A vs Opsi B)",
    optAUpfront: "Biaya Awal / Tetap Opsi A",
    optACostPerUse: "Biaya per Pakai Opsi A",
    usesPerMonth: "Pemakaian per Bulan",
    optBUpfront: "Biaya Awal / Tetap Opsi B",
    optBCostPerUse: "Biaya per Pakai Opsi B",
    analysisHorizon: "Rentang Analisis (Bulan)",
    breakEvenSummary: (uses: number, months: string, perMonth: number) =>
      `Titik impas: ${uses} kali pakai (${months} bulan dengan ${perMonth} kali/bln).`,
    shareCardAria: "Kartu Biaya Nyata yang Dapat Dibagikan",
    shareCardTitle: "Kartu Biaya Nyata (PNG)",
    cardHeadline: "Judul Kartu",
    defaultCardTitle: "Di Balik Label Harga",
    aspectRatio: "Rasio Aspek",
    cardTheme: "Tema Kartu",
    lightTheme: "Geometris Terang",
    darkTheme: "Geometris Gelap",
    includeWorkHours: "Sertakan jam kerja (disembunyikan secara default demi privasi)",
    includeAttribution: "Sertakan tautan Ramupod",
    downloadSuccess: "Kartu PNG Biaya Nyata berhasil diunduh.",
    downloadBtn: "Unduh Kartu PNG",
  },
} as const;

export function ComparisonStudio({
  scenarios,
  activeScenario,
  activeResult,
  onDuplicateScenario,
  onNotify,
}: ComparisonStudioProps) {
  const { locale } = useI18n();
  const copy = copyByLocale[locale];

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
  const [cardTitle, setCardTitle] = useState<string>(copyByLocale[locale].defaultCardTitle);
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
      <section className={styles.panel} aria-label={copy.compareAria}>
        <div className={styles.panelHeader}>
          <h2 className={styles.panelTitle}>
            <Scale size={16} /> {copy.compareTitle(compared.length)}
          </h2>
          <ActionButton size="sm" onClick={onDuplicateScenario} disabled={scenarios.length >= 3}>
            <Copy size={14} /> {copy.duplicateBtn}
          </ActionButton>
        </div>

        <div style={{ overflowX: "auto" }}>
          <table style={{ width: "100%", borderCollapse: "collapse", fontSize: "13px" }}>
            <thead>
              <tr style={{ borderBottom: "1px solid var(--border)", textAlign: "left" }}>
                <th style={{ padding: "8px" }}>{copy.metricHeader}</th>
                {compared.map(({ scenario }) => (
                  <th key={scenario.id} style={{ padding: "8px" }}>
                    {scenario.name} ({scenario.durationMonths}
                    {copy.monthShort})
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              <tr style={{ borderBottom: "1px solid var(--border)" }}>
                <td style={{ padding: "8px", color: "var(--muted)" }}>{copy.purchasePrice}</td>
                {compared.map(({ scenario, result }) => (
                  <td key={scenario.id} style={{ padding: "8px", fontWeight: 700 }}>
                    {formatCurrency(result.purchasePrice, scenario.currency)}
                  </td>
                ))}
              </tr>
              <tr style={{ borderBottom: "1px solid var(--border)" }}>
                <td style={{ padding: "8px", color: "var(--muted)" }}>{copy.netOwnershipCost}</td>
                {compared.map(({ scenario, result }) => (
                  <td key={scenario.id} style={{ padding: "8px", fontWeight: 800 }}>
                    {formatCurrency(result.netOwnershipCost, scenario.currency)}
                  </td>
                ))}
              </tr>
              <tr style={{ borderBottom: "1px solid var(--border)" }}>
                <td style={{ padding: "8px", color: "var(--muted)" }}>{copy.monthlyEquivalent}</td>
                {compared.map(({ scenario, result }) => (
                  <td key={scenario.id} style={{ padding: "8px" }}>
                    {formatCurrency(result.monthlyEquivalent, scenario.currency)}
                    {copy.perMonthSuffix}
                  </td>
                ))}
              </tr>
              <tr>
                <td style={{ padding: "8px", color: "var(--muted)" }}>{copy.costPerUse}</td>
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
      <section className={styles.panel} aria-label={copy.breakEvenAria}>
        <div className={styles.panelHeader}>
          <h2 className={styles.panelTitle}>
            <span className={styles.geoSquare} aria-hidden="true" />
            {copy.breakEvenTitle}
          </h2>
        </div>

        <div className={styles.grid3}>
          <div className={styles.field}>
            <label className={styles.label}>{copy.optAUpfront}</label>
            <NumberInput
              className={styles.input}
              value={fixedA}
              onChange={(e) => setFixedA(Number(e.target.value) || 0)}
            />
          </div>
          <div className={styles.field}>
            <label className={styles.label}>{copy.optACostPerUse}</label>
            <NumberInput
              className={styles.input}
              value={varA}
              onChange={(e) => setVarA(Number(e.target.value) || 0)}
            />
          </div>
          <div className={styles.field}>
            <label className={styles.label}>{copy.usesPerMonth}</label>
            <NumberInput
              className={styles.input}
              min={1}
              value={usesPerMonth}
              onChange={(e) => setUsesPerMonth(Number(e.target.value) || 1)}
            />
          </div>
          <div className={styles.field}>
            <label className={styles.label}>{copy.optBUpfront}</label>
            <NumberInput
              className={styles.input}
              value={fixedB}
              onChange={(e) => setFixedB(Number(e.target.value) || 0)}
            />
          </div>
          <div className={styles.field}>
            <label className={styles.label}>{copy.optBCostPerUse}</label>
            <NumberInput
              className={styles.input}
              value={varB}
              onChange={(e) => setVarB(Number(e.target.value) || 0)}
            />
          </div>
          <div className={styles.field}>
            <label className={styles.label}>{copy.analysisHorizon}</label>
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
              {copy.breakEvenSummary(
                breakEven.breakEvenUses,
                breakEven.breakEvenMonths?.toFixed(1) ?? "0.0",
                usesPerMonth
              )}
            </strong>
          ) : (
            <span>{breakEven.reason}</span>
          )}
        </div>

        <BreakEvenChart breakEven={breakEven} currency={activeScenario.currency} />
      </section>

      {/* Shareable Real Cost Card */}
      <section className={styles.panel} aria-label={copy.shareCardAria}>
        <div className={styles.panelHeader}>
          <h2 className={styles.panelTitle}>
            <Sparkles size={16} /> {copy.shareCardTitle}
          </h2>
        </div>

        <div className={styles.grid3}>
          <div className={styles.field}>
            <label className={styles.label}>{copy.cardHeadline}</label>
            <input
              type="text"
              className={styles.input}
              value={cardTitle}
              onChange={(e) => setCardTitle(e.target.value)}
            />
          </div>
          <CustomSelect
            label={copy.aspectRatio}
            layout="stacked"
            value={cardPreset}
            onChange={(v) => setCardPreset(v as ShareCardPreset)}
            options={Object.entries(SHARE_CARD_DIMENSIONS).map(([id, spec]) => ({
              value: id,
              label: spec.label,
            }))}
          />
          <CustomSelect
            label={copy.cardTheme}
            layout="stacked"
            value={cardTheme}
            onChange={(v) => setCardTheme(v as "light" | "dark")}
            options={[
              { value: "light", label: copy.lightTheme },
              { value: "dark", label: copy.darkTheme },
            ]}
          />
        </div>

        <div className={styles.toolbarGroup}>
          <label className={styles.checkboxLabel}>
            <Checkbox
              checked={includeWorkHours}
              onChange={(e) => setIncludeWorkHours(e.target.checked)}
            />
            <span>{copy.includeWorkHours}</span>
          </label>
          <label className={styles.checkboxLabel}>
            <Checkbox
              checked={includeAttribution}
              onChange={(e) => setIncludeAttribution(e.target.checked)}
            />
            <span>{copy.includeAttribution}</span>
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
              onNotify(copy.downloadSuccess, "success");
            }}
          >
            <Download size={15} /> {copy.downloadBtn}
          </ActionButton>
        </div>
      </section>
    </div>
  );
}
