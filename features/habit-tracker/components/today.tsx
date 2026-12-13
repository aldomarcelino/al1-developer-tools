"use client";

import { TextAreaField } from "@/components/ui/text-field";
import { formatMessage } from "@/lib/i18n/format-message";
import { useMemo, useRef, useState } from "react";
import { Check, ChevronLeft, ChevronRight, Minus, Plus, Undo2 } from "lucide-react";
import { ActionButton } from "@/components/ui/action-button";
import { DatePicker } from "@/components/ui/date-picker";
import { NumberInput } from "@/components/ui/number-input";
import { useI18n } from "@/lib/i18n/context";
import shared from "@/styles/shared/toolkit.module.css";
import {
  categoryLabel,
  dayPeriods,
  habitIcons,
  percentLabel,
  scheduleLabel,
  statusLabel,
  type HabitMessages,
} from "../lib/labels";
import { dayKey, displayDate, firstDay, ordinal, weekStart } from "../lib/dates";
import {
  dailySummary,
  flexible,
  measured,
  metrics,
  periodProgress,
  planOn,
  statusOn,
  success,
} from "../lib/engine";
import { periods, type CheckIn, type Habit, type Workspace } from "../lib/model";
import styles from "../styles.module.css";

export type RecordChange = (
  habit: Habit,
  date: string,
  patch: Pick<CheckIn, "status" | "value"> | null,
  note?: string
) => void;

export function DateNav({
  date,
  today,
  t,
  onDate,
  step = 1,
}: {
  date: string;
  today: string;
  t: HabitMessages;
  onDate: (date: string) => void;
  step?: number;
}) {
  return (
    <div className={styles.dateNav}>
      <ActionButton
        iconOnly
        title={t.previous}
        disabled={ordinal(date) - step < ordinal(firstDay)}
        onClick={() => onDate(dayKey(ordinal(date) - step))}
      >
        <ChevronLeft size={18} />
      </ActionButton>
      <DatePicker
        label={t.trackingDate}
        min={firstDay}
        max={today}
        value={date}
        onChange={(value) => value && onDate(value)}
      />
      <ActionButton
        iconOnly
        title={t.next}
        disabled={ordinal(date) + step > ordinal(today)}
        onClick={() => onDate(dayKey(ordinal(date) + step))}
      >
        <ChevronRight size={18} />
      </ActionButton>
      <ActionButton disabled={date === today} onClick={() => onDate(today)}>
        {t.today}
      </ActionButton>
    </div>
  );
}

