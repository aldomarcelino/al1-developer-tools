"use client";

import { formatMessage } from "@/lib/i18n/format-message";
import { TextAreaField } from "@/components/ui/text-field";
import { Checkbox } from "@/components/ui/checkbox";
import { BRAND_COLORS } from "../../../lib/brand-colors.ts";
import { useState } from "react";
import { ArrowRight, BarChart3, X } from "lucide-react";
import { addDays, formatDateLabel, formatDuration, startOfWeek } from "../lib/dates";
import { categoryColor, computeInsights } from "../lib/engine";
import { categoryLabel, type PlannerMessages } from "../lib/labels";
import type { PlannerTask, PlannerWorkspaceData, WeeklyReflection } from "../lib/model";
import styles from "../styles.module.css";

export function InsightsModal({
  data,
  todayStr,
  anchorDate,
  locale,
  t,
  onSaveReflection,
  onCarryForwardTasks,
  onClose,
}: {
  data: PlannerWorkspaceData;
  todayStr: string;
  anchorDate: string;
  locale: "en" | "id";
  t: PlannerMessages;
  onSaveReflection: (reflection: WeeklyReflection) => void;
  onCarryForwardTasks: (taskIds: string[], targetDate: string) => void;
  onClose: () => void;
}) {
  const [tab, setTab] = useState<"insights" | "reflection">("insights");
  const weekStart = startOfWeek(anchorDate, data.preferences.weekStartsOn);
  const weekEnd = addDays(weekStart, 6);
  const nextWeekStart = addDays(weekStart, 7);

  const insights = computeInsights(
    data,
    todayStr,
    anchorDate,
    data.preferences.weekStartsOn
  );

  const existingRef = data.weeklyReflections[weekStart] ?? {
    weekStart,
    wentWell: "",
    accomplished: "",
    struggled: "",
    improveNext: "",
    updatedAt: new Date().toISOString(),
  };
  const [reflection, setReflection] = useState<WeeklyReflection>(existingRef);

  const unfinishedWeekTasks: PlannerTask[] = data.tasks.filter(
    (tk) =>
      !tk.archived &&
      tk.status !== "completed" &&
      tk.status !== "cancelled" &&
      tk.dueDate !== null &&
      tk.dueDate >= weekStart &&
      tk.dueDate <= weekEnd
  );
  const [selectedCarry, setSelectedCarry] = useState<string[]>(
    unfinishedWeekTasks.map((tk) => tk.id)
  );

  const maxBarMins = Math.max(60, ...insights.dailyBarData.map((d) => d.plannedMinutes));

  const pct = (val: number | null) => (val === null ? "—" : `${Math.round(val * 100)}%`);

  return (
    <div
      className={styles.modalBackdrop}
      role="dialog"
      aria-modal="true"
      aria-label={t.insightsReflection}
    >
      <div className={`${styles.modalCard} ${styles.modalWide}`}>
        <div className={styles.sectionHeader}>
          <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
            <BarChart3 size={20} color="var(--palette-orange)" />
            <h2 style={{ margin: 0, fontSize: "1.15rem", fontWeight: 800 }}>
              {t.productivityInsightsWeeklyReview}
            </h2>
          </div>
          <button
            type="button"
            className={styles.iconBtn}
            onClick={onClose}
            aria-label={t.close}
          >
            <X size={16} />
          </button>
        </div>

        <div className={styles.viewSwitcher} style={{ alignSelf: "flex-start" }}>
          <button
            type="button"
            className={`${styles.viewTab} ${tab === "insights" ? styles.viewTabActive : ""}`}
            onClick={() => setTab("insights")}
          >
            {t.insights}
          </button>
          <button
            type="button"
            className={`${styles.viewTab} ${tab === "reflection" ? styles.viewTabActive : ""}`}
            onClick={() => setTab("reflection")}
          >
            {t.weeklyReflection}
          </button>
        </div>

        {tab === "insights" ? (
          <div style={{ display: "flex", flexDirection: "column", gap: 16 }}>
            <div
              style={{
                display: "grid",
                gridTemplateColumns: "repeat(auto-fit, minmax(160px, 1fr))",
                gap: 10,
              }}
            >
              <div className={styles.seoCard}>
                <div
                  style={{ fontSize: "0.75rem", color: "var(--muted)", fontWeight: 700 }}
                >
                  {t.completedToday}
                </div>
                <div
                  style={{
                    fontSize: "1.5rem",
                    fontWeight: 800,
                    fontVariantNumeric: "tabular-nums",
                  }}
                >
                  {insights.completedToday}
                </div>
                <div style={{ fontSize: "0.75rem", color: "var(--muted)" }}>
                  {t.rate} {pct(insights.dailyCompletionRate)}
                </div>
              </div>

              <div className={styles.seoCard}>
                <div
                  style={{ fontSize: "0.75rem", color: "var(--muted)", fontWeight: 700 }}
                >
                  {t.completedThisWeek}
                </div>
                <div
                  style={{
                    fontSize: "1.5rem",
                    fontWeight: 800,
                    fontVariantNumeric: "tabular-nums",
                  }}
                >
                  {insights.completedThisWeek}
                </div>
                <div style={{ fontSize: "0.75rem", color: "var(--muted)" }}>
                  {t.rate} {pct(insights.weeklyCompletionRate)}
                </div>
              </div>

              <div className={styles.seoCard}>
                <div
                  style={{ fontSize: "0.75rem", color: "var(--muted)", fontWeight: 700 }}
                >
                  {t.topPrioritiesDone}
                </div>
                <div
                  style={{
                    fontSize: "1.5rem",
                    fontWeight: 800,
                    fontVariantNumeric: "tabular-nums",
                  }}
                >
                  {insights.completedPrioritiesToday}/{insights.totalPrioritiesToday}
                </div>
                <div style={{ fontSize: "0.75rem", color: "var(--muted)" }}>
                  {t.overdueTasks} {insights.overdueCount}
                </div>
              </div>

              <div className={styles.seoCard}>
                <div
                  style={{ fontSize: "0.75rem", color: "var(--muted)", fontWeight: 700 }}
                >
                  {t.plannedTimeWeek}
                </div>
                <div
                  style={{
                    fontSize: "1.5rem",
                    fontWeight: 800,
                    fontVariantNumeric: "tabular-nums",
                  }}
                >
                  {formatDuration(insights.totalPlannedMinutesWeek, locale)}
                </div>
                <div style={{ fontSize: "0.75rem", color: "var(--muted)" }}>
                  {insights.busiestDay
                    ? `${t.busiest} ${formatDateLabel(insights.busiestDay.date, locale, { weekday: "short" })}`
                    : t.noBlocksYet}
                </div>
              </div>
            </div>

            {/* Weekly Bar Chart */}
            <div className={styles.seoCard}>
              <h3 style={{ margin: "0 0 10px", fontSize: "0.9rem", fontWeight: 800 }}>
                {t.plannedHoursByDay}
              </h3>
              <div
                style={{
                  display: "grid",
                  gridTemplateColumns: "repeat(7, 1fr)",
                  gap: 8,
                  alignItems: "end",
                  height: 140,
                  paddingTop: 12,
                }}
              >
                {insights.dailyBarData.map((d) => {
                  const hPct = Math.max(
                    4,
                    Math.round((d.plannedMinutes / maxBarMins) * 100)
                  );
                  return (
                    <div
                      key={d.date}
                      style={{
                        display: "flex",
                        flexDirection: "column",
                        alignItems: "center",
                        gap: 6,
                        height: "100%",
                        justifyContent: "flex-end",
                      }}
                    >
                      <span
                        style={{
                          fontSize: "0.7rem",
                          color: "var(--muted)",
                          fontVariantNumeric: "tabular-nums",
                        }}
                      >
                        {d.plannedMinutes > 0
                          ? formatDuration(d.plannedMinutes, locale)
                          : "—"}
                      </span>
                      <div
                        style={{
                          width: "100%",
                          maxWidth: 38,
                          height: `${hPct}%`,
                          borderRadius: 8,
                          background:
                            d.date === todayStr
                              ? BRAND_COLORS.orange
                              : BRAND_COLORS.lilac,
                          border: "1.5px solid var(--border-strong)",
                        }}
                      />
                      <span style={{ fontSize: "0.74rem", fontWeight: 700 }}>
                        {formatDateLabel(d.date, locale, { weekday: "short" })}
                      </span>
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Category Distribution */}
            {insights.plannedMinutesByCategory.length > 0 && (
              <div className={styles.seoCard}>
                <h3 style={{ margin: "0 0 10px", fontSize: "0.9rem", fontWeight: 800 }}>
                  {t.timeAllocationByCategory}
                </h3>
                <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
                  {insights.plannedMinutesByCategory.map((item) => {
                    const cat = data.categories.find((c) => c.id === item.categoryId);
                    const widthPct = Math.round(
                      (item.minutes / Math.max(1, insights.totalPlannedMinutesWeek)) * 100
                    );
                    return (
                      <div
                        key={item.categoryId}
                        style={{ display: "flex", alignItems: "center", gap: 10 }}
                      >
                        <span
                          style={{ width: 110, fontSize: "0.82rem", fontWeight: 600 }}
                        >
                          {cat ? categoryLabel(cat, locale) : item.categoryId}
                        </span>
                        <div
                          style={{
                            flex: 1,
                            height: 10,
                            borderRadius: 99,
                            background: "var(--surface-inset)",
                            overflow: "hidden",
                          }}
                        >
                          <div
                            style={{
                              width: `${widthPct}%`,
                              height: "100%",
                              background: categoryColor(data.categories, item.categoryId),
                            }}
                          />
                        </div>
                        <span
                          style={{
                            width: 64,
                            textAlign: "right",
                            fontSize: "0.78rem",
                            fontWeight: 700,
                            fontVariantNumeric: "tabular-nums",
                          }}
                        >
                          {formatDuration(item.minutes, locale)}
                        </span>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}

            <p style={{ margin: 0, fontSize: "0.76rem", color: "var(--muted)" }}>
              {t.noteCompletionRateCompletedTasks}
            </p>
          </div>
        ) : (
          <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
            <div className={styles.fieldGrid}>
              <TextAreaField
                variant="basic"
                label={t.whatWentWellThisWeek}
                className={styles.notesTextarea}
                value={reflection.wentWell}
                onChange={(e) =>
                  setReflection((r) => ({ ...r, wentWell: e.target.value }))
                }
              />
              <TextAreaField
                variant="basic"
                label={t.whatDidIAccomplish}
                className={styles.notesTextarea}
                value={reflection.accomplished}
                onChange={(e) =>
                  setReflection((r) => ({ ...r, accomplished: e.target.value }))
                }
              />
              <TextAreaField
                variant="basic"
                label={t.whatDidIStruggleWith}
                className={styles.notesTextarea}
                value={reflection.struggled}
                onChange={(e) =>
                  setReflection((r) => ({ ...r, struggled: e.target.value }))
                }
              />
              <TextAreaField
                variant="basic"
                label={t.whatShouldIImproveNext}
                className={styles.notesTextarea}
                value={reflection.improveNext}
                onChange={(e) =>
                  setReflection((r) => ({ ...r, improveNext: e.target.value }))
                }
              />
            </div>

            {unfinishedWeekTasks.length > 0 && (
              <div className={styles.seoCard}>
                <h3 style={{ margin: "0 0 8px", fontSize: "0.9rem", fontWeight: 800 }}>
                  {t.carryForwardUnfinishedTasksTo}
                </h3>
                <div
                  style={{
                    display: "flex",
                    flexDirection: "column",
                    gap: 6,
                    marginBottom: 10,
                  }}
                >
                  {unfinishedWeekTasks.map((tk) => (
                    <label
                      key={tk.id}
                      style={{
                        display: "flex",
                        alignItems: "center",
                        gap: 8,
                        fontSize: "0.84rem",
                      }}
                    >
                      <Checkbox
                        checked={selectedCarry.includes(tk.id)}
                        onChange={(e) => {
                          if (e.target.checked) {
                            setSelectedCarry((prev) => [...prev, tk.id]);
                          } else {
                            setSelectedCarry((prev) => prev.filter((id) => id !== tk.id));
                          }
                        }}
                      />
                      <span>{tk.title}</span>
                      <span style={{ fontSize: "0.74rem", color: "var(--muted)" }}>
                        ({tk.dueDate})
                      </span>
                    </label>
                  ))}
                </div>
                <button
                  type="button"
                  className={styles.iconBtn}
                  disabled={selectedCarry.length === 0}
                  onClick={() => onCarryForwardTasks(selectedCarry, nextWeekStart)}
                >
                  <ArrowRight size={14} />
                  {formatMessage(t.moveTasksToDate, {
                    count: selectedCarry.length,
                    date: nextWeekStart,
                  })}
                </button>
              </div>
            )}

            <div style={{ display: "flex", justifyContent: "flex-end", gap: 8 }}>
              <button
                type="button"
                className={styles.primaryBtn}
                onClick={() => {
                  onSaveReflection({
                    ...reflection,
                    updatedAt: new Date().toISOString(),
                  });
                  onClose();
                }}
              >
                {t.saveReflection}
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
