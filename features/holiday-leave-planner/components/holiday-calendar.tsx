"use client";

import { useCallback, useId, useMemo, useRef, useState } from "react";
import {
  CalendarDays,
  ChevronLeft,
  ChevronRight,
  Copy,
  Download,
  Printer,
} from "lucide-react";
import { ActionButton } from "@/components/ui/action-button";
import { Alert } from "@/components/ui/alert";
import { SegmentedTabs } from "@/components/ui/segmented-tabs";
import { StatTile } from "@/components/ui/stat-tile";
import { downloadBlob } from "@/lib/browser/download";
import { getHolidaysForDateRange } from "@/lib/holidays/client";
import { parseDate } from "@/lib/holidays/date-utils";
import type { Holiday, HolidayLocation, HolidayType } from "@/lib/holidays/types";
import { useHolidayRequest } from "@/lib/holidays/use-holiday-request";
import {
  countWorkingDays,
  DEFAULT_WORKING_WEEKDAYS,
  type WorkingDayOptions,
} from "@/lib/holidays/working-days";
import { exportCalendar } from "../lib/calendar-export";
import {
  generateCandidates,
  holidaysByDate,
  isPublic,
  planningDays,
  yearRange,
} from "../lib/planning";
import {
  holidayMatches,
  holidayName,
  imageSource,
  ShareImageAction,
  Sources,
  TypeFilter,
  usePlannerCopy,
  type CalendarData,
  type HolidayFilter,
} from "./shared";
import styles from "../styles.module.css";

const months = Array.from({ length: 12 }, (_, index) => index + 1);
const types = ["public", "regional", "collective-leave", "observance", "other"] as const;
const typeCodes = {
  public: "publicCode",
  regional: "regionalCode",
  "collective-leave": "collectiveCode",
  observance: "observanceCode",
  other: "otherCode",
} as const;
const monthId = (year: number, month: number) =>
  `${year}-${String(month).padStart(2, "0")}`;

function HolidayMarks({
  events,
  weekend = false,
}: {
  events: readonly Holiday[];
  weekend?: boolean;
}) {
  const { copy } = usePlannerCopy();
  return (
    <span className={styles.marks} aria-hidden="true">
      {weekend && (
        <span className={styles.mark} data-kind="weekend" title={copy.weekend}>
          {copy.weekendCode}
        </span>
      )}
      {[...new Set(events.map(({ type }) => type))].map((type) => (
        <span key={type} className={styles.mark} data-kind={type} title={copy[type]}>
          {copy[typeCodes[type]]}
        </span>
      ))}
    </span>
  );
}

export function HolidayMonth({
  month,
  dates,
  weekdays,
  today,
  selected,
  onSelect,
}: {
  month: string;
  dates: ReadonlyMap<string, Holiday[]>;
  weekdays: readonly number[];
  today: string;
  selected: string;
  onSelect: (value: string) => void;
}) {
  const { copy, format, locale } = usePlannerCopy();
  const id = useId();
  const ref = useRef<HTMLDivElement>(null);
  const first = parseDate(`${month}-01`);
  const days = Array.from({ length: first.daysInMonth }, (_, index) =>
    first.add({ days: index })
  );
  const active = selected.startsWith(month)
    ? selected
    : (days.find((date) => dates.has(date.toString()))?.toString() ?? first.toString());
  return (
    <div
      className={styles.calendar}
      ref={ref}
      aria-label={format.month(first.toString())}
    >
      {format.weekdays.map((label, index) => (
        <span key={index} className={styles.weekdayHeading}>
          {label}
        </span>
      ))}
      {Array.from({ length: first.dayOfWeek - 1 }, (_, index) => (
        <span key={`empty-${index}`} aria-hidden="true" />
      ))}
      {days.map((day) => {
        const date = day.toString();
        const events = dates.get(date) ?? [];
        const weekend = !weekdays.includes(day.dayOfWeek);
        const labels = [
          format.full(date),
          date === today ? copy.today : "",
          weekend ? copy.weekend : "",
          ...events.map((event) => `${copy[event.type]} · ${holidayName(event, locale)}`),
        ].filter(Boolean);
        return (
          <button
            key={date}
            id={`${id}-${day.day}`}
            type="button"
            className={styles.day}
            tabIndex={active === date ? 0 : -1}
            aria-label={labels.join(", ")}
            aria-pressed={selected === date}
            aria-current={date === today ? "date" : undefined}
            data-weekend={weekend || undefined}
            data-holiday={events.length > 0 || undefined}
            onClick={() => onSelect(date)}
            onFocus={() => onSelect(date)}
            onKeyDown={(event) => {
              const offset = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -7, ArrowDown: 7 }[
                event.key
              ];
              if (offset === undefined && event.key !== "Home" && event.key !== "End")
                return;
              event.preventDefault();
              const next =
                event.key === "Home"
                  ? 1
                  : event.key === "End"
                    ? first.daysInMonth
                    : Math.min(first.daysInMonth, Math.max(1, day.day + (offset ?? 0)));
              ref.current?.querySelector<HTMLElement>(`[id="${id}-${next}"]`)?.focus();
            }}
          >
            <span>{day.day}</span>
            <HolidayMarks events={events} weekend={weekend} />
          </button>
        );
      })}
    </div>
  );
}

