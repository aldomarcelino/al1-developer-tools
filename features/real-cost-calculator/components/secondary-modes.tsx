"use client";

import React, { useMemo, useState } from "react";
import { Plus, Trash2 } from "lucide-react";
import { useI18n } from "@/lib/i18n/context";
import { ActionButton } from "@/components/ui/action-button";
import { Checkbox } from "@/components/ui/checkbox";
import { CurrencyTextField } from "@/components/ui/currency-text-field";
import { CustomSelect } from "@/components/ui/custom-select";
import { NumberInput } from "@/components/ui/number-input";
import { SegmentedTabs } from "@/components/ui/segmented-tabs";
import { StatTile } from "@/components/ui/stat-tile";
import { TextField } from "@/components/ui/text-field";
import { formatCurrency } from "../lib/currency";
import { DEFAULT_SUBSCRIPTIONS } from "../lib/presets";
import {
  calculateBuyVsRentVsSubscribe,
  calculateFinancingSummary,
  calculateSubscriptionsLifetime,
  type BuyRentSubInput,
} from "../lib/tco-engine";
import type {
  CurrencyCode,
  FinancingPlan,
  InterestMethod,
  SubscriptionEntry,
} from "../lib/types";
import type { AlternativeSubTabId } from "./real-cost-landing";
import styles from "../styles.module.css";

function scaleFromIdr(idrAmount: number, currency: CurrencyCode): number {
  if (currency === "IDR") return idrAmount;
  if (currency === "JPY") return Math.round(idrAmount / 100);
  return Math.max(1, Math.round(idrAmount / 15_000));
}

export function PaymentAlternativesView({
  subTab,
  onSubTabChange,
  currency,
  defaultPrice,
  defaultDurationMonths,
}: {
  subTab: AlternativeSubTabId;
  onSubTabChange: (tab: AlternativeSubTabId) => void;
  currency: CurrencyCode;
  defaultPrice: number;
  defaultDurationMonths: number;
}) {
  const { t } = useI18n();
  const top = t.realCostCalculator.topbar;

  return (
    <div className={styles.alternativesStack}>
      <div className={styles.alternativesSubBar}>
        <SegmentedTabs<AlternativeSubTabId>
          size="xs"
          ariaLabel={top.altTabsAria}
          value={subTab}
          onChange={onSubTabChange}
          options={[
            { value: "installment", label: top.altTabs.installment },
            { value: "buy-rent-sub", label: top.altTabs["buy-rent-sub"] },
            { value: "subscription", label: top.altTabs.subscription },
          ]}
        />
      </div>

      {subTab === "installment" ? (
        <InstallmentVsCashPanel currency={currency} defaultPrice={defaultPrice} />
      ) : subTab === "buy-rent-sub" ? (
        <BuyRentSubPanel
          currency={currency}
          defaultPrice={defaultPrice}
          defaultDurationMonths={defaultDurationMonths}
        />
      ) : (
        <SubscriptionsPanel currency={currency} />
      )}
    </div>
  );
}

