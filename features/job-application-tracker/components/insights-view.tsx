"use client";

import { BRAND_COLORS } from "../../../lib/brand-colors.ts";
import type { Dictionary } from "@/lib/i18n/dictionaries";

type TrackerCopy = Dictionary["jobApplicationTracker"];
import type { InsightsSummary } from "../lib/analytics";
import type { WeeklyGoal } from "../types";
import styles from "../tracker.module.css";

interface InsightsViewProps {
  insights: InsightsSummary;
  weeklyGoal: WeeklyGoal;
  copy: TrackerCopy;
}

const FUNNEL_COLORS: Record<string, string> = {
  submitted: BRAND_COLORS.orange,
  screening: BRAND_COLORS.lilac,
  assessment: BRAND_COLORS.lilac,
  interview: BRAND_COLORS.lime,
  offer: BRAND_COLORS.green,
};

export function InsightsView({ insights, weeklyGoal, copy }: InsightsViewProps) {
  const { conversions, funnel, sourcePerformance, weeklySeries } = insights;
  const maxWeekCount = Math.max(1, ...weeklySeries.map((w) => w.count));

  if (conversions.submittedCount === 0) {
    return (
      <section className={styles.emptyState} aria-label={copy.views.insights}>
        <h2 className={styles.emptyTitle}>{copy.insights.insufficientTitle}</h2>
        <p className={styles.emptyDesc}>{copy.insights.insufficientDesc}</p>
      </section>
    );
  }

  const goalPct = weeklyGoal.enabled
    ? Math.min(
        100,
        Math.round((insights.submittedThisWeek / Math.max(1, weeklyGoal.target)) * 100)
      )
    : 0;

  return (
    <section className={styles.insightsGrid} aria-label={copy.views.insights}>
      {/* Weekly Goal */}
      <article className={`${styles.insightCard} ${styles.insightCardFull}`}>
        <div
          style={{
            display: "flex",
            justifyContent: "space-between",
            alignItems: "center",
            gap: 12,
          }}
        >
          <h2 className={styles.insightHeading}>{copy.insights.weeklyGoalTitle}</h2>
          {weeklyGoal.enabled && (
            <strong style={{ fontSize: 14, fontVariantNumeric: "tabular-nums" }}>
              {copy.insights.weeklyGoalProgress
                .replace("{current}", String(insights.submittedThisWeek))
                .replace("{target}", String(weeklyGoal.target))}
            </strong>
          )}
        </div>
        {weeklyGoal.enabled ? (
          <div
            className={styles.goalTrack}
            role="progressbar"
            aria-valuenow={goalPct}
            aria-valuemin={0}
            aria-valuemax={100}
          >
            <div className={styles.goalFill} style={{ width: `${goalPct}%` }} />
          </div>
        ) : (
          <p className={styles.attentionMeta} style={{ margin: 0 }}>
            {copy.insights.weeklyGoalOff}
          </p>
        )}
      </article>

      {/* Application Activity */}
      <article className={styles.insightCard}>
        <h2 className={styles.insightHeading}>{copy.insights.activityTitle}</h2>
        <div style={{ display: "grid", gridTemplateColumns: "repeat(3, 1fr)", gap: 8 }}>
          <div className={styles.metricBox}>
            <span className={styles.statLabel}>{copy.insights.thisWeek}</span>
            <span className={styles.metricValue}>{insights.submittedThisWeek}</span>
          </div>
          <div className={styles.metricBox}>
            <span className={styles.statLabel}>{copy.insights.thisMonth}</span>
            <span className={styles.metricValue}>{insights.submittedThisMonth}</span>
          </div>
          <div className={styles.metricBox}>
            <span className={styles.statLabel}>{copy.insights.avgPerWeek}</span>
            <span className={styles.metricValue}>{insights.avgPerWeek}</span>
          </div>
        </div>

        <div className={styles.barChart} aria-label={copy.insights.activityTitle}>
          {weeklySeries.map((pt) => {
            const hPct = Math.round((pt.count / maxWeekCount) * 100);
            return (
              <div key={pt.weekStart} className={styles.barCol}>
                <span className={styles.barCount}>{pt.count}</span>
                <div
                  className={styles.barFill}
                  style={{ height: `${Math.max(6, hPct)}%` }}
                  title={`${pt.weekStart}: ${pt.count}`}
                />
                <span className={styles.barLabel}>{pt.label}</span>
              </div>
            );
          })}
        </div>
      </article>

      {/* Conversion Metrics */}
      <article className={styles.insightCard}>
        <div>
          <h2 className={styles.insightHeading}>{copy.insights.conversionsTitle}</h2>
          <p className={styles.attentionMeta} style={{ margin: "4px 0 0" }}>
            {copy.insights.basedOnApps.replace(
              "{count}",
              String(conversions.submittedCount)
            )}
          </p>
        </div>

        <div className={styles.metricGrid}>
          <div className={styles.metricBox}>
            <span className={styles.statLabel}>{copy.insights.responseRate}</span>
            <span className={styles.metricValue}>{conversions.responseRate}%</span>
            <span className={styles.attentionMeta}>
              {conversions.respondedCount} / {conversions.submittedCount}
            </span>
          </div>
          <div className={styles.metricBox}>
            <span className={styles.statLabel}>{copy.insights.interviewRate}</span>
            <span className={styles.metricValue}>{conversions.interviewRate}%</span>
            <span className={styles.attentionMeta}>
              {conversions.interviewedCount} / {conversions.submittedCount}
            </span>
          </div>
          <div className={styles.metricBox}>
            <span className={styles.statLabel}>{copy.insights.offerRate}</span>
            <span className={styles.metricValue}>{conversions.offerRate}%</span>
            <span className={styles.attentionMeta}>
              {conversions.offerCount} / {conversions.submittedCount}
            </span>
          </div>
          <div className={styles.metricBox}>
            <span className={styles.statLabel}>{copy.insights.rejectionRate}</span>
            <span className={styles.metricValue}>{conversions.rejectionRate}%</span>
            <span className={styles.attentionMeta}>
              {conversions.rejectedCount} / {conversions.submittedCount}
            </span>
          </div>
        </div>

        <div className={styles.metricBox}>
          <span className={styles.statLabel}>{copy.insights.avgFirstResponse}</span>
          <span className={styles.metricValue}>
            {conversions.avgDaysToFirstResponse !== null
              ? copy.insights.daysUnit.replace(
                  "{days}",
                  String(conversions.avgDaysToFirstResponse)
                )
              : copy.insights.noDataYet}
          </span>
          {conversions.firstResponseSampleSize > 0 && (
            <span className={styles.attentionMeta}>
              n = {conversions.firstResponseSampleSize}
            </span>
          )}
        </div>
      </article>

      {/* Recruitment Funnel */}
      <article className={styles.insightCard}>
        <div>
          <h2 className={styles.insightHeading}>{copy.insights.funnelTitle}</h2>
          <p className={styles.attentionMeta} style={{ margin: "4px 0 0" }}>
            {copy.insights.funnelSubtitle}
          </p>
        </div>
        <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
          {funnel.map((step) => {
            const label =
              step.stage === "submitted"
                ? copy.insights.funnelSubmitted
                : copy.stages[step.stage];
            return (
              <div key={step.stage} className={styles.funnelRow}>
                <div
                  style={{
                    display: "flex",
                    justifyContent: "space-between",
                    fontSize: 12,
                    fontWeight: 700,
                  }}
                >
                  <span>{label}</span>
                  <span style={{ fontVariantNumeric: "tabular-nums" }}>
                    {step.count} ({step.percentageOfSubmitted}%)
                  </span>
                </div>
                <div className={styles.funnelTrack}>
                  <div
                    className={styles.funnelBar}
                    style={{
                      width: `${step.percentageOfSubmitted}%`,
                      background: FUNNEL_COLORS[step.stage],
                    }}
                  />
                </div>
              </div>
            );
          })}
        </div>
      </article>

      {/* Source Performance */}
      <article className={styles.insightCard}>
        <h2 className={styles.insightHeading}>{copy.insights.sourceTitle}</h2>
        <div className={styles.tableScroll}>
          <table className={styles.table}>
            <thead>
              <tr>
                <th>{copy.form.source}</th>
                <th>{copy.insights.sourceVolume}</th>
                <th>{copy.insights.sourceInterviews}</th>
                <th>{copy.insights.sourceOffers}</th>
              </tr>
            </thead>
            <tbody>
              {sourcePerformance.map((row) => (
                <tr key={row.source}>
                  <td>
                    <div style={{ fontWeight: 700 }}>{copy.sources[row.source]}</div>
                    {row.lowSample && (
                      <div className={styles.attentionMeta}>
                        {copy.insights.lowSampleNote}
                      </div>
                    )}
                  </td>
                  <td>{row.submitted}</td>
                  <td>{row.interviews}</td>
                  <td>{row.offers}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </article>
    </section>
  );
}