export function HolidayDetails({
  date,
  events,
  region,
}: {
  date: string;
  events: readonly Holiday[];
  region?: string;
}) {
  const { copy, format, locale } = usePlannerCopy();
  return (
    <aside className={styles.dayDetails} aria-label={copy.dayDetails}>
      <h3>{date ? format.full(date) : copy.dayDetails}</h3>
      {!events.length ? (
        <p className={styles.small}>{date ? copy.noEvent : copy.selectDate}</p>
      ) : (
        <ul>
          {events.map((event) => (
            <li key={event.id}>
              <span className={styles.typeLabel} data-kind={event.type}>
                {copy[event.type]}
              </span>
              <strong>{holidayName(event, locale)}</strong>
              {event.localName && event.localName !== event.name && (
                <span>
                  {locale === "id"
                    ? event.name
                    : `${copy.localName} · ${event.localName}`}
                </span>
              )}
              <span>
                {event.nationwide
                  ? copy.nationwide
                  : region || event.subdivisionCodes?.join(", ")}
              </span>
              <a href={event.source} target="_blank" rel="noreferrer">
                {copy.source}
              </a>
            </li>
          ))}
        </ul>
      )}
    </aside>
  );
}

function Legend({ included }: { included: readonly HolidayType[] }) {
  const { copy } = usePlannerCopy();
  return (
    <ul className={styles.legend} aria-label={copy.holidayMarks}>
      <li>
        <span className={styles.mark} data-kind="weekend">
          {copy.weekendCode}
        </span>
        {copy.weekend}
      </li>
      {included.map((type) => (
        <li key={type}>
          <span className={styles.mark} data-kind={type}>
            {copy[typeCodes[type]]}
          </span>
          {copy[type]}
        </li>
      ))}
    </ul>
  );
}

