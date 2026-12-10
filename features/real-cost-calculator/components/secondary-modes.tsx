"use client";

import React, { useMemo, useState } from "react";
import { Plus, Trash2 } from "lucide-react";
import { useI18n } from "@/lib/i18n/context";
import { formatCurrency } from "../lib/currency";
import { DEFAULT_SUBSCRIPTIONS } from "../lib/presets";
import {
  calculateBuyVsRentVsSubscribe,
  calculateFinancingSummary,
  calculateSubscriptionsLifetime,
  type BuyRentSubInput,
} from "../lib/tco-engine";
import type { CurrencyCode, FinancingPlan, InterestMethod, SubscriptionEntry } from "../lib/types";
import { CustomSelect } from "@/components/ui/custom-select";
import { NumberInput } from "@/components/ui/number-input";
import { Checkbox } from "@/components/ui/checkbox";
import { ActionButton } from "@/components/ui/action-button";
import styles from "../styles.module.css";

const copyByLocale = {
  en: {
    brs: {
      title: (months: number) => `Buy vs Rent vs Subscribe (${months} months)`,
      periodLabel: "Comparison Period (months)",
      usesPerMonth: "Uses Per Month",
      buy: "Buy",
      purchasePrice: "Purchase Price",
      monthlyMaintenance: "Monthly Maintenance",
      resaleValue: "Resale Value",
      rent: "Rent",
      rentalPrice: "Rental Price (/month)",
      refundableDeposit: "Refundable Deposit",
      setupFee: "Setup Fee",
      subscribe: "Subscribe",
      monthlySubscription: "Monthly Subscription",
      annualIncrease: "Annual Price Increase (%)",
      cancellationFee: "Cancellation Fee",
      optionLabels: {
        Buy: "Buy",
        Rent: "Rent",
        Subscribe: "Subscribe",
      },
      lowestCostTag: "· Lowest Estimated Cost",
      perMonthUpfront: (monthly: string, upfront: string) => `${monthly}/mo · Upfront: ${upfront}`,
      depositNote: (deposit: string) =>
        `Includes ${deposit} refundable deposit (excluded from permanent cost)`,
    },
    installment: {
      title: "Installment vs Cash Comparison",
      productPrice: "Product Price",
      cashDiscount: "Cash Upfront Discount",
      interestMethod: "Interest Method",
      methods: {
        flat: "Flat Interest",
        "reducing-balance": "Reducing-Balance (Effective)",
        "zero-interest": "0% Interest",
        "known-payment": "Known Monthly Payment",
      },
      downPayment: "Down Payment (DP)",
      durationMonths: "Duration (Months)",
      monthlyInstallment: "Monthly Installment",
      annualInterestRate: "Annual Interest Rate (%)",
      adminServiceFees: "Admin & Service Fees",
      totalCashCost: "Total Cash Cost",
      totalInstallmentCost: "Total Installment Cost",
      perMonth: (val: string) => `${val} / month`,
      additionalPaid: "Additional Amount Paid",
      interestAndFees: (interest: string, fees: string) =>
        `Interest: ${interest} · Fees: ${fees}`,
    },
    subs: {
      title: "Subscription Lifetime Cost",
      projectionAria: "Projection period",
      horizons: {
        "1": "1 Month",
        "12": "1 Year",
        "36": "3 Years",
        "60": "5 Years",
        "120": "10 Years",
      },
      defaultName: "New Subscription",
      addBtn: "Add Subscription",
      billing: {
        monthly: "Monthly",
        annual: "Annual",
        quarterly: "Quarterly",
        weekly: "Weekly",
      },
      removeTitle: "Remove subscription",
      monthlyEquivalent: "Monthly Equivalent",
      annualEquivalent: "Annual Equivalent",
      projected: (months: number) => `Projected (${months} mo)`,
    },
  },
  id: {
    brs: {
      title: (months: number) => `Beli vs Sewa vs Langganan (${months} bulan)`,
      periodLabel: "Periode Perbandingan (bulan)",
      usesPerMonth: "Pemakaian per Bulan",
      buy: "Beli",
      purchasePrice: "Harga Beli",
      monthlyMaintenance: "Perawatan Bulanan",
      resaleValue: "Nilai Jual Kembali",
      rent: "Sewa",
      rentalPrice: "Harga Sewa (/bulan)",
      refundableDeposit: "Deposit (Dapat Kembali)",
      setupFee: "Biaya Awal / Pemasangan",
      subscribe: "Langganan",
      monthlySubscription: "Biaya Langganan Bulanan",
      annualIncrease: "Kenaikan Harga Tahunan (%)",
      cancellationFee: "Biaya Pembatalan",
      optionLabels: {
        Buy: "Beli",
        Rent: "Sewa",
        Subscribe: "Langganan",
      },
      lowestCostTag: "· Estimasi Biaya Terendah",
      perMonthUpfront: (monthly: string, upfront: string) =>
        `${monthly}/bln · Bayar Awal: ${upfront}`,
      depositNote: (deposit: string) =>
        `Termasuk deposit ${deposit} yang dapat kembali (tidak dihitung sebagai biaya permanen)`,
    },
    installment: {
      title: "Perbandingan Cicilan vs Tunai",
      productPrice: "Harga Produk",
      cashDiscount: "Diskon Pembayaran Tunai",
      interestMethod: "Metode Bunga",
      methods: {
        flat: "Bunga Flat",
        "reducing-balance": "Bunga Efektif / Menurun",
        "zero-interest": "Cicilan 0%",
        "known-payment": "Cicilan Bulanan Diketahui",
      },
      downPayment: "Uang Muka (DP)",
      durationMonths: "Tenor (Bulan)",
      monthlyInstallment: "Cicilan per Bulan",
      annualInterestRate: "Suku Bunga Tahunan (%)",
      adminServiceFees: "Biaya Admin & Layanan",
      totalCashCost: "Total Bayar Tunai",
      totalInstallmentCost: "Total Bayar Cicilan",
      perMonth: (val: string) => `${val} / bulan`,
      additionalPaid: "Selisih Biaya Tambahan",
      interestAndFees: (interest: string, fees: string) =>
        `Bunga: ${interest} · Biaya Admin: ${fees}`,
    },
    subs: {
      title: "Total Biaya Langganan Jangka Panjang",
      projectionAria: "Periode proyeksi",
      horizons: {
        "1": "1 Bulan",
        "12": "1 Tahun",
        "36": "3 Tahun",
        "60": "5 Tahun",
        "120": "10 Tahun",
      },
      defaultName: "Langganan Baru",
      addBtn: "Tambah Langganan",
      billing: {
        monthly: "Bulanan",
        annual: "Tahunan",
        quarterly: "Triwulanan",
        weekly: "Mingguan",
      },
      removeTitle: "Hapus langganan",
      monthlyEquivalent: "Rata-rata per Bulan",
      annualEquivalent: "Rata-rata per Tahun",
      projected: (months: number) => `Proyeksi (${months} bln)`,
    },
  },
} as const;

