"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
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
import { Accordion } from "@/components/ui/accordion";
import { ActionButton } from "@/components/ui/action-button";
import { Alert } from "@/components/ui/alert";
import { Checkbox } from "@/components/ui/checkbox";
import { CustomSelect } from "@/components/ui/custom-select";
import { InlineTitleInput } from "@/components/ui/inline-title-input";
import { NumberInput } from "@/components/ui/number-input";
import { RangeInput } from "@/components/ui/range-input";
import { StatTile } from "@/components/ui/stat-tile";
import { TextField } from "@/components/ui/text-field";
import { CURRENCIES, formatCurrency, parseCurrencyInput } from "../lib/currency";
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
  insights: string[];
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
    lower.includes("charger") ||
    lower.includes("install") ||
    lower.includes("setup")
  ) {
    return { category: "accessories", frequency: "one-time" };
  }
  if (
    lower.includes("battery") ||
    lower.includes("repair") ||
    lower.includes("upgrade")
  ) {
    return { category: "maintenance", frequency: "one-time" };
  }
  if (lower.includes("tax") || lower.includes("registr") || lower.includes("insurance")) {
    return { category: "one-time", frequency: "annual" };
  }
  if (
    lower.includes("software") ||
    lower.includes("licen") ||
    lower.includes("add-on") ||
    lower.includes("billing")
  ) {
    return { category: "subscription", frequency: "monthly" };
  }
  if (lower.includes("electric") || lower.includes("water")) {
    return { category: "energy", frequency: "monthly" };
  }
  if (
    lower.includes("bean") ||
    lower.includes("milk") ||
    lower.includes("filter") ||
    lower.includes("ink") ||
    lower.includes("paper") ||
    lower.includes("fuel") ||
    lower.includes("parking") ||
    lower.includes("consumable")
  ) {
    return { category: "consumables", frequency: "monthly" };
  }
  return { category: "maintenance", frequency: "annual" };
}

