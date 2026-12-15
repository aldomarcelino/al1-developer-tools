import { BRAND_COLORS } from "../../../lib/brand-colors.ts";
export type Priority = "none" | "low" | "medium" | "high" | "urgent";

export type TaskStatus = "todo" | "in_progress" | "completed" | "cancelled";

export type RecurrenceFreq =
  "daily" | "weekdays" | "weekly" | "monthly" | "yearly" | "custom_days";

export type RecurrenceEndType = "never" | "on_date" | "after_count";

export interface RecurrenceRule {
  freq: RecurrenceFreq;
  interval: number;
  /** 0 = Sunday .. 6 = Saturday */
  byWeekdays?: number[];
  /** 1..31 */
  monthDay?: number;
  endType: RecurrenceEndType;
  /** YYYY-MM-DD when endType === "on_date" */
  endDate?: string;
  /** Positive integer when endType === "after_count" */
  count?: number;
}

export interface Subtask {
  id: string;
  title: string;
  done: boolean;
}

export interface PlannerTask {
  id: string;
  title: string;
  description: string;
  notes: string;
  /** YYYY-MM-DD or null. Kept strictly separate from scheduled time blocks. */
  dueDate: string | null;
  priority: Priority;
  status: TaskStatus;
  categoryId: string;
  customColor?: string;
  estimatedMinutes: number;
  actualMinutes?: number;
  subtasks: Subtask[];
  recurrence: RecurrenceRule | null;
  order: number;
  archived: boolean;
  createdAt: string;
  updatedAt: string;
}

export type TimeBlockKind = "event" | "task_block";

export interface TimeBlock {
  id: string;
  kind: TimeBlockKind;
  /** References an existing PlannerTask when kind === "task_block". */
  taskId?: string;
  title: string;
  notes: string;
  /** YYYY-MM-DD */
  date: string;
  /** Minutes from midnight (0..1439). Null when allDay === true. */
  startMinutes: number | null;
  /** Minutes from midnight (1..1440). Null when allDay === true. */
  endMinutes: number | null;
  allDay: boolean;
  categoryId: string;
  customColor?: string;
  /** IANA time zone name, e.g. "Asia/Jakarta" */
  timeZone: string;
  recurrence: RecurrenceRule | null;
  createdAt: string;
  updatedAt: string;
}

export type RecurrenceExceptionAction = "skip" | "completed" | "modified";

export interface RecurrenceException {
  id: string;
  parentId: string;
  targetType: "task" | "block";
  /** Original occurrence date YYYY-MM-DD */
  occurrenceDate: string;
  action: RecurrenceExceptionAction;
  overrideTitle?: string;
  overrideDate?: string;
  overrideStartMinutes?: number | null;
  overrideEndMinutes?: number | null;
  overrideAllDay?: boolean;
  overrideNotes?: string;
  overrideCategoryId?: string;
  overrideStatus?: TaskStatus;
}

export type CategoryIconKey =
  | "circle"
  | "square"
  | "triangle"
  | "diamond"
  | "hexagon"
  | "star"
  | "clock"
  | "briefcase";

export interface Category {
  id: string;
  name: string;
  nameId?: string;
  color: string;
  icon: CategoryIconKey;
  visible: boolean;
  order: number;
  isDefault: boolean;
}

export interface DailyNote {
  date: string;
  content: string;
  updatedAt: string;
}

export interface WeeklyReflection {
  weekStart: string;
  wentWell: string;
  accomplished: string;
  struggled: string;
  improveNext: string;
  updatedAt: string;
}

export type PlannerView = "daily" | "weekly" | "monthly" | "agenda";

export interface PlannerPreferences {
  preferredView: PlannerView;
  weekStartsOn: 0 | 1;
  showWeekends: boolean;
  timeFormat: "12h" | "24h";
  workStartHour: number;
  workEndHour: number;
  snapMinutes: 5 | 15 | 30 | 60;
  leftSidebarOpen: boolean;
  rightSidebarOpen: boolean;
  timeZone: string;
}

export type StudioLayout =
  "daily" | "weekly" | "monthly" | "priorities" | "timeblock" | "blank";

export type StudioStyle =
  | "geometric_pop"
  | "minimal_ink"
  | "soft_pastel"
  | "editorial_bold"
  | "retro_grid"
  | "clean_academic";

