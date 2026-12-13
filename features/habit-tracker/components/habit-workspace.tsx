"use client";

import { Checkbox } from "@/components/ui/checkbox";
import { lazy, Suspense, useEffect, useState } from "react";
import Link from "next/link";
import {
  ArrowDown,
  ArrowUp,
  CalendarDays,
  ChartNoAxesCombined,
  CircleCheck,
  ListChecks,
  Plus,
  Settings2,
} from "lucide-react";
import { ToolHeader } from "@/components/cummon/tool-header";
import { ActionButton } from "@/components/ui/action-button";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { CustomSelect } from "@/components/ui/custom-select";
import { useI18n } from "@/lib/i18n/context";
import shared from "@/styles/shared/toolkit.module.css";
import {
  categoryLabel,
  habitIcons,
  percentLabel,
  scheduleLabel,
  statusLabel,
  templateMeta,
} from "../lib/labels";
import { ordinal, trackingDay, validDay, weekday } from "../lib/dates";
import { eligible, metrics, planOn, scheduled, statusOn } from "../lib/engine";
import {
  categoryIds,
  latestPlan,
  newHabit,
  reviseHabit,
  type Habit,
  type Plan,
} from "../lib/model";
import { HabitEditor } from "./habit-editor";
import Today, { type RecordChange } from "./today";
import { useHabitStore } from "./use-habit-store";
import styles from "../styles.module.css";

const Calendar = lazy(() => import("./calendar"));
const Insights = lazy(() => import("./insights"));
const Settings = lazy(() => import("./settings"));
const Reflections = lazy(() =>
  import("./review").then((m) => ({ default: m.Reflections }))
);
const ChallengeBoard = lazy(() =>
  import("./review").then((m) => ({ default: m.ChallengeBoard }))
);
const ShareCard = lazy(() => import("./review").then((m) => ({ default: m.ShareCard })));
const views = [
  { id: "today", icon: CircleCheck },
  { id: "calendar", icon: CalendarDays },
  { id: "insights", icon: ChartNoAxesCombined },
  { id: "habits", icon: ListChecks },
  { id: "settings", icon: Settings2 },
] as const;
type View = (typeof views)[number]["id"];

