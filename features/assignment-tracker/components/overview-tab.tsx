"use client";

import { useMemo, useState } from "react";
import { AlertTriangle, ArrowRight, CheckCircle2, Play, Plus, Send } from "lucide-react";
import { ActionButton } from "@/components/ui/action-button";
import { InlineTitleInput } from "@/components/ui/inline-title-input";
import { useI18n } from "@/lib/i18n/context";
import { INACTIVE_STATUSES, SUBMITTED_STATUSES } from "../constants/index";
import {
  addDaysIso,
  evaluateAssignmentPriority,
  formatIsoDate,
  getProgressPercent,
  getRemainingEffortMinutes,
  isAssignmentOverdue,
  type PriorityEvaluation,
} from "../services/priority-engine";
import { buildWorkloadHeatmap } from "../services/workload-heatmap";
import type { AssignmentItem, AssignmentWorkspace, TrackerTab } from "../types/index";
import styles from "../styles.module.css";

interface OverviewTabProps {
  workspace: AssignmentWorkspace;
  onSelectAssignment: (id: string) => void;
  onStartFocus: (id: string) => void;
  onMarkReady: (id: string) => void;
  onConfirmSubmitPrompt: (id: string) => void;
  onOpenQuickAdd: () => void;
  onQuickCaptureInline: (title: string, duePreset: "today" | "tomorrow") => void;
  onNavigateTab: (tab: TrackerTab) => void;
}

