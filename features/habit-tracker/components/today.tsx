"use client";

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
  type Translate,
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
  t: Translate;
  onDate: (date: string) => void;
  step?: number;
}) {
  return (
    <div className={styles.dateNav}>
      <ActionButton
        iconOnly
        title={t("Previous", "Sebelumnya")}
        disabled={ordinal(date) - step < ordinal(firstDay)}
        onClick={() => onDate(dayKey(ordinal(date) - step))}
      >
        <ChevronLeft size={18} />
      </ActionButton>
      <DatePicker
        label={t("Tracking date", "Tanggal pencatatan")}
        min={firstDay}
        max={today}
        value={date}
        onChange={(value) => value && onDate(value)}
      />
      <ActionButton
        iconOnly
        title={t("Next", "Berikutnya")}
        disabled={ordinal(date) + step > ordinal(today)}
        onClick={() => onDate(dayKey(ordinal(date) + step))}
      >
        <ChevronRight size={18} />
      </ActionButton>
      <ActionButton disabled={date === today} onClick={() => onDate(today)}>
        {t("Today", "Hari ini")}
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
  t: Translate;
  onRecord: RecordChange;
  onHabit: (id: string) => void;
}) {
  const { t: i18n } = useI18n();
  const dict = i18n.habitTracker;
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
      ? t("min", "mnt")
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
            {statusLabel(status, dict)}
            {measured(plan.metric) &&
              "target" in plan.metric &&
              " · " + (entry?.value ?? "—") + " / " + plan.metric.target + " " + unit}
            {goal &&
              " · " + goal.count + " / " + goal.target + " · " + scheduleLabel(plan, dict)}
            {plan.time && " · " + plan.time}
          </small>
        </div>
        {measured(plan.metric) ? (
          <div className={styles.quick}>
            <ActionButton
              iconOnly
              title={t("Decrease", "Kurangi") + " " + habit.name}
              disabled={amount === 0}
              onClick={() => adjust(-1)}
            >
              <Minus size={17} />
            </ActionButton>
            <ActionButton
              iconOnly
              title={t("Increase", "Tambah") + " " + habit.name}
              onClick={() => adjust(1)}
            >
              <Plus size={17} />
            </ActionButton>
          </div>
        ) : (
          <ActionButton
            variant={success(status) ? "secondary" : "primary"}
            iconOnly
            title={
              (success(status) ? t("Undo", "Urungkan") : t("Complete", "Selesaikan")) +
              " " +
              habit.name
            }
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
          {t("Log", "Catat")}
        </ActionButton>
      </div>
      {open && (
        <div className={styles.rowDetail}>
          {habit.cue && <p className={shared.hint}>{habit.cue}</p>}
          {entry?.status === "lapse" && (
            <p className={shared.hint}>
              {t(
                "Lapse recorded. Your earlier progress remains.",
                "Kekeliruan dicatat. Progres sebelumnya tetap tersimpan."
              )}
            </p>
          )}
          {measured(plan.metric) && (
            <div className={styles.actions}>
              <label className={shared.field}>
                {t("Actual value", "Nilai aktual")} {unit}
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
                {t("Record value", "Simpan nilai")}
              </ActionButton>
            </div>
          )}
          <label className={shared.field}>
            {t("Check-in note", "Catatan check-in")}
            <textarea
              rows={2}
              maxLength={500}
              value={note}
              onChange={(e) => setNote(e.target.value)}
            />
          </label>
          <div className={styles.actions}>
            <ActionButton
              onClick={() => onRecord(habit, date, entry ?? { status: "note" }, note)}
            >
              {t("Save note", "Simpan catatan")}
            </ActionButton>
            <ActionButton
              onClick={() => onRecord(habit, date, { status: "skipped" }, note)}
            >
              {t("Skip", "Lewati")}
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
              {plan.metric.kind === "avoidance"
                ? t("Record lapse", "Catat kekeliruan")
                : t("Mark missed", "Tandai terlewat")}
            </ActionButton>
            {entry && (
              <ActionButton
                onClick={() => {
                  onRecord(habit, date, null, "");
                  setNote("");
                  setInput("");
                }}
              >
                {t("Clear check-in", "Hapus check-in")}
              </ActionButton>
            )}
            <ActionButton variant="ghost" onClick={() => onHabit(habit.id)}>
              {t("Habit details", "Detail kebiasaan")}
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
  t: Translate;
  onDate: (date: string) => void;
  onAdd: () => void;
  onCalendar: () => void;
  onRecord: RecordChange;
  onHabit: (id: string) => void;
}) {
  const { t: i18n } = useI18n();
  const dict = i18n.habitTracker;
  const summary = dailySummary(data.habits, data, date, today);
  const groupNames = dayPeriods(dict);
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
        ? categoryLabel(habit.category, dict)
        : data.prefs.grouping === "routine"
          ? habit.routine
          : data.prefs.grouping === "time"
            ? plan.period
            : "";
    const key = group || t("Other habits", "Kebiasaan lain");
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
            <p>{displayDate(date, t("en", "id"), { dateStyle: "full" })}</p>
            <h2 id="habit-daily">
              {data.prefs.name
                ? t("Hello, ", "Halo, ") + data.prefs.name
                : t("Your check-in", "Check-in kamu")}
            </h2>
            {data.prefs.intention && <p>{data.prefs.intention}</p>}
            <p>
              {summary.scheduled
                ? t(
                    summary.completed + " of " + summary.scheduled + " completed",
                    summary.completed + " dari " + summary.scheduled + " selesai"
                  )
                : summary.skipped
                  ? t("Scheduled check-ins were skipped.", "Check-in terjadwal dilewati.")
                  : groups.size
                    ? t(
                        "Flexible goals are tracked over their full period.",
                        "Target fleksibel dihitung selama periodenya."
                      )
                    : t("No check-ins scheduled.", "Tidak ada check-in terjadwal.")}
            </p>
            {summary.scheduled > 0 && (
              <small>
                {t(
                  String(summary.scheduled - summary.completed) + " remaining",
                  String(summary.scheduled - summary.completed) + " tersisa"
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
              summary.rate === null
                ? t("No scheduled progress", "Belum ada progres terjadwal")
                : percentLabel(summary.rate)
            }
          >
            <span>{percentLabel(summary.rate)}</span>
          </div>
        </section>
        {!groups.size && (
          <div className={shared.panel}>
            <p>
              {data.habits.length
                ? t(
                    "Take a rest or choose a different date.",
                    "Istirahat dulu atau pilih tanggal lain."
                  )
                : t(
                    "Start with one habit you can repeat.",
                    "Mulai dengan satu kebiasaan yang bisa kamu ulang."
                  )}
            </p>
            <ActionButton variant="primary" onClick={onAdd}>
              <Plus size={15} />
              {t("Add habit", "Tambah kebiasaan")}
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
            <h2>{t("This week", "Minggu ini")}</h2>
            <ActionButton onClick={onCalendar}>{t("Calendar", "Kalender")}</ActionButton>
          </div>
          <div className={styles.miniWeek}>
            {week.map((cell) => (
              <button
                type="button"
                key={cell.key}
                data-active={cell.key === date}
                disabled={cell.key > today}
                aria-label={
                  displayDate(cell.key, t("en", "id"), { dateStyle: "full" }) +
                  " · " +
                  percentLabel(cell.rate)
                }
                onClick={() => onDate(cell.key)}
              >
                <span>{displayDate(cell.key, t("en", "id"), { weekday: "short" })}</span>
                <strong>
                  {cell.scheduled ? cell.completed + "/" + cell.scheduled : "·"}
                </strong>
              </button>
            ))}
          </div>
        </section>
        {latest.length > 0 && (
          <section className={shared.panel}>
            <h2>{t("Current streaks", "Streak saat ini")}</h2>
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
