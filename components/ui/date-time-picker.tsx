"use client";

import { useId } from "react";
import { DatePicker } from "./date-picker";
import { TimePicker } from "./time-picker";
import type { FieldVariant } from "./field-control";
import fieldStyles from "./field-control.module.css";
import styles from "./date-time-picker.module.css";

export interface DateTimePickerProps {
  label: string;
  /** Local date-time in YYYY-MM-DDTHH:mm format; an empty string clears the selection. */
  value: string;
  onChange: (value: string) => void;
  required?: boolean;
  disabled?: boolean;
  readOnly?: boolean;
  hint?: string;
  error?: string;
  locale?: "en" | "id";
  dateLabel?: string;
  timeLabel?: string;
  containerClassName?: string;
  id?: string;
  variant?: FieldVariant;
}

function splitDateTime(value: string): { datePart: string; timePart: string } {
  const match = value.match(/^(\d{4}-\d{2}-\d{2})(?:T(\d{2}:\d{2}))?/);
  if (!match) return { datePart: "", timePart: "" };
  return {
    datePart: match[1] ?? "",
    timePart: match[2] ?? "",
  };
}

function localTodayIso(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, "0");
  const d = String(now.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

/** Combined local date and 24-hour time picker reusing DatePicker and TimePicker. */
export function DateTimePicker({
  label,
  value,
  onChange,
  required = false,
  disabled = false,
  readOnly = false,
  hint,
  error,
  locale = "en",
  dateLabel,
  timeLabel,
  containerClassName = "",
  id,
  variant = "default",
}: DateTimePickerProps) {
  const generatedId = useId();
  const groupId = id ?? generatedId;
  const { datePart, timePart } = splitDateTime(value);

  const resolvedDateLabel = dateLabel ?? (locale === "id" ? "Tanggal" : "Date");
  const resolvedTimeLabel = timeLabel ?? (locale === "id" ? "Waktu" : "Time");

  const handleDateChange = (nextDate: string) => {
    if (!nextDate) {
      onChange("");
      return;
    }
    onChange(`${nextDate}T${timePart || "09:00"}`);
  };

  const handleTimeChange = (nextTime: string) => {
    if (!nextTime && !datePart) {
      onChange("");
      return;
    }
    const resolvedDate = datePart || localTodayIso();
    onChange(`${resolvedDate}T${nextTime || "00:00"}`);
  };

  return (
    <fieldset
      id={groupId}
      className={`${fieldStyles.field} ${styles.root} ${containerClassName}`.trim()}
      aria-describedby={
        [hint ? `${groupId}-hint` : "", error ? `${groupId}-error` : ""]
          .filter(Boolean)
          .join(" ") || undefined
      }
    >
      <legend data-field-label="" className={`${fieldStyles.label} ${styles.legend}`}>
        {label}
        {required ? " *" : ""}
      </legend>
      <div className={styles.fields}>
        <DatePicker
          id={`${groupId}-date`}
          label={resolvedDateLabel}
          value={datePart}
          onChange={handleDateChange}
          required={required}
          aria-invalid={error ? true : undefined}
          disabled={disabled}
          readOnly={readOnly}
          locale={locale}
          variant={variant}
        />
        <TimePicker
          id={`${groupId}-time`}
          label={resolvedTimeLabel}
          value={timePart}
          onChange={handleTimeChange}
          required={required}
          aria-invalid={error ? true : undefined}
          disabled={disabled}
          readOnly={readOnly}
          variant={variant}
        />
      </div>
      {hint ? (
        <p id={`${groupId}-hint`} className={styles.hint}>
          {hint}
        </p>
      ) : null}
      {error ? (
        <p id={`${groupId}-error`} className={styles.error} role="alert">
          {error}
        </p>
      ) : null}
    </fieldset>
  );
}
