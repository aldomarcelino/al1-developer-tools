"use client";

import { TextField } from "@/components/ui/text-field";
import { useMemo, useState } from "react";
import { CalendarPlus, ChevronLeft, ChevronRight, Download } from "lucide-react";
import { ActionButton } from "@/components/ui/action-button";
import { CustomSelect } from "@/components/ui/custom-select";
import { DateTimePicker } from "@/components/ui/date-time-picker";
import { downloadBlob } from "@/lib/browser/download";
import type { Locale } from "@/lib/i18n/config";
import type { Dictionary } from "@/lib/i18n/dictionaries";

type TrackerCopy = Dictionary["jobApplicationTracker"];
import { parseLocalDate } from "../lib/attention";
import { generateIcsCalendar } from "../lib/import-export";
import { inferEventCategory } from "../lib/model";
import {
  RECRUITMENT_EVENT_TYPES,
  type EventCategory,
  type JobApplication,
  type RecruitmentEvent,
  type RecruitmentEventType,
} from "../types";
import styles from "../tracker.module.css";

interface CalendarViewProps {
  applications: JobApplication[];
  events: RecruitmentEvent[];
  copy: TrackerCopy;
  locale: Locale;
  onOpenApplication: (applicationId: string) => void;
  onAddEvent: (event: Omit<RecruitmentEvent, "id">) => void;
}

interface CalendarItem {
  id: string;
  applicationId: string;
  title: string;
  category: EventCategory;
  dateTime: string;
  completed: boolean;
  rawEvent?: RecruitmentEvent;
}

