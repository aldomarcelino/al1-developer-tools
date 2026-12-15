"use client";

import { useEffect, useId, useMemo, useRef, useState } from "react";
import { ChevronLeft, ChevronRight, Download, LayoutGrid } from "lucide-react";
import { Alert } from "@/components/ui/alert";
import { ActionButton } from "@/components/ui/action-button";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { CustomSelect } from "@/components/ui/custom-select";
import { SegmentedTabs } from "@/components/ui/segmented-tabs";
import { TextField } from "@/components/ui/text-field";
import { useI18n } from "@/lib/i18n/context";
import shared from "@/styles/shared/toolkit.module.css";
import {
  categoryLabel,
  habitIcons,
  percentLabel,
  progressFillProps,
  statusLabel,
  type HabitMessages,
} from "../lib/labels";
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
import type { Habit, Plan, Workspace } from "../lib/model";
import { playCheckSound } from "../lib/sound";
import { type RecordChange } from "./today";
import styles from "../styles.module.css";

type CalendarMode = "month" | "year";
const calendarModes = new Set<CalendarMode>(["month", "year"]);

function parseCalendarMode(value: string | null): CalendarMode | null {
  if (value === "week") return "month";
  return value && calendarModes.has(value as CalendarMode)
    ? (value as CalendarMode)
    : null;
}

function parseGroupedParam(value: string | null): boolean {
  return value === "1" || value === "true";
}

export const symbols: Record<Status, string> = {
  done: "✓",
  exceeded: "+",
  partial: "◐",
  progressed: "◇",
  pending: "·",
  missed: "–",
  skipped: "/",
  rest: "·",
  future: "",
};

function calendarSummary(data: Workspace, habits: Habit[], date: string, today: string) {
  return dailySummary(habits, data, date, today, { includeFlexibleCheckIns: true });
}

