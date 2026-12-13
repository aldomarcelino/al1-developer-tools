"use client";

import { CustomSelect } from "@/components/ui/custom-select";
import { DatePicker } from "@/components/ui/date-picker";
import { TextField } from "@/components/ui/text-field";
import { useState } from "react";
import { Sparkles, X } from "lucide-react";
import { formatDateLabel, formatDuration, formatMinutes } from "../lib/dates";
import { parseQuickAdd } from "../lib/engine";
import { categoryLabel, type PlannerMessages } from "../lib/labels";
import {
  newTask,
  newTimeBlock,
  type Category,
  type PlannerTask,
  type Priority,
  type TimeBlock,
} from "../lib/model";
import styles from "../styles.module.css";

export function QuickAddModal({
  todayStr,
  anchorDate,
  timeFormat,
  timeZone,
  locale,
  t,
  categories,
  onClose,
  onSave,
}: {
  todayStr: string;
  anchorDate: string;
  timeFormat: "12h" | "24h";
  timeZone: string;
  locale: "en" | "id";
  t: PlannerMessages;
  categories: Category[];
  onClose: () => void;
  onSave: (payload: { task?: PlannerTask; block?: TimeBlock }) => void;
}) {
  const [text, setText] = useState("");
  const [kind, setKind] = useState<"auto" | "task" | "event">("auto");
  const [categoryId, setCategoryId] = useState(categories[0]?.id ?? "work");
  const [priority, setPriority] = useState<Priority>("medium");
  const [manualDate, setManualDate] = useState(anchorDate);
  const [useScheduledTime, setUseScheduledTime] = useState(false);

  const parsed = parseQuickAdd(text, todayStr);
  const resolvedDate =
    parsed.date ?? (kind === "event" || useScheduledTime ? manualDate : null);
  const hasTime = parsed.startMinutes !== null || useScheduledTime;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!text.trim()) return;

    const title = parsed.title || text.trim();
    const shouldCreateBlock =
      kind === "event" ||
      (kind === "auto" && (parsed.startMinutes !== null || parsed.recurrence !== null));

    if (shouldCreateBlock) {
      const date = parsed.date ?? manualDate;
      const start = parsed.startMinutes ?? 9 * 60;
      const end = Math.min(1440, start + parsed.durationMinutes);
      const block = newTimeBlock({
        kind: "event",
        title,
        date,
        startMinutes: start,
        endMinutes: end,
        categoryId,
        timeZone,
        recurrence: parsed.recurrence,
      });
      onSave({ block });
    } else {
      const task = newTask({
        title,
        dueDate: resolvedDate,
        priority,
        categoryId,
        estimatedMinutes: parsed.durationMinutes,
        recurrence: parsed.recurrence,
      });
      onSave({ task });
    }
    onClose();
  };

  return (
    <div
      className={styles.modalBackdrop}
      role="dialog"
      aria-modal="true"
      aria-label={t.quickAdd}
    >
      <form className={styles.modalCard} onSubmit={handleSubmit}>
        <div className={styles.sectionHeader}>
          <h2
            style={{
              margin: 0,
              fontSize: "1.1rem",
              fontWeight: 800,
              display: "flex",
              alignItems: "center",
              gap: 8,
            }}
          >
            <Sparkles size={18} color="var(--palette-orange)" />
            {t.quickAddTitle}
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
          label={t.describeATaskOrEvent}
          type="text"
          autoFocus
          placeholder={t.eGStudyMathTomorrow}
          value={text}
          onChange={(e) => setText(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter" && (e.nativeEvent.isComposing || e.keyCode === 229)) {
              e.preventDefault();
            }
          }}
        />

        {text.trim() && (
          <div
            style={{
              padding: "10px 12px",
              borderRadius: 12,
              background: "var(--surface-inset)",
              border: "1px solid var(--border)",
              fontSize: "0.8rem",
              display: "flex",
              flexWrap: "wrap",
              gap: 8,
              alignItems: "center",
            }}
          >
            <strong>{t.preview}</strong>
            <span>{parsed.title}</span>
            {resolvedDate && (
              <span className={styles.badge}>
                {formatDateLabel(resolvedDate, locale)}
              </span>
            )}
            {parsed.startMinutes !== null && (
              <span className={styles.badge}>
                {formatMinutes(parsed.startMinutes, timeFormat)} (
                {formatDuration(parsed.durationMinutes, locale)})
              </span>
            )}
            {parsed.recurrence && (
              <span className={styles.badge}>{parsed.recurrence.freq}</span>
            )}
            {!resolvedDate && !hasTime && (
              <span className={styles.badge}>{t.inboxTask}</span>
            )}
          </div>
        )}

        <div className={styles.fieldGrid}>
          <CustomSelect
            variant="basic"
            label={t.type}
            value={kind}
            onChange={(value) => setKind(value as "auto" | "task" | "event")}
            layout="stacked"
            options={[
              { value: "auto", label: t.autoDetect },
              { value: "task", label: t.task },
              { value: "event", label: t.calendarEvent },
            ]}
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

          <DatePicker
            variant="basic"
            label={t.dateOptional}
            value={manualDate}
            onChange={(value) => {
              setManualDate(value);
              setUseScheduledTime(true);
            }}
            locale={locale}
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

        <div style={{ display: "flex", justifyContent: "flex-end", gap: 8 }}>
          <button type="button" className={styles.iconBtn} onClick={onClose}>
            {t.cancel}
          </button>
          <button type="submit" className={styles.primaryBtn} disabled={!text.trim()}>
            {t.save}
          </button>
        </div>
      </form>
    </div>
  );
}
