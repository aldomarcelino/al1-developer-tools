"use client";

import { useToolFile, stageToolFile, type StagedToolFile } from "@/hooks/use-tool-file";
import { Checkbox } from "@/components/ui/checkbox";
import { lazy, Suspense, useEffect, useRef, useState, type ReactNode } from "react";
import Link from "next/link";
import {
  Archive,
  ArrowLeft,
  BriefcaseBusiness,
  CalendarCheck2,
  CalendarDays,
  ChartNoAxesCombined,
  ChevronLeft,
  ChevronRight,
  CircleCheck,
  Copy,
  GripVertical,
  ListChecks,
  Pause,
  Pencil,
  Play,
  Plus,
  Settings2,
  Trash2,
} from "lucide-react";
import { Alert } from "@/components/ui/alert";
import { SegmentedTabs } from "@/components/ui/segmented-tabs";
import { Snackbar } from "@/components/ui/snackbar";
import { useSnackbar } from "@/hooks/use-snackbar";
import { ActionButton } from "@/components/ui/action-button";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { useI18n } from "@/lib/i18n/context";
import shared from "@/styles/shared/toolkit.module.css";
import {
  categoryLabel,
  habitIcons,
  percentLabel,
  progressFillProps,
  scheduleLabel,
  statusLabel,
  templateMeta,
} from "../lib/labels";
import { displayDate, ordinal, trackingDay, validDay, weekday } from "../lib/dates";
import { eligible, metrics, planOn, scheduled, statusOn } from "../lib/engine";
import {
  categoryIds,
  latestPlan,
  newHabit,
  reviseHabit,
  type Habit,
  type Plan,
} from "../lib/model";
import { HabitLanding } from "./habit-landing";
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
const validViews = new Set<View>(views.map((v) => v.id));

function parseView(value: string | null): View {
  return value && validViews.has(value as View) ? (value as View) : "today";
}

function syncTabParam(next: View) {
  if (typeof window === "undefined") return;
  const url = new URL(window.location.href);
  url.searchParams.set("tab", next);
  if (next !== "calendar") {
    url.searchParams.delete("view");
    url.searchParams.delete("grouped");
  }
  if (url.href !== window.location.href) {
    window.history.replaceState(null, "", url);
  }
}