export function BuyRentSubPanel({
  currency,
  defaultPrice,
  defaultDurationMonths,
}: {
  currency: CurrencyCode;
  defaultPrice: number;
  defaultDurationMonths: number;
}) {
  const { locale } = useI18n();
  const copy = copyByLocale[locale].brs;
  const [input, setInput] = useState<BuyRentSubInput>({
    durationMonths: defaultDurationMonths || 24,
    usesPerMonth: 12,
    buyPrice: defaultPrice || 12_000_000,
    buyMonthlyMaintenance: 50_000,
    buyResaleValue: Math.round((defaultPrice || 12_000_000) * 0.3),
    rentPricePerPeriod: 650_000,
    rentPeriod: "month",
    rentDeposit: 1_000_000,
    rentDepositRefundablePct: 100,
    rentSetupFee: 100_000,
    subMonthlyPrice: 499_000,
    subSetupFee: 0,
    subAnnualIncreasePct: 5,
    subCancellationFee: 0,
  });

  const summary = useMemo(() => calculateBuyVsRentVsSubscribe(input), [input]);
  const list = [summary.buy, summary.rent, summary.subscribe];
  const minCost = Math.min(...list.map((x) => x.totalPermanentCost));

  return (
    <div className={styles.panel}>
      <div className={styles.panelHeader}>
        <h2 className={styles.panelTitle}>
          <span className={styles.geoSquare} aria-hidden="true" />
          {copy.title(input.durationMonths)}
        </h2>
      </div>

      <div className={styles.grid2}>
        <div className={styles.field}>
          <label className={styles.label} htmlFor="brs-dur">{copy.periodLabel}</label>
          <NumberInput
            id="brs-dur"
            className={styles.input}
            min={1}
            max={240}
            value={input.durationMonths}
            onChange={(e) => setInput((s) => ({ ...s, durationMonths: Number(e.target.value) || 1 }))}
          />
        </div>
        <div className={styles.field}>
          <label className={styles.label} htmlFor="brs-use">{copy.usesPerMonth}</label>
          <NumberInput
            id="brs-use"
            className={styles.input}
            min={0}
            value={input.usesPerMonth}
            onChange={(e) => setInput((s) => ({ ...s, usesPerMonth: Number(e.target.value) || 0 }))}
          />
        </div>
      </div>

      <div className={styles.grid3}>
        <div className={styles.metricCard}>
          <span className={styles.metricLabel}>{copy.buy}</span>
          <div className={styles.field} style={{ marginTop: "6px" }}>
            <label className={styles.label}>{copy.purchasePrice}</label>
            <NumberInput
              className={styles.input}
              value={input.buyPrice}
              onChange={(e) => setInput((s) => ({ ...s, buyPrice: Number(e.target.value) || 0 }))}
            />
            <label className={styles.label}>{copy.monthlyMaintenance}</label>
            <NumberInput
              className={styles.input}
              value={input.buyMonthlyMaintenance}
              onChange={(e) =>
                setInput((s) => ({ ...s, buyMonthlyMaintenance: Number(e.target.value) || 0 }))
              }
            />
            <label className={styles.label}>{copy.resaleValue}</label>
            <NumberInput
              className={styles.input}
              value={input.buyResaleValue}
              onChange={(e) =>
                setInput((s) => ({ ...s, buyResaleValue: Number(e.target.value) || 0 }))
              }
            />
          </div>
        </div>

        <div className={styles.metricCard}>
          <span className={styles.metricLabel}>{copy.rent}</span>
          <div className={styles.field} style={{ marginTop: "6px" }}>
            <label className={styles.label}>{copy.rentalPrice}</label>
            <NumberInput
              className={styles.input}
              value={input.rentPricePerPeriod}
              onChange={(e) =>
                setInput((s) => ({ ...s, rentPricePerPeriod: Number(e.target.value) || 0 }))
              }
            />
            <label className={styles.label}>{copy.refundableDeposit}</label>
            <NumberInput
              className={styles.input}
              value={input.rentDeposit}
              onChange={(e) => setInput((s) => ({ ...s, rentDeposit: Number(e.target.value) || 0 }))}
            />
            <label className={styles.label}>{copy.setupFee}</label>
            <NumberInput
              className={styles.input}
              value={input.rentSetupFee}
              onChange={(e) => setInput((s) => ({ ...s, rentSetupFee: Number(e.target.value) || 0 }))}
            />
          </div>
        </div>

        <div className={styles.metricCard}>
          <span className={styles.metricLabel}>{copy.subscribe}</span>
          <div className={styles.field} style={{ marginTop: "6px" }}>
            <label className={styles.label}>{copy.monthlySubscription}</label>
            <NumberInput
              className={styles.input}
              value={input.subMonthlyPrice}
              onChange={(e) =>
                setInput((s) => ({ ...s, subMonthlyPrice: Number(e.target.value) || 0 }))
              }
            />
            <label className={styles.label}>{copy.annualIncrease}</label>
            <NumberInput
              className={styles.input}
              value={input.subAnnualIncreasePct}
              onChange={(e) =>
                setInput((s) => ({ ...s, subAnnualIncreasePct: Number(e.target.value) || 0 }))
              }
            />
            <label className={styles.label}>{copy.cancellationFee}</label>
            <NumberInput
              className={styles.input}
              value={input.subCancellationFee}
              onChange={(e) =>
                setInput((s) => ({ ...s, subCancellationFee: Number(e.target.value) || 0 }))
              }
            />
          </div>
        </div>
      </div>

      <div className={styles.grid3}>
        {list.map((opt) => (
          <div
            key={opt.label}
            className={styles.realCostHeroBox}
            style={{
              borderColor:
                opt.totalPermanentCost === minCost ? "var(--palette-orange)" : "var(--border)",
            }}
          >
            <span className={styles.realCostLabel}>
              {copy.optionLabels[opt.label]}{" "}
              {opt.totalPermanentCost === minCost ? copy.lowestCostTag : ""}
            </span>
            <span className={styles.metricValue} style={{ fontSize: "20px" }}>
              {formatCurrency(opt.totalPermanentCost, currency)}
            </span>
            <span style={{ fontSize: "12px", color: "var(--muted)" }}>
              {copy.perMonthUpfront(
                formatCurrency(opt.monthlyEquivalent, currency),
                formatCurrency(opt.upfrontCash, currency)
              )}
            </span>
            {opt.refundableDepositHeld > 0 && (
              <span style={{ fontSize: "11.5px", color: "var(--success)" }}>
                {copy.depositNote(formatCurrency(opt.refundableDepositHeld, currency))}
              </span>
            )}
          </div>
        ))}
      </div>
    </div>
  );
}

