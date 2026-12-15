"use client";

import { formatMessage } from "@/lib/i18n/format-message";
import { useId, useMemo, useState } from "react";
import { AlertCircle, CheckCircle2, Flame, ListChecks, TrendingUp } from "lucide-react";
import { Accordion } from "@/components/ui/accordion";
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
  if (!rows.length) {
    return <p className={shared.hint}>{t.checkInOnScheduledDays}</p>;
  }
  return (
    <ul className={styles.bars}>
      {rows.map((row) => {
        const pct = row.total ? Math.round((row.won / row.total) * 100) : 0;
        const tone = pct >= 80 ? "high" : pct >= 50 ? "mid" : "low";
        return (
          <li key={row.label} className={styles.barItem}>
            <div className={styles.barTop}>
              <span className={styles.barLabel}>{row.label}</span>
              <span className={styles.barStat}>
                <strong>{percentLabel(row.total ? row.won / row.total : null)}</strong>{" "}
                <small>
                  ({row.won}/{row.total})
                </small>
              </span>
            </div>
            <div className={styles.barTrack} aria-hidden="true">
              <div
                className={styles.barFill}
                data-tone={tone}
                style={{ width: `${pct}%` }}
              />
            </div>
          </li>
        );
      })}
    </ul>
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
  const chartGradId = useId();
  const [range, setRange] = useState<Range>("30");
  const [group, setGroup] = useState("week");
  const [category, setCategory] = useState("");
  const [hoveredIdx, setHoveredIdx] = useState<number | null>(null);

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
  const activeCount = habits.filter((h) => planOn(h, today)?.state === "active").length;
  const longestStreak = Math.max(0, ...rows.map((r) => r.longest));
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
      shortLabel: displayDate(dayKey(day), locale, {
        month: "short",
        day: "numeric",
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
  const flexibleRows = rows
    .filter((r) => r.totalPeriods)
    .map((r) => ({
      label: r.habit.name,
      won: r.achievedPeriods,
      total: r.totalPeriods,
    }));

  const svgW = 620;
  const svgH = 190;
  const padL = 40;
  const padR = 16;
  const padT = 16;
  const padB = 28;
  const plotW = svgW - padL - padR;
  const plotH = svgH - padT - padB;
  const chartCoords = series.map((pt, i) => {
    const x =
      series.length === 1 ? padL + plotW / 2 : padL + (plotW * i) / (series.length - 1);
    const y = padT + plotH * (1 - pt.won / pt.total);
    return { ...pt, x, y };
  });
  const linePoints = chartCoords.map((p) => `${p.x},${p.y}`).join(" ");
  const areaPath =
    chartCoords.length > 1
      ? `M ${chartCoords[0].x},${padT + plotH} L ${linePoints} L ${chartCoords[chartCoords.length - 1].x},${padT + plotH} Z`
      : "";
  const activePoint = hoveredIdx !== null ? chartCoords[hoveredIdx] : undefined;

  return (
    <div className={styles.main}>
      <div className={styles.insightsHeader}>
        <h2>{t.progressInsights}</h2>
        <div className={styles.filterBar}>
          <CustomSelect
            variant="compact"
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
              variant="compact"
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

      <dl className={styles.insightStatsGrid}>
        <div className={styles.insightStatCard}>
          <dt>
            <ListChecks size={14} aria-hidden="true" />
            {t.activeHabits}
          </dt>
          <dd>{activeCount}</dd>
        </div>
        <div className={styles.insightStatCard}>
          <dt>
            <CheckCircle2 size={14} aria-hidden="true" />
            {t.successfulCheckIns}
          </dt>
          <dd>{completed}</dd>
        </div>
        <div className={styles.insightStatCard} data-accent="lime">
          <dt>
            <TrendingUp size={14} aria-hidden="true" />
            {t.scheduledCompletion}
          </dt>
          <dd>{percentLabel(possible ? finished / possible : null)}</dd>
        </div>
        <div className={styles.insightStatCard}>
          <dt>
            <Flame size={14} aria-hidden="true" />
            {t.longestStreak}
          </dt>
          <dd>{longestStreak}</dd>
        </div>
      </dl>

      <section className={`${shared.panel} ${styles.sectionStack}`}>
        <div className={styles.heading}>
          <div className={styles.trendHeadingMeta}>
            <h2>{t.completionTrend}</h2>
            {activePoint && (
              <span className={styles.trendHoverReadout}>
                {activePoint.label} ·{" "}
                <strong>{percentLabel(activePoint.won / activePoint.total)}</strong> (
                {activePoint.won}/{activePoint.total})
              </span>
            )}
          </div>
          <CustomSelect
            variant="compact"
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

        {chartCoords.length > 0 ? (
          <div className={styles.trendWrap}>
            <svg
              className={styles.trendChart}
              viewBox={`0 0 ${svgW} ${svgH}`}
              role="img"
              aria-label={series
                .map((p) => p.label + " " + percentLabel(p.won / p.total))
                .join(", ")}
            >
              <defs>
                <linearGradient id={chartGradId} x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor="var(--palette-green)" stopOpacity="0.34" />
                  <stop
                    offset="100%"
                    stopColor="var(--palette-green)"
                    stopOpacity="0.02"
                  />
                </linearGradient>
              </defs>

              {[0, 0.5, 1].map((tick) => {
                const y = padT + plotH * (1 - tick);
                return (
                  <g key={tick}>
                    <line
                      x1={padL}
                      y1={y}
                      x2={svgW - padR}
                      y2={y}
                      className={styles.trendGridLine}
                    />
                    <text
                      x={padL - 8}
                      y={y + 4}
                      textAnchor="end"
                      className={styles.trendAxisText}
                    >
                      {Math.round(tick * 100)}%
                    </text>
                  </g>
                );
              })}

              {areaPath && <path d={areaPath} fill={`url(#${chartGradId})`} />}

              {chartCoords.length > 1 && (
                <polyline points={linePoints} className={styles.trendLine} />
              )}

              {chartCoords.map((pt, i) => {
                const showLabel =
                  chartCoords.length <= 6 ||
                  i === 0 ||
                  i === chartCoords.length - 1 ||
                  i === Math.floor((chartCoords.length - 1) / 2);
                const isActive = hoveredIdx === i;
                return (
                  <g key={pt.label}>
                    {showLabel && (
                      <text
                        x={pt.x}
                        y={svgH - 6}
                        textAnchor={
                          i === 0 && chartCoords.length > 1
                            ? "start"
                            : i === chartCoords.length - 1 && chartCoords.length > 1
                              ? "end"
                              : "middle"
                        }
                        className={styles.trendAxisText}
                      >
                        {pt.shortLabel}
                      </text>
                    )}
                    <circle
                      cx={pt.x}
                      cy={pt.y}
                      r={isActive ? 6.5 : 4.5}
                      className={styles.trendDot}
                      data-active={isActive || undefined}
                      tabIndex={0}
                      aria-label={`${pt.label}: ${percentLabel(pt.won / pt.total)}`}
                      onMouseEnter={() => setHoveredIdx(i)}
                      onMouseLeave={() => setHoveredIdx(null)}
                      onFocus={() => setHoveredIdx(i)}
                      onBlur={() => setHoveredIdx(null)}
                    />
                  </g>
                );
              })}
            </svg>
          </div>
        ) : (
          <p className={shared.hint}>{t.thereIsNotEnoughScheduled}</p>
        )}

        {series.length > 0 && (
          <Accordion title={t.trendData} className={styles.trendDetailsAccordion}>
            <Bars rows={series} t={t} />
          </Accordion>
        )}
      </section>

      <div className={styles.analysisGrid}>
        <section className={`${shared.panel} ${styles.sectionStack}`}>
          <h2>{t.habitConsistency}</h2>
          <Bars
            rows={rows
              .filter((r) => r.possible)
              .map((r) => ({ label: r.habit.name, won: r.finished, total: r.possible }))}
            t={t}
          />
        </section>

        {flexibleRows.length > 0 && (
          <section className={`${shared.panel} ${styles.sectionStack}`}>
            <h2>{t.flexibleGoals}</h2>
            <Bars rows={flexibleRows} t={t} />
          </section>
        )}

        <section className={`${shared.panel} ${styles.sectionStack}`}>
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

        {!selected && (
          <section className={`${shared.panel} ${styles.sectionStack}`}>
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
        )}

        {timeRows.length >= 2 && (
          <section className={`${shared.panel} ${styles.sectionStack}`}>
            <h2>{t.byTimeOfDay}</h2>
            <Bars rows={timeRows} t={t} />
          </section>
        )}

        <section className={`${shared.panel} ${styles.sectionStack}`}>
          <h2>{t.observations}</h2>
          <div className={styles.observationStack}>
            {best ? (
              <div className={styles.observationCard} data-tone="good">
                <CheckCircle2 size={16} aria-hidden="true" />
                <p>
                  <strong>{best.habit.name}</strong> ·{" "}
                  {formatMessage(t.scheduledCheckInsCompleted, {
                    completed: best.finished,
                    scheduled: best.possible,
                  })}
                </p>
              </div>
            ) : (
              <p className={shared.hint}>{t.moreObservationsAppearAfterAt}</p>
            )}
            {attention && (
              <div className={styles.observationCard} data-tone="warn">
                <AlertCircle size={16} aria-hidden="true" />
                <p>
                  <strong>{attention.habit.name}</strong> ·{" "}
                  {t.suggestionConsiderASmallerTarget}
                </p>
              </div>
            )}
          </div>
        </section>
      </div>
    </div>
  );
}
