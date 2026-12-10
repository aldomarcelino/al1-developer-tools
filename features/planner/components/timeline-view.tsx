"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { AlertTriangle, Check, Repeat } from "lucide-react";
import {
  formatDateLabel,
  formatHourLabel,
  formatMinutes,
  nowMinutesInZone,
  weekDates,
} from "../lib/dates";
import {
  assignOverlapLanes,
  categoryColor,
  type BlockOccurrence,
} from "../lib/engine";
import { contrastForeground, type Category } from "../lib/model";
import type { Translate } from "../lib/labels";
import styles from "../styles.module.css";

const PX_PER_HOUR = 60;

function snap(minutes: number, snapMinutes: number): number {
  return Math.round(minutes / snapMinutes) * snapMinutes;
}

export function TimelineView({
  mode,
  anchorDate,
  todayStr,
  weekStartsOn,
  showWeekends,
  workStartHour,
  workEndHour,
  timeFormat,
  snapMinutes,
  timeZone,
  locale,
  t,
  occurrences,
  categories,
  onSelectDate,
  onClickSlot,
  onDropTaskOnSlot,
  onMoveOccurrence,
  onResizeOccurrence,
  onSelectOccurrence,
  onToggleCompleteOccurrence,
}: {
  mode: "daily" | "weekly";
  anchorDate: string;
  todayStr: string;
  weekStartsOn: 0 | 1;
  showWeekends: boolean;
  workStartHour: number;
  workEndHour: number;
  timeFormat: "12h" | "24h";
  snapMinutes: 5 | 15 | 30 | 60;
  timeZone: string;
  locale: "en" | "id";
  t: Translate;
  occurrences: BlockOccurrence[];
  categories: Category[];
  onSelectDate: (date: string) => void;
  onClickSlot: (date: string, startMinutes: number) => void;
  onDropTaskOnSlot: (taskId: string, date: string, startMinutes: number) => void;
  onMoveOccurrence: (occ: BlockOccurrence, newDate: string, newStart: number, newEnd: number) => void;
  onResizeOccurrence: (occ: BlockOccurrence, newEnd: number) => void;
  onSelectOccurrence: (occ: BlockOccurrence) => void;
  onToggleCompleteOccurrence: (occ: BlockOccurrence) => void;
}) {
  const [showFullDay, setShowFullDay] = useState(false);
  const [nowMins, setNowMins] = useState(() => nowMinutesInZone(timeZone));
  const [dropTarget, setDropTarget] = useState<string | null>(null);
  const [dragPreview, setDragPreview] = useState<{
    key: string;
    date: string;
    start: number;
    end: number;
  } | null>(null);

  const gridRef = useRef<HTMLDivElement | null>(null);
  const activePointerRef = useRef<{
    type: "move" | "resize";
    occ: BlockOccurrence;
    startY: number;
    origStart: number;
    origEnd: number;
    targetDate: string;
    moved: boolean;
  } | null>(null);

  useEffect(() => {
    const id = window.setInterval(() => setNowMins(nowMinutesInZone(timeZone)), 30_000);
    return () => window.clearInterval(id);
  }, [timeZone]);

  const startHour = showFullDay ? 0 : workStartHour;
  const endHour = showFullDay ? 24 : workEndHour;
  const totalHours = Math.max(1, endHour - startHour);
  const hours = Array.from({ length: totalHours }, (_, i) => startHour + i);

  const days = useMemo(
    () =>
      mode === "daily"
        ? [anchorDate]
        : weekDates(anchorDate, weekStartsOn, showWeekends),
    [anchorDate, mode, showWeekends, weekStartsOn]
  );

  const colTemplate = `64px repeat(${days.length}, minmax(${mode === "daily" ? "260px" : "128px"}, 1fr))`;

  // Global pointer move/up for smooth drag-move and resize
  useEffect(() => {
    const onPointerMove = (e: PointerEvent) => {
      const active = activePointerRef.current;
      if (!active) return;
      const dy = e.clientY - active.startY;
      if (Math.abs(dy) > 4) active.moved = true;

      const deltaMins = snap((dy / PX_PER_HOUR) * 60, snapMinutes);

      if (active.type === "resize") {
        const nextEnd = Math.max(
          active.origStart + Math.max(15, snapMinutes),
          Math.min(1440, active.origEnd + deltaMins)
        );
        setDragPreview({
          key: active.occ.occurrenceKey,
          date: active.occ.date,
          start: active.origStart,
          end: nextEnd,
        });
      } else {
        const dur = active.origEnd - active.origStart;
        const nextStart = Math.max(0, Math.min(1440 - dur, active.origStart + deltaMins));
        let nextDate = active.targetDate;
        if (gridRef.current && days.length > 1) {
          const rect = gridRef.current.getBoundingClientRect();
          const axisW = 64;
          const colW = (rect.width - axisW) / days.length;
          const idx = Math.floor((e.clientX - rect.left - axisW) / colW);
          if (idx >= 0 && idx < days.length) {
            nextDate = days[idx];
          }
        }
        active.targetDate = nextDate;
        setDragPreview({
          key: active.occ.occurrenceKey,
          date: nextDate,
          start: nextStart,
          end: nextStart + dur,
        });
      }
    };

    const onPointerUp = () => {
      const active = activePointerRef.current;
      if (!active) return;
      activePointerRef.current = null;
      const preview = dragPreview;
      setDragPreview(null);

      if (!active.moved) {
        onSelectOccurrence(active.occ);
        return;
      }

      if (preview && preview.key === active.occ.occurrenceKey) {
        if (active.type === "resize") {
          onResizeOccurrence(active.occ, preview.end);
        } else {
          onMoveOccurrence(active.occ, preview.date, preview.start, preview.end);
        }
      }
    };

    window.addEventListener("pointermove", onPointerMove);
    window.addEventListener("pointerup", onPointerUp);
    return () => {
      window.removeEventListener("pointermove", onPointerMove);
      window.removeEventListener("pointerup", onPointerUp);
    };
  }, [days, dragPreview, onMoveOccurrence, onResizeOccurrence, onSelectOccurrence, snapMinutes]);

  const occByDay = new Map<string, BlockOccurrence[]>();
  for (const d of days) occByDay.set(d, []);
  for (const occ of occurrences) {
    if (occByDay.has(occ.date)) {
      occByDay.get(occ.date)!.push(occ);
    }
  }

  return (
    <div className={styles.timelineWrap}>
      {/* Header row */}
      <div className={styles.timelineHeader} style={{ gridTemplateColumns: colTemplate }}>
        <div className={styles.timelineHeaderCorner}>
          <button
            type="button"
            className={styles.iconBtn}
            style={{ padding: "3px 7px", minHeight: 26, fontSize: "0.7rem" }}
            onClick={() => setShowFullDay((v) => !v)}
            title={t("Toggle full 24h hours", "Ubah tampilan 24 jam")}
          >
            {showFullDay ? "24h" : `${workStartHour}-${workEndHour}`}
          </button>
        </div>
        {days.map((d) => {
          const isToday = d === todayStr;
          const isSelected = d === anchorDate;
          const dayNum = parseInt(d.slice(8, 10), 10);
          return (
            <button
              key={d}
              type="button"
              className={`${styles.timelineDayHead} ${
                isToday ? styles.timelineDayHeadToday : ""
              }`}
              onClick={() => onSelectDate(d)}
            >
              <span className={styles.timelineDayName}>
                {formatDateLabel(d, locale, { weekday: "short" })}
              </span>
              <span
                className={`${styles.timelineDayNum} ${
                  isSelected ? styles.timelineDayNumSelected : ""
                }`}
              >
                {dayNum}
              </span>
            </button>
          );
        })}
      </div>

      {/* All-day row */}
      <div className={styles.allDayStrip} style={{ gridTemplateColumns: colTemplate }}>
        <div className={styles.timelineHeaderCorner} style={{ fontSize: "0.68rem" }}>
          {t("All day", "Seharian")}
        </div>
        {days.map((d) => {
          const allDayOccs = (occByDay.get(d) ?? []).filter((o) => o.allDay);
          return (
            <div key={d} className={styles.allDayCell}>
              {allDayOccs.map((occ) => {
                const bg = categoryColor(categories, occ.categoryId, occ.customColor);
                const fg = contrastForeground(bg);
                return (
                  <button
                    key={occ.occurrenceKey}
                    type="button"
                    className={styles.allDayPill}
                    style={{ backgroundColor: bg, color: fg }}
                    onClick={() => onSelectOccurrence(occ)}
                  >
                    {occ.title}
                  </button>
                );
              })}
            </div>
          );
        })}
      </div>

      {/* Scrollable hourly grid */}
      <div
        ref={gridRef}
        className={styles.timelineBody}
        style={{ gridTemplateColumns: colTemplate }}
      >
        <div className={styles.timeAxis}>
          {hours.map((h) => (
            <div key={h} className={styles.timeSlotLabel}>
              {formatHourLabel(h, timeFormat)}
            </div>
          ))}
        </div>

        {days.map((d) => {
          const dayOccs = occByDay.get(d) ?? [];
          const positioned = assignOverlapLanes(dayOccs);
          const isToday = d === todayStr;
          const nowTop = ((nowMins - startHour * 60) / 60) * PX_PER_HOUR;

          return (
            <div key={d} className={styles.dayColumn}>
              {hours.map((h) => {
                const slotKey = `${d}::${h}`;
                return (
                  <div
                    key={h}
                    className={`${styles.hourCell} ${
                      dropTarget === slotKey ? styles.hourCellDropActive : ""
                    }`}
                    onClick={(e) => {
                      const rect = e.currentTarget.getBoundingClientRect();
                      const relY = e.clientY - rect.top;
                      const minsOffset = relY > rect.height / 2 ? 30 : 0;
                      onClickSlot(d, h * 60 + minsOffset);
                    }}
                    onDragOver={(e) => {
                      e.preventDefault();
                      setDropTarget(slotKey);
                    }}
                    onDragLeave={() => {
                      if (dropTarget === slotKey) setDropTarget(null);
                    }}
                    onDrop={(e) => {
                      e.preventDefault();
                      setDropTarget(null);
                      const taskId = e.dataTransfer.getData("text/planner-task-id");
                      if (taskId) {
                        const rect = e.currentTarget.getBoundingClientRect();
                        const relY = e.clientY - rect.top;
                        const minsOffset = relY > rect.height / 2 ? 30 : 0;
                        onDropTaskOnSlot(taskId, d, h * 60 + minsOffset);
                      }
                    }}
                  >
                    <div className={styles.hourCellHalf} />
                  </div>
                );
              })}

              {/* Current time indicator */}
              {isToday && nowTop >= 0 && nowTop <= totalHours * PX_PER_HOUR && (
                <div className={styles.nowLine} style={{ top: `${nowTop}px` }}>
                  <span className={styles.nowDot} />
                </div>
              )}

              {/* Positioned blocks */}
              {positioned.map((occ) => {
                const isPreviewing = dragPreview?.key === occ.occurrenceKey;
                const effStart = isPreviewing ? dragPreview.start : (occ.startMinutes ?? 540);
                const effEnd = isPreviewing ? dragPreview.end : (occ.endMinutes ?? effStart + 60);
                const topPx = ((effStart - startHour * 60) / 60) * PX_PER_HOUR;
                const heightPx = Math.max(22, ((effEnd - effStart) / 60) * PX_PER_HOUR);

                if (topPx + heightPx < 0 || topPx > totalHours * PX_PER_HOUR) return null;

                const widthPct = 100 / occ.laneCount;
                const leftPct = occ.lane * widthPct;
                const bg = categoryColor(categories, occ.categoryId, occ.customColor);
                const fg = contrastForeground(bg);

                return (
                  <div
                    key={occ.occurrenceKey}
                    role="button"
                    tabIndex={0}
                    aria-label={`${occ.title}, ${formatMinutes(effStart, timeFormat)} - ${formatMinutes(effEnd, timeFormat)}`}
                    className={`${styles.blockCard} ${
                      occ.isCompleted ? styles.blockCardCompleted : ""
                    }`}
                    style={{
                      top: `${Math.max(0, topPx)}px`,
                      height: `${heightPx}px`,
                      left: `calc(${leftPct}% + 3px)`,
                      width: `calc(${widthPct}% - 6px)`,
                      backgroundColor: bg,
                      color: fg,
                    }}
                    onPointerDown={(e) => {
                      if ((e.target as HTMLElement).dataset.action === "complete") return;
                      e.stopPropagation();
                      activePointerRef.current = {
                        type: "move",
                        occ,
                        startY: e.clientY,
                        origStart: occ.startMinutes ?? 540,
                        origEnd: occ.endMinutes ?? 600,
                        targetDate: occ.date,
                        moved: false,
                      };
                    }}
                    onKeyDown={(e) => {
                      if (e.key === "Enter" || e.key === " ") {
                        e.preventDefault();
                        onSelectOccurrence(occ);
                      }
                    }}
                  >
                    <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 4 }}>
                      <span className={styles.blockTitle}>{occ.title}</span>
                      <button
                        type="button"
                        data-action="complete"
                        aria-label={t("Toggle complete", "Ubah status selesai")}
                        onClick={(e) => {
                          e.stopPropagation();
                          onToggleCompleteOccurrence(occ);
                        }}
                        style={{
                          width: 16,
                          height: 16,
                          borderRadius: 5,
                          border: `1.5px solid ${fg}`,
                          background: occ.isCompleted ? fg : "transparent",
                          color: occ.isCompleted ? bg : fg,
                          display: "inline-flex",
                          alignItems: "center",
                          justifyContent: "center",
                          padding: 0,
                          cursor: "pointer",
                          flexShrink: 0,
                        }}
                      >
                        {occ.isCompleted && <Check size={11} strokeWidth={3} />}
                      </button>
                    </div>
                    {heightPx >= 36 && (
                      <div className={styles.blockMeta}>
                        <span>
                          {formatMinutes(effStart, timeFormat)} – {formatMinutes(effEnd, timeFormat)}
                        </span>
                        {occ.isRecurring && <Repeat size={11} />}
                        {occ.hasConflict && (
                          <span title={t("Overlapping schedule", "Jadwal tumpang tindih")}>
                            <AlertTriangle size={11} />
                          </span>
                        )}
                      </div>
                    )}
                    <div
                      className={styles.resizeHandle}
                      title={t("Drag to resize", "Seret untuk ubah durasi")}
                      onPointerDown={(e) => {
                        e.stopPropagation();
                        activePointerRef.current = {
                          type: "resize",
                          occ,
                          startY: e.clientY,
                          origStart: occ.startMinutes ?? 540,
                          origEnd: occ.endMinutes ?? 600,
                          targetDate: occ.date,
                          moved: true,
                        };
                      }}
                    />
                  </div>
                );
              })}
            </div>
          );
        })}
      </div>
    </div>
  );
}
