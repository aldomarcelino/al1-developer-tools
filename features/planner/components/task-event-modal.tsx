"use client";

import { CustomSelect } from "@/components/ui/custom-select";
import { Checkbox } from "@/components/ui/checkbox";
import { DatePicker } from "@/components/ui/date-picker";
import { TimePicker } from "@/components/ui/time-picker";
import { TextAreaField, TextField } from "@/components/ui/text-field";
import { useState } from "react";
import { Copy, Inbox, Plus, Trash2, X } from "lucide-react";
import { categoryLabel, type PlannerMessages } from "../lib/labels";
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
  t: PlannerMessages;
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
  const [estimatedMinutes, setEstimatedMinutes] = useState(task?.estimatedMinutes ?? 30);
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
    <div
      className={styles.modalBackdrop}
      role="dialog"
      aria-modal="true"
      aria-label={t.editTask}
    >
      <form className={styles.modalCard} onSubmit={submit}>
        <div className={styles.sectionHeader}>
          <h2 style={{ margin: 0, fontSize: "1.1rem", fontWeight: 800 }}>
            {task ? t.editTaskTitle : t.newTask}
          </h2>
          <button
            type="button"
            className={styles.iconBtn}
            onClick={onClose}
            aria-label={t.close}
          >
            <X size={16} />
          </button>
        </div>

        <TextField
          variant="basic"
          label={t.title}
          type="text"
          required
          autoFocus
          value={title}
          onChange={(e) => setTitle(e.target.value)}
        />

        <div className={styles.fieldGrid}>
          <DatePicker
            variant="basic"
            label={t.dueDate}
            value={dueDate}
            onChange={(value) => setDueDate(value)}
            locale={locale}
          />
          <TextField
            variant="basic"
            label={t.estimatedDurationMin}
            type="number"
            min={5}
            max={720}
            step={5}
            value={estimatedMinutes}
            onChange={(e) => setEstimatedMinutes(parseInt(e.target.value, 10) || 30)}
          />
          <CustomSelect
            variant="basic"
            label={t.category}
            value={categoryId}
            onChange={(value) => setCategoryId(value)}
            layout="stacked"
            options={[
              ...categories.map((c) => ({
                value: c.id,
                label: categoryLabel(c, locale),
              })),
            ]}
          />
          <CustomSelect
            variant="basic"
            label={t.priority}
            value={priority}
            onChange={(value) => setPriority(value as Priority)}
            layout="stacked"
            options={[
              { value: "none", label: t.none },
              { value: "low", label: t.low },
              { value: "medium", label: t.medium },
              { value: "high", label: t.high },
              { value: "urgent", label: t.urgent },
            ]}
          />
        </div>

        <button
          type="button"
          className={styles.iconBtn}
          style={{ alignSelf: "flex-start" }}
          onClick={() => setShowAdvanced((v) => !v)}
        >
          {showAdvanced ? t.hideDetails : t.moreDetailsSubtasks}
        </button>

        {showAdvanced && (
          <>
            <CustomSelect
              variant="basic"
              label={t.status}
              value={status}
              onChange={(value) => setStatus(value as TaskStatus)}
              layout="stacked"
              options={[
                { value: "todo", label: t.toDo },
                { value: "in_progress", label: t.inProgress },
                { value: "completed", label: t.completed },
                { value: "cancelled", label: t.cancelled },
              ]}
            />

            <TextAreaField
              variant="basic"
              label={t.descriptionNotes}
              className={styles.notesTextarea}
              value={notes || description}
              onChange={(e) => {
                setNotes(e.target.value);
                setDescription(e.target.value);
              }}
            />

            <div className={styles.label}>
              <span>{t.subtasks}</span>
              <div style={{ display: "flex", gap: 6 }}>
                <TextField
                  variant="basic"
                  type="text"
                  placeholder={t.subtaskPlaceholder}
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
                  fieldClassName={styles.inlineField}
                  aria-label={t.addSubtask}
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
                  <Checkbox
                    aria-label={s.title}
                    checked={s.done}
                    onChange={() =>
                      setSubtasks((prev) =>
                        prev.map((item) =>
                          item.id === s.id ? { ...item, done: !item.done } : item
                        )
                      )
                    }
                  />
                  <span
                    style={{ flex: 1, textDecoration: s.done ? "line-through" : "none" }}
                  >
                    {s.title}
                  </span>
                  <button
                    type="button"
                    onClick={() =>
                      setSubtasks((prev) => prev.filter((i) => i.id !== s.id))
                    }
                    style={{
                      background: "none",
                      border: "none",
                      cursor: "pointer",
                      color: "var(--muted)",
                    }}
                  >
                    <X size={13} />
                  </button>
                </div>
              ))}
            </div>
          </>
        )}

        <div
          style={{
            display: "flex",
            justifyContent: "space-between",
            flexWrap: "wrap",
            gap: 8,
          }}
        >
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
                {t.delete}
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
                {t.duplicate}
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
                {t.moveToInbox}
              </button>
            )}
          </div>
          <div style={{ display: "flex", gap: 8 }}>
            <button type="button" className={styles.iconBtn} onClick={onClose}>
              {t.cancel}
            </button>
            <button type="submit" className={styles.primaryBtn}>
              {t.save}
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
  t: PlannerMessages;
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
        (initialStartMinutes !== undefined
          ? Math.min(1440, initialStartMinutes + 60)
          : 600)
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
    <div
      className={styles.modalBackdrop}
      role="dialog"
      aria-modal="true"
      aria-label={t.scheduleBlock}
    >
      <form className={styles.modalCard} onSubmit={handleSubmit}>
        <div className={styles.sectionHeader}>
          <h2 style={{ margin: 0, fontSize: "1.1rem", fontWeight: 800 }}>
            {occurrence ? t.editTimeBlockEvent : t.newTimeBlockEvent}
          </h2>
          <button
            type="button"
            className={styles.iconBtn}
            onClick={onClose}
            aria-label={t.close}
          >
            <X size={16} />
          </button>
        </div>

        <TextField
          variant="basic"
          label={t.title}
          type="text"
          required
          autoFocus
          value={title}
          onChange={(e) => setTitle(e.target.value)}
        />

        <div className={styles.fieldGrid}>
          <DatePicker
            variant="basic"
            label={t.date}
            required
            value={date}
            onChange={(value) => setDate(value)}
            locale={locale}
          />
          <CustomSelect
            variant="basic"
            label={t.category}
            value={categoryId}
            onChange={(value) => setCategoryId(value)}
            layout="stacked"
            options={[
              ...categories.map((c) => ({
                value: c.id,
                label: categoryLabel(c, locale),
              })),
            ]}
          />
        </div>

        <label
          style={{
            display: "flex",
            alignItems: "center",
            gap: 8,
            fontSize: "0.85rem",
            fontWeight: 600,
          }}
        >
          <Checkbox checked={allDay} onChange={(e) => setAllDay(e.target.checked)} />
          {t.allDayActivity}
        </label>

        {!allDay && (
          <div className={styles.fieldGrid}>
            <TimePicker
              variant="basic"
              label={t.startTime}
              value={startStr}
              onChange={(value) => setStartStr(value)}
            />
            <TimePicker
              variant="basic"
              label={t.endTime}
              value={endStr}
              onChange={(value) => setEndStr(value)}
            />
          </div>
        )}

        <CustomSelect
          variant="basic"
          label={t.recurrence}
          value={freq}
          onChange={(value) => setFreq(value as "none" | RecurrenceFreq)}
          layout="stacked"
          options={[
            { value: "none", label: t.doesNotRepeat },
            { value: "daily", label: t.daily },
            {
              value: "weekdays",
              label: t.everyWeekdayMonFri,
            },
            { value: "weekly", label: t.weekly },
            { value: "monthly", label: t.monthly },
            { value: "yearly", label: t.yearly },
          ]}
        />

        {occurrence?.isRecurring && (
          <CustomSelect
            variant="basic"
            label={t.applyChangesTo}
            value={scope}
            onChange={(value) => setScope(value as RecurrenceEditScope)}
            layout="stacked"
            options={[
              { value: "this", label: t.thisOccurrenceOnly },
              {
                value: "series",
                label: t.entireRecurringSeries,
              },
            ]}
          />
        )}

        <TextAreaField
          variant="basic"
          label={t.notes}
          className={styles.notesTextarea}
          value={notes}
          onChange={(e) => setNotes(e.target.value)}
        />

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
                {t.delete}
              </button>
            )}
          </div>
          <div style={{ display: "flex", gap: 8 }}>
            <button type="button" className={styles.iconBtn} onClick={onClose}>
              {t.cancel}
            </button>
            <button type="submit" className={styles.primaryBtn}>
              {t.save}
            </button>
          </div>
        </div>
      </form>
    </div>
  );
}
