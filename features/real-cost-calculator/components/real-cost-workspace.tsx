"use client";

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

const copyByLocale = {
  en: {
    defaultItemName: "Maintenance / Accessory",
    optionBSuffix: "(Option B)",
    duplicatedToast: "Scenario duplicated for comparison.",
    heroAria: "Real Cost Calculator",
    tagline: "Look beyond the price tag",
    heroTitle: "Real Cost Calculator",
    heroDesc:
      "Discover what things really cost — beyond the price tag. Calculate Total Cost of Ownership, cost per use, working hours, installments, and break-even points locally.",
    calculateBtn: "Calculate Real Cost",
    compareBtn: "Compare Two Options",
    loadExampleAria: "Load illustrative example",
    loadExamplePlaceholder: "Load Example Scenario...",
    exampleLabels: {
      smartphone: "Smartphone (Illustrative)",
      laptop: "Work Laptop (Illustrative)",
      "coffee-machine": "Coffee Machine (Illustrative)",
      motorcycle: "Commuter Motorcycle (Illustrative)",
    } as Record<string, string>,
    tagLayers: {
      sticker: "Sticker Price",
      visible: "Visible",
      accMaint: "+ Accessories & Maintenance",
      overTime: "Over Time",
      subsEnergy: "+ Subscriptions & Energy",
      recurring: "Recurring",
      resale: "- Resale Value",
      netRealCost: "Net Real Cost",
    },
    modeAria: "Calculation mode",
    modes: {
      ownership: "Real Ownership Cost",
      "cost-per-use": "Cost Per Use",
      "work-hours": "Work Hours",
      "buy-rent-sub": "Buy vs Rent vs Sub",
      installment: "Installment vs Cash",
      subscription: "Subscriptions",
    },
    currencyAria: "Currency",
    resetToast: "Calculator reset.",
    resetBtn: "Reset",
    inputsAria: "Cost inputs",
    panelTitles: {
      workHours: "Purchase & Income Inputs",
      costPerUse: "Price & Usage Inputs",
      ownership: "Quick Calculate",
    },
    localOnly: "Local only",
    productCategory: "Product Category",
    categoryLabels: {
      smartphone: "Smartphone",
      laptop: "Laptop & Computer",
      motorcycle: "Motorcycle",
      car: "Car",
      clothing: "Clothing & Shoes",
      appliances: "Home Appliances",
      printer: "Printer",
      "coffee-machine": "Coffee Machine",
      subscription: "Subscription & Software",
      custom: "Custom Product / Service",
    } as Record<string, string>,
    productName: "Product or Service Name",
    purchasePrice: (symbol: string) => `Purchase Price (${symbol})`,
    pricePlaceholderIdr: "e.g. 15.000.000",
    pricePlaceholderDefault: "e.g. 1,200",
    resaleValue: (symbol: string) => `Estimated Resale Value (${symbol})`,
    ownershipDuration: (months: number, years: string) =>
      `Ownership Duration (${months} months / ${years} yrs)`,
    estMonthlyRecurring: "Est. Monthly Recurring",
    usageFrequency: "Usage Frequency",
    usageUnit: "Usage Unit",
    usageUnits: {
      day: "Uses / Day",
      week: "Uses / Week",
      month: "Uses / Month",
      year: "Uses / Year",
      total: "Total Lifetime Uses",
    },
    workHoursTitle: "Work Hours & Savings Timeline",
    workHoursDesc:
      "Convert price into working hours and months to save (income not saved by default)",
    takeHomeIncome: "Take-Home Income",
    incomeFrequency: "Income Frequency",
    incomeFreqs: {
      monthly: "Monthly",
      weekly: "Weekly",
      annual: "Annual",
      hourly: "Hourly",
    },
    workingDaysPerWeek: "Working Days / Week",
    workingHoursPerDay: "Working Hours / Day",
    monthlyEssentialExpenses: "Monthly Essential Expenses",
    existingSavings: "Existing Savings",
    rememberIncome: "Remember income locally (off by default for privacy)",
    advancedTitle: (count: number) => `Advanced Expense Items (${count}) & Modules`,
    advancedDesc:
      "One-time, recurring, maintenance, electricity, transport, and hypothetical opportunity cost",
    customCostItems: "Custom Cost Items",
    addExpense: "Add Expense",
    freqOptions: {
      "one-time": "One-Time",
      daily: "Daily",
      weekly: "Weekly",
      monthly: "Monthly",
      quarterly: "Quarterly",
      annual: "Annual",
    },
    catOptions: {
      accessories: "Accessories",
      maintenance: "Maintenance",
      consumables: "Consumables",
      subscription: "Subscription",
      energy: "Energy",
      "one-time": "Tax / Fee",
      other: "Other",
    },
    removeItemTitle: "Remove item",
    includeEnergy: "Include Electricity / Energy Cost",
    avgPower: "Avg Power (Watts)",
    hoursPerDay: "Hours / Day",
    tariffKwh: "Tariff / kWh",
    exploreOpportunity: "Explore Hypothetical Opportunity Cost (shown separately)",
    hypotheticalReturn: "Hypothetical Annual Return (%)",
    resultsAria: "Real Cost Results",
    beyondPriceTag: "Beyond the Price Tag",
    estNetOwnershipCost: "Estimated Net Ownership Cost",
    stickerPricePrefix: "Sticker price:",
    netDiffLabel: "Net difference:",
    monthlyEquivalent: "Monthly Equivalent",
    costPerUse: "Cost Per Use",
    additionalExpenses: "Additional Expenses",
    workHoursRequired: "Work Hours Required",
    workHoursValue: (hrs: string, days: string) => `${hrs} hrs (${days} d)`,
    enterIncome: "Enter income",
    savingsTimelinePrefix: "Estimated savings timeline:",
    savingsMonths: (months: string) => `${months} months`,
    savingsTimelineSuffix: "based on your available monthly savings.",
    opportunityTitle: "Hypothetical Opportunity Cost (not guaranteed):",
    opportunityBody: (price: string, rate: number, years: string, fv: string, growth: string) =>
      `Investing ${price} at ${rate}%/yr over ${years} yrs would equal ${fv} (forgone growth: ${growth}).`,
    howCalculatedTitle: "How this is calculated",
    howCalculatedDesc: "Transparent formula & breakdown",
    formulaLabel: "Formula:",
    formulaText: "Purchase Price + Additional Expenses - Resale Value = Net Ownership Cost",
    formulaDisclaimer: "Results are estimates based solely on your entered assumptions.",
    pdfToast: "PDF report exported.",
    pdfBtn: "PDF Report",
    csvBtn: "CSV",
    jsonBtn: "JSON Backup",
    clearedToast: "Local data cleared.",
    deleteDataBtn: "Delete Data",
  },
  id: {
    defaultItemName: "Perawatan / Aksesori",
    optionBSuffix: "(Opsi B)",
    duplicatedToast: "Skenario diduplikasi untuk perbandingan.",
    heroAria: "Kalkulator Biaya Nyata",
    tagline: "Lihat lebih dari sekadar label harga",
    heroTitle: "Kalkulator Biaya Nyata",
    heroDesc:
      "Cari tahu berapa biaya sebenarnya — di balik label harga. Hitung Total Biaya Kepemilikan, biaya per pemakaian, jam kerja, cicilan, dan titik impas secara lokal.",
    calculateBtn: "Hitung Biaya Nyata",
    compareBtn: "Bandingkan Dua Opsi",
    loadExampleAria: "Muat contoh skenario",
    loadExamplePlaceholder: "Muat Contoh Skenario...",
    exampleLabels: {
      smartphone: "Smartphone (Contoh)",
      laptop: "Laptop Kerja (Contoh)",
      "coffee-machine": "Mesin Kopi (Contoh)",
      motorcycle: "Motor Harian (Contoh)",
    } as Record<string, string>,
    tagLayers: {
      sticker: "Harga Label",
      visible: "Terlihat",
      accMaint: "+ Aksesori & Perawatan",
      overTime: "Seiring Waktu",
      subsEnergy: "+ Langganan & Listrik",
      recurring: "Rutin",
      resale: "- Nilai Jual Kembali",
      netRealCost: "Biaya Nyata Bersih",
    },
    modeAria: "Mode perhitungan",
    modes: {
      ownership: "Biaya Kepemilikan Nyata",
      "cost-per-use": "Biaya per Pemakaian",
      "work-hours": "Jam Kerja",
      "buy-rent-sub": "Beli vs Sewa vs Langganan",
      installment: "Cicilan vs Tunai",
      subscription: "Langganan",
    },
    currencyAria: "Mata uang",
    resetToast: "Kalkulator direset.",
    resetBtn: "Reset",
    inputsAria: "Input biaya",
    panelTitles: {
      workHours: "Input Pembelian & Penghasilan",
      costPerUse: "Input Harga & Pemakaian",
      ownership: "Hitung Cepat",
    },
    localOnly: "Lokal saja",
    productCategory: "Kategori Produk",
    categoryLabels: {
      smartphone: "Smartphone",
      laptop: "Laptop & Komputer",
      motorcycle: "Sepeda Motor",
      car: "Mobil",
      clothing: "Pakaian & Sepatu",
      appliances: "Peralatan Rumah Tangga",
      printer: "Printer",
      "coffee-machine": "Mesin Kopi",
      subscription: "Langganan & Perangkat Lunak",
      custom: "Produk / Layanan Kustom",
    } as Record<string, string>,
    productName: "Nama Produk atau Layanan",
    purchasePrice: (symbol: string) => `Harga Beli (${symbol})`,
    pricePlaceholderIdr: "mis. 15.000.000",
    pricePlaceholderDefault: "mis. 1,200",
    resaleValue: (symbol: string) => `Perkiraan Nilai Jual Kembali (${symbol})`,
    ownershipDuration: (months: number, years: string) =>
      `Lama Kepemilikan (${months} bulan / ${years} thn)`,
    estMonthlyRecurring: "Perkiraan Biaya Rutin / Bln",
    usageFrequency: "Frekuensi Pemakaian",
    usageUnit: "Satuan Pemakaian",
    usageUnits: {
      day: "Pakai / Hari",
      week: "Pakai / Minggu",
      month: "Pakai / Bulan",
      year: "Pakai / Tahun",
      total: "Total Pemakaian",
    },
    workHoursTitle: "Jam Kerja & Estimasi Waktu Menabung",
    workHoursDesc:
      "Konversi harga ke jam kerja dan bulan menabung (penghasilan tidak disimpan secara default)",
    takeHomeIncome: "Penghasilan Bersih",
    incomeFrequency: "Periode Penghasilan",
    incomeFreqs: {
      monthly: "Bulanan",
      weekly: "Mingguan",
      annual: "Tahunan",
      hourly: "Per Jam",
    },
    workingDaysPerWeek: "Hari Kerja / Minggu",
    workingHoursPerDay: "Jam Kerja / Hari",
    monthlyEssentialExpenses: "Pengeluaran Pokok Bulanan",
    existingSavings: "Tabungan Saat Ini",
    rememberIncome: "Simpan penghasilan secara lokal (nonaktif secara default demi privasi)",
    advancedTitle: (count: number) => `Item Pengeluaran Lanjutan (${count}) & Modul`,
    advancedDesc:
      "Biaya sekali bayar, rutin, perawatan, listrik, transportasi, dan biaya peluang hipotetis",
    customCostItems: "Item Biaya Kustom",
    addExpense: "Tambah Biaya",
    freqOptions: {
      "one-time": "Sekali Bayar",
      daily: "Harian",
      weekly: "Mingguan",
      monthly: "Bulanan",
      quarterly: "Triwulanan",
      annual: "Tahunan",
    },
    catOptions: {
      accessories: "Aksesori",
      maintenance: "Perawatan",
      consumables: "Bahan Habis Pakai",
      subscription: "Langganan",
      energy: "Energi / Listrik",
      "one-time": "Pajak / Biaya Admin",
      other: "Lainnya",
    },
    removeItemTitle: "Hapus item",
    includeEnergy: "Sertakan Biaya Listrik / Energi",
    avgPower: "Daya Rata-rata (Watt)",
    hoursPerDay: "Jam / Hari",
    tariffKwh: "Tarif / kWh",
    exploreOpportunity: "Hitung Biaya Peluang Hipotetis (ditampilkan terpisah)",
    hypotheticalReturn: "Perkiraan Imbal Hasil Tahunan (%)",
    resultsAria: "Hasil Biaya Nyata",
    beyondPriceTag: "Di Balik Label Harga",
    estNetOwnershipCost: "Perkiraan Biaya Kepemilikan Bersih",
    stickerPricePrefix: "Harga label:",
    netDiffLabel: "Selisih bersih:",
    monthlyEquivalent: "Rata-rata per Bulan",
    costPerUse: "Biaya per Pemakaian",
    additionalExpenses: "Biaya Tambahan",
    workHoursRequired: "Jam Kerja yang Dibutuhkan",
    workHoursValue: (hrs: string, days: string) => `${hrs} jam (${days} hr)`,
    enterIncome: "Isi penghasilan",
    savingsTimelinePrefix: "Perkiraan waktu menabung:",
    savingsMonths: (months: string) => `${months} bulan`,
    savingsTimelineSuffix: "berdasarkan sisa tabungan bulanan Anda.",
    opportunityTitle: "Biaya Peluang Hipotetis (tidak dijamin):",
    opportunityBody: (price: string, rate: number, years: string, fv: string, growth: string) =>
      `Menginvestasikan ${price} dengan imbal hasil ${rate}%/thn selama ${years} thn berpotensi menjadi ${fv} (potensi pertumbuhan: ${growth}).`,
    howCalculatedTitle: "Cara perhitungannya",
    howCalculatedDesc: "Rumus & rincian transparan",
    formulaLabel: "Rumus:",
    formulaText: "Harga Beli + Biaya Tambahan - Nilai Jual Kembali = Biaya Kepemilikan Bersih",
    formulaDisclaimer: "Hasil merupakan estimasi berdasarkan asumsi yang Anda masukkan.",
    pdfToast: "Laporan PDF berhasil diekspor.",
    pdfBtn: "Laporan PDF",
    csvBtn: "CSV",
    jsonBtn: "Cadangan JSON",
    clearedToast: "Data lokal dihapus.",
    deleteDataBtn: "Hapus Data",
  },
} as const;

