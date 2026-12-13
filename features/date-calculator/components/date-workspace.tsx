"use client";

import { useMemo, useState, useSyncExternalStore } from "react";
import { Temporal } from "@js-temporal/polyfill";
import {
  ArrowLeftRight,
  CalendarDays,
  Check,
  Copy,
  RotateCcw,
  Sparkles,
} from "lucide-react";
import { ToolHeader } from "@/components/cummon/tool-header";
import { ActionButton } from "@/components/ui/action-button";
import { Alert } from "@/components/ui/alert";
import { DatePicker } from "@/components/ui/date-picker";
import { SegmentedTabs } from "@/components/ui/segmented-tabs";
import { Snackbar } from "@/components/ui/snackbar";
import { StatTile } from "@/components/ui/stat-tile";
import { TextField } from "@/components/ui/text-field";
import { useSnackbar } from "@/hooks/use-snackbar";
import { trackToolUsed } from "@/lib/browser/analytics";
import { useI18n } from "@/lib/i18n/context";
import { getHolidaysForDateRange, shiftWorkingDate } from "@/lib/holidays/client";
import { parseDate, validateDayOffset } from "@/lib/holidays/date-utils";
import { HolidayDataError } from "@/lib/holidays/types";
import {
  addWorkingDays,
  countWorkingDays,
  DEFAULT_WORKING_WEEKDAYS,
  getRangeBounds,
  type RangeOptions,
} from "@/lib/holidays/working-days";
import { shiftDate } from "../lib/date";
import { useHolidayRequest } from "@/lib/holidays/use-holiday-request";
import { DateSettings, type DateSettingsValue } from "./date-settings";
import { ExcludedDates } from "./excluded-dates";
import styles from "../styles.module.css";

const EXAMPLE_START = "2026-10-23";
const EXAMPLE_END = "2026-10-26";
const DEFAULT_DAYS = "7";
const DEFAULT_SETTINGS: DateSettingsValue = {
  workingWeekdays: DEFAULT_WORKING_WEEKDAYS,
  excludeWeekends: true,
  excludePublicHolidays: false,
  excludeCollectiveLeave: false,
  countryCode: "",
  subdivisionCode: "",
};
const SHIFT_INCLUSIVITY = { includeStart: false, includeEnd: true };

const subscribeToMonth = () => () => {};
const serverMonth = () => "";
const localMonth = () => Temporal.Now.plainDateISO().with({ day: 1 }).toString();

