"use client";

import { useEffect, useRef, useState } from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { CustomSelect } from "./custom-select";
import { TextField } from "./text-field";
import styles from "./date-picker.module.css";

const calendarCopy = {
  en: {
    previous: "Previous month",
    next: "Next month",
    month: "Month",
    year: "Year",
    clear: "Clear",
    today: "Today",
  },
  id: {
    previous: "Bulan sebelumnya",
    next: "Bulan berikutnya",
    month: "Bulan",
    year: "Tahun",
    clear: "Hapus tanggal",
    today: "Hari ini",
  },
};
const calendarNames = Object.fromEntries(
  (["en", "id"] as const).map((locale) => {
    const month = new Intl.DateTimeFormat(locale, { month: "long", timeZone: "UTC" });
    const weekday = new Intl.DateTimeFormat(locale, {
      weekday: "short",
      timeZone: "UTC",
    });
    const full = new Intl.DateTimeFormat(locale, { dateStyle: "long", timeZone: "UTC" });
    return [
      locale,
      {
        months: Array.from({ length: 12 }, (_, i) => month.format(Date.UTC(2024, i, 1))),
        weekdays:
          locale === "en"
            ? ["Su", "Mo", "Tu", "We", "Th", "Fr", "Sa"]
            : Array.from({ length: 7 }, (_, i) =>
                weekday.format(Date.UTC(2024, 0, 7 + i))
              ),
        full,
      },
    ];
  })
);
function parse(value: string) {
  const date = new Date(0);
  const [year, month, day] = value.split("-").map(Number);
  date.setUTCFullYear(year, month - 1, day);
  return date;
}
function iso(date: Date) {
  return `${String(date.getUTCFullYear()).padStart(4, "0")}-${String(date.getUTCMonth() + 1).padStart(2, "0")}-${String(date.getUTCDate()).padStart(2, "0")}`;
}
function today() {
  const now = new Date();
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}-${String(now.getDate()).padStart(2, "0")}`;
}

export function DatePickerCalendar({
  value,
  locale = "en",
  min = "0001-01-01",
  max = "9999-12-31",
  onChange,
  onClose,
}: {
  value: string;
  locale?: "en" | "id";
  min?: string;
  max?: string;
  onChange: (value: string) => void;
  onClose: () => void;
}) {
  const { months, weekdays, full } = calendarNames[locale];
  const labels = calendarCopy[locale];
  const valid = (date: string) => date >= min && date <= max;
  const initial =
    value && valid(value) ? value : today() < min ? min : today() > max ? max : today();
  const [focused, setFocused] = useState(initial);
  const [view, setView] = useState(initial.slice(0, 7));
  const grid = useRef<HTMLDivElement>(null);
  const first = parse(`${view}-01`);
  const year = first.getUTCFullYear(),
    month = first.getUTCMonth();
  const minYear = Math.max(1, Number(min.slice(0, 4)) || 1);
  const maxYear = Math.min(9999, Number(max.slice(0, 4)) || 9999);
  const [yearDraft, setYearDraft] = useState(String(year));
  const last = new Date(first);
  last.setUTCMonth(month + 1, 0);
  const days = last.getUTCDate();
  useEffect(() => {
    setYearDraft(String(year));
  }, [year]);
  useEffect(() => {
    grid.current?.querySelector<HTMLButtonElement>(`[data-date="${focused}"]`)?.focus();
  }, [focused, view]);
  function applyYear(nextYear: number) {
    const clamped = Math.min(maxYear, Math.max(minYear, nextYear));
    const next = `${String(clamped).padStart(4, "0")}-${String(month + 1).padStart(2, "0")}-01`;
    const bounded = next < min ? min : next > max ? max : next;
    setView(bounded.slice(0, 7));
    setFocused(bounded);
    setYearDraft(String(Number(bounded.slice(0, 4))));
  }
  function moveMonth(delta: number) {
    const next = new Date(first);
    next.setUTCMonth(month + delta);
    if (next.getUTCFullYear() < 1 || next.getUTCFullYear() > 9999) return;
    const end = new Date(next);
    end.setUTCMonth(end.getUTCMonth() + 1, 0);
    if (iso(end) < min || iso(next) > max) return;
    const date = iso(next) < min ? min : iso(next);
    setView(date.slice(0, 7));
    setFocused(date);
  }
  return (
    <>
      <div className={styles.calendarHeading}>
        <button
          type="button"
          aria-label={labels.previous}
          disabled={`${view}-01` <= min}
          onClick={() => moveMonth(-1)}
        >
          <ChevronLeft size={16} />
        </button>
        <div className={styles.monthControls}>
          <CustomSelect
            variant="basic"
            className={styles.monthSelect}
            ariaLabel={labels.month}
            value={String(month)}
            onChange={(val) => {
              const next = `${year.toString().padStart(4, "0")}-${String(Number(val) + 1).padStart(2, "0")}-01`;
              setView(next.slice(0, 7));
              setFocused(next < min ? min : next > max ? max : next);
            }}
            options={months.map((name, index) => ({
              value: String(index),
              label: name,
              disabled:
                `${year.toString().padStart(4, "0")}-${String(index + 1).padStart(2, "0")}` <
                  min.slice(0, 7) ||
                `${year.toString().padStart(4, "0")}-${String(index + 1).padStart(2, "0")}` >
                  max.slice(0, 7),
            }))}
          />
          <TextField
            variant="basic"
            mono
            type="text"
            inputMode="numeric"
            maxLength={4}
            fieldClassName={styles.yearField}
            className={styles.yearInput}
            aria-label={labels.year}
            value={yearDraft}
            onChange={(event) => {
              const cleaned = event.target.value.replace(/\D/g, "").slice(0, 4);
              setYearDraft(cleaned);
              if (cleaned.length === 4) {
                const parsed = Number(cleaned);
                if (parsed >= minYear && parsed <= maxYear) {
                  applyYear(parsed);
                }
              }
            }}
            onBlur={() => {
              const parsed = Number(yearDraft);
              if (!yearDraft || !Number.isInteger(parsed) || parsed < 1) {
                setYearDraft(String(year));
                return;
              }
              applyYear(parsed);
            }}
            onKeyDown={(event) => {
              if (event.key === "Enter") {
                if (event.nativeEvent.isComposing || event.keyCode === 229) return;
                event.currentTarget.blur();
              } else if (event.key === "Escape") {
                event.stopPropagation();
                setYearDraft(String(year));
                event.currentTarget.blur();
              } else if (event.key === "ArrowUp") {
                event.preventDefault();
                applyYear((Number(yearDraft) || year) + 1);
              } else if (event.key === "ArrowDown") {
                event.preventDefault();
                applyYear((Number(yearDraft) || year) - 1);
              }
            }}
          />
        </div>
        <button
          type="button"
          aria-label={labels.next}
          disabled={iso(last) >= max}
          onClick={() => moveMonth(1)}
        >
          <ChevronRight size={16} />
        </button>
      </div>
      <div className={styles.weekdays} aria-hidden="true">
        {weekdays.map((day) => (
          <span key={day}>{day}</span>
        ))}
      </div>
      <div
        className={styles.calendarGrid}
        ref={grid}
        role="group"
        aria-label={`${months[month]} ${year}`}
      >
        {Array.from({ length: first.getUTCDay() }, (_, index) => (
          <span key={`empty-${index}`} />
        ))}
        {Array.from({ length: days }, (_, index) => {
          const day = index + 1,
            date = `${view}-${String(day).padStart(2, "0")}`;
          return (
            <button
              type="button"
              key={date}
              data-date={date}
              data-selected={date === value}
              data-today={date === today()}
              aria-label={full.format(parse(date))}
              aria-pressed={date === value}
              aria-current={date === today() ? "date" : undefined}
              disabled={!valid(date)}
              tabIndex={date === focused ? 0 : -1}
              onClick={() => {
                onChange(date);
                onClose();
              }}
              onKeyDown={(event) => {
                const offsets: Record<string, number> = {
                  ArrowLeft: -1,
                  ArrowRight: 1,
                  ArrowUp: -7,
                  ArrowDown: 7,
                  Home: -parse(date).getUTCDay(),
                  End: 6 - parse(date).getUTCDay(),
                };
                if (event.key === "PageUp" || event.key === "PageDown") {
                  event.preventDefault();
                  moveMonth(event.key === "PageUp" ? -1 : 1);
                  return;
                }
                if (!(event.key in offsets)) return;
                event.preventDefault();
                const next = parse(date);
                next.setUTCDate(day + offsets[event.key]);
                const nextDate = iso(next);
                if (valid(nextDate)) {
                  setFocused(nextDate);
                  setView(nextDate.slice(0, 7));
                }
              }}
            >
              {day}
            </button>
          );
        })}
      </div>
      <div className={styles.calendarFooter}>
        <button
          type="button"
          disabled={!value}
          onClick={() => {
            onChange("");
            onClose();
          }}
        >
          {labels.clear}
        </button>
        <button
          type="button"
          disabled={!valid(today())}
          onClick={() => {
            onChange(today());
            onClose();
          }}
        >
          {labels.today}
        </button>
      </div>
    </>
  );
}