export type StudioPageSize =
  "a4" | "a5" | "letter" | "square" | "portrait_4_5" | "wallpaper_9_16";

export interface ExportPreferences {
  layout: StudioLayout;
  style: StudioStyle;
  pageSize: StudioPageSize;
  orientation: "portrait" | "landscape";
  accentColor: string;
  bgColor: string;
  title: string;
  includeTasks: boolean;
  includeCompleted: boolean;
  includeNotes: boolean;
  includeDecorations: boolean;
  inkFriendly: boolean;
  density: "comfortable" | "compact";
}

export interface PlannerWorkspaceData {
  schemaVersion: 1;
  tasks: PlannerTask[];
  blocks: TimeBlock[];
  exceptions: RecurrenceException[];
  categories: Category[];
  /** date YYYY-MM-DD -> array of up to 3 PlannerTask IDs */
  dailyPriorities: Record<string, string[]>;
  dailyNotes: Record<string, DailyNote>;
  weeklyReflections: Record<string, WeeklyReflection>;
  preferences: PlannerPreferences;
  exportPreferences: ExportPreferences;
}

export const CURATED_PALETTE = [
  BRAND_COLORS.orange, // Vibrant orange
  BRAND_COLORS.green, // Emerald
  BRAND_COLORS.lilac, // Periwinkle
  BRAND_COLORS.lilac, // Lilac
  BRAND_COLORS.lime, // Lemon yellow
  BRAND_COLORS.error, // Soft coral
  BRAND_COLORS.orange, // Soft orange
  BRAND_COLORS.ink, // Dark ink
] as const;

export const DEFAULT_CATEGORIES: Category[] = [
  {
    id: "work",
    name: "Work",
    nameId: "Kerja",
    color: BRAND_COLORS.orange,
    icon: "briefcase",
    visible: true,
    order: 0,
    isDefault: true,
  },
  {
    id: "study",
    name: "Study",
    nameId: "Belajar",
    color: BRAND_COLORS.lilac,
    icon: "triangle",
    visible: true,
    order: 1,
    isDefault: true,
  },
  {
    id: "personal",
    name: "Personal",
    nameId: "Pribadi",
    color: BRAND_COLORS.lilac,
    icon: "circle",
    visible: true,
    order: 2,
    isDefault: true,
  },
  {
    id: "health",
    name: "Health",
    nameId: "Kesehatan",
    color: BRAND_COLORS.green,
    icon: "hexagon",
    visible: true,
    order: 3,
    isDefault: true,
  },
  {
    id: "finance",
    name: "Finance",
    nameId: "Keuangan",
    color: BRAND_COLORS.lime,
    icon: "diamond",
    visible: true,
    order: 4,
    isDefault: true,
  },
  {
    id: "family",
    name: "Family",
    nameId: "Keluarga",
    color: BRAND_COLORS.error,
    icon: "star",
    visible: true,
    order: 5,
    isDefault: true,
  },
  {
    id: "meetings",
    name: "Meetings",
    nameId: "Rapat",
    color: BRAND_COLORS.orange,
    icon: "square",
    visible: true,
    order: 6,
    isDefault: true,
  },
  {
    id: "focus",
    name: "Focus time",
    nameId: "Waktu fokus",
    color: BRAND_COLORS.ink,
    icon: "clock",
    visible: true,
    order: 7,
    isDefault: true,
  },
];

export function defaultTimeZone(): string {
  try {
    return Intl.DateTimeFormat().resolvedOptions().timeZone || "UTC";
  } catch {
    return "UTC";
  }
}

export function defaultPreferences(): PlannerPreferences {
  return {
    preferredView: "weekly",
    weekStartsOn: 1,
    showWeekends: true,
    timeFormat: "24h",
    workStartHour: 8,
    workEndHour: 18,
    snapMinutes: 15,
    leftSidebarOpen: true,
    rightSidebarOpen: true,
    timeZone: defaultTimeZone(),
  };
}

export function defaultExportPreferences(): ExportPreferences {
  return {
    layout: "weekly",
    style: "geometric_pop",
    pageSize: "a4",
    orientation: "landscape",
    accentColor: BRAND_COLORS.orange,
    bgColor: BRAND_COLORS.orange,
    title: "Weekly Plan",
    includeTasks: true,
    includeCompleted: true,
    includeNotes: false,
    includeDecorations: true,
    inkFriendly: false,
    density: "comfortable",
  };
}

