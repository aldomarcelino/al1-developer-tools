"use client";

import { useState } from "react";
import { Copy, Inbox, Plus, Trash2, X } from "lucide-react";
import { categoryLabel, type Translate } from "../lib/labels";
import {
  makeId,
  newTask,
  newTimeBlock,
  type Category,
  type PlannerTask,
  type Priority,
  type RecurrenceFreq,
  type RecurrenceRule,
  type Subtask,
  type TaskStatus,
  type TimeBlock,
} from "../lib/model";
import type { BlockOccurrence } from "../lib/engine";
import styles from "../styles.module.css";

function minutesToTimeInput(mins: number | null): string {
  const m = mins ?? 540;
  const h = Math.floor(m / 60) % 24;
  const min = m % 60;
  return `${String(h).padStart(2, "0")}:${String(min).padStart(2, "0")}`;
}

function timeInputToMinutes(val: string): number {
  const [hStr, mStr] = val.split(":");
  const h = Math.max(0, Math.min(23, parseInt(hStr ?? "9", 10) || 0));
  const m = Math.max(0, Math.min(59, parseInt(mStr ?? "0", 10) || 0));
  return h * 60 + m;
}

export type RecurrenceEditScope = "this" | "series";

export function TaskEditorModal({
  task,
  categories,
  locale,
  t,
  onClose,
  onSave,
  onDuplicate,
  onDelete,
  onMoveToInbox,
}: {
  task: PlannerTask | null;
  categories: Category[];
  locale: "en" | "id";
  t: Translate;
  onClose: () => void;
  onSave: (task: PlannerTask) => void;
  onDuplicate?: (task: PlannerTask) => void;
  onDelete?: (taskId: string) => void;
  onMoveToInbox?: (taskId: string) => void;
}) {
  const [title, setTitle] = useState(task?.title ?? "");
  const [description, setDescription] = useState(task?.description ?? "");
  const [notes, setNotes] = useState(task?.notes ?? "");
  const [dueDate, setDueDate] = useState(task?.dueDate ?? "");
  const [priority, setPriority] = useState<Priority>(task?.priority ?? "none");
  const [status, setStatus] = useState<TaskStatus>(task?.status ?? "todo");
  const [categoryId, setCategoryId] = useState(
    task?.categoryId ?? categories[0]?.id ?? "work"
  );
  const [estimatedMinutes, setEstimatedMinutes] = useState(
    task?.estimatedMinutes ?? 30
  );
  const [subtasks, setSubtasks] = useState<Subtask[]>(task?.subtasks ?? []);
  const [subDraft, setSubDraft] = useState("");
  const [showAdvanced, setShowAdvanced] = useState(Boolean(task));

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) return;
    const saved = task
      ? {
          ...task,
          title: title.trim(),
          description,
          notes,
          dueDate: dueDate || null,
          priority,
          status,
          categoryId,
          estimatedMinutes: Math.max(5, estimatedMinutes),
          subtasks,
          updatedAt: new Date().toISOString(),
        }
      : newTask({
          title: title.trim(),
          description,
          notes,
          dueDate: dueDate || null,
          priority,
          status,
          categoryId,
          estimatedMinutes: Math.max(5, estimatedMinutes),
          subtasks,
        });
    onSave(saved);
    onClose();
  };

  return (
    <div className={styles.modalBackdrop} role="dialog" aria-modal="true" aria-label={t("Edit task", "Edit tugas")}>
      <form className={styles.modalCard} onSubmit={submit}>
        <div className={styles.sectionHeader}>
          <h2 style={{ margin: 0, fontSize: "1.1rem", fontWeight: 800 }}>
            {task ? t("Edit Task", "Edit Tugas") : t("New Task", "Tugas Baru")}
          </h2>
          <button type="button" className={styles.iconBtn} onClick={onClose} aria-label={t("Close", "Tutup")}>
            <X size={16} />
          </button>
        </div>

        <label className={styles.label}>
          {t("Title", "Judul")}
          <input
            type="text"
            required
            autoFocus
            className={styles.input}
            value={title}
            onChange={(e) => setTitle(e.target.value)}
          />
        </label>

        <div className={styles.fieldGrid}>
          <label className={styles.label}>
            {t("Due Date", "Tenggat")}
            <input
              type="date"
              className={styles.input}
              value={dueDate}
              onChange={(e) => setDueDate(e.target.value)}
            />
          </label>
          <label className={styles.label}>
            {t("Estimated Duration (min)", "Estimasi Durasi (menit)")}
            <input
              type="number"
              min={5}
              max={720}
              step={5}
              className={styles.input}
              value={estimatedMinutes}
              onChange={(e) => setEstimatedMinutes(parseInt(e.target.value, 10) || 30)}
            />
          </label>
          <label className={styles.label}>
            {t("Category", "Kategori")}
            <select
              className={styles.select}
              value={categoryId}
              onChange={(e) => setCategoryId(e.target.value)}
            >
              {categories.map((c) => (
                <option key={c.id} value={c.id}>
                  {categoryLabel(c, locale)}
                </option>
              ))}
            </select>
          </label>
          <label className={styles.label}>
            {t("Priority", "Prioritas")}
            <select
              className={styles.select}
              value={priority}
              onChange={(e) => setPriority(e.target.value as Priority)}
            >
              <option value="none">{t("None", "Tidak ada")}</option>
              <option value="low">{t("Low", "Rendah")}</option>
              <option value="medium">{t("Medium", "Sedang")}</option>
              <option value="high">{t("High", "Tinggi")}</option>
              <option value="urgent">{t("Urgent", "Mendesak")}</option>
            </select>
          </label>
        </div>

        <button
          type="button"
          className={styles.iconBtn}
          style={{ alignSelf: "flex-start" }}
          onClick={() => setShowAdvanced((v) => !v)}
        >
          {showAdvanced ? t("Hide details", "Sembunyikan detail") : t("More details & subtasks", "Detail & subtugas")}
        </button>

        {showAdvanced && (
          <>
            <label className={styles.label}>
              {t("Status", "Status")}
              <select
                className={styles.select}
                value={status}
                onChange={(e) => setStatus(e.target.value as TaskStatus)}
              >
                <option value="todo">{t("To do", "Belum dikerjakan")}</option>
                <option value="in_progress">{t("In progress", "Sedang dikerjakan")}</option>
                <option value="completed">{t("Completed", "Selesai")}</option>
                <option value="cancelled">{t("Cancelled", "Dibatalkan")}</option>
              </select>
            </label>

            <label className={styles.label}>
              {t("Description & Notes", "Deskripsi & Catatan")}
              <textarea
                className={styles.notesTextarea}
                value={notes || description}
                onChange={(e) => {
                  setNotes(e.target.value);
                  setDescription(e.target.value);
                }}
              />
            </label>

            <div className={styles.label}>
              <span>{t("Subtasks", "Subtugas")}</span>
              <div style={{ display: "flex", gap: 6 }}>
                <input
                  type="text"
                  className={styles.input}
                  placeholder={t("Add subtask...", "Tambah subtugas...")}
                  value={subDraft}
                  onChange={(e) => setSubDraft(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === "Enter") {
                      e.preventDefault();
                      if (!subDraft.trim()) return;
                      setSubtasks((prev) => [
                        ...prev,
                        { id: makeId("sub"), title: subDraft.trim(), done: false },
                      ]);
                      setSubDraft("");
                    }
                  }}
                />
                <button
                  type="button"
                  className={styles.iconBtn}
                  onClick={() => {
                    if (!subDraft.trim()) return;
                    setSubtasks((prev) => [
                      ...prev,
                      { id: makeId("sub"), title: subDraft.trim(), done: false },
                    ]);
                    setSubDraft("");
                  }}
                >
                  <Plus size={14} />
                </button>
              </div>
              {subtasks.map((s) => (
                <div key={s.id} style={{ display: "flex", alignItems: "center", gap: 8 }}>
                  <input
                    type="checkbox"
                    checked={s.done}
                    onChange={() =>
                      setSubtasks((prev) =>
                        prev.map((item) =>
                          item.id === s.id ? { ...item, done: !item.done } : item
                        )
                      )
                    }
                  />
                  <span style={{ flex: 1, textDecoration: s.done ? "line-through" : "none" }}>
                    {s.title}
                  </span>
                  <button
                    type="button"
                    onClick={() => setSubtasks((prev) => prev.filter((i) => i.id !== s.id))}
                    style={{ background: "none", border: "none", cursor: "pointer", color: "var(--muted)" }}
                  >
                    <X size={13} />
                  </button>
                </div>
              ))}
            </div>
          </>
        )}

        <div style={{ display: "flex", justifyContent: "space-between", flexWrap: "wrap", gap: 8 }}>
          <div style={{ display: "flex", gap: 6 }}>
            {task && onDelete && (
              <button
                type="button"
                className={styles.iconBtn}
                onClick={() => {
                  onDelete(task.id);
                  onClose();
                }}
              >
                <Trash2 size={14} />
                {t("Delete", "Hapus")}
              </button>
            )}
            {task && onDuplicate && (
              <button
                type="button"
                className={styles.iconBtn}
                onClick={() => {
                  onDuplicate(task);
                  onClose();
                }}
              >
                <Copy size={14} />
                {t("Duplicate", "Duplikat")}
              </button>
            )}
            {task && task.dueDate && onMoveToInbox && (
              <button
                type="button"
                className={styles.iconBtn}
                onClick={() => {
                  onMoveToInbox(task.id);
                  onClose();
                }}
              >
                <Inbox size={14} />
                {t("Move to Inbox", "Pindah ke Inbox")}
              </button>
            )}
          </div>
          <div style={{ display: "flex", gap: 8 }}>
            <button type="button" className={styles.iconBtn} onClick={onClose}>
              {t("Cancel", "Batal")}
            </button>
            <button type="submit" className={styles.primaryBtn}>
              {t("Save", "Simpan")}
            </button>
          </div>
        </div>
      </form>
    </div>
  );
}

