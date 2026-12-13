"use client";

import React, { useMemo } from "react";
import {
  ArrowRight,
  CreditCard,
  Plus,
  Repeat,
  Scale,
  ShieldCheck,
  Sparkles,
  Tag,
  Upload,
  Wallet,
} from "lucide-react";
import { useI18n } from "@/lib/i18n/context";
import { ActionButton } from "@/components/ui/action-button";
import { formatCurrency } from "../lib/currency";
import { ILLUSTRATIVE_EXAMPLES } from "../lib/presets";
import { calculateRealCost } from "../lib/tco-engine";
import type { CostScenario } from "../lib/types";
import { ProductIllustration } from "./product-illustration";
import styles from "../styles.module.css";

export type EditorViewId = "inspector" | "compare" | "alternatives";
export type AlternativeSubTabId = "installment" | "buy-rent-sub" | "subscription";

export interface RealCostLandingProps {
  scenarios: CostScenario[];
  onStartCustom: () => void;
  onSelectExample: (exampleId: string) => void;
  onResumeScenario: (scenarioId: string) => void;
  onQuickJump: (view: EditorViewId, altTab?: AlternativeSubTabId) => void;
  onTriggerImportJson: () => void;
}

const EXAMPLE_TONES: Record<string, string> = {
  "ex-smartphone": "cardToneLilac",
  "ex-laptop": "cardToneMint",
  "ex-coffee": "cardToneOrange",
  "ex-motorcycle": "cardToneLime",
};

