"use client";

import React, { useMemo, useState } from "react";
import Link from "next/link";
import { Upload } from "lucide-react";
import { ToolFaq } from "@/components/cummon/tool-faq";
import { ActionButton } from "@/components/ui/action-button";
import { InlineTitleInput } from "@/components/ui/inline-title-input";
import { BRAND_COLORS } from "@/lib/brand-colors";
import { useI18n } from "@/lib/i18n/context";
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
  activeScenario: CostScenario | null;
  onStartCustom: (initialName?: string) => void;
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
  activeScenario,
  onStartCustom,
  onSelectExample,
  onResumeScenario,
  onQuickJump,
  onTriggerImportJson,
}: RealCostLandingProps) {
  const { t } = useI18n();
  const l = t.realCostCalculator.landing;
  const w = t.realCostCalculator.workspace;
  const g = t.realCostCalculator.guide;

  const [quickName, setQuickName] = useState("");
  const [pillFocused, setPillFocused] = useState(false);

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

  const hasSaved = savedScenarios.length > 0;
  const resumeCandidate =
    activeScenario &&
    (activeScenario.purchasePrice > 0 || activeScenario.costItems.length > 0)
      ? activeScenario
      : (savedScenarios[0]?.scenario ?? null);
  const showContinue = hasSaved && Boolean(resumeCandidate) && !quickName.trim();
  const isExpandedInput = pillFocused || quickName.trim().length > 0;

  const faqItems = useMemo(
    () => [
      { id: "rc-faq-1", question: g.q1Title, answer: g.q1Body },
      { id: "rc-faq-2", question: g.q2Title, answer: g.q2Body },
      {
        id: "rc-faq-3",
        question: g.q3Title,
        answer: (
          <>
            {g.q3Prefix}
            <Link href="/tools/percentage-calculator">{g.q3Link}</Link>
            {g.q3Suffix}
          </>
        ),
      },
      { id: "rc-faq-4", question: g.q4Title, answer: g.q4Body },
      {
        id: "rc-faq-5",
        question: g.q5Title,
        answer: (
          <>
            {g.q5Prefix}
            <Link href="/tools/unit-converter">{g.q5Link}</Link>
            {g.q5Suffix}
          </>
        ),
      },
      {
        id: "rc-faq-6",
        question: g.q6Title,
        answer: (
          <>
            {g.q6Prefix}
            <Link href="/tools/notes">{g.q6NotesLink}</Link>
            {g.q6Middle}
            <Link href="/tools/invoice-generator">{g.q6InvoiceLink}</Link>
            {g.q6Suffix}
          </>
        ),
      },
    ],
    [g]
  );

  return (
    <div className={styles.landingStack}>
      {/* Asymmetric Creative Bento Hero (matching assignment-tracker / content-planner / habit-tracker) */}
      <section className={styles.bentoHero} aria-label={w.heroAria}>
        {/* Left Main Bento Surface */}
        <div className={styles.bentoMainCard}>
          <div className={styles.bentoMainTop}>
            <h1 className={styles.landingHeadline}>{l.headline}</h1>
            <p className={styles.landingSubheadline}>{l.subheadline}</p>

            {/* Integrated Quick-Start Pill Bar */}
            <form
              className={[
                styles.heroPillBar,
                isExpandedInput && styles.heroPillBarFocused,
              ]
                .filter(Boolean)
                .join(" ")}
              onSubmit={(e) => {
                e.preventDefault();
                if (quickName.trim()) {
                  onStartCustom(quickName.trim());
                  return;
                }
                if (showContinue && resumeCandidate) {
                  onResumeScenario(resumeCandidate.id);
                  return;
                }
                onStartCustom();
              }}
            >
              <InlineTitleInput
                size="sm"
                data-field-variant="inline"
                className={styles.heroPillInput}
                value={quickName}
                onFocus={() => setPillFocused(true)}
                onBlur={(e) => {
                  if (!e.currentTarget.form?.contains(e.relatedTarget as Node)) {
                    setPillFocused(false);
                  }
                }}
                onChange={(e) => setQuickName(e.target.value)}
                placeholder={l.quickPlaceholder}
                aria-label={l.quickPlaceholder}
              />
              <button type="submit" className={styles.bentoBlackBtn}>
                {showContinue && resumeCandidate ? (
                  <span className={styles.bentoBtnLabel}>
                    <span>{l.continueBtn}</span>
                    <span
                      className={[
                        styles.bentoBtnSuffix,
                        isExpandedInput && styles.bentoBtnSuffixCollapsed,
                      ]
                        .filter(Boolean)
                        .join(" ")}
                    >
                      : {resumeCandidate.name}
                    </span>
                  </span>
                ) : (
                  l.startCustomBtn
                )}
              </button>
            </form>

            <div className={styles.heroSecondaryRow}>
              <ActionButton variant="secondary" size="sm" onClick={onTriggerImportJson}>
                <Upload size={14} aria-hidden="true" />
                {l.importJsonBtn}
              </ActionButton>
            </div>

            <p className={styles.heroPrivacyNote}>{l.privacyNote}</p>
          </div>

          {/* Compact Layered Price-Tag Breakdown Visual */}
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
        </div>

        {/* Right Stacked Bento Cards */}
        <div className={styles.bentoSideStack}>
          {/* Top Orange Trend / Compare & Break-Even Card */}
          <button
            type="button"
            className={styles.bentoOrangeCard}
            onClick={() => onQuickJump("compare")}
          >
            <h2 className={styles.bentoOrangeHeading}>{l.orangeCardTitle}</h2>

            <div className={styles.bentoChartWrap}>
              <span className={styles.bentoLimeBadge}>{l.orangeBadge}</span>
              <svg
                viewBox="0 0 320 140"
                fill="none"
                className={styles.bentoTrendSvg}
                aria-hidden="true"
              >
                <line
                  x1="78"
                  y1="96"
                  x2="78"
                  y2="136"
                  stroke={BRAND_COLORS.surface}
                  strokeWidth="1.5"
                  opacity="0.65"
                />
                <line
                  x1="176"
                  y1="66"
                  x2="176"
                  y2="136"
                  stroke={BRAND_COLORS.surface}
                  strokeWidth="1.5"
                  opacity="0.65"
                />
                <line
                  x1="286"
                  y1="30"
                  x2="286"
                  y2="136"
                  stroke={BRAND_COLORS.surface}
                  strokeWidth="1.8"
                  opacity="0.9"
                />
                <path
                  d="M10 116 L78 96 L176 66 L286 30"
                  stroke={BRAND_COLORS.surface}
                  strokeWidth="3"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
                <path
                  d="M10 124 L78 106 L176 88 L286 64"
                  stroke={BRAND_COLORS.ink}
                  strokeWidth="2.5"
                  strokeDasharray="6 4"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
                <circle cx="78" cy="96" r="4.5" fill={BRAND_COLORS.surface} />
                <circle cx="176" cy="66" r="4.5" fill={BRAND_COLORS.surface} />
                <circle
                  cx="286"
                  cy="30"
                  r="7"
                  fill="var(--palette-lime)"
                  stroke="var(--ink)"
                  strokeWidth="2"
                />
              </svg>
            </div>
          </button>

          {/* Bottom Ink / Dark Payment & Alternatives Card */}
          <button
            type="button"
            className={styles.bentoDarkCard}
            onClick={() => onQuickJump("alternatives", "installment")}
          >
            <h2 className={styles.bentoDarkHeading}>{l.darkCardTitle}</h2>

            <div className={styles.bentoChipRow}>
              <div className={styles.bentoBadgeStack} aria-hidden="true">
                <span className={`${styles.bentoMiniBadge} ${styles.swatchLime}`}>
                  DP
                </span>
                <span className={`${styles.bentoMiniBadge} ${styles.swatchGreen}`}>
                  0%
                </span>
                <span className={`${styles.bentoMiniBadge} ${styles.swatchLilac}`}>
                  SUB
                </span>
              </div>
              <span className={styles.bentoOutlinePill}>{l.darkPill}</span>
            </div>
          </button>
        </div>
      </section>

      {/* Conditional Saved Scenarios Resume Strip */}
      {hasSaved ? (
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
                    {l.stickerShort}{" "}
                    {formatCurrency(result.purchasePrice, scenario.currency, true)}
                  </span>
                </div>
                <span className={styles.savedResumePill}>{l.resumeAction}</span>
              </button>
            ))}
          </div>
        </section>
      ) : null}

      {/* Visual Shortcut Grid: 1-Click Example Scenarios + Blank Custom Card */}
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
              (w.categoryLabels as Record<string, string>)[preview.category] ??
              preview.category;
            const title = (w.exampleLabels as Record<string, string>)[ex.id] ?? ex.label;
            const note = (l.exampleNotes as Record<string, string>)[ex.id] ?? ex.note;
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

                <div className={styles.exampleCardFooter}>
                  <span className={styles.exampleCardCta}>{l.openEditorPill}</span>
                </div>
              </button>
            );
          })}

          {/* Blank Custom Item Bento Card */}
          <button
            type="button"
            className={`${styles.exampleCard} ${styles.exampleCardBlank}`}
            onClick={() => onStartCustom()}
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

            <div className={styles.exampleCardFooter}>
              <span className={styles.exampleCardCta}>{l.startBlankPill}</span>
            </div>
          </button>
        </div>
      </section>

      {/* Unwrapped FAQ matching assignment-tracker / content-planner / habit-tracker */}
      <div className={styles.faqSection}>
        <ToolFaq title={g.title} items={faqItems} />
      </div>
    </div>
  );
}
