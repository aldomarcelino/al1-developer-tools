"use client";

import { useMemo, useState } from "react";
import { Flame, Star } from "lucide-react";
import { useI18n } from "@/lib/i18n/context";
import { formatMessage } from "@/lib/i18n/format-message";
import {
  MOOD_IDS,
  type InsightsRange,
  type JournalEntry,
  type JournalTemplate,
  type MoodCheckIn,
} from "../types";
import { computeJournalInsights } from "../lib/analytics";
import { formatMediumDate } from "../lib/dates";
import { MascotCompanion } from "./mascot-companion";
import { MoodIcon } from "./mood-icon";
import styles from "../styles.module.css";

interface InsightsViewProps {
  entries: readonly JournalEntry[];
  moodCheckIns: readonly MoodCheckIn[];
  templates: readonly JournalTemplate[];
  showMascot: boolean;
  onOpenEntry: (entryId: string) => void;
  onDismissMascot: () => void;
}

const RANGES: readonly InsightsRange[] = ["7d", "30d", "90d", "year", "all"];

export function InsightsView({
  entries,
  moodCheckIns,
  templates,
  showMascot,
  onOpenEntry,
  onDismissMascot,
}: InsightsViewProps) {
  const { locale, t } = useI18n();
  const c = t.journalStudio;
  const ic = c.insights;

  const [range, setRange] = useState<InsightsRange>("30d");

  const insights = useMemo(
    () =>
      computeJournalInsights({
        entries,
        moodCheckIns,
        templates,
        range,
      }),
    [entries, moodCheckIns, range, templates]
  );

  const rangeLabels: Record<InsightsRange, string> = {
    "7d": ic.range7d,
    "30d": ic.range30d,
    "90d": ic.range90d,
    year: ic.rangeYear,
    all: ic.rangeAll,
  };

  const maxActivityWords = Math.max(1, ...insights.activityTimeline.map((b) => b.words));
  const hasAnyData = insights.totalEntries > 0 || insights.trackedMoodDays > 0;

  return (
    <section className={styles.insightsShell}>
      <div className={styles.insightsTopBar}>
        <div>
          <h2 className={styles.viewHeading}>{ic.title}</h2>
          <p className={styles.sectionSub}>{ic.subtitle}</p>
        </div>

        <div
          className={styles.subTabsRow}
          role="tablist"
          aria-label="Insights date range"
        >
          {RANGES.map((r) => (
            <button
              key={r}
              type="button"
              role="tab"
              aria-selected={range === r}
              className={`${styles.subTabBtn} ${range === r ? styles.subTabActive : ""}`}
              onClick={() => setRange(r)}
            >
              {rangeLabels[r]}
            </button>
          ))}
        </div>
      </div>

      {!hasAnyData ? (
        <div className={styles.emptyStateCard}>
          <MascotCompanion
            scene="empty"
            visible={showMascot}
            onDismiss={onDismissMascot}
          />
          <h3 className={styles.sectionTitle}>{ic.emptyTitle}</h3>
          <p className={styles.emptyStateText}>{ic.emptyBody}</p>
        </div>
      ) : (
        <div className={styles.insightsGrid}>
          {/* 1. Journaling Activity Summary */}
          <article className={`${styles.sectionCard} ${styles.insightsSpanFull}`}>
            <h3 className={styles.sectionTitle}>{ic.activityHeading}</h3>
            <div className={styles.insightsStatRow}>
              <div className={styles.statTile}>
                <span className={styles.statNumber}>{insights.totalEntries}</span>
                <span className={styles.statLabel}>{ic.entriesCount}</span>
              </div>
              <div className={styles.statTile}>
                <span className={styles.statNumber}>{insights.daysJournaled}</span>
                <span className={styles.statLabel}>{ic.daysJournaled}</span>
              </div>
              <div className={styles.statTile}>
                <span className={styles.statNumber}>{insights.averageWords}</span>
                <span className={styles.statLabel}>{ic.avgWords}</span>
              </div>
              <div className={styles.statTile}>
                <span className={styles.statNumber}>
                  {insights.totalWords.toLocaleString()}
                </span>
                <span className={styles.statLabel}>{ic.totalWords}</span>
              </div>
              <div className={styles.statTile}>
                <span className={styles.statNumber}>
                  <Flame
                    size={17}
                    className={styles.inlineAccentIcon}
                    aria-hidden="true"
                  />
                  {insights.currentStreak}d
                </span>
                <span className={styles.statLabel}>{ic.currentStreak}</span>
              </div>
              <div className={styles.statTile}>
                <span className={styles.statNumber}>{insights.longestStreak}d</span>
                <span className={styles.statLabel}>{ic.longestStreak}</span>
              </div>
            </div>

            {insights.activityTimeline.length > 0 && (
              <div className={styles.activityChartWrap}>
                <span className={styles.microLabel}>{ic.writingVolumeHeading}</span>
                <div className={styles.barChartRow}>
                  {insights.activityTimeline.map((bucket) => {
                    const pct = Math.max(
                      bucket.words > 0 ? 10 : 3,
                      Math.round((bucket.words / maxActivityWords) * 100)
                    );
                    return (
                      <div key={bucket.key} className={styles.barCol}>
                        <div
                          className={styles.barTrack}
                          title={`${bucket.entries} entries · ${bucket.words} words`}
                        >
                          <div
                            className={`${styles.barFill} ${
                              bucket.words > 0 ? styles.barFillActive : ""
                            }`}
                            style={{ height: `${pct}%` }}
                          />
                        </div>
                        <span className={styles.barAxisLabel}>{bucket.label}</span>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}
          </article>

          {/* 2. Mood Insights */}
          <article className={styles.sectionCard}>
            <h3 className={styles.sectionTitle}>{ic.moodHeading}</h3>

            {insights.trackedMoodDays === 0 ? (
              <p className={styles.sectionSub}>{ic.emptyMoods}</p>
            ) : (
              <>
                {insights.topMood && (
                  <p className={styles.observationBanner}>
                    <MoodIcon mood={insights.topMood.mood} size={24} />
                    <span>
                      {formatMessage(ic.moodObservation, {
                        mood: c.moods[insights.topMood.mood],
                        count: insights.topMood.count,
                        total: insights.trackedMoodDays,
                      })}
                    </span>
                  </p>
                )}

                <div className={styles.moodBarsStack}>
                  {insights.moodDistribution.map((item) => (
                    <div key={item.mood} className={styles.moodDistRow}>
                      <span className={styles.moodDistName}>
                        <MoodIcon mood={item.mood} size={20} />
                        <span>{c.moods[item.mood]}</span>
                      </span>
                      <div className={styles.moodDistTrack}>
                        <div
                          className={styles.moodDistFill}
                          data-mood={item.mood}
                          style={{ width: `${item.percentage}%` }}
                        />
                      </div>
                      <span className={styles.moodDistMeta}>
                        {item.count} ({item.percentage}%)
                      </span>
                    </div>
                  ))}
                </div>

                {/* Mood Shifts Over Time */}
                {insights.moodOverTime.some((b) => b.total > 0) && (
                  <div className={styles.moodTimelineBlock}>
                    <span className={styles.microLabel}>{ic.moodOverTime}</span>
                    <div className={styles.stackedBarsRow}>
                      {insights.moodOverTime.map((bucket) => (
                        <div key={bucket.key} className={styles.stackedBarCol}>
                          <div className={styles.stackedBarTrack}>
                            {bucket.total > 0 &&
                              MOOD_IDS.map((m) => {
                                const count = bucket.counts[m];
                                if (!count) return null;
                                const h = (count / bucket.total) * 100;
                                return (
                                  <span
                                    key={m}
                                    className={styles.stackedSegment}
                                    data-mood={m}
                                    style={{ height: `${h}%` }}
                                    title={`${c.moods[m]}: ${count}`}
                                  />
                                );
                              })}
                          </div>
                          <span className={styles.barAxisLabel}>{bucket.label}</span>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                {insights.secondaryEmotions.length > 0 && (
                  <div className={styles.secondaryInsightBlock}>
                    <span className={styles.microLabel}>
                      {ic.secondaryEmotionsHeading}
                    </span>
                    <div className={styles.chipWrap}>
                      {insights.secondaryEmotions.map((item) => (
                        <span key={item.emotion} className={styles.insightCountPill}>
                          {c.emotions[item.emotion]} · <strong>{item.count}</strong>
                        </span>
                      ))}
                    </div>
                  </div>
                )}
              </>
            )}
          </article>

          {/* 3. Reflection Insights */}
          <article className={styles.sectionCard}>
            <h3 className={styles.sectionTitle}>{ic.reflectionHeading}</h3>

            {insights.topTemplates.length > 0 && (
              <div className={styles.reflectionBlock}>
                <span className={styles.microLabel}>{ic.topTemplates}</span>
                <ul className={styles.rankedList}>
                  {insights.topTemplates.map((tpl) => (
                    <li key={tpl.templateId} className={styles.rankedRow}>
                      <span>{tpl.name}</span>
                      <strong>{tpl.count}</strong>
                    </li>
                  ))}
                </ul>
              </div>
            )}

            {insights.topTags.length > 0 && (
              <div className={styles.reflectionBlock}>
                <span className={styles.microLabel}>{ic.topTags}</span>
                <div className={styles.chipWrap}>
                  {insights.topTags.map((tag) => (
                    <span key={tag.name} className={styles.insightCountPill}>
                      #{tag.name} · <strong>{tag.count}</strong>
                    </span>
                  ))}
                </div>
              </div>
            )}

            {insights.favoriteEntries.length > 0 && (
              <div className={styles.reflectionBlock}>
                <span className={styles.microLabel}>{ic.favoritesHeading}</span>
                <div className={styles.favoriteLinksList}>
                  {insights.favoriteEntries.map((entry) => (
                    <button
                      key={entry.id}
                      type="button"
                      className={styles.favoriteLinkItem}
                      onClick={() => onOpenEntry(entry.id)}
                    >
                      <Star
                        size={14}
                        className={styles.starActive}
                        fill="currentColor"
                        aria-hidden="true"
                      />
                      <span className={styles.favoriteLinkTitle}>
                        {entry.title.trim() || c.entries.untitled}
                      </span>
                      <span className={styles.favoriteLinkDate}>
                        {formatMediumDate(entry.journalDate, locale)}
                      </span>
                    </button>
                  ))}
                </div>
              </div>
            )}
          </article>
        </div>
      )}
    </section>
  );
}
