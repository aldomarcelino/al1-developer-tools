"use client";

import React, { useMemo, useState } from "react";
import {
  ArrowDown,
  Clock,
  CreditCard,
  Fuel,
  ListPlus,
  Plus,
  ShieldCheck,
  Trash2,
  Zap,
} from "lucide-react";
import { useI18n } from "@/lib/i18n/context";
import { ActionButton } from "@/components/ui/action-button";
import { Alert } from "@/components/ui/alert";
import { Checkbox } from "@/components/ui/checkbox";
import { CurrencyTextField } from "@/components/ui/currency-text-field";
import { CustomSelect } from "@/components/ui/custom-select";
import { InlineTitleInput } from "@/components/ui/inline-title-input";
import { NumberInput } from "@/components/ui/number-input";
import { RangeInput } from "@/components/ui/range-input";
import { TextField } from "@/components/ui/text-field";
import { formatCurrency } from "../lib/currency";
import { CATEGORY_PRESETS, createScenarioId } from "../lib/presets";
import { calculateFinancingSummary } from "../lib/tco-engine";
import type {
  CalculationResult,
  CostFrequency,
  CostItem,
  CostItemCategory,
  CostScenario,
  IncomeFrequency,
  InterestMethod,
  ProductCategoryId,
  UsageFrequencyUnit,
} from "../lib/types";
import { CostBreakdownChart, CumulativeTimelineChart } from "./cost-charts";
import { ProductIllustration } from "./product-illustration";
import styles from "../styles.module.css";

export interface ItemCostEditorProps {
  scenario: CostScenario;
  result: CalculationResult;
  onUpdateScenario: (updater: (prev: CostScenario) => CostScenario) => void;
}

const YEAR_PRESETS = [1, 2, 3, 4, 5, 10] as const;

function inferSuggestedItemDefaults(label: string): {
  category: CostItemCategory;
  frequency: CostFrequency;
} {
  const lower = label.toLowerCase();
  if (
    lower.includes("case") ||
    lower.includes("casing") ||
    lower.includes("anti gores") ||
    lower.includes("charger") ||
    lower.includes("aksesori") ||
    lower.includes("install") ||
    lower.includes("pasang") ||
    lower.includes("setup")
  ) {
    return { category: "accessories", frequency: "one-time" };
  }
  if (
    lower.includes("battery") ||
    lower.includes("baterai") ||
    lower.includes("repair") ||
    lower.includes("perbaikan") ||
    lower.includes("servis") ||
    lower.includes("upgrade")
  ) {
    return { category: "maintenance", frequency: "one-time" };
  }
  if (
    lower.includes("tax") ||
    lower.includes("pajak") ||
    lower.includes("registr") ||
    lower.includes("insurance") ||
    lower.includes("asuransi") ||
    lower.includes("biaya awal")
  ) {
    return { category: "one-time", frequency: "annual" };
  }
  if (
    lower.includes("software") ||
    lower.includes("aplikasi") ||
    lower.includes("licen") ||
    lower.includes("lisensi") ||
    lower.includes("langganan") ||
    lower.includes("add-on") ||
    lower.includes("paket tambahan") ||
    lower.includes("billing")
  ) {
    return { category: "subscription", frequency: "monthly" };
  }
  if (
    lower.includes("electric") ||
    lower.includes("listrik") ||
    lower.includes("water") ||
    lower.includes("air")
  ) {
    return { category: "energy", frequency: "monthly" };
  }
  if (
    lower.includes("bean") ||
    lower.includes("kopi") ||
    lower.includes("milk") ||
    lower.includes("susu") ||
    lower.includes("filter") ||
    lower.includes("ink") ||
    lower.includes("tinta") ||
    lower.includes("paper") ||
    lower.includes("kertas") ||
    lower.includes("fuel") ||
    lower.includes("bensin") ||
    lower.includes("parking") ||
    lower.includes("parkir") ||
    lower.includes("laundry") ||
    lower.includes("consumable") ||
    lower.includes("bahan habis pakai")
  ) {
    return { category: "consumables", frequency: "monthly" };
  }
  return { category: "maintenance", frequency: "annual" };
}

