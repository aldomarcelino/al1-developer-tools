"use client";

import { useState } from "react";
import { Gift, Plus, RotateCcw, SlidersHorizontal } from "lucide-react";
import { useI18n } from "@/lib/i18n/context";
import {
  BENEFIT_KEYS,
  createDefaultPriorities,
  PRIORITY_PRESET_WEIGHTS,
} from "../lib/presets";
import type {
  BenefitStatus,
  JobOffer,
  OfferMetrics,
  PriorityCategory,
  PriorityPresetId,
} from "../lib/types";
import local from "../styles.module.css";

interface BenefitsPrioritiesSectionProps {
  offers: JobOffer[];
  metrics: OfferMetrics[];
  priorities: PriorityCategory[];
  onUpdateOffer: (updated: JobOffer) => void;
  onUpdatePriorities: (next: PriorityCategory[]) => void;
}

export function BenefitsPrioritiesSection({
  offers,
  metrics,
  priorities,
  onUpdateOffer,
  onUpdatePriorities,
}: BenefitsPrioritiesSectionProps) {
  const { t } = useI18n();
  const copy = t.salaryComparator;
  const [customCategoryName, setCustomCategoryName] = useState("");
  const [preset, setPreset] = useState<PriorityPresetId>("balanced");

  const applyPreset = (id: PriorityPresetId) => {
    setPreset(id);
    const weights = PRIORITY_PRESET_WEIGHTS[id];
    onUpdatePriorities(
      priorities.map((cat) => ({
        ...cat,
        weight: weights[cat.id] ?? cat.weight,
      }))
    );
  };

  const getCategoryLabel = (cat: PriorityCategory) => {
    if (cat.customLabel) return cat.customLabel;
    if (cat.labelKey && cat.labelKey in copy) {
      return copy[cat.labelKey as keyof typeof copy] as string;
    }
    return cat.id;
  };

  return (
    <div style={{ display: "grid", gap: "20px" }}>
      {/* Benefits Matrix */}
      <section className={local.card} aria-label={copy.benefitsMatrixTitle}>
        <div className={local.cardHeader}>
          <h2 className={local.cardTitle}>
            <Gift size={18} />
            {copy.benefitsMatrixTitle}
          </h2>
          <span style={{ fontSize: "12px", color: "var(--muted)" }}>
            {copy.benefitsNote}
          </span>
        </div>

        <div className={local.tableWrap}>
          <table className={local.table}>
            <thead>
              <tr>
                <th>{copy.benefitColumn}</th>
                {offers.map((o, idx) => (
                  <th key={o.id}>
                    {o.companyName || `Offer ${String.fromCharCode(65 + idx)}`}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {BENEFIT_KEYS.map((key) => {
                const label = copy[`ben_${key}` as keyof typeof copy] as string;
                return (
                  <tr key={key}>
                    <td>
                      <strong>{label}</strong>
                    </td>
                    {offers.map((offer) => {
                      const entry = offer.benefits[key] ?? {
                        status: "unknown",
                        estimatedAnnualValue: null,
                      };
                      return (
                        <td key={offer.id}>
                          <div style={{ display: "flex", gap: "6px", alignItems: "center", minWidth: "150px" }}>
                            <select
                              className={local.select}
                              value={entry.status}
                              onChange={(e) =>
                                onUpdateOffer({
                                  ...offer,
                                  benefits: {
                                    ...offer.benefits,
                                    [key]: {
                                      ...entry,
                                      status: e.target.value as BenefitStatus,
                                    },
                                  },
                                })
                              }
                            >
                              <option value="unknown">{copy.benUnknown}</option>
                              <option value="available">{copy.benAvailable}</option>
                              <option value="unavailable">{copy.benUnavailable}</option>
                            </select>
                            {entry.status === "available" && (
                              <input
                                type="number"
                                min={0}
                                placeholder={copy.annualValShort}
                                className={`${local.input} ${local.inputMono}`}
                                style={{ width: "92px" }}
                                value={entry.estimatedAnnualValue ?? ""}
                                onChange={(e) =>
                                  onUpdateOffer({
                                    ...offer,
                                    benefits: {
                                      ...offer.benefits,
                                      [key]: {
                                        ...entry,
                                        estimatedAnnualValue:
                                          e.target.value === "" ? null : Math.max(0, Number(e.target.value)),
                                      },
                                    },
                                  })
                                }
                              />
                            )}
                          </div>
                        </td>
                      );
                    })}
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </section>

      {/* Personal Priorities & Weighted Decision Matrix */}
      <section className={local.card} aria-label={copy.prioritiesTitle}>
        <div className={local.cardHeader}>
          <h2 className={local.cardTitle}>
            <SlidersHorizontal size={18} />
            {copy.prioritiesTitle}
          </h2>
          <div className={local.controlRow}>
            <select
              className={local.select}
              style={{ width: "auto" }}
              value={preset}
              onChange={(e) => applyPreset(e.target.value as PriorityPresetId)}
              aria-label={copy.priorityPresetLabel}
            >
              <option value="balanced">{copy.presetBalanced}</option>
              <option value="maximize-income">{copy.presetMaxIncome}</option>
              <option value="career-growth">{copy.presetCareerGrowth}</option>
              <option value="work-life-balance">{copy.presetWorkLife}</option>
              <option value="family-stability">{copy.presetFamily}</option>
              <option value="remote-first">{copy.presetRemoteFirst}</option>
            </select>
            <button
              type="button"
              className={local.btnSmall}
              onClick={() => {
                setPreset("balanced");
                onUpdatePriorities(createDefaultPriorities());
              }}
            >
              <RotateCcw size={13} />
              {copy.resetWeights}
            </button>
          </div>
        </div>

        <div className={local.tableWrap}>
          <table className={local.table}>
            <thead>
              <tr>
                <th>{copy.categoryCol}</th>
                <th>{copy.weightCol} (1–10)</th>
                {offers.map((o, idx) => (
                  <th key={o.id}>
                    {o.companyName || `Offer ${String.fromCharCode(65 + idx)}`}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {priorities.map((cat, cIdx) => (
                <tr key={cat.id}>
                  <td>
                    <label style={{ display: "inline-flex", alignItems: "center", gap: "8px", cursor: "pointer" }}>
                      <input
                        type="checkbox"
                        checked={cat.enabled}
                        onChange={(e) => {
                          const next = [...priorities];
                          next[cIdx] = { ...cat, enabled: e.target.checked };
                          onUpdatePriorities(next);
                        }}
                      />
                      <span>
                        <strong>{getCategoryLabel(cat)}</strong>
                        {cat.autoCalculated && (
                          <span style={{ fontSize: "11px", color: "var(--muted)", marginLeft: "6px" }}>
                            ({copy.autoCalculatedBadge})
                          </span>
                        )}
                      </span>
                    </label>
                  </td>
                  <td>
                    <div style={{ display: "flex", alignItems: "center", gap: "8px" }}>
                      <input
                        type="range"
                        min={1}
                        max={10}
                        value={cat.weight}
                        disabled={!cat.enabled}
                        onChange={(e) => {
                          const next = [...priorities];
                          next[cIdx] = { ...cat, weight: Number(e.target.value) };
                          onUpdatePriorities(next);
                        }}
                      />
                      <span className={local.inputMono} style={{ fontSize: "12px", minWidth: "20px" }}>
                        {cat.weight}
                      </span>
                    </div>
                  </td>
                  {offers.map((offer, oIdx) => {
                    const autoScore = metrics[oIdx]?.categoryScores[cat.id];
                    if (cat.autoCalculated) {
                      return (
                        <td key={offer.id} className={local.inputMono}>
                          {autoScore !== null && autoScore !== undefined ? `${autoScore.toFixed(1)} / 10` : copy.benUnknown}
                        </td>
                      );
                    }
                    const rating = offer.priorityRatings[cat.id];
                    return (
                      <td key={offer.id}>
                        <select
                          className={local.select}
                          style={{ width: "110px" }}
                          disabled={!cat.enabled}
                          value={rating ?? ""}
                          onChange={(e) => {
                            const val = e.target.value === "" ? null : Number(e.target.value);
                            onUpdateOffer({
                              ...offer,
                              priorityRatings: {
                                ...offer.priorityRatings,
                                [cat.id]: val,
                              },
                            });
                          }}
                        >
                          <option value="">{copy.benUnknown}</option>
                          {[10, 9, 8, 7, 6, 5, 4, 3, 2, 1].map((n) => (
                            <option key={n} value={n}>
                              {n} / 10
                            </option>
                          ))}
                        </select>
                      </td>
                    );
                  })}
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        {/* Add Custom Priority Category */}
        <div className={local.controlRow}>
          <input
            className={local.input}
            style={{ maxWidth: "260px" }}
            value={customCategoryName}
            placeholder={copy.customCategoryPlaceholder}
            onChange={(e) => setCustomCategoryName(e.target.value)}
          />
          <button
            type="button"
            className={local.btnSmall}
            disabled={!customCategoryName.trim()}
            onClick={() => {
              const label = customCategoryName.trim();
              if (!label) return;
              onUpdatePriorities([
                ...priorities,
                {
                  id: `custom-${Date.now()}`,
                  customLabel: label,
                  weight: 7,
                  enabled: true,
                },
              ]);
              setCustomCategoryName("");
            }}
          >
            <Plus size={14} />
            {copy.addCustomCategory}
          </button>
        </div>

        <p className={local.disclaimer}>{copy.priorityDisclaimer}</p>
      </section>
    </div>
  );
}
