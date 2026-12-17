"use client";

import { useMemo, useState } from "react";
import { ChevronLeft, ChevronRight, Plus } from "lucide-react";
import { ActionButton } from "@/components/ui/action-button";
import { SegmentedTabs } from "@/components/ui/segmented-tabs";
import { useI18n } from "@/lib/i18n/context";
import { addDaysIso, formatIsoDate } from "../services/priority-engine";
import type { AssignmentWorkspace } from "../types/index";
import styles from "../styles.module.css";

interface CalendarTabProps {
  workspace: AssignmentWorkspace;
  onSelectAssignment: (id: string) => void;
  onQuickCreateOnDate: (dateIso: string) => void;
  onToggleBlockDone: (blockId: string) => void;
}

export function CalendarTab({
  workspace,
  onSelectAssignment,
  onQuickCreateOnDate,
  onToggleBlockDone,
}: CalendarTabProps) {
  const { t, locale } = useI18n();
  const dict = t.assignmentTracker;
  const todayIso = formatIsoDate(new Date());

  const [view, setView] = useState<"month" | "week" | "agenda" | "upcoming">("month");
  const [cursorIso, setCursorIso] = useState(todayIso);

  const activeItems = useMemo(
    () => workspace.assignments.filter((a) => !a.archived && a.hasDeadline && a.dueDate),
    [workspace.assignments]
  );

  const monthCells = useMemo(() => {
    const [y, m] = cursorIso.split("-").map(Number);
    const first = new Date(y, (m || 1) - 1, 1);
    const dow = first.getDay();
    const monOff = dow === 0 ? -6 : 1 - dow;
    const gridStart = new Date(y, (m || 1) - 1, 1 + monOff);
    return Array.from({ length: 42 }, (_, i) => {
      const dt = new Date(
        gridStart.getFullYear(),
        gridStart.getMonth(),
        gridStart.getDate() + i
      );
      return {
        iso: formatIsoDate(dt),
        day: dt.getDate(),
        inMonth: dt.getMonth() === (m || 1) - 1,
      };
    });
  }, [cursorIso]);

  const weekDates = useMemo(() => {
    const [y, m, d] = cursorIso.split("-").map(Number);
    const dt = new Date(y, (m || 1) - 1, d || 1);
    const dow = dt.getDay();
    const monDiff = dow === 0 ? -6 : 1 - dow;
    dt.setDate(dt.getDate() + monDiff);
    const monIso = formatIsoDate(dt);
    return Array.from({ length: 7 }, (_, i) => addDaysIso(monIso, i));
  }, [cursorIso]);

  const shift = (dir: -1 | 1) => {
    if (view === "month") {
      const [y, m] = cursorIso.split("-").map(Number);
      setCursorIso(formatIsoDate(new Date(y, (m || 1) - 1 + dir, 1)));
    } else if (view === "week") {
      setCursorIso(addDaysIso(cursorIso, dir * 7));
    } else {
      setCursorIso(addDaysIso(cursorIso, dir));
    }
  };

  const renderDayItems = (iso: string) => {
    const deadlines = activeItems.filter((a) => a.dueDate === iso);
    const blocks = workspace.plannedBlocks.filter((b) => b.date === iso);

    return (
      <>
        {deadlines.map((a) => (
          <button
            key={a.id}
            type="button"
            className={styles.calendarEventBtn}
            onClick={() => onSelectAssignment(a.id)}
          >
            <span style={{ fontWeight: 800 }}>Due{a.dueTime ? ` ${a.dueTime}` : ""}</span>
            <span
              style={{
                overflow: "hidden",
                textOverflow: "ellipsis",
                whiteSpace: "nowrap",
              }}
            >
              {a.title}
            </span>
          </button>
        ))}
        {blocks.map((b) => (
          <button
            key={b.id}
            type="button"
            className={`${styles.calendarEventBtn} ${styles.calendarSessionPill}`}
            onClick={() => onToggleBlockDone(b.id)}
          >
            <span style={{ fontWeight: 700 }}>
              {b.startTime} · {b.durationMinutes}m {b.done ? "(Done)" : ""}
            </span>
            <span
              style={{
                overflow: "hidden",
                textOverflow: "ellipsis",
                whiteSpace: "nowrap",
              }}
            >
              {b.label}
            </span>
          </button>
        ))}
      </>
    );
  };

  const monthHeading = useMemo(() => {
    const [y, m, d] = cursorIso.split("-").map(Number);
    const dt = new Date(y, (m || 1) - 1, d || 1);
    return dt.toLocaleDateString(locale === "id" ? "id-ID" : "en-US", {
      month: "long",
      year: "numeric",
    });
  }, [cursorIso, locale]);

  return (
    <div className={styles.root}>
      <div className={styles.panel}>
        <div className={styles.sectionHeader}>
          <div className={styles.topbarGroup}>
            <ActionButton
              variant="secondary"
              size="sm"
              iconOnly
              aria-label={dict.calendar.prev}
              onClick={() => shift(-1)}
            >
              <ChevronLeft size={16} aria-hidden="true" />
            </ActionButton>
            <ActionButton
              variant="secondary"
              size="sm"
              onClick={() => setCursorIso(todayIso)}
            >
              {dict.calendar.today}
            </ActionButton>
            <ActionButton
              variant="secondary"
              size="sm"
              iconOnly
              aria-label={dict.calendar.next}
              onClick={() => shift(1)}
            >
              <ChevronRight size={16} aria-hidden="true" />
            </ActionButton>
            <h2 className={styles.sectionTitle}>{monthHeading}</h2>
          </div>

          <div className={styles.topbarGroup}>
            <span className={styles.statusBadge}>{dict.calendar.deadlinesLegend}</span>
            <span className={`${styles.badge} ${styles.tone_green}`}>
              {dict.calendar.sessionsLegend}
            </span>
            <SegmentedTabs
              value={view}
              onChange={(v) => setView(v as typeof view)}
              size="sm"
              options={[
                { value: "month", label: dict.calendar.views.month },
                { value: "week", label: dict.calendar.views.week },
                { value: "agenda", label: dict.calendar.views.agenda },
                { value: "upcoming", label: dict.calendar.views.upcoming },
              ]}
            />
          </div>
        </div>
      </div>

      {view === "month" && (
        <div className={styles.calendarMonthGrid}>
          {dict.calendar.weekdaysMon.map((w) => (
            <div key={w} className={styles.calendarWeekday}>
              {w}
            </div>
          ))}
          {monthCells.map((cell) => (
            <div
              key={cell.iso}
              className={`${styles.calendarDayCell} ${
                !cell.inMonth ? styles.calendarDayMuted : ""
              } ${cell.iso === todayIso ? styles.calendarDayToday : ""}`}
            >
              <div className={styles.sectionHeader}>
                <strong style={{ fontSize: "0.8rem" }}>{cell.day}</strong>
                <ActionButton
                  size="sm"
                  variant="ghost"
                  iconOnly
                  aria-label={`${dict.topbar.quickAdd} ${cell.iso}`}
                  onClick={() => onQuickCreateOnDate(cell.iso)}
                >
                  <Plus size={12} aria-hidden="true" />
                </ActionButton>
              </div>
              {renderDayItems(cell.iso)}
            </div>
          ))}
        </div>
      )}

      {view === "week" && (
        <div className={styles.panel}>
          <div className={styles.listRows}>
            {weekDates.map((iso) => (
              <div key={iso} className={styles.listRow}>
                <div style={{ width: "100%", display: "grid", gap: "8px" }}>
                  <div className={styles.sectionHeader}>
                    <strong>{iso}</strong>
                    <ActionButton
                      size="sm"
                      variant="secondary"
                      onClick={() => onQuickCreateOnDate(iso)}
                    >
                      <Plus size={13} aria-hidden="true" />
                      {dict.topbar.quickAdd}
                    </ActionButton>
                  </div>
                  <div className={styles.twoCol}>{renderDayItems(iso)}</div>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {view === "agenda" && (
        <div className={styles.panel}>
          <div className={styles.sectionHeader}>
            <h3 className={styles.sectionTitle}>
              {dict.calendar.views.agenda}: {cursorIso}
            </h3>
            <ActionButton
              size="sm"
              variant="primary"
              onClick={() => onQuickCreateOnDate(cursorIso)}
            >
              <Plus size={13} aria-hidden="true" />
              {dict.topbar.quickAdd}
            </ActionButton>
          </div>
          <div className={styles.root}>{renderDayItems(cursorIso)}</div>
        </div>
      )}

      {view === "upcoming" && (
        <div className={styles.panel}>
          <div className={styles.listRows}>
            {[...activeItems]
              .sort((a, b) => (a.dueDate ?? "").localeCompare(b.dueDate ?? ""))
              .map((a) => (
                <div key={a.id} className={styles.listRow}>
                  <button
                    type="button"
                    onClick={() => onSelectAssignment(a.id)}
                    style={{
                      background: "none",
                      border: "none",
                      padding: 0,
                      fontWeight: 700,
                      cursor: "pointer",
                      color: "var(--text)",
                    }}
                  >
                    {a.title}
                  </button>
                  <span className={styles.statusBadge}>
                    {a.dueDate} {a.dueTime ?? ""}
                  </span>
                </div>
              ))}
          </div>
        </div>
      )}
    </div>
  );
}
