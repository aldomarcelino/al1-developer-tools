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
    <div style={{ display: "flex", flexDirection: "column", gap: "14px" }}>
      {/* Mini Calendar */}
      <div className={styles.sectionCard}>
        <div className={styles.sectionHeader}>
          <span style={{ fontWeight: 800, fontSize: "0.88rem" }}>
            {formatDateLabel(miniMonthAnchor, locale, { month: "long", year: "numeric" })}
          </span>
          <div style={{ display: "flex", gap: 4 }}>
            <button
              type="button"
              className={styles.iconBtn}
              style={{ padding: "3px 6px", minHeight: 26 }}
              aria-label={t.previousMonth}
              onClick={() => setMiniMonthAnchor((d) => addMonths(d, -1))}
            >
              <ChevronLeft size={14} />
            </button>
            <button
              type="button"
              className={styles.iconBtn}
              style={{ padding: "3px 6px", minHeight: 26 }}
              aria-label={t.nextMonth}
              onClick={() => setMiniMonthAnchor((d) => addMonths(d, 1))}
            >
              <ChevronRight size={14} />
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
          <h3
            className={styles.sectionTitle}
            style={{ display: "flex", alignItems: "center", gap: 6 }}
          >
            <Inbox size={13} />
            {t.taskInbox} ({inboxTasks.length})
          </h3>
          <CustomSelect
            variant="basic"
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
            className={styles.compactSelect}
          />
        </div>

        <div style={{ display: "flex", gap: 6 }}>
          <TextField
            variant="basic"
            type="text"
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
            className={styles.iconBtn}
            aria-label={t.addToInbox}
            onClick={submitInbox}
          >
            <Plus size={15} />
          </button>
        </div>

        {inboxTasks.length === 0 ? (
          <CompactEmptyState
            title={t.inboxIsClear}
            description={t.captureIdeasHereAndDrag}
          />
        ) : (
          <div
            style={{
              display: "flex",
              flexDirection: "column",
              gap: 6,
              maxHeight: 210,
              overflowY: "auto",
            }}
          >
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
                    style={{
                      background: "none",
                      border: "none",
                      padding: 0,
                      fontWeight: 700,
                      fontSize: "0.82rem",
                      color: "inherit",
                      cursor: "pointer",
                      textAlign: "left",
                      width: "100%",
                      overflow: "hidden",
                      textOverflow: "ellipsis",
                      whiteSpace: "nowrap",
                    }}
                  >
                    {tk.title}
                  </button>
                  <div style={{ fontSize: "0.7rem", color: "var(--muted)" }}>
                    {formatDuration(tk.estimatedMinutes, locale)}
                  </div>
                </div>
                <button
                  type="button"
                  className={styles.iconBtn}
                  style={{ padding: "2px 7px", minHeight: 24, fontSize: "0.7rem" }}
                  onClick={() => onScheduleTask(tk)}
                  title={t.scheduleOnCalendar}
                >
                  <Clock size={12} />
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
          <div style={{ display: "flex", gap: 6 }}>
            <TextField
              variant="basic"
              type="text"
              placeholder={t.categoryName}
              value={newCatName}
              onChange={(e) => setNewCatName(e.target.value)}
              fieldClassName={styles.inlineField}
              aria-label={t.categoryName}
            />
            <button
              type="button"
              className={styles.iconBtn}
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

        <div style={{ display: "flex", flexDirection: "column", gap: 4 }}>
          {categories.map((cat) => (
            <div
              key={cat.id}
              style={{
                display: "flex",
                alignItems: "center",
                justifyContent: "space-between",
                gap: 6,
                fontSize: "0.82rem",
              }}
            >
              <button
                type="button"
                onClick={() => onToggleCategory(cat.id)}
                style={{
                  display: "flex",
                  alignItems: "center",
                  gap: 8,
                  background: "none",
                  border: "none",
                  padding: "4px 2px",
                  color: "inherit",
                  cursor: "pointer",
                  opacity: cat.visible ? 1 : 0.45,
                  fontWeight: 600,
                }}
              >
                <span
                  style={{
                    width: 11,
                    height: 11,
                    borderRadius: 4,
                    background: cat.color,
                    border: "1px solid var(--border-strong)",
                    flexShrink: 0,
                  }}
                />
                <span>{categoryLabel(cat, locale)}</span>
              </button>
              <div style={{ display: "flex", alignItems: "center", gap: 2 }}>
                <button
                  type="button"
                  onClick={() => onToggleCategory(cat.id)}
                  aria-label={cat.visible ? t.hideCategory : t.showCategory}
                  style={{
                    background: "none",
                    border: "none",
                    cursor: "pointer",
                    color: "var(--muted)",
                    padding: 4,
                  }}
                >
                  {cat.visible ? <Eye size={13} /> : <EyeOff size={13} />}
                </button>
                {!cat.isDefault && (
                  <button
                    type="button"
                    onClick={() => onDeleteCategory(cat.id)}
                    aria-label={t.deleteCategory}
                    style={{
                      background: "none",
                      border: "none",
                      cursor: "pointer",
                      color: "var(--muted)",
                      padding: 4,
                    }}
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
          <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
            {upcomingDeadlines.map((tk) => (
              <button
                key={tk.id}
                type="button"
                className={styles.taskRow}
                style={{
                  justifyContent: "space-between",
                  cursor: "pointer",
                  textAlign: "left",
                }}
                onClick={() => onEditTask(tk)}
              >
                <span
                  style={{
                    overflow: "hidden",
                    textOverflow: "ellipsis",
                    whiteSpace: "nowrap",
                    fontWeight: 600,
                  }}
                >
                  {tk.title}
                </span>
                <span
                  style={{
                    fontSize: "0.72rem",
                    color: "var(--muted)",
                    fontWeight: 700,
                    flexShrink: 0,
                  }}
                >
                  {tk.dueDate}
                </span>
              </button>
            ))}
          </div>
        </div>
      )}

      {/* Shortcuts footer */}
      <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
        <button
          type="button"
          className={styles.iconBtn}
          style={{ justifyContent: "space-between" }}
          onClick={onOpenCompleted}
        >
          <span style={{ display: "inline-flex", alignItems: "center", gap: 6 }}>
            <CheckSquare size={14} />
            {t.completedTasks}
          </span>
          <span className={styles.badge}>{completedCount}</span>
        </button>
        <button
          type="button"
          className={styles.iconBtn}
          style={{ justifyContent: "flex-start" }}
          onClick={onOpenSettings}
        >
          <Settings2 size={14} />
          {t.plannerSettings}
        </button>
      </div>
    </div>
  );
}
