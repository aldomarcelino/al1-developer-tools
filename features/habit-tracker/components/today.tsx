"use client";

import { TextAreaField, TextField } from "@/components/ui/text-field";
import { formatMessage } from "@/lib/i18n/format-message";
import { useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import {
  Check,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Flame,
  ListChecks,
  Minus,
  Plus,
  Target,
} from "lucide-react";
import { ActionButton } from "@/components/ui/action-button";
import { DatePicker } from "@/components/ui/date-picker";
import { useI18n } from "@/lib/i18n/context";
import shared from "@/styles/shared/toolkit.module.css";
import {
  categoryLabel,
  dayPeriods,
  habitIcons,
  percentLabel,
  scheduleLabel,
  statusLabel,
  templateMeta,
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
import { playCheckSound, playStepSound, preloadCheckSound } from "../lib/sound";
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
        variant="basic"
        className={styles.dateInput}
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
  const [celebrating, setCelebrating] = useState(false);
  const celebrateTimer = useRef<number | null>(null);
  const Icon = habitIcons[habit.icon];
  const amount = entry?.value ?? 0;
  const targetAmount = "target" in plan.metric ? plan.metric.target : undefined;
  const stepSize =
    plan.metric.kind === "duration" && targetAmount && targetAmount >= 15
      ? 5
      : targetAmount && targetAmount >= 30
        ? 5
        : 1;
  const unit =
    plan.metric.kind === "duration"
      ? t.min
      : "unit" in plan.metric
        ? plan.metric.unit
        : "";
  const goal = flexible(plan)
    ? periodProgress(habit, records, plan, ordinal(date), today, data.vacations)
    : null;
  const isDone = success(status);

  useEffect(() => {
    return () => {
      if (celebrateTimer.current !== null) {
        window.clearTimeout(celebrateTimer.current);
      }
    };
  }, []);

  function triggerCelebrate() {
    playCheckSound();
    setCelebrating(true);
    if (celebrateTimer.current !== null) {
      window.clearTimeout(celebrateTimer.current);
    }
    celebrateTimer.current = window.setTimeout(() => setCelebrating(false), 480);
  }

  function adjust(delta: number) {
    const value = Math.min(
      100_000_000,
      Math.max(0, Math.round((amount + delta) * 1000) / 1000)
    );
    onRecord(habit, date, { status: "value", value });
    setInput(String(value));
    if (
      !isDone &&
      plan.metric.kind !== "limit" &&
      targetAmount !== undefined &&
      value >= targetAmount
    ) {
      triggerCelebrate();
    } else {
      playStepSound();
    }
  }
  return (
    <li
      className={styles.checkRow}
      data-done={isDone || undefined}
      data-celebrating={celebrating || undefined}
    >
      <div className={styles.rowMain}>
        <span className={styles.habitIcon} data-color={habit.color}>
          <Icon size={19} aria-hidden="true" />
        </span>
        <div className={styles.habitText}>
          <button
            type="button"
            className={styles.habitTitleButton}
            onClick={() => onHabit(habit.id)}
          >
            {habit.name}
          </button>
          <small>
            <span className={styles.rowStatus} data-done={isDone || undefined}>
              {statusLabel(status, t)}
            </span>
            {measured(plan.metric) &&
              "target" in plan.metric &&
              " · " + (entry?.value ?? "-") + " / " + plan.metric.target + " " + unit}
            {goal &&
              " · " + goal.count + " / " + goal.target + " · " + scheduleLabel(plan, t)}
            {plan.time && " · " + plan.time}
          </small>
        </div>
        {measured(plan.metric) ? (
          <div className={styles.stepperControlGroup}>
            <div className={styles.stepperPill}>
              <button
                type="button"
                className={styles.stepperBtn}
                title={`${t.decrease} ${habit.name} (-${stepSize})`}
                aria-label={`${t.decrease} ${habit.name}`}
                disabled={amount === 0}
                onClick={() => adjust(-stepSize)}
              >
                <Minus size={14} aria-hidden="true" />
              </button>
              <button
                type="button"
                className={styles.stepperValueBtn}
                title={t.actualValue}
                onClick={() => {
                  if (!open) {
                    setNote(entry?.note ?? "");
                    setInput(entry?.value?.toString() ?? "");
                  }
                  setOpen(!open);
                }}
              >
                {amount}
                {targetAmount !== undefined ? `/${targetAmount}` : ""}
              </button>
              <button
                type="button"
                className={styles.stepperBtn}
                title={`${t.increase} ${habit.name} (+${stepSize})`}
                aria-label={`${t.increase} ${habit.name}`}
                onClick={() => adjust(stepSize)}
              >
                <Plus size={14} aria-hidden="true" />
              </button>
            </div>
            {targetAmount !== undefined && plan.metric.kind !== "limit" && (
              <ActionButton
                variant="secondary"
                iconOnly
                className={styles.yesNoCheckButton}
                title={(isDone ? t.undo : t.complete) + " " + habit.name}
                aria-label={(isDone ? t.undo : t.complete) + " " + habit.name}
                aria-pressed={isDone}
                onClick={() => {
                  if (isDone) {
                    onRecord(habit, date, null);
                    setInput("");
                  } else {
                    onRecord(habit, date, { status: "value", value: targetAmount });
                    setInput(String(targetAmount));
                    triggerCelebrate();
                  }
                }}
              >
                <Check size={17} strokeWidth={2.7} aria-hidden="true" />
              </ActionButton>
            )}
          </div>
        ) : (
          <ActionButton
            variant="secondary"
            iconOnly
            className={styles.yesNoCheckButton}
            title={(isDone ? t.undo : t.complete) + " " + habit.name}
            aria-label={(isDone ? t.undo : t.complete) + " " + habit.name}
            aria-pressed={isDone}
            onClick={() => {
              if (!isDone) {
                triggerCelebrate();
                onRecord(habit, date, { status: "done" });
              } else {
                onRecord(habit, date, null);
              }
            }}
          >
            <Check size={17} strokeWidth={2.7} aria-hidden="true" />
          </ActionButton>
        )}
        <ActionButton
          iconOnly
          variant="ghost"
          aria-expanded={open}
          aria-label={t.checkInDetails}
          title={t.checkInDetails}
          onClick={() => {
            if (!open) {
              setNote(entry?.note ?? "");
              setInput(entry?.value?.toString() ?? "");
            }
            setOpen(!open);
          }}
        >
          <ChevronDown
            size={17}
            aria-hidden="true"
            className={open ? styles.chevronRotated : undefined}
          />
        </ActionButton>
      </div>
      {open && (
        <div className={styles.rowDetail}>
          {habit.cue && <p className={shared.hint}>{habit.cue}</p>}
          {entry?.status === "lapse" && (
            <p className={shared.hint}>{t.lapseRecordedYourEarlierProgress}</p>
          )}
          {measured(plan.metric) && (
            <div className={styles.actualValueRow}>
              <label className={shared.field}>
                {t.actualValue} {unit}
                <TextField
                  variant="basic"
                  standalone
                  type="number"
                  min={0}
                  max={100000000}
                  step="any"
                  value={input}
                  onChange={(e) => setInput(e.target.value)}
                />
              </label>
              <ActionButton
                className={styles.recordValueBtn}
                disabled={
                  !input.trim() ||
                  !Number.isFinite(Number(input)) ||
                  Number(input) < 0 ||
                  Number(input) > 100000000
                }
                onClick={() => {
                  const val = Number(input);
                  onRecord(habit, date, { status: "value", value: val }, note);
                  if (
                    !isDone &&
                    plan.metric.kind !== "limit" &&
                    targetAmount !== undefined &&
                    val >= targetAmount
                  ) {
                    triggerCelebrate();
                  }
                }}
              >
                {t.recordValue}
              </ActionButton>
            </div>
          )}
          <TextAreaField
            variant="basic"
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
  onSetup,
  onQuickTemplate,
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
  onSetup?: () => void;
  onQuickTemplate?: (index: number) => void;
  onCalendar: () => void;
  onRecord: RecordChange;
  onHabit: (id: string) => void;
}) {
  const { locale } = useI18n();
  useEffect(() => {
    preloadCheckSound();
  }, []);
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
        .map((h) => ({
          habit: h,
          current: metrics(h, data.records[h.id] ?? {}, today, data.vacations).current,
        }))
        .sort((a, b) => b.current - a.current)
        .slice(0, 5),
    [data.habits, data.records, data.vacations, today]
  );
  const latestSignature = latest
    .map(({ habit: h, current }) => `${h.id}:${current}`)
    .join("|");
  const streakRowRefs = useRef<Map<string, HTMLLIElement>>(new Map());
  const prevStreakTopRef = useRef<Map<string, number>>(new Map());
  const prevRankRef = useRef<Map<string, number>>(new Map());
  const prevStreakDateRef = useRef(date);
  const promoTimersRef = useRef<Map<string, number>>(new Map());
  const [promotedIds, setPromotedIds] = useState<Record<string, true>>({});

  useEffect(() => {
    const timers = promoTimersRef.current;
    return () => {
      for (const timer of timers.values()) {
        window.clearTimeout(timer);
      }
      timers.clear();
    };
  }, []);

  useLayoutEffect(() => {
    const nextTops = new Map<string, number>();
    for (const [id, el] of streakRowRefs.current) {
      nextTops.set(id, el.getBoundingClientRect().top);
    }

    const nextRanks = new Map<string, number>();
    latest.forEach(({ habit: h }, index) => {
      nextRanks.set(h.id, index);
    });

    const sameDate = prevStreakDateRef.current === date;
    const hadPrevious = sameDate && prevStreakTopRef.current.size > 0;
    const reducedMotion =
      typeof window !== "undefined" &&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const cleanups: number[] = [];

    if (!sameDate) {
      for (const timer of promoTimersRef.current.values()) {
        window.clearTimeout(timer);
      }
      promoTimersRef.current.clear();
      queueMicrotask(() => setPromotedIds({}));
    } else if (prevRankRef.current.size > 0) {
      const newlyPromoted: string[] = [];
      const demoted: string[] = [];

      latest.forEach(({ habit: h, current }, idx) => {
        const prevIdx = prevRankRef.current.get(h.id);
        if (
          (prevIdx !== undefined && idx < prevIdx) ||
          (prevIdx === undefined && current > 0)
        ) {
          newlyPromoted.push(h.id);
        } else if (prevIdx !== undefined && idx > prevIdx) {
          demoted.push(h.id);
        }
      });

      if (newlyPromoted.length > 0 || demoted.length > 0) {
        for (const id of demoted) {
          const existing = promoTimersRef.current.get(id);
          if (existing !== undefined) {
            window.clearTimeout(existing);
            promoTimersRef.current.delete(id);
          }
        }
        for (const id of newlyPromoted) {
          const existing = promoTimersRef.current.get(id);
          if (existing !== undefined) window.clearTimeout(existing);
          const timer = window.setTimeout(() => {
            promoTimersRef.current.delete(id);
            setPromotedIds((prev) => {
              if (!prev[id]) return prev;
              const next = { ...prev };
              delete next[id];
              return next;
            });
          }, 2600);
          promoTimersRef.current.set(id, timer);
        }

        queueMicrotask(() => {
          setPromotedIds((prev) => {
            const next = { ...prev };
            for (const id of demoted) delete next[id];
            for (const id of newlyPromoted) next[id] = true;
            return next;
          });
        });
      }
    }

    if (hadPrevious && !reducedMotion) {
      for (const [id, el] of streakRowRefs.current) {
        const prevTop = prevStreakTopRef.current.get(id);
        const newTop = nextTops.get(id);
        if (newTop === undefined) continue;

        if (prevTop !== undefined) {
          const deltaY = prevTop - newTop;
          if (Math.abs(deltaY) > 1) {
            el.style.transition = "none";
            el.style.transform = `translateY(${deltaY}px)`;
            el.getBoundingClientRect();
            el.style.transition =
              "transform 360ms cubic-bezier(0.22, 1, 0.36, 1), border-color 280ms ease, background-color 450ms ease";
            el.style.transform = "";
            cleanups.push(
              window.setTimeout(() => {
                el.style.transition = "";
              }, 380)
            );
          }
        } else {
          el.style.transition = "none";
          el.style.opacity = "0";
          el.style.transform = "translateY(8px)";
          el.getBoundingClientRect();
          el.style.transition =
            "transform 320ms cubic-bezier(0.22, 1, 0.36, 1), opacity 240ms ease, border-color 280ms ease, background-color 450ms ease";
          el.style.opacity = "1";
          el.style.transform = "";
          cleanups.push(
            window.setTimeout(() => {
              el.style.transition = "";
              el.style.opacity = "";
            }, 340)
          );
        }
      }
    }

    prevStreakDateRef.current = date;
    prevStreakTopRef.current = nextTops;
    prevRankRef.current = nextRanks;
    return () => {
      for (const timer of cleanups) {
        window.clearTimeout(timer);
      }
    };
  }, [latestSignature, date, latest]);

  const touchStart = useRef<{ x: number; y: number } | null>(null);
  if (!data.habits.length) {
    const quickIndexes = [5, 2, 6, 8];
    return (
      <section className={`${shared.panel} ${styles.emptyWelcome}`}>
        <div className={styles.emptyWelcomeHead}>
          <span className={styles.emptyWelcomeBadge} aria-hidden="true">
            <Target size={20} />
          </span>
          <div>
            <h2>{t.yourCheckIn}</h2>
            <p>{t.startWithOneHabitYou}</p>
          </div>
        </div>
        <div className={styles.actions}>
          {onSetup && (
            <ActionButton variant="primary" onClick={onSetup}>
              <ListChecks size={15} aria-hidden="true" /> {t.setUpWithSuggestions}
            </ActionButton>
          )}
          <ActionButton variant={onSetup ? "secondary" : "primary"} onClick={onAdd}>
            <Plus size={15} aria-hidden="true" /> {t.addHabit}
          </ActionButton>
        </div>
        {onQuickTemplate && (
          <div className={styles.quickTemplateSection}>
            <span className={styles.quickTemplateLabel}>{t.habitTemplates}</span>
            <div className={styles.quickTemplateGrid}>
              {quickIndexes.map((idx) => {
                const meta = templateMeta[idx];
                const Icon = habitIcons[meta.icon];
                return (
                  <button
                    key={idx}
                    type="button"
                    className={styles.quickTemplateChip}
                    onClick={() => onQuickTemplate(idx)}
                  >
                    <span className={styles.habitIcon} data-color={meta.color}>
                      <Icon size={16} aria-hidden="true" />
                    </span>
                    <span>{t.templates[idx].name}</span>
                    <Plus size={14} aria-hidden="true" />
                  </button>
                );
              })}
            </div>
          </div>
        )}
      </section>
    );
  }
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
          {(() => {
            const radius = 44;
            const circumference = 2 * Math.PI * radius;
            const rate = Math.max(0, Math.min(1, summary.rate ?? 0));
            return (
              <div
                className={styles.ring}
                role="img"
                aria-label={
                  summary.rate === null
                    ? t.noScheduledProgress
                    : percentLabel(summary.rate)
                }
              >
                <svg className={styles.ringSvg} viewBox="0 0 108 108" aria-hidden="true">
                  <circle className={styles.ringTrack} cx="54" cy="54" r={radius} />
                  <circle
                    className={styles.ringFill}
                    cx="54"
                    cy="54"
                    r={radius}
                    strokeDasharray={circumference}
                    strokeDashoffset={circumference * (1 - rate)}
                    data-empty={rate === 0 || undefined}
                  />
                </svg>
                <span className={styles.ringLabel}>{percentLabel(summary.rate)}</span>
              </div>
            );
          })()}
        </section>
        {!groups.size && (
          <div className={`${shared.panel} ${styles.emptyCheckIn}`}>
            <p>{t.takeARestOrChoose}</p>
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
      <aside className={`${styles.main} ${styles.todayAside}`}>
        <section className={shared.panel}>
          <div className={styles.heading}>
            <h2>{t.thisWeek}</h2>
            <ActionButton onClick={onCalendar}>{t.calendar}</ActionButton>
          </div>
          <div className={styles.miniWeek}>
            {week.map((cell) => (
              <ActionButton
                type="button"
                key={cell.key}
                aria-pressed={cell.key === date}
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
              </ActionButton>
            ))}
          </div>
        </section>
        {latest.length > 0 && (
          <section className={`${shared.panel} ${styles.streaksCard}`}>
            <div className={styles.heading}>
              <h2>{t.currentStreaks}</h2>
            </div>
            <ul className={styles.streakList}>
              {latest.map(({ habit: h, current }) => (
                <li
                  key={h.id}
                  ref={(el) => {
                    if (el) streakRowRefs.current.set(h.id, el);
                    else streakRowRefs.current.delete(h.id);
                  }}
                  className={styles.streakRow}
                  data-promoted={promotedIds[h.id] ? "true" : undefined}
                >
                  <button
                    type="button"
                    className={styles.streakHabitLink}
                    onClick={() => onHabit(h.id)}
                  >
                    <span>{h.name}</span>
                  </button>
                  <span
                    className={styles.streakBadge}
                    data-active={current > 0 || undefined}
                  >
                    <Flame size={13} aria-hidden="true" />
                    <strong>{current}</strong>
                  </span>
                </li>
              ))}
            </ul>
          </section>
        )}
      </aside>
    </div>
  );
}
