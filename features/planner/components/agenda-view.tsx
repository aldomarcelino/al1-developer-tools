"use client";

import { CustomSelect } from "@/components/ui/custom-select";
import { CheckCircle2, Circle, Clock } from "lucide-react";
import {
  addDays,
  formatDateLabel,
  formatDuration,
  formatMinutes,
  isOverdueTask,
} from "../lib/dates";
import { categoryColor, type BlockOccurrence } from "../lib/engine";
import { categoryLabel, priorityLabel, type PlannerMessages } from "../lib/labels";
import type { Category, PlannerTask, Priority, TaskStatus } from "../lib/model";
import { CompactEmptyState } from "./empty-state";
import styles from "../styles.module.css";

export function AgendaView({
  todayStr,
  locale,
  t,
  timeFormat,
  tasks,
  occurrences,
  categories,
  filterCategory,
  filterPriority,
  filterStatus,
  onFilterCategory,
  onFilterPriority,
  onFilterStatus,
  onToggleTask,
  onEditTask,
  onSelectOccurrence,
}: {
  todayStr: string;
  locale: "en" | "id";
  t: PlannerMessages;
  timeFormat: "12h" | "24h";
  tasks: PlannerTask[];
  occurrences: BlockOccurrence[];
  categories: Category[];
  filterCategory: string;
  filterPriority: Priority | "all";
  filterStatus: TaskStatus | "all" | "overdue";
  onFilterCategory: (v: string) => void;
  onFilterPriority: (v: Priority | "all") => void;
  onFilterStatus: (v: TaskStatus | "all" | "overdue") => void;
  onToggleTask: (task: PlannerTask) => void;
  onEditTask: (task: PlannerTask) => void;
  onSelectOccurrence: (occ: BlockOccurrence) => void;
}) {
  const tomorrowStr = addDays(todayStr, 1);

  const filteredTasks = tasks.filter((tk) => {
    if (tk.archived) return false;
    if (filterCategory !== "all" && tk.categoryId !== filterCategory) return false;
    if (filterPriority !== "all" && tk.priority !== filterPriority) return false;
    if (filterStatus === "overdue") return isOverdueTask(tk, todayStr);
    if (filterStatus !== "all" && tk.status !== filterStatus) return false;
    return true;
  });

  const overdue = filteredTasks.filter((tk) => isOverdueTask(tk, todayStr));
  const completed = filteredTasks.filter((tk) => tk.status === "completed");
  const active = filteredTasks.filter(
    (tk) =>
      tk.status !== "completed" &&
      tk.status !== "cancelled" &&
      !isOverdueTask(tk, todayStr)
  );

  const todayTasks = active.filter((tk) => tk.dueDate === todayStr);
  const tomorrowTasks = active.filter((tk) => tk.dueDate === tomorrowStr);
  const upcomingTasks = active.filter(
    (tk) => tk.dueDate !== null && tk.dueDate > tomorrowStr
  );

  const todayOccs = occurrences.filter(
    (o) =>
      o.date === todayStr && (filterCategory === "all" || o.categoryId === filterCategory)
  );
  const tomorrowOccs = occurrences.filter(
    (o) =>
      o.date === tomorrowStr &&
      (filterCategory === "all" || o.categoryId === filterCategory)
  );
  const upcomingOccs = occurrences.filter(
    (o) =>
      o.date > tomorrowStr &&
      (filterCategory === "all" || o.categoryId === filterCategory)
  );

  const catMap = new Map(categories.map((c) => [c.id, c]));

  const renderTaskItem = (tk: PlannerTask) => {
    const cat = catMap.get(tk.categoryId);
    const over = isOverdueTask(tk, todayStr);
    return (
      <div key={tk.id} className={styles.agendaRow}>
        <div className={styles.agendaItemLeft}>
          <button
            type="button"
            onClick={() => onToggleTask(tk)}
            className={styles.agendaCheckBtn}
            aria-label={tk.status === "completed" ? t.markIncomplete : t.markComplete}
          >
            {tk.status === "completed" ? (
              <CheckCircle2 size={18} color="var(--palette-green)" />
            ) : (
              <Circle size={18} />
            )}
          </button>
          <div className={styles.agendaTaskBody}>
            <button
              type="button"
              onClick={() => onEditTask(tk)}
              title={tk.title}
              className={`${styles.agendaTaskTitle} ${
                tk.status === "completed" ? styles.agendaTaskTitleDone : ""
              }`}
            >
              {tk.title}
            </button>
            <div className={styles.agendaBadges}>
              {cat && (
                <span className={styles.badge}>
                  <span className={styles.catDot} style={{ background: cat.color }} />
                  {categoryLabel(cat, locale)}
                </span>
              )}
              {tk.priority !== "none" && (
                <span className={styles.badge}>{priorityLabel(tk.priority, t)}</span>
              )}
              {over && (
                <span className={`${styles.badge} ${styles.badgeOverdue}`}>
                  {t.overdue} ({tk.dueDate})
                </span>
              )}
              {tk.dueDate && !over && <span className={styles.badge}>{tk.dueDate}</span>}
            </div>
          </div>
        </div>
        <span className={styles.agendaDuration}>
          {formatDuration(tk.estimatedMinutes, locale)}
        </span>
      </div>
    );
  };

  const renderOccItem = (occ: BlockOccurrence) => {
    const color = categoryColor(categories, occ.categoryId, occ.customColor);
    return (
      <button
        key={occ.occurrenceKey}
        type="button"
        className={`${styles.agendaRow} ${styles.agendaOccRow}`}
        onClick={() => onSelectOccurrence(occ)}
      >
        <div className={styles.agendaItemLeft}>
          <span className={styles.agendaOccBar} style={{ background: color }} />
          <div className={styles.agendaTaskBody}>
            <div className={styles.agendaOccTitle} title={occ.title}>
              {occ.title}
            </div>
            <div className={styles.agendaOccMeta}>
              <Clock size={12} aria-hidden="true" />
              {occ.allDay
                ? t.allDay
                : `${formatMinutes(occ.startMinutes ?? 0, timeFormat)} - ${formatMinutes(occ.endMinutes ?? 0, timeFormat)}`}
              <span>• {formatDateLabel(occ.date, locale)}</span>
            </div>
          </div>
        </div>
      </button>
    );
  };

  const hasAny =
    overdue.length +
      todayTasks.length +
      todayOccs.length +
      tomorrowTasks.length +
      tomorrowOccs.length +
      upcomingTasks.length +
      upcomingOccs.length +
      completed.length >
    0;

  return (
    <div className={styles.agendaWrap}>
      <div className={styles.agendaFilters}>
        <CustomSelect
          variant="compact"
          value={filterCategory}
          onChange={(value) => onFilterCategory(value)}
          ariaLabel={t.filterByCategory}
          options={[
            { value: "all", label: t.allCategories },
            ...categories.map((c) => ({ value: c.id, label: categoryLabel(c, locale) })),
          ]}
        />

        <CustomSelect
          variant="compact"
          value={filterPriority}
          onChange={(value) => onFilterPriority(value as Priority | "all")}
          ariaLabel={t.filterByPriority}
          options={[
            { value: "all", label: t.allPriorities },
            { value: "urgent", label: t.urgent },
            { value: "high", label: t.high },
            { value: "medium", label: t.medium },
            { value: "low", label: t.low },
          ]}
        />

        <CustomSelect
          variant="compact"
          value={filterStatus}
          onChange={(value) => onFilterStatus(value as TaskStatus | "all" | "overdue")}
          ariaLabel={t.filterByStatus}
          options={[
            { value: "all", label: t.allStatuses },
            { value: "todo", label: t.toDo },
            { value: "in_progress", label: t.inProgress },
            { value: "overdue", label: t.overdue },
            { value: "completed", label: t.completed },
          ]}
        />
      </div>

      {!hasAny ? (
        <CompactEmptyState
          title={t.noMatchingItems}
          description={t.adjustYourFiltersOrCreate}
        />
      ) : (
        <>
          {overdue.length > 0 && (
            <div className={styles.agendaGroup}>
              <h3 className={`${styles.agendaGroupTitle} ${styles.agendaGroupOverdue}`}>
                {t.overdue} ({overdue.length})
              </h3>
              {overdue.map(renderTaskItem)}
            </div>
          )}

          {(todayOccs.length > 0 || todayTasks.length > 0) && (
            <div className={styles.agendaGroup}>
              <h3 className={styles.agendaGroupTitle}>
                {t.today} · {formatDateLabel(todayStr, locale)}
              </h3>
              {todayOccs.map(renderOccItem)}
              {todayTasks.map(renderTaskItem)}
            </div>
          )}

          {(tomorrowOccs.length > 0 || tomorrowTasks.length > 0) && (
            <div className={styles.agendaGroup}>
              <h3 className={styles.agendaGroupTitle}>
                {t.tomorrow} · {formatDateLabel(tomorrowStr, locale)}
              </h3>
              {tomorrowOccs.map(renderOccItem)}
              {tomorrowTasks.map(renderTaskItem)}
            </div>
          )}

          {(upcomingOccs.length > 0 || upcomingTasks.length > 0) && (
            <div className={styles.agendaGroup}>
              <h3 className={styles.agendaGroupTitle}>{t.upcoming}</h3>
              {upcomingOccs.map(renderOccItem)}
              {upcomingTasks.map(renderTaskItem)}
            </div>
          )}

          {completed.length > 0 && (
            <div className={styles.agendaGroup}>
              <h3 className={styles.agendaGroupTitle}>
                {t.completed} ({completed.length})
              </h3>
              {completed.map(renderTaskItem)}
            </div>
          )}
        </>
      )}
    </div>
  );
}
