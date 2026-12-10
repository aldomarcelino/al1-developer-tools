"use client";

import { CheckCircle2, Circle, Clock } from "lucide-react";
import { addDays, formatDateLabel, formatDuration, formatMinutes, isOverdueTask } from "../lib/dates";
import { categoryColor, type BlockOccurrence } from "../lib/engine";
import { categoryLabel, priorityLabel, type Translate } from "../lib/labels";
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
  t: Translate;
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
    (tk) => tk.status !== "completed" && tk.status !== "cancelled" && !isOverdueTask(tk, todayStr)
  );

  const todayTasks = active.filter((tk) => tk.dueDate === todayStr);
  const tomorrowTasks = active.filter((tk) => tk.dueDate === tomorrowStr);
  const upcomingTasks = active.filter(
    (tk) => tk.dueDate !== null && tk.dueDate > tomorrowStr
  );

  const todayOccs = occurrences.filter(
    (o) =>
      o.date === todayStr &&
      (filterCategory === "all" || o.categoryId === filterCategory)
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
        <div style={{ display: "flex", alignItems: "center", gap: "10px", minWidth: 0 }}>
          <button
            type="button"
            onClick={() => onToggleTask(tk)}
            aria-label={
              tk.status === "completed"
                ? t("Mark incomplete", "Tandai belum selesai")
                : t("Mark complete", "Tandai selesai")
            }
            style={{ background: "none", border: "none", cursor: "pointer", padding: 0, color: "inherit" }}
          >
            {tk.status === "completed" ? (
              <CheckCircle2 size={18} color="var(--palette-green)" />
            ) : (
              <Circle size={18} />
            )}
          </button>
          <div style={{ minWidth: 0 }}>
            <button
              type="button"
              onClick={() => onEditTask(tk)}
              style={{
                background: "none",
                border: "none",
                padding: 0,
                fontWeight: 700,
                fontSize: "0.9rem",
                color: "inherit",
                cursor: "pointer",
                textDecoration: tk.status === "completed" ? "line-through" : "none",
                textAlign: "left",
              }}
            >
              {tk.title}
            </button>
            <div style={{ display: "flex", gap: "6px", flexWrap: "wrap", marginTop: "3px" }}>
              {cat && (
                <span className={styles.badge}>
                  <span
                    style={{
                      width: 8,
                      height: 8,
                      borderRadius: 99,
                      background: cat.color,
                    }}
                  />
                  {categoryLabel(cat, locale)}
                </span>
              )}
              {tk.priority !== "none" && (
                <span className={styles.badge}>{priorityLabel(tk.priority, t)}</span>
              )}
              {over && (
                <span className={`${styles.badge} ${styles.badgeOverdue}`}>
                  {t("Overdue", "Terlambat")} ({tk.dueDate})
                </span>
              )}
              {tk.dueDate && !over && (
                <span className={styles.badge}>{tk.dueDate}</span>
              )}
            </div>
          </div>
        </div>
        <span style={{ fontSize: "0.78rem", color: "var(--muted)", fontWeight: 700, flexShrink: 0 }}>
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
        className={styles.agendaRow}
        style={{ width: "100%", textAlign: "left", cursor: "pointer" }}
        onClick={() => onSelectOccurrence(occ)}
      >
        <div style={{ display: "flex", alignItems: "center", gap: "10px" }}>
          <span
            style={{
              width: 10,
              height: 24,
              borderRadius: 4,
              background: color,
              flexShrink: 0,
            }}
          />
          <div>
            <div style={{ fontWeight: 700, fontSize: "0.9rem" }}>{occ.title}</div>
            <div style={{ fontSize: "0.76rem", color: "var(--muted)", display: "flex", gap: "8px", alignItems: "center" }}>
              <Clock size={12} />
              {occ.allDay
                ? t("All day", "Seharian")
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
      <div style={{ display: "flex", flexWrap: "wrap", gap: "8px" }}>
        <select
          className={styles.select}
          style={{ width: "auto" }}
          aria-label={t("Filter by category", "Filter kategori")}
          value={filterCategory}
          onChange={(e) => onFilterCategory(e.target.value)}
        >
          <option value="all">{t("All categories", "Semua kategori")}</option>
          {categories.map((c) => (
            <option key={c.id} value={c.id}>
              {categoryLabel(c, locale)}
            </option>
          ))}
        </select>

        <select
          className={styles.select}
          style={{ width: "auto" }}
          aria-label={t("Filter by priority", "Filter prioritas")}
          value={filterPriority}
          onChange={(e) => onFilterPriority(e.target.value as Priority | "all")}
        >
          <option value="all">{t("All priorities", "Semua prioritas")}</option>
          <option value="urgent">{t("Urgent", "Mendesak")}</option>
          <option value="high">{t("High", "Tinggi")}</option>
          <option value="medium">{t("Medium", "Sedang")}</option>
          <option value="low">{t("Low", "Rendah")}</option>
        </select>

        <select
          className={styles.select}
          style={{ width: "auto" }}
          aria-label={t("Filter by status", "Filter status")}
          value={filterStatus}
          onChange={(e) =>
            onFilterStatus(e.target.value as TaskStatus | "all" | "overdue")
          }
        >
          <option value="all">{t("All statuses", "Semua status")}</option>
          <option value="todo">{t("To do", "Belum dikerjakan")}</option>
          <option value="in_progress">{t("In progress", "Sedang dikerjakan")}</option>
          <option value="overdue">{t("Overdue", "Terlambat")}</option>
          <option value="completed">{t("Completed", "Selesai")}</option>
        </select>
      </div>

      {!hasAny ? (
        <CompactEmptyState
          title={t("No matching items", "Tidak ada item yang cocok")}
          description={t(
            "Adjust your filters or create a new task or event.",
            "Ubah filter atau buat tugas dan jadwal baru."
          )}
        />
      ) : (
        <>
          {overdue.length > 0 && (
            <div className={styles.agendaGroup}>
              <h3 className={styles.agendaGroupTitle} style={{ color: "var(--error)" }}>
                {t("Overdue", "Terlambat")} ({overdue.length})
              </h3>
              {overdue.map(renderTaskItem)}
            </div>
          )}

          {(todayOccs.length > 0 || todayTasks.length > 0) && (
            <div className={styles.agendaGroup}>
              <h3 className={styles.agendaGroupTitle}>
                {t("Today", "Hari Ini")} — {formatDateLabel(todayStr, locale)}
              </h3>
              {todayOccs.map(renderOccItem)}
              {todayTasks.map(renderTaskItem)}
            </div>
          )}

          {(tomorrowOccs.length > 0 || tomorrowTasks.length > 0) && (
            <div className={styles.agendaGroup}>
              <h3 className={styles.agendaGroupTitle}>
                {t("Tomorrow", "Besok")} — {formatDateLabel(tomorrowStr, locale)}
              </h3>
              {tomorrowOccs.map(renderOccItem)}
              {tomorrowTasks.map(renderTaskItem)}
            </div>
          )}

          {(upcomingOccs.length > 0 || upcomingTasks.length > 0) && (
            <div className={styles.agendaGroup}>
              <h3 className={styles.agendaGroupTitle}>{t("Upcoming", "Mendatang")}</h3>
              {upcomingOccs.map(renderOccItem)}
              {upcomingTasks.map(renderTaskItem)}
            </div>
          )}

          {completed.length > 0 && (
            <div className={styles.agendaGroup}>
              <h3 className={styles.agendaGroupTitle}>
                {t("Completed", "Selesai")} ({completed.length})
              </h3>
              {completed.map(renderTaskItem)}
            </div>
          )}
        </>
      )}
    </div>
  );
}
