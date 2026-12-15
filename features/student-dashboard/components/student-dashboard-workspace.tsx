"use client";

import { TextField } from "@/components/ui/text-field";
import { DatePicker } from "@/components/ui/date-picker";
import { CustomSelect } from "@/components/ui/custom-select";
import { Checkbox } from "@/components/ui/checkbox";
import Link from "next/link";
import { useCallback, useEffect, useMemo, useState } from "react";
import {
  ArrowLeft,
  ArrowUpRight,
  BookOpen,
  Calendar,
  Check,
  Clock,
  GraduationCap,
  Layers,
  Plus,
  RefreshCw,
  RotateCcw,
  SlidersHorizontal,
  ListChecks,
  Target,
  X,
} from "lucide-react";
import { ToolIcon } from "@/components/cummon/tool-icon";
import { tools } from "@/config/tools";
import { useI18n } from "@/lib/i18n/context";
import {
  createDefaultPreferences,
  loadDashboardPreferences,
  loadStudentDashboardSnapshot,
  quickAddPlannerTask,
  resetDashboardPreferences,
  saveDashboardPreferences,
  togglePlannerTaskCompletion,
} from "../lib/adapters";
import {
  DashboardPreferences,
  DashboardPriority,
  DashboardSectionVisibility,
  DeadlineBucket,
  FocusActivityType,
  StudentDashboardSnapshot,
} from "../lib/types";
import styles from "../dashboard.module.css";

const BADGE_CLASS: Record<FocusActivityType, string> = {
  overdue: styles.badgeOverdue,
  class: styles.badgeClass,
  exam: styles.badgeExam,
  assignment: styles.badgeAssignment,
  study: styles.badgeStudy,
  review: styles.badgeReview,
};