export function ItemCostEditor({
  scenario,
  result,
  insights,
  onUpdateScenario,
}: ItemCostEditorProps) {
  const { t } = useI18n();
  const w = t.realCostCalculator.workspace;
  const e = t.realCostCalculator.editor;
  const s = t.realCostCalculator.secondary;
  const cmp = t.realCostCalculator.comparison;

  const [priceDraft, setPriceDraft] = useState("");
  const [resaleDraft, setResaleDraft] = useState("");
  const [incomeOpen, setIncomeOpen] = useState(false);
  const [transportOpen, setTransportOpen] = useState(
    scenario.transport.enabled ||
      scenario.category === "motorcycle" ||
      scenario.category === "car"
  );

  const incomeInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    setPriceDraft(scenario.purchasePrice > 0 ? String(scenario.purchasePrice) : "");
    setResaleDraft(scenario.resaleValue > 0 ? String(scenario.resaleValue) : "");
  }, [scenario.id, scenario.purchasePrice, scenario.resaleValue]);

  useEffect(() => {
    if (
      scenario.transport.enabled ||
      scenario.category === "motorcycle" ||
      scenario.category === "car"
    ) {
      setTransportOpen(true);
    }
  }, [scenario.id, scenario.category, scenario.transport.enabled]);

  const cur = scenario.currency;
  const yearsText = (scenario.durationMonths / 12).toFixed(1);

  const activeCategoryMeta = useMemo(
    () => CATEGORY_PRESETS.find((p) => p.id === scenario.category) ?? CATEGORY_PRESETS[0],
    [scenario.category]
  );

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

  const handleFocusIncome = () => {
    setIncomeOpen(true);
    requestAnimationFrame(() => {
      incomeInputRef.current?.scrollIntoView({ behavior: "smooth", block: "center" });
      incomeInputRef.current?.focus();
    });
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

  return (
    <div className={styles.mainGrid}>
      {/* LEFT COLUMN: Guided 1-2-3 Input Flow */}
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

          {/* Item Identity Bar (Illustration + Inline Title + Category) */}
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
            <TextField
              label={w.purchasePrice.replace("{symbol}", CURRENCIES[cur].symbol)}
              inputMode="decimal"
              mono
              placeholder={
                cur === "IDR" ? w.pricePlaceholderIdr : w.pricePlaceholderDefault
              }
              value={priceDraft}
              onChange={(ev) => {
                setPriceDraft(ev.target.value);
                const parsed = parseCurrencyInput(ev.target.value, cur);
                if (parsed !== null && parsed >= 0) {
                  onUpdateScenario((prev) => ({ ...prev, purchasePrice: parsed }));
                }
              }}
            />

            <TextField
              label={w.resaleValue.replace("{symbol}", CURRENCIES[cur].symbol)}
              inputMode="decimal"
              mono
              placeholder="0"
              value={resaleDraft}
              onChange={(ev) => {
                setResaleDraft(ev.target.value);
                const parsed = parseCurrencyInput(ev.target.value, cur);
                if (parsed !== null && parsed >= 0) {
                  onUpdateScenario((prev) => ({ ...prev, resaleValue: parsed }));
                }
              }}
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

          <div className={styles.grid3}>
            <div className={styles.field}>
              <label className={styles.label} htmlFor="rc-rec">
                {w.estMonthlyRecurring}
              </label>
              <NumberInput
                id="rc-rec"
                className={styles.input}
                min={0}
                value={scenario.quickRecurringMonthly}
                onChange={(ev) =>
                  onUpdateScenario((prev) => ({
                    ...prev,
                    quickRecurringMonthly: Math.max(0, Number(ev.target.value) || 0),
                  }))
                }
              />
            </div>

            <div className={styles.field}>
              <label className={styles.label} htmlFor="rc-use-q">
                {w.usageFrequency}
              </label>
              <NumberInput
                id="rc-use-q"
                className={styles.input}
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
            </div>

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

        {/* STEP 2: Hidden & Recurring Expenses */}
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
              {activeCategoryMeta.suggestedFields.map((suggestion) => {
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
                    <NumberInput
                      className={styles.input}
                      aria-label={item.name}
                      min={0}
                      value={item.amount}
                      onChange={(ev) =>
                        onUpdateScenario((prev) => ({
                          ...prev,
                          costItems: prev.costItems.map((ci) =>
                            ci.id === item.id
                              ? {
                                  ...ci,
                                  amount: Math.max(0, Number(ev.target.value) || 0),
                                }
                              : ci
                          ),
                        }))
                      }
                    />
                    <CustomSelect
                      ariaLabel={item.name}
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
                      ariaLabel={w.productCategory}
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

        {/* STEP 3: Optional Advanced Modules */}
        <div className={styles.accordionStack}>
          {/* Fuel & Commute Module */}
          <Accordion
            open={transportOpen}
            onToggle={(ev) => setTransportOpen(ev.currentTarget.open)}
            title={e.transportTitle}
            description={e.transportDesc}
            icon={<Fuel size={15} />}
          >
            <div className={styles.moduleBody}>
              <label className={styles.checkboxLabel}>
                <Checkbox
                  checked={scenario.transport.enabled}
                  onChange={(ev) =>
                    onUpdateScenario((prev) => ({
                      ...prev,
                      transport: { ...prev.transport, enabled: ev.target.checked },
                    }))
                  }
                />
                <span>{e.includeTransport}</span>
              </label>

              {scenario.transport.enabled ? (
                <>
                  <div className={styles.grid3}>
                    <div className={styles.field}>
                      <label className={styles.label}>{e.distancePerTrip}</label>
                      <NumberInput
                        className={styles.input}
                        min={0}
                        value={scenario.transport.distancePerTripKm}
                        onChange={(ev) =>
                          onUpdateScenario((prev) => ({
                            ...prev,
                            transport: {
                              ...prev.transport,
                              distancePerTripKm: Math.max(
                                0,
                                Number(ev.target.value) || 0
                              ),
                            },
                          }))
                        }
                      />
                    </div>
                    <div className={styles.field}>
                      <label className={styles.label}>{e.tripsPerWeek}</label>
                      <NumberInput
                        className={styles.input}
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
                    </div>
                    <div className={styles.field}>
                      <label className={styles.label}>{e.fuelEfficiency}</label>
                      <NumberInput
                        className={styles.input}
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
                    </div>
                    <div className={styles.field}>
                      <label className={styles.label}>{e.fuelPrice}</label>
                      <NumberInput
                        className={styles.input}
                        min={0}
                        value={scenario.transport.fuelPricePerUnit}
                        onChange={(ev) =>
                          onUpdateScenario((prev) => ({
                            ...prev,
                            transport: {
                              ...prev.transport,
                              fuelPricePerUnit: Math.max(0, Number(ev.target.value) || 0),
                            },
                          }))
                        }
                      />
                    </div>
                    <div className={styles.field}>
                      <label className={styles.label}>{e.altTripCost}</label>
                      <NumberInput
                        className={styles.input}
                        min={0}
                        value={scenario.transport.alternativeCostPerTrip}
                        onChange={(ev) =>
                          onUpdateScenario((prev) => ({
                            ...prev,
                            transport: {
                              ...prev.transport,
                              alternativeCostPerTrip: Math.max(
                                0,
                                Number(ev.target.value) || 0
                              ),
                            },
                          }))
                        }
                      />
                    </div>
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
                          formatCurrency(
                            result.transportSummary.alternativeMonthlyCost,
                            cur
                          )
                        )}
                    </Alert>
                  ) : null}
                </>
              ) : null}
            </div>
          </Accordion>

          {/* Installment / Financing Plan */}
          <Accordion
            open={scenario.financing.enabled ? true : undefined}
            title={e.financingTitle}
            description={e.financingDesc}
            icon={<CreditCard size={15} />}
          >
            <div className={styles.moduleBody}>
              <label className={styles.checkboxLabel}>
                <Checkbox
                  checked={scenario.financing.enabled}
                  onChange={(ev) =>
                    onUpdateScenario((prev) => ({
                      ...prev,
                      financing: { ...prev.financing, enabled: ev.target.checked },
                    }))
                  }
                />
                <span>{e.includeFinancing}</span>
              </label>

              {scenario.financing.enabled ? (
                <>
                  <div className={styles.grid3}>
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
                    <div className={styles.field}>
                      <label className={styles.label}>{e.downPayment}</label>
                      <NumberInput
                        className={styles.input}
                        min={0}
                        value={scenario.financing.downPayment}
                        onChange={(ev) =>
                          onUpdateScenario((prev) => ({
                            ...prev,
                            financing: {
                              ...prev.financing,
                              downPayment: Math.max(0, Number(ev.target.value) || 0),
                            },
                          }))
                        }
                      />
                    </div>
                    <div className={styles.field}>
                      <label className={styles.label}>{e.tenureMonths}</label>
                      <NumberInput
                        className={styles.input}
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
                    </div>

                    {scenario.financing.interestMethod === "known-payment" ? (
                      <div className={styles.field}>
                        <label className={styles.label}>{e.knownMonthly}</label>
                        <NumberInput
                          className={styles.input}
                          min={0}
                          value={scenario.financing.knownMonthlyPayment}
                          onChange={(ev) =>
                            onUpdateScenario((prev) => ({
                              ...prev,
                              financing: {
                                ...prev.financing,
                                knownMonthlyPayment: Math.max(
                                  0,
                                  Number(ev.target.value) || 0
                                ),
                              },
                            }))
                          }
                        />
                      </div>
                    ) : (
                      <div className={styles.field}>
                        <label className={styles.label}>{e.annualRate}</label>
                        <NumberInput
                          className={styles.input}
                          min={0}
                          disabled={scenario.financing.interestMethod === "zero-interest"}
                          value={scenario.financing.interestRateAnnual}
                          onChange={(ev) =>
                            onUpdateScenario((prev) => ({
                              ...prev,
                              financing: {
                                ...prev.financing,
                                interestRateAnnual: Math.max(
                                  0,
                                  Number(ev.target.value) || 0
                                ),
                              },
                            }))
                          }
                        />
                      </div>
                    )}

                    <div className={styles.field}>
                      <label className={styles.label}>{e.adminFee}</label>
                      <NumberInput
                        className={styles.input}
                        min={0}
                        value={scenario.financing.adminFee}
                        onChange={(ev) =>
                          onUpdateScenario((prev) => ({
                            ...prev,
                            financing: {
                              ...prev.financing,
                              adminFee: Math.max(0, Number(ev.target.value) || 0),
                            },
                          }))
                        }
                      />
                    </div>

                    <div className={styles.field}>
                      <label className={styles.label}>{e.insuranceFee}</label>
                      <NumberInput
                        className={styles.input}
                        min={0}
                        value={scenario.financing.insuranceFee}
                        onChange={(ev) =>
                          onUpdateScenario((prev) => ({
                            ...prev,
                            financing: {
                              ...prev.financing,
                              insuranceFee: Math.max(0, Number(ev.target.value) || 0),
                            },
                          }))
                        }
                      />
                    </div>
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
                </>
              ) : null}
            </div>
          </Accordion>

          {/* Electricity & Opportunity Cost */}
          <Accordion
            open={
              scenario.energy.enabled || scenario.opportunity.enabled ? true : undefined
            }
            title={e.energyOppTitle}
            description={e.energyOppDesc}
            icon={<Zap size={15} />}
          >
            <div className={styles.moduleBody}>
              <label className={styles.checkboxLabel}>
                <Checkbox
                  checked={scenario.energy.enabled}
                  onChange={(ev) =>
                    onUpdateScenario((prev) => ({
                      ...prev,
                      energy: { ...prev.energy, enabled: ev.target.checked },
                    }))
                  }
                />
                <span>{w.includeEnergy}</span>
              </label>

              {scenario.energy.enabled ? (
                <>
                  <div className={styles.grid3}>
                    <div className={styles.field}>
                      <label className={styles.label}>{w.avgPower}</label>
                      <NumberInput
                        className={styles.input}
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
                    </div>
                    <div className={styles.field}>
                      <label className={styles.label}>{w.hoursPerDay}</label>
                      <NumberInput
                        className={styles.input}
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
                    </div>
                    <div className={styles.field}>
                      <label className={styles.label}>{e.daysPerMonth}</label>
                      <NumberInput
                        className={styles.input}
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
                    </div>
                    <div className={styles.field}>
                      <label className={styles.label}>{w.tariffKwh}</label>
                      <NumberInput
                        className={styles.input}
                        min={0}
                        value={scenario.energy.pricePerKwh}
                        onChange={(ev) =>
                          onUpdateScenario((prev) => ({
                            ...prev,
                            energy: {
                              ...prev.energy,
                              pricePerKwh: Math.max(0, Number(ev.target.value) || 0),
                            },
                          }))
                        }
                      />
                    </div>
                    <div className={styles.field}>
                      <label className={styles.label}>{e.standbyWatts}</label>
                      <NumberInput
                        className={styles.input}
                        min={0}
                        value={scenario.energy.standbyWatts}
                        onChange={(ev) =>
                          onUpdateScenario((prev) => ({
                            ...prev,
                            energy: {
                              ...prev.energy,
                              standbyWatts: Math.max(0, Number(ev.target.value) || 0),
                            },
                          }))
                        }
                      />
                    </div>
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
                <div className={styles.grid2}>
                  <div className={styles.field}>
                    <label className={styles.label}>{w.hypotheticalReturn}</label>
                    <NumberInput
                      className={styles.input}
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
                  </div>
                </div>
              ) : null}
            </div>
          </Accordion>

          {/* Work Hours & Savings Context */}
          <Accordion
            open={incomeOpen}
            onToggle={(ev) => setIncomeOpen(ev.currentTarget.open)}
            title={w.workHoursTitle}
            description={w.workHoursDesc}
            icon={<Clock size={15} />}
          >
            <div className={styles.moduleBody}>
              <div className={styles.grid2}>
                <div className={styles.field}>
                  <label className={styles.label}>{w.takeHomeIncome}</label>
                  <NumberInput
                    ref={incomeInputRef}
                    className={styles.input}
                    min={0}
                    value={scenario.income.takeHomeIncome}
                    onChange={(ev) =>
                      onUpdateScenario((prev) => ({
                        ...prev,
                        income: {
                          ...prev.income,
                          takeHomeIncome: Math.max(0, Number(ev.target.value) || 0),
                        },
                      }))
                    }
                  />
                </div>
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
                <div className={styles.field}>
                  <label className={styles.label}>{w.workingDaysPerWeek}</label>
                  <NumberInput
                    className={styles.input}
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
                </div>
                <div className={styles.field}>
                  <label className={styles.label}>{w.workingHoursPerDay}</label>
                  <NumberInput
                    className={styles.input}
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
                <div className={styles.field}>
                  <label className={styles.label}>{w.monthlyEssentialExpenses}</label>
                  <NumberInput
                    className={styles.input}
                    min={0}
                    value={scenario.income.monthlyEssentialExpenses}
                    onChange={(ev) =>
                      onUpdateScenario((prev) => ({
                        ...prev,
                        income: {
                          ...prev.income,
                          monthlyEssentialExpenses: Math.max(
                            0,
                            Number(ev.target.value) || 0
                          ),
                        },
                      }))
                    }
                  />
                </div>
                <div className={styles.field}>
                  <label className={styles.label}>{w.existingSavings}</label>
                  <NumberInput
                    className={styles.input}
                    min={0}
                    value={scenario.income.existingSavings}
                    onChange={(ev) =>
                      onUpdateScenario((prev) => ({
                        ...prev,
                        income: {
                          ...prev.income,
                          existingSavings: Math.max(0, Number(ev.target.value) || 0),
                        },
                      }))
                    }
                  />
                </div>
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
          </Accordion>
        </div>
      </div>

      {/* RIGHT COLUMN: Unified Sticky Live Summary, Receipt & Charts */}
      <aside
        id="real-cost-live-summary"
        className={`${styles.rightSummaryStack} ${styles.stickyResults}`}
        aria-label={w.resultsAria}
      >
        {/* Unified Live Receipt Summary Card */}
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

          {/* Transparent 3-Line Receipt Math */}
          <dl className={styles.receiptRows}>
            <div className={styles.receiptRow}>
              <dt>{cmp.purchasePrice}</dt>
              <dd>{formatCurrency(result.purchasePrice, cur)}</dd>
            </div>
            <div className={styles.receiptRow}>
              <dt>+ {w.additionalExpenses}</dt>
              <dd>+{formatCurrency(result.totalAdditionalExpenses, cur)}</dd>
            </div>
            <div className={styles.receiptRow}>
              <dt>− {cmp.resaleValue}</dt>
              <dd className={styles.receiptRecoveryVal}>
                −{formatCurrency(result.resaleRecovery, cur)}
              </dd>
            </div>
          </dl>

          {/* Compact 2x2 Key Metrics */}
          <div className={styles.kpiGrid2x2}>
            <StatTile
              label={w.monthlyEquivalent}
              value={
                <div className={styles.kpiValueStack}>
                  <span className={styles.kpiPrimaryVal}>
                    {formatCurrency(result.monthlyEquivalent, cur)}
                  </span>
                  <span className={styles.kpiSubVal}>
                    {e.kpiMonthlySub
                      .replace(
                        "{daily}",
                        formatCurrency(result.dailyEquivalent, cur, true)
                      )
                      .replace(
                        "{annual}",
                        formatCurrency(result.annualEquivalent, cur, true)
                      )}
                  </span>
                </div>
              }
            />

            <StatTile
              label={w.costPerUse}
              value={
                <div className={styles.kpiValueStack}>
                  <span className={styles.kpiPrimaryVal}>
                    {result.costPerUse !== null
                      ? formatCurrency(result.costPerUse, cur)
                      : "-"}
                  </span>
                  <span className={styles.kpiSubVal}>
                    {result.totalExpectedUses > 0
                      ? e.kpiPerUseSub.replace(
                          "{uses}",
                          Math.round(result.totalExpectedUses).toLocaleString()
                        )
                      : e.kpiPerUseEmpty}
                  </span>
                </div>
              }
            />

            <StatTile
              label={w.additionalExpenses}
              value={
                <div className={styles.kpiValueStack}>
                  <span className={styles.kpiPrimaryVal}>
                    {formatCurrency(result.totalAdditionalExpenses, cur)}
                  </span>
                  <span className={styles.kpiSubVal}>
                    {e.kpiHiddenSub.replace(
                      "{gross}",
                      formatCurrency(result.grossSpending, cur, true)
                    )}
                  </span>
                </div>
              }
            />

            <StatTile
              mono={result.workHoursRequired !== null}
              label={w.workHoursRequired}
              value={
                result.workHoursRequired !== null ? (
                  <div className={styles.kpiValueStack}>
                    <span className={styles.kpiPrimaryVal}>
                      {w.workHoursValue
                        .replace("{hrs}", result.workHoursRequired.toFixed(1))
                        .replace("{days}", result.workDaysRequired?.toFixed(1) ?? "0.0")}
                    </span>
                    {result.percentOfMonthlyIncome !== null ? (
                      <span className={styles.kpiSubVal}>
                        {e.kpiWorkSub.replace(
                          "{pct}",
                          result.percentOfMonthlyIncome.toFixed(0)
                        )}
                      </span>
                    ) : null}
                  </div>
                ) : (
                  <button
                    type="button"
                    className={styles.setIncomeInlineBtn}
                    onClick={handleFocusIncome}
                  >
                    <Clock size={13} aria-hidden="true" />
                    {e.setIncomeAction}
                  </button>
                )
              }
            />
          </div>
        </section>

        {/* Visual Charts & Insights Card */}
        <section className={styles.panel} aria-label={e.chartsPanelTitle}>
          <div className={styles.panelHeader}>
            <h2 className={styles.panelTitle}>{e.chartsPanelTitle}</h2>
          </div>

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

          {result.savingsWarning ? (
            <Alert variant="warning" size="sm">
              {result.savingsWarning}
            </Alert>
          ) : null}

          {result.monthsToSave !== null ? (
            <Alert variant="success" size="sm">
              {w.savingsTimelinePrefix}{" "}
              <strong>
                {w.savingsMonths.replace("{months}", result.monthsToSave.toFixed(1))}
              </strong>{" "}
              {w.savingsTimelineSuffix}
            </Alert>
          ) : null}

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

          {insights.length > 0 ? (
            <div className={styles.insightsList}>
              <h3 className={styles.subHeading}>{e.insightsHeading}</h3>
              {insights.map((line, idx) => (
                <div key={idx} className={styles.insightItem}>
                  {line}
                </div>
              ))}
            </div>
          ) : null}

          <Accordion
            variant="inline"
            title={w.howCalculatedTitle}
            description={w.howCalculatedDesc}
          >
            <div className={styles.formulaBox}>
              <div>
                <strong>{w.formulaLabel}</strong> {w.formulaText}
              </div>
              <div className={styles.formulaEquation}>
                {formatCurrency(result.purchasePrice, cur)} +{" "}
                {formatCurrency(result.totalAdditionalExpenses, cur)} −{" "}
                {formatCurrency(result.resaleRecovery, cur)} ={" "}
                <strong>{formatCurrency(result.netOwnershipCost, cur)}</strong>
              </div>
              <p className={styles.formulaDisclaimer}>{w.formulaDisclaimer}</p>
            </div>
          </Accordion>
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
            <small> · {formatCurrency(result.monthlyEquivalent, cur)}/mo</small>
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
