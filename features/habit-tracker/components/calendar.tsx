"use client";

import { useMemo, useState } from "react";
import { ActionButton } from "@/components/ui/action-button";
import { CustomSelect } from "@/components/ui/custom-select";
import { SegmentedTabs } from "@/components/ui/segmented-tabs";
import { useI18n } from "@/lib/i18n/context";
import shared from "@/styles/shared/toolkit.module.css";
import { categoryLabel, percentLabel, statusLabel, type Translate } from "../lib/labels";
import {
  dayKey,
  displayDate,
  firstDay,
  monthStart,
  ordinal,
  weekday,
  weekStart,
} from "../lib/dates";
import {
  dailySummary,
  flexible,
  measured,
  periodProgress,
  planOn,
  statusOn,
  success,
  type Status,
} from "../lib/engine";
import type { Habit, Workspace } from "../lib/model";
import { DateNav, type RecordChange } from "./today";
import styles from "../styles.module.css";

export const symbols: Record<Status, string> = {
  done: "✓",
  exceeded: "+",
  partial: "◐",
  pending: "·",
  missed: "–",
  skipped: "/",
  rest: "·",
  future: "",
};

function calendarSummary(data: Workspace, habits: Habit[], date: string, today: string) {
  return dailySummary(habits, data, date, today, { includeFlexibleCheckIns: true });
}

function dayState(summary: ReturnType<typeof dailySummary>, future: boolean): Status {
  if (future) return "future";
  return summary.rate === 1
    ? summary.exceeded
      ? "exceeded"
      : "done"
    : summary.completed || summary.partial
      ? "partial"
      : summary.missed
        ? "missed"
        : summary.scheduled
          ? "pending"
          : summary.skipped
            ? "skipped"
            : "rest";
}

export function Annual({
  data,
  habits,
  year,
  today,
  t,
  onOpen,
}: {
  data: Workspace;
  habits: Habit[];
  year: number;
  today: string;
  t: Translate;
  onOpen: (day: string) => void;
}) {
  const { t: i18n } = useI18n();
  const dict = i18n.habitTracker;
  const months = useMemo(
    () =>
      Array.from({ length: 12 }, (_, i) => {
        const start = ordinal(
          String(year) + "-" + String(i + 1).padStart(2, "0") + "-01"
        );
        return {
          start,
          days: Array.from({ length: monthStart(start, 1) - start }, (_, d) => {
            const date = dayKey(start + d);
            return {
              date,
              state: dayState(calendarSummary(data, habits, date, today), date > today),
            };
          }),
        };
      }),
    [data, habits, today, year]
  );
  return (
    <div className={styles.annual}>
      {months.map(({ start, days }) => (
        <section key={start}>
          <h3>{displayDate(dayKey(start), t("en", "id"), { month: "short" })}</h3>
          <div className={styles.pixels}>
            {days.map(({ date, state }) => {
              const label =
                displayDate(date, t("en", "id"), { dateStyle: "medium" }) +
                " · " +
                statusLabel(state, dict);
              return (
                <button
                  type="button"
                  key={date}
                  title={label}
                  aria-label={label}
                  disabled={date > today || date < firstDay}
                  data-status={state}
                  onClick={() => onOpen(date)}
                >
                  {symbols[state]}
                </button>
              );
            })}
          </div>
        </section>
      ))}
    </div>
  );
}

