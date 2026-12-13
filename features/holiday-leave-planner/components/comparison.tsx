"use client";

import { useCallback, useMemo, useState } from "react";
import { ChevronLeft, ChevronRight, Plus, X } from "lucide-react";
import { ActionButton } from "@/components/ui/action-button";
import { Alert } from "@/components/ui/alert";
import { SegmentedTabs } from "@/components/ui/segmented-tabs";
import { StatTile } from "@/components/ui/stat-tile";
import { getHolidaysForDateRange } from "@/lib/holidays/client";
import { parseDate } from "@/lib/holidays/date-utils";
import type { HolidayCountry, HolidayLocation } from "@/lib/holidays/types";
import { useHolidayRequest } from "@/lib/holidays/use-holiday-request";
import {
  compareCalendars,
  holidaysByDate,
  validRange,
  type DateRange,
} from "../lib/planning";
import { HolidayDetails, HolidayMonth } from "./holiday-calendar";
import {
  CheckField,
  holidayMatches,
  holidayName,
  LocationFields,
  RangeFields,
  RequestError,
  Sources,
  TypeFilter,
  usePlannerCopy,
  type HolidayFilter,
} from "./shared";
import styles from "../styles.module.css";

export function HolidayComparison({
  countries,
  location,
  setLocation,
  additional,
  setAdditional,
  defaultRange,
  today,
  weekdays,
  collective,
}: {
  countries: readonly HolidayCountry[];
  location: HolidayLocation;
  setLocation: (location: HolidayLocation) => void;
  additional: HolidayLocation[];
  setAdditional: (locations: HolidayLocation[]) => void;
  defaultRange: DateRange;
  today: string;
  weekdays: readonly number[];
  collective: boolean;
}) {
  const { copy, format, locale } = usePlannerCopy();
  const [custom, setCustom] = useState(false);
  const [dates, setDates] = useState(defaultRange);
  const [view, setView] = useState<"table" | "calendar">("table");
  const [filter, setFilter] = useState<HolidayFilter>("all");
  const [month, setMonth] = useState("");
  const [selected, setSelected] = useState("");
  const range = custom ? dates : defaultRange;
  const locations = useMemo(() => {
    const others = additional.filter(
      ({ countryCode }) => countryCode !== location.countryCode
    );
    if (!others.length) {
      const fallback = ["SG", "US", "DE", ...countries.map(({ code }) => code)].find(
        (code) =>
          code !== location.countryCode &&
          countries.some((country) => country.code === code)
      );
      if (fallback) others.push({ countryCode: fallback });
    }
    return [location, ...others];
  }, [additional, countries, location]);
  const load = useCallback(
    () =>
      Promise.all(
        locations.map((entry) => getHolidaysForDateRange({ ...entry, ...range }))
      ),
    [locations, range]
  );
  const rangeIsValid = validRange(range);
  const request = useHolidayRequest(
    locations.length >= 2 && rangeIsValid ? load : null,
    100
  );
  const calendars = useMemo(
    () =>
      request.data?.map(({ holidays }) =>
        holidays.filter((holiday) => holidayMatches(holiday, filter, collective))
      ) ?? [],
    [request.data, filter, collective]
  );
  const rows = useMemo(() => compareCalendars(calendars), [calendars]);
  const indexes = useMemo(() => calendars.map(holidaysByDate), [calendars]);
  const names = locations.map(({ countryCode, subdivisionCode }) =>
    [format.country(countryCode), subdivisionCode].filter(Boolean).join(" · ")
  );
  const first = range.start.slice(0, 7);
  const last = range.end.slice(0, 7);
  const shownMonth = month >= first && month <= last ? month : first;

  function changeMonth(by: number) {
    const date = parseDate(`${shownMonth}-01`).add({ months: by });
    setMonth(date.toString().slice(0, 7));
    setSelected("");
  }

  function update(index: number, value: HolidayLocation) {
    if (index === 0) setLocation(value);
    else
      setAdditional(
        locations.slice(1).map((item, i) => (i === index - 1 ? value : item))
      );
  }

  function addCountry() {
    const code = countries.find(
      ({ code }) => !locations.some(({ countryCode }) => code === countryCode)
    )?.code;
    if (code) setAdditional([...locations.slice(1), { countryCode: code }]);
  }

  const classification = (count: number) =>
    count === locations.length
      ? copy.shared
      : count === 1
        ? copy.specific
        : copy.otherOverlap;
  return (
    <div className={styles.stack}>
      <section className={styles.panel}>
        <div className={styles.sectionHead}>
          <h2>{copy.comparison}</h2>
          <ActionButton
            size="sm"
            variant="secondary"
            onClick={addCountry}
            disabled={locations.length >= 4 || locations.length >= countries.length}
          >
            <Plus size={16} />
            {copy.addCountry}
          </ActionButton>
        </div>
        <div className={styles.compareControls}>
          {locations.map((value, index) => (
            <div className={styles.compareField} key={index}>
              <LocationFields
                location={value}
                countries={countries}
                label={`${copy.country} ${index + 1}`}
                reserved={locations
                  .filter((_, i) => i !== index)
                  .map(({ countryCode }) => countryCode)}
                onChange={(next) => update(index, next)}
              >
                {index !== 0 && locations.length > 2 && (
                  <ActionButton
                    size="sm"
                    variant="secondary"
                    aria-label={copy.removeCountry.replace("{country}", names[index])}
                    onClick={() =>
                      setAdditional(locations.slice(1).filter((_, i) => i !== index - 1))
                    }
                  >
                    <X size={16} />
                  </ActionButton>
                )}
              </LocationFields>
            </div>
          ))}
        </div>
        <div className={styles.sectionHead}>
          <CheckField
            label={copy.customRange}
            checked={custom}
            onChange={(checked) => {
              if (checked) setDates(defaultRange);
              setCustom(checked);
            }}
          />
          <TypeFilter value={filter} onChange={setFilter} />
        </div>
        {custom && <RangeFields range={dates} onChange={setDates} />}
        <p className={styles.small}>{copy.comparisonHint}</p>
      </section>
      {!rangeIsValid ? (
        <Alert variant="warning">{copy.invalidRange}</Alert>
      ) : locations.length < 2 ? (
        <div className={styles.empty} role="status">
          {copy.compareEmpty}
        </div>
      ) : request.loading ? (
        <div className={styles.empty} role="status">
          {copy.loading}
        </div>
      ) : request.error ? (
        <RequestError error={request.error} retry={request.retry} />
      ) : (
        request.data && (
          <>
            <section className={styles.panel}>
              <div className={styles.stats}>
                <StatTile
                  tone="lime"
                  label={copy.shared}
                  value={rows.filter(({ count }) => count === locations.length).length}
                />
                <StatTile
                  label={copy.specific}
                  value={rows.filter(({ count }) => count === 1).length}
                />
                {names.map((name, index) => {
                  const active = rows.filter(({ cells }) => cells[index]?.length);
                  return (
                    <StatTile
                      key={name}
                      label={name}
                      mono={false}
                      value={
                        <div className={styles.countryStat}>
                          <span>
                            {copy.countryDates.replace(
                              "{days}",
                              format.number(active.length)
                            )}
                          </span>
                          <small>
                            {copy.countryWorkdays.replace(
                              "{days}",
                              format.number(
                                active.filter(({ date }) =>
                                  weekdays.includes(parseDate(date).dayOfWeek)
                                ).length
                              )
                            )}
                          </small>
                        </div>
                      }
                    />
                  );
                })}
              </div>
              <div className={styles.sectionHead}>
                <h3>{copy.comparison}</h3>
                <SegmentedTabs
                  ariaLabel={copy.view}
                  size="sm"
                  value={view}
                  onChange={setView}
                  options={[
                    { value: "table", label: copy.tableView },
                    { value: "calendar", label: copy.calendarView },
                  ]}
                />
              </div>
              {!rows.length && (
                <div className={styles.empty} role="status">
                  {copy.noHolidays}
                </div>
              )}
              {view === "table" && !!rows.length && (
                <div
                  className={styles.tableWrap}
                  tabIndex={0}
                  role="region"
                  aria-label={copy.comparison}
                >
                  <table className={styles.matrix}>
                    <thead>
                      <tr>
                        <th scope="col">{copy.date}</th>
                        {names.map((name) => (
                          <th scope="col" key={name}>
                            {name}
                          </th>
                        ))}
                      </tr>
                    </thead>
                    <tbody>
                      {rows.map(({ date, cells, count }) => (
                        <tr key={date}>
                          <th scope="row">
                            <time dateTime={date}>{format.full(date)}</time>
                            <span
                              className={styles.classification}
                              data-shared={count === names.length || undefined}
                            >
                              {classification(count)}
                            </span>
                          </th>
                          {cells.map((events, index) => (
                            <td key={names[index]}>
                              {events.length ? (
                                events.map((event) => (
                                  <div key={event.id}>
                                    <span
                                      className={styles.typeLabel}
                                      data-kind={event.type}
                                    >
                                      {copy[event.type]}
                                    </span>
                                    <div>{holidayName(event, locale)}</div>
                                  </div>
                                ))
                              ) : (
                                <span aria-label={copy.noEvent}>–</span>
                              )}
                            </td>
                          ))}
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
              {view === "calendar" && (
                <>
                  <div className={styles.monthNav}>
                    <ActionButton
                      size="sm"
                      variant="secondary"
                      aria-label={copy.prevMonth}
                      disabled={shownMonth === first}
                      onClick={() => changeMonth(-1)}
                    >
                      <ChevronLeft size={18} />
                    </ActionButton>
                    <h3>
                      {format.month(`${shownMonth}-01`)} {shownMonth.slice(0, 4)}
                    </h3>
                    <ActionButton
                      size="sm"
                      variant="secondary"
                      aria-label={copy.nextMonth}
                      disabled={shownMonth === last}
                      onClick={() => changeMonth(1)}
                    >
                      <ChevronRight size={18} />
                    </ActionButton>
                  </div>
                  <div className={styles.compareCalendars}>
                    {names.map((name, index) => (
                      <section key={name} className={styles.compareCalendar}>
                        <h3>{name}</h3>
                        <HolidayMonth
                          month={shownMonth}
                          dates={indexes[index]}
                          weekdays={weekdays}
                          today={today}
                          selected={selected}
                          onSelect={setSelected}
                        />
                        <HolidayDetails
                          date={selected}
                          events={indexes[index].get(selected) ?? []}
                          region={locations[index].subdivisionCode}
                        />
                      </section>
                    ))}
                  </div>
                </>
              )}
            </section>
            <Sources data={request.data} />
          </>
        )
      )}
    </div>
  );
}
