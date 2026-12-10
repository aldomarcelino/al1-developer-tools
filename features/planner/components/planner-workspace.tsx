"use client";

import { BRAND_COLORS } from "../../../lib/brand-colors.ts";
import { lazy, Suspense, useEffect, useMemo, useRef, useState } from "react";
import {
  BarChart3,
  CalendarCheck2,
  ChevronLeft,
  ChevronRight,
  LayoutTemplate,
  PanelLeft,
  PanelRight,
  Plus,
  Printer,
  RotateCcw,
  Search,
  Settings2,
  Sparkles,
  X,
} from "lucide-react";
import { ToolHeader } from "@/components/cummon/tool-header";
import { useI18n } from "@/lib/i18n/context";
import shared from "@/styles/shared/toolkit.module.css";
import type { Translate } from "../lib/labels";
import {
  addDays,
  addMonths,
  formatDateLabel,
  monthGridDates,
  parsePlainDate,
  startOfWeek,
  todayPlainDate,
} from "../lib/dates";
import {
  computeDayWorkload,
  expandBlocksInRange,
  type BlockOccurrence,
} from "../lib/engine";
import {
  makeId,
  newTask,
  newTimeBlock,
  type PlannerTask,
  type PlannerView,
  type Priority,
  type TaskStatus,
  type TimeBlock,
} from "../lib/model";
import { AgendaView } from "./agenda-view";
import { OnboardingHero } from "./empty-state";
import { LeftSidebar } from "./left-sidebar";
import { MonthlyView } from "./monthly-view";
import { QuickAddModal } from "./quick-add-modal";
import { RightSidebar } from "./right-sidebar";
import { SettingsModal } from "./settings-modal";
import {
  BlockEditorModal,
  TaskEditorModal,
  type RecurrenceEditScope,
} from "./task-event-modal";
import { TemplatesModal } from "./templates-modal";
import { TimelineView } from "./timeline-view";
import { usePlannerStore } from "./use-planner-store";
import styles from "../styles.module.css";

const PlannerStudioModal = lazy(() =>
  import("./planner-studio-modal").then((m) => ({ default: m.PlannerStudioModal }))
);
const InsightsModal = lazy(() =>
  import("./insights-modal").then((m) => ({ default: m.InsightsModal }))
);

