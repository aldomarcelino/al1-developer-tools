"use client";

import { useState } from "react";
import {
  ArrowLeft,
  ArrowRight,
  ChevronDown,
  ChevronUp,
  CopyPlus,
  Plus,
  Trash2,
} from "lucide-react";
import { ActionButton } from "@/components/ui/action-button";
import { Checkbox } from "@/components/ui/checkbox";
import { CustomSelect } from "@/components/ui/custom-select";
import { TextField } from "@/components/ui/text-field";
import { CURRENCIES, type CurrencyCode } from "@/lib/format/currency";
import { useI18n } from "@/lib/i18n/context";
import type {
  EmploymentType,
  ExpenseFrequency,
  InputDepthMode,
  JobOffer,
  SalaryGrossNet,
  SalaryPeriod,
  TaxMethod,
  WorkArrangement,
} from "../lib/types";
import local from "../styles.module.css";

interface OfferEditorCardProps {
  offer: JobOffer;
  index: number;
  totalOffers: number;
  isBaseline: boolean;
  baselineLabel: string;
  inputDepth: InputDepthMode;
  onChange: (updated: JobOffer) => void;
  onSetBaseline: () => void;
  onDuplicate: () => void;
  onMove: (direction: -1 | 1) => void;
  onRemove: () => void;
}

const OFFER_TONES = [
  local.offerTone0,
  local.offerTone1,
  local.offerTone2,
  local.offerTone3,
  local.offerTone4,
];

