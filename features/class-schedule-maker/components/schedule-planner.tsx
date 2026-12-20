"use client";

import { TextField } from "@/components/ui/text-field";
import { BRAND_COLORS } from "../../../lib/brand-colors.ts";
import React, { useEffect, useMemo, useState } from "react";
import {
  BarChart3,
  Calendar,
  Clock,
  Columns2,
  PanelLeftClose,
  PanelLeftOpen,
  Plus,
  Search,
  Settings2,
  Trash2,
} from "lucide-react";
import {
  compareSchedules,
  computeAcademicInsights,
  computeDayOverlapLanes,
  contrastTextColor,
  detectScheduleConflicts,
} from "../lib/engine";
import { formatDuration, formatMinutes, getOrderedWeekdays } from "../lib/time";
import { useI18n } from "@/lib/i18n/context";
import type {
  AcademicMode,
  ClassSession,
  Course,
  ScheduleDocument,
  Weekday,
} from "../lib/types";
import { SegmentedTabs } from "@/components/ui/segmented-tabs";
import { CustomSelect } from "@/components/ui/custom-select";
import { Checkbox } from "@/components/ui/checkbox";
import { Accordion } from "@/components/ui/accordion";
import { Alert } from "@/components/ui/alert";
import { ActionButton } from "@/components/ui/action-button";
import styles from "../styles.module.css";

export type PlannerViewMode = "weekly" | "compact" | "agenda" | "subjects" | "today";

interface SchedulePlannerProps {
  schedule: ScheduleDocument;
  allSchedules: ScheduleDocument[];
  onUpdateSchedule: (updater: (prev: ScheduleDocument) => ScheduleDocument) => void;
  onOpenAddClass: (day?: Weekday, startMin?: number, endMin?: number) => void;
  onEditSession: (session: ClassSession) => void;
  onDeleteCourse: (courseId: string) => void;
}

const HOUR_PX = 56;

