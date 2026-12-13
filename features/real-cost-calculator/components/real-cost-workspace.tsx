"use client";

import { TextField } from "@/components/ui/text-field";
import React, { useEffect, useMemo, useRef, useState } from "react";
import {
  Calculator,
  Clock,
  Download,
  FileDown,
  Plus,
  RotateCcw,
  Scale,
  ShieldCheck,
  Tag,
  Trash2,
} from "lucide-react";
import { CURRENCIES, formatCurrency, parseCurrencyInput } from "../lib/currency";
import { exportRealCostCsv, exportRealCostPdfBlob } from "../lib/export";
import {
  CATEGORY_PRESETS,
  createDefaultScenario,
  createScenarioId,
  ILLUSTRATIVE_EXAMPLES,
} from "../lib/presets";
import {
  clearRealCostStore,
  loadRealCostStore,
  saveRealCostStore,
  type RealCostStore,
} from "../lib/storage";
import { calculateRealCost, generateCalculationInsights } from "../lib/tco-engine";
import type {
  CalculationMode,
  CostFrequency,
  CostItem,
  CostItemCategory,
  CostScenario,
  CurrencyCode,
  IncomeFrequency,
  ProductCategoryId,
  UsageFrequencyUnit,
} from "../lib/types";
import { useI18n } from "@/lib/i18n/context";
import { downloadBlob } from "@/lib/browser/download";
import { SegmentedTabs } from "@/components/ui/segmented-tabs";
import { CustomSelect } from "@/components/ui/custom-select";
import { NumberInput } from "@/components/ui/number-input";
import { RangeInput } from "@/components/ui/range-input";
import { Checkbox } from "@/components/ui/checkbox";
import { Accordion } from "@/components/ui/accordion";
import { ActionButton } from "@/components/ui/action-button";
import { Snackbar } from "@/components/ui/snackbar";
import { useSnackbar } from "@/hooks/use-snackbar";
import { trackToolUsed } from "@/lib/browser/analytics";
import { CostBreakdownChart, CumulativeTimelineChart } from "./cost-charts";
import {
  BuyRentSubPanel,
  InstallmentVsCashPanel,
  SubscriptionsPanel,
} from "./secondary-modes";
import { ComparisonStudio } from "./comparison-studio";
import { RealCostGuide } from "./real-cost-guide";
import styles from "../styles.module.css";