export function BuyRentSubPanel({
  currency,
  defaultPrice,
  defaultDurationMonths,
}: {
  currency: CurrencyCode;
  defaultPrice: number;
  defaultDurationMonths: number;
}) {
  const { t } = useI18n();
  const copy = t.realCostCalculator.secondary.brs;
  const basePrice = defaultPrice || scaleFromIdr(12_000_000, currency);
  const [input, setInput] = useState<BuyRentSubInput>({
    durationMonths: defaultDurationMonths || 24,
    usesPerMonth: 12,
    buyPrice: basePrice,
    buyMonthlyMaintenance: scaleFromIdr(50_000, currency),
    buyResaleValue: Math.round(basePrice * 0.3),
    rentPricePerPeriod: scaleFromIdr(650_000, currency),
    rentPeriod: "month",
    rentDeposit: scaleFromIdr(1_000_000, currency),
    rentDepositRefundablePct: 100,
    rentSetupFee: scaleFromIdr(100_000, currency),
    subMonthlyPrice: scaleFromIdr(499_000, currency),
    subSetupFee: 0,
    subAnnualIncreasePct: 5,
    subCancellationFee: 0,
  });

  const summary = useMemo(() => calculateBuyVsRentVsSubscribe(input), [input]);
  const list = [summary.buy, summary.rent, summary.subscribe];
  const minCost = Math.min(...list.map((x) => x.totalPermanentCost));

  return (
    <section className={styles.panel}>
      <div className={styles.panelHeader}>
        <h2 className={styles.panelTitle}>
          <span className={styles.geoSquare} aria-hidden="true" />
          {copy.title.replace("{months}", String(input.durationMonths))}
        </h2>
      </div>

      <div className={styles.grid2}>
        <div className={styles.field}>
          <label className={styles.label} htmlFor="brs-dur">
            {copy.periodLabel}
          </label>
          <NumberInput
            id="brs-dur"
            className={styles.input}
            min={1}
            max={240}
            value={input.durationMonths}
            onChange={(e) =>
              setInput((s) => ({ ...s, durationMonths: Number(e.target.value) || 1 }))
            }
          />
        </div>
        <div className={styles.field}>
          <label className={styles.label} htmlFor="brs-use">
            {copy.usesPerMonth}
          </label>
          <NumberInput
            id="brs-use"
            className={styles.input}
            min={0}
            value={input.usesPerMonth}
            onChange={(e) =>
              setInput((s) => ({ ...s, usesPerMonth: Number(e.target.value) || 0 }))
            }
          />
        </div>
      </div>

      <div className={styles.grid3}>
        <div className={styles.optionInputCard}>
          <span className={styles.optionInputBadge}>{copy.buy}</span>
          <div className={styles.field}>
            <CurrencyTextField
              label={copy.purchasePrice}
              currency={currency}
              prefixSymbol
              value={input.buyPrice}
              onValueChange={(next) => setInput((s) => ({ ...s, buyPrice: next }))}
            />
            <CurrencyTextField
              label={copy.monthlyMaintenance}
              currency={currency}
              prefixSymbol
              value={input.buyMonthlyMaintenance}
              onValueChange={(next) =>
                setInput((s) => ({ ...s, buyMonthlyMaintenance: next }))
              }
            />
            <CurrencyTextField
              label={copy.resaleValue}
              currency={currency}
              prefixSymbol
              value={input.buyResaleValue}
              onValueChange={(next) => setInput((s) => ({ ...s, buyResaleValue: next }))}
            />
          </div>
        </div>

        <div className={styles.optionInputCard}>
          <span className={styles.optionInputBadge}>{copy.rent}</span>
          <div className={styles.field}>
            <CurrencyTextField
              label={copy.rentalPrice}
              currency={currency}
              prefixSymbol
              value={input.rentPricePerPeriod}
              onValueChange={(next) =>
                setInput((s) => ({ ...s, rentPricePerPeriod: next }))
              }
            />
            <CurrencyTextField
              label={copy.refundableDeposit}
              currency={currency}
              prefixSymbol
              value={input.rentDeposit}
              onValueChange={(next) => setInput((s) => ({ ...s, rentDeposit: next }))}
            />
            <CurrencyTextField
              label={copy.setupFee}
              currency={currency}
              prefixSymbol
              value={input.rentSetupFee}
              onValueChange={(next) => setInput((s) => ({ ...s, rentSetupFee: next }))}
            />
          </div>
        </div>

        <div className={styles.optionInputCard}>
          <span className={styles.optionInputBadge}>{copy.subscribe}</span>
          <div className={styles.field}>
            <CurrencyTextField
              label={copy.monthlySubscription}
              currency={currency}
              prefixSymbol
              value={input.subMonthlyPrice}
              onValueChange={(next) => setInput((s) => ({ ...s, subMonthlyPrice: next }))}
            />
            <NumberInput
              label={copy.annualIncrease}
              value={input.subAnnualIncreasePct}
              onChange={(e) =>
                setInput((s) => ({
                  ...s,
                  subAnnualIncreasePct: Number(e.target.value) || 0,
                }))
              }
            />
            <CurrencyTextField
              label={copy.cancellationFee}
              currency={currency}
              prefixSymbol
              value={input.subCancellationFee}
              onValueChange={(next) =>
                setInput((s) => ({ ...s, subCancellationFee: next }))
              }
            />
          </div>
        </div>
      </div>

      <div className={styles.grid3}>
        {list.map((opt) => {
          const isWinner = opt.totalPermanentCost === minCost;
          return (
            <div
              key={opt.label}
              className={[styles.brsResultCard, isWinner && styles.brsResultCardWinner]
                .filter(Boolean)
                .join(" ")}
            >
              <div className={styles.brsResultHeader}>
                <span className={styles.realCostLabel}>
                  {copy.optionLabels[opt.label]}
                </span>
                {isWinner ? (
                  <span className={styles.winnerPill}>{copy.lowestCostTag}</span>
                ) : null}
              </div>
              <span className={styles.brsResultVal}>
                {formatCurrency(opt.totalPermanentCost, currency)}
              </span>
              <span className={styles.kpiSubVal}>
                {copy.perMonthUpfront
                  .replace("{monthly}", formatCurrency(opt.monthlyEquivalent, currency))
                  .replace("{upfront}", formatCurrency(opt.upfrontCash, currency))}
              </span>
              {opt.refundableDepositHeld > 0 ? (
                <span className={styles.depositGoodNote}>
                  {copy.depositNote.replace(
                    "{deposit}",
                    formatCurrency(opt.refundableDepositHeld, currency)
                  )}
                </span>
              ) : null}
            </div>
          );
        })}
      </div>
    </section>
  );
}

