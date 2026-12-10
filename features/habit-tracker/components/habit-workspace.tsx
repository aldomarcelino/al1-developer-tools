"use client";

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
  type Translate,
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
  { id: "today", en: "Today", idLabel: "Hari Ini", icon: CircleCheck },
  { id: "calendar", en: "Calendar", idLabel: "Kalender", icon: CalendarDays },
  { id: "insights", en: "Insights", idLabel: "Analisis", icon: ChartNoAxesCombined },
  { id: "habits", en: "Habits", idLabel: "Kebiasaan", icon: ListChecks },
  { id: "settings", en: "Settings", idLabel: "Pengaturan", icon: Settings2 },
] as const;
type View = (typeof views)[number]["id"];

export function HabitWorkspace() {
  const { locale, t: i18n } = useI18n();
  const dict = i18n.habitTracker;
  const t: Translate = (en, id) => (locale === "id" ? id : en);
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
    const text = dict.templates[index];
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
            name: t("Daily check-in", "Check-in harian"),
            time: data.prefs.dailyReminder,
          },
          {
            id: "weekly",
            name: t("Weekly review", "Tinjauan mingguan"),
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
        <p>
          {t(
            "Small habits. Visible progress. Better every day.",
            "Kebiasaan kecil. Progres terlihat. Lebih baik setiap hari."
          )}
        </p>
        {state !== "loading" && (
          <span role="status">
            {state === "saved"
              ? t("Saved on this device", "Tersimpan di perangkat ini")
              : state === "saving"
                ? t("Saving…", "Menyimpan…")
                : t("Local storage needs attention", "Penyimpanan lokal perlu diperiksa")}
          </span>
        )}
      </div>
      {(state === "error" || state === "corrupt" || state === "conflict") && (
        <div role="alert" className={styles.storageError}>
          {state === "conflict"
            ? t(
                "Another tab saved a newer version. Back up this tab before reloading.",
                "Tab lain menyimpan versi baru. Cadangkan tab ini sebelum memuat ulang."
              )
            : state === "corrupt"
              ? t(
                  "Saved data could not be read. Restore a backup or explicitly clear local data in Settings.",
                  "Data lokal tidak dapat dibaca. Pulihkan cadangan atau hapus data lokal dari Pengaturan."
                )
              : t(
                  "Changes may only be available in this tab. Download a backup in Settings.",
                  "Perubahan mungkin hanya tersedia di tab ini. Unduh cadangan dari Pengaturan."
                )}
          <ActionButton onClick={() => tView("settings")}>
            {t("Settings", "Pengaturan")}
          </ActionButton>
        </div>
      )}
      <div className={styles.topbar}>
        <nav
          className={styles.nav}
          aria-label={t("Habit Tracker views", "Tampilan Habit Tracker")}
        >
          {views.map((item) => (
            <button
              type="button"
              aria-current={view === item.id ? "page" : undefined}
              key={item.id}
              onClick={() => tView(item.id)}
            >
              <item.icon size={17} aria-hidden="true" />
              {t(item.en, item.idLabel)}
            </button>
          ))}
        </nav>
        <ActionButton
          variant="primary"
          disabled={!today || state === "loading" || data.habits.length >= 100}
          onClick={add}
        >
          <Plus size={16} />
          {t("Add habit", "Tambah kebiasaan")}
        </ActionButton>
      </div>
      {state === "loading" || !today ? (
        <p role="status">{t("Loading your habits…", "Memuat kebiasaan…")}</p>
      ) : (
        <Suspense
          fallback={<p role="status">{t("Loading view…", "Memuat tampilan…")}</p>}
        >
          {view === "today" && (
            <div className={styles.main}>
              {!data.prefs.onboarded && !data.habits.length && onboarding === 0 && (
                <div className={styles.actions}>
                  <ActionButton onClick={() => setOnboarding(1)}>
                    {t("Set up with suggestions", "Mulai dengan saran")}
                  </ActionButton>
                  <ActionButton
                    variant="ghost"
                    onClick={() =>
                      update((p) => ({ ...p, prefs: { ...p.prefs, onboarded: true } }))
                    }
                  >
                    {t("Skip setup", "Lewati pengaturan")}
                  </ActionButton>
                </div>
              )}
              {onboarding > 0 && (
                <section className={shared.panel}>
                  <div className={styles.heading}>
                    <h2>
                      {onboarding === 1
                        ? t("Choose a goal", "Pilih tujuan")
                        : onboarding === 2
                          ? t("Pick habits", "Pilih kebiasaan")
                          : t("Start tracking", "Mulai mencatat")}
                    </h2>
                    <ActionButton
                      onClick={() => {
                        setOnboarding(0);
                        update((p) => ({ ...p, prefs: { ...p.prefs, onboarded: true } }));
                      }}
                    >
                      {t("Skip", "Lewati")}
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
                          {categoryLabel(id, dict)}
                        </ActionButton>
                      ))}
                      <ActionButton
                        aria-pressed={goal === "custom"}
                        onClick={() => setGoal("custom")}
                      >
                        {t("Custom goal", "Tujuan khusus")}
                      </ActionButton>
                    </div>
                  )}
                  {onboarding === 2 && (
                    <div className={styles.options}>
                      {templateMeta
                        .map((template, index) => ({
                          template,
                          name: dict.templates[index].name,
                          index,
                        }))
                        .sort(
                          (a, b) =>
                            Number(b.template.category === goal) -
                            Number(a.template.category === goal)
                        )
                        .map(({ name, index }) => (
                          <label key={index} className={styles.inlineLabel}>
                            <input
                              type="checkbox"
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
                        {t("Create custom habit", "Buat kebiasaan sendiri")}
                      </ActionButton>
                    </div>
                  )}
                  {onboarding === 3 && (
                    <div className={styles.main}>
                      <CustomSelect
                        label={t("Starting schedule", "Jadwal awal")}
                        value={targetCount}
                        onChange={setTargetCount}
                        options={[
                          { value: "daily", label: t("Every day", "Setiap hari") },
                          { value: "weekdays", label: t("Weekdays", "Hari kerja") },
                        ]}
                      />
                      <p className={shared.hint}>
                        {t(
                          "You can adjust suggested targets after adding the habits.",
                          "Target saran bisa disesuaikan setelah kebiasaan ditambahkan."
                        )}
                      </p>
                    </div>
                  )}
                  <div className={styles.actions}>
                    {onboarding > 1 && (
                      <ActionButton onClick={() => setOnboarding(onboarding - 1)}>
                        {t("Back", "Kembali")}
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
                      {onboarding === 3
                        ? t("Start tracking", "Mulai mencatat")
                        : t("Continue", "Lanjut")}
                    </ActionButton>
                  </div>
                </section>
              )}
              {pendingReminders.length > 0 && (
                <section
                  className={shared.panel}
                  aria-label={t("Reminders", "Pengingat")}
                >
                  <h2>{t("Reminders", "Pengingat")}</h2>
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
                          {t("Snooze 10 min", "Tunda 10 mnt")}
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
                            {t("All habits", "Semua kebiasaan")}
                          </ActionButton>
                        </div>
                        <p>
                          {[
                            categoryLabel(focused.category, dict),
                            focused.routine,
                            scheduleLabel(plan, dict),
                            statusLabel(status, dict),
                            "target" in plan.metric
                              ? plan.metric.target +
                                " " +
                                ("unit" in plan.metric
                                  ? plan.metric.unit
                                  : t("min", "mnt"))
                              : "",
                          ]
                            .filter(Boolean)
                            .join(" · ")}
                        </p>
                        {focused.description && <p>{focused.description}</p>}
                        {focused.cue && <p>{focused.cue}</p>}
                        <dl className={styles.statLine}>
                          <div>
                            <dt>{t("Current streak", "Streak saat ini")}</dt>
                            <dd>{stats.current}</dd>
                          </div>
                          <div>
                            <dt>{t("Longest streak", "Streak terpanjang")}</dt>
                            <dd>{stats.longest}</dd>
                          </div>
                          <div>
                            <dt>{t("Previous streak", "Streak sebelumnya")}</dt>
                            <dd>{stats.previous}</dd>
                          </div>
                          <div>
                            <dt>{t("Consistency", "Konsistensi")}</dt>
                            <dd>{percentLabel(stats.rate ?? stats.periodRate)}</dd>
                          </div>
                          <div>
                            <dt>{t("Successful check-ins", "Check-in berhasil")}</dt>
                            <dd>{stats.completed}</dd>
                          </div>
                          <div>
                            <dt>{t("Successful periods", "Periode berhasil")}</dt>
                            <dd>{stats.achievedPeriods}</dd>
                          </div>
                        </dl>
                        <div className={styles.actions}>
                          <ActionButton onClick={() => setEditor(focused)}>
                            {t("Edit habit", "Edit kebiasaan")}
                          </ActionButton>
                          <ActionButton
                            onClick={() => {
                              tView("calendar");
                              setCalendarHabit(focused.id);
                            }}
                          >
                            {t("Annual heatmap", "Peta tahunan")}
                          </ActionButton>
                          <ActionButton
                            onClick={() =>
                              changeState(
                                focused,
                                plan.state === "active" ? "paused" : "active"
                              )
                            }
                          >
                            {plan.state === "active"
                              ? t("Pause habit", "Jeda kebiasaan")
                              : t("Resume habit", "Lanjutkan kebiasaan")}
                          </ActionButton>
                          {plan.state !== "archived" && (
                            <ActionButton
                              onClick={() => changeState(focused, "archived")}
                            >
                              {t("Archive", "Arsipkan")}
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
                                name: focused.name.slice(0, 61) + t(" copy", " salinan"),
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
                            {t("Duplicate", "Duplikat")}
                          </ActionButton>
                          <ActionButton
                            variant="danger"
                            onClick={() => setRemove(focused)}
                          >
                            {t("Delete", "Hapus")}
                          </ActionButton>
                        </div>
                        {plan.metric.kind === "duration" && (
                          <p className={shared.hint}>
                            {t("Track time with ", "Ukur waktu dengan ")}
                            <Link href="/tools/pomodoro">Pomodoro</Link> ·{" "}
                            <Link href="/tools/timer">Timer</Link> ·{" "}
                            <Link href="/tools/stopwatch">Stopwatch</Link>
                            {t(
                              ", then enter the minutes in your check-in.",
                              ", lalu masukkan menit pada check-in."
                            )}
                          </p>
                        )}
                      </section>
                      {data.prefs.celebrations && stats.completed > 0 && (
                        <section className={shared.panel}>
                          <h2>{t("Milestones", "Pencapaian")}</h2>
                          <ul className={styles.legend}>
                            {[
                              [
                                stats.completed >= 1,
                                t("First check-in", "Check-in pertama"),
                              ],
                              [
                                stats.achievedPeriods >= 1,
                                t("First target period", "Target periode pertama"),
                              ],
                              [
                                stats.longest >= 7,
                                t("7 in a row", "7 kali berturut-turut"),
                              ],
                              [
                                stats.longest >= 30,
                                t("30 in a row", "30 kali berturut-turut"),
                              ],
                              [
                                stats.completed >= 100,
                                t("100 check-ins", "100 check-in"),
                              ],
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
                        <h2>{t("Check-in history", "Riwayat check-in")}</h2>
                        {!history.length && (
                          <p className={shared.hint}>
                            {t("No records yet.", "Belum ada catatan.")}
                          </p>
                        )}
                        <ul className={styles.plainList}>
                          {history.slice(0, historyCount).map(([day, entry]) => (
                            <li key={day}>
                              <div>
                                {day} ·{" "}
                                {statusLabel(
                                  statusOn(focused, records, day, today, data.vacations),
                                  dict
                                )}{" "}
                                {entry.value ?? ""}
                                {entry.note && <p>{entry.note}</p>}
                              </div>
                              <ActionButton
                                disabled={day > today}
                                onClick={() => openDate(day)}
                              >
                                {t("Open day", "Buka hari")}
                              </ActionButton>
                            </li>
                          ))}
                        </ul>
                        {history.length > historyCount && (
                          <ActionButton
                            onClick={() => setHistoryCount(historyCount + 14)}
                          >
                            {t("More records", "Catatan lainnya")}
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
                    <h2>{t("Manage habits", "Kelola kebiasaan")}</h2>
                    {!data.habits.length && (
                      <p className={shared.hint}>
                        {t(
                          "Create a habit or make a template your own.",
                          "Buat kebiasaan atau sesuaikan template."
                        )}
                      </p>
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
                                  {scheduleLabel(plan, dict)} ·{" "}
                                  {plan.state === "paused"
                                    ? t("Paused", "Dijeda")
                                    : plan.state === "archived"
                                      ? t("Archived", "Diarsipkan")
                                      : t("Active", "Aktif")}
                                  {h.routine ? " · " + h.routine : ""}
                                </small>
                              </div>
                            </div>
                            <div className={styles.actions}>
                              <ActionButton
                                iconOnly
                                title={t("Move up", "Naikkan") + " " + h.name}
                                disabled={i === 0}
                                onClick={() => move(h.id, -1)}
                              >
                                <ArrowUp size={16} />
                              </ActionButton>
                              <ActionButton
                                iconOnly
                                title={t("Move down", "Turunkan") + " " + h.name}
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
                    <h2>{t("Habit templates", "Template kebiasaan")}</h2>
                    <div className={styles.templates}>
                      {templateMeta.map((_, i) => {
                        const name = dict.templates[i].name;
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
        title={t(
          "Permanently delete this habit?",
          "Hapus kebiasaan ini secara permanen?"
        )}
        confirmLabel={t("Delete habit", "Hapus kebiasaan")}
        description={t(
          "Its entire check-in history will be removed. Archive it to keep the records.",
          "Semua riwayat check-in akan dihapus. Arsipkan untuk menyimpan riwayat."
        )}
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