export default function Calendar({
  data,
  date,
  today,
  t,
  onDate,
  onOpen,
  onRecord,
  initialHabit = "",
}: {
  data: Workspace;
  date: string;
  today: string;
  t: Translate;
  onDate: (date: string) => void;
  onOpen: (date: string) => void;
  onRecord: RecordChange;
  initialHabit?: string;
}) {
  const { t: i18n } = useI18n();
  const dict = i18n.habitTracker;
  const [mode, setMode] = useState<"week" | "month" | "year">(
    initialHabit ? "year" : "week"
  );
  const [habit, setHabit] = useState(initialHabit);
  const [category, setCategory] = useState("");
  const [year, setYear] = useState(Number(date.slice(0, 4)));
  const [exportError, setExportError] = useState(false);
  const habits = useMemo(
    () =>
      data.habits.filter(
        (h) => (!habit || h.id === habit) && (!category || h.category === category)
      ),
    [data.habits, habit, category]
  );
  const from = weekStart(ordinal(date), data.prefs.weekStart);
  const week = Array.from({ length: 7 }, (_, i) => dayKey(from + i));
  const month = monthStart(ordinal(date));
  const days = Array.from({ length: monthStart(month, 1) - month }, (_, i) =>
    dayKey(month + i)
  );
  const categories = [...new Set(data.habits.map((h) => h.category).filter(Boolean))];
  async function exportYear() {
    const { exportAnnual } = await import("../lib/exports");
    await exportAnnual(
      year,
      (day) => dayState(calendarSummary(data, habits, day, today), day > today),
      t,
      dict
    );
  }
  return (
    <div className={styles.main}>
      <div className={styles.heading}>
        <h2>{t("Tracking calendar", "Kalender pencatatan")}</h2>
        <SegmentedTabs
          size="sm"
          value={mode}
          onChange={setMode}
          ariaLabel={t("Calendar view", "Tampilan kalender")}
          options={[
            { value: "week", label: t("Week", "Minggu") },
            { value: "month", label: t("Month", "Bulan") },
            { value: "year", label: t("Year", "Tahun") },
          ]}
        />
      </div>
      <div className={styles.actions}>
        <CustomSelect
          label={t("Habit", "Kebiasaan")}
          value={habit}
          onChange={setHabit}
          options={[
            { value: "", label: t("All habits", "Semua kebiasaan") },
            ...data.habits.map((h) => ({ value: h.id, label: h.name })),
          ]}
        />
        <CustomSelect
          label={t("Category", "Kategori")}
          value={category}
          onChange={setCategory}
          options={[
            { value: "", label: t("All categories", "Semua kategori") },
            ...categories.map((value) => ({ value, label: categoryLabel(value, dict) })),
          ]}
        />
      </div>
      {mode !== "year" && (
        <DateNav
          date={date}
          today={today}
          t={t}
          onDate={onDate}
          step={mode === "week" ? 7 : 1}
        />
      )}
      {mode === "week" && (
        <div
          className={styles.matrixScroll}
          tabIndex={0}
          aria-label={t("Weekly habit matrix", "Matriks kebiasaan mingguan")}
        >
          <table className={styles.matrix}>
            <thead>
              <tr>
                <th scope="col">{t("Habit", "Kebiasaan")}</th>
                {week.map((day) => (
                  <th scope="col" key={day}>
                    <button
                      type="button"
                      className={styles.textButton}
                      disabled={day > today || day < firstDay}
                      onClick={() => onOpen(day)}
                    >
                      {displayDate(day, t("en", "id"), {
                        weekday: "short",
                        day: "numeric",
                      })}
                    </button>
                  </th>
                ))}
                <th scope="col">{t("Progress", "Progres")}</th>
              </tr>
            </thead>
            <tbody>
              {habits.map((h) => {
                const records = data.records[h.id] ?? {};
                const statuses = week.map((day) =>
                  statusOn(h, records, day, today, data.vacations)
                );
                const plan = planOn(h, date);
                const period =
                  plan && flexible(plan)
                    ? periodProgress(
                        h,
                        records,
                        plan,
                        ordinal(date),
                        today,
                        data.vacations
                      )
                    : null;
                const completed = statuses.filter(success).length;
                const denominator = statuses.filter(
                  (s, i) =>
                    s !== "rest" &&
                    s !== "future" &&
                    s !== "skipped" &&
                    !(week[i] === today && (s === "pending" || s === "partial"))
                ).length;
                return (
                  <tr key={h.id}>
                    <th scope="row">{h.name}</th>
                    {week.map((day, i) => {
                      const status = statuses[i];
                      const plan = planOn(h, day);
                      const label = h.name + " · " + day + " · " + statusLabel(status, dict);
                      return (
                        <td key={day}>
                          <button
                            type="button"
                            title={label}
                            aria-label={label}
                            className={styles.cell}
                            data-status={status}
                            disabled={status === "rest" || status === "future"}
                            onClick={() =>
                              plan && measured(plan.metric)
                                ? onOpen(day)
                                : onRecord(
                                    h,
                                    day,
                                    success(status) ? null : { status: "done" }
                                  )
                            }
                          >
                            {records[day]?.status === "value"
                              ? records[day].value
                              : symbols[status]}
                          </button>
                        </td>
                      );
                    })}
                    <td>
                      {period
                        ? period.count + " / " + period.target
                        : denominator
                          ? completed + " / " + denominator
                          : "—"}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
          {!habits.length && (
            <p className={shared.hint}>
              {t("No habits match these filters.", "Tidak ada kebiasaan yang cocok.")}
            </p>
          )}
        </div>
      )}
      {mode === "month" && (
        <section className={shared.panel}>
          <div className={styles.heading}>
            <h2>
              {displayDate(dayKey(month), t("en", "id"), {
                month: "long",
                year: "numeric",
              })}
            </h2>
            <div className={styles.actions}>
              <ActionButton
                disabled={dayKey(month) <= firstDay}
                onClick={() => onDate(dayKey(monthStart(month, -1)))}
              >
                {t("Previous month", "Bulan sebelumnya")}
              </ActionButton>
              <ActionButton
                disabled={dayKey(monthStart(month, 1)) > today}
                onClick={() => onDate(dayKey(monthStart(month, 1)))}
              >
                {t("Next month", "Bulan berikutnya")}
              </ActionButton>
            </div>
          </div>
          <div className={styles.month}>
            {week.map((day) => (
              <strong key={day}>
                {displayDate(day, t("en", "id"), { weekday: "short" })}
              </strong>
            ))}
            {Array.from(
              { length: (weekday(month) - data.prefs.weekStart + 7) % 7 },
              (_, i) => (
                <span key={"empty" + i} />
              )
            )}
            {days.map((day) => {
              const summary = calendarSummary(data, habits, day, today);
              const status = dayState(summary, day > today);
              return (
                <button
                  className={styles.cell}
                  key={day}
                  type="button"
                  title={day + " · " + statusLabel(status, dict)}
                  aria-label={
                    day +
                    " · " +
                    statusLabel(status, dict) +
                    " · " +
                    percentLabel(summary.rate)
                  }
                  data-status={status}
                  disabled={day > today}
                  onClick={() => onOpen(day)}
                >
                  <strong>{Number(day.slice(-2))}</strong>
                  <span>
                    {summary.scheduled
                      ? summary.completed +
                        "/" +
                        summary.scheduled +
                        " · " +
                        percentLabel(summary.rate)
                      : symbols[status]}
                  </span>
                </button>
              );
            })}
          </div>
        </section>
      )}
      {mode === "year" && (
        <section className={shared.panel}>
          <div className={styles.heading}>
            <h2>
              {t("Year in Pixels", "Setahun dalam Piksel")} · {year}
            </h2>
            <div className={styles.actions}>
              <ActionButton disabled={year <= 2000} onClick={() => setYear(year - 1)}>
                {t("Previous year", "Tahun sebelumnya")}
              </ActionButton>
              <ActionButton
                disabled={year >= Number(today.slice(0, 4))}
                onClick={() => setYear(year + 1)}
              >
                {t("Next year", "Tahun berikutnya")}
              </ActionButton>
              <ActionButton
                onClick={() => void exportYear().catch(() => setExportError(true))}
              >
                {t("Download PNG", "Unduh PNG")}
              </ActionButton>
            </div>
          </div>
          <Annual
            data={data}
            habits={habits}
            year={year}
            today={today}
            t={t}
            onOpen={onOpen}
          />
        </section>
      )}
      {exportError && (
        <p role="alert">
          {t("Could not export the image.", "Gambar tidak bisa diekspor.")}
        </p>
      )}
      <ul className={styles.legend}>
        {(Object.keys(symbols) as Status[]).map((state) => (
          <li key={state}>
            <span data-status={state}>{symbols[state] || "○"}</span>
            {statusLabel(state, dict)}
          </li>
        ))}
      </ul>
    </div>
  );
}