export function InstallmentVsCashPanel({
  currency,
  defaultPrice,
}: {
  currency: CurrencyCode;
  defaultPrice: number;
}) {
  const { t } = useI18n();
  const copy = t.realCostCalculator.secondary.installment;
  const financingMethodHint = t.realCostCalculator.editor.financingMethodHint;
  const initialCashPrice = defaultPrice || scaleFromIdr(15_000_000, currency);
  const [cashPrice, setCashPrice] = useState(initialCashPrice);
  const [cashDiscount, setCashDiscount] = useState(0);
  const [plan, setPlan] = useState<FinancingPlan>({
    enabled: true,
    downPayment: Math.round(initialCashPrice * 0.2),
    durationMonths: 12,
    interestMethod: "flat",
    interestRateAnnual: 12,
    knownMonthlyPayment: Math.round((initialCashPrice * 0.8 * 1.12) / 12),
    adminFee: scaleFromIdr(150_000, currency),
    serviceFee: 0,
    insuranceFee: 0,
    balloonPayment: 0,
  });

  const cashNet = Math.max(0, cashPrice - cashDiscount);
  const fin = useMemo(
    () => calculateFinancingSummary(cashPrice, plan),
    [cashPrice, plan]
  );
  const extraPaid = fin.totalInstallmentOutlay - cashNet;
  const extraPct = cashNet > 0 ? (extraPaid / cashNet) * 100 : 0;

  return (
    <section className={styles.panel}>
      <div className={styles.panelHeader}>
        <h2 className={styles.panelTitle}>
          <span className={styles.geoSquare} aria-hidden="true" />
          {copy.title}
        </h2>
      </div>

      <div className={styles.grid3}>
        <CurrencyTextField
          label={copy.productPrice}
          currency={currency}
          prefixSymbol
          value={cashPrice}
          onValueChange={setCashPrice}
        />
        <CurrencyTextField
          label={copy.cashDiscount}
          currency={currency}
          prefixSymbol
          value={cashDiscount}
          onValueChange={setCashDiscount}
        />
        <CustomSelect
          label={copy.interestMethod}
          layout="stacked"
          value={plan.interestMethod}
          onChange={(v) =>
            setPlan((p) => ({ ...p, interestMethod: v as InterestMethod }))
          }
          options={[
            { value: "flat", label: copy.methods.flat },
            { value: "reducing-balance", label: copy.methods["reducing-balance"] },
            { value: "zero-interest", label: copy.methods["zero-interest"] },
            { value: "known-payment", label: copy.methods["known-payment"] },
          ]}
        />
        <CurrencyTextField
          label={copy.downPayment}
          currency={currency}
          prefixSymbol
          value={plan.downPayment}
          onValueChange={(next) => setPlan((p) => ({ ...p, downPayment: next }))}
        />
        <NumberInput
          label={copy.durationMonths}
          min={1}
          max={120}
          value={plan.durationMonths}
          onChange={(e) =>
            setPlan((p) => ({ ...p, durationMonths: Number(e.target.value) || 1 }))
          }
        />
        {plan.interestMethod === "known-payment" ? (
          <CurrencyTextField
            label={copy.monthlyInstallment}
            currency={currency}
            prefixSymbol
            value={plan.knownMonthlyPayment}
            onValueChange={(next) =>
              setPlan((p) => ({ ...p, knownMonthlyPayment: next }))
            }
          />
        ) : (
          <NumberInput
            label={copy.annualInterestRate}
            disabled={plan.interestMethod === "zero-interest"}
            value={plan.interestRateAnnual}
            onChange={(e) =>
              setPlan((p) => ({
                ...p,
                interestRateAnnual: Number(e.target.value) || 0,
              }))
            }
          />
        )}
        <CurrencyTextField
          label={copy.adminServiceFees}
          currency={currency}
          prefixSymbol
          value={plan.adminFee}
          onValueChange={(next) => setPlan((p) => ({ ...p, adminFee: next }))}
        />
      </div>

      <p className={styles.fieldHint}>{financingMethodHint}</p>

      <div className={styles.grid3}>
        <StatTile
          tone="mint"
          label={copy.totalCashCost}
          value={
            <span className={styles.kpiPrimaryVal}>
              {formatCurrency(cashNet, currency)}
            </span>
          }
        />
        <StatTile
          tone="lime"
          label={copy.totalInstallmentCost}
          value={
            <div className={styles.kpiValueStack}>
              <span className={styles.kpiPrimaryVal}>
                {formatCurrency(fin.totalInstallmentOutlay, currency)}
              </span>
              <span className={styles.kpiSubVal}>
                {copy.perMonth.replace(
                  "{val}",
                  formatCurrency(fin.monthlyPayment, currency)
                )}
              </span>
            </div>
          }
        />
        <StatTile
          tone="orange"
          label={copy.additionalPaid}
          value={
            <div className={styles.kpiValueStack}>
              <span className={styles.kpiPrimaryVal}>
                {formatCurrency(extraPaid, currency)} ({extraPct.toFixed(1)}%)
              </span>
              <span className={styles.kpiSubVal}>
                {copy.interestAndFees
                  .replace("{interest}", formatCurrency(fin.totalInterest, currency))
                  .replace("{fees}", formatCurrency(fin.totalFees, currency))}
              </span>
            </div>
          }
        />
      </div>
    </section>
  );
}

