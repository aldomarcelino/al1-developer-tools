"use client";

import { formatMessage } from "@/lib/i18n/format-message";
import { useMemo, useState } from "react";
import { CustomSelect } from "@/components/ui/custom-select";
import { useI18n } from "@/lib/i18n/context";
import shared from "@/styles/shared/toolkit.module.css";
import {
  categoryLabel,
  dayPeriods,
  percentLabel,
  type HabitMessages,
} from "../lib/labels";
import {
  dayKey,
  displayDate,
  monthStart,
  ordinal,
  weekday,
  weekStart,
} from "../lib/dates";
import { flexible, metrics, planOn, statusOn, success } from "../lib/engine";
import type { Workspace } from "../lib/model";
import styles from "../styles.module.css";

const periods = ["7", "30", "90", "month", "year", "all"] as const;
type Range = (typeof periods)[number];

function graphRows(
  data: Workspace,
  today: string,
  start: number,
  end: number,
  ids: Set<string>
) {
  const weekdays = Array.from({ length: 7 }, () => [0, 0]);
  const categories = new Map<string, number[]>();
  const times = new Map<string, number[]>();
  const daily = new Map<number, number[]>();
  function add(map: Map<string, number[]>, key: string, won: boolean) {
    const tuple = map.get(key) ?? [0, 0];
    tuple[0] += Number(won);
    tuple[1]++;
    map.set(key, tuple);
  }
  for (const habit of data.habits) {
    if (!ids.has(habit.id)) continue;
    const records = data.records[habit.id] ?? {};
    for (let day = Math.max(start, ordinal(habit.plans[0].from)); day <= end; day++) {
      const date = dayKey(day),
        plan = planOn(habit, date);
      if (!plan || flexible(plan)) continue;
      const status = statusOn(habit, records, date, today, data.vacations, day);
      const won = success(status);
      if (
        status === "rest" ||
        status === "skipped" ||
        status === "future" ||
        (date === today && !won && status !== "missed")
      )
        continue;
      const index = weekday(day);
      weekdays[index][0] += Number(won);
      weekdays[index][1]++;
      add(categories, habit.category, won);
      add(times, plan.period, won);
      const dayValue = daily.get(day) ?? [0, 0];
      dayValue[0] += Number(won);
      dayValue[1]++;
      daily.set(day, dayValue);
    }
  }
  return { weekdays, categories, times, daily };
}

export function Bars({
  rows,
  t,
}: {
  rows: { label: string; won: number; total: number }[];
  t: HabitMessages;
}) {
  return rows.length ? (
    <ul className={styles.bars}>
      {rows.map((row) => (
        <li key={row.label}>
          <span>{row.label}</span>
          <progress max={row.total || 1} value={row.won} aria-label={row.label} />
          <span>
            {percentLabel(row.total ? row.won / row.total : null)}{" "}
            <small>
              ({row.won}/{row.total})
            </small>
          </span>
        </li>
      ))}
    </ul>
  ) : (
    <p className={shared.hint}>{t.checkInOnScheduledDays}</p>
  );
}