export function HabitWorkspace({ children }: { children: ReactNode }) {
  const { t: i18n, locale } = useI18n();
  const t = i18n.habitTracker;
  const { data, state, update } = useHabitStore();
  const { snackbar, showSnackbar, dismissSnackbar } = useSnackbar();
  const [inWorkspace, setInWorkspace] = useState(false);
  const pageRef = useRef<HTMLDivElement>(null);
  const previousMode = useRef(false);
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
  const [targetCount, setTargetCount] = useState<"daily" | "weekdays">("daily");
  const [historyPage, setHistoryPage] = useState(1);
  const [snoozed, setSnoozed] = useState<Record<string, number>>({});
  const [draggedHabitId, setDraggedHabitId] = useState<string | null>(null);
  const lastSwapRef = useRef<{ id: string; at: number } | null>(null);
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
    setOnboarding(0);
    syncTabParam(next);
  };
  useEffect(() => {
    const readMode = () => {
      const edit = window.location.hash === "#edit";
      const params = new URLSearchParams(window.location.search);
      setInWorkspace(edit);
      setView(edit ? parseView(params.get("tab")) : "today");
      setEditor(null);
      setDetail("");
      setCalendarHabit("");
      setSelectedDate("");
      setOnboarding(0);
      setRemove(null);
    };
    readMode();
    window.addEventListener("hashchange", readMode);
    window.addEventListener("popstate", readMode);
    return () => {
      window.removeEventListener("hashchange", readMode);
      window.removeEventListener("popstate", readMode);
    };
  }, []);

  useEffect(() => {
    if (previousMode.current === inWorkspace) return;
    previousMode.current = inWorkspace;
    pageRef.current?.focus({ preventScroll: true });
    window.scrollTo({ top: 0, behavior: "instant" });
  }, [inWorkspace]);

  const [stagedFile, setStagedFile] = useState<StagedToolFile>();
  useToolFile("habit-tracker", (file) => {
    setStagedFile(stageToolFile(file));
    openWorkspace();
    setView("settings");
  });

  function openWorkspace(setup = false) {
    const url = new URL(window.location.href);
    url.hash = "edit";
    url.searchParams.set("tab", "today");
    url.searchParams.delete("view");
    url.searchParams.delete("grouped");
    if (url.href !== window.location.href) window.history.pushState(null, "", url);
    setSelectedDate("");
    setView("today");
    setEditor(null);
    setDetail("");
    setCalendarHabit("");
    setOnboarding(setup ? 1 : 0);
    setInWorkspace(true);
  }
  function closeWorkspace() {
    const url = new URL(window.location.href);
    url.hash = "";
    url.searchParams.delete("tab");
    url.searchParams.delete("view");
    url.searchParams.delete("grouped");
    if (url.href !== window.location.href) window.history.replaceState(null, "", url);
    setInWorkspace(false);
    setView("today");
    setEditor(null);
    setOnboarding(0);
  }

  const openDate = (value: string) => {
    setSelectedDate(value);
    tView("today");
  };
  const showDetail = (id: string) => {
    setView("habits");
    setDetail(id);
    setHistoryPage(1);
    setEditor(null);
    syncTabParam("habits");
  };
  useEffect(() => {
    if (editor) window.scrollTo({ top: 0, behavior: "instant" });
  }, [editor]);
  const add = () => {
    setOnboarding(0);
    setView("habits");
    setDetail("");
    setEditor(newHabit(today));
    syncTabParam("habits");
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
              ? {
                  ...metric,
                  unit: ("unit" in text ? text.unit : undefined) || metric.unit,
                }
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
    showSnackbar(t.landing.habitSaved, "success");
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
      if ((patch && patch.status !== "note") || text) {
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
    showSnackbar(t.landing.setupDone, "success");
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
  function reorderHabit(fromId: string, toId: string) {
    if (fromId === toId) return;
    update((p) => {
      const items = [...p.habits];
      const fromIndex = items.findIndex((h) => h.id === fromId);
      const toIndex = items.findIndex((h) => h.id === toId);
      if (fromIndex < 0 || toIndex < 0) return p;
      const [moved] = items.splice(fromIndex, 1);
      items.splice(toIndex, 0, moved);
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
  const pageClass = `workspace-page page-width ${shared.toolkit} ${styles.workspace}`;
  if (!inWorkspace) {
    return (
      <>
        <div className={pageClass} ref={pageRef} tabIndex={-1}>
          <HabitLanding
            t={t}
            ready={state !== "loading" && Boolean(today)}
            hasHabits={data.habits.length > 0}
            onStart={() => openWorkspace()}
            onSetup={() => openWorkspace(true)}
          />
        </div>
        {children}
      </>
    );
  }

  const storageIssue =
    state === "conflict"
      ? t.anotherTabSavedANewer
      : state === "corrupt"
        ? t.savedDataCouldNotBe
        : state === "error"
          ? t.changesMayOnlyBeAvailable
          : null;

  return (
    <div
      className={`${pageClass} ${styles.workspaceFull}`}
      ref={pageRef}
      tabIndex={-1}
      role="region"
      aria-label={t.landing.title}
    >
      <div className={styles.fullShell} data-wide={view === "calendar" || undefined}>
        <div className={styles.topbar}>
          <div className={styles.topbarLead}>
            <ActionButton
              size="sm"
              variant="ghost"
              iconOnly
              aria-label={t.back}
              title={t.back}
              onClick={closeWorkspace}
            >
              <ArrowLeft size={17} aria-hidden="true" />
            </ActionButton>
            <SegmentedTabs<View>
              ariaLabel={t.habitTrackerViews}
              value={view}
              onChange={tView}
              size="sm"
              mobileSize="xs"
              options={views.map(({ id, icon: Icon }) => ({
                value: id,
                label: (
                  <>
                    <Icon size={15} aria-hidden="true" />
                    {t.views[id]}
                  </>
                ),
              }))}
            />
          </div>
          {!editor &&
            view !== "settings" &&
            (view === "habits" || (data.habits.length > 0 && !onboarding)) && (
              <ActionButton
                variant="primary"
                size="sm"
                disabled={!today || state === "loading" || data.habits.length >= 100}
                onClick={add}
              >
                <Plus size={16} />
                {t.addHabit}
              </ActionButton>
            )}
        </div>
        {state === "loading" || !today ? (
          <p role="status">{t.loadingYourHabits}</p>
        ) : (
          <Suspense fallback={<p role="status">{t.loadingView}</p>}>
            {view === "today" && (
              <div className={styles.main}>
                {onboarding > 0 ? (
                  <section
                    className={`${shared.panel} ${styles.sectionStack} ${styles.onboardingCard}`}
                  >
                    <div className={styles.heading}>
                      <h2>
                        <small className={styles.setupStep}>
                          {t.setupStep.replace("{step}", String(onboarding))}
                        </small>
                        {onboarding === 1
                          ? t.chooseAGoal
                          : onboarding === 2
                            ? t.pickHabits
                            : t.startTracking}
                      </h2>
                      <ActionButton
                        variant="ghost"
                        onClick={() => {
                          setOnboarding(0);
                          update((p) => ({
                            ...p,
                            prefs: { ...p.prefs, onboarded: true },
                          }));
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
                      <div className={styles.templateCheckGrid}>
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
                          .map(({ template, name, index }) => {
                            const Icon = habitIcons[template.icon];
                            const selected = selectedTemplates.includes(index);
                            return (
                              <label
                                key={index}
                                className={styles.templateCheckCard}
                                data-selected={selected || undefined}
                              >
                                <Checkbox
                                  checked={selected}
                                  onChange={(e) =>
                                    setSelectedTemplates((items) =>
                                      e.target.checked
                                        ? [...items, index]
                                        : items.filter((i) => i !== index)
                                    )
                                  }
                                />
                                <span
                                  className={styles.habitIcon}
                                  data-color={template.color}
                                >
                                  <Icon size={16} aria-hidden="true" />
                                </span>
                                <span>{name}</span>
                              </label>
                            );
                          })}
                      </div>
                    )}
                    {onboarding === 3 && (
                      <div className={styles.main}>
                        <div
                          className={styles.scheduleChoiceGrid}
                          role="group"
                          aria-label={t.startingSchedule}
                        >
                          <button
                            type="button"
                            className={styles.scheduleChoiceCard}
                            aria-pressed={targetCount === "daily"}
                            onClick={() => setTargetCount("daily")}
                          >
                            <span
                              className={styles.scheduleChoiceIcon}
                              aria-hidden="true"
                            >
                              <CalendarCheck2 size={18} />
                            </span>
                            <span className={styles.scheduleChoiceText}>
                              <strong>{t.everyDay}</strong>
                              <small>{t.schedules.daily}</small>
                            </span>
                          </button>
                          <button
                            type="button"
                            className={styles.scheduleChoiceCard}
                            aria-pressed={targetCount === "weekdays"}
                            onClick={() => setTargetCount("weekdays")}
                          >
                            <span
                              className={styles.scheduleChoiceIcon}
                              aria-hidden="true"
                            >
                              <BriefcaseBusiness size={18} />
                            </span>
                            <span className={styles.scheduleChoiceText}>
                              <strong>{t.weekdays}</strong>
                              <small>{t.schedules.days}</small>
                            </span>
                          </button>
                        </div>
                        <p className={shared.hint}>{t.youCanAdjustSuggestedTargets}</p>
                      </div>
                    )}
                    <div className={styles.onboardingFooter}>
                      <div className={styles.actions}>
                        {onboarding > 1 && (
                          <ActionButton onClick={() => setOnboarding(onboarding - 1)}>
                            {t.back}
                          </ActionButton>
                        )}
                        {onboarding === 2 && (
                          <ActionButton
                            variant="ghost"
                            onClick={() => {
                              setOnboarding(0);
                              add();
                            }}
                          >
                            {t.createCustomHabit}
                          </ActionButton>
                        )}
                      </div>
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
                ) : (
                  <>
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
                      onSetup={!data.prefs.onboarded ? () => setOnboarding(1) : undefined}
                      onQuickTemplate={(idx) => {
                        const created = createFromTemplate(idx);
                        save(created, latestPlan(created));
                      }}
                      onCalendar={() => tView("calendar")}
                      onRecord={record}
                      onHabit={showDetail}
                    />
                    <Reflections data={data} date={date} t={t} onUpdate={update} />
                  </>
                )}
              </div>
            )}
            {view === "calendar" && data.habits.length > 0 && (
              <Calendar
                key={calendarHabit || "all"}
                data={data}
                date={date}
                today={today}
                t={t}
                onDate={setSelectedDate}
                onOpen={openDate}
                onRecord={record}
                onNotify={showSnackbar}
                initialHabit={calendarHabit}
              />
            )}
            {(view === "calendar" || view === "insights") && !data.habits.length && (
              <section className={`${shared.panel} ${styles.sectionStack}`}>
                <h2>{view === "calendar" ? t.trackingCalendar : t.progressInsights}</h2>
                <p>{view === "calendar" ? t.emptyCalendar : t.emptyInsights}</p>
                <ActionButton variant="primary" onClick={add}>
                  <Plus size={16} />
                  {t.addHabit}
                </ActionButton>
              </section>
            )}
            {view === "insights" && data.habits.length > 0 && (
              <div className={styles.main}>
                <Insights data={data} today={today} t={t} />
                <ShareCard data={data} today={today} t={t} onNotify={showSnackbar} />
              </div>
            )}
            {view === "settings" && (
              <Settings
                stagedFile={stagedFile}
                data={data}
                today={today}
                t={t}
                onUpdate={update}
                onNotify={showSnackbar}
              />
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
                    const FocusedIcon = habitIcons[focused.icon];
                    const records = data.records[focused.id] ?? {};
                    const history = Object.entries(records).sort(([a], [b]) =>
                      b.localeCompare(a)
                    );
                    const historyPageSize = 10;
                    const historyTotalPages = Math.max(
                      1,
                      Math.ceil(history.length / historyPageSize)
                    );
                    const safeHistoryPage = Math.min(historyPage, historyTotalPages);
                    const historyStart = (safeHistoryPage - 1) * historyPageSize;
                    const visibleHistory = history.slice(
                      historyStart,
                      historyStart + historyPageSize
                    );
                    const pageNumbers: (number | "dots-left" | "dots-right")[] = [];
                    for (let p = 1; p <= historyTotalPages; p++) {
                      if (
                        p === 1 ||
                        p === historyTotalPages ||
                        Math.abs(p - safeHistoryPage) <= 1
                      ) {
                        pageNumbers.push(p);
                      } else if (
                        p < safeHistoryPage &&
                        !pageNumbers.includes("dots-left")
                      ) {
                        pageNumbers.push("dots-left");
                      } else if (
                        p > safeHistoryPage &&
                        !pageNumbers.includes("dots-right")
                      ) {
                        pageNumbers.push("dots-right");
                      }
                    }
                    const stats = metrics(focused, records, today, data.vacations);
                    const status = statusOn(
                      focused,
                      records,
                      today,
                      today,
                      data.vacations
                    );
                    const detailTags = [
                      categoryLabel(focused.category, t),
                      focused.routine,
                      scheduleLabel(plan, t),
                      statusLabel(status, t),
                      "target" in plan.metric
                        ? plan.metric.target +
                          " " +
                          ("unit" in plan.metric ? plan.metric.unit : t.min)
                        : "",
                    ].filter(Boolean);
                    const stateLabel =
                      plan.state === "paused"
                        ? t.paused
                        : plan.state === "archived"
                          ? t.archived
                          : t.active;
                    return (
                      <>
                        <section className={`${shared.panel} ${styles.sectionStack}`}>
                          <div className={styles.detailHeader}>
                            <div className={styles.detailHeroTitle}>
                              <span
                                className={styles.habitIcon}
                                data-color={focused.color}
                                aria-hidden="true"
                              >
                                <FocusedIcon size={20} />
                              </span>
                              <div className={styles.detailTitleStack}>
                                <div className={styles.detailTitleLine}>
                                  <h2>{focused.name}</h2>
                                  <span
                                    className={styles.detailStateBadge}
                                    data-state={plan.state}
                                  >
                                    {stateLabel}
                                  </span>
                                </div>
                                {detailTags.length > 0 && (
                                  <div className={styles.detailMetaList}>
                                    {detailTags.map((tag) => (
                                      <span key={tag} className={styles.detailMetaChip}>
                                        {tag}
                                      </span>
                                    ))}
                                  </div>
                                )}
                              </div>
                            </div>
                            <div className={styles.actions}>
                              <ActionButton
                                size="sm"
                                variant="ghost"
                                onClick={() => setDetail("")}
                              >
                                <ArrowLeft size={15} aria-hidden="true" />
                                {t.allHabits}
                              </ActionButton>
                              <ActionButton
                                size="sm"
                                variant="primary"
                                onClick={() => setEditor(focused)}
                              >
                                <Pencil size={15} aria-hidden="true" />
                                {t.editHabit}
                              </ActionButton>
                            </div>
                          </div>
                          {(focused.description || focused.cue) && (
                            <div className={styles.detailNotes}>
                              {focused.description && <p>{focused.description}</p>}
                              {focused.cue && (
                                <p className={styles.detailCue}>{focused.cue}</p>
                              )}
                            </div>
                          )}
                          <dl className={styles.statLine}>
                            <div data-accent={stats.current > 0 || undefined}>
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
                            <ActionButton
                              size="sm"
                              onClick={() => {
                                tView("calendar");
                                setCalendarHabit(focused.id);
                              }}
                            >
                              <CalendarDays size={15} aria-hidden="true" />
                              {t.annualHeatmap}
                            </ActionButton>
                            <ActionButton
                              size="sm"
                              onClick={() =>
                                changeState(
                                  focused,
                                  plan.state === "active" ? "paused" : "active"
                                )
                              }
                            >
                              {plan.state === "active" ? (
                                <Pause size={15} aria-hidden="true" />
                              ) : (
                                <Play size={15} aria-hidden="true" />
                              )}
                              {plan.state === "active" ? t.pauseHabit : t.resumeHabit}
                            </ActionButton>
                            {plan.state !== "archived" && (
                              <ActionButton
                                size="sm"
                                onClick={() => changeState(focused, "archived")}
                              >
                                <Archive size={15} aria-hidden="true" />
                                {t.archive}
                              </ActionButton>
                            )}
                            <ActionButton
                              size="sm"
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
                              <Copy size={15} aria-hidden="true" />
                              {t.duplicate}
                            </ActionButton>
                            <ActionButton
                              size="sm"
                              variant="danger"
                              onClick={() => setRemove(focused)}
                            >
                              <Trash2 size={15} aria-hidden="true" />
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
                          <section className={`${shared.panel} ${styles.sectionStack}`}>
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
                        <section className={`${shared.panel} ${styles.sectionStack}`}>
                          <div className={styles.heading}>
                            <h2>{t.checkInHistory}</h2>
                            {history.length > 0 && (
                              <span className={styles.matrixProgressBadge}>
                                {historyStart + 1}–{historyStart + visibleHistory.length}{" "}
                                / {history.length}
                              </span>
                            )}
                          </div>
                          {!history.length && (
                            <p className={shared.hint}>{t.noRecordsYet}</p>
                          )}
                          <ul className={styles.plainList}>
                            {visibleHistory.map(([day, entry]) => {
                              const dayStatus = statusOn(
                                focused,
                                records,
                                day,
                                today,
                                data.vacations
                              );
                              const dayPlan = planOn(focused, day);
                              const dayRate =
                                dayStatus === "progressed" &&
                                dayPlan &&
                                "target" in dayPlan.metric &&
                                dayPlan.metric.target > 0 &&
                                entry.value !== undefined
                                  ? entry.value / dayPlan.metric.target
                                  : null;
                              return (
                                <li key={day}>
                                  <div className={styles.historyMeta}>
                                    <div className={styles.historyLine}>
                                      <strong>
                                        {displayDate(day, locale, {
                                          dateStyle: "medium",
                                        })}
                                      </strong>
                                      <span
                                        className={styles.historyStatusBadge}
                                        data-status={dayStatus}
                                        {...(dayStatus === "progressed"
                                          ? progressFillProps(dayRate)
                                          : {})}
                                      >
                                        {statusLabel(dayStatus, t)}
                                        {entry.value !== undefined
                                          ? ` · ${entry.value}${
                                              "unit" in plan.metric && plan.metric.unit
                                                ? " " + plan.metric.unit
                                                : plan.metric.kind === "duration"
                                                  ? " " + t.min
                                                  : ""
                                            }`
                                          : ""}
                                      </span>
                                    </div>
                                    {entry.note && (
                                      <p className={styles.historyNote}>{entry.note}</p>
                                    )}
                                  </div>
                                  <ActionButton
                                    size="sm"
                                    disabled={day > today}
                                    onClick={() => openDate(day)}
                                  >
                                    {t.openDay}
                                  </ActionButton>
                                </li>
                              );
                            })}
                          </ul>
                          {historyTotalPages > 1 && (
                            <nav
                              className={styles.historyPagination}
                              aria-label={t.checkInHistory}
                            >
                              <ActionButton
                                size="sm"
                                iconOnly
                                title={t.previous}
                                aria-label={t.previous}
                                disabled={safeHistoryPage <= 1}
                                onClick={() =>
                                  setHistoryPage(Math.max(1, safeHistoryPage - 1))
                                }
                              >
                                <ChevronLeft size={16} aria-hidden="true" />
                              </ActionButton>
                              <div className={styles.historyPageNumbers}>
                                {pageNumbers.map((item) =>
                                  typeof item === "number" ? (
                                    <ActionButton
                                      key={item}
                                      size="sm"
                                      data-active={item === safeHistoryPage || undefined}
                                      aria-current={
                                        item === safeHistoryPage ? "page" : undefined
                                      }
                                      onClick={() => setHistoryPage(item)}
                                    >
                                      {item}
                                    </ActionButton>
                                  ) : (
                                    <span key={item} className={styles.historyDots}>
                                      …
                                    </span>
                                  )
                                )}
                              </div>
                              <ActionButton
                                size="sm"
                                iconOnly
                                title={t.next}
                                aria-label={t.next}
                                disabled={safeHistoryPage >= historyTotalPages}
                                onClick={() =>
                                  setHistoryPage(
                                    Math.min(historyTotalPages, safeHistoryPage + 1)
                                  )
                                }
                              >
                                <ChevronRight size={16} aria-hidden="true" />
                              </ActionButton>
                            </nav>
                          )}
                        </section>
                        <Insights data={data} today={today} t={t} selected={focused.id} />
                      </>
                    );
                  })()
                ) : (
                  <>
                    <section className={`${shared.panel} ${styles.sectionStack}`}>
                      <h2>{t.manageHabits}</h2>
                      {!data.habits.length && (
                        <p className={shared.hint}>{t.createAHabitOrMake}</p>
                      )}
                      <ul className={`${styles.plainList} ${styles.manageList}`}>
                        {data.habits.map((h) => {
                          const Icon = habitIcons[h.icon];
                          const plan = latestPlan(h);
                          const isDragging = draggedHabitId === h.id;
                          return (
                            <li
                              key={h.id}
                              draggable={data.habits.length > 1}
                              data-dragging={isDragging || undefined}
                              onDragStart={(e) => {
                                e.dataTransfer.setData("text/plain", h.id);
                                e.dataTransfer.effectAllowed = "move";
                                lastSwapRef.current = null;
                                setDraggedHabitId(h.id);
                              }}
                              onDragOver={(e) => {
                                if (!draggedHabitId) return;
                                e.preventDefault();
                                e.dataTransfer.dropEffect = "move";
                                if (draggedHabitId === h.id) return;
                                const now = Date.now();
                                if (
                                  lastSwapRef.current &&
                                  lastSwapRef.current.id === h.id &&
                                  now - lastSwapRef.current.at < 120
                                ) {
                                  return;
                                }
                                lastSwapRef.current = { id: h.id, at: now };
                                reorderHabit(draggedHabitId, h.id);
                              }}
                              onDrop={(e) => {
                                e.preventDefault();
                                lastSwapRef.current = null;
                                setDraggedHabitId(null);
                              }}
                              onDragEnd={() => {
                                lastSwapRef.current = null;
                                setDraggedHabitId(null);
                              }}
                            >
                              <div className={styles.rowMain}>
                                {data.habits.length > 1 && (
                                  <button
                                    type="button"
                                    className={styles.dragHandle}
                                    aria-label={`${t.moveUp} / ${t.moveDown} ${h.name}`}
                                    title={`${t.moveUp} / ${t.moveDown}`}
                                    onKeyDown={(e) => {
                                      if (e.key === "ArrowUp") {
                                        e.preventDefault();
                                        move(h.id, -1);
                                      } else if (e.key === "ArrowDown") {
                                        e.preventDefault();
                                        move(h.id, 1);
                                      }
                                    }}
                                  >
                                    <GripVertical size={18} aria-hidden="true" />
                                  </button>
                                )}
                                <span className={styles.habitIcon} data-color={h.color}>
                                  <Icon size={18} />
                                </span>
                                <div className={styles.habitText}>
                                  <button
                                    type="button"
                                    className={styles.habitTitleButton}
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
                            </li>
                          );
                        })}
                      </ul>
                    </section>
                    <section className={`${shared.panel} ${styles.sectionStack}`}>
                      <h2>{t.habitTemplates}</h2>
                      <div className={styles.actions}>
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
        {storageIssue && (
          <Alert
            variant="warning"
            action={
              <ActionButton onClick={() => tView("settings")}>{t.settings}</ActionButton>
            }
          >
            {storageIssue}
          </Alert>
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
                  .map((c) => ({
                    ...c,
                    habits: c.habits.filter((id) => id !== remove.id),
                  }))
                  .filter((c) => c.habits.length);
                return {
                  ...p,
                  habits: p.habits.filter((h) => h.id !== remove.id),
                  records,
                  challenges,
                };
              });
              setDetail("");
              showSnackbar(t.landing.habitDeleted, "info");
            }
            setRemove(null);
          }}
        />
        <Snackbar snackbar={snackbar} onDismiss={dismissSnackbar} />
      </div>
    </div>
  );
}