export function HabitWorkspace() {
  const { t: i18n } = useI18n();
  const t = i18n.habitTracker;
  const { data, state, update } = useHabitStore();
  const [instant, setInstant] = useState<Date | null>(null);
  const [selectedDate, setSelectedDate] = useState("");
  const [view, setView] = useState<View>("today");
  const [editor, setEditor] = useState<Habit | null>(null);
  const [detail, setDetail] = useState("");
  const [calendarHabit, setCalendarHabit] = useState("");
  const [remove, setRemove] = useState<Habit | null>(null);
  const [onboarding, setOnboarding] = useState(0);
  const [goal, setGoal] = useState("");
  const [selectedTemplates, setSelectedTemplates] = useState<number[]>([]);
  const [targetCount, setTargetCount] = useState("daily");
  const [historyCount, setHistoryCount] = useState(14);
  const [snoozed, setSnoozed] = useState<Record<string, number>>({});
  useEffect(() => {
    const update = () => setInstant(new Date());
    queueMicrotask(update);
    const timer = window.setInterval(update, 30_000);
    window.addEventListener("focus", update);
    return () => {
      window.clearInterval(timer);
      window.removeEventListener("focus", update);
    };
  }, []);
  const today = instant ? trackingDay(data.prefs.zone, instant) : "";
  const date = selectedDate && selectedDate <= today ? selectedDate : today;
  const focused = data.habits.find((h) => h.id === detail);
  const tView = (next: View) => {
    setView(next);
    setEditor(null);
    setDetail("");
    setCalendarHabit("");
  };
  const openDate = (value: string) => {
    setSelectedDate(value);
    tView("today");
  };
  const showDetail = (id: string) => {
    setView("habits");
    setDetail(id);
    setHistoryCount(14);
    setEditor(null);
  };
  const add = () => {
    setView("habits");
    setDetail("");
    setEditor(newHabit(today));
  };
  function createFromTemplate(index: number): Habit {
    const meta = templateMeta[index];
    const text = t.templates[index];
    const habit = newHabit(today);
    const metric = meta.metric ?? { kind: "binary" };
    return {
      ...habit,
      name: text.name,
      category: meta.category,
      icon: meta.icon,
      color: meta.color,
      plans: [
        {
          ...habit.plans[0],
          metric:
            "unit" in metric
              ? { ...metric, unit: ("unit" in text ? text.unit : undefined) || metric.unit }
              : metric,
        },
      ],
    };
  }
  function save(habit: Habit, plan: Plan) {
    update((p) => {
      const existing = p.habits.find((h) => h.id === habit.id);
      const next = existing
        ? reviseHabit(existing, habit, plan, today)
        : {
            ...habit,
            plans: [{ ...plan, from: plan.start < today ? plan.start : today }],
          };
      return {
        ...p,
        habits: existing
          ? p.habits.map((h) => (h.id === habit.id ? next : h))
          : p.habits.length < 100
            ? [...p.habits, next]
            : p.habits,
        prefs: { ...p.prefs, onboarded: true },
      };
    });
    setEditor(null);
    if (!detail) openDate(today);
  }
  const record: RecordChange = (habit, date, patch, note) => {
    if (!validDay(date) || date > today) return;
    update((p) => {
      const current = p.habits.find((h) => h.id === habit.id);
      const plan = current && planOn(current, date);
      if (!plan || !eligible(plan, date, p.vacations) || !scheduled(plan, date)) return p;
      const existing = p.records[habit.id]?.[date];
      const entries = { ...p.records[habit.id] };
      const text = note ?? existing?.note ?? "";
      const now = new Date().toISOString();
      if (patch || text) {
        const status = patch?.status ?? "note";
        entries[date] = {
          status,
          ...(status === "value" ? { value: patch?.value } : {}),
          note: text,
          createdAt: existing?.createdAt ?? now,
          updatedAt: now,
        };
      } else delete entries[date];
      return { ...p, records: { ...p.records, [habit.id]: entries } };
    });
  };
  function changeState(h: Habit, state: Plan["state"]) {
    save(h, { ...latestPlan(h), state });
  }
  function finishOnboarding() {
    const additions = selectedTemplates.map((index) => {
      const habit = createFromTemplate(index);
      const plan = latestPlan(habit);
      return targetCount === "weekdays"
        ? {
            ...habit,
            plans: [
              { ...plan, schedule: { kind: "days" as const, days: [1, 2, 3, 4, 5] } },
            ],
          }
        : habit;
    });
    update((p) => ({
      ...p,
      habits: [...p.habits, ...additions].slice(0, 100),
      prefs: { ...p.prefs, onboarded: true },
    }));
    setOnboarding(0);
    tView("today");
  }
  function move(id: string, direction: number) {
    update((p) => {
      const items = [...p.habits];
      const index = items.findIndex((h) => h.id === id);
      const target = index + direction;
      if (index < 0 || target < 0 || target >= items.length) return p;
      [items[index], items[target]] = [items[target], items[index]];
      return { ...p, habits: items };
    });
  }
  const localTime = instant
    ? new Intl.DateTimeFormat("en-GB", {
        timeZone: data.prefs.zone || undefined,
        hour: "2-digit",
        minute: "2-digit",
        hourCycle: "h23",
      }).format(instant)
    : "";
  const pendingReminders =
    instant && today
      ? [
          ...data.habits
            .filter(
              (h) =>
                h.reminder &&
                ["pending", "partial"].includes(
                  statusOn(h, data.records[h.id] ?? {}, today, today, data.vacations)
                )
            )
            .map((h) => ({ id: h.id, name: h.name, time: h.reminder })),
          {
            id: "daily",
            name: t.dailyCheckIn,
            time: data.prefs.dailyReminder,
          },
          {
            id: "weekly",
            name: t.weeklyReview,
            time:
              weekday(ordinal(today)) === data.prefs.weekStart
                ? data.prefs.weeklyReminder
                : "",
          },
        ].filter(
          (r) =>
            r.time &&
            r.time <= localTime &&
            (!snoozed[r.id] || snoozed[r.id] <= instant.getTime())
        )
      : [];
  return (
    <div
      className={"workspace-page page-width " + shared.toolkit + " " + styles.workspace}
    >
      <ToolHeader
        title="Habit Tracker"
        toolSlug="habit-tracker"
        icon={<ListChecks size={24} />}
      />
      <div className={styles.intro}>
        <p>{t.smallHabitsVisibleProgressBetter}</p>
        {state !== "loading" && (
          <span role="status">
            {state === "saved"
              ? t.savedOnThisDevice
              : state === "saving"
                ? t.saving
                : t.localStorageNeedsAttention}
          </span>
        )}
      </div>
      {(state === "error" || state === "corrupt" || state === "conflict") && (
        <div role="alert" className={styles.storageError}>
          {state === "conflict"
            ? t.anotherTabSavedANewer
            : state === "corrupt"
              ? t.savedDataCouldNotBe
              : t.changesMayOnlyBeAvailable}
          <ActionButton onClick={() => tView("settings")}>{t.settings}</ActionButton>
        </div>
      )}
      <div className={styles.topbar}>
        <nav className={styles.nav} aria-label={t.habitTrackerViews}>
          {views.map((item) => (
            <button
              type="button"
              aria-current={view === item.id ? "page" : undefined}
              key={item.id}
              onClick={() => tView(item.id)}
            >
              <item.icon size={17} aria-hidden="true" />
              {t.views[item.id]}
            </button>
          ))}
        </nav>
        <ActionButton
          variant="primary"
          disabled={!today || state === "loading" || data.habits.length >= 100}
          onClick={add}
        >
          <Plus size={16} />
          {t.addHabit}
        </ActionButton>
      </div>
      {state === "loading" || !today ? (
        <p role="status">{t.loadingYourHabits}</p>
      ) : (
        <Suspense fallback={<p role="status">{t.loadingView}</p>}>
          {view === "today" && (
            <div className={styles.main}>
              {!data.prefs.onboarded && !data.habits.length && onboarding === 0 && (
                <div className={styles.actions}>
                  <ActionButton onClick={() => setOnboarding(1)}>
                    {t.setUpWithSuggestions}
                  </ActionButton>
                  <ActionButton
                    variant="ghost"
                    onClick={() =>
                      update((p) => ({ ...p, prefs: { ...p.prefs, onboarded: true } }))
                    }
                  >
                    {t.skipSetup}
                  </ActionButton>
                </div>
              )}
              {onboarding > 0 && (
                <section className={shared.panel}>
                  <div className={styles.heading}>
                    <h2>
                      {onboarding === 1
                        ? t.chooseAGoal
                        : onboarding === 2
                          ? t.pickHabits
                          : t.startTracking}
                    </h2>
                    <ActionButton
                      onClick={() => {
                        setOnboarding(0);
                        update((p) => ({ ...p, prefs: { ...p.prefs, onboarded: true } }));
                      }}
                    >
                      {t.skip}
                    </ActionButton>
                  </div>
                  {onboarding === 1 && (
                    <div className={styles.options}>
                      {categoryIds.map((id) => (
                        <ActionButton
                          key={id}
                          aria-pressed={goal === id}
                          onClick={() => setGoal(id)}
                        >
                          {categoryLabel(id, t)}
                        </ActionButton>
                      ))}
                      <ActionButton
                        aria-pressed={goal === "custom"}
                        onClick={() => setGoal("custom")}
                      >
                        {t.customGoal}
                      </ActionButton>
                    </div>
                  )}
                  {onboarding === 2 && (
                    <div className={styles.options}>
                      {templateMeta
                        .map((template, index) => ({
                          template,
                          name: t.templates[index].name,
                          index,
                        }))
                        .sort(
                          (a, b) =>
                            Number(b.template.category === goal) -
                            Number(a.template.category === goal)
                        )
                        .map(({ name, index }) => (
                          <label key={index} className={styles.inlineLabel}>
                            <Checkbox
                              checked={selectedTemplates.includes(index)}
                              onChange={(e) =>
                                setSelectedTemplates((items) =>
                                  e.target.checked
                                    ? [...items, index]
                                    : items.filter((i) => i !== index)
                                )
                              }
                            />
                            {name}
                          </label>
                        ))}
                      <ActionButton
                        onClick={() => {
                          setOnboarding(0);
                          add();
                        }}
                      >
                        {t.createCustomHabit}
                      </ActionButton>
                    </div>
                  )}
                  {onboarding === 3 && (
                    <div className={styles.main}>
                      <CustomSelect
                        label={t.startingSchedule}
                        value={targetCount}
                        onChange={setTargetCount}
                        options={[
                          { value: "daily", label: t.everyDay },
                          { value: "weekdays", label: t.weekdays },
                        ]}
                      />
                      <p className={shared.hint}>{t.youCanAdjustSuggestedTargets}</p>
                    </div>
                  )}
                  <div className={styles.actions}>
                    {onboarding > 1 && (
                      <ActionButton onClick={() => setOnboarding(onboarding - 1)}>
                        {t.back}
                      </ActionButton>
                    )}
                    <ActionButton
                      variant="primary"
                      disabled={
                        onboarding === 1
                          ? !goal
                          : onboarding === 2 && !selectedTemplates.length
                      }
                      onClick={() =>
                        onboarding === 3
                          ? finishOnboarding()
                          : setOnboarding(onboarding + 1)
                      }
                    >
                      {onboarding === 3 ? t.startTracking : t.continue}
                    </ActionButton>
                  </div>
                </section>
              )}
              {pendingReminders.length > 0 && (
                <section className={shared.panel} aria-label={t.reminders}>
                  <h2>{t.reminders}</h2>
                  <ul className={styles.plainList}>
                    {pendingReminders.map((r) => (
                      <li key={r.id}>
                        {r.name}
                        <ActionButton
                          onClick={() =>
                            setSnoozed((previous) => ({
                              ...previous,
                              [r.id]: Date.now() + 10 * 60_000,
                            }))
                          }
                        >
                          {t.snooze10Min}
                        </ActionButton>
                      </li>
                    ))}
                  </ul>
                </section>
              )}
              <Today
                data={data}
                date={date}
                today={today}
                t={t}
                onDate={setSelectedDate}
                onAdd={add}
                onCalendar={() => tView("calendar")}
                onRecord={record}
                onHabit={showDetail}
              />
              <Reflections data={data} date={date} t={t} onUpdate={update} />
            </div>
          )}
          {view === "calendar" && (
            <Calendar
              key={calendarHabit || "all"}
              data={data}
              date={date}
              today={today}
              t={t}
              onDate={setSelectedDate}
              onOpen={openDate}
              onRecord={record}
              initialHabit={calendarHabit}
            />
          )}
          {view === "insights" && (
            <div className={styles.main}>
              <Insights data={data} today={today} t={t} />
              <ShareCard data={data} today={today} t={t} />
            </div>
          )}
          {view === "settings" && (
            <Settings data={data} today={today} t={t} onUpdate={update} />
          )}
          {view === "habits" && (
            <div className={styles.main}>
              {editor ? (
                <HabitEditor
                  key={editor.id}
                  habit={editor}
                  today={today}
                  weekStarts={data.prefs.weekStart}
                  t={t}
                  onSave={save}
                  onCancel={() => setEditor(null)}
                />
              ) : focused ? (
                (() => {
                  const plan = latestPlan(focused);
                  const records = data.records[focused.id] ?? {};
                  const history = Object.entries(records).sort(([a], [b]) =>
                    b.localeCompare(a)
                  );
                  const stats = metrics(focused, records, today, data.vacations);
                  const status = statusOn(focused, records, today, today, data.vacations);
                  return (
                    <>
                      <section className={shared.panel}>
                        <div className={styles.heading}>
                          <h2>{focused.name}</h2>
                          <ActionButton onClick={() => setDetail("")}>
                            {t.allHabits}
                          </ActionButton>
                        </div>
                        <p>
                          {[
                            categoryLabel(focused.category, t),
                            focused.routine,
                            scheduleLabel(plan, t),
                            statusLabel(status, t),
                            "target" in plan.metric
                              ? plan.metric.target +
                                " " +
                                ("unit" in plan.metric ? plan.metric.unit : t.min)
                              : "",
                          ]
                            .filter(Boolean)
                            .join(" · ")}
                        </p>
                        {focused.description && <p>{focused.description}</p>}
                        {focused.cue && <p>{focused.cue}</p>}
                        <dl className={styles.statLine}>
                          <div>
                            <dt>{t.currentStreak}</dt>
                            <dd>{stats.current}</dd>
                          </div>
                          <div>
                            <dt>{t.longestStreak}</dt>
                            <dd>{stats.longest}</dd>
                          </div>
                          <div>
                            <dt>{t.previousStreak}</dt>
                            <dd>{stats.previous}</dd>
                          </div>
                          <div>
                            <dt>{t.consistency}</dt>
                            <dd>{percentLabel(stats.rate ?? stats.periodRate)}</dd>
                          </div>
                          <div>
                            <dt>{t.successfulCheckIns}</dt>
                            <dd>{stats.completed}</dd>
                          </div>
                          <div>
                            <dt>{t.successfulPeriods}</dt>
                            <dd>{stats.achievedPeriods}</dd>
                          </div>
                        </dl>
                        <div className={styles.actions}>
                          <ActionButton onClick={() => setEditor(focused)}>
                            {t.editHabit}
                          </ActionButton>
                          <ActionButton
                            onClick={() => {
                              tView("calendar");
                              setCalendarHabit(focused.id);
                            }}
                          >
                            {t.annualHeatmap}
                          </ActionButton>
                          <ActionButton
                            onClick={() =>
                              changeState(
                                focused,
                                plan.state === "active" ? "paused" : "active"
                              )
                            }
                          >
                            {plan.state === "active" ? t.pauseHabit : t.resumeHabit}
                          </ActionButton>
                          {plan.state !== "archived" && (
                            <ActionButton
                              onClick={() => changeState(focused, "archived")}
                            >
                              {t.archive}
                            </ActionButton>
                          )}
                          <ActionButton
                            disabled={data.habits.length >= 100}
                            onClick={() => {
                              const copy = newHabit(today);
                              setEditor({
                                ...focused,
                                id: copy.id,
                                createdAt: copy.createdAt,
                                updatedAt: copy.updatedAt,
                                name: focused.name.slice(0, 61) + t.copy,
                                plans: [
                                  {
                                    ...plan,
                                    from: today,
                                    start: today,
                                    end: "",
                                    state: "active",
                                  },
                                ],
                              });
                            }}
                          >
                            {t.duplicate}
                          </ActionButton>
                          <ActionButton
                            variant="danger"
                            onClick={() => setRemove(focused)}
                          >
                            {t.delete}
                          </ActionButton>
                        </div>
                        {plan.metric.kind === "duration" && (
                          <p className={shared.hint}>
                            {t.trackTimeWith}
                            <Link href="/tools/pomodoro">Pomodoro</Link> ·{" "}
                            <Link href="/tools/timer">Timer</Link> ·{" "}
                            <Link href="/tools/stopwatch">Stopwatch</Link>
                            {t.thenEnterTheMinutesIn}
                          </p>
                        )}
                      </section>
                      {data.prefs.celebrations && stats.completed > 0 && (
                        <section className={shared.panel}>
                          <h2>{t.milestones}</h2>
                          <ul className={styles.legend}>
                            {[
                              [stats.completed >= 1, t.firstCheckIn],
                              [stats.achievedPeriods >= 1, t.firstTargetPeriod],
                              [stats.longest >= 7, t.label7InARow],
                              [stats.longest >= 30, t.label30InARow],
                              [stats.completed >= 100, t.label100CheckIns],
                            ].map(
                              ([earned, label]) =>
                                earned && (
                                  <li key={String(label)}>
                                    <span data-status="done">✓</span>
                                    {label}
                                  </li>
                                )
                            )}
                          </ul>
                        </section>
                      )}
                      <section className={shared.panel}>
                        <h2>{t.checkInHistory}</h2>
                        {!history.length && (
                          <p className={shared.hint}>{t.noRecordsYet}</p>
                        )}
                        <ul className={styles.plainList}>
                          {history.slice(0, historyCount).map(([day, entry]) => (
                            <li key={day}>
                              <div>
                                {day} ·{" "}
                                {statusLabel(
                                  statusOn(focused, records, day, today, data.vacations),
                                  t
                                )}{" "}
                                {entry.value ?? ""}
                                {entry.note && <p>{entry.note}</p>}
                              </div>
                              <ActionButton
                                disabled={day > today}
                                onClick={() => openDate(day)}
                              >
                                {t.openDay}
                              </ActionButton>
                            </li>
                          ))}
                        </ul>
                        {history.length > historyCount && (
                          <ActionButton
                            onClick={() => setHistoryCount(historyCount + 14)}
                          >
                            {t.moreRecords}
                          </ActionButton>
                        )}
                      </section>
                      <Insights data={data} today={today} t={t} selected={focused.id} />
                    </>
                  );
                })()
              ) : (
                <>
                  <section className={shared.panel}>
                    <h2>{t.manageHabits}</h2>
                    {!data.habits.length && (
                      <p className={shared.hint}>{t.createAHabitOrMake}</p>
                    )}
                    <ul className={styles.plainList}>
                      {data.habits.map((h, i) => {
                        const Icon = habitIcons[h.icon];
                        const plan = latestPlan(h);
                        return (
                          <li key={h.id}>
                            <div className={styles.rowMain}>
                              <span className={styles.habitIcon} data-color={h.color}>
                                <Icon size={18} />
                              </span>
                              <div className={styles.habitText}>
                                <button
                                  className={styles.textButton}
                                  type="button"
                                  onClick={() => showDetail(h.id)}
                                >
                                  {h.name}
                                </button>
                                <small>
                                  {scheduleLabel(plan, t)} ·{" "}
                                  {plan.state === "paused"
                                    ? t.paused
                                    : plan.state === "archived"
                                      ? t.archived
                                      : t.active}
                                  {h.routine ? " · " + h.routine : ""}
                                </small>
                              </div>
                            </div>
                            <div className={styles.actions}>
                              <ActionButton
                                iconOnly
                                title={t.moveUp + " " + h.name}
                                disabled={i === 0}
                                onClick={() => move(h.id, -1)}
                              >
                                <ArrowUp size={16} />
                              </ActionButton>
                              <ActionButton
                                iconOnly
                                title={t.moveDown + " " + h.name}
                                disabled={i === data.habits.length - 1}
                                onClick={() => move(h.id, 1)}
                              >
                                <ArrowDown size={16} />
                              </ActionButton>
                            </div>
                          </li>
                        );
                      })}
                    </ul>
                  </section>
                  <section className={shared.panel}>
                    <h2>{t.habitTemplates}</h2>
                    <div className={styles.templates}>
                      {templateMeta.map((_, i) => {
                        const name = t.templates[i].name;
                        return (
                          <ActionButton
                            disabled={data.habits.length >= 100}
                            key={name}
                            onClick={() => setEditor(createFromTemplate(i))}
                          >
                            {name}
                          </ActionButton>
                        );
                      })}
                    </div>
                  </section>
                  <ChallengeBoard
                    data={data}
                    today={today}
                    t={t}
                    onUpdate={update}
                    onOpen={openDate}
                  />
                </>
              )}
            </div>
          )}
        </Suspense>
      )}
      <ConfirmDialog
        open={!!remove}
        onClose={() => setRemove(null)}
        title={t.permanentlyDeleteThisHabit}
        confirmLabel={t.deleteHabit}
        description={t.itsEntireCheckInHistory}
        onConfirm={() => {
          if (remove) {
            update((p) => {
              const records = { ...p.records };
              delete records[remove.id];
              const challenges = p.challenges
                .map((c) => ({ ...c, habits: c.habits.filter((id) => id !== remove.id) }))
                .filter((c) => c.habits.length);
              return {
                ...p,
                habits: p.habits.filter((h) => h.id !== remove.id),
                records,
                challenges,
              };
            });
            setDetail("");
          }
          setRemove(null);
        }}
      />
    </div>
  );
}
