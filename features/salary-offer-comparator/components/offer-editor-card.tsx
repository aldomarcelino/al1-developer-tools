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
          <strong style={{ fontSize: "14px", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
            {offer.companyName || `${copy.offerLabel} ${letter}`}
          </strong>
          {isBaseline && <span className={local.baselineTag}>{baselineLabel}</span>}
        </div>

        <div style={{ display: "flex", alignItems: "center", gap: "4px" }}>
          {!isBaseline && (
            <button
              type="button"
              className={local.btnSmall}
              onClick={onSetBaseline}
              title={copy.setBaseline}
            >
              {copy.setBaseline}
            </button>
          )}
          <button
            type="button"
            className={local.btnSmall}
            onClick={() => onMove(-1)}
            disabled={index === 0}
            aria-label={copy.moveLeft}
          >
            <ArrowLeft size={13} />
          </button>
          <button
            type="button"
            className={local.btnSmall}
            onClick={() => onMove(1)}
            disabled={index === totalOffers - 1}
            aria-label={copy.moveRight}
          >
            <ArrowRight size={13} />
          </button>
          <button
            type="button"
            className={local.btnSmall}
            onClick={onDuplicate}
            disabled={totalOffers >= 5}
            title={copy.duplicateOffer}
            aria-label={copy.duplicateOffer}
          >
            <CopyPlus size={13} />
          </button>
          <button
            type="button"
            className={local.btnSmall}
            onClick={onRemove}
            disabled={totalOffers <= 2}
            title={copy.removeOffer}
            aria-label={copy.removeOffer}
          >
            <Trash2 size={13} />
          </button>
        </div>
      </div>

      {/* Quick Mode Inputs */}
      <div className={local.fieldGrid}>
        <label className={local.field}>
          <span>{copy.companyName}</span>
          <input
            className={local.input}
            value={offer.companyName}
            onChange={(e) => patch({ companyName: e.target.value })}
            placeholder={`${copy.offerLabel} ${letter}`}
          />
        </label>
        <label className={local.field}>
          <span>{copy.jobTitle}</span>
          <input
            className={local.input}
            value={offer.jobTitle}
            onChange={(e) => patch({ jobTitle: e.target.value })}
            placeholder={copy.jobTitlePlaceholder}
          />
        </label>
      </div>

      <div className={local.fieldGrid}>
        <label className={local.field}>
          <span>{copy.baseSalary} ({offer.currency})</span>
          <input
            type="number"
            min={0}
            className={`${local.input} ${local.inputMono}`}
            value={offer.baseSalary || ""}
            onChange={(e) => patch({ baseSalary: Math.max(0, Number(e.target.value) || 0) })}
          />
        </label>
        <label className={local.field}>
          <span>{copy.salaryPeriod}</span>
          <select
            className={local.select}
            value={offer.salaryPeriod}
            onChange={(e) => patch({ salaryPeriod: e.target.value as SalaryPeriod })}
          >
            <option value="monthly">{copy.periodMonthly}</option>
            <option value="annual">{copy.periodAnnual}</option>
            <option value="weekly">{copy.periodWeekly}</option>
            <option value="daily">{copy.periodDaily}</option>
            <option value="hourly">{copy.periodHourly}</option>
          </select>
        </label>
      </div>

      <div className={local.fieldGrid}>
        <label className={local.field}>
          <span>{copy.grossOrNet}</span>
          <select
            className={local.select}
            value={offer.salaryGrossNet}
            onChange={(e) => patch({ salaryGrossNet: e.target.value as SalaryGrossNet })}
          >
            <option value="gross">{copy.grossLabel}</option>
            <option value="net">{copy.netLabel}</option>
          </select>
        </label>
        <label className={local.field}>
          <span>{copy.workArrangement}</span>
          <select
            className={local.select}
            value={offer.workArrangement}
            onChange={(e) => {
              const next = e.target.value as WorkArrangement;
              patch({
                workArrangement: next,
                officeDaysPerWeek: next === "remote" ? 0 : next === "onsite" ? offer.workingDaysPerWeek : 3,
              });
            }}
          >
            <option value="remote">{copy.arrRemote}</option>
            <option value="hybrid">{copy.arrHybrid}</option>
            <option value="onsite">{copy.arrOnsite}</option>
          </select>
        </label>
      </div>

      {offer.workArrangement === "hybrid" && (
        <label className={local.field}>
          <span>{copy.officeDaysPerWeek}</span>
          <input
            type="number"
            min={0}
            max={7}
            className={`${local.input} ${local.inputMono}`}
            value={offer.officeDaysPerWeek}
            onChange={(e) => patch({ officeDaysPerWeek: Math.max(0, Math.min(7, Number(e.target.value) || 0)) })}
          />
        </label>
      )}

      <div className={local.fieldGrid}>
        <label className={local.field}>
          <span>{copy.workingHoursWeek}</span>
          <input
            type="number"
            min={1}
            max={100}
            className={`${local.input} ${local.inputMono}`}
            value={offer.workingHoursPerWeek}
            onChange={(e) => patch({ workingHoursPerWeek: Math.max(0, Number(e.target.value) || 0) })}
          />
        </label>
        <label className={local.field}>
          <span>{copy.commuteMinutesDay}</span>
          <input
            type="number"
            min={0}
            max={360}
            className={`${local.input} ${local.inputMono}`}
            value={offer.commuteMinutesPerDay}
            onChange={(e) => patch({ commuteMinutesPerDay: Math.max(0, Number(e.target.value) || 0) })}
          />
        </label>
      </div>

      <div className={local.fieldGrid}>
        <label className={local.field}>
          <span>{copy.quickMonthlyExpenses}</span>
          <input
            type="number"
            min={0}
            className={`${local.input} ${local.inputMono}`}
            value={offer.quickMonthlyExpenses || ""}
            onChange={(e) => patch({ quickMonthlyExpenses: Math.max(0, Number(e.target.value) || 0) })}
            disabled={offer.useDetailedExpenses}
          />
        </label>
        <label className={local.field}>
          <span>{copy.quickAnnualBonus}</span>
          <input
            type="number"
            min={0}
            className={`${local.input} ${local.inputMono}`}
            value={offer.quickAnnualBonus || ""}
            onChange={(e) => patch({ quickAnnualBonus: Math.max(0, Number(e.target.value) || 0) })}
          />
        </label>
      </div>

      {/* Quick Tax / Deductions */}
      {offer.salaryGrossNet === "gross" && (
        <div className={local.fieldGrid}>
          <label className={local.field}>
            <span>{copy.taxMethodLabel}</span>
            <select
              className={local.select}
              value={offer.taxMethod}
              onChange={(e) => patch({ taxMethod: e.target.value as TaxMethod })}
            >
              <option value="manual-deductions">{copy.taxManual}</option>
              <option value="effective-percent">{copy.taxEffectivePct}</option>
              <option value="net-direct">{copy.taxNetDirect}</option>
            </select>
          </label>
          {offer.taxMethod === "effective-percent" ? (
            <label className={local.field}>
              <span>{copy.effectiveDeductionPct} (%)</span>
              <input
                type="number"
                min={0}
                max={90}
                className={`${local.input} ${local.inputMono}`}
                value={offer.effectiveDeductionPct || ""}
                onChange={(e) => patch({ effectiveDeductionPct: Math.max(0, Math.min(90, Number(e.target.value) || 0)) })}
              />
            </label>
          ) : offer.taxMethod === "manual-deductions" ? (
            <label className={local.field}>
              <span>{copy.pph21Monthly}</span>
              <input
                type="number"
                min={0}
                className={`${local.input} ${local.inputMono}`}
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
            </label>
          ) : (
            <div />
          )}
        </div>
      )}

      {/* Expandable Advanced Section */}
      <button
        type="button"
        className={local.advancedToggle}
        onClick={() => setExpanded((prev) => !prev)}
        aria-expanded={showAdvanced}
      >
        <span>{copy.advancedDetails}</span>
        {showAdvanced ? <ChevronUp size={15} /> : <ChevronDown size={15} />}
      </button>

      {showAdvanced && (
        <div className={local.advancedBody}>
          {/* Currency, Employment Type, Payments/Year */}
          <div className={local.fieldGrid}>
            <label className={local.field}>
              <span>{copy.currencyLabel}</span>
              <select
                className={local.select}
                value={offer.currency}
                onChange={(e) => patch({ currency: e.target.value as CurrencyCode })}
              >
                {Object.keys(CURRENCIES).map((code) => (
                  <option key={code} value={code}>
                    {code}
                  </option>
                ))}
              </select>
            </label>
            <label className={local.field}>
              <span>{copy.employmentType}</span>
              <select
                className={local.select}
                value={offer.employmentType}
                onChange={(e) => patch({ employmentType: e.target.value as EmploymentType })}
              >
                <option value="permanent">{copy.empPermanent}</option>
                <option value="contract">{copy.empContract}</option>
                <option value="freelance">{copy.empFreelance}</option>
                <option value="contractor">{copy.empContractor}</option>
                <option value="internship">{copy.empInternship}</option>
                <option value="other">{copy.empOther}</option>
              </select>
            </label>
          </div>

          <div className={local.fieldGrid}>
            <label className={local.field}>
              <span>{copy.paymentsPerYear}</span>
              <input
                type="number"
                min={1}
                max={24}
                className={`${local.input} ${local.inputMono}`}
                value={offer.paymentsPerYear}
                onChange={(e) => patch({ paymentsPerYear: Math.max(1, Number(e.target.value) || 12) })}
              />
            </label>
            <label className={local.field}>
              <span>{copy.locationLabel}</span>
              <input
                className={local.input}
                value={offer.location}
                onChange={(e) => patch({ location: e.target.value })}
              />
            </label>
          </div>

          {/* BPJS & Other Manual Deductions */}
          {offer.salaryGrossNet === "gross" && offer.taxMethod === "manual-deductions" && (
            <div className={local.fieldGrid}>
              <label className={local.field}>
                <span>{copy.bpjsKesehatanMonthly}</span>
                <input
                  type="number"
                  min={0}
                  className={`${local.input} ${local.inputMono}`}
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
              </label>
              <label className={local.field}>
                <span>{copy.bpjsKetenagakerjaanMonthly}</span>
                <input
                  type="number"
                  min={0}
                  className={`${local.input} ${local.inputMono}`}
                  value={offer.manualDeductions.bpjsKetenagakerjaanMonthly || ""}
                  onChange={(e) =>
                    patch({
                      manualDeductions: {
                        ...offer.manualDeductions,
                        bpjsKetenagakerjaanMonthly: Math.max(0, Number(e.target.value) || 0),
                      },
                    })
                  }
                />
              </label>
            </div>
          )}

          {/* Working Calendar & Unpaid Overtime */}
          <div className={local.fieldGrid}>
            <label className={local.field}>
              <span>{copy.paidLeaveDays}</span>
              <input
                type="number"
                min={0}
                max={60}
                className={`${local.input} ${local.inputMono}`}
                value={offer.annualPaidLeaveDays}
                onChange={(e) => patch({ annualPaidLeaveDays: Math.max(0, Number(e.target.value) || 0) })}
              />
            </label>
            <label className={local.field}>
              <span>{copy.publicHolidays}</span>
              <input
                type="number"
                min={0}
                max={40}
                className={`${local.input} ${local.inputMono}`}
                value={offer.publicHolidaysPerYear}
                onChange={(e) => patch({ publicHolidaysPerYear: Math.max(0, Number(e.target.value) || 0) })}
              />
            </label>
            <label className={local.field}>
              <span>{copy.unpaidOvertimeWeek}</span>
              <input
                type="number"
                min={0}
                max={40}
                className={`${local.input} ${local.inputMono}`}
                value={offer.expectedUnpaidOvertimeWeekly}
                onChange={(e) => patch({ expectedUnpaidOvertimeWeekly: Math.max(0, Number(e.target.value) || 0) })}
              />
            </label>
            <label className={local.field}>
              <span>{copy.annualVestedEquity}</span>
              <input
                type="number"
                min={0}
                className={`${local.input} ${local.inputMono}`}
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
            </label>
          </div>

          {/* Additional Compensation Items */}
          <div style={{ display: "grid", gap: "8px" }}>
            <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between" }}>
              <strong style={{ fontSize: "12px" }}>{copy.additionalCompTitle}</strong>
              <button
                type="button"
                className={local.btnSmall}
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
              </button>
            </div>

            {offer.additionalComp.map((item, idx) => (
              <div
                key={item.id}
                style={{ display: "grid", gridTemplateColumns: "1.2fr 1fr 0.9fr auto", gap: "6px", alignItems: "center" }}
              >
                <input
                  className={local.input}
                  value={item.label}
                  onChange={(e) => {
                    const next = [...offer.additionalComp];
                    next[idx] = { ...item, label: e.target.value };
                    patch({ additionalComp: next });
                  }}
                />
                <input
                  type="number"
                  min={0}
                  className={`${local.input} ${local.inputMono}`}
                  value={item.amount || ""}
                  onChange={(e) => {
                    const next = [...offer.additionalComp];
                    next[idx] = { ...item, amount: Math.max(0, Number(e.target.value) || 0) };
                    patch({ additionalComp: next });
                  }}
                />
                <select
                  className={local.select}
                  value={item.frequency}
                  onChange={(e) => {
                    const next = [...offer.additionalComp];
                    next[idx] = { ...item, frequency: e.target.value as "monthly" | "annual" | "one-time" };
                    patch({ additionalComp: next });
                  }}
                >
                  <option value="monthly">{copy.freqMonthly}</option>
                  <option value="annual">{copy.freqAnnual}</option>
                  <option value="one-time">{copy.freqOneTime}</option>
                </select>
                <button
                  type="button"
                  className={local.btnSmall}
                  onClick={() =>
                    patch({
                      additionalComp: offer.additionalComp.filter((_, i) => i !== idx),
                    })
                  }
                  aria-label={copy.removeOffer}
                >
                  <Trash2 size={13} />
                </button>
              </div>
            ))}
          </div>

          {/* Detailed Recurring Expenses */}
          <div style={{ display: "grid", gap: "8px" }}>
            <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", flexWrap: "wrap", gap: "6px" }}>
              <label style={{ display: "inline-flex", alignItems: "center", gap: "6px", fontSize: "12px", fontWeight: 700, cursor: "pointer" }}>
                <input
                  type="checkbox"
                  checked={offer.useDetailedExpenses}
                  onChange={(e) => patch({ useDetailedExpenses: e.target.checked })}
                />
                <span>{copy.useDetailedExpenses}</span>
              </label>
              {offer.useDetailedExpenses && (
                <button
                  type="button"
                  className={local.btnSmall}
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
                </button>
              )}
            </div>

            {offer.useDetailedExpenses &&
              offer.detailedExpenses.map((exp, idx) => (
                <div
                  key={exp.id}
                  style={{ display: "grid", gridTemplateColumns: "1.2fr 1fr 1fr auto", gap: "6px", alignItems: "center" }}
                >
                  <input
                    className={local.input}
                    value={exp.label}
                    onChange={(e) => {
                      const next = [...offer.detailedExpenses];
                      next[idx] = { ...exp, label: e.target.value };
                      patch({ detailedExpenses: next });
                    }}
                  />
                  <input
                    type="number"
                    min={0}
                    className={`${local.input} ${local.inputMono}`}
                    value={exp.amount || ""}
                    onChange={(e) => {
                      const next = [...offer.detailedExpenses];
                      next[idx] = { ...exp, amount: Math.max(0, Number(e.target.value) || 0) };
                      patch({ detailedExpenses: next });
                    }}
                  />
                  <select
                    className={local.select}
                    value={exp.frequency}
                    onChange={(e) => {
                      const next = [...offer.detailedExpenses];
                      next[idx] = { ...exp, frequency: e.target.value as ExpenseFrequency };
                      patch({ detailedExpenses: next });
                    }}
                  >
                    <option value="per-office-day">{copy.freqOfficeDay}</option>
                    <option value="per-working-day">{copy.freqWorkingDay}</option>
                    <option value="weekly">{copy.freqWeekly}</option>
                    <option value="monthly">{copy.freqMonthly}</option>
                    <option value="annual">{copy.freqAnnual}</option>
                  </select>
                  <button
                    type="button"
                    className={local.btnSmall}
                    onClick={() =>
                      patch({
                        detailedExpenses: offer.detailedExpenses.filter((_, i) => i !== idx),
                      })
                    }
                    aria-label={copy.removeOffer}
                  >
                    <Trash2 size={13} />
                  </button>
                </div>
              ))}
          </div>

          {/* One-Time Switching Costs */}
          <div style={{ display: "grid", gap: "8px" }}>
            <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between" }}>
              <strong style={{ fontSize: "12px" }}>{copy.switchingCostsTitle}</strong>
              <button
                type="button"
                className={local.btnSmall}
                onClick={() =>
                  patch({
                    oneTimeSwitchingCosts: [
                      ...offer.oneTimeSwitchingCosts,
                      { id: `sw-${Date.now()}`, label: copy.relocationLabel, amount: 0, reimbursement: 0 },
                    ],
                  })
                }
              >
                <Plus size={13} />
                {copy.addItem}
              </button>
            </div>
            {offer.oneTimeSwitchingCosts.map((cost, idx) => (
              <div
                key={cost.id}
                style={{ display: "grid", gridTemplateColumns: "1.1fr 1fr 1fr auto", gap: "6px", alignItems: "center" }}
              >
                <input
                  className={local.input}
                  value={cost.label}
                  onChange={(e) => {
                    const next = [...offer.oneTimeSwitchingCosts];
                    next[idx] = { ...cost, label: e.target.value };
                    patch({ oneTimeSwitchingCosts: next });
                  }}
                />
                <input
                  type="number"
                  min={0}
                  placeholder={copy.costAmount}
                  className={`${local.input} ${local.inputMono}`}
                  value={cost.amount || ""}
                  onChange={(e) => {
                    const next = [...offer.oneTimeSwitchingCosts];
                    next[idx] = { ...cost, amount: Math.max(0, Number(e.target.value) || 0) };
                    patch({ oneTimeSwitchingCosts: next });
                  }}
                />
                <input
                  type="number"
                  min={0}
                  placeholder={copy.reimbursementLabel}
                  className={`${local.input} ${local.inputMono}`}
                  value={cost.reimbursement || ""}
                  onChange={(e) => {
                    const next = [...offer.oneTimeSwitchingCosts];
                    next[idx] = { ...cost, reimbursement: Math.max(0, Number(e.target.value) || 0) };
                    patch({ oneTimeSwitchingCosts: next });
                  }}
                />
                <button
                  type="button"
                  className={local.btnSmall}
                  onClick={() =>
                    patch({
                      oneTimeSwitchingCosts: offer.oneTimeSwitchingCosts.filter((_, i) => i !== idx),
                    })
                  }
                  aria-label={copy.removeOffer}
                >
                  <Trash2 size={13} />
                </button>
              </div>
            ))}
          </div>
        </div>
      )}
    </article>
  );
}