export function StudentDashboardWorkspace() {
  const { locale, t } = useI18n();
  const c = t.studentDashboard;

  const [prefs, setPrefs] = useState<DashboardPreferences>(() =>
    createDefaultPreferences()
  );
  const [snapshot, setSnapshot] = useState<StudentDashboardSnapshot | null>(null);
  const [loading, setLoading] = useState(true);
  const [deadlineTab, setDeadlineTab] = useState<"all" | DeadlineBucket>("all");
  const [selectedDay, setSelectedDay] = useState<string>("");
  const [showCustomize, setShowCustomize] = useState(false);
  const [showQuickAdd, setShowQuickAdd] = useState(false);

  // Quick-add form state
  const [taskTitle, setTaskTitle] = useState("");
  const [taskDue, setTaskDue] = useState("");
  const [taskPriority, setTaskPriority] = useState<DashboardPriority>("medium");
  const [savingTask, setSavingTask] = useState(false);

  // Onboarding form state
  const [draftName, setDraftName] = useState("");
  const [draftSemester, setDraftSemester] = useState("");

  const refreshSnapshot = useCallback(async (weekStartsOn: 0 | 1) => {
    const next = await loadStudentDashboardSnapshot(weekStartsOn);
    setSnapshot(next);
    setSelectedDay((prev) =>
      prev && next.weeklyDays.some((d) => d.date === prev) ? prev : next.todayStr
    );
    setTaskDue((prev) => prev || next.todayStr);
    setLoading(false);
  }, []);

  useEffect(() => {
    const loadedPrefs = loadDashboardPreferences();
    setPrefs(loadedPrefs);
    setDraftName(loadedPrefs.studentName);
    setDraftSemester(loadedPrefs.semesterLabel);
    void refreshSnapshot(loadedPrefs.weekStartsOn);
  }, [refreshSnapshot]);

  const updatePrefs = (updater: (prev: DashboardPreferences) => DashboardPreferences) => {
    setPrefs((prev) => {
      const next = updater(prev);
      saveDashboardPreferences(next);
      return next;
    });
  };

  const handleToggleSection = (key: keyof DashboardSectionVisibility) => {
    updatePrefs((prev) => ({
      ...prev,
      visibleSections: {
        ...prev.visibleSections,
        [key]: !prev.visibleSections[key],
      },
    }));
  };

  const handleToggleTask = async (taskId: string, completed: boolean) => {
    await togglePlannerTaskCompletion(taskId, completed);
    await refreshSnapshot(prefs.weekStartsOn);
  };

  const handleQuickAdd = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!taskTitle.trim() || savingTask) return;
    setSavingTask(true);
    try {
      await quickAddPlannerTask({
        title: taskTitle,
        dueDate: taskDue,
        priority: taskPriority,
      });
      setTaskTitle("");
      setShowQuickAdd(false);
      await refreshSnapshot(prefs.weekStartsOn);
    } finally {
      setSavingTask(false);
    }
  };

  const displayName = prefs.studentName.trim() || snapshot?.detectedStudentName || "";
  const displaySemester = prefs.semesterLabel.trim() || snapshot?.detectedSemester || "";

  const nowHour = new Date().getHours();
  const baseGreeting =
    nowHour < 12
      ? c.greetingMorning
      : nowHour < 18
        ? c.greetingAfternoon
        : c.greetingEvening;
  const greetingText = displayName
    ? `${baseGreeting}, ${displayName}!`
    : `${baseGreeting}!`;

  const formattedDate = useMemo(() => {
    const dateLocale = locale === "id" ? "id-ID" : "en-US";
    return new Intl.DateTimeFormat(dateLocale, {
      weekday: "long",
      day: "numeric",
      month: "long",
      year: "numeric",
    }).format(new Date());
  }, [locale]);

  const activeDeadlinesCount = useMemo(
    () =>
      snapshot?.deadlines.filter(
        (d) =>
          !d.completed &&
          (d.bucket === "overdue" || d.bucket === "today" || d.bucket === "tomorrow")
      ).length ?? 0,
    [snapshot]
  );

  const filteredDeadlines = useMemo(() => {
    if (!snapshot) return [];
    if (deadlineTab === "all") return snapshot.deadlines.filter((d) => !d.completed);
    return snapshot.deadlines.filter((d) => d.bucket === deadlineTab);
  }, [snapshot, deadlineTab]);

  const selectedWeekDay = useMemo(
    () =>
      snapshot?.weeklyDays.find((d) => d.date === selectedDay) ??
      snapshot?.weeklyDays[0] ??
      null,
    [snapshot, selectedDay]
  );

  const hasAnyConnectedData = Boolean(
    snapshot &&
    (snapshot.hasScheduleData ||
      snapshot.hasPlannerData ||
      snapshot.academicProgress.hasGpaData ||
      snapshot.academicProgress.hasGraduationData ||
      snapshot.studyActivity.hasPomodoroData ||
      snapshot.studyActivity.hasHabitData ||
      snapshot.studyActivity.hasFlashcardData)
  );

  const showOnboarding =
    !prefs.onboardingDismissed && !hasAnyConnectedData && !prefs.studentName;

  const toolIconMap = useMemo(() => new Map(tools.map((t) => [t.slug, t.icon])), []);

  const formatCountdown = (daysDelta: number, completed: boolean) => {
    if (completed) return c.countdownCompleted;
    if (daysDelta < 0)
      return c.countdownOverdue.replace("{days}", String(Math.abs(daysDelta)));
    if (daysDelta === 0) return c.countdownToday;
    if (daysDelta === 1) return c.countdownTomorrow;
    return c.countdownInDays.replace("{days}", String(daysDelta));
  };

  const formatSummaryLine = (classes: number, dueSoon: number) => {
    const classesText =
      classes === 1
        ? c.summaryClassOne
        : c.summaryClassMany.replace("{count}", String(classes));
    const dueText =
      dueSoon === 0
        ? c.summaryDueNone
        : dueSoon === 1
          ? c.summaryDueOne
          : c.summaryDueMany.replace("{count}", String(dueSoon));
    return c.summaryLine.replace("{classes}", classesText).replace("{due}", dueText);
  };

  const formatWeekdayShort = (dateStr: string) => {
    const [y, m, d] = dateStr.split("-").map(Number);
    return new Intl.DateTimeFormat(locale === "id" ? "id-ID" : "en-US", {
      weekday: "short",
    }).format(new Date(y, m - 1, d));
  };

  return (
    <div className={`page-width ${styles.page}`}>
      <div className={styles.topBar}>
        <Link href="/for/students" className={styles.backLink}>
          <ArrowLeft size={15} aria-hidden="true" />
          {c.backToToolkit}
        </Link>
        <div className={styles.headerActions}>
          <button
            type="button"
            className={styles.secondaryBtn}
            onClick={() => void refreshSnapshot(prefs.weekStartsOn)}
            aria-label={c.refreshBtn}
          >
            <RefreshCw size={14} aria-hidden="true" />
            {c.refreshBtn}
          </button>
          <button
            type="button"
            className={styles.secondaryBtn}
            aria-expanded={showCustomize}
            onClick={() => setShowCustomize((v) => !v)}
          >
            <SlidersHorizontal size={14} aria-hidden="true" />
            {c.customizeBtn}
          </button>
        </div>
      </div>

      {/* A. Personalized Header */}
      <header className={styles.hero}>
        <div>
          <div className={styles.heroMeta}>
            <span className={styles.datePill}>
              <Calendar size={13} aria-hidden="true" />
              {formattedDate}
            </span>
            {displaySemester && (
              <span className={styles.semesterPill}>
                <GraduationCap size={13} aria-hidden="true" />
                {displaySemester}
              </span>
            )}
          </div>
          <h1 className={styles.greeting}>{greetingText}</h1>
          <p className={styles.summary}>
            {hasAnyConnectedData && snapshot
              ? formatSummaryLine(snapshot.todayClasses.length, activeDeadlinesCount)
              : c.summaryEmpty}
          </p>
        </div>

        <div className={styles.heroCtaGroup}>
          <button
            type="button"
            className={styles.primaryBtn}
            aria-expanded={showQuickAdd}
            onClick={() => setShowQuickAdd((v) => !v)}
          >
            <Plus size={15} aria-hidden="true" />
            {c.quickAddBtn}
          </button>
        </div>
      </header>

      {/* Quick Add to Planner */}
      {showQuickAdd && (
        <section className={styles.panelCard} aria-label={c.quickAddTitle}>
          <div className={styles.panelHeader}>
            <div>
              <h2 className={styles.panelTitle}>{c.quickAddTitle}</h2>
              <p className={styles.panelSubtitle}>{c.quickAddDesc}</p>
            </div>
            <button
              type="button"
              className={styles.iconAction}
              aria-label={c.cancel}
              onClick={() => setShowQuickAdd(false)}
            >
              <X size={15} />
            </button>
          </div>
          <form className={styles.quickAddForm} onSubmit={handleQuickAdd}>
            <div className={styles.field}>
              <TextField
                id="sd-task-title"
                className={styles.input}
                value={taskTitle}
                onChange={(e) => setTaskTitle(e.target.value)}
                placeholder={c.taskTitlePlaceholder}
                required
                label={c.taskTitleLabel}
              />
            </div>
            <div className={styles.field}>
              <DatePicker
                id="sd-task-due"
                value={taskDue}
                onChange={(value) => setTaskDue(value)}
                label={c.dueDateLabel}
                locale={locale}
              />
            </div>
            <div className={styles.field}>
              <CustomSelect
                label={c.priorityLabel}
                layout="stacked"
                id="sd-task-priority"
                value={taskPriority}
                onChange={(value) => setTaskPriority(value as DashboardPriority)}
                options={[
                  { value: "urgent", label: c.priorities.urgent },
                  { value: "high", label: c.priorities.high },
                  { value: "medium", label: c.priorities.medium },
                  { value: "low", label: c.priorities.low },
                  { value: "none", label: c.priorities.none },
                ]}
              />
            </div>
            <div className={styles.headerActions}>
              <button type="submit" className={styles.primaryBtn} disabled={savingTask}>
                {c.saveTask}
              </button>
            </div>
          </form>
        </section>
      )}

      {/* Lightweight Onboarding */}
      {showOnboarding && !loading && (
        <section
          className={`${styles.panelCard} ${styles.onboardingCard}`}
          aria-label={c.onboardingTitle}
        >
          <div className={styles.panelHeader}>
            <div>
              <h2 className={styles.panelTitle}>
                <ListChecks size={16} aria-hidden="true" />
                {c.onboardingTitle}
              </h2>
              <p className={styles.panelSubtitle}>{c.onboardingDesc}</p>
            </div>
            <button
              type="button"
              className={styles.secondaryBtn}
              onClick={() => updatePrefs((p) => ({ ...p, onboardingDismissed: true }))}
            >
              {c.skipOnboarding}
            </button>
          </div>
          <div className={styles.onboardingForm}>
            <div className={styles.field}>
              <TextField
                id="sd-onboard-name"
                className={styles.input}
                value={draftName}
                onChange={(e) => setDraftName(e.target.value)}
                placeholder={c.namePlaceholder}
                label={c.nameLabel}
              />
            </div>
            <div className={styles.field}>
              <TextField
                id="sd-onboard-sem"
                className={styles.input}
                value={draftSemester}
                onChange={(e) => setDraftSemester(e.target.value)}
                placeholder={c.semesterPlaceholder}
                label={c.semesterLabel}
              />
            </div>
            <div className={styles.headerActions}>
              <button
                type="button"
                className={styles.primaryBtn}
                onClick={() =>
                  updatePrefs((p) => ({
                    ...p,
                    studentName: draftName.trim(),
                    semesterLabel: draftSemester.trim(),
                    onboardingDismissed: true,
                  }))
                }
              >
                {c.saveProfile}
              </button>
            </div>
          </div>
          <div className={styles.headerActions}>
            <Link href="/tools/class-schedule-maker" className={styles.inlineLink}>
              {c.setupCtas.schedule} <ArrowUpRight size={13} />
            </Link>
            <Link href="/tools/planner" className={styles.inlineLink}>
              {c.setupCtas.planner} <ArrowUpRight size={13} />
            </Link>
            <Link href="/tools/gpa-ipk-simulator" className={styles.inlineLink}>
              {c.setupCtas.gpa} <ArrowUpRight size={13} />
            </Link>
          </div>
        </section>
      )}

      {/* Customization Panel */}
      {showCustomize && (
        <section className={styles.panelCard} aria-label={c.customizeTitle}>
          <div className={styles.panelHeader}>
            <div>
              <h2 className={styles.panelTitle}>{c.customizeTitle}</h2>
              <p className={styles.panelSubtitle}>{c.customizeDesc}</p>
            </div>
            <button
              type="button"
              className={styles.secondaryBtn}
              onClick={() => {
                const reset = resetDashboardPreferences();
                setPrefs(reset);
                setDraftName("");
                setDraftSemester("");
                void refreshSnapshot(reset.weekStartsOn);
              }}
            >
              <RotateCcw size={13} aria-hidden="true" />
              {c.resetPrefs}
            </button>
          </div>
          <div className={styles.onboardingForm}>
            <div className={styles.field}>
              <TextField
                id="sd-pref-name"
                className={styles.input}
                value={prefs.studentName}
                onChange={(e) =>
                  updatePrefs((p) => ({ ...p, studentName: e.target.value }))
                }
                placeholder={c.namePlaceholder}
                label={c.nameLabel}
              />
            </div>
            <div className={styles.field}>
              <TextField
                id="sd-pref-sem"
                className={styles.input}
                value={prefs.semesterLabel}
                onChange={(e) =>
                  updatePrefs((p) => ({ ...p, semesterLabel: e.target.value }))
                }
                placeholder={c.semesterPlaceholder}
                label={c.semesterLabel}
              />
            </div>
            <div className={styles.field}>
              <CustomSelect
                label={c.weekStartLabel}
                layout="stacked"
                id="sd-pref-week"
                value={String(prefs.weekStartsOn)}
                onChange={(value) => {
                  const val = Number(value) as 0 | 1;
                  updatePrefs((p) => ({ ...p, weekStartsOn: val }));
                  void refreshSnapshot(val);
                }}
                options={[
                  { value: String(1), label: c.monday },
                  { value: String(0), label: c.sunday },
                ]}
              />
            </div>
          </div>
          <div className={styles.field}>
            <label>{c.sectionsLabel}</label>
            <div className={styles.toggleGrid}>
              {(
                Object.keys(c.sectionNames) as Array<keyof DashboardSectionVisibility>
              ).map((key) => (
                <label key={key} className={styles.toggleItem}>
                  <Checkbox
                    checked={prefs.visibleSections[key]}
                    onChange={() => handleToggleSection(key)}
                  />
                  <span>{c.sectionNames[key]}</span>
                </label>
              ))}
            </div>
          </div>
        </section>
      )}

      {/* Main Bento: B. Today's Focus + C. Today's Class Schedule */}
      {(prefs.visibleSections.focus || prefs.visibleSections.schedule) && (
        <div className={styles.bentoMain}>
          {prefs.visibleSections.focus && (
            <section className={styles.panelCard} aria-labelledby="sd-focus-title">
              <div className={styles.panelHeader}>
                <div>
                  <h2 id="sd-focus-title" className={styles.panelTitle}>
                    <Target size={17} aria-hidden="true" />
                    {c.focusTitle}
                  </h2>
                  <p className={styles.panelSubtitle}>{c.focusSubtitle}</p>
                </div>
              </div>

              {snapshot && snapshot.focusItems.length > 0 ? (
                <div className={styles.list}>
                  {snapshot.focusItems.map((item) => {
                    const flashcardsCount = Number(item.title);
                    const label =
                      item.type === "review"
                        ? flashcardsCount === 1
                          ? c.flashcardsDueOne
                          : c.flashcardsDueMany.replace(
                              "{count}",
                              String(flashcardsCount)
                            )
                        : item.title;
                    return (
                      <div key={item.id} className={styles.focusRow}>
                        <span className={`${styles.typeBadge} ${BADGE_CLASS[item.type]}`}>
                          {c.focusTypes[item.type]}
                        </span>
                        <div className={styles.rowBody}>
                          <span className={styles.rowTitle}>{label}</span>
                          <span className={styles.rowSub}>
                            <span>{item.timeLabel}</span>
                            {item.subtitle && <span>· {item.subtitle}</span>}
                          </span>
                        </div>
                        <div className={styles.rowActions}>
                          {item.canQuickComplete && item.taskId && (
                            <button
                              type="button"
                              className={styles.iconAction}
                              title={c.markDone}
                              aria-label={`${c.markDone}: ${label}`}
                              onClick={() => void handleToggleTask(item.taskId!, true)}
                            >
                              <Check size={14} />
                            </button>
                          )}
                          <Link
                            href={item.href}
                            className={styles.iconAction}
                            title={c.openSource}
                            aria-label={`${c.openSource}: ${label}`}
                          >
                            <ArrowUpRight size={14} />
                          </Link>
                        </div>
                      </div>
                    );
                  })}
                </div>
              ) : (
                <div className={styles.emptyBox}>
                  <h3>{c.focusEmptyTitle}</h3>
                  <p>{c.focusEmptyDesc}</p>
                </div>
              )}
            </section>
          )}

          {prefs.visibleSections.schedule && (
            <section className={styles.panelCard} aria-labelledby="sd-schedule-title">
              <div className={styles.panelHeader}>
                <div>
                  <h2 id="sd-schedule-title" className={styles.panelTitle}>
                    <Clock size={17} aria-hidden="true" />
                    {c.scheduleTitle}
                  </h2>
                </div>
                <Link href="/tools/class-schedule-maker" className={styles.inlineLink}>
                  {c.scheduleManage} <ArrowUpRight size={13} />
                </Link>
              </div>

              {snapshot && snapshot.todayClasses.length > 0 ? (
                <div className={styles.timeline}>
                  {snapshot.todayClasses.map((cls) => (
                    <div key={cls.id} className={styles.classItem}>
                      <span
                        className={styles.classAccent}
                        style={{ backgroundColor: cls.color }}
                        aria-hidden="true"
                      />
                      <div className={styles.rowBody}>
                        <span className={styles.rowTitle}>
                          {cls.courseCode ? `${cls.courseCode} · ` : ""}
                          {cls.courseName}
                        </span>
                        <span className={styles.rowSub}>
                          <span>{cls.timeLabel}</span>
                          {cls.location && <span>· {cls.location}</span>}
                          {cls.lecturer && <span>· {cls.lecturer}</span>}
                          {cls.meetingUrl && (
                            <a
                              href={cls.meetingUrl}
                              target="_blank"
                              rel="noopener noreferrer"
                              className={styles.inlineLink}
                            >
                              {c.joinMeeting}
                            </a>
                          )}
                        </span>
                      </div>
                      <span
                        className={`${styles.classStatus} ${
                          cls.status === "ongoing"
                            ? styles.classStatusOngoing
                            : cls.status === "next"
                              ? styles.classStatusNext
                              : ""
                        }`}
                      >
                        {cls.status === "ongoing"
                          ? c.statusOngoing
                          : cls.status === "next"
                            ? c.statusNext
                            : cls.status === "completed"
                              ? c.statusCompleted
                              : c.statusUpcoming}
                      </span>
                    </div>
                  ))}
                </div>
              ) : (
                <div className={styles.emptyBox}>
                  <h3>{c.scheduleEmptyTitle}</h3>
                  <p>{c.scheduleEmptyDesc}</p>
                  <Link href="/tools/class-schedule-maker" className={styles.inlineLink}>
                    {c.scheduleEmptyCta} <ArrowUpRight size={13} />
                  </Link>
                </div>
              )}
            </section>
          )}
        </div>
      )}

      {/* D. Upcoming Deadlines + E. Weekly Academic Overview */}
      {(prefs.visibleSections.deadlines || prefs.visibleSections.weekly) && (
        <div className={styles.bentoSecondary}>
          {prefs.visibleSections.deadlines && (
            <section className={styles.panelCard} aria-labelledby="sd-deadlines-title">
              <div className={styles.panelHeader}>
                <h2 id="sd-deadlines-title" className={styles.panelTitle}>
                  <Layers size={17} aria-hidden="true" />
                  {c.deadlinesTitle}
                </h2>
                <Link href="/tools/planner" className={styles.inlineLink}>
                  {c.deadlinesManage} <ArrowUpRight size={13} />
                </Link>
              </div>

              <div className={styles.tabs} role="group" aria-label={c.deadlinesTitle}>
                {(
                  [
                    "all",
                    "overdue",
                    "today",
                    "tomorrow",
                    "thisWeek",
                    "completed",
                  ] as const
                ).map((tabKey) => (
                  <button
                    key={tabKey}
                    type="button"
                    className={styles.tabBtn}
                    aria-pressed={deadlineTab === tabKey}
                    onClick={() => setDeadlineTab(tabKey)}
                  >
                    {c.deadlinesTabs[tabKey]}
                  </button>
                ))}
              </div>

              {filteredDeadlines.length > 0 ? (
                <div className={styles.list}>
                  {filteredDeadlines.map((dl) => (
                    <div key={dl.id} className={styles.focusRow}>
                      <span
                        className={`${styles.countdownPill} ${
                          dl.bucket === "overdue" ? styles.countdownOverdue : ""
                        }`}
                      >
                        {formatCountdown(dl.daysDelta, dl.completed)}
                      </span>
                      <div className={styles.rowBody}>
                        <span
                          className={`${styles.rowTitle} ${dl.completed ? styles.rowTitleDone : ""}`}
                        >
                          {dl.title}
                        </span>
                        <span className={styles.rowSub}>
                          <span>{dl.dueDate}</span>
                          {dl.categoryLabel && <span>· {dl.categoryLabel}</span>}
                          {dl.priority !== "none" && (
                            <span>· {c.priorities[dl.priority]}</span>
                          )}
                        </span>
                      </div>
                      <div className={styles.rowActions}>
                        {dl.canQuickComplete && dl.source === "planner" && (
                          <button
                            type="button"
                            className={styles.iconAction}
                            title={c.markDone}
                            aria-label={`${c.markDone}: ${dl.title}`}
                            onClick={() =>
                              void handleToggleTask(
                                dl.id.replace("planner-", ""),
                                !dl.completed
                              )
                            }
                          >
                            <Check size={14} />
                          </button>
                        )}
                        <Link
                          href={dl.href}
                          className={styles.iconAction}
                          title={c.openSource}
                          aria-label={`${c.openSource}: ${dl.title}`}
                        >
                          <ArrowUpRight size={14} />
                        </Link>
                      </div>
                    </div>
                  ))}
                </div>
              ) : (
                <div className={styles.emptyBox}>
                  <p>{c.deadlinesEmpty}</p>
                </div>
              )}
            </section>
          )}

          {prefs.visibleSections.weekly && (
            <section className={styles.panelCard} aria-labelledby="sd-weekly-title">
              <div className={styles.panelHeader}>
                <div>
                  <h2 id="sd-weekly-title" className={styles.panelTitle}>
                    <Calendar size={17} aria-hidden="true" />
                    {c.weeklyTitle}
                  </h2>
                  <p className={styles.panelSubtitle}>{c.weeklySubtitle}</p>
                </div>
              </div>

              {snapshot && (
                <>
                  <div className={styles.weekStrip}>
                    {snapshot.weeklyDays.map((day) => {
                      const dayNum = Number(day.date.split("-")[2]);
                      return (
                        <button
                          key={day.date}
                          type="button"
                          className={styles.dayCell}
                          data-today={day.isToday ? "true" : undefined}
                          aria-pressed={selectedWeekDay?.date === day.date}
                          onClick={() => setSelectedDay(day.date)}
                        >
                          <span className={styles.dayTop}>
                            {formatWeekdayShort(day.date)}
                          </span>
                          <span className={styles.dayNum}>{dayNum}</span>
                          <span className={styles.dots} aria-hidden="true">
                            {day.classesCount > 0 && (
                              <span className={`${styles.dot} ${styles.dotClass}`} />
                            )}
                            {day.assignmentsCount > 0 && (
                              <span className={`${styles.dot} ${styles.dotAssignment}`} />
                            )}
                            {day.examsCount > 0 && (
                              <span className={`${styles.dot} ${styles.dotExam}`} />
                            )}
                            {day.studyCount > 0 && (
                              <span className={`${styles.dot} ${styles.dotStudy}`} />
                            )}
                          </span>
                        </button>
                      );
                    })}
                  </div>

                  <div className={styles.legend}>
                    <span className={styles.legendItem}>
                      <span className={`${styles.dot} ${styles.dotClass}`} />{" "}
                      {c.legendClass}
                    </span>
                    <span className={styles.legendItem}>
                      <span className={`${styles.dot} ${styles.dotAssignment}`} />{" "}
                      {c.legendAssignment}
                    </span>
                    <span className={styles.legendItem}>
                      <span className={`${styles.dot} ${styles.dotExam}`} />{" "}
                      {c.legendExam}
                    </span>
                    <span className={styles.legendItem}>
                      <span className={`${styles.dot} ${styles.dotStudy}`} />{" "}
                      {c.legendStudy}
                    </span>
                  </div>

                  {selectedWeekDay && selectedWeekDay.items.length > 0 ? (
                    <div className={styles.list}>
                      {selectedWeekDay.items.map((item) => (
                        <div key={item.id} className={styles.focusRow}>
                          <span
                            className={`${styles.dot} ${
                              item.type === "class"
                                ? styles.dotClass
                                : item.type === "assignment"
                                  ? styles.dotAssignment
                                  : item.type === "exam"
                                    ? styles.dotExam
                                    : styles.dotStudy
                            }`}
                          />
                          <div className={styles.rowBody}>
                            <span
                              className={`${styles.rowTitle} ${
                                item.completed ? styles.rowTitleDone : ""
                              }`}
                            >
                              {item.title}
                            </span>
                            {item.timeLabel && (
                              <span className={styles.rowSub}>{item.timeLabel}</span>
                            )}
                          </div>
                          <Link
                            href={item.href}
                            className={styles.iconAction}
                            aria-label={`${c.openSource}: ${item.title}`}
                          >
                            <ArrowUpRight size={14} />
                          </Link>
                        </div>
                      ))}
                    </div>
                  ) : (
                    <div className={styles.emptyBox}>
                      <p>{c.weeklyEmptyDay}</p>
                    </div>
                  )}
                </>
              )}
            </section>
          )}
        </div>
      )}

      {/* F. Academic Progress + G. Study Activity */}
      {(prefs.visibleSections.progress || prefs.visibleSections.studyActivity) && (
        <div className={styles.bentoSecondary}>
          {prefs.visibleSections.progress && (
            <section className={styles.panelCard} aria-labelledby="sd-progress-title">
              <div className={styles.panelHeader}>
                <h2 id="sd-progress-title" className={styles.panelTitle}>
                  <GraduationCap size={17} aria-hidden="true" />
                  {c.progressTitle}
                </h2>
                <div className={styles.headerActions}>
                  <Link href="/tools/gpa-ipk-simulator" className={styles.inlineLink}>
                    {c.openGpa}
                  </Link>
                  <Link
                    href="/tools/graduation-thesis-planner"
                    className={styles.inlineLink}
                  >
                    {c.openGraduation}
                  </Link>
                </div>
              </div>

              {snapshot &&
              (snapshot.academicProgress.hasGpaData ||
                snapshot.academicProgress.hasGraduationData) ? (
                <>
                  <div className={styles.metricsGrid}>
                    {snapshot.academicProgress.cumulativeGpa !== null && (
                      <div className={styles.metricBox}>
                        <span className={styles.metricLabel}>{c.gpaLabel}</span>
                        <span className={styles.metricValue}>
                          {snapshot.academicProgress.cumulativeGpa.toFixed(2)} /{" "}
                          {snapshot.academicProgress.maxGpa.toFixed(1)}
                        </span>
                      </div>
                    )}
                    {snapshot.academicProgress.earnedCredits !== null && (
                      <div className={styles.metricBox}>
                        <span className={styles.metricLabel}>{c.creditsLabel}</span>
                        <span className={styles.metricValue}>
                          {snapshot.academicProgress.earnedCredits}
                          {snapshot.academicProgress.requiredCredits
                            ? ` / ${snapshot.academicProgress.requiredCredits}`
                            : ""}
                        </span>
                      </div>
                    )}
                    {snapshot.academicProgress.estimatedGraduation && (
                      <div className={styles.metricBox}>
                        <span className={styles.metricLabel}>{c.estGradLabel}</span>
                        <span className={styles.metricValue} style={{ fontSize: "15px" }}>
                          {snapshot.academicProgress.estimatedGraduation}
                        </span>
                      </div>
                    )}
                  </div>
                  {snapshot.academicProgress.graduationPercent !== null && (
                    <div className={styles.field}>
                      <div className={styles.panelHeader}>
                        <span className={styles.metricLabel}>{c.gradProgressLabel}</span>
                        <span className={styles.metricLabel}>
                          {snapshot.academicProgress.graduationPercent}%
                        </span>
                      </div>
                      <div className={styles.progressTrack}>
                        <div
                          className={styles.progressFill}
                          style={{
                            width: `${snapshot.academicProgress.graduationPercent}%`,
                          }}
                        />
                      </div>
                    </div>
                  )}
                </>
              ) : (
                <div className={styles.emptyBox}>
                  <h3>{c.progressEmptyTitle}</h3>
                  <p>{c.progressEmptyDesc}</p>
                </div>
              )}
            </section>
          )}

          {prefs.visibleSections.studyActivity && (
            <section className={styles.panelCard} aria-labelledby="sd-study-title">
              <div className={styles.panelHeader}>
                <h2 id="sd-study-title" className={styles.panelTitle}>
                  <BookOpen size={17} aria-hidden="true" />
                  {c.studyTitle}
                </h2>
              </div>

              {snapshot &&
              (snapshot.studyActivity.hasPomodoroData ||
                snapshot.studyActivity.hasHabitData ||
                snapshot.studyActivity.hasFlashcardData) ? (
                <div className={styles.metricsGrid}>
                  {snapshot.studyActivity.hasPomodoroData && (
                    <>
                      <div className={styles.metricBox}>
                        <span className={styles.metricLabel}>{c.focusTodayLabel}</span>
                        <span className={styles.metricValue}>
                          {snapshot.studyActivity.todayFocusMinutes} {c.minutesUnit}
                        </span>
                        <span className={styles.metricLabel}>
                          {snapshot.studyActivity.todayFocusSessions === 1
                            ? c.sessionsOne
                            : c.sessionsMany.replace(
                                "{count}",
                                String(snapshot.studyActivity.todayFocusSessions)
                              )}
                        </span>
                      </div>
                      <div className={styles.metricBox}>
                        <span className={styles.metricLabel}>{c.focusWeekLabel}</span>
                        <span className={styles.metricValue}>
                          {snapshot.studyActivity.weeklyFocusMinutes} {c.minutesUnit}
                        </span>
                      </div>
                    </>
                  )}
                  {snapshot.studyActivity.hasHabitData && (
                    <div className={styles.metricBox}>
                      <span className={styles.metricLabel}>{c.habitsTodayLabel}</span>
                      <span className={styles.metricValue}>
                        {snapshot.studyActivity.habitsDoneToday} /{" "}
                        {snapshot.studyActivity.habitsScheduledToday}
                      </span>
                    </div>
                  )}
                  {snapshot.studyActivity.hasFlashcardData && (
                    <div className={styles.metricBox}>
                      <span className={styles.metricLabel}>{c.flashcardsLabel}</span>
                      <span className={styles.metricValue}>
                        {snapshot.studyActivity.flashcardsReviewedThisWeek}
                      </span>
                      <span className={styles.metricLabel}>
                        {c.dueNowUnit.replace(
                          "{count}",
                          String(snapshot.studyActivity.flashcardsDueToday)
                        )}
                      </span>
                    </div>
                  )}
                </div>
              ) : (
                <div className={styles.emptyBox}>
                  <h3>{c.studyEmptyTitle}</h3>
                  <p>{c.studyEmptyDesc}</p>
                </div>
              )}
            </section>
          )}
        </div>
      )}

      {/* H. Contextual Quick Access */}
      {prefs.visibleSections.quickAccess && (
        <section className={styles.panelCard} aria-labelledby="sd-quick-title">
          <div className={styles.panelHeader}>
            <h2 id="sd-quick-title" className={styles.panelTitle}>
              {c.quickAccessTitle}
            </h2>
          </div>
          <div className={styles.quickAccessGrid}>
            {c.quickAccessTools.map(({ slug, label }) => {
              const icon = toolIconMap.get(slug);
              return (
                <Link key={slug} href={`/tools/${slug}`} className={styles.quickToolLink}>
                  <span className={styles.quickToolLeft}>
                    {icon && <ToolIcon name={icon} size={16} />}
                    <span className={styles.quickToolLabel}>{label}</span>
                  </span>
                  <ArrowUpRight size={14} aria-hidden="true" />
                </Link>
              );
            })}
          </div>
        </section>
      )}
    </div>
  );
}
