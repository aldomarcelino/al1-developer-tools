"use client";

import { CustomSelect } from "@/components/ui/custom-select";
import { TextField } from "@/components/ui/text-field";
import { useState } from "react";
import {
  Calendar,
  CheckSquare,
  ChevronLeft,
  ChevronRight,
  Clock,
  Eye,
  EyeOff,
  Inbox,
  Plus,
  Settings2,
  Trash2,
} from "lucide-react";
import {
  addMonths,
  formatDateLabel,
  formatDuration,
  monthGridDates,
  parsePlainDate,
} from "../lib/dates";
import { categoryLabel, type PlannerMessages } from "../lib/labels";
import { CURATED_PALETTE, makeId, type Category, type PlannerTask } from "../lib/model";
import { CompactEmptyState } from "./empty-state";
import styles from "../styles.module.css";

export function LeftSidebar({
  anchorDate,
  todayStr,
  weekStartsOn,
  locale,
  t,
  categories,
  tasks,
  scheduledDatesSet,
  onSelectDate,
  onJumpToday,
  onQuickAddInboxTask,
  onScheduleTask,
  onEditTask,
  onToggleCategory,
  onAddCategory,
  onDeleteCategory,
  onOpenCompleted,
  onOpenSettings,
}: {
  anchorDate: string;
  todayStr: string;
  weekStartsOn: 0 | 1;
  locale: "en" | "id";
  t: PlannerMessages;
  categories: Category[];
  tasks: PlannerTask[];
  scheduledDatesSet: Set<string>;
  onSelectDate: (date: string) => void;
  onJumpToday: () => void;
  onQuickAddInboxTask: (title: string) => void;
  onScheduleTask: (task: PlannerTask) => void;
  onEditTask: (task: PlannerTask) => void;
  onToggleCategory: (categoryId: string) => void;
  onAddCategory: (cat: Category) => void;
  onDeleteCategory: (categoryId: string) => void;
  onOpenCompleted: () => void;
  onOpenSettings: () => void;
}) {
  const [miniMonthAnchor, setMiniMonthAnchor] = useState(anchorDate);
  const [inboxDraft, setInboxDraft] = useState("");
  const [inboxSort, setInboxSort] = useState<"created" | "priority" | "duration">(
    "created"
  );
  const [newCatName, setNewCatName] = useState("");
  const [showCatForm, setShowCatForm] = useState(false);

  const pd = parsePlainDate(miniMonthAnchor);
  const cells = monthGridDates(pd.year, pd.month, weekStartsOn);
  const dayHeads = cells
    .slice(0, 7)
    .map((c) => formatDateLabel(c.date, locale, { weekday: "narrow" }));

  const inboxTasks = tasks
    .filter(
      (tk) =>
        !tk.archived &&
        tk.dueDate === null &&
        tk.status !== "completed" &&
        tk.status !== "cancelled"
    )
    .sort((a, b) => {
      if (inboxSort === "duration") return b.estimatedMinutes - a.estimatedMinutes;
      if (inboxSort === "priority") {
        const rank = { urgent: 4, high: 3, medium: 2, low: 1, none: 0 };
        return rank[b.priority] - rank[a.priority];
      }
      return b.createdAt.localeCompare(a.createdAt);
    });

  const upcomingDeadlines = tasks
    .filter(
      (tk) =>
        !tk.archived &&
        tk.dueDate !== null &&
        tk.dueDate >= todayStr &&
        tk.status !== "completed" &&
        tk.status !== "cancelled"
    )
    .sort((a, b) => (a.dueDate ?? "").localeCompare(b.dueDate ?? ""))
    .slice(0, 4);

  const completedCount = tasks.filter((tk) => tk.status === "completed").length;

  const submitInbox = () => {
    const trimmed = inboxDraft.trim();
    if (!trimmed) return;
    onQuickAddInboxTask(trimmed);
    setInboxDraft("");
  };

  return (
    <div className={styles.sidebarStack}>
      {/* Mini Calendar */}
      <div className={styles.sectionCard}>
        <div className={styles.sectionHeader}>
          <span className={styles.miniMonthTitle}>
            {formatDateLabel(miniMonthAnchor, locale, { month: "long", year: "numeric" })}
          </span>
          <div className={styles.categoryActions}>
            <button
              type="button"
              className={styles.iconBtn}
              style={{ padding: "3px 6px", minHeight: 26 }}
              aria-label={t.previousMonth}
              onClick={() => setMiniMonthAnchor((d) => addMonths(d, -1))}
            >
              <ChevronLeft size={14} aria-hidden="true" />
            </button>
            <button
              type="button"
              className={styles.iconBtn}
              style={{ padding: "3px 6px", minHeight: 26 }}
              aria-label={t.nextMonth}
              onClick={() => setMiniMonthAnchor((d) => addMonths(d, 1))}
            >
              <ChevronRight size={14} aria-hidden="true" />
            </button>
          </div>
        </div>

        <div className={styles.miniCalGrid}>
          {dayHeads.map((h, i) => (
            <div key={i} className={styles.miniCalHead}>
              {h}
            </div>
          ))}
          {cells.map((c) => (
            <button
              key={c.date}
              type="button"
              className={`${styles.miniCalDay} ${
                !c.inCurrentMonth ? styles.miniCalDayMuted : ""
              } ${c.date === todayStr ? styles.miniCalDayToday : ""} ${
                c.date === anchorDate ? styles.miniCalDaySelected : ""
              }`}
              onClick={() => onSelectDate(c.date)}
            >
              {c.day}
              {scheduledDatesSet.has(c.date) && <span className={styles.miniCalDot} />}
            </button>
          ))}
        </div>

        <button
          type="button"
          className={styles.iconBtn}
          style={{ width: "100%", justifyContent: "flex-start" }}
          onClick={onJumpToday}
        >
          <Calendar size={14} />
          {t.today}
        </button>
      </div>

      {/* Task Inbox */}
      <div className={styles.sectionCard}>
        <div className={styles.sectionHeader}>
          <h3 className={`${styles.sectionTitle} ${styles.sidebarTitleWithIcon}`}>
            <Inbox size={13} aria-hidden="true" />
            {t.taskInbox} ({inboxTasks.length})
          </h3>
          <CustomSelect
            variant="compact"
            value={inboxSort}
            onChange={(value) =>
              setInboxSort(value as "created" | "priority" | "duration")
            }
            ariaLabel={t.sortInbox}
            options={[
              { value: "created", label: t.newest },
              { value: "priority", label: t.priority },
              { value: "duration", label: t.duration },
            ]}
          />
        </div>

        <div className={styles.sidebarInlineForm}>
          <TextField
            type="text"
            variant="compact"
            placeholder={t.captureTaskPlaceholder}
            aria-label={t.captureUnscheduledTask}
            value={inboxDraft}
            onChange={(e) => setInboxDraft(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter") {
                e.preventDefault();
                if (e.nativeEvent.isComposing || e.keyCode === 229) return;
                submitInbox();
              }
            }}
            fieldClassName={styles.inlineField}
          />
          <button
            type="button"
            className={styles.sidebarInlineAddBtn}
            aria-label={t.addToInbox}
            onClick={submitInbox}
          >
            <Plus size={15} aria-hidden="true" />
          </button>
        </div>

        {inboxTasks.length === 0 ? (
          <CompactEmptyState
            title={t.inboxIsClear}
            description={t.captureIdeasHereAndDrag}
          />
        ) : (
          <div className={styles.inboxScrollList}>
            {inboxTasks.map((tk) => (
              <div
                key={tk.id}
                className={styles.taskRow}
                draggable
                onDragStart={(e) => {
                  e.dataTransfer.setData("text/planner-task-id", tk.id);
                  e.dataTransfer.effectAllowed = "copyMove";
                }}
              >
                <div style={{ flex: 1, minWidth: 0 }}>
                  <button
                    type="button"
                    onClick={() => onEditTask(tk)}
                    title={tk.title}
                    className={styles.taskTitleBtn}
                  >
                    {tk.title}
                  </button>
                  <div className={styles.taskMetaText}>
                    {formatDuration(tk.estimatedMinutes, locale)}
                  </div>
                </div>
                <button
                  type="button"
                  className={styles.iconBtn}
                  style={{ padding: "2px 7px", minHeight: 24, fontSize: "0.7rem" }}
                  onClick={() => onScheduleTask(tk)}
                  title={t.scheduleOnCalendar}
                  aria-label={t.scheduleOnCalendar}
                >
                  <Clock size={12} aria-hidden="true" />
                </button>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Categories */}
      <div className={styles.sectionCard}>
        <div className={styles.sectionHeader}>
          <h3 className={styles.sectionTitle}>{t.categories}</h3>
          <button
            type="button"
            className={styles.iconBtn}
            style={{ padding: "2px 6px", minHeight: 24 }}
            onClick={() => setShowCatForm((v) => !v)}
            aria-label={t.addCategory}
          >
            <Plus size={13} />
          </button>
        </div>

        {showCatForm && (
          <div className={styles.sidebarInlineForm}>
            <TextField
              type="text"
              variant="compact"
              placeholder={t.categoryName}
              value={newCatName}
              onChange={(e) => setNewCatName(e.target.value)}
              fieldClassName={styles.inlineField}
              aria-label={t.categoryName}
            />
            <button
              type="button"
              className={styles.sidebarInlineAddBtn}
              onClick={() => {
                if (!newCatName.trim()) return;
                const color = CURATED_PALETTE[categories.length % CURATED_PALETTE.length];
                onAddCategory({
                  id: makeId("cat"),
                  name: newCatName.trim(),
                  color,
                  icon: "circle",
                  visible: true,
                  order: categories.length,
                  isDefault: false,
                });
                setNewCatName("");
                setShowCatForm(false);
              }}
            >
              {t.add}
            </button>
          </div>
        )}

        <div className={styles.categoryList}>
          {categories.map((cat) => (
            <div key={cat.id} className={styles.categoryRow}>
              <button
                type="button"
                onClick={() => onToggleCategory(cat.id)}
                className={`${styles.categoryToggleBtn} ${
                  !cat.visible ? styles.categoryToggleBtnMuted : ""
                }`}
              >
                <span
                  className={styles.categorySwatch}
                  style={{ background: cat.color }}
                />
                <span>{categoryLabel(cat, locale)}</span>
              </button>
              <div className={styles.categoryActions}>
                <button
                  type="button"
                  onClick={() => onToggleCategory(cat.id)}
                  aria-label={cat.visible ? t.hideCategory : t.showCategory}
                  className={styles.iconGhostBtn}
                >
                  {cat.visible ? <Eye size={13} /> : <EyeOff size={13} />}
                </button>
                {!cat.isDefault && (
                  <button
                    type="button"
                    onClick={() => onDeleteCategory(cat.id)}
                    aria-label={t.deleteCategory}
                    className={styles.iconGhostBtn}
                  >
                    <Trash2 size={13} />
                  </button>
                )}
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Upcoming deadlines */}
      {upcomingDeadlines.length > 0 && (
        <div className={styles.sectionCard}>
          <h3 className={styles.sectionTitle}>{t.upcomingDeadlines}</h3>
          <div className={styles.categoryList}>
            {upcomingDeadlines.map((tk) => (
              <button
                key={tk.id}
                type="button"
                title={tk.title}
                className={`${styles.taskRow} ${styles.deadlineBtn}`}
                onClick={() => onEditTask(tk)}
              >
                <span className={styles.deadlineTitle}>{tk.title}</span>
                <span className={styles.taskMetaText}>{tk.dueDate}</span>
              </button>
            ))}
          </div>
        </div>
      )}

      {/* Shortcuts footer */}
      <div className={styles.categoryList}>
        <button
          type="button"
          className={`${styles.iconBtn} ${styles.sidebarFooterBtnBetween}`}
          onClick={onOpenCompleted}
        >
          <span className={styles.sidebarTitleWithIcon}>
            <CheckSquare size={14} aria-hidden="true" />
            {t.completedTasks}
          </span>
          <span className={styles.badge}>{completedCount}</span>
        </button>
        <button
          type="button"
          className={`${styles.iconBtn} ${styles.sidebarFooterBtn}`}
          onClick={onOpenSettings}
        >
          <Settings2 size={14} aria-hidden="true" />
          {t.plannerSettings}
        </button>
      </div>
    </div>
  );
}