export function RealCostWorkspace() {
  const { t } = useI18n();
  const c = t.realCostCalculator.workspace;
  const [store, setStore] = useState<RealCostStore>(() => {
    const def = createDefaultScenario();
    return { version: 1, activeId: def.id, scenarios: [def] };
  });
  const [hydrated, setHydrated] = useState(false);
  const [mode, setMode] = useState<CalculationMode>("ownership");
  const [priceDraft, setPriceDraft] = useState("");
  const [resaleDraft, setResaleDraft] = useState("");

  const calcRef = useRef<HTMLDivElement>(null);
  const compareRef = useRef<HTMLDivElement>(null);
  const { snackbar, showSnackbar, dismissSnackbar } = useSnackbar();

  useEffect(() => {
    const loaded = loadRealCostStore();
    setStore(loaded);
    setHydrated(true);
  }, []);

  useEffect(() => {
    if (!hydrated) return;
    saveRealCostStore(store);
  }, [store, hydrated]);

  const activeScenario = useMemo(
    () => store.scenarios.find((s) => s.id === store.activeId) ?? store.scenarios[0],
    [store]
  );

  useEffect(() => {
    setPriceDraft(activeScenario.purchasePrice > 0 ? String(activeScenario.purchasePrice) : "");
    setResaleDraft(activeScenario.resaleValue > 0 ? String(activeScenario.resaleValue) : "");
  }, [activeScenario.id, activeScenario.purchasePrice, activeScenario.resaleValue]);

  const updateScenario = (updater: (prev: CostScenario) => CostScenario) => {
    setStore((prev) => ({
      ...prev,
      scenarios: prev.scenarios.map((s) =>
        s.id === activeScenario.id ? { ...updater(s), updatedAt: Date.now() } : s
      ),
    }));
  };

  const result = useMemo(() => calculateRealCost(activeScenario), [activeScenario]);
  const insights = useMemo(
    () => generateCalculationInsights(activeScenario, result),
    [activeScenario, result]
  );

  const handleLoadExample = (exId: string) => {
    const ex = ILLUSTRATIVE_EXAMPLES.find((e) => e.id === exId);
    if (!ex) return;
    const built = ex.build();
    setStore((prev) => ({
      ...prev,
      activeId: built.id,
      scenarios: [built, ...prev.scenarios.slice(0, 4)],
    }));
    trackToolUsed("real-cost-calculator");
    showSnackbar(ex.note, "info");
  };

  const handleAddCostItem = () => {
    const newItem: CostItem = {
      id: createScenarioId("ci"),
      name: c.defaultItemName,
      category: "maintenance",
      amount: 0,
      frequency: "annual",
      startMonth: 1,
    };
    updateScenario((s) => ({ ...s, costItems: [...s.costItems, newItem] }));
  };

  const editComparisonScenario = (scenarioId: string) => {
    setStore((prev) => ({ ...prev, activeId: scenarioId }));
    setMode("ownership");
    calcRef.current?.scrollIntoView({ behavior: "smooth" });
  };

  const addBlankComparisonScenario = () => {
    const scenario = createDefaultScenario();
    setStore((prev) =>
      prev.scenarios.length >= 3
        ? prev
        : { ...prev, scenarios: [...prev.scenarios, scenario] }
    );
  };

  const handleDuplicateOption = () => {
    const copyScenario: CostScenario = {
      ...activeScenario,
      id: createScenarioId("rc"),
      name: `${activeScenario.name} ${c.optionBSuffix}`,
      updatedAt: Date.now(),
    };
    setStore((prev) => ({
      ...prev,
      activeId: copyScenario.id,
      scenarios: [...prev.scenarios, copyScenario],
    }));
    showSnackbar(c.duplicatedToast, "success");
  };

  const cur = activeScenario.currency;

  return (
    <main className={`workspace-page page-width ${styles.workspace}`}>
      {/* Compact Geometric Price-Tag Hero */}
      <section className={styles.heroCard} aria-label={c.heroAria}>
        <div className={styles.heroCopy}>
          <span className={styles.taglinePill}>
            <Tag size={13} aria-hidden="true" />
            {c.tagline}
          </span>
          <h1 className={`tool-page-title ${styles.heroTitle}`}>{c.heroTitle}</h1>
          <p className={styles.heroDesc}>{c.heroDesc}</p>
          <div className={styles.heroActions}>
            <ActionButton
              variant="primary"
              size="sm"
              onClick={() => calcRef.current?.scrollIntoView({ behavior: "smooth" })}
            >
              <Calculator size={15} /> {c.calculateBtn}
            </ActionButton>
            <ActionButton
              size="sm"
              onClick={() => compareRef.current?.scrollIntoView({ behavior: "smooth" })}
            >
              <Scale size={15} /> {c.compareBtn}
            </ActionButton>
            <CustomSelect
              ariaLabel={c.loadExampleAria}
              value=""
              onChange={handleLoadExample}
              options={[
                { value: "", label: c.loadExamplePlaceholder },
                ...ILLUSTRATIVE_EXAMPLES.map((ex) => ({
                  value: ex.id,
                  label: (c.exampleLabels as Record<string, string>)[ex.id] ?? ex.label,
                })),
              ]}
            />
          </div>
        </div>

        {/* Geometric Layered Price Tag Illustration */}
        <div className={styles.priceTagVisual} aria-hidden="true">
          <div className={styles.tagLayer} style={{ background: "var(--palette-lime)" }}>
            <span>{c.tagLayers.sticker}</span>
            <span>{c.tagLayers.visible}</span>
          </div>
          <div className={styles.tagLayer} style={{ background: "var(--palette-orange)" }}>
            <span>{c.tagLayers.accMaint}</span>
            <span>{c.tagLayers.overTime}</span>
          </div>
          <div className={styles.tagLayer} style={{ background: "var(--palette-lilac)" }}>
            <span>{c.tagLayers.subsEnergy}</span>
            <span>{c.tagLayers.recurring}</span>
          </div>
          <div className={styles.tagLayer} style={{ background: "var(--palette-green)" }}>
            <span>{c.tagLayers.resale}</span>
            <span>{c.tagLayers.netRealCost}</span>
          </div>
        </div>
      </section>

      {/* Mode Switcher & Scenario Controls */}
      <div className={styles.toolbar} ref={calcRef}>
        <SegmentedTabs<CalculationMode>
          size="sm"
          ariaLabel={c.modeAria}
          value={mode}
          onChange={setMode}
          options={[
            { value: "ownership", label: (c.modes as Record<string, string>).ownership },
            { value: "cost-per-use", label: (c.modes as Record<string, string>)["cost-per-use"] },
            { value: "work-hours", label: (c.modes as Record<string, string>)["work-hours"] },
            { value: "buy-rent-sub", label: (c.modes as Record<string, string>)["buy-rent-sub"] },
            { value: "installment", label: (c.modes as Record<string, string>).installment },
            { value: "subscription", label: (c.modes as Record<string, string>).subscription },
          ]}
        />

        <div className={styles.toolbarGroup}>
          <CustomSelect
            ariaLabel={c.currencyAria}
            value={cur}
            onChange={(v) => updateScenario((s) => ({ ...s, currency: v as CurrencyCode }))}
            options={Object.values(CURRENCIES).map((curr) => ({
              value: curr.code,
              label: `${curr.code} (${curr.symbol})`,
            }))}
          />
          <ActionButton
            size="sm"
            variant="ghost"
            onClick={() => {
              const fresh = createDefaultScenario();
              setStore((prev) => ({
                ...prev,
                activeId: fresh.id,
                scenarios: [fresh, ...prev.scenarios.slice(1)],
              }));
              showSnackbar(c.resetToast, "info");
            }}
          >
            <RotateCcw size={14} /> {c.resetBtn}
          </ActionButton>
        </div>
      </div>

      {/* Modes: Buy vs Rent vs Sub, Installment, Subscriptions */}
      {mode === "buy-rent-sub" && (
        <BuyRentSubPanel
          currency={cur}
          defaultPrice={activeScenario.purchasePrice}
          defaultDurationMonths={activeScenario.durationMonths}
        />
      )}

      {mode === "installment" && (
        <InstallmentVsCashPanel currency={cur} defaultPrice={activeScenario.purchasePrice} />
      )}

      {mode === "subscription" && <SubscriptionsPanel currency={cur} />}

      {/* Core Unified Workspace (Ownership / Cost Per Use / Work Hours) */}
      {(mode === "ownership" || mode === "cost-per-use" || mode === "work-hours") && (
        <div className={styles.mainGrid}>
          {/* Left Panel — Inputs */}
          <section className={styles.panel} aria-label={c.inputsAria}>
            <div className={styles.panelHeader}>
              <h2 className={styles.panelTitle}>
                <span className={styles.geoSquare} aria-hidden="true" />
                {mode === "work-hours"
                  ? c.panelTitles.workHours
                  : mode === "cost-per-use"
                    ? c.panelTitles.costPerUse
                    : c.panelTitles.ownership}
              </h2>
              <span style={{ fontSize: "12px", color: "var(--muted)", display: "inline-flex", alignItems: "center", gap: "4px" }}>
                <ShieldCheck size={13} /> {c.localOnly}
              </span>
            </div>

            <div className={styles.grid2}>
              <CustomSelect
                label={c.productCategory}
                layout="stacked"
                value={activeScenario.category}
                onChange={(v) =>
                  updateScenario((s) => ({ ...s, category: v as ProductCategoryId }))
                }
                options={CATEGORY_PRESETS.map((p) => ({
                  value: p.id,
                  label: (c.categoryLabels as Record<string, string>)[p.id] ?? p.label,
                }))}
              />
              <div className={styles.field}>
                <TextField
                  id="rc-name"
                  className={styles.input}
                  value={activeScenario.name}
                  onChange={(e) => updateScenario((s) => ({ ...s, name: e.target.value }))}
                  label={c.productName}
                />
              </div>
            </div>

            <div className={styles.grid2}>
              <div className={styles.field}>
                <TextField
                  id="rc-price"
                  inputMode="decimal"
                  className={styles.input}
                  placeholder={cur === "IDR" ? c.pricePlaceholderIdr : c.pricePlaceholderDefault}
                  value={priceDraft}
                  onChange={(e) => {
                    setPriceDraft(e.target.value);
                    const parsed = parseCurrencyInput(e.target.value, cur);
                    if (parsed !== null && parsed >= 0) {
                      updateScenario((s) => ({ ...s, purchasePrice: parsed }));
                    }
                  }}
                  label={c.purchasePrice.replace("{symbol}", CURRENCIES[cur].symbol)}
                />
              </div>

              <div className={styles.field}>
                <TextField
                  id="rc-resale"
                  inputMode="decimal"
                  className={styles.input}
                  placeholder="0"
                  value={resaleDraft}
                  onChange={(e) => {
                    setResaleDraft(e.target.value);
                    const parsed = parseCurrencyInput(e.target.value, cur);
                    if (parsed !== null && parsed >= 0) {
                      updateScenario((s) => ({ ...s, resaleValue: parsed }));
                    }
                  }}
                  label={c.resaleValue.replace("{symbol}", CURRENCIES[cur].symbol)}
                />
              </div>
            </div>

            <div className={styles.field}>
              <div className={styles.toolbarGroup} style={{ justifyContent: "space-between" }}>
                <label className={styles.label} htmlFor="rc-dur">
                  {c.ownershipDuration
                    .replace("{months}", String(activeScenario.durationMonths))
                    .replace("{years}", (activeScenario.durationMonths / 12).toFixed(1))}
                </label>
              </div>
              <RangeInput
                id="rc-dur"
                min={1}
                max={120}
                value={activeScenario.durationMonths}
                onChange={(e) =>
                  updateScenario((s) => ({
                    ...s,
                    durationMonths: Number(e.target.value) || 1,
                  }))
                }
              />
            </div>

            <div className={styles.grid3}>
              <div className={styles.field}>
                <label className={styles.label} htmlFor="rc-rec">{c.estMonthlyRecurring}</label>
                <NumberInput
                  id="rc-rec"
                  className={styles.input}
                  min={0}
                  value={activeScenario.quickRecurringMonthly}
                  onChange={(e) =>
                    updateScenario((s) => ({
                      ...s,
                      quickRecurringMonthly: Math.max(0, Number(e.target.value) || 0),
                    }))
                  }
                />
              </div>

              <div className={styles.field}>
                <label className={styles.label} htmlFor="rc-use-q">{c.usageFrequency}</label>
                <NumberInput
                  id="rc-use-q"
                  className={styles.input}
                  min={0}
                  value={activeScenario.usage.quantity}
                  onChange={(e) =>
                    updateScenario((s) => ({
                      ...s,
                      usage: { ...s.usage, quantity: Math.max(0, Number(e.target.value) || 0) },
                    }))
                  }
                />
              </div>

              <CustomSelect
                label={c.usageUnit}
                layout="stacked"
                value={activeScenario.usage.unit}
                onChange={(v) =>
                  updateScenario((s) => ({
                    ...s,
                    usage: { ...s.usage, unit: v as UsageFrequencyUnit },
                  }))
                }
                options={[
                  { value: "day", label: (c.usageUnits as Record<string, string>).day },
                  { value: "week", label: (c.usageUnits as Record<string, string>).week },
                  { value: "month", label: (c.usageUnits as Record<string, string>).month },
                  { value: "year", label: (c.usageUnits as Record<string, string>).year },
                  { value: "total", label: (c.usageUnits as Record<string, string>).total },
                ]}
              />
            </div>

            {/* Work Hours Income Context */}
            <Accordion
              open={mode === "work-hours" ? true : undefined}
              title={c.workHoursTitle}
              description={c.workHoursDesc}
              icon={<Clock size={15} />}
            >
              <div className={styles.field} style={{ gap: "10px" }}>
                <div className={styles.grid2}>
                  <div className={styles.field}>
                    <label className={styles.label}>{c.takeHomeIncome}</label>
                    <NumberInput
                      className={styles.input}
                      min={0}
                      value={activeScenario.income.takeHomeIncome}
                      onChange={(e) =>
                        updateScenario((s) => ({
                          ...s,
                          income: {
                            ...s.income,
                            takeHomeIncome: Math.max(0, Number(e.target.value) || 0),
                          },
                        }))
                      }
                    />
                  </div>
                  <CustomSelect
                    label={c.incomeFrequency}
                    layout="stacked"
                    value={activeScenario.income.incomeFrequency}
                    onChange={(v) =>
                      updateScenario((s) => ({
                        ...s,
                        income: { ...s.income, incomeFrequency: v as IncomeFrequency },
                      }))
                    }
                    options={[
                      { value: "monthly", label: (c.incomeFreqs as Record<string, string>).monthly },
                      { value: "weekly", label: (c.incomeFreqs as Record<string, string>).weekly },
                      { value: "annual", label: (c.incomeFreqs as Record<string, string>).annual },
                      { value: "hourly", label: (c.incomeFreqs as Record<string, string>).hourly },
                    ]}
                  />
                  <div className={styles.field}>
                    <label className={styles.label}>{c.workingDaysPerWeek}</label>
                    <NumberInput
                      className={styles.input}
                      min={1}
                      max={7}
                      value={activeScenario.income.workingDaysPerWeek}
                      onChange={(e) =>
                        updateScenario((s) => ({
                          ...s,
                          income: {
                            ...s.income,
                            workingDaysPerWeek: Math.max(1, Number(e.target.value) || 5),
                          },
                        }))
                      }
                    />
                  </div>
                  <div className={styles.field}>
                    <label className={styles.label}>{c.workingHoursPerDay}</label>
                    <NumberInput
                      className={styles.input}
                      min={1}
                      max={16}
                      value={activeScenario.income.workingHoursPerDay}
                      onChange={(e) =>
                        updateScenario((s) => ({
                          ...s,
                          income: {
                            ...s.income,
                            workingHoursPerDay: Math.max(1, Number(e.target.value) || 8),
                          },
                        }))
                      }
                    />
                  </div>
                  <div className={styles.field}>
                    <label className={styles.label}>{c.monthlyEssentialExpenses}</label>
                    <NumberInput
                      className={styles.input}
                      min={0}
                      value={activeScenario.income.monthlyEssentialExpenses}
                      onChange={(e) =>
                        updateScenario((s) => ({
                          ...s,
                          income: {
                            ...s.income,
                            monthlyEssentialExpenses: Math.max(0, Number(e.target.value) || 0),
                          },
                        }))
                      }
                    />
                  </div>
                  <div className={styles.field}>
                    <label className={styles.label}>{c.existingSavings}</label>
                    <NumberInput
                      className={styles.input}
                      min={0}
                      value={activeScenario.income.existingSavings}
                      onChange={(e) =>
                        updateScenario((s) => ({
                          ...s,
                          income: {
                            ...s.income,
                            existingSavings: Math.max(0, Number(e.target.value) || 0),
                          },
                        }))
                      }
                    />
                  </div>
                </div>
                <label className={styles.checkboxLabel}>
                  <Checkbox
                    checked={Boolean(activeScenario.income.persistIncome)}
                    onChange={(e) =>
                      updateScenario((s) => ({
                        ...s,
                        income: { ...s.income, persistIncome: e.target.checked },
                      }))
                    }
                  />
                  <span>{c.rememberIncome}</span>
                </label>
              </div>
            </Accordion>

            {/* Advanced Mode: Custom Cost Items + Energy + Transport + Opportunity */}
            <Accordion
              title={c.advancedTitle.replace("{count}", String(activeScenario.costItems.length))}
              description={c.advancedDesc}
            >
              <div className={styles.field} style={{ gap: "12px" }}>
                <div className={styles.toolbarGroup} style={{ justifyContent: "space-between" }}>
                  <span className={styles.label}>{c.customCostItems}</span>
                  <ActionButton size="sm" onClick={handleAddCostItem}>
                    <Plus size={14} /> {c.addExpense}
                  </ActionButton>
                </div>

                {activeScenario.costItems.map((item) => (
                  <div key={item.id} className={styles.costItemRow}>
                    <TextField
                      className={styles.input}
                      value={item.name}
                      onChange={(e) =>
                        updateScenario((s) => ({
                          ...s,
                          costItems: s.costItems.map((ci) =>
                            ci.id === item.id ? { ...ci, name: e.target.value } : ci
                          ),
                        }))
                      }
                      standalone
                    />
                    <NumberInput
                      className={styles.input}
                      min={0}
                      value={item.amount}
                      onChange={(e) =>
                        updateScenario((s) => ({
                          ...s,
                          costItems: s.costItems.map((ci) =>
                            ci.id === item.id ? { ...ci, amount: Math.max(0, Number(e.target.value) || 0) } : ci
                          ),
                        }))
                      }
                    />
                    <CustomSelect
                      value={item.frequency}
                      onChange={(v) =>
                        updateScenario((s) => ({
                          ...s,
                          costItems: s.costItems.map((ci) =>
                            ci.id === item.id ? { ...ci, frequency: v as CostFrequency } : ci
                          ),
                        }))
                      }
                      options={[
                        { value: "one-time", label: (c.freqOptions as Record<string, string>)["one-time"] },
                        { value: "daily", label: (c.freqOptions as Record<string, string>).daily },
                        { value: "weekly", label: (c.freqOptions as Record<string, string>).weekly },
                        { value: "monthly", label: (c.freqOptions as Record<string, string>).monthly },
                        { value: "quarterly", label: (c.freqOptions as Record<string, string>).quarterly },
                        { value: "annual", label: (c.freqOptions as Record<string, string>).annual },
                      ]}
                    />
                    <CustomSelect
                      value={item.category}
                      onChange={(v) =>
                        updateScenario((s) => ({
                          ...s,
                          costItems: s.costItems.map((ci) =>
                            ci.id === item.id ? { ...ci, category: v as CostItemCategory } : ci
                          ),
                        }))
                      }
                      options={[
                        { value: "accessories", label: (c.catOptions as Record<string, string>).accessories },
                        { value: "maintenance", label: (c.catOptions as Record<string, string>).maintenance },
                        { value: "consumables", label: (c.catOptions as Record<string, string>).consumables },
                        { value: "subscription", label: (c.catOptions as Record<string, string>).subscription },
                        { value: "energy", label: (c.catOptions as Record<string, string>).energy },
                        { value: "one-time", label: (c.catOptions as Record<string, string>)["one-time"] },
                        { value: "other", label: (c.catOptions as Record<string, string>).other },
                      ]}
                    />
                    <ActionButton
                      size="sm"
                      iconOnly
                      dangerHover
                      title={c.removeItemTitle}
                      onClick={() =>
                        updateScenario((s) => ({
                          ...s,
                          costItems: s.costItems.filter((ci) => ci.id !== item.id),
                        }))
                      }
                    >
                      <Trash2 size={14} />
                    </ActionButton>
                  </div>
                ))}

                {/* Energy Module */}
                <label className={styles.checkboxLabel}>
                  <Checkbox
                    checked={activeScenario.energy.enabled}
                    onChange={(e) =>
                      updateScenario((s) => ({
                        ...s,
                        energy: { ...s.energy, enabled: e.target.checked },
                      }))
                    }
                  />
                  <span>{c.includeEnergy}</span>
                </label>
                {activeScenario.energy.enabled && (
                  <div className={styles.grid3}>
                    <div className={styles.field}>
                      <label className={styles.label}>{c.avgPower}</label>
                      <NumberInput
                        className={styles.input}
                        value={activeScenario.energy.watts}
                        onChange={(e) =>
                          updateScenario((s) => ({
                            ...s,
                            energy: { ...s.energy, watts: Number(e.target.value) || 0 },
                          }))
                        }
                      />
                    </div>
                    <div className={styles.field}>
                      <label className={styles.label}>{c.hoursPerDay}</label>
                      <NumberInput
                        className={styles.input}
                        value={activeScenario.energy.hoursPerDay}
                        onChange={(e) =>
                          updateScenario((s) => ({
                            ...s,
                            energy: { ...s.energy, hoursPerDay: Number(e.target.value) || 0 },
                          }))
                        }
                      />
                    </div>
                    <div className={styles.field}>
                      <label className={styles.label}>{c.tariffKwh}</label>
                      <NumberInput
                        className={styles.input}
                        value={activeScenario.energy.pricePerKwh}
                        onChange={(e) =>
                          updateScenario((s) => ({
                            ...s,
                            energy: { ...s.energy, pricePerKwh: Number(e.target.value) || 0 },
                          }))
                        }
                      />
                    </div>
                  </div>
                )}

                {/* Hypothetical Opportunity Cost */}
                <label className={styles.checkboxLabel}>
                  <Checkbox
                    checked={activeScenario.opportunity.enabled}
                    onChange={(e) =>
                      updateScenario((s) => ({
                        ...s,
                        opportunity: { ...s.opportunity, enabled: e.target.checked },
                      }))
                    }
                  />
                  <span>{c.exploreOpportunity}</span>
                </label>
                {activeScenario.opportunity.enabled && (
                  <div className={styles.field}>
                    <label className={styles.label}>{c.hypotheticalReturn}</label>
                    <NumberInput
                      className={styles.input}
                      value={activeScenario.opportunity.annualReturnRate}
                      onChange={(e) =>
                        updateScenario((s) => ({
                          ...s,
                          opportunity: {
                            ...s.opportunity,
                            annualReturnRate: Number(e.target.value) || 0,
                          },
                        }))
                      }
                    />
                  </div>
                )}
              </div>
            </Accordion>
          </section>

          {/* Right Panel — Sticky Live Results */}
          <section className={`${styles.panel} ${styles.stickyResults}`} aria-label={c.resultsAria}>
            <div className={styles.panelHeader}>
              <h2 className={styles.panelTitle}>
                <span className={styles.geoSquare} aria-hidden="true" />
                {c.beyondPriceTag}
              </h2>
            </div>

            <div className={styles.realCostHeroBox}>
              <span className={styles.realCostLabel}>{c.estNetOwnershipCost}</span>
              <span className={styles.realCostValue}>
                {formatCurrency(result.netOwnershipCost, cur)}
              </span>
              <span className={styles.realCostDelta}>
                {c.stickerPricePrefix} {formatCurrency(result.purchasePrice, cur)} ·{" "}
                {c.netDiffLabel} {result.additionalNetCost >= 0 ? "+" : ""}
                {formatCurrency(result.additionalNetCost, cur)} (
                {result.additionalCostPercent >= 0 ? "+" : ""}
                {result.additionalCostPercent.toFixed(1)}%)
              </span>
            </div>

            <div className={styles.metricsGrid}>
              <div className={styles.metricCard}>
                <span className={styles.metricLabel}>{c.monthlyEquivalent}</span>
                <span className={styles.metricValue}>
                  {formatCurrency(result.monthlyEquivalent, cur)}
                </span>
              </div>
              <div className={styles.metricCard}>
                <span className={styles.metricLabel}>{c.costPerUse}</span>
                <span className={styles.metricValue}>
                  {result.costPerUse !== null ? formatCurrency(result.costPerUse, cur) : "—"}
                </span>
              </div>
              <div className={styles.metricCard}>
                <span className={styles.metricLabel}>{c.additionalExpenses}</span>
                <span className={styles.metricValue}>
                  {formatCurrency(result.totalAdditionalExpenses, cur)}
                </span>
              </div>
              <div className={styles.metricCard}>
                <span className={styles.metricLabel}>{c.workHoursRequired}</span>
                <span className={styles.metricValue}>
                  {result.workHoursRequired !== null
                    ? c.workHoursValue
                        .replace("{hrs}", result.workHoursRequired.toFixed(1))
                        .replace("{days}", result.workDaysRequired?.toFixed(1) ?? "0.0")
                    : c.enterIncome}
                </span>
              </div>
            </div>

            {result.savingsWarning && (
              <div className={styles.insightItem} role="status">
                {result.savingsWarning}
              </div>
            )}
            {result.monthsToSave !== null && (
              <div className={styles.insightItem}>
                {c.savingsTimelinePrefix}{" "}
                <strong>
                  {c.savingsMonths.replace("{months}", result.monthsToSave.toFixed(1))}
                </strong>{" "}
                {c.savingsTimelineSuffix}
              </div>
            )}

            {result.opportunitySummary && (
              <div className={styles.insightItem}>
                <strong>{c.opportunityTitle}</strong>{" "}
                {c.opportunityBody
                  .replace("{price}", formatCurrency(result.purchasePrice, cur))
                  .replace("{rate}", String(activeScenario.opportunity.annualReturnRate))
                  .replace("{years}", (activeScenario.durationMonths / 12).toFixed(1))
                  .replace("{fv}", formatCurrency(result.opportunitySummary.futureValue, cur))
                  .replace("{growth}", formatCurrency(result.opportunitySummary.forgoneGrowth, cur))}
              </div>
            )}

            <CostBreakdownChart result={result} currency={cur} />

            <CumulativeTimelineChart timeline={result.cumulativeTimeline} currency={cur} />

            {insights.length > 0 && (
              <div style={{ display: "flex", flexDirection: "column", gap: "6px" }}>
                {insights.map((line, i) => (
                  <div key={i} className={styles.insightItem}>
                    {line}
                  </div>
                ))}
              </div>
            )}

            <Accordion title={c.howCalculatedTitle} description={c.howCalculatedDesc}>
              <div style={{ fontSize: "12.5px", lineHeight: 1.6, color: "var(--muted)" }}>
                <div>
                  <strong>{c.formulaLabel}</strong> {c.formulaText}
                </div>
                <div>
                  {formatCurrency(result.purchasePrice, cur)} +{" "}
                  {formatCurrency(result.totalAdditionalExpenses, cur)} -{" "}
                  {formatCurrency(result.resaleRecovery, cur)} ={" "}
                  <strong>{formatCurrency(result.netOwnershipCost, cur)}</strong>
                </div>
                <div style={{ marginTop: "6px" }}>{c.formulaDisclaimer}</div>
              </div>
            </Accordion>

            <div className={styles.toolbarGroup}>
              <ActionButton
                size="sm"
                variant="primary"
                onClick={async () => {
                  const blob = await exportRealCostPdfBlob(activeScenario, result, insights);
                  downloadBlob(blob, `${activeScenario.name || "real-cost"}.pdf`);
                  showSnackbar(c.pdfToast, "success");
                }}
              >
                <FileDown size={14} /> {c.pdfBtn}
              </ActionButton>
              <ActionButton
                size="sm"
                onClick={() => {
                  const csv = exportRealCostCsv(activeScenario, result);
                  downloadBlob(new Blob([csv], { type: "text/csv" }), `${activeScenario.name || "real-cost"}.csv`);
                }}
              >
                <Download size={14} /> {c.csvBtn}
              </ActionButton>
              <ActionButton
                size="sm"
                onClick={() => {
                  const json = JSON.stringify(store.scenarios, null, 2);
                  downloadBlob(new Blob([json], { type: "application/json" }), "ramupod-real-cost-backup.json");
                }}
              >
                {c.jsonBtn}
              </ActionButton>
              <ActionButton
                size="sm"
                variant="danger"
                onClick={() => {
                  clearRealCostStore();
                  const def = createDefaultScenario();
                  setStore({ version: 1, activeId: def.id, scenarios: [def] });
                  showSnackbar(c.clearedToast, "info");
                }}
              >
                <Trash2 size={14} /> {c.deleteDataBtn}
              </ActionButton>
            </div>
          </section>
        </div>
      )}

      {/* Below Main Workspace: Comparison, Break-Even & Shareable Cards */}
      <div ref={compareRef}>
        <ComparisonStudio
          scenarios={store.scenarios}
          activeScenario={activeScenario}
          activeResult={result}
          onSelectScenarioForEdit={editComparisonScenario}
          onDuplicateScenario={handleDuplicateOption}
          onAddBlankScenario={addBlankComparisonScenario}
          onNotify={showSnackbar}
        />
      </div>

      <RealCostGuide />

      <Snackbar snackbar={snackbar} onDismiss={dismissSnackbar} />
    </main>
  );
}