export function RealCostWorkspace() {
  const { locale } = useI18n();
  const copy = copyByLocale[locale];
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
      name: copy.defaultItemName,
      category: "maintenance",
      amount: 0,
      frequency: "annual",
      startMonth: 1,
    };
    updateScenario((s) => ({ ...s, costItems: [...s.costItems, newItem] }));
  };

  const handleDuplicateOption = () => {
    const copyScenario: CostScenario = {
      ...activeScenario,
      id: createScenarioId("rc"),
      name: `${activeScenario.name} ${copy.optionBSuffix}`,
      updatedAt: Date.now(),
    };
    setStore((prev) => ({
      ...prev,
      activeId: copyScenario.id,
      scenarios: [...prev.scenarios, copyScenario],
    }));
    showSnackbar(copy.duplicatedToast, "success");
  };

  const cur = activeScenario.currency;

  return (
    <main className={`workspace-page page-width ${styles.workspace}`}>
      {/* Compact Geometric Price-Tag Hero */}
      <section className={styles.heroCard} aria-label={copy.heroAria}>
        <div className={styles.heroCopy}>
          <span className={styles.taglinePill}>
            <Tag size={13} aria-hidden="true" />
            {copy.tagline}
          </span>
          <h1 className={styles.heroTitle}>{copy.heroTitle}</h1>
          <p className={styles.heroDesc}>{copy.heroDesc}</p>
          <div className={styles.heroActions}>
            <ActionButton
              variant="primary"
              size="sm"
              onClick={() => calcRef.current?.scrollIntoView({ behavior: "smooth" })}
            >
              <Calculator size={15} /> {copy.calculateBtn}
            </ActionButton>
            <ActionButton
              size="sm"
              onClick={() => compareRef.current?.scrollIntoView({ behavior: "smooth" })}
            >
              <Scale size={15} /> {copy.compareBtn}
            </ActionButton>
            <CustomSelect
              ariaLabel={copy.loadExampleAria}
              value=""
              onChange={handleLoadExample}
              options={[
                { value: "", label: copy.loadExamplePlaceholder },
                ...ILLUSTRATIVE_EXAMPLES.map((ex) => ({
                  value: ex.id,
                  label: copy.exampleLabels[ex.id] ?? ex.label,
                })),
              ]}
            />
          </div>
        </div>

        {/* Geometric Layered Price Tag Illustration */}
        <div className={styles.priceTagVisual} aria-hidden="true">
          <div className={styles.tagLayer} style={{ background: "var(--palette-lime)" }}>
            <span>{copy.tagLayers.sticker}</span>
            <span>{copy.tagLayers.visible}</span>
          </div>
          <div className={styles.tagLayer} style={{ background: "var(--palette-orange)" }}>
            <span>{copy.tagLayers.accMaint}</span>
            <span>{copy.tagLayers.overTime}</span>
          </div>
          <div className={styles.tagLayer} style={{ background: "var(--palette-lilac)" }}>
            <span>{copy.tagLayers.subsEnergy}</span>
            <span>{copy.tagLayers.recurring}</span>
          </div>
          <div className={styles.tagLayer} style={{ background: "var(--palette-green)" }}>
            <span>{copy.tagLayers.resale}</span>
            <span>{copy.tagLayers.netRealCost}</span>
          </div>
        </div>
      </section>

      {/* Mode Switcher & Scenario Controls */}
      <div className={styles.toolbar} ref={calcRef}>
        <SegmentedTabs<CalculationMode>
          size="sm"
          ariaLabel={copy.modeAria}
          value={mode}
          onChange={setMode}
          options={[
            { value: "ownership", label: copy.modes.ownership },
            { value: "cost-per-use", label: copy.modes["cost-per-use"] },
            { value: "work-hours", label: copy.modes["work-hours"] },
            { value: "buy-rent-sub", label: copy.modes["buy-rent-sub"] },
            { value: "installment", label: copy.modes.installment },
            { value: "subscription", label: copy.modes.subscription },
          ]}
        />

        <div className={styles.toolbarGroup}>
          <CustomSelect
            ariaLabel={copy.currencyAria}
            value={cur}
            onChange={(v) => updateScenario((s) => ({ ...s, currency: v as CurrencyCode }))}
            options={Object.values(CURRENCIES).map((c) => ({
              value: c.code,
              label: `${c.code} (${c.symbol})`,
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
              showSnackbar(copy.resetToast, "info");
            }}
          >
            <RotateCcw size={14} /> {copy.resetBtn}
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
          <section className={styles.panel} aria-label={copy.inputsAria}>
            <div className={styles.panelHeader}>
              <h2 className={styles.panelTitle}>
                <span className={styles.geoSquare} aria-hidden="true" />
                {mode === "work-hours"
                  ? copy.panelTitles.workHours
                  : mode === "cost-per-use"
                    ? copy.panelTitles.costPerUse
                    : copy.panelTitles.ownership}
              </h2>
              <span style={{ fontSize: "12px", color: "var(--muted)", display: "inline-flex", alignItems: "center", gap: "4px" }}>
                <ShieldCheck size={13} /> {copy.localOnly}
              </span>
            </div>

            <div className={styles.grid2}>
              <CustomSelect
                label={copy.productCategory}
                layout="stacked"
                value={activeScenario.category}
                onChange={(v) =>
                  updateScenario((s) => ({ ...s, category: v as ProductCategoryId }))
                }
                options={CATEGORY_PRESETS.map((p) => ({
                  value: p.id,
                  label: copy.categoryLabels[p.id] ?? p.label,
                }))}
              />
              <div className={styles.field}>
                <label className={styles.label} htmlFor="rc-name">{copy.productName}</label>
                <input
                  id="rc-name"
                  type="text"
                  className={styles.input}
                  value={activeScenario.name}
                  onChange={(e) => updateScenario((s) => ({ ...s, name: e.target.value }))}
                />
              </div>
            </div>

            <div className={styles.grid2}>
              <div className={styles.field}>
                <label className={styles.label} htmlFor="rc-price">
                  {copy.purchasePrice(CURRENCIES[cur].symbol)}
                </label>
                <input
                  id="rc-price"
                  type="text"
                  inputMode="decimal"
                  className={styles.input}
                  placeholder={cur === "IDR" ? copy.pricePlaceholderIdr : copy.pricePlaceholderDefault}
                  value={priceDraft}
                  onChange={(e) => {
                    setPriceDraft(e.target.value);
                    const parsed = parseCurrencyInput(e.target.value, cur);
                    if (parsed !== null && parsed >= 0) {
                      updateScenario((s) => ({ ...s, purchasePrice: parsed }));
                    }
                  }}
                />
              </div>

              <div className={styles.field}>
                <label className={styles.label} htmlFor="rc-resale">
                  {copy.resaleValue(CURRENCIES[cur].symbol)}
                </label>
                <input
                  id="rc-resale"
                  type="text"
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
                />
              </div>
            </div>

            <div className={styles.field}>
              <div className={styles.toolbarGroup} style={{ justifyContent: "space-between" }}>
                <label className={styles.label} htmlFor="rc-dur">
                  {copy.ownershipDuration(
                    activeScenario.durationMonths,
                    (activeScenario.durationMonths / 12).toFixed(1)
                  )}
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
                <label className={styles.label} htmlFor="rc-rec">{copy.estMonthlyRecurring}</label>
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
                <label className={styles.label} htmlFor="rc-use-q">{copy.usageFrequency}</label>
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
                label={copy.usageUnit}
                layout="stacked"
                value={activeScenario.usage.unit}
                onChange={(v) =>
                  updateScenario((s) => ({
                    ...s,
                    usage: { ...s.usage, unit: v as UsageFrequencyUnit },
                  }))
                }
                options={[
                  { value: "day", label: copy.usageUnits.day },
                  { value: "week", label: copy.usageUnits.week },
                  { value: "month", label: copy.usageUnits.month },
                  { value: "year", label: copy.usageUnits.year },
                  { value: "total", label: copy.usageUnits.total },
                ]}
              />
            </div>

            {/* Work Hours Income Context */}
            <Accordion
              open={mode === "work-hours" ? true : undefined}
              title={copy.workHoursTitle}
              description={copy.workHoursDesc}
              icon={<Clock size={15} />}
            >
              <div className={styles.field} style={{ gap: "10px" }}>
                <div className={styles.grid2}>
                  <div className={styles.field}>
                    <label className={styles.label}>{copy.takeHomeIncome}</label>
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
                    label={copy.incomeFrequency}
                    layout="stacked"
                    value={activeScenario.income.incomeFrequency}
                    onChange={(v) =>
                      updateScenario((s) => ({
                        ...s,
                        income: { ...s.income, incomeFrequency: v as IncomeFrequency },
                      }))
                    }
                    options={[
                      { value: "monthly", label: copy.incomeFreqs.monthly },
                      { value: "weekly", label: copy.incomeFreqs.weekly },
                      { value: "annual", label: copy.incomeFreqs.annual },
                      { value: "hourly", label: copy.incomeFreqs.hourly },
                    ]}
                  />
                  <div className={styles.field}>
                    <label className={styles.label}>{copy.workingDaysPerWeek}</label>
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
                    <label className={styles.label}>{copy.workingHoursPerDay}</label>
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
                    <label className={styles.label}>{copy.monthlyEssentialExpenses}</label>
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
                    <label className={styles.label}>{copy.existingSavings}</label>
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
                  <span>{copy.rememberIncome}</span>
                </label>
              </div>
            </Accordion>

            {/* Advanced Mode: Custom Cost Items + Energy + Transport + Opportunity */}
            <Accordion
              title={copy.advancedTitle(activeScenario.costItems.length)}
              description={copy.advancedDesc}
            >
              <div className={styles.field} style={{ gap: "12px" }}>
                <div className={styles.toolbarGroup} style={{ justifyContent: "space-between" }}>
                  <span className={styles.label}>{copy.customCostItems}</span>
                  <ActionButton size="sm" onClick={handleAddCostItem}>
                    <Plus size={14} /> {copy.addExpense}
                  </ActionButton>
                </div>

                {activeScenario.costItems.map((item) => (
                  <div key={item.id} className={styles.costItemRow}>
                    <input
                      type="text"
                      className={styles.input}
                      value={item.name}
                      onChange={(e) =>
                        updateScenario((s) => ({
                          ...s,
                          costItems: s.costItems.map((c) =>
                            c.id === item.id ? { ...c, name: e.target.value } : c
                          ),
                        }))
                      }
                    />
                    <NumberInput
                      className={styles.input}
                      min={0}
                      value={item.amount}
                      onChange={(e) =>
                        updateScenario((s) => ({
                          ...s,
                          costItems: s.costItems.map((c) =>
                            c.id === item.id ? { ...c, amount: Math.max(0, Number(e.target.value) || 0) } : c
                          ),
                        }))
                      }
                    />
                    <CustomSelect
                      value={item.frequency}
                      onChange={(v) =>
                        updateScenario((s) => ({
                          ...s,
                          costItems: s.costItems.map((c) =>
                            c.id === item.id ? { ...c, frequency: v as CostFrequency } : c
                          ),
                        }))
                      }
                      options={[
                        { value: "one-time", label: copy.freqOptions["one-time"] },
                        { value: "daily", label: copy.freqOptions.daily },
                        { value: "weekly", label: copy.freqOptions.weekly },
                        { value: "monthly", label: copy.freqOptions.monthly },
                        { value: "quarterly", label: copy.freqOptions.quarterly },
                        { value: "annual", label: copy.freqOptions.annual },
                      ]}
                    />
                    <CustomSelect
                      value={item.category}
                      onChange={(v) =>
                        updateScenario((s) => ({
                          ...s,
                          costItems: s.costItems.map((c) =>
                            c.id === item.id ? { ...c, category: v as CostItemCategory } : c
                          ),
                        }))
                      }
                      options={[
                        { value: "accessories", label: copy.catOptions.accessories },
                        { value: "maintenance", label: copy.catOptions.maintenance },
                        { value: "consumables", label: copy.catOptions.consumables },
                        { value: "subscription", label: copy.catOptions.subscription },
                        { value: "energy", label: copy.catOptions.energy },
                        { value: "one-time", label: copy.catOptions["one-time"] },
                        { value: "other", label: copy.catOptions.other },
                      ]}
                    />
                    <ActionButton
                      size="sm"
                      iconOnly
                      dangerHover
                      title={copy.removeItemTitle}
                      onClick={() =>
                        updateScenario((s) => ({
                          ...s,
                          costItems: s.costItems.filter((c) => c.id !== item.id),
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
                  <span>{copy.includeEnergy}</span>
                </label>
                {activeScenario.energy.enabled && (
                  <div className={styles.grid3}>
                    <div className={styles.field}>
                      <label className={styles.label}>{copy.avgPower}</label>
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
                      <label className={styles.label}>{copy.hoursPerDay}</label>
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
                      <label className={styles.label}>{copy.tariffKwh}</label>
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
                  <span>{copy.exploreOpportunity}</span>
                </label>
                {activeScenario.opportunity.enabled && (
                  <div className={styles.field}>
                    <label className={styles.label}>{copy.hypotheticalReturn}</label>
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
          <section className={`${styles.panel} ${styles.stickyResults}`} aria-label={copy.resultsAria}>
            <div className={styles.panelHeader}>
              <h2 className={styles.panelTitle}>
                <span className={styles.geoSquare} aria-hidden="true" />
                {copy.beyondPriceTag}
              </h2>
            </div>

            <div className={styles.realCostHeroBox}>
              <span className={styles.realCostLabel}>{copy.estNetOwnershipCost}</span>
              <span className={styles.realCostValue}>
                {formatCurrency(result.netOwnershipCost, cur)}
              </span>
              <span className={styles.realCostDelta}>
                {copy.stickerPricePrefix} {formatCurrency(result.purchasePrice, cur)} ·{" "}
                {copy.netDiffLabel} {result.additionalNetCost >= 0 ? "+" : ""}
                {formatCurrency(result.additionalNetCost, cur)} (
                {result.additionalCostPercent >= 0 ? "+" : ""}
                {result.additionalCostPercent.toFixed(1)}%)
              </span>
            </div>

            <div className={styles.metricsGrid}>
              <div className={styles.metricCard}>
                <span className={styles.metricLabel}>{copy.monthlyEquivalent}</span>
                <span className={styles.metricValue}>
                  {formatCurrency(result.monthlyEquivalent, cur)}
                </span>
              </div>
              <div className={styles.metricCard}>
                <span className={styles.metricLabel}>{copy.costPerUse}</span>
                <span className={styles.metricValue}>
                  {result.costPerUse !== null ? formatCurrency(result.costPerUse, cur) : "—"}
                </span>
              </div>
              <div className={styles.metricCard}>
                <span className={styles.metricLabel}>{copy.additionalExpenses}</span>
                <span className={styles.metricValue}>
                  {formatCurrency(result.totalAdditionalExpenses, cur)}
                </span>
              </div>
              <div className={styles.metricCard}>
                <span className={styles.metricLabel}>{copy.workHoursRequired}</span>
                <span className={styles.metricValue}>
                  {result.workHoursRequired !== null
                    ? copy.workHoursValue(
                        result.workHoursRequired.toFixed(1),
                        result.workDaysRequired?.toFixed(1) ?? "0.0"
                      )
                    : copy.enterIncome}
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
                {copy.savingsTimelinePrefix}{" "}
                <strong>{copy.savingsMonths(result.monthsToSave.toFixed(1))}</strong>{" "}
                {copy.savingsTimelineSuffix}
              </div>
            )}

            {result.opportunitySummary && (
              <div className={styles.insightItem}>
                <strong>{copy.opportunityTitle}</strong>{" "}
                {copy.opportunityBody(
                  formatCurrency(result.purchasePrice, cur),
                  activeScenario.opportunity.annualReturnRate,
                  (activeScenario.durationMonths / 12).toFixed(1),
                  formatCurrency(result.opportunitySummary.futureValue, cur),
                  formatCurrency(result.opportunitySummary.forgoneGrowth, cur)
                )}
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

            <Accordion title={copy.howCalculatedTitle} description={copy.howCalculatedDesc}>
              <div style={{ fontSize: "12.5px", lineHeight: 1.6, color: "var(--muted)" }}>
                <div>
                  <strong>{copy.formulaLabel}</strong> {copy.formulaText}
                </div>
                <div>
                  {formatCurrency(result.purchasePrice, cur)} +{" "}
                  {formatCurrency(result.totalAdditionalExpenses, cur)} -{" "}
                  {formatCurrency(result.resaleRecovery, cur)} ={" "}
                  <strong>{formatCurrency(result.netOwnershipCost, cur)}</strong>
                </div>
                <div style={{ marginTop: "6px" }}>{copy.formulaDisclaimer}</div>
              </div>
            </Accordion>

            <div className={styles.toolbarGroup}>
              <ActionButton
                size="sm"
                variant="primary"
                onClick={async () => {
                  const blob = await exportRealCostPdfBlob(activeScenario, result, insights);
                  downloadBlob(blob, `${activeScenario.name || "real-cost"}.pdf`);
                  showSnackbar(copy.pdfToast, "success");
                }}
              >
                <FileDown size={14} /> {copy.pdfBtn}
              </ActionButton>
              <ActionButton
                size="sm"
                onClick={() => {
                  const csv = exportRealCostCsv(activeScenario, result);
                  downloadBlob(new Blob([csv], { type: "text/csv" }), `${activeScenario.name || "real-cost"}.csv`);
                }}
              >
                <Download size={14} /> {copy.csvBtn}
              </ActionButton>
              <ActionButton
                size="sm"
                onClick={() => {
                  const json = JSON.stringify(store.scenarios, null, 2);
                  downloadBlob(new Blob([json], { type: "application/json" }), "ramupod-real-cost-backup.json");
                }}
              >
                {copy.jsonBtn}
              </ActionButton>
              <ActionButton
                size="sm"
                variant="danger"
                onClick={() => {
                  clearRealCostStore();
                  const def = createDefaultScenario();
                  setStore({ version: 1, activeId: def.id, scenarios: [def] });
                  showSnackbar(copy.clearedToast, "info");
                }}
              >
                <Trash2 size={14} /> {copy.deleteDataBtn}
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
          onDuplicateScenario={handleDuplicateOption}
          onNotify={showSnackbar}
        />
      </div>

      <RealCostGuide />

      <Snackbar snackbar={snackbar} onDismiss={dismissSnackbar} />
    </main>
  );
}
