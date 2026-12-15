"use client";

import { ActionButton } from "@/components/ui/action-button";
import { Checkbox } from "@/components/ui/checkbox";
import { ModalDialog } from "@/components/ui/modal-dialog";
import { SegmentedTabs } from "@/components/ui/segmented-tabs";
import { TextAreaField } from "@/components/ui/text-field";
import { formatMessage } from "@/lib/i18n/format-message";
import { BRAND_COLORS } from "../../../lib/brand-colors.ts";
import { useState } from "react";
import { ArrowRight, BarChart3 } from "lucide-react";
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
  const pct = (val: number | null) => (val === null ? "-" : `${Math.round(val * 100)}%`);

  return (
    <ModalDialog
      open
      onClose={onClose}
      maxWidth={960}
      ariaLabel={t.insightsReflection}
      title={
        <span className={styles.sidebarTitleWithIcon}>
          <BarChart3 size={20} color="var(--palette-orange)" aria-hidden="true" />
          {t.productivityInsightsWeeklyReview}
        </span>
      }
    >
      <div className={styles.modalBodyStack}>
        <SegmentedTabs<"insights" | "reflection">
          ariaLabel={t.insightsReflection}
          value={tab}
          onChange={setTab}
          size="sm"
          options={[
            { value: "insights", label: t.insights },
            { value: "reflection", label: t.weeklyReflection },
          ]}
        />

        {tab === "insights" ? (
          <div className={styles.modalBodyStack}>
            <div className={styles.statsGrid}>
              <div className={styles.seoCard}>
                <div className={styles.statLabel}>{t.completedToday}</div>
                <div className={styles.statValue}>{insights.completedToday}</div>
                <div className={styles.statSub}>
                  {t.rate} {pct(insights.dailyCompletionRate)}
                </div>
              </div>

              <div className={styles.seoCard}>
                <div className={styles.statLabel}>{t.completedThisWeek}</div>
                <div className={styles.statValue}>{insights.completedThisWeek}</div>
                <div className={styles.statSub}>
                  {t.rate} {pct(insights.weeklyCompletionRate)}
                </div>
              </div>

              <div className={styles.seoCard}>
                <div className={styles.statLabel}>{t.topPrioritiesDone}</div>
                <div className={styles.statValue}>
                  {insights.completedPrioritiesToday}/{insights.totalPrioritiesToday}
                </div>
                <div className={styles.statSub}>
                  {t.overdueTasks} {insights.overdueCount}
                </div>
              </div>

              <div className={styles.seoCard}>
                <div className={styles.statLabel}>{t.plannedTimeWeek}</div>
                <div className={styles.statValue}>
                  {formatDuration(insights.totalPlannedMinutesWeek, locale)}
                </div>
                <div className={styles.statSub}>
                  {insights.busiestDay
                    ? `${t.busiest} ${formatDateLabel(insights.busiestDay.date, locale, { weekday: "short" })}`
                    : t.noBlocksYet}
                </div>
              </div>
            </div>

            <div className={styles.seoCard}>
              <h3 className={styles.sectionHeadingSm}>{t.plannedHoursByDay}</h3>
              <div className={styles.barChart}>
                {insights.dailyBarData.map((d) => {
                  const hPct = Math.max(
                    4,
                    Math.round((d.plannedMinutes / maxBarMins) * 100)
                  );
                  return (
                    <div key={d.date} className={styles.barCol}>
                      <span className={styles.barValue}>
                        {d.plannedMinutes > 0
                          ? formatDuration(d.plannedMinutes, locale)
                          : "-"}
                      </span>
                      <div
                        className={styles.barFill}
                        style={{
                          height: `${hPct}%`,
                          background:
                            d.date === todayStr
                              ? BRAND_COLORS.orange
                              : BRAND_COLORS.lilac,
                        }}
                      />
                      <span className={styles.barLabel}>
                        {formatDateLabel(d.date, locale, { weekday: "short" })}
                      </span>
                    </div>
                  );
                })}
              </div>
            </div>

            {insights.plannedMinutesByCategory.length > 0 && (
              <div className={styles.seoCard}>
                <h3 className={styles.sectionHeadingSm}>{t.timeAllocationByCategory}</h3>
                <div className={styles.catAllocList}>
                  {insights.plannedMinutesByCategory.map((item) => {
                    const cat = data.categories.find((c) => c.id === item.categoryId);
                    const widthPct = Math.round(
                      (item.minutes / Math.max(1, insights.totalPlannedMinutesWeek)) * 100
                    );
                    return (
                      <div key={item.categoryId} className={styles.catAllocRow}>
                        <span className={styles.catAllocLabel}>
                          {cat ? categoryLabel(cat, locale) : item.categoryId}
                        </span>
                        <div className={styles.catAllocTrack}>
                          <div
                            className={styles.catAllocFill}
                            style={{
                              width: `${widthPct}%`,
                              background: categoryColor(data.categories, item.categoryId),
                            }}
                          />
                        </div>
                        <span className={styles.catAllocValue}>
                          {formatDuration(item.minutes, locale)}
                        </span>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}

            <p className={styles.taskMetaText}>{t.noteCompletionRateCompletedTasks}</p>
          </div>
        ) : (
          <div className={styles.modalBodyStack}>
            <div className={styles.fieldGrid}>
              <TextAreaField
                label={t.whatWentWellThisWeek}
                className={styles.notesTextarea}
                value={reflection.wentWell}
                onChange={(e) =>
                  setReflection((r) => ({ ...r, wentWell: e.target.value }))
                }
              />
              <TextAreaField
                label={t.whatDidIAccomplish}
                className={styles.notesTextarea}
                value={reflection.accomplished}
                onChange={(e) =>
                  setReflection((r) => ({ ...r, accomplished: e.target.value }))
                }
              />
              <TextAreaField
                label={t.whatDidIStruggleWith}
                className={styles.notesTextarea}
                value={reflection.struggled}
                onChange={(e) =>
                  setReflection((r) => ({ ...r, struggled: e.target.value }))
                }
              />
              <TextAreaField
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
                <h3 className={styles.sectionHeadingSm}>
                  {t.carryForwardUnfinishedTasksTo}
                </h3>
                <div className={styles.categoryList}>
                  {unfinishedWeekTasks.map((tk) => (
                    <label key={tk.id} className={styles.checkboxLabel}>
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
                      <span className={styles.taskMetaText}>({tk.dueDate})</span>
                    </label>
                  ))}
                </div>
                <div
                  className={styles.modalFooter}
                  style={{ marginTop: 10, justifyContent: "flex-start" }}
                >
                  <ActionButton
                    size="sm"
                    disabled={selectedCarry.length === 0}
                    onClick={() => onCarryForwardTasks(selectedCarry, nextWeekStart)}
                  >
                    <ArrowRight size={14} aria-hidden="true" />
                    {formatMessage(t.moveTasksToDate, {
                      count: selectedCarry.length,
                      date: nextWeekStart,
                    })}
                  </ActionButton>
                </div>
              </div>
            )}

            <div className={styles.modalFooter}>
              <ActionButton
                variant="primary"
                size="sm"
                onClick={() => {
                  onSaveReflection({
                    ...reflection,
                    updatedAt: new Date().toISOString(),
                  });
                  onClose();
                }}
              >
                {t.saveReflection}
              </ActionButton>
            </div>
          </div>
        )}
      </div>
    </ModalDialog>
  );
}