export function PlannerWorkspace() {
  const { locale, t: i18n } = useI18n();
  const t: Translate = (en, id) => (locale === "id" ? id : en);

  const {
    data,
    status,
    storageError,
    isDemoMode,
    undoLabel,
    update,
    undo,
    dismissUndo,
    enterDemoMode,
    exitDemoMode,
    clearAllData,
  } = usePlannerStore(locale);

  const todayStr = useMemo(
    () => todayPlainDate(data.preferences.timeZone),
    [data.preferences.timeZone]
  );
  const [anchorDate, setAnchorDate] = useState(todayStr);
  const [searchQuery, setSearchQuery] = useState("");
  const [filterCategory, setFilterCategory] = useState("all");
  const [filterPriority, setFilterPriority] = useState<Priority | "all">("all");
  const [filterStatus, setFilterStatus] = useState<TaskStatus | "all" | "overdue">("all");

  // Modals & mobile drawers
  const [showQuickAdd, setShowQuickAdd] = useState(false);
  const [editingTask, setEditingTask] = useState<PlannerTask | null>(null);
  const [showNewTaskModal, setShowNewTaskModal] = useState(false);
  const [editingOcc, setEditingOcc] = useState<BlockOccurrence | null>(null);
  const [newBlockSlot, setNewBlockSlot] = useState<{
    date: string;
    startMinutes: number;
  } | null>(null);
  const [showStudio, setShowStudio] = useState(false);
  const [showTemplates, setShowTemplates] = useState(false);
  const [showInsights, setShowInsights] = useState(false);
  const [showSettings, setShowSettings] = useState(false);
  const [mobileDrawer, setMobileDrawer] = useState<"none" | "left" | "right">("none");

  const searchInputRef = useRef<HTMLInputElement | null>(null);
  const view = data.preferences.preferredView;

  const setView = (nextView: PlannerView) => {
    update((prev) => ({
      ...prev,
      preferences: { ...prev.preferences, preferredView: nextView },
    }));
  };

  // Global keyboard shortcuts
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.isComposing || e.keyCode === 229) return;
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        searchInputRef.current?.focus();
        return;
      }
      if (e.key === "Escape") {
        setShowQuickAdd(false);
        setEditingTask(null);
        setShowNewTaskModal(false);
        setEditingOcc(null);
        setNewBlockSlot(null);
        setShowStudio(false);
        setShowTemplates(false);
        setShowInsights(false);
        setShowSettings(false);
        setMobileDrawer("none");
        return;
      }
      const target = e.target as HTMLElement | null;
      if (
        target &&
        (target.tagName === "INPUT" ||
          target.tagName === "TEXTAREA" ||
          target.tagName === "SELECT" ||
          target.isContentEditable)
      ) {
        return;
      }
      const key = e.key.toLowerCase();
      if (key === "n") {
        e.preventDefault();
        setShowQuickAdd(true);
      } else if (key === "t") {
        e.preventDefault();
        setAnchorDate(todayStr);
      } else if (key === "d") {
        e.preventDefault();
        setView("daily");
      } else if (key === "w") {
        e.preventDefault();
        setView("weekly");
      } else if (key === "m") {
        e.preventDefault();
        setView("monthly");
      } else if (key === "a") {
        e.preventDefault();
        setView("agenda");
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  });

  // Visible date range for recurrence expansion
  const [rangeStart, rangeEnd] = useMemo(() => {
    if (view === "daily") return [anchorDate, anchorDate];
    if (view === "weekly") {
      const s = startOfWeek(anchorDate, data.preferences.weekStartsOn);
      return [s, addDays(s, 6)];
    }
    if (view === "monthly") {
      const pd = parsePlainDate(anchorDate);
      const cells = monthGridDates(pd.year, pd.month, data.preferences.weekStartsOn);
      return [cells[0].date, cells[cells.length - 1].date];
    }
    return [addDays(todayStr, -14), addDays(todayStr, 60)];
  }, [anchorDate, data.preferences.weekStartsOn, todayStr, view]);

  const tasksById = useMemo(
    () => new Map(data.tasks.map((tk) => [tk.id, tk])),
    [data.tasks]
  );

  const visibleCatIds = useMemo(
    () => new Set(data.categories.filter((c) => c.visible).map((c) => c.id)),
    [data.categories]
  );

  const normalizedQuery = searchQuery.trim().toLowerCase();

  const filteredTasks = useMemo(() => {
    return data.tasks.filter((tk) => {
      if (!visibleCatIds.has(tk.categoryId)) return false;
      if (!normalizedQuery) return true;
      const cat = data.categories.find((c) => c.id === tk.categoryId);
      return (
        tk.title.toLowerCase().includes(normalizedQuery) ||
        tk.description.toLowerCase().includes(normalizedQuery) ||
        tk.notes.toLowerCase().includes(normalizedQuery) ||
        (cat?.name.toLowerCase().includes(normalizedQuery) ?? false)
      );
    });
  }, [data.categories, data.tasks, normalizedQuery, visibleCatIds]);

  const occurrences = useMemo(() => {
    const raw = expandBlocksInRange(
      data.blocks,
      data.exceptions,
      tasksById,
      rangeStart,
      rangeEnd
    );
    return raw.filter((o) => {
      if (!visibleCatIds.has(o.categoryId)) return false;
      if (!normalizedQuery) return true;
      return (
        o.title.toLowerCase().includes(normalizedQuery) ||
        o.notes.toLowerCase().includes(normalizedQuery)
      );
    });
  }, [data.blocks, data.exceptions, normalizedQuery, rangeEnd, rangeStart, tasksById, visibleCatIds]);

  const scheduledDatesSet = useMemo(() => {
    const set = new Set<string>();
    for (const o of occurrences) set.add(o.date);
    for (const tk of data.tasks) {
      if (!tk.archived && tk.dueDate) set.add(tk.dueDate);
    }
    return set;
  }, [data.tasks, occurrences]);

  const selectedDayOccurrences = useMemo(
    () => occurrences.filter((o) => o.date === anchorDate),
    [anchorDate, occurrences]
  );

  const inboxTasks = useMemo(
    () => data.tasks.filter((tk) => !tk.archived && tk.dueDate === null),
    [data.tasks]
  );

  const workload = useMemo(
    () =>
      computeDayWorkload(
        selectedDayOccurrences,
        inboxTasks,
        data.preferences.workStartHour,
        data.preferences.workEndHour
      ),
    [
      data.preferences.workEndHour,
      data.preferences.workStartHour,
      inboxTasks,
      selectedDayOccurrences,
    ]
  );

  const navigateStep = (dir: -1 | 1) => {
    if (view === "daily") setAnchorDate((d) => addDays(d, dir));
    else if (view === "weekly") setAnchorDate((d) => addDays(d, dir * 7));
    else if (view === "monthly") setAnchorDate((d) => addMonths(d, dir));
    else setAnchorDate((d) => addDays(d, dir * 7));
  };

  const handleToggleTask = (task: PlannerTask) => {
    const nextStatus: TaskStatus =
      task.status === "completed" ? "todo" : "completed";
    update(
      (prev) => ({
        ...prev,
        tasks: prev.tasks.map((tk) =>
          tk.id === task.id
            ? { ...tk, status: nextStatus, updatedAt: new Date().toISOString() }
            : tk
        ),
      }),
      {
        undoMessage:
          nextStatus === "completed"
            ? t(`Completed "${task.title}"`, `Menyelesaikan "${task.title}"`)
            : undefined,
      }
    );
  };

  const handleScheduleTaskOnSlot = (
    taskId: string,
    date: string,
    startMinutes: number
  ) => {
    const task = tasksById.get(taskId);
    if (!task) return;
    const endMinutes = Math.min(1440, startMinutes + Math.max(15, task.estimatedMinutes));
    const block = newTimeBlock({
      kind: "task_block",
      taskId: task.id,
      title: task.title,
      date,
      startMinutes,
      endMinutes,
      categoryId: task.categoryId,
      customColor: task.customColor,
      timeZone: data.preferences.timeZone,
    });
    update((prev) => ({
      ...prev,
      blocks: [...prev.blocks, block],
    }));
  };

  const handleMoveOccurrence = (
    occ: BlockOccurrence,
    newDate: string,
    newStart: number,
    newEnd: number
  ) => {
    update((prev) => {
      if (!occ.isRecurring) {
        return {
          ...prev,
          blocks: prev.blocks.map((b) =>
            b.id === occ.blockId
              ? {
                  ...b,
                  date: newDate,
                  startMinutes: newStart,
                  endMinutes: newEnd,
                  updatedAt: new Date().toISOString(),
                }
              : b
          ),
        };
      }
      const existingIdx = prev.exceptions.findIndex(
        (e) =>
          e.parentId === occ.blockId &&
          e.targetType === "block" &&
          e.occurrenceDate === occ.originalDate
      );
      const nextExc = {
        id: existingIdx >= 0 ? prev.exceptions[existingIdx].id : makeId("exc"),
        parentId: occ.blockId,
        targetType: "block" as const,
        occurrenceDate: occ.originalDate,
        action: "modified" as const,
        overrideDate: newDate,
        overrideStartMinutes: newStart,
        overrideEndMinutes: newEnd,
      };
      const exceptions = [...prev.exceptions];
      if (existingIdx >= 0) exceptions[existingIdx] = nextExc;
      else exceptions.push(nextExc);
      return { ...prev, exceptions };
    });
  };

  const handleResizeOccurrence = (occ: BlockOccurrence, newEnd: number) => {
    const start = occ.startMinutes ?? 540;
    handleMoveOccurrence(occ, occ.date, start, Math.max(start + 15, newEnd));
  };

  const handleToggleCompleteOccurrence = (occ: BlockOccurrence) => {
    if (occ.taskId) {
      const linked = tasksById.get(occ.taskId);
      if (linked) {
        handleToggleTask(linked);
        return;
      }
    }
    update((prev) => {
      const existingIdx = prev.exceptions.findIndex(
        (e) =>
          e.parentId === occ.blockId &&
          e.targetType === "block" &&
          e.occurrenceDate === occ.originalDate
      );
      const nextStatus: TaskStatus = occ.isCompleted ? "todo" : "completed";
      const nextExc = {
        id: existingIdx >= 0 ? prev.exceptions[existingIdx].id : makeId("exc"),
        parentId: occ.blockId,
        targetType: "block" as const,
        occurrenceDate: occ.originalDate,
        action: (nextStatus === "completed" ? "completed" : "modified") as "completed" | "modified",
        overrideStatus: nextStatus,
      };
      const exceptions = [...prev.exceptions];
      if (existingIdx >= 0) exceptions[existingIdx] = nextExc;
      else exceptions.push(nextExc);
      return { ...prev, exceptions };
    });
  };

  const handleSaveExistingBlock = (
    occ: BlockOccurrence,
    scope: RecurrenceEditScope,
    updates: {
      title: string;
      date: string;
      startMinutes: number | null;
      endMinutes: number | null;
      allDay: boolean;
      categoryId: string;
      notes: string;
      recurrence: TimeBlock["recurrence"];
    }
  ) => {
    update((prev) => {
      if (!occ.isRecurring || scope === "series") {
        return {
          ...prev,
          blocks: prev.blocks.map((b) =>
            b.id === occ.blockId
              ? {
                  ...b,
                  ...updates,
                  updatedAt: new Date().toISOString(),
                }
              : b
          ),
        };
      }
      const existingIdx = prev.exceptions.findIndex(
        (e) =>
          e.parentId === occ.blockId &&
          e.targetType === "block" &&
          e.occurrenceDate === occ.originalDate
      );
      const nextExc = {
        id: existingIdx >= 0 ? prev.exceptions[existingIdx].id : makeId("exc"),
        parentId: occ.blockId,
        targetType: "block" as const,
        occurrenceDate: occ.originalDate,
        action: "modified" as const,
        overrideTitle: updates.title,
        overrideDate: updates.date,
        overrideStartMinutes: updates.startMinutes,
        overrideEndMinutes: updates.endMinutes,
        overrideAllDay: updates.allDay,
        overrideCategoryId: updates.categoryId,
        overrideNotes: updates.notes,
      };
      const exceptions = [...prev.exceptions];
      if (existingIdx >= 0) exceptions[existingIdx] = nextExc;
      else exceptions.push(nextExc);
      return { ...prev, exceptions };
    });
  };

  const handleDeleteOccurrence = (occ: BlockOccurrence, scope: RecurrenceEditScope) => {
    update(
      (prev) => {
        if (!occ.isRecurring || scope === "series") {
          return {
            ...prev,
            blocks: prev.blocks.filter((b) => b.id !== occ.blockId),
            exceptions: prev.exceptions.filter((e) => e.parentId !== occ.blockId),
          };
        }
        return {
          ...prev,
          exceptions: [
            ...prev.exceptions.filter(
              (e) =>
                !(
                  e.parentId === occ.blockId &&
                  e.targetType === "block" &&
                  e.occurrenceDate === occ.originalDate
                )
            ),
            {
              id: makeId("exc"),
              parentId: occ.blockId,
              targetType: "block",
              occurrenceDate: occ.originalDate,
              action: "skip",
            },
          ],
        };
      },
      { undoMessage: t(`Removed "${occ.title}"`, `Menghapus "${occ.title}"`) }
    );
  };

  const isEmptyWorkspace =
    status === "ready" &&
    data.tasks.length === 0 &&
    data.blocks.length === 0 &&
    !isDemoMode;

  const gridClass = [
    styles.workspaceGrid,
    !data.preferences.leftSidebarOpen && !data.preferences.rightSidebarOpen
      ? styles.workspaceGridFocus
      : !data.preferences.leftSidebarOpen
        ? styles.workspaceGridNoLeft
        : !data.preferences.rightSidebarOpen
          ? styles.workspaceGridNoRight
          : "",
  ]
    .filter(Boolean)
    .join(" ");

  const headingDateText =
    view === "monthly"
      ? formatDateLabel(anchorDate, locale, { month: "long", year: "numeric" })
      : view === "weekly"
        ? `${formatDateLabel(startOfWeek(anchorDate, data.preferences.weekStartsOn), locale, {
            month: "short",
            day: "numeric",
          })} – ${formatDateLabel(
            addDays(startOfWeek(anchorDate, data.preferences.weekStartsOn), 6),
            locale,
            { month: "short", day: "numeric", year: "numeric" }
          )}`
        : formatDateLabel(anchorDate, locale, {
            weekday: "long",
            month: "long",
            day: "numeric",
            year: "numeric",
          });

  return (
    <div className={`${shared.shell} page-width ${styles.shell}`}>
      <ToolHeader
        title={t("Daily & Weekly Planner", "Planner Harian & Mingguan")}
        toolSlug="planner"
        icon={<CalendarCheck2 size={22} />}
        showBreadcrumbs
      />

      {isDemoMode && (
        <div className={styles.banner}>
          <span>
            {t(
              "Sample Planner Mode — sample data is isolated from your personal workspace.",
              "Mode Planner Contoh — data contoh dipisahkan dari ruang kerja pribadi Anda."
            )}
          </span>
          <button type="button" className={styles.primaryBtn} onClick={exitDemoMode}>
            {t("Exit Sample Mode", "Keluar dari Mode Contoh")}
          </button>
        </div>
      )}

      {storageError && (
        <div className={styles.warningBox} role="alert">
          {t("Local storage notice:", "Catatan penyimpanan lokal:")} {storageError}
        </div>
      )}

      {/* Main Toolbar */}
      <div className={styles.topbar}>
        <div className={styles.topbarLeft}>
          <button
            type="button"
            className={styles.iconBtn}
            aria-label={t("Toggle left sidebar", "Tampilkan/sembunyikan panel kiri")}
            onClick={() =>
              update((prev) => ({
                ...prev,
                preferences: {
                  ...prev.preferences,
                  leftSidebarOpen: !prev.preferences.leftSidebarOpen,
                },
              }))
            }
          >
            <PanelLeft size={16} />
          </button>

          <button
            type="button"
            className={styles.iconBtn}
            onClick={() => setAnchorDate(todayStr)}
          >
            {t("Today", "Hari Ini")}
          </button>

          <button
            type="button"
            className={styles.iconBtn}
            aria-label={t("Previous", "Sebelumnya")}
            onClick={() => navigateStep(-1)}
          >
            <ChevronLeft size={16} />
          </button>
          <button
            type="button"
            className={styles.iconBtn}
            aria-label={t("Next", "Berikutnya")}
            onClick={() => navigateStep(1)}
          >
            <ChevronRight size={16} />
          </button>

          <h2 className={styles.dateHeading}>{headingDateText}</h2>
        </div>

        <div className={styles.topbarCenter}>
          <div className={styles.viewSwitcher} role="tablist" aria-label={t("Planner views", "Tampilan planner")}>
            {(
              [
                ["daily", t("Daily", "Harian")],
                ["weekly", t("Weekly", "Mingguan")],
                ["monthly", t("Monthly", "Bulanan")],
                ["agenda", t("Agenda", "Agenda")],
              ] as const
            ).map(([id, label]) => (
              <button
                key={id}
                type="button"
                role="tab"
                aria-selected={view === id}
                className={`${styles.viewTab} ${view === id ? styles.viewTabActive : ""}`}
                onClick={() => setView(id)}
              >
                {label}
              </button>
            ))}
          </div>
        </div>

        <div className={styles.topbarRight}>
          <div style={{ position: "relative", display: "flex", alignItems: "center" }}>
            <Search
              size={14}
              style={{ position: "absolute", left: 10, color: "var(--muted)", pointerEvents: "none" }}
            />
            <input
              ref={searchInputRef}
              type="search"
              className={styles.input}
              style={{ paddingLeft: 30, width: 170, minHeight: 34 }}
              placeholder={t("Search (⌘K)", "Cari (⌘K)")}
              aria-label={t("Search tasks and events", "Cari tugas dan acara")}
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
            />
          </div>

          <button
            type="button"
            className={styles.primaryBtn}
            onClick={() => setShowQuickAdd(true)}
          >
            <Plus size={15} />
            {t("Quick Add", "Tambah")}
          </button>

          <button
            type="button"
            className={styles.iconBtn}
            onClick={() => setShowStudio(true)}
            title={t("Printable & Shareable Planner Studio", "Studio Cetak Planner")}
          >
            <Printer size={15} />
            <span>{t("Print Studio", "Cetak")}</span>
          </button>

          <button
            type="button"
            className={styles.iconBtn}
            onClick={() => setShowTemplates(true)}
            title={t("Templates", "Template")}
          >
            <LayoutTemplate size={15} />
          </button>

          <button
            type="button"
            className={styles.iconBtn}
            onClick={() => setShowInsights(true)}
            title={t("Insights & Weekly Reflection", "Analisis & Refleksi")}
          >
            <BarChart3 size={15} />
          </button>

          <button
            type="button"
            className={styles.iconBtn}
            onClick={() => setShowSettings(true)}
            aria-label={t("Settings", "Pengaturan")}
          >
            <Settings2 size={15} />
          </button>

          <button
            type="button"
            className={styles.iconBtn}
            aria-label={t("Toggle right sidebar", "Tampilkan/sembunyikan panel kanan")}
            onClick={() =>
              update((prev) => ({
                ...prev,
                preferences: {
                  ...prev.preferences,
                  rightSidebarOpen: !prev.preferences.rightSidebarOpen,
                },
              }))
            }
          >
            <PanelRight size={16} />
          </button>
        </div>
      </div>

      {/* Mobile quick-drawer controls */}
      <div className={styles.mobileNav}>
        <button
          type="button"
          className={styles.iconBtn}
          onClick={() => setMobileDrawer("left")}
        >
          <PanelLeft size={14} />
          {t("Inbox & Categories", "Inbox & Kategori")}
        </button>
        <button
          type="button"
          className={styles.iconBtn}
          onClick={() => setMobileDrawer("right")}
        >
          <Sparkles size={14} />
          {t("Priorities & Notes", "Prioritas & Catatan")}
        </button>
      </div>

      {/* 3-Region Workspace */}
      <div className={gridClass}>
        {data.preferences.leftSidebarOpen && (
          <aside className={`${styles.sidebarPanel} ${styles.sidebarPanelDesktop}`} aria-label={t("Planner navigation", "Navigasi planner")}>
            <LeftSidebar
              anchorDate={anchorDate}
              todayStr={todayStr}
              weekStartsOn={data.preferences.weekStartsOn}
              locale={locale}
              t={t}
              categories={data.categories}
              tasks={filteredTasks}
              scheduledDatesSet={scheduledDatesSet}
              onSelectDate={(d) => setAnchorDate(d)}
              onJumpToday={() => setAnchorDate(todayStr)}
              onQuickAddInboxTask={(title) =>
                update((prev) => ({
                  ...prev,
                  tasks: [newTask({ title, dueDate: null }), ...prev.tasks],
                }))
              }
              onScheduleTask={(tk) =>
                handleScheduleTaskOnSlot(tk.id, anchorDate, 9 * 60)
              }
              onEditTask={(tk) => setEditingTask(tk)}
              onToggleCategory={(catId) =>
                update((prev) => ({
                  ...prev,
                  categories: prev.categories.map((c) =>
                    c.id === catId ? { ...c, visible: !c.visible } : c
                  ),
                }))
              }
              onAddCategory={(cat) =>
                update((prev) => ({
                  ...prev,
                  categories: [...prev.categories, cat],
                }))
              }
              onDeleteCategory={(catId) =>
                update((prev) => ({
                  ...prev,
                  categories: prev.categories.filter((c) => c.id !== catId),
                }))
              }
              onOpenCompleted={() => {
                setFilterStatus("completed");
                setView("agenda");
              }}
              onOpenSettings={() => setShowSettings(true)}
            />
          </aside>
        )}

        <main className={styles.mainPanel}>
          {isEmptyWorkspace ? (
            <OnboardingHero
              t={t}
              onPlanFirstDay={() => setShowQuickAdd(true)}
              onExploreTemplates={() => setShowTemplates(true)}
              onTrySample={enterDemoMode}
            />
          ) : view === "daily" || view === "weekly" ? (
            <TimelineView
              mode={view}
              anchorDate={anchorDate}
              todayStr={todayStr}
              weekStartsOn={data.preferences.weekStartsOn}
              showWeekends={data.preferences.showWeekends}
              workStartHour={data.preferences.workStartHour}
              workEndHour={data.preferences.workEndHour}
              timeFormat={data.preferences.timeFormat}
              snapMinutes={data.preferences.snapMinutes}
              timeZone={data.preferences.timeZone}
              locale={locale}
              t={t}
              occurrences={occurrences}
              categories={data.categories}
              onSelectDate={(d) => setAnchorDate(d)}
              onClickSlot={(date, startMinutes) =>
                setNewBlockSlot({ date, startMinutes })
              }
              onDropTaskOnSlot={handleScheduleTaskOnSlot}
              onMoveOccurrence={handleMoveOccurrence}
              onResizeOccurrence={handleResizeOccurrence}
              onSelectOccurrence={(occ) => setEditingOcc(occ)}
              onToggleCompleteOccurrence={handleToggleCompleteOccurrence}
            />
          ) : view === "monthly" ? (
            <MonthlyView
              anchorDate={anchorDate}
              todayStr={todayStr}
              weekStartsOn={data.preferences.weekStartsOn}
              locale={locale}
              t={t}
              occurrences={occurrences}
              tasks={filteredTasks}
              categories={data.categories}
              onSelectDate={(d) => setAnchorDate(d)}
              onSelectOccurrence={(occ) => setEditingOcc(occ)}
            />
          ) : (
            <AgendaView
              todayStr={todayStr}
              locale={locale}
              t={t}
              timeFormat={data.preferences.timeFormat}
              tasks={filteredTasks}
              occurrences={occurrences}
              categories={data.categories}
              filterCategory={filterCategory}
              filterPriority={filterPriority}
              filterStatus={filterStatus}
              onFilterCategory={setFilterCategory}
              onFilterPriority={setFilterPriority}
              onFilterStatus={setFilterStatus}
              onToggleTask={handleToggleTask}
              onEditTask={(tk) => setEditingTask(tk)}
              onSelectOccurrence={(occ) => setEditingOcc(occ)}
            />
          )}
        </main>

        {data.preferences.rightSidebarOpen && (
          <aside className={`${styles.sidebarPanel} ${styles.rightSidebarDesktop}`} aria-label={t("Day context", "Konteks harian")}>
            <RightSidebar
              anchorDate={anchorDate}
              todayStr={todayStr}
              locale={locale}
              t={t}
              tasks={filteredTasks}
              categories={data.categories}
              priorityIds={data.dailyPriorities[anchorDate] ?? []}
              workload={workload}
              noteContent={data.dailyNotes[anchorDate]?.content ?? ""}
              onSetPriorities={(nextIds) =>
                update((prev) => ({
                  ...prev,
                  dailyPriorities: {
                    ...prev.dailyPriorities,
                    [anchorDate]: nextIds.slice(0, 3),
                  },
                }))
              }
              onAddPriorityTask={(title) => {
                const task = newTask({
                  title,
                  dueDate: anchorDate,
                  priority: "high",
                });
                update((prev) => ({
                  ...prev,
                  tasks: [task, ...prev.tasks],
                  dailyPriorities: {
                    ...prev.dailyPriorities,
                    [anchorDate]: [
                      ...(prev.dailyPriorities[anchorDate] ?? []),
                      task.id,
                    ].slice(0, 3),
                  },
                }));
              }}
              onToggleTask={handleToggleTask}
              onEditTask={(tk) => setEditingTask(tk)}
              onUpdateNote={(content) =>
                update((prev) => ({
                  ...prev,
                  dailyNotes: {
                    ...prev.dailyNotes,
                    [anchorDate]: {
                      date: anchorDate,
                      content,
                      updatedAt: new Date().toISOString(),
                    },
                  },
                }))
              }
              onScheduleTask={(tk) =>
                handleScheduleTaskOnSlot(tk.id, anchorDate, 9 * 60)
              }
            />
          </aside>
        )}
      </div>

      {/* Mobile Drawer Sheet */}
      {mobileDrawer !== "none" && (
        <div className={styles.modalBackdrop} onClick={() => setMobileDrawer("none")}>
          <div className={styles.modalCard} onClick={(e) => e.stopPropagation()}>
            <div className={styles.sectionHeader}>
              <strong>
                {mobileDrawer === "left"
                  ? t("Inbox & Categories", "Kotak Masuk & Kategori")
                  : t("Priorities, Workload & Notes", "Prioritas, Beban Waktu & Catatan")}
              </strong>
              <button type="button" className={styles.iconBtn} onClick={() => setMobileDrawer("none")}>
                <X size={15} />
              </button>
            </div>
            {mobileDrawer === "left" ? (
              <LeftSidebar
                anchorDate={anchorDate}
                todayStr={todayStr}
                weekStartsOn={data.preferences.weekStartsOn}
                locale={locale}
                t={t}
                categories={data.categories}
                tasks={filteredTasks}
                scheduledDatesSet={scheduledDatesSet}
                onSelectDate={(d) => {
                  setAnchorDate(d);
                  setMobileDrawer("none");
                }}
                onJumpToday={() => {
                  setAnchorDate(todayStr);
                  setMobileDrawer("none");
                }}
                onQuickAddInboxTask={(title) =>
                  update((prev) => ({
                    ...prev,
                    tasks: [newTask({ title, dueDate: null }), ...prev.tasks],
                  }))
                }
                onScheduleTask={(tk) => handleScheduleTaskOnSlot(tk.id, anchorDate, 9 * 60)}
                onEditTask={(tk) => setEditingTask(tk)}
                onToggleCategory={(catId) =>
                  update((prev) => ({
                    ...prev,
                    categories: prev.categories.map((c) =>
                      c.id === catId ? { ...c, visible: !c.visible } : c
                    ),
                  }))
                }
                onAddCategory={(cat) =>
                  update((prev) => ({
                    ...prev,
                    categories: [...prev.categories, cat],
                  }))
                }
                onDeleteCategory={(catId) =>
                  update((prev) => ({
                    ...prev,
                    categories: prev.categories.filter((c) => c.id !== catId),
                  }))
                }
                onOpenCompleted={() => {
                  setFilterStatus("completed");
                  setView("agenda");
                  setMobileDrawer("none");
                }}
                onOpenSettings={() => {
                  setMobileDrawer("none");
                  setShowSettings(true);
                }}
              />
            ) : (
              <RightSidebar
                anchorDate={anchorDate}
                todayStr={todayStr}
                locale={locale}
                t={t}
                tasks={filteredTasks}
                categories={data.categories}
                priorityIds={data.dailyPriorities[anchorDate] ?? []}
                workload={workload}
                noteContent={data.dailyNotes[anchorDate]?.content ?? ""}
                onSetPriorities={(nextIds) =>
                  update((prev) => ({
                    ...prev,
                    dailyPriorities: {
                      ...prev.dailyPriorities,
                      [anchorDate]: nextIds.slice(0, 3),
                    },
                  }))
                }
                onAddPriorityTask={(title) => {
                  const task = newTask({ title, dueDate: anchorDate, priority: "high" });
                  update((prev) => ({
                    ...prev,
                    tasks: [task, ...prev.tasks],
                    dailyPriorities: {
                      ...prev.dailyPriorities,
                      [anchorDate]: [
                        ...(prev.dailyPriorities[anchorDate] ?? []),
                        task.id,
                      ].slice(0, 3),
                    },
                  }));
                }}
                onToggleTask={handleToggleTask}
                onEditTask={(tk) => setEditingTask(tk)}
                onUpdateNote={(content) =>
                  update((prev) => ({
                    ...prev,
                    dailyNotes: {
                      ...prev.dailyNotes,
                      [anchorDate]: {
                        date: anchorDate,
                        content,
                        updatedAt: new Date().toISOString(),
                      },
                    },
                  }))
                }
                onScheduleTask={(tk) => handleScheduleTaskOnSlot(tk.id, anchorDate, 9 * 60)}
              />
            )}
          </div>
        </div>
      )}

      {/* Undo Snackbar */}
      {undoLabel && (
        <div
          role="status"
          style={{
            position: "fixed",
            bottom: 20,
            left: "50%",
            transform: "translateX(-50%)",
            zIndex: 70,
            background: "var(--ink)",
            color: BRAND_COLORS.surface,
            padding: "10px 16px",
            borderRadius: 999,
            display: "flex",
            alignItems: "center",
            gap: 12,
            boxShadow: "var(--shadow-lg)",
            fontSize: "0.85rem",
            fontWeight: 600,
          }}
        >
          <span>{undoLabel}</span>
          <button
            type="button"
            onClick={undo}
            style={{
              background: "var(--palette-lime)",
              color: "var(--ink)",
              border: "none",
              borderRadius: 999,
              padding: "4px 10px",
              fontWeight: 800,
              cursor: "pointer",
              display: "inline-flex",
              alignItems: "center",
              gap: 4,
            }}
          >
            <RotateCcw size={12} />
            {t("Undo", "Urungkan")}
          </button>
          <button
            type="button"
            onClick={dismissUndo}
            aria-label={t("Dismiss", "Tutup")}
            style={{ background: "none", border: "none", color: BRAND_COLORS.surface, cursor: "pointer" }}
          >
            <X size={14} />
          </button>
        </div>
      )}

      {/* Modals */}
      {showQuickAdd && (
        <QuickAddModal
          todayStr={todayStr}
          anchorDate={anchorDate}
          timeFormat={data.preferences.timeFormat}
          timeZone={data.preferences.timeZone}
          locale={locale}
          t={t}
          categories={data.categories}
          onClose={() => setShowQuickAdd(false)}
          onSave={({ task, block }) =>
            update((prev) => ({
              ...prev,
              tasks: task ? [task, ...prev.tasks] : prev.tasks,
              blocks: block ? [...prev.blocks, block] : prev.blocks,
            }))
          }
        />
      )}

      {(editingTask || showNewTaskModal) && (
        <TaskEditorModal
          task={editingTask}
          categories={data.categories}
          locale={locale}
          t={t}
          onClose={() => {
            setEditingTask(null);
            setShowNewTaskModal(false);
          }}
          onSave={(saved) =>
            update((prev) => {
              const exists = prev.tasks.some((tk) => tk.id === saved.id);
              return {
                ...prev,
                tasks: exists
                  ? prev.tasks.map((tk) => (tk.id === saved.id ? saved : tk))
                  : [saved, ...prev.tasks],
              };
            })
          }
          onDuplicate={(tk) =>
            update((prev) => ({
              ...prev,
              tasks: [
                newTask({
                  ...tk,
                  id: undefined,
                  title: `${tk.title} (${t("Copy", "Salinan")})`,
                }),
                ...prev.tasks,
              ],
            }))
          }
          onDelete={(taskId) =>
            update(
              (prev) => ({
                ...prev,
                tasks: prev.tasks.filter((tk) => tk.id !== taskId),
                blocks: prev.blocks.filter((b) => b.taskId !== taskId),
              }),
              { undoMessage: t("Deleted task", "Tugas dihapus") }
            )
          }
          onMoveToInbox={(taskId) =>
            update((prev) => ({
              ...prev,
              tasks: prev.tasks.map((tk) =>
                tk.id === taskId ? { ...tk, dueDate: null } : tk
              ),
            }))
          }
        />
      )}

      {(editingOcc || newBlockSlot) && (
        <BlockEditorModal
          occurrence={editingOcc}
          initialDate={newBlockSlot?.date}
          initialStartMinutes={newBlockSlot?.startMinutes}
          sourceBlock={
            editingOcc
              ? data.blocks.find((b) => b.id === editingOcc.blockId) ?? null
              : null
          }
          categories={data.categories}
          timeZone={data.preferences.timeZone}
          locale={locale}
          t={t}
          onClose={() => {
            setEditingOcc(null);
            setNewBlockSlot(null);
          }}
          onSaveNew={(block) =>
            update((prev) => ({ ...prev, blocks: [...prev.blocks, block] }))
          }
          onSaveExisting={handleSaveExistingBlock}
          onDeleteOccurrence={handleDeleteOccurrence}
        />
      )}

      {showTemplates && (
        <TemplatesModal
          locale={locale}
          t={t}
          hasExistingData={data.tasks.length > 0 || data.blocks.length > 0}
          onApplyTemplate={(tpl, mode) => {
            const built = tpl.build(anchorDate, locale);
            update((prev) => ({
              ...prev,
              tasks: mode === "replace" ? built.tasks : [...built.tasks, ...prev.tasks],
              blocks: mode === "replace" ? built.blocks : [...prev.blocks, ...built.blocks],
              dailyPriorities:
                built.priorities.length > 0
                  ? {
                      ...prev.dailyPriorities,
                      [anchorDate]: built.priorities.slice(0, 3),
                    }
                  : prev.dailyPriorities,
            }));
          }}
          onClose={() => setShowTemplates(false)}
        />
      )}

      {showStudio && (
        <Suspense fallback={null}>
          <PlannerStudioModal
            data={data}
            anchorDate={anchorDate}
            locale={locale}
            t={t}
            onSavePrefs={(exportPreferences) =>
              update((prev) => ({ ...prev, exportPreferences }))
            }
            onClose={() => setShowStudio(false)}
          />
        </Suspense>
      )}

      {showInsights && (
        <Suspense fallback={null}>
          <InsightsModal
            data={data}
            todayStr={todayStr}
            anchorDate={anchorDate}
            locale={locale}
            t={t}
            onSaveReflection={(ref) =>
              update((prev) => ({
                ...prev,
                weeklyReflections: {
                  ...prev.weeklyReflections,
                  [ref.weekStart]: ref,
                },
              }))
            }
            onCarryForwardTasks={(taskIds, targetDate) => {
              const idSet = new Set(taskIds);
              update((prev) => ({
                ...prev,
                tasks: prev.tasks.map((tk) =>
                  idSet.has(tk.id) ? { ...tk, dueDate: targetDate } : tk
                ),
              }));
            }}
            onClose={() => setShowInsights(false)}
          />
        </Suspense>
      )}

      {showSettings && (
        <SettingsModal
          data={data}
          locale={locale}
          t={t}
          onUpdatePreferences={(preferences) =>
            update((prev) => ({ ...prev, preferences }))
          }
          onRestoreWorkspace={(next) => update(() => next)}
          onImportIcsBlocks={(blocks) =>
            update((prev) => ({ ...prev, blocks: [...prev.blocks, ...blocks] }))
          }
          onClearAll={clearAllData}
          onClose={() => setShowSettings(false)}
        />
      )}

      {/* Supporting SEO Content */}
      <section className={styles.seoSection} aria-label={t("About Daily & Weekly Planner", "Tentang Planner Harian & Mingguan")}>
        {i18n.planner.seoSections.map((sec) => (
          <article key={sec.title} className={styles.seoCard}>
            <h2>{sec.title}</h2>
            <p>{sec.body}</p>
          </article>
        ))}
      </section>
    </div>
  );
}