export function InstallmentVsCashPanel({
  currency,
  defaultPrice,
}: {
  currency: CurrencyCode;
  defaultPrice: number;
}) {
  const { locale } = useI18n();
  const copy = copyByLocale[locale].installment;
  const [cashPrice, setCashPrice] = useState(defaultPrice || 15_000_000);
  const [cashDiscount, setCashDiscount] = useState(0);
  const [plan, setPlan] = useState<FinancingPlan>({
    enabled: true,
    downPayment: 3_000_000,
    durationMonths: 12,
    interestMethod: "flat",
    interestRateAnnual: 12,
    knownMonthlyPayment: 1_150_000,
    adminFee: 150_000,
    serviceFee: 0,
    insuranceFee: 0,
    balloonPayment: 0,
  });

  const cashNet = Math.max(0, cashPrice - cashDiscount);
  const fin = useMemo(() => calculateFinancingSummary(cashPrice, plan), [cashPrice, plan]);
  const extraPaid = fin.totalInstallmentOutlay - cashNet;
  const extraPct = cashNet > 0 ? (extraPaid / cashNet) * 100 : 0;

  return (
    <div className={styles.panel}>
      <div className={styles.panelHeader}>
        <h2 className={styles.panelTitle}>
          <span className={styles.geoSquare} aria-hidden="true" />
          {copy.title}
        </h2>
      </div>

      <div className={styles.grid3}>
        <div className={styles.field}>
          <label className={styles.label}>{copy.productPrice}</label>
          <NumberInput
            className={styles.input}
            value={cashPrice}
            onChange={(e) => setCashPrice(Number(e.target.value) || 0)}
          />
        </div>
        <div className={styles.field}>
          <label className={styles.label}>{copy.cashDiscount}</label>
          <NumberInput
            className={styles.input}
            value={cashDiscount}
            onChange={(e) => setCashDiscount(Number(e.target.value) || 0)}
          />
        </div>
        <CustomSelect
          label={copy.interestMethod}
          layout="stacked"
          value={plan.interestMethod}
          onChange={(v) => setPlan((p) => ({ ...p, interestMethod: v as InterestMethod }))}
          options={[
            { value: "flat", label: copy.methods.flat },
            { value: "reducing-balance", label: copy.methods["reducing-balance"] },
            { value: "zero-interest", label: copy.methods["zero-interest"] },
            { value: "known-payment", label: copy.methods["known-payment"] },
          ]}
        />
        <div className={styles.field}>
          <label className={styles.label}>{copy.downPayment}</label>
          <NumberInput
            className={styles.input}
            value={plan.downPayment}
            onChange={(e) => setPlan((p) => ({ ...p, downPayment: Number(e.target.value) || 0 }))}
          />
        </div>
        <div className={styles.field}>
          <label className={styles.label}>{copy.durationMonths}</label>
          <NumberInput
            className={styles.input}
            min={1}
            max={120}
            value={plan.durationMonths}
            onChange={(e) =>
              setPlan((p) => ({ ...p, durationMonths: Number(e.target.value) || 1 }))
            }
          />
        </div>
        {plan.interestMethod === "known-payment" ? (
          <div className={styles.field}>
            <label className={styles.label}>{copy.monthlyInstallment}</label>
            <NumberInput
              className={styles.input}
              value={plan.knownMonthlyPayment}
              onChange={(e) =>
                setPlan((p) => ({ ...p, knownMonthlyPayment: Number(e.target.value) || 0 }))
              }
            />
          </div>
        ) : (
          <div className={styles.field}>
            <label className={styles.label}>{copy.annualInterestRate}</label>
            <NumberInput
              className={styles.input}
              disabled={plan.interestMethod === "zero-interest"}
              value={plan.interestRateAnnual}
              onChange={(e) =>
                setPlan((p) => ({ ...p, interestRateAnnual: Number(e.target.value) || 0 }))
              }
            />
          </div>
        )}
        <div className={styles.field}>
          <label className={styles.label}>{copy.adminServiceFees}</label>
          <NumberInput
            className={styles.input}
            value={plan.adminFee}
            onChange={(e) => setPlan((p) => ({ ...p, adminFee: Number(e.target.value) || 0 }))}
          />
        </div>
      </div>

      <div className={styles.grid3}>
        <div className={styles.metricCard}>
          <span className={styles.metricLabel}>{copy.totalCashCost}</span>
          <span className={styles.metricValue}>{formatCurrency(cashNet, currency)}</span>
        </div>
        <div className={styles.metricCard}>
          <span className={styles.metricLabel}>{copy.totalInstallmentCost}</span>
          <span className={styles.metricValue}>
            {formatCurrency(fin.totalInstallmentOutlay, currency)}
          </span>
          <span style={{ fontSize: "12px", color: "var(--muted)" }}>
            {copy.perMonth(formatCurrency(fin.monthlyPayment, currency))}
          </span>
        </div>
        <div className={styles.metricCard}>
          <span className={styles.metricLabel}>{copy.additionalPaid}</span>
          <span className={styles.metricValue} style={{ color: "var(--accent-orange)" }}>
            {formatCurrency(extraPaid, currency)} ({extraPct.toFixed(1)}%)
          </span>
          <span style={{ fontSize: "12px", color: "var(--muted)" }}>
            {copy.interestAndFees(
              formatCurrency(fin.totalInterest, currency),
              formatCurrency(fin.totalFees, currency)
            )}
          </span>
        </div>
      </div>
    </div>
  );
}