export function HolidayCalendar({
  data,
  year,
  today,
  policy,
  location,
  regionName,
  locationName,
  lastYear,
}: {
  data: CalendarData;
  year: number;
  today: string;
  policy: WorkingDayOptions;
  location: HolidayLocation;
  regionName?: string;
  locationName: string;
  lastYear: number;
}) {
  const { copy, locale, format } = usePlannerCopy();
  const [month, setMonth] = useState(() =>
    Number(today.slice(0, 4)) === year ? Number(today.slice(5, 7)) : 1
  );
  const [selected, setSelected] = useState("");
  const [view, setView] = useState<"grid" | "list">("grid");
  const [filter, setFilter] = useState<HolidayFilter>("all");
  const [notice, setNotice] = useState<"copied" | "error">();
  const key = monthId(year, month);
  const weekdays = policy.workingWeekdays ?? DEFAULT_WORKING_WEEKDAYS;
  const range = useMemo(() => yearRange(year), [year]);
  const visible = useMemo(
    () =>
      data.holidays.filter((event) =>
        holidayMatches(event, filter, Boolean(policy.excludeCollectiveLeave))
      ),
    [data, filter, policy.excludeCollectiveLeave]
  );
  const dates = useMemo(() => holidaysByDate(visible), [visible]);
  const annual = useMemo(() => {
    const totals = countWorkingDays(range.start, range.end, {
      ...policy,
      holidays: data.holidays,
      includeStart: true,
      includeEnd: true,
    });
    const publicWorkdays = new Set(
      data.holidays
        .filter(
          (event) => isPublic(event) && weekdays.includes(parseDate(event.date).dayOfWeek)
        )
        .map(({ date }) => date)
    ).size;
    const days = planningDays(range, { ...policy, holidays: data.holidays });
    const longWeekends = generateCandidates(days, {
      maxLeave: 0,
      minimumDays: 3,
      crossMonth: true,
      crossYear: false,
      blackouts: [],
    });
    return {
      totals,
      publicWorkdays,
      longWeekends: longWeekends.filter((vacation) => days[vacation.start].date >= today)
        .length,
    };
  }, [data, policy, range, today, weekdays]);
  const nextInYear = data.holidays.find(
    (event) => event.date >= today && isPublic(event)
  );
  const nextYear = useCallback(
    () => getHolidaysForDateRange({ ...location, ...yearRange(year + 1) }),
    [location, year]
  );
  const following = useHolidayRequest(
    !nextInYear && Number(today.slice(0, 4)) === year && year < lastYear ? nextYear : null
  );
  const next = nextInYear ?? following.data?.holidays.find(isPublic);
  const countdown = next ? parseDate(today).until(parseDate(next.date)).days : 0;
  const monthly = months.map((value) => {
    const id = monthId(year, value);
    const events = visible.filter(({ date }) => date.startsWith(id));
    return {
      value,
      id,
      events,
      days: new Set(events.map(({ date }) => date)).size,
      label: format.month(`${id}-01`),
    };
  });
  const stats = [
    [copy.uniquePublic, annual.totals.publicHolidayDays],
    [copy.onWorkdays, annual.publicWorkdays],
    [copy.onWeekends, annual.totals.publicHolidayDays - annual.publicWorkdays],
    [
      copy.collectiveDays,
      policy.excludeCollectiveLeave ? annual.totals.collectiveLeaveDays : 0,
    ],
    [copy.upcomingWeekends, annual.longWeekends],
  ] as const;
  const filename = `ramupod-holidays-${location.countryCode.toLowerCase()}-${year}`;
  const exportTitle = `${copy.annualOverview} · ${locationName} · ${year}`;

  function ics() {
    const events = visible.map((holiday) => ({
      id: `${location.countryCode}-${holiday.id}`,
      title: holidayName(holiday, locale),
      start: holiday.date,
      end: holiday.date,
      description: `${copy[holiday.type]} · ${holiday.source}`,
    }));
    downloadBlob(
      new Blob([exportCalendar(events, exportTitle)], {
        type: "text/calendar;charset=utf-8",
      }),
      `${filename}.ics`
    );
  }

  async function copyList() {
    try {
      await navigator.clipboard.writeText(
        visible
          .map(
            (holiday) =>
              `${holiday.date} · ${holidayName(holiday, locale)} · ${copy[holiday.type]} · ${holiday.source}`
          )
          .join("\n")
      );
      setNotice("copied");
    } catch {
      setNotice("error");
    }
  }

  function chooseMonth(value: number) {
    setMonth(value);
    setSelected("");
  }

  return (
    <div className={styles.stack}>
      <div className={styles.calendarTop}>
        <section className={styles.nextHoliday} aria-label={copy.nextHoliday}>
          <div className={styles.iconDiamond}>
            <CalendarDays size={22} aria-hidden="true" />
          </div>
          <div>
            <p className={styles.kicker}>{copy.nextHoliday}</p>
            {next ? (
              <>
                <h2>{holidayName(next, locale)}</h2>
                <p>
                  {format.full(next.date)} ·{" "}
                  {countdown === 0
                    ? copy.today
                    : copy.countdown.replace("{days}", format.number(countdown))}
                </p>
              </>
            ) : (
              <p role="status">
                {following.loading
                  ? copy.loading
                  : following.error
                    ? copy.dataError
                    : copy.noUpcoming}
              </p>
            )}
          </div>
        </section>
        <div className={styles.stats}>
          {stats.map(([label, value], index) => (
            <StatTile
              label={label}
              tone={index === 0 ? "lime" : "default"}
              value={
                <strong className={styles.metricValue}>{format.number(value)}</strong>
              }
              key={label}
            />
          ))}
        </div>
      </div>
      <section className={styles.panel}>
        <div className={styles.sectionHead}>
          <h2>
            {copy.overview} <span className={styles.year}>{year}</span>
          </h2>
          <TypeFilter value={filter} onChange={setFilter} />
        </div>
        <div className={styles.monthGrid}>
          {monthly.map(({ value, label, days }) => (
            <button
              type="button"
              className={styles.monthTile}
              aria-label={`${label} · ${days}`}
              aria-pressed={value === month}
              key={value}
              onClick={() => {
                chooseMonth(value);
                setView("grid");
              }}
            >
              <span>{label}</span>
              <strong>{format.number(days)}</strong>
            </button>
          ))}
        </div>
        <div className={styles.sectionHead}>
          <div className={styles.monthNav}>
            <ActionButton
              variant="secondary"
              size="sm"
              aria-label={copy.prevMonth}
              disabled={month === 1}
              onClick={() => chooseMonth(month - 1)}
            >
              <ChevronLeft size={18} />
            </ActionButton>
            <h3>
              {format.month(`${key}-01`)} {year}
            </h3>
            <ActionButton
              variant="secondary"
              size="sm"
              aria-label={copy.nextMonth}
              disabled={month === 12}
              onClick={() => chooseMonth(month + 1)}
            >
              <ChevronRight size={18} />
            </ActionButton>
          </div>
          <SegmentedTabs
            value={view}
            onChange={setView}
            ariaLabel={copy.view}
            size="sm"
            options={[
              { value: "grid", label: copy.calendarView },
              { value: "list", label: copy.listView },
            ]}
          />
        </div>
        {view === "grid" ? (
          <div className={styles.calendarBody}>
            <div>
              <HolidayMonth
                month={key}
                dates={dates}
                weekdays={weekdays}
                today={today}
                selected={selected}
                onSelect={setSelected}
              />
              <Legend
                included={types.filter((type) =>
                  visible.some((event) => event.type === type)
                )}
              />
            </div>
            <HolidayDetails
              date={selected}
              events={dates.get(selected) ?? []}
              region={regionName}
            />
          </div>
        ) : (
          <div className={styles.calendarBody}>
            <div className={styles.eventList}>
              {!visible.length && <p role="status">{copy.noHolidays}</p>}
              {[...dates].map(([date, events]) => (
                <button
                  key={date}
                  className={styles.eventRow}
                  type="button"
                  aria-pressed={date === selected}
                  onClick={() => setSelected(date)}
                >
                  <time dateTime={date}>{format.short(date)}</time>
                  <span>
                    {events.map((event) => holidayName(event, locale)).join(" · ")}
                  </span>
                  <HolidayMarks events={events} />
                </button>
              ))}
            </div>
            <HolidayDetails
              date={selected}
              events={dates.get(selected) ?? []}
              region={regionName}
            />
          </div>
        )}
        <div className={styles.exportBar}>
          <div className={styles.exportActions}>
            <ActionButton
              size="sm"
              variant="primary"
              className={styles.exportButton}
              disabled={!visible.length}
              onClick={ics}
            >
              <Download size={16} aria-hidden="true" />
              {copy.downloadIcs}
            </ActionButton>
            <ActionButton
              size="sm"
              variant="secondary"
              className={styles.exportButton}
              disabled={!visible.length}
              onClick={copyList}
            >
              <Copy size={16} aria-hidden="true" />
              {copy.copyList}
            </ActionButton>
            <ActionButton
              size="sm"
              variant="secondary"
              className={styles.exportButton}
              onClick={() => window.print()}
            >
              <Printer size={16} aria-hidden="true" />
              {copy.print}
            </ActionButton>
          </div>
          <ShareImageAction
            filename={filename}
            summary={{
              title: copy.annualOverview,
              location: `${locationName} · ${year}`,
              value: format.number(dates.size),
              caption:
                filter === "all"
                  ? copy.countryDates.replace("{days}", format.number(dates.size))
                  : copy[filter],
              rows: monthly.map(({ label, events }) => ({
                title: label,
                value: copy.monthlyCounts
                  .replace(
                    "{public}",
                    String(new Set(events.filter(isPublic).map(({ date }) => date)).size)
                  )
                  .replace(
                    "{leave}",
                    String(
                      new Set(
                        events
                          .filter(({ type }) => type === "collective-leave")
                          .map(({ date }) => date)
                      ).size
                    )
                  ),
              })),
              legend: {
                public: copy.public,
                "collective-leave": copy["collective-leave"],
              },
              source: imageSource(data, copy.stale),
            }}
          />
        </div>
        {notice && (
          <Alert size="sm" variant={notice === "copied" ? "success" : "error"}>
            <span role="status">
              {notice === "copied" ? copy.copySuccess : copy.copyError}
            </span>
          </Alert>
        )}
      </section>
      <Sources data={following.data ? [data, following.data] : [data]} />
      <section className={styles.printArea}>
        <h1>{exportTitle}</h1>
        <p>{imageSource(data, copy.stale)}</p>
        <div className={styles.printMonths}>
          {monthly.map(({ value, label, events }) => (
            <section key={value}>
              <h2>{label}</h2>
              {events.length ? (
                <ul>
                  {events.map((event) => (
                    <li key={event.id}>
                      <time>{format.short(event.date)}</time> ·{" "}
                      {holidayName(event, locale)} · {copy[event.type]}
                    </li>
                  ))}
                </ul>
              ) : (
                <p>{copy.noHolidays}</p>
              )}
            </section>
          ))}
        </div>
      </section>
    </div>
  );
}
