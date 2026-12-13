"use client";

import { TextField } from "@/components/ui/text-field";
import { useState, type FormEvent } from "react";
import { ActionButton } from "@/components/ui/action-button";
import { CustomSelect } from "@/components/ui/custom-select";
import { DatePicker } from "@/components/ui/date-picker";
import { NumberInput } from "@/components/ui/number-input";
import { TimePicker } from "@/components/ui/time-picker";
import { useI18n } from "@/lib/i18n/context";
import shared from "@/styles/shared/toolkit.module.css";
import { firstDay, lastDay } from "../lib/dates";
import { categoryLabel, dayPeriods, habitIcons, type HabitMessages } from "../lib/labels";
import {
  categoryIds,
  colors,
  habitSchema,
  icons,
  latestPlan,
  type Habit,
  type Plan,
} from "../lib/model";
import styles from "../styles.module.css";

export function HabitEditor({
  habit,
  today,
  weekStarts,
  t,
  onSave,
  onCancel,
}: {
  habit: Habit;
  today: string;
  weekStarts: number;
  t: HabitMessages;
  onSave: (habit: Habit, plan: Plan) => void;
  onCancel: () => void;
}) {
  const { locale } = useI18n();
  const [fields, setFields] = useState(habit);
  const initial = latestPlan(habit);
  const [plan, setPlan] = useState(initial);
  const [date, setDate] = useState("");
  const [target, setTarget] = useState(
    "target" in initial.metric ? String(initial.metric.target) : "1"
  );
  const [interval, setInterval] = useState(
    initial.schedule.kind === "interval" ? String(initial.schedule.interval) : "2"
  );
  const [times, setTimes] = useState(
    "target" in initial.schedule ? String(initial.schedule.target) : "3"
  );
  const [unit, setUnit] = useState("unit" in initial.metric ? initial.metric.unit : "");
  const [error, setError] = useState("");
  const metric = plan.metric.kind;
  const isFrequency = metric === "frequency";
  const scheduling = plan.schedule.kind;
  const weekdayNames = Array.from({ length: 7 }, (_, i) =>
    new Intl.DateTimeFormat(locale, { weekday: "short", timeZone: "UTC" }).format(
      new Date(Date.UTC(2026, 0, 4 + i))
    )
  );
  function detail<K extends keyof Habit>(key: K, value: Habit[K]) {
    setFields((previous) => ({ ...previous, [key]: value }));
  }
  function schedule(kind: Plan["schedule"]["kind"]): Plan["schedule"] {
    switch (kind) {
      case "daily":
        return { kind };
      case "days":
        return { kind, days: [1, 2, 3, 4, 5] };
      case "dates":
        return { kind, dates: [] };
      case "interval":
        return { kind, interval: 2 };
      case "weekly":
        return { kind, target: 3, weekStart: weekStarts };
      case "monthly":
        return { kind, target: 3 };
    }
  }
  function changeMetric(kind: Plan["metric"]["kind"]) {
    const selected =
      kind === "duration"
        ? ({ kind, target: 20 } as const)
        : kind === "quantity" || kind === "limit"
          ? { kind, target: 1, unit: "" }
          : { kind };
    setPlan((previous) => ({
      ...previous,
      metric: selected,
      schedule:
        kind === "frequency"
          ? schedule("weekly")
          : previous.schedule.kind === "weekly" || previous.schedule.kind === "monthly"
            ? schedule("daily")
            : previous.schedule,
    }));
  }
  function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const chosenMetric =
      plan.metric.kind === "quantity" || plan.metric.kind === "limit"
        ? { ...plan.metric, target: target.trim() ? Number(target) : NaN, unit }
        : plan.metric.kind === "duration"
          ? { ...plan.metric, target: Number(target) }
          : plan.metric;
    const chosenSchedule =
      plan.schedule.kind === "weekly" || plan.schedule.kind === "monthly"
        ? { ...plan.schedule, target: Number(times) }
        : plan.schedule.kind === "interval"
          ? { ...plan.schedule, interval: Number(interval) }
          : plan.schedule;
    const next = { ...plan, metric: chosenMetric, schedule: chosenSchedule };
    const checked = habitSchema.safeParse({ ...fields, plans: [next] });
    if (!checked.success) {
      setError(t.checkTheTargetUnitDates);
      return;
    }
    onSave({ ...fields, name: checked.data.name }, checked.data.plans[0]);
  }
  return (
    <form className={shared.panel} onSubmit={save} aria-label={t.habitEditor}>
      <div className={styles.heading}>
        <h2>{habit.name ? t.habitSettings : t.newHabit}</h2>
        <ActionButton onClick={onCancel}>{t.cancel}</ActionButton>
      </div>
      <div className={styles.fields}>
        <TextField
          required
          maxLength={70}
          value={fields.name}
          onChange={(e) => detail("name", e.target.value)}
          label={t.habitName}
          fieldClassName={shared.field}
        />
        <label className={shared.field}>
          {t.category}
          <TextField
            list="habit-categories"
            maxLength={70}
            value={fields.category}
            placeholder={t.customCategory}
            onChange={(e) => detail("category", e.target.value)}
            standalone
            aria-label={t.customCategory}
          />
          <datalist id="habit-categories">
            {categoryIds.map((id) => (
              <option key={id} value={id}>
                {categoryLabel(id, t)}
              </option>
            ))}
          </datalist>
        </label>
        <TextField
          maxLength={400}
          value={fields.description}
          onChange={(e) => detail("description", e.target.value)}
          label={t.description}
          fieldClassName={shared.field}
        />
        <TextField
          maxLength={70}
          value={fields.routine}
          onChange={(e) => detail("routine", e.target.value)}
          label={t.routine}
          fieldClassName={shared.field}
        />
        <CustomSelect
          layout="stacked"
          label={t.habitType}
          value={metric}
          options={[
            { value: "binary", label: t.yesNo },
            { value: "quantity", label: t.quantity },
            { value: "duration", label: t.duration },
            { value: "frequency", label: t.flexibleFrequency },
            { value: "limit", label: t.maximumLimit },
            { value: "avoidance", label: t.avoidance },
          ]}
          onChange={(value) => changeMetric(value as Plan["metric"]["kind"])}
        />
        <CustomSelect
          layout="stacked"
          label={t.schedule}
          value={scheduling}
          options={
            isFrequency
              ? [
                  { value: "weekly", label: t.timesPerWeek },
                  { value: "monthly", label: t.timesPerMonth },
                ]
              : [
                  { value: "daily", label: t.everyDay },
                  { value: "days", label: t.selectedDays },
                  { value: "interval", label: t.everyNDays },
                  { value: "dates", label: t.specificDates },
                ]
          }
          onChange={(value) =>
            setPlan((p) => ({
              ...p,
              schedule: schedule(value as Plan["schedule"]["kind"]),
            }))
          }
        />
        {isFrequency && (
          <label className={shared.field}>
            {t.daysPerPeriod}
            <NumberInput
              required
              min={1}
              max={scheduling === "weekly" ? 7 : 31}
              value={times}
              onChange={(e) => setTimes(e.target.value)}
            />
          </label>
        )}
        {scheduling === "interval" && (
          <label className={shared.field}>
            {t.repeatEveryNDays}
            <NumberInput
              required
              min={2}
              max={365}
              value={interval}
              onChange={(e) => setInterval(e.target.value)}
            />
          </label>
        )}
        {(metric === "quantity" || metric === "duration" || metric === "limit") && (
          <label className={shared.field}>
            {metric === "duration"
              ? t.targetMinutes
              : metric === "limit"
                ? t.maximum
                : t.target}
            <NumberInput
              required
              min={metric === "limit" ? 0 : 0.001}
              max={100000000}
              step="any"
              value={target}
              onChange={(e) => setTarget(e.target.value)}
            />
          </label>
        )}
        {(metric === "quantity" || metric === "limit") && (
          <TextField
            required
            maxLength={24}
            value={unit}
            onChange={(e) => setUnit(e.target.value)}
            label={t.unit}
            fieldClassName={shared.field}
          />
        )}
        <DatePicker
          label={t.startDate}
          min={firstDay}
          max={lastDay}
          required
          value={plan.start}
          onChange={(start) => setPlan((p) => ({ ...p, start }))}
        />
        <DatePicker
          label={t.endDate}
          min={plan.start}
          max={lastDay}
          value={plan.end}
          onChange={(end) => setPlan((p) => ({ ...p, end }))}
        />
        <CustomSelect
          layout="stacked"
          label={t.timeOfDay}
          value={plan.period}
          options={Object.entries(dayPeriods(t)).map(([value, label]) => ({
            value,
            label,
          }))}
          onChange={(value) =>
            setPlan((p) => ({ ...p, period: value as Plan["period"] }))
          }
        />
        <TimePicker
          label={t.preferredTime}
          value={plan.time}
          onChange={(time) => setPlan((p) => ({ ...p, time }))}
        />
        <TimePicker
          label={t.reminderWhileOpen}
          value={fields.reminder}
          onChange={(value) => detail("reminder", value)}
        />
        <TextField
          maxLength={180}
          value={fields.cue}
          onChange={(e) => detail("cue", e.target.value)}
          label={t.habitCueOptional}
          fieldClassName={shared.field}
        />
      </div>
      {plan.schedule.kind === "days" && (
        <fieldset className={styles.options}>
          <legend>{t.repeatOn}</legend>
          <ActionButton
            onClick={() =>
              setPlan((p) => ({
                ...p,
                schedule: { kind: "days", days: [1, 2, 3, 4, 5] },
              }))
            }
          >
            {t.weekdays}
          </ActionButton>
          <ActionButton
            onClick={() =>
              setPlan((p) => ({ ...p, schedule: { kind: "days", days: [0, 6] } }))
            }
          >
            {t.weekends}
          </ActionButton>
          {weekdayNames.map((name, i) => (
            <ActionButton
              key={i}
              aria-pressed={
                plan.schedule.kind === "days" && plan.schedule.days.includes(i)
              }
              onClick={() =>
                setPlan((p) =>
                  p.schedule.kind === "days"
                    ? {
                        ...p,
                        schedule: {
                          kind: "days",
                          days: p.schedule.days.includes(i)
                            ? p.schedule.days.filter((d) => d !== i)
                            : [...p.schedule.days, i],
                        },
                      }
                    : p
                )
              }
            >
              {name}
            </ActionButton>
          ))}
        </fieldset>
      )}
      {plan.schedule.kind === "dates" && (
        <fieldset className={styles.options}>
          <legend>{t.specificDates}</legend>
          <DatePicker
            label={t.addADate}
            min={plan.start}
            max={plan.end || lastDay}
            value={date}
            onChange={setDate}
          />
          <ActionButton
            disabled={!date}
            onClick={() => {
              setPlan((p) =>
                p.schedule.kind === "dates"
                  ? {
                      ...p,
                      schedule: {
                        kind: "dates",
                        dates: [...new Set([...p.schedule.dates, date])].sort(),
                      },
                    }
                  : p
              );
              setDate("");
            }}
          >
            {t.addDate}
          </ActionButton>
          {plan.schedule.dates.map((value) => (
            <ActionButton
              key={value}
              aria-label={t.removeValue.replace("{value}", () => String(value))}
              onClick={() =>
                setPlan((p) =>
                  p.schedule.kind === "dates"
                    ? {
                        ...p,
                        schedule: {
                          kind: "dates",
                          dates: p.schedule.dates.filter((d) => d !== value),
                        },
                      }
                    : p
                )
              }
            >
              {value} ×
            </ActionButton>
          ))}
        </fieldset>
      )}
      <fieldset className={styles.options}>
        <legend>{t.icon}</legend>
        {icons.map((icon) => {
          const Icon = habitIcons[icon];
          return (
            <ActionButton
              key={icon}
              iconOnly
              title={icon}
              aria-pressed={fields.icon === icon}
              onClick={() => detail("icon", icon)}
            >
              <Icon size={18} />
            </ActionButton>
          );
        })}
      </fieldset>
      <fieldset className={styles.options}>
        <legend>{t.color}</legend>
        {colors.map((color) => (
          <ActionButton
            key={color}
            aria-pressed={fields.color === color}
            onClick={() => detail("color", color)}
          >
            <span className={styles.swatch} data-color={color} />
            {t.colors[color]}
          </ActionButton>
        ))}
      </fieldset>
      <p className={shared.hint}>
        {t.scheduleChangeEffectiveDate.replace("{date}", () => String(today))}
      </p>
      {error && (
        <p role="alert" className={shared.error}>
          {error}
        </p>
      )}
      <div className={styles.actions}>
        <ActionButton type="submit" variant="primary">
          {t.saveHabit}
        </ActionButton>
      </div>
    </form>
  );
}