export function DateWorkspace() {
  const { locale, t } = useI18n();
  const copy = t.dateCalculator;
  const numberLocale = locale === "id" ? "id-ID" : "en-US";
  const [mode, setMode] = useState<"difference" | "shift">("difference");
  const [startInput, setStart] = useState<string>();
  const [endInput, setEnd] = useState<string>();
  const monthStart = useSyncExternalStore(subscribeToMonth, localMonth, serverMonth);
  const monthEnd = useMemo(() => {
    if (!monthStart) return "";
    const first = parseDate(monthStart);
    return first.with({ day: first.daysInMonth }).toString();
  }, [monthStart]);
  const start = startInput ?? monthStart;
  const end = endInput ?? monthEnd;
  const [days, setDays] = useState(DEFAULT_DAYS);
  const [settings, setSettings] = useState(DEFAULT_SETTINGS);
  const [units, setUnits] = useState<"calendar" | "business">("calendar");
  const { snackbar, showSnackbar, dismissSnackbar } = useSnackbar();
  const [copied, setCopied] = useState("");

  const difference = mode === "difference";
  const businessShift = !difference && units === "business";
  const weekdayLabels = useMemo(() => {
    const formatter = new Intl.DateTimeFormat(locale, {
      weekday: "short",
      timeZone: "UTC",
    });
    return Array.from({ length: 7 }, (_, day) =>
      formatter.format(new Date(Date.UTC(2024, 0, day + 1)))
    );
  }, [locale]);

  const prepared = useMemo(() => {
    if (!start || (difference ? !end : !days.trim())) return null;
    try {
      if (difference) {
        const { first, last } = getRangeBounds(start, end, settings);
        if (settings.countryCode && first.until(last).days >= 0) {
          const request = async () => ({
            ...(await getHolidaysForDateRange({
              countryCode: settings.countryCode,
              subdivisionCode: settings.subdivisionCode,
              start: first.toString(),
              end: last.toString(),
            })),
            date: end,
          });
          return { request };
        }
        return { date: end };
      }
      const offset = Number(days);
      validateDayOffset(offset);
      if (
        businessShift &&
        offset &&
        settings.countryCode &&
        (settings.excludePublicHolidays || settings.excludeCollectiveLeave)
      ) {
        parseDate(start);
        return {
          request: (signal: AbortSignal) =>
            shiftWorkingDate(start, offset, settings, settings, signal),
        };
      }
      return {
        date: businessShift
          ? addWorkingDays(start, offset, settings)
          : shiftDate(start, offset),
      };
    } catch (error) {
      return { error };
    }
  }, [start, end, days, difference, businessShift, settings]);

  const remote = useHolidayRequest(prepared?.request ?? null, 150);
  const cause = prepared?.error ?? remote.error;
  const message = cause instanceof Error ? cause.message : "";
  const error =
    cause instanceof HolidayDataError
      ? copy.holidayErrors[cause.code].replace("{year}", String(cause.year ?? ""))
      : cause
        ? ((copy.errors as Record<string, string>)[message] ?? copy.invalid)
        : "";
  const date = remote.data?.date ?? prepared?.date;
  const options: RangeOptions = useMemo(
    () => ({
      ...settings,
      ...(!difference && SHIFT_INCLUSIVITY),
      holidays: remote.data?.holidays,
    }),
    [settings, difference, remote.data]
  );
  const result = useMemo(
    () =>
      date && (difference || businessShift)
        ? countWorkingDays(start, date, options)
        : null,
    [date, difference, businessShift, start, options]
  );
  const format = (value: number) => value.toLocaleString(numberLocale);
  const holidayList = remote.data?.sources ?? [];
  const staleSince = remote.data?.staleSince;
  const breakdown = result
    ? ([
        [copy.calendarDaysLabel, result.days],
        [copy.businessDays, result.businessDays],
        [copy.weekendDays, result.weekendDays],
        [copy.excludedWeekends, result.excludedWeekends],
        ...(holidayList.length
          ? ([
              [copy.publicDays, result.publicHolidayDays],
              [copy.excludedPublic, result.excludedPublicHolidays],
              ...(settings.countryCode === "ID"
                ? ([
                    [copy.collectiveLeaveDays, result.collectiveLeaveDays],
                    [copy.excludedLeave, result.excludedCollectiveLeave],
                  ] as const)
                : []),
            ] as const)
          : []),
      ] as const)
    : [];
  const output = [
    ...(!difference && date ? [date] : []),
    ...breakdown.map(([label, value]) => `${label} · ${format(value)}`),
    ...holidayList.map(({ name, url }) => `${name} · ${url}`),
    ...(staleSince === undefined
      ? []
      : [
          copy.staleData.replace(
            "{date}",
            new Date(staleSince).toLocaleDateString(numberLocale)
          ),
        ]),
  ].join("\n");

  const update = (action: () => void) => {
    action();
    setCopied("");
  };

  return (
    <div className={`workspace-page page-width ${styles.scope}`}>
      <ToolHeader
        toolSlug="date-calculator"
        title="Date Calculator"
        icon={<CalendarDays size={24} />}
      />

      <div className={styles.toolbar}>
        <SegmentedTabs
          value={mode}
          onChange={(value) => update(() => setMode(value))}
          ariaLabel={copy.calculation}
          options={[
            { value: "difference", label: copy.difference },
            { value: "shift", label: copy.shift },
          ]}
        />
      </div>

      <div className={styles.splitLayout}>
        {/* Left: Date Inputs */}
        <section className={styles.panel} aria-label={copy.inputs}>
          <div className={styles.panelHeader}>
            <h2 className={styles.panelTitle}>
              <span className={`${styles.geoAccent} ${styles.accentOrange}`} />
              {mode === "difference" ? copy.compare : copy.findDate}
            </h2>
          </div>

          <DatePicker
            locale={locale}
            label={copy.start}
            min="0001-01-01"
            max="9999-12-31"
            value={start}
            onChange={(value) => update(() => setStart(value))}
          />

          {mode === "difference" ? (
            <>
              <DatePicker
                locale={locale}
                label={copy.end}
                min="0001-01-01"
                max="9999-12-31"
                value={end}
                onChange={(value) =>
                  update(() => {
                    setEnd(value);
                    if (start && value) trackToolUsed("date-calculator");
                  })
                }
              />
            </>
          ) : (
            <>
              <SegmentedTabs
                value={units}
                onChange={(value) => update(() => setUnits(value))}
                ariaLabel={copy.shiftUnits}
                options={[
                  { value: "calendar", label: copy.calendarDaysLabel },
                  { value: "business", label: copy.businessDays },
                ]}
              />
              <TextField
                variant="basic"
                mono
                type="number"
                className={styles.numberFieldClean}
                label={copy.daysToShift}
                hint={copy.negativeHint}
                min={-100000}
                max={100000}
                step={1}
                value={days}
                onWheel={(e) => e.currentTarget.blur()}
                onChange={(event) =>
                  update(() => {
                    setDays(event.target.value);
                    if (start && event.target.value) trackToolUsed("date-calculator");
                  })
                }
              />
            </>
          )}

          {(difference || businessShift) && (
            <DateSettings
              settings={settings}
              onChange={(value) => update(() => setSettings(value))}
              difference={difference}
              reverse={start > end}
              weekdayLabels={weekdayLabels}
            />
          )}

          <div className={styles.actionsRow}>
            <ActionButton
              size="sm"
              variant="secondary"
              onClick={() => {
                update(() => {
                  const date = Temporal.Now.plainDateISO().toString();
                  setStart(date);
                  if (!end) setEnd(date);
                });
                showSnackbar(copy.todayMsg, "info");
              }}
            >
              {copy.today}
            </ActionButton>

            {mode === "difference" && (
              <ActionButton
                size="sm"
                variant="secondary"
                disabled={!start && !end}
                onClick={() => {
                  update(() => {
                    setStart(end);
                    setEnd(start);
                  });
                  showSnackbar(copy.swappedMsg, "info");
                }}
              >
                <ArrowLeftRight size={14} /> {copy.swapDates}
              </ActionButton>
            )}

            <ActionButton
              size="sm"
              variant="secondary"
              onClick={() => {
                update(() => {
                  setStart(EXAMPLE_START);
                  setEnd(EXAMPLE_END);
                  setDays(DEFAULT_DAYS);
                });
                showSnackbar(copy.exampleMsg, "info");
              }}
            >
              <Sparkles size={14} /> {copy.tryExample}
            </ActionButton>

            <ActionButton
              size="sm"
              variant="secondary"
              dangerHover
              disabled={!start && !end}
              onClick={() => {
                update(() => {
                  setStart("");
                  setEnd("");
                  setDays("");
                });
                showSnackbar(copy.resetMsg, "info");
              }}
            >
              <RotateCcw size={14} /> {copy.reset}
            </ActionButton>
          </div>
        </section>

        {/* Right: Result */}
        <section className={styles.panel} aria-label={copy.resultLabel}>
          <div className={styles.panelHeader}>
            <h2 className={styles.panelTitle}>
              <span className={`${styles.geoAccent} ${styles.accentGreen}`} />
              {mode === "difference" ? copy.differenceResult : copy.shiftResult}
            </h2>

            {output && !error && (
              <ActionButton
                size="sm"
                variant="primary"
                success={copied === output}
                onClick={async () => {
                  try {
                    await navigator.clipboard.writeText(output);
                    trackToolUsed("date-calculator");
                    setCopied(output);
                    showSnackbar(copy.copied, "success");
                  } catch {
                    showSnackbar(copy.copyFailed, "error");
                  }
                }}
              >
                {copied === output ? <Check size={14} /> : <Copy size={14} />}
                <span>{copy.copy}</span>
              </ActionButton>
            )}
          </div>

          {remote.loading ? (
            <div className={styles.emptyState} role="status">
              {copy.loadingHolidays}
            </div>
          ) : error ? (
            <Alert
              variant="error"
              action={
                remote.error &&
                !(
                  cause instanceof HolidayDataError &&
                  cause.code.startsWith("unsupported")
                ) ? (
                  <ActionButton size="sm" variant="secondary" onClick={remote.retry}>
                    {copy.retry}
                  </ActionButton>
                ) : undefined
              }
            >
              {error}
            </Alert>
          ) : date ? (
            <>
              <div className={styles.heroResult} aria-live="polite">
                <div className={styles.heroValue}>
                  {difference && result
                    ? `${format(result.days)} ${copy.calendarDaysLabel}`
                    : date}
                </div>
                {difference && result && (
                  <p className={styles.heroSub}>
                    {copy.weeks
                      .replace("{weeks}", String(result.weeks))
                      .replace("{days}", String(result.remainder))}
                    {result.days < 0 ? copy.reverse : ""}
                  </p>
                )}
              </div>
              {result && (
                <>
                  <div className={styles.statsGrid}>
                    <StatTile
                      label={copy.businessDays}
                      value={format(result.businessDays)}
                      tone="mint"
                    />
                    <StatTile
                      label={difference ? copy.weekendDays : copy.calendarDaysLabel}
                      value={format(difference ? result.weekendDays : result.days)}
                      tone="lilac"
                    />
                  </div>
                  {(businessShift ||
                    !!holidayList.length ||
                    !settings.excludeWeekends) && (
                    <dl className={styles.breakdown}>
                      {breakdown.slice(difference ? 3 : 2).map(([label, value]) => (
                        <div key={label}>
                          <dt>{label}</dt>
                          <dd>{format(value)}</dd>
                        </div>
                      ))}
                    </dl>
                  )}
                  <ExcludedDates
                    start={start}
                    end={date}
                    options={options}
                    weekdayLabels={weekdayLabels}
                    total={Math.abs(
                      result.excludedWeekends +
                        result.excludedPublicHolidays +
                        result.excludedCollectiveLeave
                    )}
                  />
                </>
              )}
              {staleSince !== undefined && (
                <Alert size="sm" variant="warning">
                  {copy.staleData.replace(
                    "{date}",
                    new Date(staleSince).toLocaleDateString(numberLocale)
                  )}
                </Alert>
              )}
              {holidayList.length > 0 && (
                <div className={styles.sources}>
                  {holidayList.map(({ url, name }) => (
                    <a key={url} href={url} target="_blank" rel="noreferrer">
                      {name}
                    </a>
                  ))}
                  {holidayList.some(({ kind }) => kind === "rules") && (
                    <p className={styles.hintText}>{copy.ruleBased}</p>
                  )}
                </div>
              )}
            </>
          ) : (
            <div className={styles.emptyState}>
              {difference ? copy.emptyDifference : copy.emptyShift}
            </div>
          )}

          <div className={styles.resultFooter}>
            <p className={styles.hintText}>
              {difference
                ? copy.calendarHint
                : businessShift
                  ? copy.businessShiftHint
                  : copy.calendarShiftHint}
            </p>
          </div>
        </section>
      </div>

      <Snackbar snackbar={snackbar} onDismiss={dismissSnackbar} />
    </div>
  );
}