export function BlockEditorModal({
  occurrence,
  initialDate,
  initialStartMinutes,
  sourceBlock,
  categories,
  timeZone,
  locale,
  t,
  onClose,
  onSaveNew,
  onSaveExisting,
  onDeleteOccurrence,
}: {
  occurrence: BlockOccurrence | null;
  initialDate?: string;
  initialStartMinutes?: number;
  sourceBlock?: TimeBlock | null;
  categories: Category[];
  timeZone: string;
  locale: "en" | "id";
  t: Translate;
  onClose: () => void;
  onSaveNew: (block: TimeBlock) => void;
  onSaveExisting: (
    occ: BlockOccurrence,
    scope: RecurrenceEditScope,
    updates: {
      title: string;
      date: string;
      startMinutes: number | null;
      endMinutes: number | null;
      allDay: boolean;
      categoryId: string;
      notes: string;
      recurrence: RecurrenceRule | null;
    }
  ) => void;
  onDeleteOccurrence: (occ: BlockOccurrence, scope: RecurrenceEditScope) => void;
}) {
  const [title, setTitle] = useState(occurrence?.title ?? "");
  const [date, setDate] = useState(occurrence?.date ?? initialDate ?? "");
  const [allDay, setAllDay] = useState(occurrence?.allDay ?? false);
  const [startStr, setStartStr] = useState(
    minutesToTimeInput(occurrence?.startMinutes ?? initialStartMinutes ?? 540)
  );
  const [endStr, setEndStr] = useState(
    minutesToTimeInput(
      occurrence?.endMinutes ??
        (initialStartMinutes !== undefined ? Math.min(1440, initialStartMinutes + 60) : 600)
    )
  );
  const [categoryId, setCategoryId] = useState(
    occurrence?.categoryId ?? categories[0]?.id ?? "work"
  );
  const [notes, setNotes] = useState(occurrence?.notes ?? "");
  const [freq, setFreq] = useState<"none" | RecurrenceFreq>(
    sourceBlock?.recurrence?.freq ?? "none"
  );
  const [scope, setScope] = useState<RecurrenceEditScope>("this");

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim() || !date) return;

    const startMins = allDay ? null : timeInputToMinutes(startStr);
    let endMins = allDay ? null : timeInputToMinutes(endStr);
    if (!allDay && startMins !== null && endMins !== null && endMins <= startMins) {
      endMins = Math.min(1440, startMins + 30);
    }
    const recurrence: RecurrenceRule | null =
      freq === "none"
        ? null
        : {
            freq,
            interval: 1,
            endType: "never",
          };

    if (occurrence) {
      onSaveExisting(occurrence, scope, {
        title: title.trim(),
        date,
        startMinutes: startMins,
        endMinutes: endMins,
        allDay,
        categoryId,
        notes,
        recurrence,
      });
    } else {
      onSaveNew(
        newTimeBlock({
          kind: "event",
          title: title.trim(),
          date,
          startMinutes: startMins,
          endMinutes: endMins,
          allDay,
          categoryId,
          notes,
          timeZone,
          recurrence,
        })
      );
    }
    onClose();
  };

  return (
    <div className={styles.modalBackdrop} role="dialog" aria-modal="true" aria-label={t("Schedule block", "Blok jadwal")}>
      <form className={styles.modalCard} onSubmit={handleSubmit}>
        <div className={styles.sectionHeader}>
          <h2 style={{ margin: 0, fontSize: "1.1rem", fontWeight: 800 }}>
            {occurrence ? t("Edit Time Block / Event", "Edit Blok Waktu / Acara") : t("New Time Block / Event", "Blok Waktu / Acara Baru")}
          </h2>
          <button type="button" className={styles.iconBtn} onClick={onClose} aria-label={t("Close", "Tutup")}>
            <X size={16} />
          </button>
        </div>

        <label className={styles.label}>
          {t("Title", "Judul")}
          <input
            type="text"
            required
            autoFocus
            className={styles.input}
            value={title}
            onChange={(e) => setTitle(e.target.value)}
          />
        </label>

        <div className={styles.fieldGrid}>
          <label className={styles.label}>
            {t("Date", "Tanggal")}
            <input
              type="date"
              required
              className={styles.input}
              value={date}
              onChange={(e) => setDate(e.target.value)}
            />
          </label>
          <label className={styles.label}>
            {t("Category", "Kategori")}
            <select
              className={styles.select}
              value={categoryId}
              onChange={(e) => setCategoryId(e.target.value)}
            >
              {categories.map((c) => (
                <option key={c.id} value={c.id}>
                  {categoryLabel(c, locale)}
                </option>
              ))}
            </select>
          </label>
        </div>

        <label style={{ display: "flex", alignItems: "center", gap: 8, fontSize: "0.85rem", fontWeight: 600 }}>
          <input type="checkbox" checked={allDay} onChange={(e) => setAllDay(e.target.checked)} />
          {t("All-day activity", "Aktivitas seharian")}
        </label>

        {!allDay && (
          <div className={styles.fieldGrid}>
            <label className={styles.label}>
              {t("Start Time", "Waktu Mulai")}
              <input
                type="time"
                className={styles.input}
                value={startStr}
                onChange={(e) => setStartStr(e.target.value)}
              />
            </label>
            <label className={styles.label}>
              {t("End Time", "Waktu Selesai")}
              <input
                type="time"
                className={styles.input}
                value={endStr}
                onChange={(e) => setEndStr(e.target.value)}
              />
            </label>
          </div>
        )}

        <label className={styles.label}>
          {t("Recurrence", "Pengulangan")}
          <select
            className={styles.select}
            value={freq}
            onChange={(e) => setFreq(e.target.value as "none" | RecurrenceFreq)}
          >
            <option value="none">{t("Does not repeat", "Tidak berulang")}</option>
            <option value="daily">{t("Daily", "Harian")}</option>
            <option value="weekdays">{t("Every weekday (Mon-Fri)", "Hari kerja (Sen-Jum)")}</option>
            <option value="weekly">{t("Weekly", "Mingguan")}</option>
            <option value="monthly">{t("Monthly", "Bulanan")}</option>
            <option value="yearly">{t("Yearly", "Tahunan")}</option>
          </select>
        </label>

        {occurrence?.isRecurring && (
          <label className={styles.label}>
            {t("Apply changes to", "Terapkan perubahan ke")}
            <select
              className={styles.select}
              value={scope}
              onChange={(e) => setScope(e.target.value as RecurrenceEditScope)}
            >
              <option value="this">{t("This occurrence only", "Hanya sesi ini")}</option>
              <option value="series">{t("Entire recurring series", "Seluruh rangkaian berulang")}</option>
            </select>
          </label>
        )}

        <label className={styles.label}>
          {t("Notes", "Catatan")}
          <textarea
            className={styles.notesTextarea}
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
          />
        </label>

        <div style={{ display: "flex", justifyContent: "space-between", gap: 8 }}>
          <div>
            {occurrence && (
              <button
                type="button"
                className={styles.iconBtn}
                onClick={() => {
                  onDeleteOccurrence(occurrence, scope);
                  onClose();
                }}
              >
                <Trash2 size={14} />
                {t("Delete", "Hapus")}
              </button>
            )}
          </div>
          <div style={{ display: "flex", gap: 8 }}>
            <button type="button" className={styles.iconBtn} onClick={onClose}>
              {t("Cancel", "Batal")}
            </button>
            <button type="submit" className={styles.primaryBtn}>
              {t("Save", "Simpan")}
            </button>
          </div>
        </div>
      </form>
    </div>
  );
}