export function emptyWorkspace(): PlannerWorkspaceData {
  return {
    schemaVersion: 1,
    tasks: [],
    blocks: [],
    exceptions: [],
    categories: DEFAULT_CATEGORIES.map((c) => ({ ...c })),
    dailyPriorities: {},
    dailyNotes: {},
    weeklyReflections: {},
    preferences: defaultPreferences(),
    exportPreferences: defaultExportPreferences(),
  };
}

export function makeId(prefix = "pln"): string {
  if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
    return `${prefix}_${crypto.randomUUID().slice(0, 12)}`;
  }
  return `${prefix}_${Math.random().toString(36).slice(2, 10)}${Date.now().toString(36)}`;
}

export function newTask(partial: Partial<PlannerTask> & { title: string }): PlannerTask {
  const now = new Date().toISOString();
  return {
    id: partial.id ?? makeId("task"),
    title: partial.title.trim(),
    description: partial.description ?? "",
    notes: partial.notes ?? "",
    dueDate: partial.dueDate ?? null,
    priority: partial.priority ?? "none",
    status: partial.status ?? "todo",
    categoryId: partial.categoryId ?? "work",
    customColor: partial.customColor,
    estimatedMinutes: Math.max(5, partial.estimatedMinutes ?? 30),
    actualMinutes: partial.actualMinutes,
    subtasks: partial.subtasks ?? [],
    recurrence: partial.recurrence ?? null,
    order: partial.order ?? Date.now(),
    archived: partial.archived ?? false,
    createdAt: partial.createdAt ?? now,
    updatedAt: partial.updatedAt ?? now,
  };
}

export function newTimeBlock(
  partial: Partial<TimeBlock> & { title: string; date: string }
): TimeBlock {
  const now = new Date().toISOString();
  const allDay = Boolean(partial.allDay);
  return {
    id: partial.id ?? makeId("blk"),
    kind: partial.kind ?? (partial.taskId ? "task_block" : "event"),
    taskId: partial.taskId,
    title: partial.title.trim(),
    notes: partial.notes ?? "",
    date: partial.date,
    startMinutes: allDay ? null : (partial.startMinutes ?? 9 * 60),
    endMinutes: allDay ? null : (partial.endMinutes ?? 10 * 60),
    allDay,
    categoryId: partial.categoryId ?? "work",
    customColor: partial.customColor,
    timeZone: partial.timeZone ?? defaultTimeZone(),
    recurrence: partial.recurrence ?? null,
    createdAt: partial.createdAt ?? now,
    updatedAt: partial.updatedAt ?? now,
  };
}

const VALID_PRIORITIES = new Set<Priority>(["none", "low", "medium", "high", "urgent"]);
const VALID_STATUSES = new Set<TaskStatus>([
  "todo",
  "in_progress",
  "completed",
  "cancelled",
]);
const VALID_VIEWS = new Set<PlannerView>(["daily", "weekly", "monthly", "agenda"]);
const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

function isRecord(v: unknown): v is Record<string, unknown> {
  return typeof v === "object" && v !== null && !Array.isArray(v);
}

function clampInt(val: unknown, min: number, max: number, fallback: number): number {
  if (typeof val !== "number" || !Number.isFinite(val)) return fallback;
  return Math.min(max, Math.max(min, Math.round(val)));
}

function sanitizeRecurrence(raw: unknown): RecurrenceRule | null {
  if (!isRecord(raw)) return null;
  const freq = raw.freq;
  if (
    freq !== "daily" &&
    freq !== "weekdays" &&
    freq !== "weekly" &&
    freq !== "monthly" &&
    freq !== "yearly" &&
    freq !== "custom_days"
  ) {
    return null;
  }
  const endType =
    raw.endType === "on_date" || raw.endType === "after_count" ? raw.endType : "never";
  return {
    freq,
    interval: clampInt(raw.interval, 1, 365, 1),
    byWeekdays: Array.isArray(raw.byWeekdays)
      ? raw.byWeekdays.filter(
          (d): d is number => typeof d === "number" && d >= 0 && d <= 6
        )
      : undefined,
    monthDay:
      typeof raw.monthDay === "number" ? clampInt(raw.monthDay, 1, 31, 1) : undefined,
    endType,
    endDate:
      typeof raw.endDate === "string" && DATE_RE.test(raw.endDate)
        ? raw.endDate
        : undefined,
    count: typeof raw.count === "number" ? clampInt(raw.count, 1, 999, 10) : undefined,
  };
}