export function SchedulePlanner({
  schedule,
  allSchedules,
  onUpdateSchedule,
  onOpenAddClass,
  onEditSession,
  onDeleteCourse,
}: SchedulePlannerProps) {
  const { t } = useI18n();
  const p = t.classScheduleMaker.planner;
  const wd = t.classScheduleMaker.weekdays;
  const [viewMode, setViewMode] = useState<PlannerViewMode>("agenda");
  const [sidebarOpen, setSidebarOpen] = useState(true);
  const [courseSearch, setCourseSearch] = useState("");
  const [showCompare, setShowCompare] = useState(false);
  const [draggingSessionId, setDraggingSessionId] = useState<string | null>(null);
  const [agendaDay, setAgendaDay] = useState<Weekday>();

  useEffect(() => {
    if (typeof window !== "undefined" && window.innerWidth < 720) {
      setSidebarOpen(false);
    }
  }, []);

  const { settings } = schedule;
  const courseMap = useMemo(
    () => new Map<string, Course>(schedule.courses.map((c) => [c.id, c])),
    [schedule.courses]
  );

  const orderedDays = useMemo(
    () => getOrderedWeekdays(settings.firstDayOfWeek, settings.visibleDays),
    [settings.firstDayOfWeek, settings.visibleDays]
  );
  const selectedAgendaDay =
    agendaDay !== undefined && orderedDays.includes(agendaDay)
      ? agendaDay
      : (orderedDays[0] ?? 1);

  const conflicts = useMemo(() => detectScheduleConflicts(schedule), [schedule]);
  const insights = useMemo(() => computeAcademicInsights(schedule), [schedule]);

  const conflictSessionIds = useMemo(() => {
    const ids = new Set<string>();
    for (const c of conflicts) {
      if (c.kind === "overlap" || c.kind === "invalid_time" || c.kind === "duplicate") {
        c.sessionIds.forEach((id) => ids.add(id));
      }
    }
    return ids;
  }, [conflicts]);

  const now = new Date();
  const todayDow = now.getDay() as Weekday;
  const nowMinutes = now.getHours() * 60 + now.getMinutes();

  const totalSpanMin = Math.max(60, settings.endMin - settings.startMin);
  const calendarHeightPx = (totalSpanMin / 60) * HOUR_PX;

  const filteredCourses = useMemo(() => {
    const q = courseSearch.trim().toLowerCase();
    if (!q) return schedule.courses;
    return schedule.courses.filter(
      (c) =>
        c.name.toLowerCase().includes(q) ||
        (c.code?.toLowerCase().includes(q) ?? false) ||
        (c.lecturer?.toLowerCase().includes(q) ?? false)
    );
  }, [schedule.courses, courseSearch]);

  const updateSettings = (patch: Partial<ScheduleDocument["settings"]>) => {
    onUpdateSchedule((prev) => ({
      ...prev,
      settings: { ...prev.settings, ...patch },
    }));
  };

  const toggleVisibleDay = (day: Weekday) => {
    const exists = settings.visibleDays.includes(day);
    if (exists && settings.visibleDays.length <= 1) return;
    const next = exists
      ? settings.visibleDays.filter((d) => d !== day)
      : [...settings.visibleDays, day];
    updateSettings({ visibleDays: next });
  };

  const handleColumnClick = (day: Weekday, e: React.MouseEvent<HTMLDivElement>) => {
    if (e.target !== e.currentTarget) return;
    const rect = e.currentTarget.getBoundingClientRect();
    const y = Math.max(0, e.clientY - rect.top);
    const rawMin = settings.startMin + (y / HOUR_PX) * 60;
    const snappedStart = Math.floor(rawMin / 30) * 30;
    const snappedEnd = Math.min(23 * 60 + 45, snappedStart + 90);
    onOpenAddClass(day, snappedStart, snappedEnd);
  };

  const handleDropOnDay = (targetDay: Weekday, e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    if (!draggingSessionId) return;
    const session = schedule.sessions.find((s) => s.id === draggingSessionId);
    setDraggingSessionId(null);
    if (!session) return;

    const rect = e.currentTarget.getBoundingClientRect();
    const y = Math.max(0, e.clientY - rect.top);
    const duration = Math.max(30, session.endMin - session.startMin);
    const rawStart = settings.startMin + (y / HOUR_PX) * 60;
    const snappedStart = Math.max(
      0,
      Math.min(24 * 60 - duration, Math.round(rawStart / 15) * 15)
    );

    onUpdateSchedule((prev) => ({
      ...prev,
      sessions: prev.sessions.map((s) =>
        s.id === session.id
          ? {
              ...s,
              day: targetDay,
              startMin: snappedStart,
              endMin: snappedStart + duration,
            }
          : s
      ),
    }));
  };

  const handleResizePointerDown = (
    session: ClassSession,
    e: React.PointerEvent<HTMLSpanElement>
  ) => {
    e.stopPropagation();
    e.preventDefault();
    const startY = e.clientY;
    const origEnd = session.endMin;

    const onMove = (moveEvt: PointerEvent) => {
      const deltaMin =
        Math.round((((moveEvt.clientY - startY) / HOUR_PX) * 60) / 15) * 15;
      const nextEnd = Math.max(
        session.startMin + 30,
        Math.min(23 * 60 + 45, origEnd + deltaMin)
      );
      onUpdateSchedule((prev) => ({
        ...prev,
        sessions: prev.sessions.map((s) =>
          s.id === session.id ? { ...s, endMin: nextEnd } : s
        ),
      }));
    };

    const onUp = () => {
      window.removeEventListener("pointermove", onMove);
      window.removeEventListener("pointerup", onUp);
    };

    window.addEventListener("pointermove", onMove);
    window.addEventListener("pointerup", onUp);
  };

  const hourTicks = useMemo(() => {
    const ticks: number[] = [];
    for (let m = settings.startMin; m <= settings.endMin; m += 60) {
      ticks.push(m);
    }
    return ticks;
  }, [settings.startMin, settings.endMin]);

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: "16px" }}>
      {/* Planner View Bar */}
      <div className={styles.topToolbar}>
        <div className={styles.toolbarGroup}>
          <ActionButton
            size="sm"
            onClick={() => setSidebarOpen((o) => !o)}
            title={sidebarOpen ? p.collapseSidebar : p.expandSidebar}
          >
            {sidebarOpen ? <PanelLeftClose size={15} /> : <PanelLeftOpen size={15} />}
            {sidebarOpen ? p.hideSidebar : p.showSidebar}
          </ActionButton>
          <SegmentedTabs<PlannerViewMode>
            size="sm"
            ariaLabel={p.viewModeAria}
            value={viewMode}
            onChange={setViewMode}
            options={[
              { value: "agenda", label: p.viewAgenda },
              { value: "weekly", label: p.viewWeekly },
              { value: "compact", label: p.viewCompact },
              { value: "subjects", label: p.viewSubjects },
              { value: "today", label: p.viewToday },
            ]}
          />
        </div>

        <div className={styles.toolbarGroup}>
          {allSchedules.length > 1 && (
            <ActionButton size="sm" onClick={() => setShowCompare(true)}>
              <Columns2 size={15} />
              {p.compareBtn.replace("{count}", String(allSchedules.length))}
            </ActionButton>
          )}
          <ActionButton size="sm" variant="primary" onClick={() => onOpenAddClass()}>
            <Plus size={15} />
            {p.addClass}
          </ActionButton>
        </div>
      </div>

      {/* Main Two-Column Planner */}
      <div
        className={`${styles.plannerShell} ${!sidebarOpen ? styles.plannerShellCollapsed : ""}`}
      >
        {sidebarOpen && (
          <aside className={styles.sidebar} aria-label={p.sidebarAria}>
            <div className={styles.panelHeader}>
              <h2 className={styles.panelTitle}>
                <span className={styles.geoSquare} aria-hidden="true" />
                {p.subjectsCount.replace("{count}", String(schedule.courses.length))}
              </h2>
              <ActionButton
                size="sm"
                iconOnly
                title={p.quickAddTitle}
                onClick={() => onOpenAddClass()}
              >
                <Plus size={14} />
              </ActionButton>
            </div>

            <div className={styles.toolbarGroup}>
              <Search size={14} color="var(--muted)" aria-hidden="true" />
              <TextField
                variant="basic"
                type="search"
                className={styles.input}
                style={{ flex: 1, height: "34px" }}
                placeholder={p.searchPlaceholder}
                value={courseSearch}
                onChange={(e) => setCourseSearch(e.target.value)}
                aria-label={p.searchAria}
                standalone
              />
            </div>

            {filteredCourses.length === 0 ? (
              <p style={{ margin: 0, fontSize: "12.5px", color: "var(--muted)" }}>
                {p.emptySubjects}
              </p>
            ) : (
              <div style={{ display: "flex", flexDirection: "column", gap: "8px" }}>
                {filteredCourses.map((course) => {
                  const sessionCount = schedule.sessions.filter(
                    (s) => s.courseId === course.id
                  ).length;
                  return (
                    <div key={course.id} className={styles.courseItem}>
                      <span
                        className={styles.courseDot}
                        style={{ background: course.color }}
                        aria-hidden="true"
                      />
                      <div className={styles.courseMeta}>
                        <span className={styles.courseName}>{course.name}</span>
                        <span className={styles.courseSub}>
                          {(sessionCount === 1
                            ? p.sessionSingular
                            : p.sessionPlural
                          ).replace("{count}", String(sessionCount))}
                          {course.credits
                            ? p.sksSuffix.replace("{credits}", String(course.credits))
                            : ""}
                        </span>
                      </div>
                      <ActionButton
                        size="sm"
                        iconOnly
                        dangerHover
                        title={p.removeCourseTitle.replace("{name}", course.name)}
                        onClick={() => onDeleteCourse(course.id)}
                      >
                        <Trash2 size={13} />
                      </ActionButton>
                    </div>
                  );
                })}
              </div>
            )}

            {/* Schedule Setup Accordion */}
            <Accordion
              title={p.setupTitle}
              description={p.setupDesc}
              icon={<Settings2 size={15} />}
            >
              <div className={styles.field} style={{ gap: "10px" }}>
                <CustomSelect
                  variant="basic"
                  label={p.academicMode}
                  layout="stacked"
                  value={settings.academicMode}
                  onChange={(v) => updateSettings({ academicMode: v as AcademicMode })}
                  options={[
                    { value: "university", label: p.modeUniversity },
                    { value: "school", label: p.modeSchool },
                    { value: "custom", label: p.modeCustom },
                  ]}
                />
                <div className={styles.field}>
                  <TextField
                    variant="basic"
                    id="set-student"
                    className={styles.input}
                    value={settings.studentName ?? ""}
                    onChange={(e) => updateSettings({ studentName: e.target.value })}
                    label={p.studentName}
                  />
                </div>
                <div className={styles.field}>
                  <TextField
                    variant="basic"
                    id="set-inst"
                    className={styles.input}
                    value={settings.institution ?? ""}
                    onChange={(e) => updateSettings({ institution: e.target.value })}
                    label={p.institution}
                  />
                </div>
                <div className={styles.grid2}>
                  <div className={styles.field}>
                    <TextField
                      variant="basic"
                      id="set-sem"
                      className={styles.input}
                      value={settings.semester ?? ""}
                      onChange={(e) => updateSettings({ semester: e.target.value })}
                      label={p.semester}
                    />
                  </div>
                  <div className={styles.field}>
                    <TextField
                      variant="basic"
                      id="set-yr"
                      className={styles.input}
                      value={settings.academicYear ?? ""}
                      onChange={(e) => updateSettings({ academicYear: e.target.value })}
                      label={p.academicYear}
                    />
                  </div>
                </div>
                <div className={styles.grid2}>
                  <CustomSelect
                    variant="basic"
                    label={p.timeFormat}
                    layout="stacked"
                    value={settings.timeFormat}
                    onChange={(v) => updateSettings({ timeFormat: v as "24h" | "12h" })}
                    options={[
                      { value: "24h", label: p.format24 },
                      { value: "12h", label: p.format12 },
                    ]}
                  />
                  <CustomSelect
                    variant="basic"
                    label={p.gridInterval}
                    layout="stacked"
                    value={String(settings.gridIntervalMin)}
                    onChange={(v) =>
                      updateSettings({ gridIntervalMin: Number(v) as 15 | 30 | 60 })
                    }
                    options={[
                      { value: "15", label: p.min15 },
                      { value: "30", label: p.min30 },
                      { value: "60", label: p.min60 },
                    ]}
                  />
                </div>
                <div className={styles.grid2}>
                  <div className={styles.field}>
                    <label className={styles.label} htmlFor="set-starth">
                      {p.startHour}
                    </label>
                    <TextField
                      variant="basic"
                      type="number"
                      standalone
                      id="set-starth"
                      className={styles.input}
                      min={0}
                      max={22}
                      value={Math.floor(settings.startMin / 60)}
                      onChange={(e) =>
                        updateSettings({
                          startMin:
                            Math.max(0, Math.min(22, Number(e.target.value) || 0)) * 60,
                        })
                      }
                    />
                  </div>
                  <div className={styles.field}>
                    <label className={styles.label} htmlFor="set-endh">
                      {p.endHour}
                    </label>
                    <TextField
                      variant="basic"
                      type="number"
                      standalone
                      id="set-endh"
                      className={styles.input}
                      min={1}
                      max={24}
                      value={Math.floor(settings.endMin / 60)}
                      onChange={(e) =>
                        updateSettings({
                          endMin:
                            Math.max(2, Math.min(24, Number(e.target.value) || 18)) * 60,
                        })
                      }
                    />
                  </div>
                </div>
                <div className={styles.field}>
                  <label className={styles.label} htmlFor="set-minbrk">
                    {p.breakWarning}
                  </label>
                  <TextField
                    variant="basic"
                    type="number"
                    standalone
                    id="set-minbrk"
                    className={styles.input}
                    min={0}
                    max={120}
                    value={settings.minBreakMin}
                    onChange={(e) =>
                      updateSettings({ minBreakMin: Number(e.target.value) || 0 })
                    }
                  />
                </div>
                <div className={styles.field}>
                  <span className={styles.label}>{p.visibleWeekdays}</span>
                  <div style={{ display: "flex", flexWrap: "wrap", gap: "8px" }}>
                    {([1, 2, 3, 4, 5, 6, 0] as Weekday[]).map((d) => (
                      <label key={d} className={styles.checkboxLabel}>
                        <Checkbox
                          checked={settings.visibleDays.includes(d)}
                          onChange={() => toggleVisibleDay(d)}
                        />
                        <span>{wd.short[d]}</span>
                      </label>
                    ))}
                  </div>
                </div>
              </div>
            </Accordion>
          </aside>
        )}

        {/* Main Calendar / Views */}
        <section className={styles.mainPanel} aria-label={p.timetableAria}>
          {/* Weekly Timeline & Compact Grid */}
          {(viewMode === "weekly" || viewMode === "compact") && (
            <div className={styles.calendarScroll}>
              <div className={styles.calendarGrid}>
                <div
                  className={styles.calendarHeaderRow}
                  style={{
                    gridTemplateColumns: `64px repeat(${orderedDays.length}, minmax(105px, 1fr))`,
                  }}
                >
                  <div className={styles.timeHeaderCell}>{p.timeHeader}</div>
                  {orderedDays.map((day) => (
                    <div
                      key={day}
                      className={`${styles.dayHeaderCell} ${
                        day === todayDow ? styles.dayHeaderToday : ""
                      }`}
                    >
                      <span>{wd.full[day]}</span>
                    </div>
                  ))}
                </div>

                <div
                  className={styles.calendarBody}
                  style={{
                    gridTemplateColumns: `64px repeat(${orderedDays.length}, minmax(105px, 1fr))`,
                    height: `${
                      viewMode === "compact"
                        ? Math.round(calendarHeightPx * 0.72)
                        : calendarHeightPx
                    }px`,
                  }}
                >
                  {/* Time Axis */}
                  <div className={styles.timeAxis}>
                    {hourTicks.map((m) => {
                      const top =
                        ((m - settings.startMin) / totalSpanMin) *
                        (viewMode === "compact"
                          ? Math.round(calendarHeightPx * 0.72)
                          : calendarHeightPx);
                      return (
                        <div
                          key={m}
                          className={styles.timeTick}
                          style={{ top: `${top}px` }}
                        >
                          {formatMinutes(m, settings.timeFormat)}
                        </div>
                      );
                    })}
                  </div>

                  {/* Weekday Columns */}
                  {orderedDays.map((day) => {
                    const effectiveH =
                      viewMode === "compact"
                        ? Math.round(calendarHeightPx * 0.72)
                        : calendarHeightPx;
                    const daySessions = schedule.sessions.filter((s) => s.day === day);
                    const positioned = computeDayOverlapLanes(daySessions);

                    return (
                      <div
                        key={day}
                        className={styles.dayColumn}
                        onClick={(e) => handleColumnClick(day, e)}
                        onDragOver={(e) => e.preventDefault()}
                        onDrop={(e) => handleDropOnDay(day, e)}
                        role="region"
                        aria-label={p.dayClassesAria.replace("{day}", wd.full[day])}
                      >
                        {hourTicks.map((m) => {
                          const top =
                            ((m - settings.startMin) / totalSpanMin) * effectiveH;
                          return (
                            <React.Fragment key={m}>
                              <div
                                className={styles.hourLine}
                                style={{ top: `${top}px` }}
                              />
                              {settings.gridIntervalMin <= 30 && m < settings.endMin && (
                                <div
                                  className={styles.halfHourLine}
                                  style={{
                                    top: `${top + (30 / totalSpanMin) * effectiveH}px`,
                                  }}
                                />
                              )}
                            </React.Fragment>
                          );
                        })}

                        {day === todayDow &&
                          nowMinutes >= settings.startMin &&
                          nowMinutes <= settings.endMin && (
                            <div
                              className={styles.nowLine}
                              style={{
                                top: `${((nowMinutes - settings.startMin) / totalSpanMin) * effectiveH}px`,
                              }}
                            />
                          )}

                        {positioned.map((item) => {
                          const clampedStart = Math.max(settings.startMin, item.startMin);
                          const clampedEnd = Math.min(settings.endMin, item.endMin);
                          if (clampedEnd <= clampedStart) return null;
                          const course = courseMap.get(item.session.courseId);
                          const bg = course?.color ?? BRAND_COLORS.orange;
                          const fg = contrastTextColor(bg);
                          const top =
                            ((clampedStart - settings.startMin) / totalSpanMin) *
                            effectiveH;
                          const height = Math.max(
                            26,
                            ((clampedEnd - clampedStart) / totalSpanMin) * effectiveH - 2
                          );
                          const widthPct = 100 / item.laneCount;
                          const leftPct = item.lane * widthPct;
                          const isConflicting = conflictSessionIds.has(item.session.id);

                          return (
                            <ActionButton
                              key={item.session.id}
                              draggable
                              onDragStart={() => setDraggingSessionId(item.session.id)}
                              onClick={(e) => {
                                e.stopPropagation();
                                onEditSession(item.session);
                              }}
                              aria-label={p.sessionAria
                                .replace("{name}", course?.name ?? p.classFallback)
                                .replace(
                                  "{start}",
                                  formatMinutes(
                                    item.session.startMin,
                                    settings.timeFormat
                                  )
                                )
                                .replace(
                                  "{end}",
                                  formatMinutes(item.session.endMin, settings.timeFormat)
                                )}
                              className={`${styles.classBlock} ${
                                isConflicting ? styles.classBlockConflict : ""
                              }`}
                              style={{
                                top: `${top}px`,
                                height: `${height}px`,
                                left: `calc(${leftPct}% + 2px)`,
                                width: `calc(${widthPct}% - 4px)`,
                                background: bg,
                                color: fg,
                                borderRadius: `${Math.min(14, schedule.design.borderRadius)}px`,
                              }}
                            >
                              <span className={styles.classTitle}>
                                {isConflicting ? "⚠ " : ""}
                                {course?.code && schedule.design.showCode
                                  ? `${course.code} · ${course.name}`
                                  : (course?.name ?? p.classFallback)}
                              </span>
                              {height >= 42 && (
                                <span className={styles.classMeta}>
                                  {formatMinutes(
                                    item.session.startMin,
                                    settings.timeFormat
                                  )}
                                  –
                                  {formatMinutes(
                                    item.session.endMin,
                                    settings.timeFormat
                                  )}
                                </span>
                              )}
                              {height >= 60 &&
                                (item.session.room ?? course?.defaultRoom) && (
                                  <span className={styles.classMeta}>
                                    {item.session.room ?? course?.defaultRoom}
                                  </span>
                                )}
                              <span
                                className={styles.resizeHandle}
                                onPointerDown={(e) =>
                                  handleResizePointerDown(item.session, e)
                                }
                                title={p.resizeTitle}
                              />
                            </ActionButton>
                          );
                        })}
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>
          )}

          {/* Daily Agenda View */}
          {viewMode === "agenda" && (
            <div style={{ display: "flex", flexDirection: "column", gap: "12px" }}>
              <div className={styles.agendaDays}>
                {orderedDays.map((d) => (
                  <ActionButton
                    key={d}
                    size="sm"
                    variant={selectedAgendaDay === d ? "primary" : "secondary"}
                    aria-pressed={selectedAgendaDay === d}
                    onClick={() => setAgendaDay(d)}
                  >
                    {wd.short[d]}
                  </ActionButton>
                ))}
              </div>

              {(() => {
                const list = schedule.sessions
                  .filter((s) => s.day === selectedAgendaDay)
                  .sort((a, b) => a.startMin - b.startMin);
                if (list.length === 0) {
                  return (
                    <div
                      className={styles.statCard}
                      style={{ padding: "20px", textAlign: "center" }}
                    >
                      <span className={styles.statLabel}>
                        {p.noClassesDay.replace("{day}", wd.full[selectedAgendaDay])}
                      </span>
                      <div style={{ marginTop: "8px" }}>
                        <ActionButton
                          size="sm"
                          onClick={() =>
                            onOpenAddClass(selectedAgendaDay, 8 * 60, 10 * 60)
                          }
                        >
                          <Plus size={14} /> {p.addClass}
                        </ActionButton>
                      </div>
                    </div>
                  );
                }
                return list.map((s) => {
                  const c = courseMap.get(s.courseId);
                  return (
                    <ActionButton
                      key={s.id}
                      type="button"
                      onClick={() => onEditSession(s)}
                      className={styles.agendaItem}
                      style={{ cursor: "pointer", textAlign: "left" }}
                    >
                      <span
                        className={styles.courseDot}
                        style={{
                          background: c?.color ?? BRAND_COLORS.orange,
                          width: 16,
                          height: 16,
                        }}
                      />
                      <span className={styles.courseMeta}>
                        <span className={styles.courseName}>
                          {c?.code
                            ? `${c.code} · ${c.name}`
                            : (c?.name ?? p.classFallback)}
                        </span>
                        <span className={styles.courseSub}>
                          {formatMinutes(s.startMin, settings.timeFormat)} –{" "}
                          {formatMinutes(s.endMin, settings.timeFormat)}
                          {(s.room ?? c?.defaultRoom)
                            ? ` · ${s.room ?? c?.defaultRoom}`
                            : ""}
                        </span>
                      </span>
                    </ActionButton>
                  );
                });
              })()}
            </div>
          )}

          {/* Subject List View */}
          {viewMode === "subjects" && (
            <div style={{ display: "flex", flexDirection: "column", gap: "10px" }}>
              {schedule.courses.length === 0 ? (
                <p style={{ color: "var(--muted)", fontSize: "13px" }}>
                  {p.noSubjectsAdded}
                </p>
              ) : (
                schedule.courses.map((course) => {
                  const sessions = schedule.sessions.filter(
                    (s) => s.courseId === course.id
                  );
                  return (
                    <div
                      key={course.id}
                      className={styles.courseItem}
                      style={{ padding: "12px" }}
                    >
                      <span
                        className={styles.courseDot}
                        style={{ background: course.color }}
                      />
                      <div className={styles.courseMeta}>
                        <span className={styles.courseName}>
                          {course.code ? `${course.code} · ${course.name}` : course.name}
                        </span>
                        <span className={styles.courseSub}>
                          {course.credits
                            ? p.sksDot.replace("{credits}", String(course.credits))
                            : ""}
                          {course.lecturer ? `${course.lecturer} · ` : ""}
                          {sessions
                            .map(
                              (s) =>
                                `${wd.short[s.day]} ${formatMinutes(
                                  s.startMin,
                                  settings.timeFormat
                                )}-${formatMinutes(s.endMin, settings.timeFormat)}`
                            )
                            .join(", ") || p.noSessionsScheduled}
                        </span>
                      </div>
                    </div>
                  );
                })
              )}
            </div>
          )}

          {/* Today's Schedule View */}
          {viewMode === "today" && (
            <div style={{ display: "flex", flexDirection: "column", gap: "10px" }}>
              <div className={styles.panelHeader}>
                <h3 className={styles.panelTitle}>
                  <Calendar size={16} />
                  {p.todayTitle.replace("{day}", wd.full[todayDow])}
                </h3>
              </div>
              {(() => {
                const todayList = schedule.sessions
                  .filter((s) => s.day === todayDow)
                  .sort((a, b) => a.startMin - b.startMin);
                if (todayList.length === 0) {
                  return (
                    <div className={styles.statCard} style={{ padding: "20px" }}>
                      <span className={styles.statValue} style={{ fontSize: "15px" }}>
                        {p.noClassesToday.replace("{day}", wd.full[todayDow])}
                      </span>
                    </div>
                  );
                }
                return todayList.map((s) => {
                  const c = courseMap.get(s.courseId);
                  const isUpcoming = s.startMin > nowMinutes;
                  return (
                    <div key={s.id} className={styles.courseItem}>
                      <span
                        className={styles.courseDot}
                        style={{ background: c?.color ?? BRAND_COLORS.orange }}
                      />
                      <div className={styles.courseMeta}>
                        <span className={styles.courseName}>
                          {c?.name ?? p.classFallback}{" "}
                          {isUpcoming ? p.upcomingSuffix : ""}
                        </span>
                        <span className={styles.courseSub}>
                          {formatMinutes(s.startMin, settings.timeFormat)} –{" "}
                          {formatMinutes(s.endMin, settings.timeFormat)}
                          {(s.room ?? c?.defaultRoom)
                            ? ` · ${s.room ?? c?.defaultRoom}`
                            : ""}
                        </span>
                      </div>
                      <ActionButton size="sm" onClick={() => onEditSession(s)}>
                        {p.editBtn}
                      </ActionButton>
                    </div>
                  );
                });
              })()}
            </div>
          )}

          {/* Collapsible Academic Insights & Free Time */}
          <Accordion
            title={p.insightsTitle}
            description={p.insightsDesc
              .replace("{subjects}", String(insights.totalSubjects))
              .replace("{credits}", String(insights.totalCredits))
              .replace(
                "{duration}",
                formatDuration(
                  insights.totalScheduledMinutes,
                  t.classScheduleMaker.durationUnits
                )
              )
              .replace("{conflicts}", String(insights.conflictCount))}
            icon={<BarChart3 size={16} />}
          >
            <div style={{ display: "flex", flexDirection: "column", gap: "14px" }}>
              <div className={styles.insightsStrip}>
                <div className={styles.statCard}>
                  <span className={styles.statLabel}>{p.statSubjects}</span>
                  <span className={styles.statValue}>{insights.totalSubjects}</span>
                </div>
                <div className={styles.statCard}>
                  <span className={styles.statLabel}>{p.statSessions}</span>
                  <span className={styles.statValue}>{insights.totalSessions}</span>
                </div>
                <div className={styles.statCard}>
                  <span className={styles.statLabel}>{p.statSks}</span>
                  <span className={styles.statValue}>{insights.totalCredits}</span>
                </div>
                <div className={styles.statCard}>
                  <span className={styles.statLabel}>{p.statClassHours}</span>
                  <span className={styles.statValue}>
                    {formatDuration(
                      insights.totalScheduledMinutes,
                      t.classScheduleMaker.durationUnits
                    )}
                  </span>
                </div>
                <div className={styles.statCard}>
                  <span className={styles.statLabel}>{p.statActiveFree}</span>
                  <span className={styles.statValue}>
                    {insights.activeDays} / {insights.freeDays}
                  </span>
                </div>
                <div className={styles.statCard}>
                  <span className={styles.statLabel}>{p.statLongestBreak}</span>
                  <span className={styles.statValue}>
                    {formatDuration(
                      insights.longestBreakMin,
                      t.classScheduleMaker.durationUnits
                    )}
                  </span>
                </div>
              </div>

              {/* Weekly Workload Bar Chart */}
              <div className={styles.workloadChart} aria-label={p.workloadChartAria}>
                {orderedDays.map((day) => {
                  const mins = insights.minutesByDay[day];
                  const maxMins = Math.max(
                    60,
                    ...orderedDays.map((d) => insights.minutesByDay[d])
                  );
                  const pct = Math.round((mins / maxMins) * 100);
                  return (
                    <div key={day} className={styles.workloadCol}>
                      <span style={{ fontSize: "10.5px", color: "var(--muted)" }}>
                        {mins > 0
                          ? formatDuration(mins, t.classScheduleMaker.durationUnits)
                          : "-"}
                      </span>
                      <div
                        className={styles.workloadBar}
                        style={{
                          height: `${Math.max(6, pct * 0.65)}%`,
                          background:
                            day === insights.busiestDay
                              ? "var(--palette-lime)"
                              : "var(--palette-green)",
                        }}
                      />
                      <span style={{ fontSize: "11px", fontWeight: 700 }}>
                        {wd.short[day]}
                      </span>
                    </div>
                  );
                })}
              </div>

              {/* Free Time Windows */}
              <div className={styles.field}>
                <span className={styles.label}>
                  <Clock size={13} style={{ display: "inline", verticalAlign: "-2px" }} />{" "}
                  {p.freeTimeLabel
                    .replace(
                      "{start}",
                      formatMinutes(settings.freeTimeStartMin, settings.timeFormat)
                    )
                    .replace(
                      "{end}",
                      formatMinutes(settings.freeTimeEndMin, settings.timeFormat)
                    )}
                </span>
                <div style={{ display: "flex", flexWrap: "wrap", gap: "8px" }}>
                  {orderedDays.map((day) => {
                    const slots = insights.freeTimeByDay[day];
                    const dayMins = insights.minutesByDay[day];
                    return (
                      <div
                        key={day}
                        className={styles.statCard}
                        style={{ minWidth: "160px" }}
                      >
                        <span className={styles.statLabel}>{wd.full[day]}</span>
                        <span style={{ fontSize: "12px", color: "var(--text)" }}>
                          {dayMins === 0
                            ? p.noScheduledClasses
                            : slots.length === 0
                              ? p.fullyBooked
                              : slots
                                  .map(
                                    (sl) =>
                                      `${formatMinutes(sl.startMin, settings.timeFormat)}–${formatMinutes(
                                        sl.endMin,
                                        settings.timeFormat
                                      )}`
                                  )
                                  .join(", ")}
                        </span>
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>
          </Accordion>
        </section>
      </div>

      {conflicts.length > 0 && (
        <div className={styles.alertStack}>
          {conflicts.slice(0, 4).map((conflict) => {
            const [first, second] = conflict.sessionIds.map((id) =>
              schedule.sessions.find((session) => session.id === id)
            );
            const name = (session: ClassSession | undefined) =>
              courseMap.get(session?.courseId ?? "")?.name ?? p.classFallback;
            const time = (minutes: number) => formatMinutes(minutes, settings.timeFormat);
            const details: Record<string, string> = {
              first: name(first),
              second: name(second),
              day: wd.full[conflict.day],
              start: time(conflict.startMin ?? 0),
              end: time(conflict.endMin ?? 0),
              visibleStart: time(settings.startMin),
              visibleEnd: time(settings.endMin),
              gap: String((conflict.endMin ?? 0) - (conflict.startMin ?? 0)),
              minimum: String(settings.minBreakMin),
            };
            return (
              <Alert
                key={conflict.id}
                variant={
                  conflict.kind === "overlap" || conflict.kind === "invalid_time"
                    ? "error"
                    : "warning"
                }
                action={
                  first && (
                    <ActionButton
                      size="sm"
                      variant="ghost"
                      onClick={() => onEditSession(first)}
                    >
                      {p.editBtn}
                    </ActionButton>
                  )
                }
              >
                {p.conflictMessages[conflict.kind].replace(
                  /\{(\w+)\}/g,
                  (_, key: string) => details[key]
                )}
              </Alert>
            );
          })}
        </div>
      )}

      {/* Schedule Comparison Modal */}
      {showCompare && (
        <div
          className={styles.modalBackdrop}
          role="dialog"
          aria-modal="true"
          onClick={() => setShowCompare(false)}
        >
          <div
            className={styles.modalCard}
            style={{ width: "min(94vw, 760px)" }}
            onClick={(e) => e.stopPropagation()}
          >
            <div className={styles.panelHeader}>
              <h2 className={styles.panelTitle}>{p.compareTitle}</h2>
              <ActionButton size="sm" onClick={() => setShowCompare(false)}>
                {p.closeBtn}
              </ActionButton>
            </div>
            <div style={{ overflowX: "auto" }}>
              <table
                style={{ width: "100%", borderCollapse: "collapse", fontSize: "13px" }}
              >
                <thead>
                  <tr
                    style={{ borderBottom: "1px solid var(--border)", textAlign: "left" }}
                  >
                    <th style={{ padding: "8px" }}>{p.colSchedule}</th>
                    <th style={{ padding: "8px" }}>{p.colCredits}</th>
                    <th style={{ padding: "8px" }}>{p.colActiveDays}</th>
                    <th style={{ padding: "8px" }}>{p.colClassHours}</th>
                    <th style={{ padding: "8px" }}>{p.colLongestBreak}</th>
                    <th style={{ padding: "8px" }}>{p.colConflicts}</th>
                  </tr>
                </thead>
                <tbody>
                  {compareSchedules(allSchedules).map((row) => (
                    <tr
                      key={row.scheduleId}
                      style={{ borderBottom: "1px solid var(--border)" }}
                    >
                      <td style={{ padding: "8px", fontWeight: 700 }}>{row.name}</td>
                      <td style={{ padding: "8px" }}>
                        {p.creditCount.replace(
                          "{credits}",
                          String(row.insights.totalCredits)
                        )}
                      </td>
                      <td style={{ padding: "8px" }}>
                        {p.daysCount.replace("{count}", String(row.insights.activeDays))}
                      </td>
                      <td style={{ padding: "8px" }}>
                        {formatDuration(
                          row.insights.totalScheduledMinutes,
                          t.classScheduleMaker.durationUnits
                        )}
                      </td>
                      <td style={{ padding: "8px" }}>
                        {formatDuration(
                          row.insights.longestBreakMin,
                          t.classScheduleMaker.durationUnits
                        )}
                      </td>
                      <td style={{ padding: "8px" }}>{row.insights.conflictCount}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