export function SubscriptionsPanel({ currency }: { currency: CurrencyCode }) {
  const { t } = useI18n();
  const copy = t.realCostCalculator.secondary.subs;
  const [subs, setSubs] = useState<SubscriptionEntry[]>(() =>
    DEFAULT_SUBSCRIPTIONS.map((s) => ({ ...s, price: scaleFromIdr(s.price, currency) }))
  );
  const [horizonMonths, setHorizonMonths] = useState(36);

  const summary = useMemo(
    () => calculateSubscriptionsLifetime(subs, horizonMonths),
    [subs, horizonMonths]
  );

  return (
    <section className={styles.panel}>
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
                  price: scaleFromIdr(100_000, currency),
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

      <div className={styles.costItemStack}>
        {subs.map((sub) => (
          <div key={sub.id} className={styles.subItemRow}>
            <div className={styles.subCheckNameCell}>
              <Checkbox
                checked={sub.enabled}
                onChange={(e) =>
                  setSubs((prev) =>
                    prev.map((s) =>
                      s.id === sub.id ? { ...s, enabled: e.target.checked } : s
                    )
                  )
                }
              />
              <TextField
                hideLabel
                label={sub.name}
                value={sub.name}
                onChange={(e) =>
                  setSubs((prev) =>
                    prev.map((s) =>
                      s.id === sub.id ? { ...s, name: e.target.value } : s
                    )
                  )
                }
              />
            </div>
            <CurrencyTextField
              aria-label={sub.name}
              currency={currency}
              prefixSymbol
              value={sub.price}
              onValueChange={(next) =>
                setSubs((prev) =>
                  prev.map((s) => (s.id === sub.id ? { ...s, price: next } : s))
                )
              }
            />
            <CustomSelect
              ariaLabel={sub.name}
              value={sub.billing}
              onChange={(v) =>
                setSubs((prev) =>
                  prev.map((s) =>
                    s.id === sub.id
                      ? { ...s, billing: v as SubscriptionEntry["billing"] }
                      : s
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
        <StatTile
          tone="lime"
          label={copy.monthlyEquivalent}
          value={
            <span className={styles.kpiPrimaryVal}>
              {formatCurrency(summary.monthlyEquivalent, currency)}
            </span>
          }
        />
        <StatTile
          tone="lilac"
          label={copy.annualEquivalent}
          value={
            <span className={styles.kpiPrimaryVal}>
              {formatCurrency(summary.annualEquivalent, currency)}
            </span>
          }
        />
        <StatTile
          tone="orange"
          label={copy.projected.replace("{months}", String(horizonMonths))}
          value={
            <span className={styles.kpiPrimaryVal}>
              {formatCurrency(summary.totalProjected, currency)}
            </span>
          }
        />
      </div>
    </section>
  );
}
