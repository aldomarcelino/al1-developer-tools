"use client";

import { useToolFile, stageToolFile, type StagedToolFile } from "@/hooks/use-tool-file";
import { useDebouncedValue } from "@/hooks/use-debounced-value";
import { useShortcutModifier } from "@/hooks/use-shortcut-modifier";
import { deletePlannerTasks } from "@/lib/browser/delete-workspace-items";
import {
  lazy,
  Suspense,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react";
import {
  ArrowLeft,
  BarChart3,
  ChevronLeft,
  ChevronRight,
  LayoutTemplate,
  PanelLeft,
  PanelRight,
  PanelRightOpen,
  Plus,
  Printer,
  Search,
  Settings2,
  X,
} from "lucide-react";
import { ActionButton } from "@/components/ui/action-button";
import { Alert } from "@/components/ui/alert";
import { ModalDialog } from "@/components/ui/modal-dialog";
import { SegmentedTabs } from "@/components/ui/segmented-tabs";
import { Snackbar } from "@/components/ui/snackbar";
import { TextField } from "@/components/ui/text-field";
import { useI18n } from "@/lib/i18n/context";
import shared from "@/styles/shared/toolkit.module.css";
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
import { PlannerLanding } from "./planner-landing";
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

const VALID_VIEWS = new Set<PlannerView>(["daily", "weekly", "monthly", "agenda"]);

function parsePlannerView(value: string | null): PlannerView | null {
  return value && VALID_VIEWS.has(value as PlannerView) ? (value as PlannerView) : null;
}

function parsePlainDateParam(value: string | null): string | null {
  if (!value || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return null;
  const parsed = parsePlainDate(value);
  const normalized = `${String(parsed.year).padStart(4, "0")}-${String(parsed.month).padStart(2, "0")}-${String(parsed.day).padStart(2, "0")}`;
  return normalized === value ? value : null;
}

function syncWorkspaceParams(view: PlannerView, date: string) {
  if (typeof window === "undefined") return;
  const url = new URL(window.location.href);
  url.searchParams.set("view", view);
  if (date) url.searchParams.set("date", date);
  else url.searchParams.delete("date");
  if (url.href !== window.location.href) {
    window.history.replaceState(null, "", url);
  }
}

export function PlannerWorkspace({ children }: { children?: ReactNode }) {
  const { locale, t: i18n } = useI18n();
  const t = i18n.planner;
  const modifier = useShortcutModifier();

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

  const [inWorkspace, setInWorkspace] = useState(false);
  const pageRef = useRef<HTMLDivElement>(null);
  const previousMode = useRef(false);

  const todayStr = useMemo(
    () => todayPlainDate(data.preferences.timeZone),
    [data.preferences.timeZone]
  );
  const [anchorDate, setAnchorDate] = useState(todayStr);
  const [viewOverride, setViewOverride] = useState<PlannerView | null>(null);
  const [searchQuery, setSearchQuery] = useState("");
  const debouncedSearchQuery = useDebouncedValue(searchQuery, 250);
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
  const view = viewOverride ?? data.preferences.preferredView;

  useEffect(() => {
    const readMode = () => {
      const edit = window.location.hash === "#edit";
      const params = new URLSearchParams(window.location.search);
      const urlView = edit ? parsePlannerView(params.get("view")) : null;
      const urlDate = edit ? parsePlainDateParam(params.get("date")) : null;
      setInWorkspace(edit);
      setViewOverride(urlView);
      if (urlDate) setAnchorDate(urlDate);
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

  const setView = useCallback(
    (nextView: PlannerView) => {
      setViewOverride(nextView);
      if (inWorkspace) {
        syncWorkspaceParams(nextView, anchorDate);
      }
      update((prev) => ({
        ...prev,
        preferences: { ...prev.preferences, preferredView: nextView },
      }));
    },
    [anchorDate, inWorkspace, update]
  );

  const selectAnchorDate = useCallback(
    (nextDateOrUpdater: string | ((prev: string) => string)) => {
      setAnchorDate((prev) => {
        const next =
          typeof nextDateOrUpdater === "function"
            ? nextDateOrUpdater(prev)
            : nextDateOrUpdater;
        if (inWorkspace) {
          syncWorkspaceParams(view, next);
        }
        return next;
      });
    },
    [inWorkspace, view]
  );

  const openWorkspace = useCallback(
    (options?: { templates?: boolean; sample?: boolean }) => {
      const url = new URL(window.location.href);
      url.hash = "edit";
      url.searchParams.set("view", view);
      url.searchParams.set("date", anchorDate);
      if (url.href !== window.location.href) {
        window.history.pushState(null, "", url);
      }
      setInWorkspace(true);
      if (options?.sample) enterDemoMode();
      if (options?.templates) setShowTemplates(true);
    },
    [anchorDate, enterDemoMode, view]
  );

  const [stagedFile, setStagedFile] = useState<StagedToolFile>();
  useToolFile("planner", (file, mode) => {
    setStagedFile(stageToolFile(file, mode));
    openWorkspace();
    setShowSettings(true);
  });

  const closeWorkspace = useCallback(() => {
    const url = new URL(window.location.href);
    url.hash = "";
    url.searchParams.delete("view");
    url.searchParams.delete("date");
    if (url.href !== window.location.href) {
      window.history.replaceState(null, "", url);
    }
    setInWorkspace(false);
    setMobileDrawer("none");
    setShowQuickAdd(false);
    setEditingTask(null);
    setShowNewTaskModal(false);
    setEditingOcc(null);
    setNewBlockSlot(null);
    setShowStudio(false);
    setShowTemplates(false);
    setShowInsights(false);
    setShowSettings(false);
  }, []);

  // Global keyboard shortcuts (workspace mode only)
  useEffect(() => {
    if (!inWorkspace) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.defaultPrevented || e.isComposing || e.keyCode === 229) return;
      if (mobileDrawer !== "none") return;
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
      if (e.metaKey || e.ctrlKey || e.altKey) return;
      const key = e.key.toLowerCase();
      if (key === "n") {
        e.preventDefault();
        setShowQuickAdd(true);
      } else if (key === "t") {
        e.preventDefault();
        selectAnchorDate(todayStr);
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
  }, [inWorkspace, mobileDrawer, selectAnchorDate, setView, todayStr]);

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

  const normalizedQuery = debouncedSearchQuery.trim().toLowerCase();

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
  }, [
    data.blocks,
    data.exceptions,
    normalizedQuery,
    rangeEnd,
    rangeStart,
    tasksById,
    visibleCatIds,
  ]);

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
    if (view === "daily") selectAnchorDate((d) => addDays(d, dir));
    else if (view === "weekly") selectAnchorDate((d) => addDays(d, dir * 7));
    else if (view === "monthly") selectAnchorDate((d) => addMonths(d, dir));
  };

  const handleToggleTask = (task: PlannerTask) => {
    const nextStatus: TaskStatus = task.status === "completed" ? "todo" : "completed";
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
            ? t.taskCompleted.replace("{title}", () => String(task.title))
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
        action: (nextStatus === "completed" ? "completed" : "modified") as
          "completed" | "modified",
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
      { undoMessage: t.eventRemoved.replace("{title}", () => String(occ.title)) }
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
    view === "agenda"
      ? t.scheduleOverview
      : view === "monthly"
        ? formatDateLabel(anchorDate, locale, { month: "long", year: "numeric" })
        : view === "weekly"
          ? `${formatDateLabel(rangeStart, locale, { month: "short", day: "numeric" })} – ${formatDateLabel(rangeEnd, locale, { month: "short", day: "numeric", year: "numeric" })}`
          : formatDateLabel(anchorDate, locale, {
              weekday: "long",
              month: "long",
              day: "numeric",
              year: "numeric",
            });

  const selectSidebarDate = (date: string) => {
    selectAnchorDate(date);
    setMobileDrawer("none");
  };

  const editSidebarTask = (task: PlannerTask) => {
    setMobileDrawer("none");
    setEditingTask(task);
  };

  const leftSidebar = (
    <LeftSidebar
      anchorDate={anchorDate}
      todayStr={todayStr}
      weekStartsOn={data.preferences.weekStartsOn}
      locale={locale}
      t={t}
      categories={data.categories}
      tasks={filteredTasks}
      scheduledDatesSet={scheduledDatesSet}
      onSelectDate={selectSidebarDate}
      onJumpToday={() => selectSidebarDate(todayStr)}
      onQuickAddInboxTask={(title) =>
        update((prev) => ({
          ...prev,
          tasks: [newTask({ title, dueDate: null }), ...prev.tasks],
        }))
      }
      onScheduleTask={(tk) => handleScheduleTaskOnSlot(tk.id, anchorDate, 9 * 60)}
      onEditTask={editSidebarTask}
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
  );

  const rightSidebar = (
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
            [anchorDate]: [...(prev.dailyPriorities[anchorDate] ?? []), task.id].slice(
              0,
              3
            ),
          },
        }));
      }}
      onToggleTask={handleToggleTask}
      onEditTask={editSidebarTask}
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
  );

  const hasUserData = data.tasks.length > 0 || data.blocks.length > 0;
  const pageClass = `workspace-page page-width ${shared.toolkit} ${styles.shell}`;

  if (!inWorkspace) {
    return (
      <>
        <div className={pageClass} ref={pageRef} tabIndex={-1}>
          <PlannerLanding
            t={t}
            ready={status === "ready"}
            hasData={hasUserData}
            onStart={() => openWorkspace()}
            onOpenTemplates={() => openWorkspace({ templates: true })}
            onTrySample={() => openWorkspace({ sample: true })}
          />
        </div>
        {children}
      </>
    );
  }

  return (
    <div
      className={`${pageClass} ${styles.workspaceFull}`}
      ref={pageRef}
      tabIndex={-1}
      role="region"
      aria-label={t.dailyWeeklyPlanner}
    >
      <div className={styles.fullShell}>
        {isDemoMode && (
          <Alert
            size="sm"
            title={t.samplePlanner}
            action={
              <ActionButton size="sm" onClick={exitDemoMode}>
                {t.exitSampleMode}
              </ActionButton>
            }
          >
            {t.changesHereAreKeptSeparate}
          </Alert>
        )}

        {storageError && (
          <Alert variant="warning" title={t.localStorage}>
            {storageError}
          </Alert>
        )}

        <div className={styles.topbar}>
          <div className={styles.toolbarRow}>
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
              <SegmentedTabs<PlannerView>
                value={view}
                onChange={setView}
                idPrefix="planner"
                ariaLabel={t.plannerViews}
                className={styles.viewTabs}
                size="sm"
                mobileSize="xs"
                options={[
                  { value: "daily", label: t.daily },
                  { value: "weekly", label: t.weekly },
                  { value: "monthly", label: t.monthly },
                  { value: "agenda", label: t.agenda },
                ]}
              />
            </div>

            <div className={styles.toolbarPrimary}>
              <div className={styles.searchField}>
                <Search size={15} aria-hidden="true" className={styles.searchIcon} />
                <TextField
                  ref={searchInputRef}
                  type="text"
                  className={styles.searchInput}
                  placeholder={t.searchPlanner}
                  aria-label={t.searchTasksAndEvents}
                  aria-keyshortcuts={modifier === "⌘" ? "Meta+K" : "Control+K"}
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                />
                {searchQuery && (
                  <button
                    type="button"
                    className={styles.searchClearBtn}
                    aria-label={t.clearSearch}
                    onClick={() => {
                      setSearchQuery("");
                      searchInputRef.current?.focus();
                    }}
                  >
                    <X size={13} aria-hidden="true" />
                  </button>
                )}
              </div>
              <ActionButton
                variant="primary"
                size="sm"
                onClick={() => setShowQuickAdd(true)}
              >
                <Plus size={16} aria-hidden="true" />
                {t.quickAddButton}
              </ActionButton>
            </div>
          </div>

          <div className={styles.toolbarContext}>
            <div className={styles.toolbarDate}>
              <h2 className={styles.dateHeading}>{headingDateText}</h2>
              {view !== "agenda" && (
                <div
                  className={styles.toolbarGroup}
                  role="group"
                  aria-label={t.dateNavigation}
                >
                  <ActionButton
                    size="sm"
                    iconOnly
                    aria-label={t.previous}
                    onClick={() => navigateStep(-1)}
                  >
                    <ChevronLeft size={16} aria-hidden="true" />
                  </ActionButton>
                  <ActionButton size="sm" onClick={() => selectAnchorDate(todayStr)}>
                    {t.todayButton}
                  </ActionButton>
                  <ActionButton
                    size="sm"
                    iconOnly
                    aria-label={t.next}
                    onClick={() => navigateStep(1)}
                  >
                    <ChevronRight size={16} aria-hidden="true" />
                  </ActionButton>
                </div>
              )}
            </div>

            <div
              className={styles.toolbarActions}
              role="group"
              aria-label={t.plannerActions}
            >
              <ActionButton size="sm" onClick={() => setShowTemplates(true)}>
                <LayoutTemplate size={15} aria-hidden="true" />
                <span className={styles.actionLabel}>{t.templates}</span>
              </ActionButton>
              <ActionButton size="sm" onClick={() => setShowInsights(true)}>
                <BarChart3 size={15} aria-hidden="true" />
                <span className={styles.actionLabel}>{t.insights}</span>
              </ActionButton>
              <span className={styles.toolbarDivider} aria-hidden="true" />
              <ActionButton
                size="sm"
                iconOnly
                aria-label={t.printStudio}
                onClick={() => setShowStudio(true)}
              >
                <Printer size={16} aria-hidden="true" />
              </ActionButton>
              <ActionButton
                size="sm"
                iconOnly
                aria-label={t.settings}
                onClick={() => setShowSettings(true)}
              >
                <Settings2 size={16} aria-hidden="true" />
              </ActionButton>
              <ActionButton
                size="sm"
                iconOnly
                active={data.preferences.leftSidebarOpen}
                className={styles.leftSidebarDesktop}
                aria-label={t.inboxCategories}
                aria-pressed={data.preferences.leftSidebarOpen}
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
                <PanelLeft size={16} aria-hidden="true" />
              </ActionButton>
              <ActionButton
                size="sm"
                iconOnly
                active={data.preferences.rightSidebarOpen}
                className={styles.rightSidebarDesktop}
                aria-label={t.prioritiesNotes}
                aria-pressed={data.preferences.rightSidebarOpen}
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
                <PanelRight size={16} aria-hidden="true" />
              </ActionButton>
            </div>
          </div>

          <div className={styles.mobileNav}>
            <ActionButton
              size="sm"
              className={styles.leftDrawerButton}
              aria-haspopup="dialog"
              onClick={() => setMobileDrawer("left")}
            >
              <PanelLeft size={15} aria-hidden="true" />
              {t.inboxCategories}
            </ActionButton>
            <ActionButton
              size="sm"
              aria-haspopup="dialog"
              onClick={() => setMobileDrawer("right")}
            >
              <PanelRightOpen size={15} aria-hidden="true" />
              {t.prioritiesNotes}
            </ActionButton>
          </div>
        </div>

        {/* 3-Region Workspace */}
        <div className={gridClass}>
          {data.preferences.leftSidebarOpen && (
            <aside
              className={`${styles.sidebarPanel} ${styles.leftSidebarDesktop}`}
              aria-label={t.plannerNavigation}
            >
              {leftSidebar}
            </aside>
          )}

          <section
            className={styles.mainPanel}
            role="tabpanel"
            id={`planner-panel-${view}`}
            aria-labelledby={`planner-tab-${view}`}
            tabIndex={0}
          >
            {isEmptyWorkspace && (
              <OnboardingHero
                t={t}
                onPlanFirstDay={() => setShowQuickAdd(true)}
                onExploreTemplates={() => setShowTemplates(true)}
                onTrySample={enterDemoMode}
              />
            )}
            {view === "daily" || view === "weekly" ? (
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
                onSelectDate={(d) => selectAnchorDate(d)}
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
                onSelectDate={(d) => selectAnchorDate(d)}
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
          </section>

          {data.preferences.rightSidebarOpen && (
            <aside
              className={`${styles.sidebarPanel} ${styles.rightSidebarDesktop}`}
              aria-label={t.dayContext}
            >
              {rightSidebar}
            </aside>
          )}
        </div>

        {mobileDrawer !== "none" && (
          <ModalDialog
            open
            onClose={() => setMobileDrawer("none")}
            title={
              mobileDrawer === "left" ? t.inboxCategories : t.prioritiesWorkloadNotes
            }
            maxWidth={520}
          >
            {mobileDrawer === "left" ? leftSidebar : rightSidebar}
          </ModalDialog>
        )}

        <Snackbar
          snackbar={
            undoLabel
              ? {
                  message: undoLabel,
                  variant: "info",
                  action: { label: t.undo, onClick: undo },
                }
              : null
          }
          onDismiss={dismissUndo}
        />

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
                if (editingTask && !exists) return prev;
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
                    title: `${tk.title} (${t.copy})`,
                  }),
                  ...prev.tasks,
                ],
              }))
            }
            onDelete={(taskId) =>
              update((prev) => deletePlannerTasks(prev, new Set([taskId])), {
                undoMessage: t.deletedTask,
              })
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
                ? (data.blocks.find((b) => b.id === editingOcc.blockId) ?? null)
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
            t={t}
            hasExistingData={data.tasks.length > 0 || data.blocks.length > 0}
            onApplyTemplate={(tpl, mode) => {
              const built = tpl.build(anchorDate, locale);
              update((prev) => ({
                ...prev,
                tasks: mode === "replace" ? built.tasks : [...built.tasks, ...prev.tasks],
                blocks:
                  mode === "replace" ? built.blocks : [...prev.blocks, ...built.blocks],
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
            stagedFile={stagedFile}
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
      </div>
    </div>
  );
}
