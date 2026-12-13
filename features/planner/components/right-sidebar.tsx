"use client";

import { formatMessage } from "@/lib/i18n/format-message";
import { CustomSelect } from "@/components/ui/custom-select";
import { TextAreaField, TextField } from "@/components/ui/text-field";
import { useState } from "react";
import { CheckCircle2, Circle, Plus, Sparkles, X } from "lucide-react";
import { formatDateLabel, formatDuration, isOverdueTask } from "../lib/dates";
import { categoryColor, type DayWorkloadSummary } from "../lib/engine";
import type { PlannerMessages } from "../lib/labels";
import type { Category, PlannerTask } from "../lib/model";
import { CompactEmptyState } from "./empty-state";
import styles from "../styles.module.css";

export function RightSidebar({
  anchorDate,
  todayStr,
  locale,
  t,
  tasks,
  categories,
  priorityIds,
  workload,
  noteContent,
  onSetPriorities,
  onAddPriorityTask,
  onToggleTask,
  onEditTask,
  onUpdateNote,
  onScheduleTask,
}: {
  anchorDate: string;
  todayStr: string;
  locale: "en" | "id";
  t: PlannerMessages;
  tasks: PlannerTask[];
  categories: Category[];
  priorityIds: string[];
  workload: DayWorkloadSummary;
  noteContent: string;
  onSetPriorities: (nextIds: string[]) => void;
  onAddPriorityTask: (title: string) => void;
  onToggleTask: (task: PlannerTask) => void;
  onEditTask: (task: PlannerTask) => void;
  onUpdateNote: (content: string) => void;
  onScheduleTask: (task: PlannerTask) => void;
}) {
  const [prioDraft, setPrioDraft] = useState("");

  const tasksById = new Map(tasks.map((tk) => [tk.id, tk]));
  const priorityTasks = priorityIds
    .map((id) => tasksById.get(id))
    .filter((tk): tk is PlannerTask => Boolean(tk));

  const selectableTasks = tasks.filter(
    (tk) =>
      !tk.archived &&
      tk.status !== "completed" &&
      tk.status !== "cancelled" &&
      !priorityIds.includes(tk.id)
  );

  const dayTasks = tasks.filter(
    (tk) => !tk.archived && tk.dueDate === anchorDate && tk.status !== "cancelled"
  );
  const completedDayCount = dayTasks.filter((tk) => tk.status === "completed").length;

  const submitPriority = () => {
    const trimmed = prioDraft.trim();
    if (!trimmed || priorityTasks.length >= 3) return;
    onAddPriorityTask(trimmed);
    setPrioDraft("");
  };

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: "14px" }}>
      {/* Top 3 Priorities */}
      <div className={styles.sectionCard}>
        <div className={styles.sectionHeader}>
          <h3
            className={styles.sectionTitle}
            style={{ display: "flex", alignItems: "center", gap: 6 }}
          >
            <Sparkles size={13} />
            {t.makeTheseThreeThingsHappen}
          </h3>
          <span className={styles.badge}>{priorityTasks.length}/3</span>
        </div>

        <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
          {priorityTasks.map((tk, idx) => (
            <div key={tk.id} className={styles.prioritySlot}>
              <span className={styles.priorityIndex}>{idx + 1}</span>
              <button
                type="button"
                onClick={() => onToggleTask(tk)}
                aria-label={t.togglePriorityComplete}
                style={{
                  background: "none",
                  border: "none",
                  cursor: "pointer",
                  padding: 0,
                  color: "inherit",
                }}
              >
                {tk.status === "completed" ? (
                  <CheckCircle2 size={16} color="var(--palette-green)" />
                ) : (
                  <Circle size={16} />
                )}
              </button>
              <button
                type="button"
                onClick={() => onEditTask(tk)}
                style={{
                  flex: 1,
                  background: "none",
                  border: "none",
                  padding: 0,
                  textAlign: "left",
                  fontSize: "0.84rem",
                  fontWeight: 700,
                  color: "inherit",
                  cursor: "pointer",
                  textDecoration: tk.status === "completed" ? "line-through" : "none",
                  overflow: "hidden",
                  textOverflow: "ellipsis",
                  whiteSpace: "nowrap",
                }}
              >
                {tk.title}
              </button>
              <button
                type="button"
                onClick={() => onSetPriorities(priorityIds.filter((id) => id !== tk.id))}
                aria-label={t.removePriority}
                style={{
                  background: "none",
                  border: "none",
                  cursor: "pointer",
                  color: "var(--muted)",
                  padding: 2,
                }}
              >
                <X size={13} />
              </button>
            </div>
          ))}

          {priorityTasks.length < 3 && (
            <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
              <div style={{ display: "flex", gap: 6 }}>
                <TextField
                  variant="basic"
                  type="text"
                  placeholder={t.newPriorityTaskPlaceholder}
                  value={prioDraft}
                  onChange={(e) => setPrioDraft(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === "Enter") {
                      e.preventDefault();
                      if (e.nativeEvent.isComposing || e.keyCode === 229) return;
                      submitPriority();
                    }
                  }}
                  fieldClassName={styles.inlineField}
                  aria-label={t.newPriorityTask}
                />
                <button
                  type="button"
                  className={styles.iconBtn}
                  onClick={submitPriority}
                  aria-label={t.addPriority}
                >
                  <Plus size={14} />
                </button>
              </div>
              {selectableTasks.length > 0 && (
                <CustomSelect
                  variant="basic"
                  value=""
                  onChange={(id) => onSetPriorities([...priorityIds, id].slice(0, 3))}
                  className={styles.prioritySelect}
                  ariaLabel={t.pickExistingTaskAsPriority}
                  options={[
                    {
                      value: "",
                      label: t.pickExistingTask,
                      disabled: true,
                    },
                    ...selectableTasks.map((tk) => ({ value: tk.id, label: tk.title })),
                  ]}
                />
              )}
            </div>
          )}
        </div>
      </div>

      {/* Smart Workload Planning */}
      <div className={styles.sectionCard}>
        <div className={styles.sectionHeader}>
          <h3 className={styles.sectionTitle}>{t.workload}</h3>
          <span
            style={{
              fontSize: "0.75rem",
              fontWeight: 700,
              fontVariantNumeric: "tabular-nums",
            }}
          >
            {formatDuration(workload.occupiedMinutes, locale)} /{" "}
            {formatDuration(workload.availableMinutes, locale)}
          </span>
        </div>

        <div className={styles.workloadBar} aria-label={t.workloadBar}>
          {workload.byCategory.map((seg) => {
            const pct = Math.min(
              100,
              (seg.minutes /
                Math.max(workload.availableMinutes, workload.totalScheduledMinutes, 1)) *
                100
            );
            return (
              <div
                key={seg.categoryId}
                className={styles.workloadSegment}
                style={{
                  width: `${pct}%`,
                  backgroundColor: categoryColor(categories, seg.categoryId),
                }}
                title={`${formatDuration(seg.minutes, locale)}`}
              />
            );
          })}
        </div>

        <div
          style={{
            display: "grid",
            gridTemplateColumns: "1fr 1fr",
            gap: 6,
            fontSize: "0.76rem",
          }}
        >
          <div>
            <span style={{ color: "var(--muted)" }}>{t.remaining} </span>
            <strong>{formatDuration(workload.remainingMinutes, locale)}</strong>
          </div>
          <div>
            <span style={{ color: "var(--muted)" }}>{t.inboxEffort} </span>
            <strong>
              {formatDuration(workload.unscheduledEstimatedMinutes, locale)}
            </strong>
          </div>
        </div>

        {workload.overlappingMinutes > 0 && (
          <div style={{ fontSize: "0.74rem", color: "var(--muted)" }}>
            {t.overlappingTime}{" "}
            <strong>{formatDuration(workload.overlappingMinutes, locale)}</strong>
          </div>
        )}

        {workload.isOverloaded && (
          <div className={styles.warningBox}>
            <strong>
              {formatMessage(t.workloadSummary, {
                planned: formatDuration(workload.occupiedMinutes, locale),
                available: formatDuration(workload.availableMinutes, locale),
              })}
            </strong>
            <div style={{ marginTop: 4, color: "var(--muted)" }}>
              {t.considerMovingLowerPriorityBlocks}
            </div>
          </div>
        )}
      </div>

      {/* Selected Day's Tasks & Progress */}
      <div className={styles.sectionCard}>
        <div className={styles.sectionHeader}>
          <h3 className={styles.sectionTitle}>
            {formatDateLabel(anchorDate, locale, {
              weekday: "short",
              month: "short",
              day: "numeric",
            })}
          </h3>
          <span className={styles.badge}>
            {completedDayCount}/{dayTasks.length} {t.done}
          </span>
        </div>

        {dayTasks.length === 0 ? (
          <CompactEmptyState title={t.noTasksDueThisDay} description={t.addATaskWithA} />
        ) : (
          <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
            {dayTasks.map((tk) => (
              <div key={tk.id} className={styles.taskRow}>
                <button
                  type="button"
                  onClick={() => onToggleTask(tk)}
                  style={{
                    background: "none",
                    border: "none",
                    cursor: "pointer",
                    padding: 0,
                    color: "inherit",
                  }}
                  aria-label={t.toggleTaskComplete}
                >
                  {tk.status === "completed" ? (
                    <CheckCircle2 size={16} color="var(--palette-green)" />
                  ) : (
                    <Circle size={16} />
                  )}
                </button>
                <button
                  type="button"
                  onClick={() => onEditTask(tk)}
                  style={{
                    flex: 1,
                    background: "none",
                    border: "none",
                    padding: 0,
                    textAlign: "left",
                    fontSize: "0.82rem",
                    fontWeight: 600,
                    color: "inherit",
                    cursor: "pointer",
                    textDecoration: tk.status === "completed" ? "line-through" : "none",
                  }}
                >
                  {tk.title}
                  {isOverdueTask(tk, todayStr) && (
                    <span
                      style={{ color: "var(--error)", marginLeft: 6, fontSize: "0.7rem" }}
                    >
                      ({t.overdue})
                    </span>
                  )}
                </button>
                <button
                  type="button"
                  className={styles.iconBtn}
                  style={{ padding: "2px 6px", minHeight: 22, fontSize: "0.7rem" }}
                  onClick={() => onScheduleTask(tk)}
                >
                  {t.block}
                </button>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Quick Daily Notes */}
      <div className={styles.sectionCard}>
        <h3 className={styles.sectionTitle}>{t.dailyNotes}</h3>
        <TextAreaField
          variant="basic"
          className={styles.notesTextarea}
          placeholder={t.jotDownRemindersIdeasOr}
          aria-label={t.dailyNotesLabel}
          value={noteContent}
          onChange={(e) => onUpdateNote(e.target.value)}
        />
      </div>
    </div>
  );
}