export function CalendarView({
  applications,
  events,
  copy,
  locale,
  onOpenApplication,
  onAddEvent,
}: CalendarViewProps) {
  const [mode, setMode] = useState<"month" | "agenda">("month");
  const [cursor, setCursor] = useState(() => {
    const now = new Date();
    return new Date(now.getFullYear(), now.getMonth(), 1);
  });
  const [adding, setAdding] = useState(false);
  const [newAppId, setNewAppId] = useState(applications[0]?.id ?? "");
  const [newTitle, setNewTitle] = useState("");
  const [newType, setNewType] = useState<RecruitmentEventType>("technical-interview");
  const [newDateTime, setNewDateTime] = useState("");
  const [newLocation, setNewLocation] = useState("");

  const appMap = useMemo(
    () => new Map(applications.map((a) => [a.id, a])),
    [applications]
  );

  const calendarItems = useMemo<CalendarItem[]>(() => {
    const list: CalendarItem[] = events
      .filter((e) => appMap.has(e.applicationId))
      .map((e) => ({
        id: e.id,
        applicationId: e.applicationId,
        title: e.title,
        category: e.category,
        dateTime: e.deadline || e.dateTime,
        completed: e.completed,
        rawEvent: e,
      }));

    for (const app of applications) {
      if (app.archived) continue;
      if (app.nextFollowUpDate) {
        list.push({
          id: `fu_${app.id}`,
          applicationId: app.id,
          title: copy.upcoming.followUpDue,
          category: "follow-up",
          dateTime: app.nextFollowUpDate,
          completed: false,
        });
      }
      if (app.stage === "offer" && app.offer?.expirationDate) {
        list.push({
          id: `offer_${app.id}`,
          applicationId: app.id,
          title: copy.upcoming.offerDeadline,
          category: "deadline",
          dateTime: app.offer.expirationDate,
          completed: app.offer.decision !== "pending",
        });
      }
    }

    return list.sort((a, b) => a.dateTime.localeCompare(b.dateTime));
  }, [applications, events, appMap, copy]);

  const year = cursor.getFullYear();
  const month = cursor.getMonth();
  const firstDayOfMonth = new Date(year, month, 1);
  const startWeekday = (firstDayOfMonth.getDay() + 6) % 7; // Monday = 0
  const gridStart = new Date(year, month, 1 - startWeekday);

  const cells = Array.from({ length: 42 }, (_, idx) => {
    const d = new Date(gridStart);
    d.setDate(gridStart.getDate() + idx);
    const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(
      d.getDate()
    ).padStart(2, "0")}`;
    return { date: d, key, inMonth: d.getMonth() === month };
  });

  const todayKey = (() => {
    const t = new Date();
    return `${t.getFullYear()}-${String(t.getMonth() + 1).padStart(2, "0")}-${String(
      t.getDate()
    ).padStart(2, "0")}`;
  })();

  const itemsByDay = useMemo(() => {
    const map = new Map<string, CalendarItem[]>();
    for (const item of calendarItems) {
      const d = parseLocalDate(item.dateTime);
      if (Number.isNaN(d.getTime())) continue;
      const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(
        d.getDate()
      ).padStart(2, "0")}`;
      const existing = map.get(key) ?? [];
      existing.push(item);
      map.set(key, existing);
    }
    return map;
  }, [calendarItems]);

  const monthTitle = new Intl.DateTimeFormat(locale === "id" ? "id-ID" : "en-US", {
    month: "long",
    year: "numeric",
  }).format(cursor);

  const weekdays =
    locale === "id"
      ? ["Sen", "Sel", "Rab", "Kam", "Jum", "Sab", "Min"]
      : ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];

  const handleExportAll = () => {
    const ics = generateIcsCalendar(events, appMap);
    downloadBlob(
      new Blob([ics], { type: "text/calendar;charset=utf-8" }),
      "ramupod-recruitment-events.ics"
    );
  };

  const handleExportSingle = (evt: RecruitmentEvent) => {
    const ics = generateIcsCalendar([evt], appMap);
    downloadBlob(
      new Blob([ics], { type: "text/calendar;charset=utf-8" }),
      `${evt.id}.ics`
    );
  };

  const handleCreateEvent = (e: React.FormEvent) => {
    e.preventDefault();
    const targetAppId = newAppId || applications[0]?.id;
    if (!targetAppId || !newTitle.trim() || !newDateTime) return;
    onAddEvent({
      applicationId: targetAppId,
      title: newTitle.trim(),
      type: newType,
      category: inferEventCategory(newType),
      dateTime: new Date(newDateTime).toISOString(),
      locationOrUrl: newLocation.trim() || undefined,
      completed: false,
    });
    setNewTitle("");
    setNewDateTime("");
    setNewLocation("");
    setAdding(false);
  };

  return (
    <section className={styles.calendarCard} aria-label={copy.views.calendar}>
      <div className={styles.calendarTop}>
        <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
          <button
            type="button"
            className={styles.miniBtn}
            onClick={() => setCursor(new Date(year, month - 1, 1))}
            aria-label={copy.calendar.prevMonth}
          >
            <ChevronLeft size={14} />
          </button>
          <strong style={{ fontSize: 15, minWidth: 140, textAlign: "center" }}>
            {monthTitle}
          </strong>
          <button
            type="button"
            className={styles.miniBtn}
            onClick={() => setCursor(new Date(year, month + 1, 1))}
            aria-label={copy.calendar.nextMonth}
          >
            <ChevronRight size={14} />
          </button>
          <button
            type="button"
            className={styles.miniBtn}
            onClick={() => {
              const now = new Date();
              setCursor(new Date(now.getFullYear(), now.getMonth(), 1));
            }}
          >
            {copy.calendar.today}
          </button>
        </div>

        <div style={{ display: "flex", flexWrap: "wrap", alignItems: "center", gap: 8 }}>
          <button
            type="button"
            className={`${styles.filterChip} ${mode === "month" ? styles.filterChipActive : ""}`}
            style={{ height: 32 }}
            onClick={() => setMode("month")}
          >
            {copy.calendar.monthView}
          </button>
          <button
            type="button"
            className={`${styles.filterChip} ${mode === "agenda" ? styles.filterChipActive : ""}`}
            style={{ height: 32 }}
            onClick={() => setMode("agenda")}
          >
            {copy.calendar.agendaView}
          </button>

          {applications.length > 0 && (
            <ActionButton
              size="sm"
              variant="primary"
              onClick={() => setAdding((a) => !a)}
            >
              <CalendarPlus size={14} />
              {copy.calendar.addEvent}
            </ActionButton>
          )}
          {events.length > 0 && (
            <ActionButton size="sm" variant="secondary" onClick={handleExportAll}>
              <Download size={14} />
              {copy.calendar.exportAllIcs}
            </ActionButton>
          )}
        </div>
      </div>

      {adding && applications.length > 0 && (
        <form
          onSubmit={handleCreateEvent}
          style={{
            padding: 14,
            borderRadius: 12,
            border: "1px solid var(--border-strong)",
            background: "var(--surface-inset)",
          }}
        >
          <div className={styles.formGrid}>
            <div className={styles.field}>
              <span className={styles.fieldLabel}>{copy.list.columns.company}</span>
              <CustomSelect
                ariaLabel={copy.list.columns.company}
                value={newAppId || applications[0]?.id || ""}
                onChange={setNewAppId}
                options={applications.map((a) => ({
                  value: a.id,
                  label: `${a.companyName} · ${a.jobTitle}`,
                }))}
              />
            </div>
            <TextField
              className={styles.input}
              required
              value={newTitle}
              onChange={(e) => setNewTitle(e.target.value)}
              placeholder={copy.detail.eventTitlePlaceholder}
              label={copy.detail.eventTitle}
              fieldClassName={styles.field}
            />
            <div className={styles.field}>
              <span className={styles.fieldLabel}>{copy.detail.eventType}</span>
              <CustomSelect
                ariaLabel={copy.detail.eventType}
                value={newType}
                onChange={(val) => setNewType(val as RecruitmentEventType)}
                options={RECRUITMENT_EVENT_TYPES.map((t) => ({
                  value: t,
                  label: copy.eventTypes[t],
                }))}
              />
            </div>
            <div className={styles.field}>
              <DateTimePicker
                label={copy.detail.dateTime}
                required
                value={newDateTime}
                onChange={setNewDateTime}
                locale={locale}
                variant="basic"
              />
            </div>
            <TextField
              className={styles.input}
              value={newLocation}
              onChange={(e) => setNewLocation(e.target.value)}
              placeholder="https://meet.google.com/..."
              label={copy.detail.locationOrUrl}
              fieldClassName={`${styles.field} ${styles.fieldFull}`}
            />
          </div>
          <div
            style={{ display: "flex", justifyContent: "flex-end", gap: 8, marginTop: 12 }}
          >
            <ActionButton size="sm" variant="secondary" onClick={() => setAdding(false)}>
              {copy.form.cancel}
            </ActionButton>
            <ActionButton size="sm" variant="primary" type="submit">
              {copy.calendar.addEvent}
            </ActionButton>
          </div>
        </form>
      )}

      {mode === "month" ? (
        <div className={styles.calendarGrid}>
          {weekdays.map((wd) => (
            <div key={wd} className={styles.calendarWeekday}>
              {wd}
            </div>
          ))}
          {cells.map((cell) => {
            const dayItems = itemsByDay.get(cell.key) ?? [];
            return (
              <div
                key={cell.key}
                className={`${styles.calendarCell} ${
                  !cell.inMonth ? styles.calendarCellMuted : ""
                } ${cell.key === todayKey ? styles.calendarCellToday : ""}`}
              >
                <span className={styles.calendarDayNum}>{cell.date.getDate()}</span>
                {dayItems.slice(0, 3).map((item) => {
                  const app = appMap.get(item.applicationId);
                  return (
                    <button
                      key={item.id}
                      type="button"
                      className={`${styles.calendarEventChip} ${
                        styles[`evt_${item.category}`]
                      }`}
                      style={
                        item.completed
                          ? { opacity: 0.55, textDecoration: "line-through" }
                          : undefined
                      }
                      onClick={() => onOpenApplication(item.applicationId)}
                      title={`${app?.companyName ?? ""}: ${item.title}`}
                    >
                      {app?.companyName ? `${app.companyName}: ` : ""}
                      {item.title}
                    </button>
                  );
                })}
                {dayItems.length > 3 && (
                  <span style={{ fontSize: 10, color: "var(--muted)", fontWeight: 700 }}>
                    +{dayItems.length - 3}
                  </span>
                )}
              </div>
            );
          })}
        </div>
      ) : calendarItems.length === 0 ? (
        <div className={styles.emptyState}>
          <h3 className={styles.emptyTitle}>{copy.calendar.noEvents}</h3>
          <p className={styles.emptyDesc}>{copy.calendar.noEventsDesc}</p>
        </div>
      ) : (
        <div className={styles.agendaList}>
          {calendarItems.map((item) => {
            const app = appMap.get(item.applicationId);
            const d = parseLocalDate(item.dateTime);
            const formatted = Number.isNaN(d.getTime())
              ? item.dateTime
              : new Intl.DateTimeFormat(locale === "id" ? "id-ID" : "en-US", {
                  weekday: "short",
                  month: "short",
                  day: "numeric",
                  hour: item.dateTime.includes("T") ? "2-digit" : undefined,
                  minute: item.dateTime.includes("T") ? "2-digit" : undefined,
                }).format(d);
            return (
              <div key={item.id} className={styles.agendaRow}>
                <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
                  <span
                    className={`${styles.calendarEventChip} ${styles[`evt_${item.category}`]}`}
                    style={{ width: "auto" }}
                  >
                    {formatted}
                  </span>
                  <div>
                    <button
                      type="button"
                      className={styles.attentionCompanyBtn}
                      onClick={() => onOpenApplication(item.applicationId)}
                    >
                      {app?.companyName} · {item.title}
                    </button>
                    <div className={styles.attentionMeta}>{app?.jobTitle}</div>
                  </div>
                </div>
                {item.rawEvent && (
                  <button
                    type="button"
                    className={styles.miniBtn}
                    onClick={() => handleExportSingle(item.rawEvent!)}
                  >
                    <Download size={12} />
                    .ics
                  </button>
                )}
              </div>
            );
          })}
        </div>
      )}
    </section>
  );
}