export function SubscriptionsPanel({ currency }: { currency: CurrencyCode }) {
  const { locale } = useI18n();
  const copy = copyByLocale[locale].subs;
  const [subs, setSubs] = useState<SubscriptionEntry[]>(DEFAULT_SUBSCRIPTIONS);
  const [horizonMonths, setHorizonMonths] = useState(36);

  const summary = useMemo(
    () => calculateSubscriptionsLifetime(subs, horizonMonths),
    [subs, horizonMonths]
  );

  return (
    <div className={styles.panel}>
      <div className={styles.panelHeader}>
        <h2 className={styles.panelTitle}>
          <span className={styles.geoSquare} aria-hidden="true" />
          {copy.title}
        </h2>
        <div className={styles.toolbarGroup}>
          <CustomSelect
            ariaLabel={copy.projectionAria}
            value={String(horizonMonths)}
            onChange={(v) => setHorizonMonths(Number(v))}
            options={[
              { value: "1", label: copy.horizons["1"] },
              { value: "12", label: copy.horizons["12"] },
              { value: "36", label: copy.horizons["36"] },
              { value: "60", label: copy.horizons["60"] },
              { value: "120", label: copy.horizons["120"] },
            ]}
          />
          <ActionButton
            size="sm"
            onClick={() =>
              setSubs((prev) => [
                ...prev,
                {
                  id: `sub-${Date.now()}`,
                  name: copy.defaultName,
                  category: "Productivity",
                  price: 100_000,
                  billing: "monthly",
                  annualIncreasePct: 0,
                  usesPerMonth: 10,
                  enabled: true,
                },
              ])
            }
          >
            <Plus size={14} /> {copy.addBtn}
          </ActionButton>
        </div>
      </div>

      <div style={{ display: "flex", flexDirection: "column", gap: "8px" }}>
        {subs.map((sub) => (
          <div key={sub.id} className={styles.costItemRow}>
            <div style={{ display: "flex", alignItems: "center", gap: "8px" }}>
              <Checkbox
                checked={sub.enabled}
                onChange={(e) =>
                  setSubs((prev) =>
                    prev.map((s) => (s.id === sub.id ? { ...s, enabled: e.target.checked } : s))
                  )
                }
              />
              <input
                type="text"
                className={styles.input}
                value={sub.name}
                onChange={(e) =>
                  setSubs((prev) =>
                    prev.map((s) => (s.id === sub.id ? { ...s, name: e.target.value } : s))
                  )
                }
              />
            </div>
            <NumberInput
              className={styles.input}
              value={sub.price}
              onChange={(e) =>
                setSubs((prev) =>
                  prev.map((s) =>
                    s.id === sub.id ? { ...s, price: Number(e.target.value) || 0 } : s
                  )
                )
              }
            />
            <CustomSelect
              value={sub.billing}
              onChange={(v) =>
                setSubs((prev) =>
                  prev.map((s) =>
                    s.id === sub.id ? { ...s, billing: v as SubscriptionEntry["billing"] } : s
                  )
                )
              }
              options={[
                { value: "monthly", label: copy.billing.monthly },
                { value: "annual", label: copy.billing.annual },
                { value: "quarterly", label: copy.billing.quarterly },
                { value: "weekly", label: copy.billing.weekly },
              ]}
            />
            <ActionButton
              size="sm"
              iconOnly
              dangerHover
              title={copy.removeTitle}
              onClick={() => setSubs((prev) => prev.filter((s) => s.id !== sub.id))}
            >
              <Trash2 size={14} />
            </ActionButton>
          </div>
        ))}
      </div>

      <div className={styles.grid3}>
        <div className={styles.metricCard}>
          <span className={styles.metricLabel}>{copy.monthlyEquivalent}</span>
          <span className={styles.metricValue}>
            {formatCurrency(summary.monthlyEquivalent, currency)}
          </span>
        </div>
        <div className={styles.metricCard}>
          <span className={styles.metricLabel}>{copy.annualEquivalent}</span>
          <span className={styles.metricValue}>
            {formatCurrency(summary.annualEquivalent, currency)}
          </span>
        </div>
        <div className={styles.metricCard}>
          <span className={styles.metricLabel}>{copy.projected(horizonMonths)}</span>
          <span className={styles.metricValue} style={{ color: "var(--accent-orange)" }}>
            {formatCurrency(summary.totalProjected, currency)}
          </span>
        </div>
      </div>
    </div>
  );
}