export function OfferEditorCard({
  offer,
  index,
  totalOffers,
  isBaseline,
  baselineLabel,
  inputDepth,
  onChange,
  onSetBaseline,
  onDuplicate,
  onMove,
  onRemove,
}: OfferEditorCardProps) {
  const { t } = useI18n();
  const copy = t.salaryComparator;
  const [expanded, setExpanded] = useState(inputDepth === "advanced");

  const showAdvanced = inputDepth === "advanced" || expanded;
  const letter = String.fromCharCode(65 + index);
  const toneClass = OFFER_TONES[index % OFFER_TONES.length];

  const patch = (partial: Partial<JobOffer>) => onChange({ ...offer, ...partial });

  return (
    <article className={`${local.offerCard} ${toneClass}`}>
      <div className={local.offerAccentBar} />

      {/* Header */}
      <div className={local.cardHeader}>
        <div style={{ display: "flex", alignItems: "center", gap: "8px", minWidth: 0 }}>
          <span className={local.offerBadge}>{letter}</span>
          <strong
            style={{
              fontSize: "14px",
              overflow: "hidden",
              textOverflow: "ellipsis",
              whiteSpace: "nowrap",
            }}
          >
            {offer.companyName || `${copy.offerLabel} ${letter}`}
          </strong>
          {isBaseline && <span className={local.baselineTag}>{baselineLabel}</span>}
        </div>

        <div
          style={{ display: "flex", alignItems: "center", gap: "4px", flexWrap: "wrap" }}
        >
          {!isBaseline && (
            <ActionButton
              type="button"
              size="sm"
              variant="secondary"
              onClick={onSetBaseline}
              title={copy.setBaseline}
            >
              {copy.setBaseline}
            </ActionButton>
          )}
          <ActionButton
            type="button"
            size="sm"
            variant="secondary"
            onClick={() => onMove(-1)}
            disabled={index === 0}
            aria-label={copy.moveLeft}
          >
            <ArrowLeft size={13} />
          </ActionButton>
          <ActionButton
            type="button"
            size="sm"
            variant="secondary"
            onClick={() => onMove(1)}
            disabled={index === totalOffers - 1}
            aria-label={copy.moveRight}
          >
            <ArrowRight size={13} />
          </ActionButton>
          <ActionButton
            type="button"
            size="sm"
            variant="secondary"
            onClick={onDuplicate}
            disabled={totalOffers >= 5}
            title={copy.duplicateOffer}
            aria-label={copy.duplicateOffer}
          >
            <CopyPlus size={13} />
          </ActionButton>
          <ActionButton
            type="button"
            size="sm"
            variant="danger"
            onClick={onRemove}
            disabled={totalOffers <= 2}
            title={copy.removeOffer}
            aria-label={copy.removeOffer}
          >
            <Trash2 size={13} />
          </ActionButton>
        </div>
      </div>

      {/* Quick Mode Inputs */}
      <div className={local.fieldGrid}>
        <TextField
          variant="basic"
          label={copy.companyName}
          value={offer.companyName}
          onChange={(e) => patch({ companyName: e.target.value })}
          placeholder={`${copy.offerLabel} ${letter}`}
        />
        <TextField
          variant="basic"
          label={copy.jobTitle}
          value={offer.jobTitle}
          onChange={(e) => patch({ jobTitle: e.target.value })}
          placeholder={copy.jobTitlePlaceholder}
        />
      </div>

      <div className={local.fieldGrid}>
        <TextField
          variant="basic"
          mono
          type="number"
          min={0}
          label={`${copy.baseSalary} (${offer.currency})`}
          value={offer.baseSalary || ""}
          onChange={(e) =>
            patch({ baseSalary: Math.max(0, Number(e.target.value) || 0) })
          }
        />
        <CustomSelect
          variant="basic"
          layout="stacked"
          label={copy.salaryPeriod}
          value={offer.salaryPeriod}
          onChange={(val) => patch({ salaryPeriod: val as SalaryPeriod })}
          options={[
            { value: "monthly", label: copy.periodMonthly },
            { value: "annual", label: copy.periodAnnual },
            { value: "weekly", label: copy.periodWeekly },
            { value: "daily", label: copy.periodDaily },
            { value: "hourly", label: copy.periodHourly },
          ]}
        />
      </div>

      <div className={local.fieldGrid}>
        <CustomSelect
          variant="basic"
          layout="stacked"
          label={copy.grossOrNet}
          value={offer.salaryGrossNet}
          onChange={(val) => patch({ salaryGrossNet: val as SalaryGrossNet })}
          options={[
            { value: "gross", label: copy.grossLabel },
            { value: "net", label: copy.netLabel },
          ]}
        />
        <CustomSelect
          variant="basic"
          layout="stacked"
          label={copy.workArrangement}
          value={offer.workArrangement}
          onChange={(val) => {
            const next = val as WorkArrangement;
            patch({
              workArrangement: next,
              officeDaysPerWeek:
                next === "remote" ? 0 : next === "onsite" ? offer.workingDaysPerWeek : 3,
            });
          }}
          options={[
            { value: "remote", label: copy.arrRemote },
            { value: "hybrid", label: copy.arrHybrid },
            { value: "onsite", label: copy.arrOnsite },
          ]}
        />
      </div>

      {offer.workArrangement === "hybrid" && (
        <TextField
          variant="basic"
          mono
          type="number"
          min={0}
          max={7}
          label={copy.officeDaysPerWeek}
          value={offer.officeDaysPerWeek}
          onChange={(e) =>
            patch({
              officeDaysPerWeek: Math.max(0, Math.min(7, Number(e.target.value) || 0)),
            })
          }
        />
      )}

      <div className={local.fieldGrid}>
        <TextField
          variant="basic"
          mono
          type="number"
          min={1}
          max={100}
          label={copy.workingHoursWeek}
          value={offer.workingHoursPerWeek}
          onChange={(e) =>
            patch({ workingHoursPerWeek: Math.max(0, Number(e.target.value) || 0) })
          }
        />
        <TextField
          variant="basic"
          mono
          type="number"
          min={0}
          max={360}
          label={copy.commuteMinutesDay}
          value={offer.commuteMinutesPerDay}
          onChange={(e) =>
            patch({ commuteMinutesPerDay: Math.max(0, Number(e.target.value) || 0) })
          }
        />
      </div>

      <div className={local.fieldGrid}>
        <TextField
          variant="basic"
          mono
          type="number"
          min={0}
          label={copy.quickMonthlyExpenses}
          value={offer.quickMonthlyExpenses || ""}
          onChange={(e) =>
            patch({ quickMonthlyExpenses: Math.max(0, Number(e.target.value) || 0) })
          }
          disabled={offer.useDetailedExpenses}
        />
        <TextField
          variant="basic"
          mono
          type="number"
          min={0}
          label={copy.quickAnnualBonus}
          value={offer.quickAnnualBonus || ""}
          onChange={(e) =>
            patch({ quickAnnualBonus: Math.max(0, Number(e.target.value) || 0) })
          }
        />
      </div>

      {/* Quick Tax / Deductions */}
      {offer.salaryGrossNet === "gross" && (
        <div className={local.fieldGrid}>
          <CustomSelect
            variant="basic"
            layout="stacked"
            label={copy.taxMethodLabel}
            value={offer.taxMethod}
            onChange={(val) => patch({ taxMethod: val as TaxMethod })}
            options={[
              { value: "manual-deductions", label: copy.taxManual },
              { value: "effective-percent", label: copy.taxEffectivePct },
              { value: "net-direct", label: copy.taxNetDirect },
            ]}
          />
          {offer.taxMethod === "effective-percent" ? (
            <TextField
              variant="basic"
              mono
              type="number"
              min={0}
              max={90}
              label={`${copy.effectiveDeductionPct} (%)`}
              value={offer.effectiveDeductionPct || ""}
              onChange={(e) =>
                patch({
                  effectiveDeductionPct: Math.max(
                    0,
                    Math.min(90, Number(e.target.value) || 0)
                  ),
                })
              }
            />
          ) : offer.taxMethod === "manual-deductions" ? (
            <TextField
              variant="basic"
              mono
              type="number"
              min={0}
              label={copy.pph21Monthly}
              value={offer.manualDeductions.pph21Monthly || ""}
              onChange={(e) =>
                patch({
                  manualDeductions: {
                    ...offer.manualDeductions,
                    pph21Monthly: Math.max(0, Number(e.target.value) || 0),
                  },
                })
              }
            />
          ) : (
            <div />
          )}
        </div>
      )}

      {/* Expandable Advanced Section */}
      <ActionButton
        type="button"
        variant="secondary"
        size="sm"
        onClick={() => setExpanded((prev) => !prev)}
        aria-expanded={showAdvanced}
        style={{ width: "100%", justifyContent: "space-between" }}
      >
        <span>{copy.advancedDetails}</span>
        {showAdvanced ? <ChevronUp size={15} /> : <ChevronDown size={15} />}
      </ActionButton>

      {showAdvanced && (
        <div className={local.advancedBody}>
          {/* Currency, Employment Type, Payments/Year */}
          <div className={local.fieldGrid}>
            <CustomSelect
              variant="basic"
              layout="stacked"
              label={copy.currencyLabel}
              value={offer.currency}
              onChange={(val) => patch({ currency: val as CurrencyCode })}
              options={Object.keys(CURRENCIES).map((code) => ({
                value: code,
                label: code,
              }))}
            />
            <CustomSelect
              variant="basic"
              layout="stacked"
              label={copy.employmentType}
              value={offer.employmentType}
              onChange={(val) => patch({ employmentType: val as EmploymentType })}
              options={[
                { value: "permanent", label: copy.empPermanent },
                { value: "contract", label: copy.empContract },
                { value: "freelance", label: copy.empFreelance },
                { value: "contractor", label: copy.empContractor },
                { value: "internship", label: copy.empInternship },
                { value: "other", label: copy.empOther },
              ]}
            />
          </div>

          <div className={local.fieldGrid}>
            <TextField
              variant="basic"
              mono
              type="number"
              min={1}
              max={24}
              label={copy.paymentsPerYear}
              value={offer.paymentsPerYear}
              onChange={(e) =>
                patch({ paymentsPerYear: Math.max(1, Number(e.target.value) || 12) })
              }
            />
            <TextField
              variant="basic"
              label={copy.locationLabel}
              value={offer.location}
              onChange={(e) => patch({ location: e.target.value })}
            />
          </div>

          {/* BPJS & Other Manual Deductions */}
          {offer.salaryGrossNet === "gross" &&
            offer.taxMethod === "manual-deductions" && (
              <div className={local.fieldGrid}>
                <TextField
                  variant="basic"
                  mono
                  type="number"
                  min={0}
                  label={copy.bpjsKesehatanMonthly}
                  value={offer.manualDeductions.bpjsKesehatanMonthly || ""}
                  onChange={(e) =>
                    patch({
                      manualDeductions: {
                        ...offer.manualDeductions,
                        bpjsKesehatanMonthly: Math.max(0, Number(e.target.value) || 0),
                      },
                    })
                  }
                />
                <TextField
                  variant="basic"
                  mono
                  type="number"
                  min={0}
                  label={copy.bpjsKetenagakerjaanMonthly}
                  value={offer.manualDeductions.bpjsKetenagakerjaanMonthly || ""}
                  onChange={(e) =>
                    patch({
                      manualDeductions: {
                        ...offer.manualDeductions,
                        bpjsKetenagakerjaanMonthly: Math.max(
                          0,
                          Number(e.target.value) || 0
                        ),
                      },
                    })
                  }
                />
              </div>
            )}

          {/* Working Calendar & Unpaid Overtime */}
          <div className={local.fieldGrid}>
            <TextField
              variant="basic"
              mono
              type="number"
              min={0}
              max={60}
              label={copy.paidLeaveDays}
              value={offer.annualPaidLeaveDays}
              onChange={(e) =>
                patch({ annualPaidLeaveDays: Math.max(0, Number(e.target.value) || 0) })
              }
            />
            <TextField
              variant="basic"
              mono
              type="number"
              min={0}
              max={40}
              label={copy.publicHolidays}
              value={offer.publicHolidaysPerYear}
              onChange={(e) =>
                patch({ publicHolidaysPerYear: Math.max(0, Number(e.target.value) || 0) })
              }
            />
            <TextField
              variant="basic"
              mono
              type="number"
              min={0}
              max={40}
              label={copy.unpaidOvertimeWeek}
              value={offer.expectedUnpaidOvertimeWeekly}
              onChange={(e) =>
                patch({
                  expectedUnpaidOvertimeWeekly: Math.max(0, Number(e.target.value) || 0),
                })
              }
            />
            <TextField
              variant="basic"
              mono
              type="number"
              min={0}
              label={copy.annualVestedEquity}
              value={offer.equity.annualVestedValue || ""}
              onChange={(e) =>
                patch({
                  equity: {
                    ...offer.equity,
                    annualVestedValue: Math.max(0, Number(e.target.value) || 0),
                  },
                })
              }
            />
          </div>

          {/* Additional Compensation Items */}
          <div style={{ display: "grid", gap: "8px" }}>
            <div
              style={{
                display: "flex",
                alignItems: "center",
                justifyContent: "space-between",
                gap: "8px",
              }}
            >
              <strong style={{ fontSize: "12px" }}>{copy.additionalCompTitle}</strong>
              <ActionButton
                type="button"
                size="sm"
                variant="secondary"
                onClick={() =>
                  patch({
                    additionalComp: [
                      ...offer.additionalComp,
                      {
                        id: `comp-${Date.now()}`,
                        label: copy.thrOrAllowance,
                        amount: 0,
                        frequency: "annual",
                        guaranteed: true,
                        expectedPayoutPct: 100,
                      },
                    ],
                  })
                }
              >
                <Plus size={13} />
                {copy.addItem}
              </ActionButton>
            </div>

            {offer.additionalComp.map((item, idx) => (
              <div key={item.id} className={local.dynamicRow}>
                <TextField
                  variant="basic"
                  aria-label={copy.additionalCompTitle}
                  value={item.label}
                  onChange={(e) => {
                    const next = [...offer.additionalComp];
                    next[idx] = { ...item, label: e.target.value };
                    patch({ additionalComp: next });
                  }}
                />
                <TextField
                  variant="basic"
                  mono
                  type="number"
                  min={0}
                  aria-label={copy.costAmount}
                  value={item.amount || ""}
                  onChange={(e) => {
                    const next = [...offer.additionalComp];
                    next[idx] = {
                      ...item,
                      amount: Math.max(0, Number(e.target.value) || 0),
                    };
                    patch({ additionalComp: next });
                  }}
                />
                <CustomSelect
                  variant="basic"
                  ariaLabel={copy.salaryPeriod}
                  value={item.frequency}
                  onChange={(val) => {
                    const next = [...offer.additionalComp];
                    next[idx] = {
                      ...item,
                      frequency: val as "monthly" | "annual" | "one-time",
                    };
                    patch({ additionalComp: next });
                  }}
                  options={[
                    { value: "monthly", label: copy.freqMonthly },
                    { value: "annual", label: copy.freqAnnual },
                    { value: "one-time", label: copy.freqOneTime },
                  ]}
                />
                <ActionButton
                  type="button"
                  size="sm"
                  variant="danger"
                  onClick={() =>
                    patch({
                      additionalComp: offer.additionalComp.filter((_, i) => i !== idx),
                    })
                  }
                  aria-label={copy.removeOffer}
                >
                  <Trash2 size={13} />
                </ActionButton>
              </div>
            ))}
          </div>

          {/* Detailed Recurring Expenses */}
          <div style={{ display: "grid", gap: "8px" }}>
            <div
              style={{
                display: "flex",
                alignItems: "center",
                justifyContent: "space-between",
                flexWrap: "wrap",
                gap: "8px",
              }}
            >
              <label className={local.checkLabel}>
                <Checkbox
                  checked={offer.useDetailedExpenses}
                  onChange={(e) => patch({ useDetailedExpenses: e.target.checked })}
                />
                <span>{copy.useDetailedExpenses}</span>
              </label>
              {offer.useDetailedExpenses && (
                <ActionButton
                  type="button"
                  size="sm"
                  variant="secondary"
                  onClick={() =>
                    patch({
                      detailedExpenses: [
                        ...offer.detailedExpenses,
                        {
                          id: `exp-${Date.now()}`,
                          label: copy.commuteExpenseLabel,
                          amount: 0,
                          frequency: "per-office-day",
                          isOfficeRelated: true,
                        },
                      ],
                    })
                  }
                >
                  <Plus size={13} />
                  {copy.addExpense}
                </ActionButton>
              )}
            </div>

            {offer.useDetailedExpenses &&
              offer.detailedExpenses.map((exp, idx) => (
                <div key={exp.id} className={local.dynamicRow}>
                  <TextField
                    variant="basic"
                    aria-label={copy.useDetailedExpenses}
                    value={exp.label}
                    onChange={(e) => {
                      const next = [...offer.detailedExpenses];
                      next[idx] = { ...exp, label: e.target.value };
                      patch({ detailedExpenses: next });
                    }}
                  />
                  <TextField
                    variant="basic"
                    mono
                    type="number"
                    min={0}
                    aria-label={copy.costAmount}
                    value={exp.amount || ""}
                    onChange={(e) => {
                      const next = [...offer.detailedExpenses];
                      next[idx] = {
                        ...exp,
                        amount: Math.max(0, Number(e.target.value) || 0),
                      };
                      patch({ detailedExpenses: next });
                    }}
                  />
                  <CustomSelect
                    variant="basic"
                    ariaLabel={copy.salaryPeriod}
                    value={exp.frequency}
                    onChange={(val) => {
                      const next = [...offer.detailedExpenses];
                      next[idx] = { ...exp, frequency: val as ExpenseFrequency };
                      patch({ detailedExpenses: next });
                    }}
                    options={[
                      { value: "per-office-day", label: copy.freqOfficeDay },
                      { value: "per-working-day", label: copy.freqWorkingDay },
                      { value: "weekly", label: copy.freqWeekly },
                      { value: "monthly", label: copy.freqMonthly },
                      { value: "annual", label: copy.freqAnnual },
                    ]}
                  />
                  <ActionButton
                    type="button"
                    size="sm"
                    variant="danger"
                    onClick={() =>
                      patch({
                        detailedExpenses: offer.detailedExpenses.filter(
                          (_, i) => i !== idx
                        ),
                      })
                    }
                    aria-label={copy.removeOffer}
                  >
                    <Trash2 size={13} />
                  </ActionButton>
                </div>
              ))}
          </div>

          {/* One-Time Switching Costs */}
          <div style={{ display: "grid", gap: "8px" }}>
            <div
              style={{
                display: "flex",
                alignItems: "center",
                justifyContent: "space-between",
                gap: "8px",
              }}
            >
              <strong style={{ fontSize: "12px" }}>{copy.switchingCostsTitle}</strong>
              <ActionButton
                type="button"
                size="sm"
                variant="secondary"
                onClick={() =>
                  patch({
                    oneTimeSwitchingCosts: [
                      ...offer.oneTimeSwitchingCosts,
                      {
                        id: `sw-${Date.now()}`,
                        label: copy.relocationLabel,
                        amount: 0,
                        reimbursement: 0,
                      },
                    ],
                  })
                }
              >
                <Plus size={13} />
                {copy.addItem}
              </ActionButton>
            </div>
            {offer.oneTimeSwitchingCosts.map((cost, idx) => (
              <div key={cost.id} className={local.dynamicRow}>
                <TextField
                  variant="basic"
                  aria-label={copy.switchingCostsTitle}
                  value={cost.label}
                  onChange={(e) => {
                    const next = [...offer.oneTimeSwitchingCosts];
                    next[idx] = { ...cost, label: e.target.value };
                    patch({ oneTimeSwitchingCosts: next });
                  }}
                />
                <TextField
                  variant="basic"
                  mono
                  type="number"
                  min={0}
                  placeholder={copy.costAmount}
                  aria-label={copy.costAmount}
                  value={cost.amount || ""}
                  onChange={(e) => {
                    const next = [...offer.oneTimeSwitchingCosts];
                    next[idx] = {
                      ...cost,
                      amount: Math.max(0, Number(e.target.value) || 0),
                    };
                    patch({ oneTimeSwitchingCosts: next });
                  }}
                />
                <TextField
                  variant="basic"
                  mono
                  type="number"
                  min={0}
                  placeholder={copy.reimbursementLabel}
                  aria-label={copy.reimbursementLabel}
                  value={cost.reimbursement || ""}
                  onChange={(e) => {
                    const next = [...offer.oneTimeSwitchingCosts];
                    next[idx] = {
                      ...cost,
                      reimbursement: Math.max(0, Number(e.target.value) || 0),
                    };
                    patch({ oneTimeSwitchingCosts: next });
                  }}
                />
                <ActionButton
                  type="button"
                  size="sm"
                  variant="danger"
                  onClick={() =>
                    patch({
                      oneTimeSwitchingCosts: offer.oneTimeSwitchingCosts.filter(
                        (_, i) => i !== idx
                      ),
                    })
                  }
                  aria-label={copy.removeOffer}
                >
                  <Trash2 size={13} />
                </ActionButton>
              </div>
            ))}
          </div>
        </div>
      )}
    </article>
  );
}