export function restoreWorkspace(raw: unknown): PlannerWorkspaceData {
  if (!isRecord(raw)) {
    throw new Error("Invalid planner workspace format");
  }
  const base = emptyWorkspace();

  const categories: Category[] =
    Array.isArray(raw.categories) && raw.categories.length > 0
      ? raw.categories.filter(isRecord).map((c, idx) => ({
          id: typeof c.id === "string" && c.id ? c.id : makeId("cat"),
          name: typeof c.name === "string" && c.name.trim() ? c.name.trim() : "Category",
          nameId: typeof c.nameId === "string" ? c.nameId : undefined,
          color:
            typeof c.color === "string" && /^#[0-9a-fA-F]{6}$/.test(c.color)
              ? c.color
              : BRAND_COLORS.orange,
          icon: (typeof c.icon === "string" ? c.icon : "circle") as CategoryIconKey,
          visible: typeof c.visible === "boolean" ? c.visible : true,
          order: typeof c.order === "number" ? c.order : idx,
          isDefault: Boolean(c.isDefault),
        }))
      : base.categories;

  const categoryIds = new Set(categories.map((c) => c.id));
  const fallbackCatId = categories[0]?.id ?? "work";

  const tasks: PlannerTask[] = Array.isArray(raw.tasks)
    ? raw.tasks
        .filter(
          (t): t is Record<string, unknown> =>
            isRecord(t) && typeof t.title === "string" && t.title.trim().length > 0
        )
        .map((t, idx) => ({
          id: typeof t.id === "string" && t.id ? t.id : makeId("task"),
          title: (t.title as string).trim(),
          description: typeof t.description === "string" ? t.description : "",
          notes: typeof t.notes === "string" ? t.notes : "",
          dueDate:
            typeof t.dueDate === "string" && DATE_RE.test(t.dueDate) ? t.dueDate : null,
          priority: VALID_PRIORITIES.has(t.priority as Priority)
            ? (t.priority as Priority)
            : "none",
          status: VALID_STATUSES.has(t.status as TaskStatus)
            ? (t.status as TaskStatus)
            : "todo",
          categoryId:
            typeof t.categoryId === "string" && categoryIds.has(t.categoryId)
              ? t.categoryId
              : fallbackCatId,
          customColor:
            typeof t.customColor === "string" && /^#[0-9a-fA-F]{6}$/.test(t.customColor)
              ? t.customColor
              : undefined,
          estimatedMinutes: clampInt(t.estimatedMinutes, 5, 1440, 30),
          actualMinutes:
            typeof t.actualMinutes === "number"
              ? clampInt(t.actualMinutes, 0, 1440, 0)
              : undefined,
          subtasks: Array.isArray(t.subtasks)
            ? t.subtasks
                .filter(
                  (s): s is Record<string, unknown> =>
                    isRecord(s) && typeof s.title === "string"
                )
                .map((s) => ({
                  id: typeof s.id === "string" ? s.id : makeId("sub"),
                  title: (s.title as string).trim(),
                  done: Boolean(s.done),
                }))
            : [],
          recurrence: sanitizeRecurrence(t.recurrence),
          order: typeof t.order === "number" ? t.order : idx,
          archived: Boolean(t.archived),
          createdAt:
            typeof t.createdAt === "string" ? t.createdAt : new Date().toISOString(),
          updatedAt:
            typeof t.updatedAt === "string" ? t.updatedAt : new Date().toISOString(),
        }))
    : [];

  const blocks: TimeBlock[] = Array.isArray(raw.blocks)
    ? raw.blocks
        .filter(
          (b): b is Record<string, unknown> =>
            isRecord(b) &&
            typeof b.title === "string" &&
            b.title.trim().length > 0 &&
            typeof b.date === "string" &&
            DATE_RE.test(b.date)
        )
        .map((b) => {
          const allDay = Boolean(b.allDay);
          const start = allDay ? null : clampInt(b.startMinutes, 0, 1425, 540);
          const end = allDay
            ? null
            : clampInt(b.endMinutes, (start ?? 540) + 5, 1440, (start ?? 540) + 60);
          return {
            id: typeof b.id === "string" && b.id ? b.id : makeId("blk"),
            kind: b.kind === "task_block" ? "task_block" : "event",
            taskId: typeof b.taskId === "string" ? b.taskId : undefined,
            title: (b.title as string).trim(),
            notes: typeof b.notes === "string" ? b.notes : "",
            date: b.date as string,
            startMinutes: start,
            endMinutes: end,
            allDay,
            categoryId:
              typeof b.categoryId === "string" && categoryIds.has(b.categoryId)
                ? b.categoryId
                : fallbackCatId,
            customColor:
              typeof b.customColor === "string" && /^#[0-9a-fA-F]{6}$/.test(b.customColor)
                ? b.customColor
                : undefined,
            timeZone:
              typeof b.timeZone === "string" && b.timeZone
                ? b.timeZone
                : defaultTimeZone(),
            recurrence: sanitizeRecurrence(b.recurrence),
            createdAt:
              typeof b.createdAt === "string" ? b.createdAt : new Date().toISOString(),
            updatedAt:
              typeof b.updatedAt === "string" ? b.updatedAt : new Date().toISOString(),
          };
        })
    : [];

  const exceptions: RecurrenceException[] = Array.isArray(raw.exceptions)
    ? raw.exceptions
        .filter(
          (e): e is Record<string, unknown> =>
            isRecord(e) &&
            typeof e.parentId === "string" &&
            typeof e.occurrenceDate === "string" &&
            DATE_RE.test(e.occurrenceDate)
        )
        .map((e) => ({
          id: typeof e.id === "string" ? e.id : makeId("exc"),
          parentId: e.parentId as string,
          targetType: e.targetType === "task" ? "task" : "block",
          occurrenceDate: e.occurrenceDate as string,
          action:
            e.action === "skip" || e.action === "completed" || e.action === "modified"
              ? e.action
              : "modified",
          overrideTitle:
            typeof e.overrideTitle === "string" ? e.overrideTitle : undefined,
          overrideDate:
            typeof e.overrideDate === "string" && DATE_RE.test(e.overrideDate)
              ? e.overrideDate
              : undefined,
          overrideStartMinutes:
            typeof e.overrideStartMinutes === "number"
              ? clampInt(e.overrideStartMinutes, 0, 1425, 540)
              : undefined,
          overrideEndMinutes:
            typeof e.overrideEndMinutes === "number"
              ? clampInt(e.overrideEndMinutes, 5, 1440, 600)
              : undefined,
          overrideAllDay:
            typeof e.overrideAllDay === "boolean" ? e.overrideAllDay : undefined,
          overrideNotes:
            typeof e.overrideNotes === "string" ? e.overrideNotes : undefined,
          overrideCategoryId:
            typeof e.overrideCategoryId === "string" ? e.overrideCategoryId : undefined,
          overrideStatus: VALID_STATUSES.has(e.overrideStatus as TaskStatus)
            ? (e.overrideStatus as TaskStatus)
            : undefined,
        }))
    : [];

  const dailyPriorities: Record<string, string[]> = {};
  if (isRecord(raw.dailyPriorities)) {
    const taskIds = new Set(tasks.map((t) => t.id));
    for (const [date, list] of Object.entries(raw.dailyPriorities)) {
      if (DATE_RE.test(date) && Array.isArray(list)) {
        dailyPriorities[date] = list
          .filter((id): id is string => typeof id === "string" && taskIds.has(id))
          .slice(0, 3);
      }
    }
  }

  const dailyNotes: Record<string, DailyNote> = {};
  if (isRecord(raw.dailyNotes)) {
    for (const [date, note] of Object.entries(raw.dailyNotes)) {
      if (DATE_RE.test(date) && isRecord(note) && typeof note.content === "string") {
        dailyNotes[date] = {
          date,
          content: note.content,
          updatedAt:
            typeof note.updatedAt === "string"
              ? note.updatedAt
              : new Date().toISOString(),
        };
      }
    }
  }

  const weeklyReflections: Record<string, WeeklyReflection> = {};
  if (isRecord(raw.weeklyReflections)) {
    for (const [weekStart, ref] of Object.entries(raw.weeklyReflections)) {
      if (DATE_RE.test(weekStart) && isRecord(ref)) {
        weeklyReflections[weekStart] = {
          weekStart,
          wentWell: typeof ref.wentWell === "string" ? ref.wentWell : "",
          accomplished: typeof ref.accomplished === "string" ? ref.accomplished : "",
          struggled: typeof ref.struggled === "string" ? ref.struggled : "",
          improveNext: typeof ref.improveNext === "string" ? ref.improveNext : "",
          updatedAt:
            typeof ref.updatedAt === "string" ? ref.updatedAt : new Date().toISOString(),
        };
      }
    }
  }

  const rawPref = isRecord(raw.preferences) ? raw.preferences : {};
  const snap = rawPref.snapMinutes;
  const preferences: PlannerPreferences = {
    preferredView: VALID_VIEWS.has(rawPref.preferredView as PlannerView)
      ? (rawPref.preferredView as PlannerView)
      : base.preferences.preferredView,
    weekStartsOn: rawPref.weekStartsOn === 0 ? 0 : 1,
    showWeekends: typeof rawPref.showWeekends === "boolean" ? rawPref.showWeekends : true,
    timeFormat: rawPref.timeFormat === "12h" ? "12h" : "24h",
    workStartHour: clampInt(rawPref.workStartHour, 0, 22, 8),
    workEndHour: clampInt(rawPref.workEndHour, 1, 24, 18),
    snapMinutes: snap === 5 || snap === 15 || snap === 30 || snap === 60 ? snap : 15,
    leftSidebarOpen:
      typeof rawPref.leftSidebarOpen === "boolean" ? rawPref.leftSidebarOpen : true,
    rightSidebarOpen:
      typeof rawPref.rightSidebarOpen === "boolean" ? rawPref.rightSidebarOpen : true,
    timeZone:
      typeof rawPref.timeZone === "string" && rawPref.timeZone
        ? rawPref.timeZone
        : defaultTimeZone(),
  };
  if (preferences.workEndHour <= preferences.workStartHour) {
    preferences.workEndHour = Math.min(24, preferences.workStartHour + 1);
  }

  const rawExp = isRecord(raw.exportPreferences) ? raw.exportPreferences : {};
  const exportPreferences: ExportPreferences = {
    ...base.exportPreferences,
    ...(typeof rawExp.title === "string" ? { title: rawExp.title } : {}),
    ...(typeof rawExp.accentColor === "string"
      ? { accentColor: rawExp.accentColor }
      : {}),
    ...(typeof rawExp.bgColor === "string" ? { bgColor: rawExp.bgColor } : {}),
    ...(typeof rawExp.includeTasks === "boolean"
      ? { includeTasks: rawExp.includeTasks }
      : {}),
    ...(typeof rawExp.includeCompleted === "boolean"
      ? { includeCompleted: rawExp.includeCompleted }
      : {}),
    ...(typeof rawExp.includeNotes === "boolean"
      ? { includeNotes: rawExp.includeNotes }
      : {}),
    ...(typeof rawExp.includeDecorations === "boolean"
      ? { includeDecorations: rawExp.includeDecorations }
      : {}),
    ...(typeof rawExp.inkFriendly === "boolean"
      ? { inkFriendly: rawExp.inkFriendly }
      : {}),
    ...(rawExp.density === "compact" ? { density: "compact" } : {}),
    ...(rawExp.orientation === "portrait" || rawExp.orientation === "landscape"
      ? { orientation: rawExp.orientation }
      : {}),
  };

  return {
    schemaVersion: 1,
    tasks,
    blocks,
    exceptions,
    categories,
    dailyPriorities,
    dailyNotes,
    weeklyReflections,
    preferences,
    exportPreferences,
  };
}

/**
 * Computes accessible foreground ink (#191a15 or #ffffff) for a given hex background.
 */
export function contrastForeground(hex: string): string {
  const clean = hex.replace("#", "");
  if (clean.length !== 6) return BRAND_COLORS.ink;
  const r = parseInt(clean.slice(0, 2), 16) / 255;
  const g = parseInt(clean.slice(2, 4), 16) / 255;
  const b = parseInt(clean.slice(4, 6), 16) / 255;
  const lin = (c: number) => (c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4);
  const lum = 0.2126 * lin(r) + 0.7152 * lin(g) + 0.0722 * lin(b);
  return lum > 0.42 ? BRAND_COLORS.ink : BRAND_COLORS.surface;
}