export function ItemCostEditor({
  scenario,
  result,
  onUpdateScenario,
}: ItemCostEditorProps) {
  const { t } = useI18n();
  const w = t.realCostCalculator.workspace;
  const e = t.realCostCalculator.editor;
  const s = t.realCostCalculator.secondary;
  const cmp = t.realCostCalculator.comparison;

  const [incomeOpen, setIncomeOpen] = useState(scenario.income.takeHomeIncome > 0);

  const cur = scenario.currency;
  const yearsText = (scenario.durationMonths / 12).toFixed(1);

  const activeCategoryMeta = useMemo(
    () => CATEGORY_PRESETS.find((p) => p.id === scenario.category) ?? CATEGORY_PRESETS[0],
    [scenario.category]
  );

  const localizedSuggestions = useMemo(() => {
    const map = w.suggestedFields as Record<string, string[]> | undefined;
    return map?.[scenario.category] ?? activeCategoryMeta.suggestedFields;
  }, [w.suggestedFields, scenario.category, activeCategoryMeta.suggestedFields]);

  const financingSummary = useMemo(
    () => calculateFinancingSummary(scenario.purchasePrice, scenario.financing),
    [scenario.purchasePrice, scenario.financing]
  );

  const handleAddCostItem = (presetName?: string) => {
    const defaults = presetName
      ? inferSuggestedItemDefaults(presetName)
      : {
          category: "maintenance" as CostItemCategory,
          frequency: "annual" as CostFrequency,
        };
    const newItem: CostItem = {
      id: createScenarioId("ci"),
      name: presetName ?? w.defaultItemName,
      category: defaults.category,
      amount: 0,
      frequency: defaults.frequency,
      startMonth: 1,
    };
    onUpdateScenario((prev) => ({
      ...prev,
      costItems: [...prev.costItems, newItem],
    }));
  };

  const deltaText =
    result.purchasePrice <= 0
      ? e.deltaEqual
      : result.additionalNetCost > 0
        ? e.deltaAbove
            .replace("{pct}", result.additionalCostPercent.toFixed(1))
            .replace("{amount}", `+${formatCurrency(result.additionalNetCost, cur)}`)
        : result.additionalNetCost < 0
          ? e.deltaBelow
              .replace("{pct}", result.additionalCostPercent.toFixed(1))
              .replace("{amount}", formatCurrency(result.additionalNetCost, cur))
          : e.deltaEqual;

  const categoryLabel =
    (w.categoryLabels as Record<string, string>)[scenario.category] ??
    activeCategoryMeta.label;

  const energyActive = scenario.energy.enabled || scenario.opportunity.enabled;
  const incomeActive = incomeOpen || scenario.income.takeHomeIncome > 0;

  return (
    <div className={styles.mainGrid}>
      {/* LEFT COLUMN: Compact Controls & Form */}
      <div className={styles.leftColumnStack}>
        {/* STEP 1: Item Identity, Core Pricing & Usage */}
        <section className={styles.panel} aria-label={w.inputsAria}>
          <div className={styles.panelHeader}>
            <h2 className={styles.panelTitle}>
              <span className={styles.stepBadge} aria-hidden="true">
                1
              </span>
              {e.corePricingTitle}
            </h2>
            <span className={styles.privacyMicroPill}>
              <ShieldCheck size={12} aria-hidden="true" />
              {w.localOnly}
            </span>
          </div>

          <div className={styles.identityInputRow}>
            <ProductIllustration category={scenario.category} size="sm" />
            <div className={styles.identityInputFields}>
              <InlineTitleInput
                size="md"
                aria-label={e.titleAria}
                placeholder={e.titlePlaceholder}
                value={scenario.name}
                onChange={(ev) =>
                  onUpdateScenario((prev) => ({ ...prev, name: ev.target.value }))
                }
                className={styles.heroTitleInput}
              />
              <CustomSelect
                ariaLabel={w.productCategory}
                value={scenario.category}
                onChange={(v) =>
                  onUpdateScenario((prev) => ({
                    ...prev,
                    category: v as ProductCategoryId,
                  }))
                }
                options={CATEGORY_PRESETS.map((p) => ({
                  value: p.id,
                  label: (w.categoryLabels as Record<string, string>)[p.id] ?? p.label,
                }))}
              />
            </div>
          </div>

          <div className={styles.grid2}>
            <CurrencyTextField
              label={cmp.purchasePrice}
              currency={cur}
              prefixSymbol
              placeholder={
                cur === "IDR" ? w.pricePlaceholderIdr : w.pricePlaceholderDefault
              }
              value={scenario.purchasePrice}
              onValueChange={(next) =>
                onUpdateScenario((prev) => ({ ...prev, purchasePrice: next }))
              }
            />

            <CurrencyTextField
              label={cmp.resaleValue}
              hint={e.resaleHint}
              currency={cur}
              prefixSymbol
              placeholder="0"
              value={scenario.resaleValue}
              onValueChange={(next) =>
                onUpdateScenario((prev) => ({ ...prev, resaleValue: next }))
              }
            />
          </div>

          <div className={styles.durationBlock}>
            <div className={styles.durationHeaderRow}>
              <label className={styles.label} htmlFor="rc-dur-slider">
                {w.ownershipDuration
                  .replace("{months}", String(scenario.durationMonths))
                  .replace("{years}", yearsText)}
              </label>
              <div
                className={styles.yearPresetRow}
                role="group"
                aria-label={e.yearPresetsAria}
              >
                {YEAR_PRESETS.map((yr) => {
                  const months = yr * 12;
                  const active = scenario.durationMonths === months;
                  return (
                    <button
                      key={yr}
                      type="button"
                      className={[
                        styles.yearPresetPill,
                        active && styles.yearPresetPillActive,
                      ]
                        .filter(Boolean)
                        .join(" ")}
                      onClick={() =>
                        onUpdateScenario((prev) => ({ ...prev, durationMonths: months }))
                      }
                    >
                      {e.yearPresetLabel.replace("{y}", String(yr))}
                    </button>
                  );
                })}
              </div>
            </div>

            <RangeInput
              id="rc-dur-slider"
              min={1}
              max={120}
              value={scenario.durationMonths}
              onChange={(ev) =>
                onUpdateScenario((prev) => ({
                  ...prev,
                  durationMonths: Number(ev.target.value) || 1,
                }))
              }
            />
          </div>

          <div className={styles.grid2}>
            <NumberInput
              id="rc-use-q"
              label={w.usageFrequency}
              hint={e.usageHint}
              min={0}
              value={scenario.usage.quantity}
              onChange={(ev) =>
                onUpdateScenario((prev) => ({
                  ...prev,
                  usage: {
                    ...prev.usage,
                    quantity: Math.max(0, Number(ev.target.value) || 0),
                  },
                }))
              }
            />

            <CustomSelect
              label={w.usageUnit}
              layout="stacked"
              value={scenario.usage.unit}
              onChange={(v) =>
                onUpdateScenario((prev) => ({
                  ...prev,
                  usage: { ...prev.usage, unit: v as UsageFrequencyUnit },
                }))
              }
              options={[
                { value: "day", label: (w.usageUnits as Record<string, string>).day },
                { value: "week", label: (w.usageUnits as Record<string, string>).week },
                { value: "month", label: (w.usageUnits as Record<string, string>).month },
                { value: "year", label: (w.usageUnits as Record<string, string>).year },
                { value: "total", label: (w.usageUnits as Record<string, string>).total },
              ]}
            />
          </div>
        </section>

        {/* STEP 2: Additional & Recurring Expenses */}
        <section className={styles.panel} aria-label={e.hiddenCostsTitle}>
          <div className={styles.panelHeader}>
            <h2 className={styles.panelTitle}>
              <span className={styles.stepBadge} aria-hidden="true">
                2
              </span>
              {e.hiddenCostsTitle}
              <span className={styles.countBadge}>{scenario.costItems.length}</span>
            </h2>
            <ActionButton size="sm" onClick={() => handleAddCostItem()}>
              <Plus size={14} /> {w.addExpense}
            </ActionButton>
          </div>

          <div className={styles.suggestedChipsBox}>
            <span className={styles.suggestedLabel}>
              <ListPlus size={13} aria-hidden="true" />
              {e.suggestedLabel.replace("{category}", categoryLabel)}
            </span>
            <div className={styles.suggestedChipList}>
              {localizedSuggestions.map((suggestion) => {
                const alreadyAdded = scenario.costItems.some(
                  (ci) => ci.name.toLowerCase() === suggestion.toLowerCase()
                );
                return (
                  <button
                    key={suggestion}
                    type="button"
                    className={[
                      styles.suggestedChipBtn,
                      alreadyAdded && styles.suggestedChipAdded,
                    ]
                      .filter(Boolean)
                      .join(" ")}
                    onClick={() => handleAddCostItem(suggestion)}
                  >
                    <Plus size={12} aria-hidden="true" />
                    {suggestion}
                  </button>
                );
              })}
            </div>
          </div>

          {scenario.costItems.length === 0 ? (
            <p className={styles.emptyItemsHint}>{e.emptyCostItems}</p>
          ) : (
            <div className={styles.costItemStack}>
              {scenario.costItems.map((item) => (
                <div key={item.id} className={styles.costItemCard}>
                  <div className={styles.costItemTopRow}>
                    <TextField
                      hideLabel
                      label={w.productName}
                      value={item.name}
                      onChange={(ev) =>
                        onUpdateScenario((prev) => ({
                          ...prev,
                          costItems: prev.costItems.map((ci) =>
                            ci.id === item.id ? { ...ci, name: ev.target.value } : ci
                          ),
                        }))
                      }
                    />
                    <ActionButton
                      size="sm"
                      iconOnly
                      dangerHover
                      title={w.removeItemTitle}
                      onClick={() =>
                        onUpdateScenario((prev) => ({
                          ...prev,
                          costItems: prev.costItems.filter((ci) => ci.id !== item.id),
                        }))
                      }
                    >
                      <Trash2 size={14} />
                    </ActionButton>
                  </div>

                  <div className={styles.costItemBottomRow}>
                    <CurrencyTextField
                      label={e.itemAmountLabel}
                      currency={cur}
                      prefixSymbol
                      value={item.amount}
                      onValueChange={(next) =>
                        onUpdateScenario((prev) => ({
                          ...prev,
                          costItems: prev.costItems.map((ci) =>
                            ci.id === item.id ? { ...ci, amount: next } : ci
                          ),
                        }))
                      }
                    />
                    <CustomSelect
                      label={e.itemFreqLabel}
                      layout="stacked"
                      value={item.frequency}
                      onChange={(v) =>
                        onUpdateScenario((prev) => ({
                          ...prev,
                          costItems: prev.costItems.map((ci) =>
                            ci.id === item.id
                              ? { ...ci, frequency: v as CostFrequency }
                              : ci
                          ),
                        }))
                      }
                      options={[
                        {
                          value: "one-time",
                          label: (w.freqOptions as Record<string, string>)["one-time"],
                        },
                        {
                          value: "daily",
                          label: (w.freqOptions as Record<string, string>).daily,
                        },
                        {
                          value: "weekly",
                          label: (w.freqOptions as Record<string, string>).weekly,
                        },
                        {
                          value: "monthly",
                          label: (w.freqOptions as Record<string, string>).monthly,
                        },
                        {
                          value: "quarterly",
                          label: (w.freqOptions as Record<string, string>).quarterly,
                        },
                        {
                          value: "annual",
                          label: (w.freqOptions as Record<string, string>).annual,
                        },
                      ]}
                    />
                    <CustomSelect
                      label={e.itemCatLabel}
                      layout="stacked"
                      value={item.category}
                      onChange={(v) =>
                        onUpdateScenario((prev) => ({
                          ...prev,
                          costItems: prev.costItems.map((ci) =>
                            ci.id === item.id
                              ? { ...ci, category: v as CostItemCategory }
                              : ci
                          ),
                        }))
                      }
                      options={[
                        {
                          value: "accessories",
                          label: (w.catOptions as Record<string, string>).accessories,
                        },
                        {
                          value: "maintenance",
                          label: (w.catOptions as Record<string, string>).maintenance,
                        },
                        {
                          value: "consumables",
                          label: (w.catOptions as Record<string, string>).consumables,
                        },
                        {
                          value: "subscription",
                          label: (w.catOptions as Record<string, string>).subscription,
                        },
                        {
                          value: "energy",
                          label: (w.catOptions as Record<string, string>).energy,
                        },
                        {
                          value: "one-time",
                          label: (w.catOptions as Record<string, string>)["one-time"],
                        },
                        {
                          value: "other",
                          label: (w.catOptions as Record<string, string>).other,
                        },
                      ]}
                    />
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>

        {/* STEP 3: Compact Optional Toggles */}
        <section className={styles.panel} aria-label={e.optionalModulesTitle}>
          <div className={styles.optionalHeader}>
            <div>
              <h2 className={styles.panelTitle}>{e.optionalModulesTitle}</h2>
              <p className={styles.panelSubtitle}>{e.optionalModulesDesc}</p>
            </div>
          </div>

          <div
            className={styles.optionalToggleRow}
            role="group"
            aria-label={e.optionalModulesTitle}
          >
            <button
              type="button"
              aria-pressed={scenario.financing.enabled}
              className={[
                styles.optionalTogglePill,
                scenario.financing.enabled && styles.optionalTogglePillActive,
              ]
                .filter(Boolean)
                .join(" ")}
              onClick={() =>
                onUpdateScenario((prev) => ({
                  ...prev,
                  financing: { ...prev.financing, enabled: !prev.financing.enabled },
                }))
              }
            >
              <CreditCard size={14} aria-hidden="true" />
              {e.toggleFinancing}
            </button>

            <button
              type="button"
              aria-pressed={scenario.transport.enabled}
              className={[
                styles.optionalTogglePill,
                scenario.transport.enabled && styles.optionalTogglePillActive,
              ]
                .filter(Boolean)
                .join(" ")}
              onClick={() =>
                onUpdateScenario((prev) => ({
                  ...prev,
                  transport: { ...prev.transport, enabled: !prev.transport.enabled },
                }))
              }
            >
              <Fuel size={14} aria-hidden="true" />
              {e.toggleTransport}
            </button>

            <button
              type="button"
              aria-pressed={energyActive}
              className={[
                styles.optionalTogglePill,
                energyActive && styles.optionalTogglePillActive,
              ]
                .filter(Boolean)
                .join(" ")}
              onClick={() =>
                onUpdateScenario((prev) => ({
                  ...prev,
                  energy: { ...prev.energy, enabled: !energyActive },
                  opportunity: energyActive
                    ? { ...prev.opportunity, enabled: false }
                    : prev.opportunity,
                }))
              }
            >
              <Zap size={14} aria-hidden="true" />
              {e.toggleEnergy}
            </button>

            <button
              type="button"
              aria-pressed={incomeActive}
              className={[
                styles.optionalTogglePill,
                incomeActive && styles.optionalTogglePillActive,
              ]
                .filter(Boolean)
                .join(" ")}
              onClick={() => setIncomeOpen((open) => !open)}
            >
              <Clock size={14} aria-hidden="true" />
              {e.toggleWorkHours}
            </button>
          </div>

          {/* Financing sub-card */}
          {scenario.financing.enabled ? (
            <div className={styles.optionalSubCard}>
              <h3 className={styles.subHeading}>{e.financingTitle}</h3>
              <div className={styles.grid2}>
                <CustomSelect
                  label={e.interestMethod}
                  layout="stacked"
                  value={scenario.financing.interestMethod}
                  onChange={(v) =>
                    onUpdateScenario((prev) => ({
                      ...prev,
                      financing: {
                        ...prev.financing,
                        interestMethod: v as InterestMethod,
                      },
                    }))
                  }
                  options={[
                    { value: "flat", label: s.installment.methods.flat },
                    {
                      value: "reducing-balance",
                      label: s.installment.methods["reducing-balance"],
                    },
                    {
                      value: "zero-interest",
                      label: s.installment.methods["zero-interest"],
                    },
                    {
                      value: "known-payment",
                      label: s.installment.methods["known-payment"],
                    },
                  ]}
                />
                <CurrencyTextField
                  label={e.downPayment}
                  currency={cur}
                  prefixSymbol
                  value={scenario.financing.downPayment}
                  onValueChange={(next) =>
                    onUpdateScenario((prev) => ({
                      ...prev,
                      financing: { ...prev.financing, downPayment: next },
                    }))
                  }
                />
                <NumberInput
                  label={e.tenureMonths}
                  min={1}
                  max={120}
                  value={scenario.financing.durationMonths}
                  onChange={(ev) =>
                    onUpdateScenario((prev) => ({
                      ...prev,
                      financing: {
                        ...prev.financing,
                        durationMonths: Math.max(1, Number(ev.target.value) || 1),
                      },
                    }))
                  }
                />
                {scenario.financing.interestMethod === "known-payment" ? (
                  <CurrencyTextField
                    label={e.knownMonthly}
                    currency={cur}
                    prefixSymbol
                    value={scenario.financing.knownMonthlyPayment}
                    onValueChange={(next) =>
                      onUpdateScenario((prev) => ({
                        ...prev,
                        financing: { ...prev.financing, knownMonthlyPayment: next },
                      }))
                    }
                  />
                ) : (
                  <NumberInput
                    label={e.annualRate}
                    min={0}
                    disabled={scenario.financing.interestMethod === "zero-interest"}
                    value={scenario.financing.interestRateAnnual}
                    onChange={(ev) =>
                      onUpdateScenario((prev) => ({
                        ...prev,
                        financing: {
                          ...prev.financing,
                          interestRateAnnual: Math.max(0, Number(ev.target.value) || 0),
                        },
                      }))
                    }
                  />
                )}
                <CurrencyTextField
                  label={e.adminFee}
                  currency={cur}
                  prefixSymbol
                  value={scenario.financing.adminFee}
                  onValueChange={(next) =>
                    onUpdateScenario((prev) => ({
                      ...prev,
                      financing: { ...prev.financing, adminFee: next },
                    }))
                  }
                />
                <CurrencyTextField
                  label={e.insuranceFee}
                  currency={cur}
                  prefixSymbol
                  value={scenario.financing.insuranceFee}
                  onValueChange={(next) =>
                    onUpdateScenario((prev) => ({
                      ...prev,
                      financing: { ...prev.financing, insuranceFee: next },
                    }))
                  }
                />
              </div>
              <Alert variant="warning" size="sm">
                {e.financingSummaryText
                  .replace(
                    "{monthly}",
                    formatCurrency(financingSummary.monthlyPayment, cur)
                  )
                  .replace(
                    "{charges}",
                    formatCurrency(financingSummary.totalFinancingCharges, cur)
                  )}
              </Alert>
            </div>
          ) : null}

          {/* Transport / Fuel sub-card */}
          {scenario.transport.enabled ? (
            <div className={styles.optionalSubCard}>
              <h3 className={styles.subHeading}>{e.transportTitle}</h3>
              <div className={styles.grid2}>
                <NumberInput
                  label={e.distancePerTrip}
                  min={0}
                  value={scenario.transport.distancePerTripKm}
                  onChange={(ev) =>
                    onUpdateScenario((prev) => ({
                      ...prev,
                      transport: {
                        ...prev.transport,
                        distancePerTripKm: Math.max(0, Number(ev.target.value) || 0),
                      },
                    }))
                  }
                />
                <NumberInput
                  label={e.tripsPerWeek}
                  min={0}
                  value={scenario.transport.tripsPerWeek}
                  onChange={(ev) =>
                    onUpdateScenario((prev) => ({
                      ...prev,
                      transport: {
                        ...prev.transport,
                        tripsPerWeek: Math.max(0, Number(ev.target.value) || 0),
                      },
                    }))
                  }
                />
                <NumberInput
                  label={e.fuelEfficiency}
                  min={0.1}
                  value={scenario.transport.fuelEfficiencyKmPerUnit}
                  onChange={(ev) =>
                    onUpdateScenario((prev) => ({
                      ...prev,
                      transport: {
                        ...prev.transport,
                        fuelEfficiencyKmPerUnit: Math.max(
                          0.1,
                          Number(ev.target.value) || 1
                        ),
                      },
                    }))
                  }
                />
                <CurrencyTextField
                  label={e.fuelPrice}
                  currency={cur}
                  prefixSymbol
                  value={scenario.transport.fuelPricePerUnit}
                  onValueChange={(next) =>
                    onUpdateScenario((prev) => ({
                      ...prev,
                      transport: { ...prev.transport, fuelPricePerUnit: next },
                    }))
                  }
                />
              </div>
              {result.transportSummary ? (
                <Alert variant="info" size="sm">
                  {e.transportSummaryText
                    .replace(
                      "{km}",
                      Math.round(result.transportSummary.monthlyKm).toLocaleString()
                    )
                    .replace(
                      "{fuel}",
                      formatCurrency(result.transportSummary.monthlyFuelCost, cur)
                    )
                    .replace(
                      "{perTrip}",
                      result.transportSummary.costPerTrip !== null
                        ? formatCurrency(result.transportSummary.costPerTrip, cur)
                        : "-"
                    )
                    .replace(
                      "{alt}",
                      formatCurrency(result.transportSummary.alternativeMonthlyCost, cur)
                    )}
                </Alert>
              ) : null}
            </div>
          ) : null}

          {/* Electricity & Optional Opportunity Cost sub-card */}
          {energyActive ? (
            <div className={styles.optionalSubCard}>
              <h3 className={styles.subHeading}>{e.energyOppTitle}</h3>
              {scenario.energy.enabled ? (
                <>
                  <div className={styles.grid2}>
                    <NumberInput
                      label={w.avgPower}
                      min={0}
                      value={scenario.energy.watts}
                      onChange={(ev) =>
                        onUpdateScenario((prev) => ({
                          ...prev,
                          energy: {
                            ...prev.energy,
                            watts: Math.max(0, Number(ev.target.value) || 0),
                          },
                        }))
                      }
                    />
                    <NumberInput
                      label={w.hoursPerDay}
                      min={0}
                      max={24}
                      value={scenario.energy.hoursPerDay}
                      onChange={(ev) =>
                        onUpdateScenario((prev) => ({
                          ...prev,
                          energy: {
                            ...prev.energy,
                            hoursPerDay: Math.max(0, Number(ev.target.value) || 0),
                          },
                        }))
                      }
                    />
                    <NumberInput
                      label={e.daysPerMonth}
                      min={0}
                      max={31}
                      value={scenario.energy.daysPerMonth}
                      onChange={(ev) =>
                        onUpdateScenario((prev) => ({
                          ...prev,
                          energy: {
                            ...prev.energy,
                            daysPerMonth: Math.max(0, Number(ev.target.value) || 0),
                          },
                        }))
                      }
                    />
                    <CurrencyTextField
                      label={w.tariffKwh}
                      currency={cur}
                      prefixSymbol
                      value={scenario.energy.pricePerKwh}
                      onValueChange={(next) =>
                        onUpdateScenario((prev) => ({
                          ...prev,
                          energy: { ...prev.energy, pricePerKwh: next },
                        }))
                      }
                    />
                  </div>
                  {result.energySummary ? (
                    <Alert variant="info" size="sm">
                      {e.energySummaryText
                        .replace("{kwh}", result.energySummary.dailyKwh.toFixed(2))
                        .replace(
                          "{monthly}",
                          formatCurrency(result.energySummary.monthlyCost, cur)
                        )
                        .replace(
                          "{lifetime}",
                          formatCurrency(result.energySummary.lifetimeCost, cur)
                        )}
                    </Alert>
                  ) : null}
                </>
              ) : null}

              <label className={styles.checkboxLabel}>
                <Checkbox
                  checked={scenario.opportunity.enabled}
                  onChange={(ev) =>
                    onUpdateScenario((prev) => ({
                      ...prev,
                      opportunity: { ...prev.opportunity, enabled: ev.target.checked },
                    }))
                  }
                />
                <span>{w.exploreOpportunity}</span>
              </label>

              {scenario.opportunity.enabled ? (
                <NumberInput
                  label={w.hypotheticalReturn}
                  hint={e.opportunityHint}
                  min={0}
                  value={scenario.opportunity.annualReturnRate}
                  onChange={(ev) =>
                    onUpdateScenario((prev) => ({
                      ...prev,
                      opportunity: {
                        ...prev.opportunity,
                        annualReturnRate: Math.max(0, Number(ev.target.value) || 0),
                      },
                    }))
                  }
                />
              ) : null}
            </div>
          ) : null}

          {/* Work Hours / Income sub-card */}
          {incomeOpen ? (
            <div className={styles.optionalSubCard}>
              <h3 className={styles.subHeading}>{w.workHoursTitle}</h3>
              <div className={styles.grid2}>
                <CurrencyTextField
                  label={w.takeHomeIncome}
                  currency={cur}
                  prefixSymbol
                  value={scenario.income.takeHomeIncome}
                  onValueChange={(next) =>
                    onUpdateScenario((prev) => ({
                      ...prev,
                      income: { ...prev.income, takeHomeIncome: next },
                    }))
                  }
                />
                <CustomSelect
                  label={w.incomeFrequency}
                  layout="stacked"
                  value={scenario.income.incomeFrequency}
                  onChange={(v) =>
                    onUpdateScenario((prev) => ({
                      ...prev,
                      income: { ...prev.income, incomeFrequency: v as IncomeFrequency },
                    }))
                  }
                  options={[
                    {
                      value: "monthly",
                      label: (w.incomeFreqs as Record<string, string>).monthly,
                    },
                    {
                      value: "weekly",
                      label: (w.incomeFreqs as Record<string, string>).weekly,
                    },
                    {
                      value: "annual",
                      label: (w.incomeFreqs as Record<string, string>).annual,
                    },
                    {
                      value: "hourly",
                      label: (w.incomeFreqs as Record<string, string>).hourly,
                    },
                  ]}
                />
                <NumberInput
                  label={w.workingDaysPerWeek}
                  min={1}
                  max={7}
                  value={scenario.income.workingDaysPerWeek}
                  onChange={(ev) =>
                    onUpdateScenario((prev) => ({
                      ...prev,
                      income: {
                        ...prev.income,
                        workingDaysPerWeek: Math.max(1, Number(ev.target.value) || 5),
                      },
                    }))
                  }
                />
                <NumberInput
                  label={w.workingHoursPerDay}
                  min={1}
                  max={16}
                  value={scenario.income.workingHoursPerDay}
                  onChange={(ev) =>
                    onUpdateScenario((prev) => ({
                      ...prev,
                      income: {
                        ...prev.income,
                        workingHoursPerDay: Math.max(1, Number(ev.target.value) || 8),
                      },
                    }))
                  }
                />
              </div>

              <label className={styles.checkboxLabel}>
                <Checkbox
                  checked={Boolean(scenario.income.persistIncome)}
                  onChange={(ev) =>
                    onUpdateScenario((prev) => ({
                      ...prev,
                      income: { ...prev.income, persistIncome: ev.target.checked },
                    }))
                  }
                />
                <span>{w.rememberIncome}</span>
              </label>
            </div>
          ) : null}
        </section>
      </div>

      {/* RIGHT COLUMN: Single Focused Summary & Charts Panel */}
      <aside
        id="real-cost-live-summary"
        className={`${styles.rightSummaryStack} ${styles.stickyResults}`}
        aria-label={w.resultsAria}
      >
        <section className={styles.panel}>
          <div className={styles.receiptHeaderRow}>
            <div className={styles.receiptItemInfo}>
              <span className={styles.realCostLabel}>{w.estNetOwnershipCost}</span>
              <span className={styles.receiptItemName}>
                {scenario.name || w.defaultItemName}
              </span>
            </div>
            <span className={styles.horizonChip}>
              {e.horizonBadge
                .replace("{months}", String(scenario.durationMonths))
                .replace("{years}", yearsText)}
            </span>
          </div>

          <div className={styles.receiptHeroBox}>
            <span className={styles.realCostValue}>
              {formatCurrency(result.netOwnershipCost, cur)}
            </span>
            <div className={styles.heroMonthlyRow}>
              <span className={styles.heroMonthlyVal}>
                {e.monthlyAverageLabel.replace(
                  "{val}",
                  formatCurrency(result.monthlyEquivalent, cur)
                )}
              </span>
              <span
                className={[
                  styles.heroDeltaBadge,
                  result.additionalNetCost > 0
                    ? styles.deltaWarn
                    : result.additionalNetCost < 0
                      ? styles.deltaGood
                      : styles.deltaNeutral,
                ].join(" ")}
              >
                {deltaText}
              </span>
            </div>

            {result.costPerUse !== null || result.workHoursRequired !== null ? (
              <div className={styles.heroMetaRow}>
                {result.costPerUse !== null ? (
                  <span className={styles.heroMetaChip}>
                    {e.perUseInline.replace(
                      "{val}",
                      formatCurrency(result.costPerUse, cur)
                    )}
                  </span>
                ) : null}
                {result.workHoursRequired !== null ? (
                  <span className={styles.heroMetaChip}>
                    {e.workHoursInline
                      .replace("{hrs}", result.workHoursRequired.toFixed(1))
                      .replace("{days}", result.workDaysRequired?.toFixed(1) ?? "0.0")}
                  </span>
                ) : null}
              </div>
            ) : null}
          </div>

          {result.purchasePrice === 0 && result.totalAdditionalExpenses === 0 ? (
            <Alert variant="info" size="sm">
              {e.emptyResultsHint}
            </Alert>
          ) : null}

          <div className={styles.chartSectionGroup}>
            <h3 className={styles.subHeading}>{e.breakdownHeading}</h3>
            <CostBreakdownChart result={result} currency={cur} />
          </div>

          <div className={styles.chartSectionGroup}>
            <h3 className={styles.subHeading}>{e.timelineHeading}</h3>
            <CumulativeTimelineChart
              timeline={result.cumulativeTimeline}
              currency={cur}
            />
          </div>

          {result.opportunitySummary ? (
            <Alert variant="info" size="sm" title={w.opportunityTitle}>
              {w.opportunityBody
                .replace("{price}", formatCurrency(result.purchasePrice, cur))
                .replace("{rate}", String(scenario.opportunity.annualReturnRate))
                .replace("{years}", yearsText)
                .replace(
                  "{fv}",
                  formatCurrency(result.opportunitySummary.futureValue, cur)
                )
                .replace(
                  "{growth}",
                  formatCurrency(result.opportunitySummary.forgoneGrowth, cur)
                )}
            </Alert>
          ) : null}
        </section>
      </aside>

      {/* Mobile Sticky Live Summary Bar (visible <= 960px while editing) */}
      <div
        className={styles.mobileStickyBar}
        data-mobile-sticky-summary="true"
        role="region"
        aria-label={w.resultsAria}
      >
        <div className={styles.mobileStickyMetrics}>
          <span className={styles.mobileStickyLabel}>{w.estNetOwnershipCost}</span>
          <strong className={styles.mobileStickyVal}>
            {formatCurrency(result.netOwnershipCost, cur)}
            <small>
              {" "}
              · {formatCurrency(result.monthlyEquivalent, cur)}
              {e.perMonthShort}
            </small>
          </strong>
        </div>
        <a href="#real-cost-live-summary" className={styles.mobileStickyJump}>
          <span>{w.resultsAria}</span>
          <ArrowDown size={14} aria-hidden="true" />
        </a>
      </div>
    </div>
  );
}