function CheckRow({
  habit,
  data,
  date,
  today,
  t,
  onRecord,
  onHabit,
}: {
  habit: Habit;
  data: Workspace;
  date: string;
  today: string;
  t: HabitMessages;
  onRecord: RecordChange;
  onHabit: (id: string) => void;
}) {
  const records = data.records[habit.id] ?? {};
  const entry = records[date];
  const plan = planOn(habit, date)!;
  const status = statusOn(habit, records, date, today, data.vacations);
  const [open, setOpen] = useState(false);
  const [input, setInput] = useState(entry?.value?.toString() ?? "");
  const [note, setNote] = useState(entry?.note ?? "");
  const Icon = habitIcons[habit.icon];
  const amount = entry?.value ?? 0;
  const unit =
    plan.metric.kind === "duration"
      ? t.min
      : "unit" in plan.metric
        ? plan.metric.unit
        : "";
  const goal = flexible(plan)
    ? periodProgress(habit, records, plan, ordinal(date), today, data.vacations)
    : null;
  function adjust(delta: number) {
    const value = Math.min(
      100_000_000,
      Math.max(0, Math.round((amount + delta) * 1000) / 1000)
    );
    onRecord(habit, date, { status: "value", value });
    setInput(String(value));
  }
  return (
    <li className={styles.checkRow}>
      <div className={styles.rowMain}>
        <span className={styles.habitIcon} data-color={habit.color}>
          <Icon size={19} aria-hidden="true" />
        </span>
        <div className={styles.habitText}>
          <strong>{habit.name}</strong>
          <small>
            {statusLabel(status, t)}
            {measured(plan.metric) &&
              "target" in plan.metric &&
              " · " + (entry?.value ?? "—") + " / " + plan.metric.target + " " + unit}
            {goal &&
              " · " + goal.count + " / " + goal.target + " · " + scheduleLabel(plan, t)}
            {plan.time && " · " + plan.time}
          </small>
        </div>
        {measured(plan.metric) ? (
          <div className={styles.quick}>
            <ActionButton
              iconOnly
              title={t.decrease + " " + habit.name}
              disabled={amount === 0}
              onClick={() => adjust(-1)}
            >
              <Minus size={17} />
            </ActionButton>
            <ActionButton
              iconOnly
              title={t.increase + " " + habit.name}
              onClick={() => adjust(1)}
            >
              <Plus size={17} />
            </ActionButton>
          </div>
        ) : (
          <ActionButton
            variant={success(status) ? "secondary" : "primary"}
            iconOnly
            title={(success(status) ? t.undo : t.complete) + " " + habit.name}
            aria-pressed={success(status)}
            onClick={() =>
              onRecord(habit, date, success(status) ? null : { status: "done" })
            }
          >
            {success(status) ? <Undo2 size={18} /> : <Check size={18} />}
          </ActionButton>
        )}
        <ActionButton
          aria-expanded={open}
          onClick={() => {
            if (!open) {
              setNote(entry?.note ?? "");
              setInput(entry?.value?.toString() ?? "");
            }
            setOpen(!open);
          }}
        >
          {t.log}
        </ActionButton>
      </div>
      {open && (
        <div className={styles.rowDetail}>
          {habit.cue && <p className={shared.hint}>{habit.cue}</p>}
          {entry?.status === "lapse" && (
            <p className={shared.hint}>{t.lapseRecordedYourEarlierProgress}</p>
          )}
          {measured(plan.metric) && (
            <div className={styles.actions}>
              <label className={shared.field}>
                {t.actualValue} {unit}
                <NumberInput
                  min={0}
                  max={100000000}
                  step="any"
                  value={input}
                  onChange={(e) => setInput(e.target.value)}
                />
              </label>
              <ActionButton
                disabled={
                  !input.trim() ||
                  !Number.isFinite(Number(input)) ||
                  Number(input) < 0 ||
                  Number(input) > 100000000
                }
                onClick={() =>
                  onRecord(habit, date, { status: "value", value: Number(input) }, note)
                }
              >
                {t.recordValue}
              </ActionButton>
            </div>
          )}
          <TextAreaField
            rows={2}
            maxLength={500}
            value={note}
            onChange={(e) => setNote(e.target.value)}
            label={t.checkInNote}
            fieldClassName={shared.field}
          />
          <div className={styles.actions}>
            <ActionButton
              onClick={() => onRecord(habit, date, entry ?? { status: "note" }, note)}
            >
              {t.saveNote}
            </ActionButton>
            <ActionButton
              onClick={() => onRecord(habit, date, { status: "skipped" }, note)}
            >
              {t.skip}
            </ActionButton>
            <ActionButton
              onClick={() =>
                onRecord(
                  habit,
                  date,
                  { status: plan.metric.kind === "avoidance" ? "lapse" : "missed" },
                  note
                )
              }
            >
              {plan.metric.kind === "avoidance" ? t.recordLapse : t.markMissed}
            </ActionButton>
            {entry && (
              <ActionButton
                onClick={() => {
                  onRecord(habit, date, null, "");
                  setNote("");
                  setInput("");
                }}
              >
                {t.clearCheckIn}
              </ActionButton>
            )}
            <ActionButton variant="ghost" onClick={() => onHabit(habit.id)}>
              {t.habitDetails}
            </ActionButton>
          </div>
        </div>
      )}
    </li>
  );
}

