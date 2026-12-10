"use client";

import { useState, type FormEvent } from "react";
import { ActionButton } from "@/components/ui/action-button";
import { CustomSelect } from "@/components/ui/custom-select";
import { DatePicker } from "@/components/ui/date-picker";
import { NumberInput } from "@/components/ui/number-input";
import { TimePicker } from "@/components/ui/time-picker";
import { useI18n } from "@/lib/i18n/context";
import shared from "@/styles/shared/toolkit.module.css";
import { firstDay, lastDay } from "../lib/dates";
import { categoryLabel, dayPeriods, habitIcons, type Translate } from "../lib/labels";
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
  t: Translate;
  onSave: (habit: Habit, plan: Plan) => void;
  onCancel: () => void;
}) {
  const { t: i18n } = useI18n();
  const dict = i18n.habitTracker;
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
    new Intl.DateTimeFormat(t("en", "id"), { weekday: "short", timeZone: "UTC" }).format(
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
      setError(
        t(
          "Check the target, unit, dates and schedule before saving.",
          "Periksa target, satuan, tanggal, dan jadwal sebelum menyimpan."
        )
      );
      return;
    }
    onSave({ ...fields, name: checked.data.name }, checked.data.plans[0]);
  }
  return (
    <form
      className={shared.panel}
      onSubmit={save}
      aria-label={t("Habit editor", "Editor kebiasaan")}
    >
      <div className={styles.heading}>
        <h2>
          {habit.name
            ? t("Habit settings", "Pengaturan kebiasaan")
            : t("New habit", "Kebiasaan baru")}
        </h2>
        <ActionButton onClick={onCancel}>{t("Cancel", "Batal")}</ActionButton>
      </div>
      <div className={styles.fields}>
        <label className={shared.field}>
          {t("Habit name", "Nama kebiasaan")}
          <input
            required
            maxLength={70}
            value={fields.name}
            onChange={(e) => detail("name", e.target.value)}
          />
        </label>
        <label className={shared.field}>
          {t("Category", "Kategori")}
          <input
            list="habit-categories"
            maxLength={70}
            value={fields.category}
            placeholder={t("Custom category", "Kategori khusus")}
            onChange={(e) => detail("category", e.target.value)}
          />
          <datalist id="habit-categories">
            {categoryIds.map((id) => (
              <option key={id} value={id}>
                {categoryLabel(id, dict)}
              </option>
            ))}
          </datalist>
        </label>
        <label className={shared.field}>
          {t("Description", "Deskripsi")}
          <input
            maxLength={400}
            value={fields.description}
            onChange={(e) => detail("description", e.target.value)}
          />
        </label>
        <label className={shared.field}>
          {t("Routine", "Rutinitas")}
          <input
            maxLength={70}
            value={fields.routine}
            onChange={(e) => detail("routine", e.target.value)}
          />
        </label>
        <CustomSelect
          layout="stacked"
          label={t("Habit type", "Jenis kebiasaan")}
          value={metric}
          options={[
            { value: "binary", label: t("Yes / no", "Ya / tidak") },
            { value: "quantity", label: t("Quantity", "Jumlah") },
            { value: "duration", label: t("Duration", "Durasi") },
            { value: "frequency", label: t("Flexible frequency", "Frekuensi fleksibel") },
            { value: "limit", label: t("Maximum limit", "Batas maksimum") },
            { value: "avoidance", label: t("Avoidance", "Menghindari") },
          ]}
          onChange={(value) => changeMetric(value as Plan["metric"]["kind"])}
        />
        <CustomSelect
          layout="stacked"
          label={t("Schedule", "Jadwal")}
          value={scheduling}
          options={
            isFrequency
              ? [
                  { value: "weekly", label: t("Times per week", "Kali per minggu") },
                  { value: "monthly", label: t("Times per month", "Kali per bulan") },
                ]
              : [
                  { value: "daily", label: t("Every day", "Setiap hari") },
                  { value: "days", label: t("Selected days", "Hari pilihan") },
                  { value: "interval", label: t("Every N days", "Setiap N hari") },
                  { value: "dates", label: t("Specific dates", "Tanggal tertentu") },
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
            {t("Days per period", "Jumlah hari per periode")}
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
            {t("Repeat every N days", "Ulangi setiap N hari")}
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
              ? t("Target (minutes)", "Target (menit)")
              : metric === "limit"
                ? t("Maximum", "Maksimum")
                : t("Target", "Target")}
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
          <label className={shared.field}>
            {t("Unit", "Satuan")}
            <input
              required
              maxLength={24}
              value={unit}
              onChange={(e) => setUnit(e.target.value)}
            />
          </label>
        )}
        <DatePicker
          label={t("Start date", "Tanggal mulai")}
          min={firstDay}
          max={lastDay}
          required
          value={plan.start}
          onChange={(start) => setPlan((p) => ({ ...p, start }))}
        />
        <DatePicker
          label={t("End date", "Tanggal selesai")}
          min={plan.start}
          max={lastDay}
          value={plan.end}
          onChange={(end) => setPlan((p) => ({ ...p, end }))}
        />
        <CustomSelect
          layout="stacked"
          label={t("Time of day", "Waktu rutinitas")}
          value={plan.period}
          options={Object.entries(dayPeriods(dict)).map(([value, label]) => ({
            value,
            label,
          }))}
          onChange={(value) =>
            setPlan((p) => ({ ...p, period: value as Plan["period"] }))
          }
        />
        <TimePicker
          label={t("Preferred time", "Jam pilihan")}
          value={plan.time}
          onChange={(time) => setPlan((p) => ({ ...p, time }))}
        />
        <TimePicker
          label={t("Reminder while open", "Pengingat saat terbuka")}
          value={fields.reminder}
          onChange={(value) => detail("reminder", value)}
        />
        <label className={shared.field}>
          {t("Habit cue (optional)", "Pemicu kebiasaan (opsional)")}
          <input
            maxLength={180}
            value={fields.cue}
            onChange={(e) => detail("cue", e.target.value)}
          />
        </label>
      </div>
      {plan.schedule.kind === "days" && (
        <fieldset className={styles.options}>
          <legend>{t("Repeat on", "Ulangi pada")}</legend>
          <ActionButton
            onClick={() =>
              setPlan((p) => ({
                ...p,
                schedule: { kind: "days", days: [1, 2, 3, 4, 5] },
              }))
            }
          >
            {t("Weekdays", "Hari kerja")}
          </ActionButton>
          <ActionButton
            onClick={() =>
              setPlan((p) => ({ ...p, schedule: { kind: "days", days: [0, 6] } }))
            }
          >
            {t("Weekends", "Akhir pekan")}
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
          <legend>{t("Specific dates", "Tanggal tertentu")}</legend>
          <DatePicker
            label={t("Add a date", "Tambah tanggal")}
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
            {t("Add date", "Tambah tanggal")}
          </ActionButton>
          {plan.schedule.dates.map((value) => (
            <ActionButton
              key={value}
              aria-label={t("Remove " + value, "Hapus " + value)}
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
        <legend>{t("Icon", "Ikon")}</legend>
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
        <legend>{t("Color", "Warna")}</legend>
        {colors.map((color) => (
          <ActionButton
            key={color}
            aria-pressed={fields.color === color}
            onClick={() => detail("color", color)}
          >
            <span className={styles.swatch} data-color={color} />
            {t(
              color,
              { lime: "Limau", orange: "Jingga", lilac: "Ungu", mint: "Mint" }[color]
            )}
          </ActionButton>
        ))}
      </fieldset>
      <p className={shared.hint}>
        {t(
          "Edits to the schedule and target apply from " +
            today +
            ". Earlier records keep their original rules.",
          "Perubahan jadwal dan target berlaku mulai " +
            today +
            ". Riwayat sebelumnya tetap memakai aturan awal."
        )}
      </p>
      {error && (
        <p role="alert" className={shared.error}>
          {error}
        </p>
      )}
      <div className={styles.actions}>
        <ActionButton type="submit" variant="primary">
          {t("Save habit", "Simpan kebiasaan")}
        </ActionButton>
      </div>
    </form>
  );
}
