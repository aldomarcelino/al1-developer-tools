"use client";

import React, { useMemo, useState } from "react";
import { Plus, Trash2 } from "lucide-react";
import { useI18n } from "@/lib/i18n/context";
import { ActionButton } from "@/components/ui/action-button";
import { Checkbox } from "@/components/ui/checkbox";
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

        <div className={styles.optionInputCard}>
          <span className={styles.optionInputBadge}>{copy.rent}</span>
          <div className={styles.field}>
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
              onChange={(e) =>
                setInput((s) => ({ ...s, rentDeposit: Number(e.target.value) || 0 }))
              }
            />
            <label className={styles.label}>{copy.setupFee}</label>
            <NumberInput
              className={styles.input}
              value={input.rentSetupFee}
              onChange={(e) =>
                setInput((s) => ({ ...s, rentSetupFee: Number(e.target.value) || 0 }))
              }
            />
          </div>
        </div>

        <div className={styles.optionInputCard}>
          <span className={styles.optionInputBadge}>{copy.subscribe}</span>
          <div className={styles.field}>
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
        {list.map((opt) => {
          const isWinner = opt.totalPermanentCost === minCost;
          return (
            <div
              key={opt.label}
              className={[
                styles.brsResultCard,
                isWinner && styles.brsResultCardWinner,
              ]
                .filter(Boolean)
                .join(" ")}
            >
              <div className={styles.brsResultHeader}>
                <span className={styles.realCostLabel}>{copy.optionLabels[opt.label]}</span>
                {isWinner ? <span className={styles.winnerPill}>{copy.lowestCostTag}</span> : null}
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
    <section className={styles.panel}>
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
        <StatTile
          tone="mint"
          label={copy.totalCashCost}
          value={<span className={styles.kpiPrimaryVal}>{formatCurrency(cashNet, currency)}</span>}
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
                {copy.perMonth.replace("{val}", formatCurrency(fin.monthlyPayment, currency))}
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
  const [subs, setSubs] = useState<SubscriptionEntry[]>(DEFAULT_SUBSCRIPTIONS);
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

      <div className={styles.costItemStack}>
        {subs.map((sub) => (
          <div key={sub.id} className={styles.subItemRow}>
            <div className={styles.subCheckNameCell}>
              <Checkbox
                checked={sub.enabled}
                onChange={(e) =>
                  setSubs((prev) =>
                    prev.map((s) => (s.id === sub.id ? { ...s, enabled: e.target.checked } : s))
                  )
                }
              />
              <TextField
                hideLabel
                label={sub.name}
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
              aria-label={sub.name}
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
              ariaLabel={sub.name}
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