export default function Today({
  data,
  date,
  today,
  t,
  onDate,
  onAdd,
  onCalendar,
  onRecord,
  onHabit,
}: {
  data: Workspace;
  date: string;
  today: string;
  t: HabitMessages;
  onDate: (date: string) => void;
  onAdd: () => void;
  onCalendar: () => void;
  onRecord: RecordChange;
  onHabit: (id: string) => void;
}) {
  const { locale } = useI18n();
  const summary = dailySummary(data.habits, data, date, today);
  const groupNames = dayPeriods(t);
  const groups = new Map<string, Habit[]>();
  for (const habit of data.habits) {
    const status = statusOn(
      habit,
      data.records[habit.id] ?? {},
      date,
      today,
      data.vacations
    );
    if (status === "rest" || status === "future") continue;
    const plan = planOn(habit, date)!;
    const group =
      data.prefs.grouping === "category"
        ? categoryLabel(habit.category, t)
        : data.prefs.grouping === "routine"
          ? habit.routine
          : data.prefs.grouping === "time"
            ? plan.period
            : "";
    const key = group || t.otherHabits;
    groups.set(key, [...(groups.get(key) ?? []), habit]);
  }
  const order =
    data.prefs.grouping === "time"
      ? periods.filter((period) => groups.has(period))
      : [...groups.keys()];
  const start = weekStart(ordinal(date), data.prefs.weekStart);
  const week = Array.from({ length: 7 }, (_, i) => {
    const key = dayKey(start + i);
    return { key, ...dailySummary(data.habits, data, key, today) };
  });
  const latest = useMemo(
    () =>
      data.habits
        .filter((h) => planOn(h, today)?.state === "active")
        .slice(0, 3)
        .map((h) => ({
          habit: h,
          current: metrics(h, data.records[h.id] ?? {}, today, data.vacations).current,
        })),
    [data.habits, data.records, data.vacations, today]
  );
  const touchStart = useRef<{ x: number; y: number } | null>(null);
  return (
    <div className={styles.today}>
      <div className={styles.main}>
        <DateNav date={date} today={today} t={t} onDate={onDate} />
        <section
          className={styles.progress}
          aria-labelledby="habit-daily"
          onTouchStart={(event) => {
            const touch = event.touches[0];
            touchStart.current =
              event.touches.length === 1 ? { x: touch.clientX, y: touch.clientY } : null;
          }}
          onTouchCancel={() => {
            touchStart.current = null;
          }}
          onTouchEnd={(event) => {
            const start = touchStart.current;
            touchStart.current = null;
            const touch = event.changedTouches[0];
            if (!start || !touch) return;
            const delta = touch.clientX - start.x;
            if (
              Math.abs(delta) < 55 ||
              Math.abs(touch.clientY - start.y) > Math.abs(delta) * 0.55
            )
              return;
            const target = dayKey(ordinal(date) + (delta > 0 ? -1 : 1));
            if (target >= firstDay && target <= today) onDate(target);
          }}
        >
          <div>
            <p>{displayDate(date, locale, { dateStyle: "full" })}</p>
            <h2 id="habit-daily">
              {data.prefs.name ? t.hello + data.prefs.name : t.yourCheckIn}
            </h2>
            {data.prefs.intention && <p>{data.prefs.intention}</p>}
            <p>
              {summary.scheduled
                ? formatMessage(t.scheduledHabitsCompleted, {
                    completed: summary.completed,
                    scheduled: summary.scheduled,
                  })
                : summary.skipped
                  ? t.scheduledCheckInsWereSkipped
                  : groups.size
                    ? t.flexibleGoalsAreTrackedOver
                    : t.noCheckInsScheduled}
            </p>
            {summary.scheduled > 0 && (
              <small>
                {t.scheduledHabitsRemaining.replace("{count}", () =>
                  String(summary.scheduled - summary.completed)
                )}
              </small>
            )}
          </div>
          <div
            className={styles.ring}
            style={
              {
                "--progress": String((summary.rate ?? 0) * 100) + "%",
              } as React.CSSProperties
            }
            aria-label={
              summary.rate === null ? t.noScheduledProgress : percentLabel(summary.rate)
            }
          >
            <span>{percentLabel(summary.rate)}</span>
          </div>
        </section>
        {!groups.size && (
          <div className={shared.panel}>
            <p>{data.habits.length ? t.takeARestOrChoose : t.startWithOneHabitYou}</p>
            <ActionButton variant="primary" onClick={onAdd}>
              <Plus size={15} />
              {t.addHabit}
            </ActionButton>
          </div>
        )}
        {order.map((group) => (
          <section className={styles.group} key={group}>
            <h3>
              {groupNames[group as keyof typeof groupNames] ?? group}
              {data.prefs.grouping === "routine" &&
                " · " +
                  (groups.get(group) ?? []).filter((h) =>
                    success(
                      statusOn(h, data.records[h.id] ?? {}, date, today, data.vacations)
                    )
                  ).length +
                  "/" +
                  (groups.get(group)?.length ?? 0)}
            </h3>
            <ul>
              {groups.get(group)?.map((habit) => (
                <CheckRow
                  key={habit.id + date}
                  habit={habit}
                  data={data}
                  date={date}
                  today={today}
                  t={t}
                  onRecord={onRecord}
                  onHabit={onHabit}
                />
              ))}
            </ul>
          </section>
        ))}
      </div>
      <aside className={styles.main}>
        <section className={shared.panel}>
          <div className={styles.heading}>
            <h2>{t.thisWeek}</h2>
            <ActionButton onClick={onCalendar}>{t.calendar}</ActionButton>
          </div>
          <div className={styles.miniWeek}>
            {week.map((cell) => (
              <button
                type="button"
                key={cell.key}
                data-active={cell.key === date}
                disabled={cell.key > today}
                aria-label={
                  displayDate(cell.key, locale, { dateStyle: "full" }) +
                  " · " +
                  percentLabel(cell.rate)
                }
                onClick={() => onDate(cell.key)}
              >
                <span>{displayDate(cell.key, locale, { weekday: "short" })}</span>
                <strong>
                  {cell.scheduled ? cell.completed + "/" + cell.scheduled : "·"}
                </strong>
              </button>
            ))}
          </div>
        </section>
        {latest.length > 0 && (
          <section className={shared.panel}>
            <h2>{t.currentStreaks}</h2>
            <ul className={styles.plainList}>
              {latest.map(({ habit: h, current }) => (
                <li key={h.id}>
                  <button
                    type="button"
                    className={styles.textButton}
                    onClick={() => onHabit(h.id)}
                  >
                    {h.name}
                  </button>
                  <strong>{current}</strong>
                </li>
              ))}
            </ul>
          </section>
        )}
      </aside>
    </div>
  );
}