export default function Insights({
  data,
  today,
  t,
  selected = "",
}: {
  data: Workspace;
  today: string;
  t: HabitMessages;
  selected?: string;
}) {
  const { locale } = useI18n();
  const [range, setRange] = useState<Range>("30");
  const [group, setGroup] = useState("week");
  const [category, setCategory] = useState("");
  const end = ordinal(today);
  const first = Math.min(end, ...data.habits.map((h) => ordinal(h.plans[0].from)));
  const start =
    range === "all"
      ? first
      : range === "year"
        ? ordinal(today.slice(0, 4) + "-01-01")
        : range === "month"
          ? monthStart(end)
          : end - Number(range) + 1;
  const habits = useMemo(
    () =>
      data.habits.filter(
        (h) => (!selected || h.id === selected) && (!category || h.category === category)
      ),
    [data.habits, selected, category]
  );
  const rows = useMemo(
    () =>
      habits.map((h) => ({
        habit: h,
        ...metrics(h, data.records[h.id] ?? {}, today, data.vacations, dayKey(start)),
      })),
    [habits, data.records, data.vacations, today, start]
  );
  const graphs = useMemo(
    () => graphRows(data, today, start, end, new Set(habits.map((h) => h.id))),
    [data, today, start, end, habits]
  );
  const possible = rows.reduce((n, r) => n + r.possible, 0);
  const finished = rows.reduce((n, r) => n + r.finished, 0);
  const completed = rows.reduce((n, r) => n + r.completed, 0);
  const best = [...rows]
    .filter((r) => r.possible >= 3)
    .sort((a, b) => b.rate! - a.rate!)[0];
  const attention = [...rows]
    .filter((r) => r.possible >= 3 && r.rate! < 0.6)
    .sort((a, b) => a.rate! - b.rate!)[0];
  const categories = [...new Set(data.habits.map((h) => h.category))];
  const points = new Map<number, { won: number; total: number }>();
  for (const [day, [won, total]] of graphs.daily) {
    const key =
      group === "week"
        ? weekStart(day, data.prefs.weekStart)
        : group === "month"
          ? monthStart(day)
          : group === "quarter"
            ? monthStart(day, -(Number(dayKey(day).slice(5, 7)) - 1) % 3)
            : ordinal(dayKey(day).slice(0, 4) + "-01-01");
    const point = points.get(key) ?? { won: 0, total: 0 };
    points.set(key, { won: point.won + won, total: point.total + total });
  }
  const series = [...points]
    .sort(([a], [b]) => a - b)
    .slice(-70)
    .map(([day, { won, total }]) => ({
      label: displayDate(dayKey(day), locale, {
        month: "short",
        day: "numeric",
        year: "numeric",
      }),
      won,
      total,
    }));
  const timeRows = [...graphs.times]
    .filter(([key, [, total]]) => key !== "anytime" && total >= 3)
    .map(([key, [won, total]]) => ({
      label: dayPeriods(t)[key as keyof ReturnType<typeof dayPeriods>],
      won,
      total,
    }));
  return (
    <div className={styles.main}>
      <div className={styles.heading}>
        <h2>{t.progressInsights}</h2>
        <div className={styles.actions}>
          <CustomSelect
            label={t.dateRange}
            value={range}
            onChange={(value) => setRange(value as Range)}
            options={periods.map((value) => ({
              value,
              label:
                value === "all"
                  ? t.allTime
                  : value === "month"
                    ? t.thisMonth
                    : value === "year"
                      ? t.thisYear
                      : t.lastNumberOfDays.replace("{value}", () => String(value)),
            }))}
          />
          {!selected && (
            <CustomSelect
              label={t.category}
              value={category}
              onChange={setCategory}
              options={[
                { value: "", label: t.allCategories },
                ...categories
                  .filter(Boolean)
                  .map((value) => ({ value, label: categoryLabel(value, t) })),
              ]}
            />
          )}
        </div>
      </div>
      <dl className={styles.statLine}>
        <div>
          <dt>{t.activeHabits}</dt>
          <dd>{habits.filter((h) => planOn(h, today)?.state === "active").length}</dd>
        </div>
        <div>
          <dt>{t.successfulCheckIns}</dt>
          <dd>{completed}</dd>
        </div>
        <div>
          <dt>{t.scheduledCompletion}</dt>
          <dd>{percentLabel(possible ? finished / possible : null)}</dd>
        </div>
        <div>
          <dt>{t.longestStreak}</dt>
          <dd>{Math.max(0, ...rows.map((r) => r.longest))}</dd>
        </div>
      </dl>
      <section className={shared.panel}>
        <div className={styles.heading}>
          <h2>{t.completionTrend}</h2>
          <CustomSelect
            value={group}
            ariaLabel={t.trendInterval}
            onChange={setGroup}
            options={[
              { value: "week", label: t.weekly },
              { value: "month", label: t.monthly },
              { value: "quarter", label: t.quarterly },
              { value: "year", label: t.yearly },
            ]}
          />
        </div>
        {series.length > 1 && (
          <svg
            className={styles.trend}
            viewBox="0 0 420 100"
            role="img"
            aria-label={series
              .map((p) => p.label + " " + percentLabel(p.won / p.total))
              .join(", ")}
          >
            <path
              d="M 10 90 H 410 M 10 50 H 410 M 10 10 H 410"
              fill="none"
              stroke="var(--outline)"
            />
            <polyline
              points={series
                .map(
                  (point, i) =>
                    10 +
                    (400 * i) / (series.length - 1) +
                    "," +
                    (90 - (80 * point.won) / point.total)
                )
                .join(" ")}
              fill="none"
              stroke="var(--ink)"
              strokeWidth="3"
            />
          </svg>
        )}
        <details>
          <summary>{t.trendData}</summary>
          <Bars rows={series} t={t} />
        </details>
        {!series.length && <p className={shared.hint}>{t.thereIsNotEnoughScheduled}</p>}
      </section>
      <div className={styles.analysisGrid}>
        <section className={shared.panel}>
          <h2>{t.habitConsistency}</h2>
          <Bars
            rows={rows
              .filter((r) => r.possible)
              .map((r) => ({ label: r.habit.name, won: r.finished, total: r.possible }))}
            t={t}
          />
        </section>
        <section className={shared.panel}>
          <h2>{t.flexibleGoals}</h2>
          <Bars
            rows={rows
              .filter((r) => r.totalPeriods)
              .map((r) => ({
                label: r.habit.name,
                won: r.achievedPeriods,
                total: r.totalPeriods,
              }))}
            t={t}
          />
        </section>
        <section className={shared.panel}>
          <h2>{t.byWeekday}</h2>
          <Bars
            t={t}
            rows={graphs.weekdays
              .map(([won, total], i) => ({
                label: displayDate(dayKey(ordinal("2026-01-04") + i), locale, {
                  weekday: "long",
                }),
                won,
                total,
              }))
              .filter((r) => r.total)}
          />
        </section>
        <section className={shared.panel}>
          <h2>{t.byCategory}</h2>
          <Bars
            t={t}
            rows={[...graphs.categories].map(([key, [won, total]]) => ({
              label: categoryLabel(key, t) || t.other,
              won,
              total,
            }))}
          />
        </section>
        {timeRows.length >= 2 && (
          <section className={shared.panel}>
            <h2>{t.byTimeOfDay}</h2>
            <Bars rows={timeRows} t={t} />
          </section>
        )}
        <section className={shared.panel}>
          <h2>{t.observations}</h2>
          {best ? (
            <p>
              {best.habit.name} ·{" "}
              {formatMessage(t.scheduledCheckInsCompleted, {
                completed: best.finished,
                scheduled: best.possible,
              })}
            </p>
          ) : (
            <p>{t.moreObservationsAppearAfterAt}</p>
          )}
          {attention && (
            <p>
              {attention.habit.name} · {t.suggestionConsiderASmallerTarget}
            </p>
          )}
        </section>
      </div>
    </div>
  );
}
