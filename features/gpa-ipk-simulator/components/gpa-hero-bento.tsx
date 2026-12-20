"use client";

import { Target, TrendingUp } from "lucide-react";
import { InlineTitleInput } from "@/components/ui/inline-title-input";
import { NumberInput } from "@/components/ui/number-input";
import { useI18n } from "@/lib/i18n/context";
import { formatGpa } from "../lib/grading";
import type { AcademicProfile, AcademicTarget, CumulativeMetrics } from "../lib/types";
import styles from "../styles.module.css";

interface GpaHeroBentoProps {
  profile: AcademicProfile;
  completedMetrics: CumulativeMetrics;
  projectedMetrics: CumulativeMetrics;
  onUpdateTarget: (patch: Partial<AcademicTarget>) => void;
}

export function GpaHeroBento({
  profile,
  completedMetrics,
  projectedMetrics,
  onUpdateTarget,
}: GpaHeroBentoProps) {
  const { locale, t } = useI18n();
  const c = t.gpaIpkSimulator.hero;

  const currentGpa = completedMetrics.cumulativeGpa;
  const maxGpa = profile.policy.maxGpa;
  const target = profile.targets[0] ?? {
    id: "default-target",
    label: "Graduation Goal",
    targetGpa: 3.5,
    kind: "graduation" as const,
  };

  const completedCount = profile.semesters.filter((s) => s.status === "completed").length;
  const plannedCount = profile.semesters.filter((s) => s.status === "planned").length;

  const delta = completedMetrics.gpaDeltaFromPrevious;
  const deltaText =
    delta !== null ? `${delta >= 0 ? "+" : ""}${formatGpa(delta, locale, 2)}` : null;

  const targetGap =
    currentGpa !== null ? target.targetGpa - currentGpa : target.targetGpa;
  const targetProgressPct =
    currentGpa !== null && target.targetGpa > 0
      ? Math.max(0, Math.min(100, (currentGpa / target.targetGpa) * 100))
      : 0;
  const targetAchieved = currentGpa !== null && currentGpa >= target.targetGpa;

  const gradProgressPct =
    profile.graduationCreditRequirement > 0
      ? Math.max(
          0,
          Math.min(
            100,
            (completedMetrics.totalEarnedCredits / profile.graduationCreditRequirement) *
              100
          )
        )
      : 0;

  return (
    <section className={styles.heroGrid} aria-label={c.cumulativeGpa}>
      {/* Tile 1: Primary Lime Bento Hero */}
      <div className={`${styles.bentoCard} ${styles.heroLime}`}>
        <div className={styles.bentoHeader}>
          <span className={styles.kicker}>{c.cumulativeGpa}</span>
          <div className={styles.toolbarGroup}>
            {deltaText ? (
              <span
                className={styles.tonePill}
                data-tone={delta! >= 0 ? "mint" : "orange"}
              >
                <TrendingUp size={12} aria-hidden="true" />
                {deltaText}
              </span>
            ) : null}
            <span className={styles.inkPill}>
              {c.scaleLabel.replace("{max}", formatGpa(maxGpa, locale, 2))}
            </span>
          </div>
        </div>

        <div className={styles.displayRow}>
          <span className={styles.displayNumber}>
            {currentGpa !== null ? formatGpa(currentGpa, locale, 2) : "-"}
          </span>
        </div>

        <div className={styles.heroMetaRow}>
          <div className={styles.heroMetaItem}>
            <span className={styles.heroMetaLabel}>{c.latestIps}</span>
            <span className={styles.heroMetaVal}>
              {completedMetrics.latestSemesterGpa !== null
                ? formatGpa(completedMetrics.latestSemesterGpa, locale, 2)
                : "-"}
            </span>
          </div>
          {plannedCount > 0 && (
            <div className={styles.heroMetaItem}>
              <span className={styles.heroMetaLabel}>
                {c.projectedIpk} ({c.withPlanned})
              </span>
              <span className={styles.heroMetaVal}>
                {projectedMetrics.cumulativeGpa !== null
                  ? formatGpa(projectedMetrics.cumulativeGpa, locale, 2)
                  : "-"}
              </span>
            </div>
          )}
        </div>
      </div>

      {/* Tile 2: Editable Target Bento Card */}
      <div className={styles.bentoCard}>
        <div className={styles.bentoHeader}>
          <span className={styles.kicker}>{c.targetKicker}</span>
          <span className={styles.tonePill} data-tone={targetAchieved ? "mint" : "lilac"}>
            <Target size={12} aria-hidden="true" />
            {targetAchieved
              ? c.achieved
              : c.gapToTarget.replace(
                  "{diff}",
                  formatGpa(Math.max(0, targetGap), locale, 2)
                )}
          </span>
        </div>

        <div className={styles.targetEditRow}>
          <div className={styles.targetNumberWrap}>
            <NumberInput
              aria-label={c.targetKicker}
              min={0}
              max={maxGpa}
              step={0.05}
              value={target.targetGpa}
              onChange={(e) => {
                const val = Number(e.target.value);
                if (!Number.isNaN(val)) {
                  onUpdateTarget({
                    targetGpa: Math.max(0, Math.min(maxGpa, val)),
                  });
                }
              }}
            />
          </div>
          <InlineTitleInput
            size="md"
            value={target.label}
            placeholder={c.targetLabelPlaceholder}
            aria-label={c.targetLabelPlaceholder}
            onChange={(e) => onUpdateTarget({ label: e.target.value })}
          />
        </div>

        <div className={styles.progressTrack} aria-hidden="true">
          <div
            className={styles.progressFill}
            style={{ width: `${targetProgressPct}%` }}
          />
        </div>
      </div>

      {/* Tile 3: Credits & Graduation Progress */}
      <div className={styles.bentoCard}>
        <div className={styles.bentoHeader}>
          <span className={styles.kicker}>{c.creditsKicker}</span>
          <span className={styles.tonePill} data-tone="neutral">
            {c.semestersCount
              .replace("{completed}", String(completedCount))
              .replace("{planned}", String(plannedCount))}
          </span>
        </div>

        <div className={styles.displayRow}>
          <span className={styles.displayNumberSm}>
            {c.gradProgress
              .replace("{earned}", String(completedMetrics.totalEarnedCredits))
              .replace("{req}", String(profile.graduationCreditRequirement))}
          </span>
        </div>

        <div className={styles.progressTrack} aria-hidden="true">
          <div className={styles.progressFill} style={{ width: `${gradProgressPct}%` }} />
        </div>

        <div className={styles.heroMetaRow}>
          <div className={styles.heroMetaItem}>
            <span className={styles.heroMetaLabel}>{c.gpaCredits}</span>
            <span className={styles.heroMetaVal}>
              {completedMetrics.totalGpaBearingCredits}
            </span>
          </div>
          <div className={styles.heroMetaItem}>
            <span className={styles.heroMetaLabel}>{c.earnedCredits}</span>
            <span className={styles.heroMetaVal}>
              {completedMetrics.totalEarnedCredits}
            </span>
          </div>
        </div>
      </div>
    </section>
  );
}
