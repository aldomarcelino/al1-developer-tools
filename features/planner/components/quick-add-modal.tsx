"use client";

import { useState } from "react";
import { Sparkles, X } from "lucide-react";
import { formatDateLabel, formatDuration, formatMinutes } from "../lib/dates";
import { parseQuickAdd } from "../lib/engine";
import { categoryLabel, type Translate } from "../lib/labels";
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
  t: Translate;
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
  const resolvedDate = parsed.date ?? (kind === "event" || useScheduledTime ? manualDate : null);
  const hasTime = parsed.startMinutes !== null || useScheduledTime;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!text.trim()) return;

    const title = parsed.title || text.trim();
    const shouldCreateBlock =
      kind === "event" || (kind === "auto" && (parsed.startMinutes !== null || parsed.recurrence !== null));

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
    <div className={styles.modalBackdrop} role="dialog" aria-modal="true" aria-label={t("Quick add", "Tambah cepat")}>
      <form className={styles.modalCard} onSubmit={handleSubmit}>
        <div className={styles.sectionHeader}>
          <h2 style={{ margin: 0, fontSize: "1.1rem", fontWeight: 800, display: "flex", alignItems: "center", gap: 8 }}>
            <Sparkles size={18} color="var(--palette-orange)" />
            {t("Quick Add", "Tambah Cepat")}
          </h2>
          <button type="button" className={styles.iconBtn} onClick={onClose} aria-label={t("Close", "Tutup")}>
            <X size={16} />
          </button>
        </div>

        <label className={styles.label}>
          {t("Describe a task or event", "Tulis tugas atau jadwal")}
          <input
            type="text"
            autoFocus
            className={styles.input}
            placeholder={t(
              'e.g. "Study Math tomorrow at 2pm for 1 hour" or "Buy groceries"',
              'mis. "Rapat tim besok jam 10:00 selama 1 jam" atau "Beli bahan makanan"'
            )}
            value={text}
            onChange={(e) => setText(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter" && (e.nativeEvent.isComposing || e.keyCode === 229)) {
                e.preventDefault();
              }
            }}
          />
        </label>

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
            <strong>{t("Preview:", "Pratinjau:")}</strong>
            <span>{parsed.title}</span>
            {resolvedDate && (
              <span className={styles.badge}>
                {formatDateLabel(resolvedDate, locale)}
              </span>
            )}
            {parsed.startMinutes !== null && (
              <span className={styles.badge}>
                {formatMinutes(parsed.startMinutes, timeFormat)} ({formatDuration(parsed.durationMinutes, locale)})
              </span>
            )}
            {parsed.recurrence && (
              <span className={styles.badge}>{parsed.recurrence.freq}</span>
            )}
            {!resolvedDate && !hasTime && (
              <span className={styles.badge}>{t("Inbox task", "Tugas kotak masuk")}</span>
            )}
          </div>
        )}

        <div className={styles.fieldGrid}>
          <label className={styles.label}>
            {t("Type", "Jenis")}
            <select
              className={styles.select}
              value={kind}
              onChange={(e) => setKind(e.target.value as "auto" | "task" | "event")}
            >
              <option value="auto">{t("Auto-detect", "Deteksi otomatis")}</option>
              <option value="task">{t("Task", "Tugas")}</option>
              <option value="event">{t("Calendar Event", "Acara Kalender")}</option>
            </select>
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
            {t("Date (optional)", "Tanggal (opsional)")}
            <input
              type="date"
              className={styles.input}
              value={manualDate}
              onChange={(e) => {
                setManualDate(e.target.value);
                setUseScheduledTime(true);
              }}
            />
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

        <div style={{ display: "flex", justifyContent: "flex-end", gap: 8 }}>
          <button type="button" className={styles.iconBtn} onClick={onClose}>
            {t("Cancel", "Batal")}
          </button>
          <button type="submit" className={styles.primaryBtn} disabled={!text.trim()}>
            {t("Save", "Simpan")}
          </button>
        </div>
      </form>
    </div>
  );
}