export function OverviewTab({
  workspace,
  onSelectAssignment,
  onStartFocus,
  onMarkReady,
  onConfirmSubmitPrompt,
  onOpenQuickAdd,
  onQuickCaptureInline,
  onNavigateTab,
}: OverviewTabProps) {
  const { t, locale } = useI18n();
  const dict = t.assignmentTracker;

  const [fastTitle, setFastTitle] = useState("");
  const [fastDue, setFastDue] = useState<"today" | "tomorrow">("tomorrow");

  const now = useMemo(() => new Date(), []);
  const todayIso = formatIsoDate(now);
  const tomorrowIso = addDaysIso(todayIso, 1);
  const weekEndIso = addDaysIso(todayIso, 6);
  const nextWeekEndIso = addDaysIso(todayIso, 13);

  const subjectMap = useMemo(
    () => new Map(workspace.subjects.map((s) => [s.id, s])),
    [workspace.subjects]
  );

  const active = useMemo(
    () =>
      workspace.assignments.filter(
        (a) => !a.archived && !INACTIVE_STATUSES.has(a.status)
      ),
    [workspace.assignments]
  );

  const openItems = useMemo(
    () => active.filter((a) => !SUBMITTED_STATUSES.has(a.status)),
    [active]
  );

  const evaluations = useMemo(() => {
    const map = new Map<string, PriorityEvaluation>();
    for (const item of openItems) {
      map.set(item.id, evaluateAssignmentPriority(item, workspace, now));
    }
    return map;
  }, [openItems, workspace, now]);

  const rankedFocus = useMemo(() => {
    const priorityRank = { critical: 4, high: 3, medium: 2, low: 1 };
    return [...openItems]
      .sort((a, b) => {
        const ea = evaluations.get(a.id)!;
        const eb = evaluations.get(b.id)!;
        const pDiff =
          priorityRank[eb.effectivePriority] - priorityRank[ea.effectivePriority];
        if (pDiff !== 0) return pDiff;
        return eb.score - ea.score;
      })
      .slice(0, 6);
  }, [openItems, evaluations]);

  const dueTodayCount = openItems.filter(
    (a) => a.hasDeadline && a.dueDate === todayIso
  ).length;
  const dueTomorrowCount = openItems.filter(
    (a) => a.hasDeadline && a.dueDate === tomorrowIso
  ).length;
  const dueWeekCount = openItems.filter(
    (a) => a.hasDeadline && a.dueDate && a.dueDate >= todayIso && a.dueDate <= weekEndIso
  ).length;
  const overdueCount = openItems.filter((a) =>
    isAssignmentOverdue(a, now.getTime())
  ).length;
  const readyCount = openItems.filter((a) => a.status === "ready_to_submit").length;
  const submittedTotalCount = active.filter((a) =>
    SUBMITTED_STATUSES.has(a.status)
  ).length;
  const awaitingGradeCount = active.filter((a) => a.status === "submitted").length;

  const remainingEffortMins = openItems.reduce((acc, item) => {
    const rem = getRemainingEffortMinutes(item);
    return acc + (rem ?? 0);
  }, 0);

  const heatmap7 = useMemo(
    () => buildWorkloadHeatmap(workspace, { horizonDays: 7 }),
    [workspace]
  );

  const capacityRatio =
    heatmap7.totalCapacityMinutes > 0
      ? Math.min(
          100,
          Math.round((remainingEffortMins / heatmap7.totalCapacityMinutes) * 100)
        )
      : remainingEffortMins > 0
        ? 100
        : 0;

  const formatReason = (r: PriorityEvaluation["reasons"][number]) => {
    if (r.code === "overdue") {
      return locale === "id"
        ? "Tenggat pengumpulan sudah terlewat."
        : "The submission deadline has passed.";
    }
    if (r.code === "slack_shortfall") {
      return locale === "id"
        ? `Hanya ${r.meta?.availableHours} jam waktu belajar tersisa, sedangkan perkiraan usaha ${r.meta?.neededHours} jam.`
        : `Only ${r.meta?.availableHours} available study hours remain, while ~${r.meta?.neededHours} hours are needed.`;
    }
    if (r.code === "due_soon") {
      return locale === "id"
        ? `Jatuh tempo dalam ~${r.meta?.hours} jam (perkiraan ${r.meta?.effortHours} jam kerja tersisa).`
        : `Due in ~${r.meta?.hours}h (approx. ${r.meta?.effortHours}h remaining).`;
    }
    if (r.code === "grade_weight") {
      return locale === "id"
        ? `Berkontribusi ${r.meta?.weight}% terhadap nilai mata kuliah.`
        : `Contributes ${r.meta?.weight}% toward your course grade.`;
    }
    if (r.code === "unlocks_dependents") {
      return locale === "id"
        ? `Menyelesaikan tugas ini membuka ${r.meta?.count} tugas bergantung.`
        : `Completing this unlocks ${r.meta?.count} dependent assignment(s).`;
    }
    if (r.code === "group_deadline") {
      return locale === "id"
        ? "Proyek kelompok dengan tenggat internal dekat."
        : "Group project with an approaching internal deadline.";
    }
    if (r.code === "not_started") {
      return locale === "id"
        ? "Belum mulai dikerjakan."
        : "You have not started this assignment yet.";
    }
    return locale === "id"
      ? `Estimasi belum lengkap (${r.meta?.missing}).`
      : `Priority estimated with missing fields (${r.meta?.missing}).`;
  };

  const allTimelineGroups: Array<{
    key: keyof typeof dict.overview.groups;
    items: AssignmentItem[];
  }> = [
    {
      key: "today",
      items: openItems.filter((a) => a.hasDeadline && a.dueDate === todayIso),
    },
    {
      key: "tomorrow",
      items: openItems.filter((a) => a.hasDeadline && a.dueDate === tomorrowIso),
    },
    {
      key: "thisWeek",
      items: openItems.filter(
        (a) =>
          a.hasDeadline && a.dueDate && a.dueDate > tomorrowIso && a.dueDate <= weekEndIso
      ),
    },
    {
      key: "nextWeek",
      items: openItems.filter(
        (a) =>
          a.hasDeadline &&
          a.dueDate &&
          a.dueDate > weekEndIso &&
          a.dueDate <= nextWeekEndIso
      ),
    },
    {
      key: "later",
      items: openItems.filter(
        (a) => !a.hasDeadline || !a.dueDate || a.dueDate > nextWeekEndIso
      ),
    },
  ];
  const timelineGroups = allTimelineGroups.filter((g) => g.items.length > 0);

  const subjectLoads = useMemo(() => {
    return workspace.subjects
      .map((subj) => {
        const count = openItems.filter((a) => a.subjectId === subj.id).length;
        const mins = openItems
          .filter((a) => a.subjectId === subj.id)
          .reduce((acc, a) => acc + (getRemainingEffortMinutes(a) ?? 0), 0);
        return { subj, count, mins };
      })
      .filter((row) => row.count > 0)
      .sort((a, b) => b.mins - a.mins || b.count - a.count);
  }, [workspace.subjects, openItems]);

  if (workspace.assignments.length === 0) {
    return (
      <div className={styles.panel}>
        <div className={styles.emptyState}>
          <h2 className={styles.sectionTitle}>{dict.overview.emptyTitle}</h2>
          <p className={styles.sectionSub}>{dict.overview.emptyBody}</p>
          <ActionButton variant="primary" onClick={onOpenQuickAdd}>
            <Plus size={16} aria-hidden="true" />
            {dict.topbar.quickAdd}
          </ActionButton>
        </div>
      </div>
    );
  }

  const spotlight = rankedFocus[0] ?? null;
  const secondaryQueue = rankedFocus.slice(1);

  const renderActionBtn = (item: AssignmentItem, primary = false) =>
    item.status !== "ready_to_submit" ? (
      <ActionButton
        size="sm"
        variant={primary ? "primary" : "secondary"}
        onClick={() => onMarkReady(item.id)}
      >
        <CheckCircle2 size={13} aria-hidden="true" />
        {dict.overview.quickActions.markReady}
      </ActionButton>
    ) : (
      <ActionButton
        size="sm"
        variant="primary"
        onClick={() => onConfirmSubmitPrompt(item.id)}
      >
        <Send size={13} aria-hidden="true" />
        {dict.overview.quickActions.markSubmitted}
      </ActionButton>
    );

  return (
    <div className={styles.root}>
      {/* Consolidated 4-KPI Summary Strip */}
      <div className={styles.kpiGrid4}>
        <div className={styles.kpiCell}>
          <div className={styles.kpiHead}>
            <span className={styles.statLabel}>
              {dict.overview.dueToday} &amp; {dict.overview.groups.tomorrow}
            </span>
            {overdueCount > 0 && (
              <span className={styles.overdueBadge}>
                {overdueCount} {dict.overview.overdue}
              </span>
            )}
          </div>
          <span className={styles.statValue}>{dueTodayCount + dueTomorrowCount}</span>
          <span className={styles.kpiSub}>
            {dueTodayCount} {dict.overview.groups.today.toLowerCase()} ·{" "}
            {dueTomorrowCount} {dict.overview.groups.tomorrow.toLowerCase()}
          </span>
        </div>

        <div className={styles.kpiCell}>
          <span className={styles.statLabel}>{dict.overview.dueWeek}</span>
          <span className={styles.statValue}>{dueWeekCount}</span>
          <span className={styles.kpiSub}>{openItems.length} open total</span>
        </div>

        <div className={styles.kpiCell}>
          <span className={styles.statLabel}>{dict.overview.remainingWork}</span>
          <span className={styles.statValue}>
            {(remainingEffortMins / 60).toFixed(1)}h
          </span>
          <div
            className={styles.progressTrack}
            style={{ height: "7px", marginTop: "2px" }}
          >
            <div
              className={styles.progressFill}
              style={{
                width: `${capacityRatio}%`,
                background:
                  remainingEffortMins > heatmap7.totalCapacityMinutes
                    ? "var(--palette-orange)"
                    : "var(--palette-green)",
              }}
            />
          </div>
          <span className={styles.kpiSub}>
            vs {(heatmap7.totalCapacityMinutes / 60).toFixed(1)}h{" "}
            {dict.overview.availableStudy.toLowerCase()}
          </span>
        </div>

        <div className={styles.kpiCell}>
          <span className={styles.statLabel}>{dict.overview.readySubmit}</span>
          <span className={styles.statValue}>{readyCount}</span>
          <span className={styles.kpiSub}>
            {submittedTotalCount} submitted · {awaitingGradeCount} awaiting grade
          </span>
        </div>
      </div>

      <div className={styles.mainSideSplit}>
        {/* Left: Spotlight + Today's Focus + Inline Fast Capture */}
        <section className={styles.panel}>
          <div className={styles.sectionHeader}>
            <div>
              <h2 className={styles.sectionTitle}>{dict.overview.todaysFocus}</h2>
              <p className={styles.sectionSub}>{dict.overview.todaysFocusSub}</p>
            </div>
            <ActionButton
              variant="ghost"
              size="sm"
              onClick={() => onNavigateTab("assignments")}
            >
              {dict.tabs.assignments} <ArrowRight size={14} aria-hidden="true" />
            </ActionButton>
          </div>

          {/* Fast Inline Capture inside Overview */}
          <form
            className={styles.overviewQuickBar}
            onSubmit={(e) => {
              e.preventDefault();
              if (!fastTitle.trim()) return;
              onQuickCaptureInline(fastTitle.trim(), fastDue);
              setFastTitle("");
            }}
          >
            <InlineTitleInput
              size="sm"
              data-field-variant="inline"
              className={styles.overviewQuickInput}
              value={fastTitle}
              onChange={(e) => setFastTitle(e.target.value)}
              placeholder={dict.quickAdd.titlePlaceholder}
              aria-label={dict.quickAdd.titlePlaceholder}
            />
            <div className={styles.pillToggleGroup}>
              <button
                type="button"
                className={`${styles.pillToggle} ${
                  fastDue === "today" ? styles.pillToggleActive : ""
                }`}
                onClick={() => setFastDue("today")}
              >
                {dict.quickAdd.presets.today}
              </button>
              <button
                type="button"
                className={`${styles.pillToggle} ${
                  fastDue === "tomorrow" ? styles.pillToggleActive : ""
                }`}
                onClick={() => setFastDue("tomorrow")}
              >
                {dict.quickAdd.presets.tomorrow}
              </button>
            </div>
            <ActionButton
              type="submit"
              size="sm"
              variant="primary"
              disabled={!fastTitle.trim()}
            >
              <Plus size={14} aria-hidden="true" />
              {dict.topbar.quickAdd}
            </ActionButton>
          </form>

          {!spotlight ? (
            <p className={styles.sectionSub}>{dict.overview.noFocus}</p>
          ) : (
            <>
              {/* #1 Next Up Spotlight */}
              {(() => {
                const ev = evaluations.get(spotlight.id)!;
                const subj = spotlight.subjectId
                  ? subjectMap.get(spotlight.subjectId)
                  : null;
                const pct = getProgressPercent(spotlight);
                const slackHours =
                  ev.slackMinutes !== null
                    ? Number((ev.slackMinutes / 60).toFixed(1))
                    : null;

                return (
                  <article className={styles.focusSpotlight}>
                    <div className={styles.sectionHeader}>
                      <div className={styles.topbarGroup}>
                        <span className={`${styles.badge} ${styles.tone_orange}`}>
                          #1 {dict.priorities[ev.effectivePriority]}
                        </span>
                        {ev.isOverdue && (
                          <span className={styles.overdueBadge}>
                            <AlertTriangle size={12} aria-hidden="true" />
                            {dict.assignments.overdueTag}
                          </span>
                        )}
                        {subj && (
                          <span
                            className={`${styles.badge} ${
                              styles[`tone_${subj.colorToken}`]
                            }`}
                          >
                            {subj.code || subj.name}
                          </span>
                        )}
                      </div>
                      {slackHours !== null && (
                        <span
                          className={`${styles.badge} ${
                            slackHours < 0 ? styles.tone_orange : styles.tone_green
                          }`}
                        >
                          {slackHours < 0
                            ? `${slackHours}h slack`
                            : `+${slackHours}h buffer`}
                        </span>
                      )}
                    </div>

                    <button
                      type="button"
                      className={styles.focusTitleBtn}
                      onClick={() => onSelectAssignment(spotlight.id)}
                    >
                      {spotlight.title}
                    </button>

                    {ev.reasons.length > 0 && (
                      <p className={styles.sectionSub} style={{ margin: 0 }}>
                        {ev.reasons.map(formatReason).join(" ")}
                      </p>
                    )}

                    <div className={styles.progressTrack} style={{ height: "8px" }}>
                      <div className={styles.progressFill} style={{ width: `${pct}%` }} />
                    </div>

                    <div className={styles.sectionHeader}>
                      <span className={styles.sectionSub}>
                        {pct}% complete ·{" "}
                        {spotlight.hasDeadline && spotlight.dueDate
                          ? `${spotlight.dueDate}${spotlight.dueTime ? ` ${spotlight.dueTime}` : ""}`
                          : dict.assignments.noDeadline}
                      </span>
                      <div className={styles.topbarGroup}>
                        <ActionButton
                          size="sm"
                          variant="secondary"
                          onClick={() => onStartFocus(spotlight.id)}
                        >
                          <Play size={13} aria-hidden="true" />
                          {dict.overview.quickActions.startFocus}
                        </ActionButton>
                        {renderActionBtn(spotlight, true)}
                      </div>
                    </div>
                  </article>
                );
              })()}

              {/* Ranked #2 - #6 */}
              {secondaryQueue.length > 0 && (
                <div className={styles.listRows}>
                  {secondaryQueue.map((item) => {
                    const ev = evaluations.get(item.id)!;
                    const subj = item.subjectId ? subjectMap.get(item.subjectId) : null;
                    const pct = getProgressPercent(item);

                    return (
                      <article key={item.id} className={styles.listRow}>
                        <div
                          style={{
                            flex: 1,
                            minWidth: "220px",
                            display: "grid",
                            gap: "5px",
                          }}
                        >
                          <div className={styles.topbarGroup}>
                            <span
                              className={`${styles.badge} ${
                                ev.effectivePriority === "critical"
                                  ? styles.tone_orange
                                  : ev.effectivePriority === "high"
                                    ? styles.tone_lime
                                    : styles.tone_neutral
                              }`}
                            >
                              {dict.priorities[ev.effectivePriority]}
                              {ev.isManualOverride
                                ? ` (${dict.assignments.manualPriorityBadge})`
                                : ""}
                            </span>
                            {ev.isOverdue && (
                              <span className={styles.overdueBadge}>
                                <AlertTriangle size={12} aria-hidden="true" />
                                {dict.assignments.overdueTag}
                              </span>
                            )}
                            {subj && (
                              <span
                                className={`${styles.badge} ${
                                  styles[`tone_${subj.colorToken}`]
                                }`}
                              >
                                {subj.code || subj.name}
                              </span>
                            )}
                            <span className={styles.statusBadge}>
                              {dict.statuses[item.status]} · {pct}%
                            </span>
                          </div>

                          <button
                            type="button"
                            className={styles.focusTitleBtn}
                            style={{ fontSize: "0.92rem" }}
                            title={item.title}
                            onClick={() => onSelectAssignment(item.id)}
                          >
                            {item.title}
                          </button>

                          {ev.reasons.length > 0 && (
                            <div className={styles.sectionSub}>
                              {ev.reasons.map(formatReason).join(" ")}
                            </div>
                          )}
                        </div>

                        <div className={styles.topbarGroup}>
                          <ActionButton
                            size="sm"
                            variant="secondary"
                            onClick={() => onStartFocus(item.id)}
                          >
                            <Play size={13} aria-hidden="true" />
                            {dict.overview.quickActions.startFocus}
                          </ActionButton>
                          {renderActionBtn(item)}
                        </div>
                      </article>
                    );
                  })}
                </div>
              )}
            </>
          )}
        </section>

        {/* Right: Upcoming Deadlines + Course Workload Snapshot */}
        <div className={styles.root}>
          <section className={styles.panel}>
            <div className={styles.sectionHeader}>
              <h2 className={styles.sectionTitle}>{dict.overview.upcoming}</h2>
              <ActionButton
                variant="ghost"
                size="sm"
                onClick={() => onNavigateTab("calendar")}
              >
                {dict.tabs.calendar} <ArrowRight size={13} aria-hidden="true" />
              </ActionButton>
            </div>

            {timelineGroups.length === 0 ? (
              <p className={styles.sectionSub}>{dict.overview.noFocus}</p>
            ) : (
              <div className={styles.root}>
                {timelineGroups.map((grp) => (
                  <div key={grp.key} style={{ display: "grid", gap: "4px" }}>
                    <div className={styles.sectionHeader}>
                      <strong style={{ fontSize: "0.82rem" }}>
                        {dict.overview.groups[grp.key]}
                      </strong>
                      <span className={styles.statusBadge}>{grp.items.length}</span>
                    </div>
                    <div className={styles.listRows}>
                      {grp.items.map((a) => (
                        <div
                          key={a.id}
                          className={styles.listRow}
                          style={{ padding: "7px 0", flexWrap: "nowrap" }}
                        >
                          <button
                            type="button"
                            className={styles.timelineTitleBtn}
                            title={a.title}
                            onClick={() => onSelectAssignment(a.id)}
                          >
                            {a.title}
                          </button>
                          <span
                            className={styles.sectionSub}
                            style={{ whiteSpace: "nowrap", flexShrink: 0 }}
                          >
                            {a.hasDeadline && a.dueDate
                              ? a.dueDate.slice(5)
                              : dict.assignments.noDeadline}
                          </span>
                        </div>
                      ))}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </section>

          {subjectLoads.length > 0 && (
            <section className={styles.panel}>
              <div className={styles.sectionHeader}>
                <h2 className={styles.sectionTitle}>{dict.tabs.subjects}</h2>
                <ActionButton
                  variant="ghost"
                  size="sm"
                  onClick={() => onNavigateTab("subjects")}
                >
                  Open <ArrowRight size={13} aria-hidden="true" />
                </ActionButton>
              </div>
              <div className={styles.listRows}>
                {subjectLoads.map(({ subj, count, mins }) => (
                  <div
                    key={subj.id}
                    className={styles.listRow}
                    style={{ padding: "8px 0" }}
                  >
                    <span
                      className={`${styles.badge} ${styles[`tone_${subj.colorToken}`]}`}
                    >
                      {subj.code || subj.name}
                    </span>
                    <span className={styles.sectionSub}>
                      {count} open · {(mins / 60).toFixed(1)}h left
                    </span>
                  </div>
                ))}
              </div>
            </section>
          )}
        </div>
      </div>
    </div>
  );
}