function dayState(
  summary: ReturnType<typeof dailySummary>,
  date: string,
  today: string
): Status {
  if (date > today) return "future";
  return summary.rate === 1
    ? summary.exceeded
      ? "exceeded"
      : "done"
    : summary.completed || summary.partial
      ? date < today
        ? "progressed"
        : "partial"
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
  t: HabitMessages;
  onOpen: (day: string) => void;
}) {
  const { locale } = useI18n();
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
            const summary = calendarSummary(data, habits, date, today);
            return {
              date,
              state: dayState(summary, date, today),
              rate: summary.rate,
            };
          }),
        };
      }),
    [data, habits, today, year]
  );
  return (
    <div className={styles.annual}>
      {months.map(({ start, days }) => (
        <section key={start} className={styles.annualMonthCard}>
          <h3>{displayDate(dayKey(start), locale, { month: "short" })}</h3>
          <div className={styles.pixels}>
            {days.map(({ date, state, rate }) => {
              const label =
                displayDate(date, locale, { dateStyle: "medium" }) +
                " · " +
                statusLabel(state, t) +
                (state === "progressed" && rate !== null
                  ? " · " + percentLabel(rate)
                  : "");
              return (
                <ActionButton
                  type="button"
                  key={date}
                  title={label}
                  aria-label={label}
                  disabled={date > today || date < firstDay}
                  data-status={state}
                  data-today={date === today || undefined}
                  {...(state === "progressed" ? progressFillProps(rate) : {})}
                  onClick={() => onOpen(date)}
                >
                  {symbols[state]}
                </ActionButton>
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
  onNotify,
  initialHabit = "",
}: {
  data: Workspace;
  date: string;
  today: string;
  t: HabitMessages;
  onDate: (date: string) => void;
  onOpen: (date: string) => void;
  onRecord: RecordChange;
  onNotify: (message: string) => void;
  initialHabit?: string;
}) {
  const { locale } = useI18n();
  const matrixHintId = useId();
  const matrixScrollRef = useRef<HTMLDivElement>(null);
  const todayColRef = useRef<HTMLButtonElement>(null);
  const [mode, setMode] = useState<CalendarMode>(() => {
    if (initialHabit) return "year";
    if (typeof window !== "undefined") {
      return (
        parseCalendarMode(new URLSearchParams(window.location.search).get("view")) ??
        "month"
      );
    }
    return "month";
  });
  const [grouped, setGrouped] = useState<boolean>(() => {
    if (initialHabit || typeof window === "undefined") return false;
    return parseGroupedParam(new URLSearchParams(window.location.search).get("grouped"));
  });
  const changeMode = (next: CalendarMode) => {
    setMode(next);
    if (typeof window === "undefined") return;
    const url = new URL(window.location.href);
    url.searchParams.set("view", next);
    if (next !== "month") url.searchParams.delete("grouped");
    if (url.href !== window.location.href) {
      window.history.replaceState(null, "", url);
    }
  };
  const changeGrouped = (next: boolean) => {
    setGrouped(next);
    if (typeof window === "undefined") return;
    const url = new URL(window.location.href);
    if (next) url.searchParams.set("grouped", "1");
    else url.searchParams.delete("grouped");
    if (url.href !== window.location.href) {
      window.history.replaceState(null, "", url);
    }
  };
  const [habit, setHabit] = useState(initialHabit);
  const [category, setCategory] = useState("");
  const [year, setYear] = useState(Number(date.slice(0, 4)));
  const [exportError, setExportError] = useState(false);
  const [quickCell, setQuickCell] = useState<{
    habit: Habit;
    day: string;
    plan: Plan;
  } | null>(null);
  const [quickValue, setQuickValue] = useState("");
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
  const days = useMemo(
    () =>
      Array.from({ length: monthStart(month, 1) - month }, (_, i) => dayKey(month + i)),
    [month]
  );
  const monthWeeks = useMemo(() => {
    const groups: { start: number; days: string[] }[] = [];
    for (const day of days) {
      const wStart = weekStart(ordinal(day), data.prefs.weekStart);
      const last = groups[groups.length - 1];
      if (last && last.start === wStart) {
        last.days.push(day);
      } else {
        groups.push({ start: wStart, days: [day] });
      }
    }
    return groups;
  }, [days, data.prefs.weekStart]);
  const weekIndexByDay = useMemo(() => {
    const map = new Map<string, number>();
    monthWeeks.forEach((group, wi) => {
      for (const day of group.days) map.set(day, wi);
    });
    return map;
  }, [monthWeeks]);
  const weekBoundaryDays = useMemo(
    () => new Set(monthWeeks.slice(1).map((group) => group.days[0])),
    [monthWeeks]
  );
  useEffect(() => {
    if (mode !== "month" || grouped) return;
    const container = matrixScrollRef.current;
    const todayBtn = todayColRef.current;
    if (!container || !todayBtn) return;
    const targetLeft =
      todayBtn.offsetLeft - container.clientWidth / 2 + todayBtn.offsetWidth / 2;
    container.scrollLeft = Math.max(0, targetLeft);
  }, [mode, grouped, month, habits.length]);
  const categories = [...new Set(data.habits.map((h) => h.category).filter(Boolean))];
  async function exportYear() {
    const { exportAnnual } = await import("../lib/exports");
    await exportAnnual(
      year,
      (day) => {
        const summary = calendarSummary(data, habits, day, today);
        return {
          state: dayState(summary, day, today),
          rate: summary.rate,
        };
      },
      locale,
      t
    );
  }
  return (
    <div className={styles.main}>
      <div className={styles.calendarToolbar}>
        <h2>{t.trackingCalendar}</h2>
        <div className={styles.calendarToolbarActions}>
          <CustomSelect
            variant="compact"
            ariaLabel={t.habit}
            value={habit}
            onChange={setHabit}
            options={[
              { value: "", label: t.allHabits },
              ...data.habits.map((h) => ({ value: h.id, label: h.name })),
            ]}
          />
          {categories.length > 0 && (
            <CustomSelect
              variant="compact"
              ariaLabel={t.category}
              value={category}
              onChange={setCategory}
              options={[
                { value: "", label: t.allCategories },
                ...categories.map((value) => ({ value, label: categoryLabel(value, t) })),
              ]}
            />
          )}
          {mode === "month" && (
            <ActionButton
              size="sm"
              aria-pressed={grouped}
              data-active={grouped || undefined}
              onClick={() => changeGrouped(!grouped)}
            >
              <LayoutGrid size={15} aria-hidden="true" />
              {t.grouped}
            </ActionButton>
          )}
          <SegmentedTabs
            size="sm"
            value={mode}
            onChange={changeMode}
            ariaLabel={t.calendarView}
            options={[
              { value: "month", label: t.month },
              { value: "year", label: t.year },
            ]}
          />
        </div>
      </div>

      {mode === "month" && (
        <section className={`${shared.panel} ${styles.sectionStack}`}>
          <div className={styles.heading}>
            <h2>
              {displayDate(dayKey(month), locale, {
                month: "long",
                year: "numeric",
              })}
            </h2>
            <div className={styles.actions}>
              <ActionButton
                iconOnly
                title={t.previousMonth}
                aria-label={t.previousMonth}
                disabled={dayKey(month) <= firstDay}
                onClick={() => onDate(dayKey(monthStart(month, -1)))}
              >
                <ChevronLeft size={17} aria-hidden="true" />
              </ActionButton>
              <ActionButton
                size="sm"
                disabled={dayKey(month) === dayKey(monthStart(ordinal(today)))}
                onClick={() => onDate(today)}
              >
                {t.today}
              </ActionButton>
              <ActionButton
                iconOnly
                title={t.nextMonth}
                aria-label={t.nextMonth}
                disabled={dayKey(monthStart(month, 1)) > today}
                onClick={() => onDate(dayKey(monthStart(month, 1)))}
              >
                <ChevronRight size={17} aria-hidden="true" />
              </ActionButton>
            </div>
          </div>

          {grouped ? (
            <div className={styles.month}>
              {week.map((day) => (
                <strong key={day} className={styles.monthWeekday}>
                  {displayDate(day, locale, { weekday: "short" })}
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
                const status = dayState(summary, day, today);
                return (
                  <ActionButton
                    className={styles.cell}
                    key={day}
                    type="button"
                    title={day + " · " + statusLabel(status, t)}
                    aria-label={
                      day +
                      " · " +
                      statusLabel(status, t) +
                      " · " +
                      percentLabel(summary.rate)
                    }
                    data-status={status}
                    data-today={day === today || undefined}
                    {...(status === "progressed" ? progressFillProps(summary.rate) : {})}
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
                  </ActionButton>
                );
              })}
            </div>
          ) : habits.length ? (
            <>
              <p id={matrixHintId} className={`${shared.hint} ${styles.matrixHint}`}>
                {t.swipeToSeeTheWeek}
              </p>
              <div
                ref={matrixScrollRef}
                className={styles.matrixScroll}
                tabIndex={0}
                aria-label={t.monthlyHabitMatrix}
                aria-describedby={matrixHintId}
              >
                <table className={styles.matrix}>
                  <thead>
                    <tr className={styles.matrixWeekRow}>
                      <th rowSpan={2} scope="col">
                        {t.habit}
                      </th>
                      {monthWeeks.map((group, wi) => (
                        <th
                          key={group.start}
                          colSpan={group.days.length}
                          scope="colgroup"
                          className={styles.matrixWeekGroupCell}
                          data-week-start={wi > 0 || undefined}
                          data-week-band={wi % 2}
                        >
                          <span>
                            {t.week} {wi + 1}
                          </span>
                        </th>
                      ))}
                      <th rowSpan={2} scope="col">
                        {t.progress}
                      </th>
                    </tr>
                    <tr>
                      {days.map((day) => {
                        const wi = weekIndexByDay.get(day) ?? 0;
                        const isWeekBoundary = weekBoundaryDays.has(day);
                        return (
                          <th
                            scope="col"
                            key={day}
                            data-today={day === today || undefined}
                            data-week-start={isWeekBoundary || undefined}
                            data-week-band={wi % 2}
                          >
                            <button
                              ref={day === today ? todayColRef : undefined}
                              type="button"
                              className={styles.matrixDayBtn}
                              data-today={day === today || undefined}
                              disabled={day > today || day < firstDay}
                              onClick={() => onOpen(day)}
                            >
                              <span>
                                {displayDate(day, locale, { weekday: "short" })}
                              </span>
                              <strong>{Number(day.slice(-2))}</strong>
                            </button>
                          </th>
                        );
                      })}
                    </tr>
                  </thead>
                  <tbody>
                    {habits.map((h) => {
                      const records = data.records[h.id] ?? {};
                      const statuses = days.map((day) =>
                        statusOn(h, records, day, today, data.vacations)
                      );
                      const plan = planOn(h, dayKey(month)) ?? planOn(h, date);
                      const period =
                        plan && flexible(plan) && plan.schedule.kind === "monthly"
                          ? periodProgress(h, records, plan, month, today, data.vacations)
                          : null;
                      const completed = statuses.filter(success).length;
                      const denominator = statuses.filter(
                        (s, i) =>
                          s !== "rest" &&
                          s !== "future" &&
                          s !== "skipped" &&
                          !(days[i] === today && (s === "pending" || s === "partial"))
                      ).length;
                      const Icon = habitIcons[h.icon];
                      return (
                        <tr key={h.id}>
                          <th scope="row">
                            <span className={styles.matrixHabitName} title={h.name}>
                              <span
                                className={styles.habitIcon}
                                data-color={h.color}
                                aria-hidden="true"
                              >
                                <Icon size={14} />
                              </span>
                              <span>{h.name}</span>
                            </span>
                          </th>
                          {days.map((day, i) => {
                            const status = statuses[i];
                            const dayPlan = planOn(h, day);
                            const cellRate =
                              status === "progressed" &&
                              dayPlan &&
                              "target" in dayPlan.metric &&
                              dayPlan.metric.target > 0 &&
                              records[day]?.value !== undefined
                                ? records[day].value / dayPlan.metric.target
                                : null;
                            const wi = weekIndexByDay.get(day) ?? 0;
                            const isWeekBoundary = weekBoundaryDays.has(day);
                            const label =
                              h.name + " · " + day + " · " + statusLabel(status, t);
                            return (
                              <td
                                key={day}
                                data-today={day === today || undefined}
                                data-week-start={isWeekBoundary || undefined}
                                data-week-band={wi % 2}
                              >
                                <ActionButton
                                  type="button"
                                  title={label}
                                  aria-label={label}
                                  className={styles.cell}
                                  data-status={status}
                                  data-today={day === today || undefined}
                                  {...(status === "progressed"
                                    ? progressFillProps(cellRate)
                                    : {})}
                                  disabled={status === "rest" || status === "future"}
                                  onClick={() => {
                                    if (dayPlan && measured(dayPlan.metric)) {
                                      const existingValue = records[day]?.value;
                                      setQuickValue(
                                        existingValue !== undefined
                                          ? String(existingValue)
                                          : "target" in dayPlan.metric
                                            ? String(dayPlan.metric.target)
                                            : ""
                                      );
                                      setQuickCell({ habit: h, day, plan: dayPlan });
                                    } else {
                                      const willComplete = !success(status);
                                      if (willComplete) playCheckSound();
                                      onRecord(
                                        h,
                                        day,
                                        willComplete ? { status: "done" } : null
                                      );
                                    }
                                  }}
                                >
                                  {records[day]?.status === "value"
                                    ? records[day].value
                                    : symbols[status]}
                                </ActionButton>
                              </td>
                            );
                          })}
                          <td>
                            <span className={styles.matrixProgressBadge}>
                              {period
                                ? period.count + "/" + period.target
                                : denominator
                                  ? completed + "/" + denominator
                                  : "-"}
                            </span>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </>
          ) : (
            <p className={shared.hint}>{t.noHabitsMatchTheseFilters}</p>
          )}
        </section>
      )}

      {mode === "year" && (
        <section className={`${shared.panel} ${styles.sectionStack}`}>
          <div className={styles.heading}>
            <h2>
              {t.yearInPixels} · {year}
            </h2>
            <div className={styles.actions}>
              <ActionButton
                iconOnly
                title={t.previousYear}
                aria-label={t.previousYear}
                disabled={year <= 2000}
                onClick={() => setYear(year - 1)}
              >
                <ChevronLeft size={17} aria-hidden="true" />
              </ActionButton>
              <ActionButton
                iconOnly
                title={t.nextYear}
                aria-label={t.nextYear}
                disabled={year >= Number(today.slice(0, 4))}
                onClick={() => setYear(year + 1)}
              >
                <ChevronRight size={17} aria-hidden="true" />
              </ActionButton>
              <ActionButton
                variant="secondary"
                size="sm"
                onClick={() => {
                  setExportError(false);
                  void exportYear()
                    .then(() => onNotify(t.landing.imageDownloaded))
                    .catch(() => setExportError(true));
                }}
              >
                <Download size={14} aria-hidden="true" />
                {t.downloadPng}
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

      <ConfirmDialog
        open={!!quickCell}
        tone="primary"
        maxWidth={420}
        onClose={() => setQuickCell(null)}
        eyebrow={
          quickCell
            ? displayDate(quickCell.day, locale, { dateStyle: "medium" })
            : undefined
        }
        title={quickCell?.habit.name ?? ""}
        confirmLabel={t.recordValue}
        confirmDisabled={
          !quickValue.trim() ||
          !Number.isFinite(Number(quickValue)) ||
          Number(quickValue) < 0 ||
          Number(quickValue) > 100_000_000
        }
        onConfirm={() => {
          if (!quickCell) return;
          const num = Number(quickValue);
          if (!Number.isFinite(num) || num < 0 || num > 100_000_000) return;
          const targetMetric = quickCell.plan.metric;
          const completed =
            "target" in targetMetric &&
            (targetMetric.kind === "limit"
              ? num <= targetMetric.target
              : num >= targetMetric.target);
          if (completed) playCheckSound();
          onRecord(quickCell.habit, quickCell.day, { status: "value", value: num });
          setQuickCell(null);
        }}
      >
        {quickCell && (
          <div className={styles.sectionStack}>
            <TextField
              variant="basic"
              type="number"
              min={0}
              max={100000000}
              step="any"
              label={
                "unit" in quickCell.plan.metric
                  ? `${t.actualValue} (${quickCell.plan.metric.unit})`
                  : `${t.actualValue} (${t.min})`
              }
              value={quickValue}
              onChange={(e) => setQuickValue(e.target.value)}
              onKeyDown={(e) => {
                if (e.key !== "Enter") return;
                e.preventDefault();
                const num = Number(quickValue);
                if (
                  !quickValue.trim() ||
                  !Number.isFinite(num) ||
                  num < 0 ||
                  num > 100_000_000
                )
                  return;
                const targetMetric = quickCell.plan.metric;
                const completed =
                  "target" in targetMetric &&
                  (targetMetric.kind === "limit"
                    ? num <= targetMetric.target
                    : num >= targetMetric.target);
                if (completed) playCheckSound();
                onRecord(quickCell.habit, quickCell.day, { status: "value", value: num });
                setQuickCell(null);
              }}
            />
            <div className={styles.actions}>
              <ActionButton
                size="sm"
                onClick={() => {
                  onRecord(quickCell.habit, quickCell.day, { status: "skipped" });
                  setQuickCell(null);
                }}
              >
                {t.skip}
              </ActionButton>
              <ActionButton
                size="sm"
                onClick={() => {
                  onRecord(quickCell.habit, quickCell.day, { status: "missed" });
                  setQuickCell(null);
                }}
              >
                {t.markMissed}
              </ActionButton>
              {data.records[quickCell.habit.id]?.[quickCell.day] && (
                <ActionButton
                  size="sm"
                  onClick={() => {
                    onRecord(quickCell.habit, quickCell.day, null, "");
                    setQuickCell(null);
                  }}
                >
                  {t.clearCheckIn}
                </ActionButton>
              )}
              <ActionButton
                size="sm"
                variant="ghost"
                onClick={() => {
                  const targetDay = quickCell.day;
                  setQuickCell(null);
                  onOpen(targetDay);
                }}
              >
                {t.openDay}
              </ActionButton>
            </div>
          </div>
        )}
      </ConfirmDialog>

      {exportError && <Alert variant="error">{t.couldNotExportTheImage}</Alert>}

      <div className={styles.calendarLegendBox}>
        <ul className={styles.legend}>
          {(Object.keys(symbols) as Status[]).map((state) => (
            <li key={state}>
              <span data-status={state}>{symbols[state] || "○"}</span>
              {statusLabel(state, t)}
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
}