export function RealCostLanding({
  scenarios,
  onStartCustom,
  onSelectExample,
  onResumeScenario,
  onQuickJump,
  onTriggerImportJson,
}: RealCostLandingProps) {
  const { t } = useI18n();
  const l = t.realCostCalculator.landing;
  const w = t.realCostCalculator.workspace;

  const savedScenarios = useMemo(
    () =>
      scenarios
        .filter((s) => s.purchasePrice > 0 || s.costItems.length > 0)
        .map((scenario) => ({
          scenario,
          result: calculateRealCost(scenario),
        })),
    [scenarios]
  );

  const exampleCards = useMemo(
    () =>
      ILLUSTRATIVE_EXAMPLES.map((ex) => {
        const preview = ex.build();
        const result = calculateRealCost(preview);
        return { ex, preview, result };
      }),
    []
  );

  return (
    <div className={styles.landingStack}>
      {/* Editorial Bento Intro Card */}
      <section className={styles.landingHeroBento} aria-label={w.heroAria}>
        <div className={styles.landingHeroCopy}>
          <div className={styles.landingBadgeRow}>
            <span className={styles.taglinePillDark}>
              <Tag size={13} aria-hidden="true" />
              {l.badge}
            </span>
            <span className={styles.privacyMicroPill}>
              <ShieldCheck size={13} aria-hidden="true" />
              {w.localOnly}
            </span>
          </div>

          <h2 className={styles.landingHeadline}>{l.headline}</h2>
          <p className={styles.landingSubheadline}>{l.subheadline}</p>

          <div className={styles.landingCtaRow}>
            <button
              type="button"
              className={styles.boostioPrimaryBtn}
              onClick={onStartCustom}
            >
              <span className={styles.boostioPrimaryLabel}>
                <Plus size={16} aria-hidden="true" />
                {l.startCustomBtn}
              </span>
              <span className={styles.boostioBridge} aria-hidden="true" />
              <span className={styles.boostioCircleIcon} aria-hidden="true">
                <ArrowRight size={15} />
              </span>
            </button>

            <ActionButton size="md" onClick={onTriggerImportJson}>
              <Upload size={15} />
              {l.importJsonBtn}
            </ActionButton>
          </div>
        </div>

        {/* Layered Geometric Price-Tag Breakdown Visual */}
        <div className={styles.priceTagCard} aria-hidden="true">
          <div className={`${styles.tagLayer} ${styles.tagLayerLime}`}>
            <span>{w.tagLayers.sticker}</span>
            <span className={styles.tagLayerHint}>{w.tagLayers.visible}</span>
          </div>
          <div className={`${styles.tagLayer} ${styles.tagLayerOrange}`}>
            <span>{w.tagLayers.accMaint}</span>
            <span className={styles.tagLayerHint}>{w.tagLayers.overTime}</span>
          </div>
          <div className={`${styles.tagLayer} ${styles.tagLayerLilac}`}>
            <span>{w.tagLayers.subsEnergy}</span>
            <span className={styles.tagLayerHint}>{w.tagLayers.recurring}</span>
          </div>
          <div className={`${styles.tagLayer} ${styles.tagLayerGreen}`}>
            <span>{w.tagLayers.resale}</span>
            <span className={styles.tagLayerStrong}>{w.tagLayers.netRealCost}</span>
          </div>
        </div>
      </section>

      {/* Specialized Calculator Quick Mode Strip */}
      <section className={styles.quickModeStrip} aria-label={l.quickModesLabel}>
        <span className={styles.quickModeLabel}>
          <Sparkles size={14} aria-hidden="true" />
          {l.quickModesLabel}
        </span>
        <div className={styles.quickModePills}>
          <button
            type="button"
            className={styles.quickModePill}
            onClick={() => onQuickJump("compare")}
          >
            <Scale size={14} aria-hidden="true" />
            {l.quickCompare}
          </button>
          <button
            type="button"
            className={styles.quickModePill}
            onClick={() => onQuickJump("alternatives", "installment")}
          >
            <CreditCard size={14} aria-hidden="true" />
            {l.quickInstallment}
          </button>
          <button
            type="button"
            className={styles.quickModePill}
            onClick={() => onQuickJump("alternatives", "buy-rent-sub")}
          >
            <Wallet size={14} aria-hidden="true" />
            {l.quickBuyRentSub}
          </button>
          <button
            type="button"
            className={styles.quickModePill}
            onClick={() => onQuickJump("alternatives", "subscription")}
          >
            <Repeat size={14} aria-hidden="true" />
            {l.quickSubscriptions}
          </button>
        </div>
      </section>

      {/* Conditional Saved Scenarios Resume Strip */}
      {savedScenarios.length > 0 ? (
        <section className={styles.savedSection} aria-labelledby="rc-saved-heading">
          <div className={styles.sectionHeaderRow}>
            <div>
              <h2 id="rc-saved-heading" className={styles.sectionTitle}>
                {l.savedTitle}
              </h2>
              <p className={styles.sectionSubtitle}>{l.savedSubtitle}</p>
            </div>
          </div>

          <div className={styles.savedStripGrid}>
            {savedScenarios.map(({ scenario, result }) => (
              <button
                key={scenario.id}
                type="button"
                className={styles.savedResumeCard}
                onClick={() => onResumeScenario(scenario.id)}
              >
                <ProductIllustration category={scenario.category} size="sm" />
                <div className={styles.savedCardMeta}>
                  <span className={styles.savedCardName}>{scenario.name}</span>
                  <span className={styles.savedCardCost}>
                    {formatCurrency(result.netOwnershipCost, scenario.currency)}
                  </span>
                  <span className={styles.savedCardSub}>
                    {l.monthsShort.replace("{months}", String(scenario.durationMonths))} ·{" "}
                    {l.stickerShort} {formatCurrency(result.purchasePrice, scenario.currency, true)}
                  </span>
                </div>
                <span className={styles.savedResumePill}>
                  {l.resumeAction} <ArrowRight size={13} aria-hidden="true" />
                </span>
              </button>
            ))}
          </div>
        </section>
      ) : null}

      {/* Visual Shortcut Grid — 1-Click Example Scenarios + Blank Custom Card */}
      <section className={styles.examplesSection} aria-labelledby="rc-examples-heading">
        <div className={styles.sectionHeaderRow}>
          <div>
            <h2 id="rc-examples-heading" className={styles.sectionTitle}>
              {l.examplesTitle}
            </h2>
            <p className={styles.sectionSubtitle}>{l.examplesSubtitle}</p>
          </div>
        </div>

        <div className={styles.exampleBentoGrid}>
          {exampleCards.map(({ ex, preview, result }) => {
            const categoryLabel =
              (w.categoryLabels as Record<string, string>)[preview.category] ?? preview.category;
            const title =
              (w.exampleLabels as Record<string, string>)[ex.id] ?? ex.label;
            const note =
              (l.exampleNotes as Record<string, string>)[ex.id] ?? ex.note;
            const years = Math.round((preview.durationMonths / 12) * 10) / 10;
            const pct = result.additionalCostPercent;
            const sign = pct > 0 ? "+" : "";
            const toneClass = EXAMPLE_TONES[ex.id] ?? "cardToneLime";

            return (
              <button
                key={ex.id}
                type="button"
                className={`${styles.exampleCard} ${styles[toneClass]}`}
                onClick={() => onSelectExample(ex.id)}
              >
                <div className={styles.exampleCardTop}>
                  <div className={styles.exampleBadges}>
                    <span className={styles.categoryChip}>{categoryLabel}</span>
                    <span className={styles.horizonChip}>
                      {l.yearsShort.replace("{years}", String(years))}
                    </span>
                  </div>
                  <ProductIllustration category={preview.category} size="md" />
                </div>

                <div className={styles.exampleCardBody}>
                  <h3 className={styles.exampleCardTitle}>{title}</h3>
                  <p className={styles.exampleCardNote}>{note}</p>
                </div>

                <div className={styles.examplePriceCompare}>
                  <div className={styles.examplePriceCol}>
                    <span className={styles.examplePriceLabel}>{l.stickerShort}</span>
                    <span className={styles.exampleStickerVal}>
                      {formatCurrency(result.purchasePrice, preview.currency, true)}
                    </span>
                  </div>
                  <div className={styles.examplePriceDivider} aria-hidden="true" />
                  <div className={styles.examplePriceCol}>
                    <span className={styles.examplePriceLabel}>{l.trueNetShort}</span>
                    <span className={styles.exampleNetVal}>
                      {formatCurrency(result.netOwnershipCost, preview.currency, true)}
                    </span>
                  </div>
                  <span
                    className={[
                      styles.exampleDeltaPill,
                      pct > 0 ? styles.deltaWarn : styles.deltaGood,
                    ].join(" ")}
                  >
                    {l.hiddenDelta
                      .replace("{sign}", sign)
                      .replace("{pct}", pct.toFixed(0))}
                  </span>
                </div>

                {/* Boostio-style connected pill CTA */}
                <div className={styles.boostioConnectedRow} aria-hidden="true">
                  <span className={styles.boostioConnectedLabel}>{l.openEditorPill}</span>
                  <span className={styles.boostioConnectedBridge} />
                  <span className={styles.boostioConnectedCircle}>
                    <ArrowRight size={14} />
                  </span>
                </div>
              </button>
            );
          })}

          {/* Blank Custom Item Bento Card */}
          <button
            type="button"
            className={`${styles.exampleCard} ${styles.exampleCardBlank}`}
            onClick={onStartCustom}
          >
            <div className={styles.exampleCardTop}>
              <div className={styles.exampleBadges}>
                <span className={styles.categoryChip}>{l.startBlankCategory}</span>
              </div>
              <ProductIllustration category="custom" size="md" />
            </div>

            <div className={styles.exampleCardBody}>
              <h3 className={styles.exampleCardTitle}>{l.startBlankTitle}</h3>
              <p className={styles.exampleCardNote}>{l.startBlankNote}</p>
            </div>

            <div className={styles.boostioConnectedRow} aria-hidden="true">
              <span className={styles.boostioConnectedLabel}>{l.startBlankPill}</span>
              <span className={styles.boostioConnectedBridge} />
              <span className={styles.boostioConnectedCircle}>
                <Plus size={14} />
              </span>
            </div>
          </button>
        </div>
      </section>
    </div>
  );
}
