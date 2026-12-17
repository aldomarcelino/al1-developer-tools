"use client";

import {
  BarChart3,
  CalendarPlus,
  CheckCircle2,
  Edit3,
  Lightbulb,
  Plus,
  RefreshCw,
} from "lucide-react";
import { ActionButton } from "@/components/ui/action-button";
import { useI18n } from "@/lib/i18n/context";
import { PLATFORM_SPECS } from "../data/platform-specs";
import { computePillarMix } from "../services/analytics";
import {
  addDaysIso,
  formatIsoDate,
  getWeekStartIso,
} from "../services/scheduling-intelligence";
import type { ContentItem, ContentWorkspace, PlannerTab } from "../types";
import styles from "../styles.module.css";

interface OverviewTabProps {
  workspace: ContentWorkspace;
  onSelectContent: (itemId: string) => void;
  onNavigateTab: (tab: PlannerTab) => void;
  onOpenNewContent: () => void;
  onOpenWeeklyPlanner: () => void;
}

export function OverviewTab({
  workspace,
  onSelectContent,
  onNavigateTab,
  onOpenNewContent,
  onOpenWeeklyPlanner,
}: OverviewTabProps) {
  const { t } = useI18n();
  const dict = t.contentPlanner;
  const todayIso = formatIsoDate(new Date());
  const weekStart = getWeekStartIso(todayIso);
  const weekEnd = addDaysIso(weekStart, 6);

  const statusMap = new Map(workspace.statuses.map((s) => [s.id, s]));
  const activeItems = workspace.items.filter((i) => !i.archived);

  const isPublished = (item: ContentItem) =>
    statusMap.get(item.statusId)?.category === "published" ||
    Boolean(item.actualPublishedDate);

  const scheduledThisWeek = activeItems.filter(
    (i) =>
      (i.plannedDate && i.plannedDate >= weekStart && i.plannedDate <= weekEnd) ||
      (i.actualPublishedDate &&
        i.actualPublishedDate >= weekStart &&
        i.actualPublishedDate <= weekEnd)
  );

  const publishedItems = activeItems.filter(isPublished);
  const inProgressItems = activeItems.filter((i) => !isPublished(i));

  const overdueItems = inProgressItems.filter((i) => {
    const prodDue = i.productionDeadline;
    const planDue = i.plannedDate;
    return Boolean((prodDue && prodDue < todayIso) || (planDue && planDue < todayIso));
  });

  // Today's focus: production deadline or planned publish within [today, today+2] or incomplete checklist due
  const focusHorizon = addDaysIso(todayIso, 2);
  const todaysFocus = inProgressItems
    .filter((i) => {
      const target = i.productionDeadline || i.plannedDate;
      return Boolean(target && target <= focusHorizon);
    })
    .sort((a, b) =>
      (a.productionDeadline || a.plannedDate || "9999").localeCompare(
        b.productionDeadline || b.plannedDate || "9999"
      )
    )
    .slice(0, 6);

  const upcoming = inProgressItems
    .filter((i) => i.plannedDate && i.plannedDate >= todayIso)
    .sort((a, b) => (a.plannedDate ?? "9999").localeCompare(b.plannedDate ?? "9999"))
    .slice(0, 6);

  const latestDraft = inProgressItems[0] ?? null;

  // Evergreen revisit reminders (items marked evergreen whose actualPublishedDate >= reviewMonths ago)
  const evergreenReminders = publishedItems.filter((item) => {
    if (!item.evergreen || !item.actualPublishedDate) return false;
    const [y, m, d] = item.actualPublishedDate.split("-").map(Number);
    const pubDate = new Date(y, (m || 1) - 1, d || 1);
    pubDate.setMonth(pubDate.getMonth() + (item.evergreenReviewMonths || 6));
    return formatIsoDate(pubDate) <= todayIso;
  });

  const pillarMix = computePillarMix(workspace);

  const platformCounts = workspace.activePlatforms.map((platform) => ({
    platform,
    count: activeItems.filter((i) => i.platform === platform).length,
  }));

  if (activeItems.length === 0 && workspace.ideas.length === 0) {
    return (
      <div className={styles.panel}>
        <div className={styles.emptyState}>
          <h2 className={styles.sectionTitle}>{dict.overview.emptyWorkspaceTitle}</h2>
          <p className={styles.sectionSub}>{dict.overview.emptyWorkspaceBody}</p>
          <div className={styles.heroActions}>
            <ActionButton variant="primary" onClick={onOpenNewContent}>
              <Plus size={16} aria-hidden="true" />
              {dict.overview.newContent}
            </ActionButton>
            <ActionButton variant="secondary" onClick={() => onNavigateTab("ideas")}>
              <Lightbulb size={15} aria-hidden="true" />
              {dict.overview.captureIdea}
            </ActionButton>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className={styles.root}>
      {/* Flat Stats Strip */}
      <div className={styles.statsStrip}>
        <div className={styles.statCell}>
          <span className={styles.statValue}>{scheduledThisWeek.length}</span>
          <span className={styles.statLabel}>
            {dict.overview.stats.scheduledThisWeek}
          </span>
        </div>
        <div className={styles.statCell}>
          <span className={styles.statValue}>{workspace.publishingFrequencyPerWeek}</span>
          <span className={styles.statLabel}>{dict.overview.stats.weeklyTarget}</span>
        </div>
        <div className={styles.statCell}>
          <span className={styles.statValue}>{overdueItems.length}</span>
          <span className={styles.statLabel}>{dict.overview.stats.overdue}</span>
        </div>
        <div className={styles.statCell}>
          <span className={styles.statValue}>{inProgressItems.length}</span>
          <span className={styles.statLabel}>{dict.overview.stats.draftsActive}</span>
        </div>
        <div className={styles.statCell}>
          <span className={styles.statValue}>{publishedItems.length}</span>
          <span className={styles.statLabel}>{dict.overview.stats.publishedTotal}</span>
        </div>
        <div className={styles.statCell}>
          <span className={styles.statValue}>{workspace.ideas.length}</span>
          <span className={styles.statLabel}>{dict.overview.stats.ideasSaved}</span>
        </div>
      </div>

      {/* Quick Actions */}
      <div className={styles.panel}>
        <div className={styles.sectionHeader}>
          <h2 className={styles.sectionTitle}>{dict.overview.quickActions}</h2>
          <div className={styles.topbarGroup}>
            <ActionButton variant="primary" size="sm" onClick={onOpenNewContent}>
              <Plus size={15} aria-hidden="true" />
              {dict.overview.newContent}
            </ActionButton>
            <ActionButton
              variant="secondary"
              size="sm"
              onClick={() => onNavigateTab("ideas")}
            >
              <Lightbulb size={15} aria-hidden="true" />
              {dict.overview.captureIdea}
            </ActionButton>
            <ActionButton variant="secondary" size="sm" onClick={onOpenWeeklyPlanner}>
              <CalendarPlus size={15} aria-hidden="true" />
              {dict.overview.planThisWeek}
            </ActionButton>
            {latestDraft && (
              <ActionButton
                variant="secondary"
                size="sm"
                onClick={() => onSelectContent(latestDraft.id)}
              >
                <Edit3 size={15} aria-hidden="true" />
                {dict.overview.continueDraft}
              </ActionButton>
            )}
            {publishedItems.length > 0 && (
              <ActionButton
                variant="secondary"
                size="sm"
                onClick={() => onNavigateTab("analytics")}
              >
                <BarChart3 size={15} aria-hidden="true" />
                {dict.overview.reviewPerformance}
              </ActionButton>
            )}
          </div>
        </div>
      </div>

      <div className={styles.mainSideSplit}>
        {/* Today's Focus + Upcoming */}
        <div className={styles.root}>
          <section className={styles.panel}>
            <div>
              <h2 className={styles.sectionTitle}>{dict.overview.todaysFocus}</h2>
              <p className={styles.sectionSub}>{dict.overview.todaysFocusSub}</p>
            </div>
            {todaysFocus.length === 0 ? (
              <p className={styles.sectionSub}>{dict.overview.noFocus}</p>
            ) : (
              <div className={styles.listRows}>
                {todaysFocus.map((item) => {
                  const doneCount = item.checklist.filter((t) => t.done).length;
                  const stageLabel = statusMap.get(item.statusId)?.label ?? item.statusId;
                  return (
                    <div key={item.id} className={styles.listRow}>
                      <div>
                        <button
                          type="button"
                          onClick={() => onSelectContent(item.id)}
                          style={{
                            background: "none",
                            border: "none",
                            padding: 0,
                            fontWeight: 700,
                            cursor: "pointer",
                            textAlign: "left",
                            color: "var(--text)",
                          }}
                        >
                          {item.title || "Untitled"}
                        </button>
                        <div className={styles.topbarGroup} style={{ marginTop: "4px" }}>
                          <span className={styles.statusBadge}>
                            {PLATFORM_SPECS[item.platform].name}
                          </span>
                          <span className={styles.statusBadge}>{stageLabel}</span>
                          <span className={styles.sectionSub}>
                            {item.productionDeadline || item.plannedDate}
                          </span>
                        </div>
                      </div>
                      <span className={styles.statusBadge}>
                        <CheckCircle2 size={13} aria-hidden="true" />
                        {doneCount}/{item.checklist.length}
                      </span>
                    </div>
                  );
                })}
              </div>
            )}
          </section>

          <section className={styles.panel}>
            <div className={styles.sectionHeader}>
              <h2 className={styles.sectionTitle}>{dict.overview.upcoming}</h2>
              <ActionButton
                variant="secondary"
                size="sm"
                onClick={() => onNavigateTab("calendar")}
              >
                {dict.tabs.calendar}
              </ActionButton>
            </div>
            {upcoming.length === 0 ? (
              <p className={styles.sectionSub}>{dict.calendar.noItemsForFilter}</p>
            ) : (
              <div className={styles.listRows}>
                {upcoming.map((item) => (
                  <div key={item.id} className={styles.listRow}>
                    <button
                      type="button"
                      onClick={() => onSelectContent(item.id)}
                      style={{
                        background: "none",
                        border: "none",
                        padding: 0,
                        fontWeight: 700,
                        cursor: "pointer",
                        textAlign: "left",
                        color: "var(--text)",
                      }}
                    >
                      {item.title || "Untitled"}
                    </button>
                    <div className={styles.topbarGroup}>
                      <span className={styles.statusBadge}>
                        {PLATFORM_SPECS[item.platform].name}
                      </span>
                      <span className={`${styles.badge} ${styles.tone_lime}`}>
                        {item.plannedDate}
                      </span>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </section>
        </div>

        {/* Right summary column: Pillar Mix, Platform Breakdown, Published, Evergreen */}
        <div className={styles.root}>
          <section className={styles.panel}>
            <h2 className={styles.sectionTitle}>{dict.overview.pillarSnapshot}</h2>
            {pillarMix.length === 0 ? (
              <p className={styles.sectionSub}>{dict.overview.noPillars}</p>
            ) : (
              <div className={styles.listRows}>
                {pillarMix.map((row) => (
                  <div key={row.pillar.id} className={styles.listRow}>
                    <div style={{ width: "100%", display: "grid", gap: "6px" }}>
                      <div className={styles.sectionHeader}>
                        <span
                          className={`${styles.badge} ${
                            styles[`tone_${row.pillar.colorToken}`]
                          }`}
                        >
                          {row.pillar.name}
                        </span>
                        <span className={styles.sectionSub}>
                          {dict.overview.pillarMixSummary
                            .replace("{target}", String(row.targetPercent))
                            .replace("{planned}", String(row.plannedPercent))}
                        </span>
                      </div>
                      <div className={styles.progressTrack}>
                        <div
                          className={styles.progressFill}
                          style={{
                            width: `${Math.min(100, row.plannedPercent)}%`,
                          }}
                        />
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </section>

          <section className={styles.panel}>
            <h2 className={styles.sectionTitle}>{dict.overview.platformSnapshot}</h2>
            <div className={styles.pillToggleGroup}>
              {platformCounts.map(({ platform, count }) => (
                <span key={platform} className={styles.statusBadge}>
                  {PLATFORM_SPECS[platform].name}: {count}
                </span>
              ))}
            </div>
          </section>

          {publishedItems.length > 0 && (
            <section className={styles.panel}>
              <h2 className={styles.sectionTitle}>{dict.overview.recentPublished}</h2>
              <div className={styles.listRows}>
                {publishedItems.slice(0, 4).map((item) => (
                  <div key={item.id} className={styles.listRow}>
                    <button
                      type="button"
                      onClick={() => onSelectContent(item.id)}
                      style={{
                        background: "none",
                        border: "none",
                        padding: 0,
                        fontWeight: 700,
                        cursor: "pointer",
                        textAlign: "left",
                        color: "var(--text)",
                      }}
                    >
                      {item.title}
                    </button>
                    <span className={styles.statusBadge}>
                      {item.actualPublishedDate || "-"}
                    </span>
                  </div>
                ))}
              </div>
            </section>
          )}

          {evergreenReminders.length > 0 && (
            <section className={styles.panel}>
              <div className={styles.sectionHeader}>
                <h2 className={styles.sectionTitle}>
                  <RefreshCw size={15} aria-hidden="true" />{" "}
                  {dict.overview.evergreenReminders}
                </h2>
              </div>
              <div className={styles.listRows}>
                {evergreenReminders.map((item) => (
                  <div key={item.id} className={styles.listRow}>
                    <button
                      type="button"
                      onClick={() => onSelectContent(item.id)}
                      style={{
                        background: "none",
                        border: "none",
                        padding: 0,
                        fontWeight: 700,
                        cursor: "pointer",
                        textAlign: "left",
                        color: "var(--text)",
                      }}
                    >
                      {item.title}
                    </button>
                    <span className={`${styles.badge} ${styles.tone_green}`}>
                      Evergreen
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
