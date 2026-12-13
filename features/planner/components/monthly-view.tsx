"use client";

import { formatDateLabel, monthGridDates, parsePlainDate } from "../lib/dates";
import { categoryColor, type BlockOccurrence } from "../lib/engine";
import { contrastForeground, type Category, type PlannerTask } from "../lib/model";
import type { PlannerMessages } from "../lib/labels";
import styles from "../styles.module.css";

export function MonthlyView({
  anchorDate,
  todayStr,
  weekStartsOn,
  locale,
  t,
  occurrences,
  tasks,
  categories,
  onSelectDate,
  onSelectOccurrence,
}: {
  anchorDate: string;
  todayStr: string;
  weekStartsOn: 0 | 1;
  locale: "en" | "id";
  t: PlannerMessages;
  occurrences: BlockOccurrence[];
  tasks: PlannerTask[];
  categories: Category[];
  onSelectDate: (date: string) => void;
  onSelectOccurrence: (occ: BlockOccurrence) => void;
}) {
  const pd = parsePlainDate(anchorDate);
  const cells = monthGridDates(pd.year, pd.month, weekStartsOn);
  const dayNames = cells.slice(0, 7).map((c) =>
    formatDateLabel(c.date, locale, { weekday: "short" })
  );

  const occByDate = new Map<string, BlockOccurrence[]>();
  for (const occ of occurrences) {
    const list = occByDate.get(occ.date) ?? [];
    list.push(occ);
    occByDate.set(occ.date, list);
  }

  const tasksByDate = new Map<string, PlannerTask[]>();
  for (const task of tasks) {
    if (task.archived || !task.dueDate) continue;
    const list = tasksByDate.get(task.dueDate) ?? [];
    list.push(task);
    tasksByDate.set(task.dueDate, list);
  }

  return (
    <div className={styles.monthGrid} role="grid" aria-label={t.monthlyCalendar}>
      {dayNames.map((name, idx) => (
        <div key={idx} className={styles.monthHeadCell}>
          {name}
        </div>
      ))}
      {cells.map((cell) => {
        const dayOccs = occByDate.get(cell.date) ?? [];
        const dayTasks = tasksByDate.get(cell.date) ?? [];
        const completedCount =
          dayOccs.filter((o) => o.isCompleted).length +
          dayTasks.filter((tk) => tk.status === "completed").length;
        const totalItems = dayOccs.length + dayTasks.length;
        const overflow = Math.max(0, dayOccs.length - 3);

        return (
          <div
            key={cell.date}
            role="gridcell"
            tabIndex={0}
            aria-selected={cell.date === anchorDate}
            className={`${styles.monthCell} ${
              !cell.inCurrentMonth ? styles.monthCellOutside : ""
            } ${cell.date === anchorDate ? styles.monthCellSelected : ""}`}
            onClick={() => onSelectDate(cell.date)}
            onKeyDown={(e) => {
              if (e.key === "Enter" || e.key === " ") {
                e.preventDefault();
                onSelectDate(cell.date);
              }
            }}
          >
            <div className={styles.monthCellTop}>
              <span
                className={`${styles.monthDayBadge} ${
                  cell.date === todayStr ? styles.monthDayToday : ""
                }`}
              >
                {cell.day}
              </span>
              {totalItems > 0 && (
                <span style={{ fontSize: "0.7rem", color: "var(--muted)", fontWeight: 700 }}>
                  {completedCount}/{totalItems}
                </span>
              )}
            </div>

            {dayOccs.slice(0, 3).map((occ) => {
              const bg = categoryColor(categories, occ.categoryId, occ.customColor);
              const fg = contrastForeground(bg);
              return (
                <button
                  key={occ.occurrenceKey}
                  type="button"
                  className={styles.monthPill}
                  style={{
                    backgroundColor: bg,
                    color: fg,
                    textDecoration: occ.isCompleted ? "line-through" : "none",
                    opacity: occ.isCompleted ? 0.65 : 1,
                    textAlign: "left",
                    cursor: "pointer",
                  }}
                  onClick={(e) => {
                    e.stopPropagation();
                    onSelectOccurrence(occ);
                  }}
                >
                  {occ.title}
                </button>
              );
            })}

            {overflow > 0 && (
              <span
                style={{ fontSize: "0.7rem", fontWeight: 700, color: "var(--muted)" }}
              >
                +{overflow} {t.more}
              </span>
            )}
          </div>
        );
      })}
    </div>
  );
}
