"use client";

import { useState } from "react";
import { CheckCircle2, Circle, Plus, Sparkles, X } from "lucide-react";
import { formatDateLabel, formatDuration, isOverdueTask } from "../lib/dates";
import { categoryColor, type DayWorkloadSummary } from "../lib/engine";
import type { Translate } from "../lib/labels";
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
  t: Translate;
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
  const [selectedExistingId, setSelectedExistingId] = useState("");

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
          <h3 className={styles.sectionTitle} style={{ display: "flex", alignItems: "center", gap: 6 }}>
            <Sparkles size={13} />
            {t("Make these three things happen.", "Wujudkan tiga hal ini.")}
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
                aria-label={t("Toggle priority complete", "Ubah status prioritas")}
                style={{ background: "none", border: "none", cursor: "pointer", padding: 0, color: "inherit" }}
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
                onClick={() =>
                  onSetPriorities(priorityIds.filter((id) => id !== tk.id))
                }
                aria-label={t("Remove priority", "Hapus prioritas")}
                style={{ background: "none", border: "none", cursor: "pointer", color: "var(--muted)", padding: 2 }}
              >
                <X size={13} />
              </button>
            </div>
          ))}

          {priorityTasks.length < 3 && (
            <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
              <div style={{ display: "flex", gap: 6 }}>
                <input
                  type="text"
                  className={styles.input}
                  placeholder={t("New priority task...", "Tugas prioritas baru...")}
                  value={prioDraft}
                  onChange={(e) => setPrioDraft(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === "Enter") {
                      e.preventDefault();
                      if (e.nativeEvent.isComposing || e.keyCode === 229) return;
                      submitPriority();
                    }
                  }}
                />
                <button
                  type="button"
                  className={styles.iconBtn}
                  onClick={submitPriority}
                  aria-label={t("Add priority", "Tambah prioritas")}
                >
                  <Plus size={14} />
                </button>
              </div>
              {selectableTasks.length > 0 && (
                <select
                  className={styles.select}
                  value={selectedExistingId}
                  aria-label={t("Pick existing task as priority", "Pilih tugas yang ada")}
                  onChange={(e) => {
                    const id = e.target.value;
                    if (id) {
                      onSetPriorities([...priorityIds, id].slice(0, 3));
                      setSelectedExistingId("");
                    }
                  }}
                >
                  <option value="">
                    {t("+ Pick existing task...", "+ Pilih tugas yang ada...")}
                  </option>
                  {selectableTasks.map((tk) => (
                    <option key={tk.id} value={tk.id}>
                      {tk.title}
                    </option>
                  ))}
                </select>
              )}
            </div>
          )}
        </div>
      </div>

      {/* Smart Workload Planning */}
      <div className={styles.sectionCard}>
        <div className={styles.sectionHeader}>
          <h3 className={styles.sectionTitle}>{t("Workload", "Beban Waktu")}</h3>
          <span style={{ fontSize: "0.75rem", fontWeight: 700, fontVariantNumeric: "tabular-nums" }}>
            {formatDuration(workload.occupiedMinutes, locale)} /{" "}
            {formatDuration(workload.availableMinutes, locale)}
          </span>
        </div>

        <div className={styles.workloadBar} aria-label={t("Workload bar", "Bar beban waktu")}>
          {workload.byCategory.map((seg) => {
            const pct = Math.min(
              100,
              (seg.minutes / Math.max(workload.availableMinutes, workload.totalScheduledMinutes, 1)) * 100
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

        <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 6, fontSize: "0.76rem" }}>
          <div>
            <span style={{ color: "var(--muted)" }}>{t("Remaining:", "Sisa:")} </span>
            <strong>{formatDuration(workload.remainingMinutes, locale)}</strong>
          </div>
          <div>
            <span style={{ color: "var(--muted)" }}>{t("Inbox effort:", "Tugas inbox:")} </span>
            <strong>{formatDuration(workload.unscheduledEstimatedMinutes, locale)}</strong>
          </div>
        </div>

        {workload.overlappingMinutes > 0 && (
          <div style={{ fontSize: "0.74rem", color: "var(--muted)" }}>
            {t("Overlapping time:", "Jadwal tumpang tindih:")}{" "}
            <strong>{formatDuration(workload.overlappingMinutes, locale)}</strong>
          </div>
        )}

        {workload.isOverloaded && (
          <div className={styles.warningBox}>
            <strong>
              {t(
                `You have planned ${formatDuration(workload.occupiedMinutes, "en")} within an ${formatDuration(workload.availableMinutes, "en")} window.`,
                `Anda menjadwalkan ${formatDuration(workload.occupiedMinutes, "id")} dalam jendela kerja ${formatDuration(workload.availableMinutes, "id")}.`
              )}
            </strong>
            <div style={{ marginTop: 4, color: "var(--muted)" }}>
              {t(
                "Consider moving lower-priority blocks or trimming flexible sessions.",
                "Pertimbangkan memindahkan blok prioritas rendah atau memperpendek sesi fleksibel."
              )}
            </div>
          </div>
        )}
      </div>

      {/* Selected Day's Tasks & Progress */}
      <div className={styles.sectionCard}>
        <div className={styles.sectionHeader}>
          <h3 className={styles.sectionTitle}>
            {formatDateLabel(anchorDate, locale, { weekday: "short", month: "short", day: "numeric" })}
          </h3>
          <span className={styles.badge}>
            {completedDayCount}/{dayTasks.length} {t("done", "selesai")}
          </span>
        </div>

        {dayTasks.length === 0 ? (
          <CompactEmptyState
            title={t("No tasks due this day", "Belum ada tugas di hari ini")}
            description={t(
              "Add a task with a due date or schedule from your inbox.",
              "Tambahkan tugas atau jadwalkan dari kotak masuk."
            )}
          />
        ) : (
          <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
            {dayTasks.map((tk) => (
              <div key={tk.id} className={styles.taskRow}>
                <button
                  type="button"
                  onClick={() => onToggleTask(tk)}
                  style={{ background: "none", border: "none", cursor: "pointer", padding: 0, color: "inherit" }}
                  aria-label={t("Toggle task complete", "Ubah status tugas")}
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
                    <span style={{ color: "var(--error)", marginLeft: 6, fontSize: "0.7rem" }}>
                      ({t("Overdue", "Terlambat")})
                    </span>
                  )}
                </button>
                <button
                  type="button"
                  className={styles.iconBtn}
                  style={{ padding: "2px 6px", minHeight: 22, fontSize: "0.7rem" }}
                  onClick={() => onScheduleTask(tk)}
                >
                  {t("Block", "Blok")}
                </button>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Quick Daily Notes */}
      <div className={styles.sectionCard}>
        <h3 className={styles.sectionTitle}>{t("Daily Notes", "Catatan Harian")}</h3>
        <textarea
          className={styles.notesTextarea}
          placeholder={t("Jot down reminders, ideas, or context for today...", "Catat pengingat, ide, atau konteks hari ini...")}
          aria-label={t("Daily notes", "Catatan harian")}
          value={noteContent}
          onChange={(e) => onUpdateNote(e.target.value)}
        />
      </div>
    </div>
  );
}
