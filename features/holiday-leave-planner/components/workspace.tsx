"use client";

import { useCallback, useMemo, useState, useSyncExternalStore } from "react";
import { useSearchParams } from "next/navigation";
import { Temporal } from "@js-temporal/polyfill";
import { CalendarRange, Settings2 } from "lucide-react";
import { ToolHeader } from "@/components/cummon/tool-header";
import { ToolFaq } from "@/components/cummon/tool-faq";
import { ActionButton } from "@/components/ui/action-button";
import { Alert } from "@/components/ui/alert";
import { CustomSelect } from "@/components/ui/custom-select";
import { ModalDialog } from "@/components/ui/modal-dialog";
import { SegmentedTabs } from "@/components/ui/segmented-tabs";
import {
  getHolidaysForDateRange,
  getSupportedCountries,
  getSubdivisions,
} from "@/lib/holidays/client";
import { parseDate } from "@/lib/holidays/date-utils";
import type { HolidayLocation } from "@/lib/holidays/types";
import { useHolidayRequest } from "@/lib/holidays/use-holiday-request";
import { trackToolUsed } from "@/lib/browser/analytics";
import { validRange, yearRange } from "../lib/planning";
import {
  DEFAULT_PREFERENCES,
  DEFAULT_PLAN_SETTINGS,
  type PlanSettings,
  readPlanner,
  writePlanner,
  type SavedPlanner,
  type Preferences,
} from "../lib/storage";
import { HolidayCalendar } from "./holiday-calendar";
import { HolidayComparison } from "./comparison";
import {
  CheckField,
  LocationFields,
  RequestError,
  Sources,
  usePlannerCopy,
} from "./shared";
import {
  MAX_LEAVE,
  VacationControls,
  VacationResults,
  type VacationSettings,
} from "./vacations";
import styles from "../styles.module.css";

const modes = ["calendar", "optimizer", "weekends", "comparison"] as const;
function subscribeToday(refresh: () => void) {
  const timer = window.setInterval(refresh, 60_000);
  document.addEventListener("visibilitychange", refresh);
  return () => {
    window.clearInterval(timer);
    document.removeEventListener("visibilitychange", refresh);
  };
}
const serverToday = () => "";
const localToday = () => Temporal.Now.plainDateISO().toString();
const initialPlanner: SavedPlanner = { preferences: DEFAULT_PREFERENCES, plans: {} };
const restore = async () => {
  try {
    return readPlanner(window.localStorage);
  } catch {
    return initialPlanner;
  }
};
export function HolidayLeaveWorkspace() {
  const { copy, format } = usePlannerCopy();
  const today = useSyncExternalStore(subscribeToday, localToday, serverToday);
  const stored = useHolidayRequest(today ? restore : null);
  const [edits, setEdits] = useState<SavedPlanner>();
  const [storageError, setStorageError] = useState(false);
  const [scheduleOpen, setScheduleOpen] = useState(false);
  const tab = useSearchParams().get("tab");
  const mode = modes.find((value) => value === tab) ?? "calendar";
  const [chosenYear, setYear] = useState<number>();
  const [additional, setAdditional] = useState<HolidayLocation[]>([]);
  const saved = edits ?? stored.data ?? initialPlanner;
  const { preferences } = saved;
  const catalog = useHolidayRequest(stored.data ? getSupportedCountries : null);
  const countries = catalog.data?.data;
  const country =
    countries?.find(({ code }) => code === preferences.countryCode) ??
    countries?.find(({ code }) => code === "ID") ??
    countries?.[0];
  const countryCode = country?.code ?? preferences.countryCode;
  const subdivisionCode =
    countryCode === preferences.countryCode ? preferences.subdivisionCode : "";
  const location = useMemo(
    () => ({ countryCode, subdivisionCode }),
    [countryCode, subdivisionCode]
  );
  const loadRegions = useCallback(() => getSubdivisions(countryCode), [countryCode]);
  const regions = useHolidayRequest(subdivisionCode ? loadRegions : null);
  const region = regions.data?.data.find(({ code }) => code === subdivisionCode)?.name;
  const name = [format.country(countryCode, country?.name), region || subdivisionCode]
    .filter(Boolean)
    .join(" · ");
  const year = country
    ? Math.min(
        country.lastYear,
        Math.max(country.firstYear, chosenYear ?? Number(today.slice(0, 4)))
      )
    : Number(today.slice(0, 4));
  const planKey = `${countryCode}|${subdivisionCode}|${year}`;
  const planSettings = saved.settings?.[planKey] ?? DEFAULT_PLAN_SETTINGS;
  const { custom, customRange, ...constraints } = planSettings;
  const annual = useMemo(() => yearRange(year), [year]);
  const selectedRange = mode === "optimizer" && custom ? (customRange ?? annual) : annual;
  const valid = Boolean(country) && validRange(selectedRange);
  const exceedsRange =
    valid &&
    parseDate(selectedRange.start).until(parseDate(selectedRange.end)).days >= 731;
  const useCalendar = Boolean(country) && valid && !exceedsRange && mode !== "comparison";
  const loadCalendar = useCallback(
    () => getHolidaysForDateRange({ ...location, ...selectedRange }),
    [location, selectedRange]
  );
  const calendar = useHolidayRequest(useCalendar ? loadCalendar : null, 100);
  const collective = preferences.collectiveLeave && Boolean(country?.collectiveLeave);
  const policy = useMemo(
    () => ({
      workingWeekdays: preferences.workingWeekdays,
      excludePublicHolidays: true,
      excludeCollectiveLeave: collective,
    }),
    [preferences.workingWeekdays, collective]
  );
  const settings = { ...constraints, balance: preferences.annualBalance ?? 12 };

  function persist(value: SavedPlanner) {
    setEdits(value);
    try {
      setStorageError(!writePlanner(window.localStorage, value));
    } catch {
      setStorageError(true);
    }
  }
  function updatePreferences(change: Partial<Preferences>) {
    persist({ ...saved, preferences: { ...preferences, ...change } });
  }
  function changeLocation(value: HolidayLocation) {
    updatePreferences({
      countryCode: value.countryCode,
      subdivisionCode: value.subdivisionCode ?? "",
    });
  }
  function saveSettings(change: Partial<PlanSettings>, balance = settings.balance) {
    persist({
      ...saved,
      preferences: { ...preferences, annualBalance: Math.min(MAX_LEAVE, balance) },
      settings: { ...saved.settings, [planKey]: { ...planSettings, ...change } },
    });
  }
  function changeSettings({ balance, ...rest }: VacationSettings) {
    saveSettings(rest, balance);
  }

  return (
    <>
      <div className={`workspace-page page-width ${styles.workspace}`}>
        <ToolHeader
          toolSlug="holiday-leave-planner"
          title="Holiday & Leave Planner"
          icon={<CalendarRange size={26} />}
        />
        <section className={styles.command}>
          <div className={styles.commandRow}>
            <div className={styles.navigation}>
              <SegmentedTabs
                value={mode}
                idPrefix="holiday-planner"
                ariaLabel={copy.modes}
                size="lg"
                options={modes.map((value) => ({ value, label: copy[value] }))}
                onChange={(value) => {
                  const url = new URL(window.location.href);
                  url.searchParams.set("tab", value);
                  window.history.pushState(null, "", url);

                  trackToolUsed("holiday-leave-planner");
                }}
              />
            </div>
            {countries && country && (
              <div className={styles.commandLocation}>
                <LocationFields
                  countries={countries}
                  location={location}
                  fieldsClassName={styles.commandFields}
                  hideLabels
                  onChange={changeLocation}
                >
                  <CustomSelect
                    variant="basic"
                    layout="stacked"
                    ariaLabel={copy.year}
                    className={styles.yearField}
                    value={String(year)}
                    options={Array.from(
                      { length: country.lastYear - country.firstYear + 1 },
                      (_, index) => {
                        const value = String(country.firstYear + index);
                        return { value, label: value };
                      }
                    )}
                    onChange={(value) => setYear(Number(value))}
                  />
                  <ActionButton
                    size="sm"
                    iconOnly
                    className={styles.scheduleTrigger}
                    aria-label={copy.workingWeek}
                    aria-haspopup="dialog"
                    tooltip={copy.workingWeek}
                    onClick={() => setScheduleOpen(true)}
                  >
                    <Settings2 size={16} aria-hidden="true" />
                  </ActionButton>
                </LocationFields>
              </div>
            )}
          </div>
        </section>
        {country && (
          <ModalDialog
            open={scheduleOpen}
            onClose={() => setScheduleOpen(false)}
            title={copy.workingWeek}
            bodyClassName={styles.settingsBody}
            maxWidth={440}
          >
            <p className={styles.small}>
              {copy.coverage
                .replace("{first}", String(country.firstYear))
                .replace("{last}", String(country.lastYear))}
            </p>
            <fieldset className={styles.fieldset}>
              <legend>{copy.weekdays}</legend>
              <div className={styles.checks}>
                {format.weekdays.map((label, index) => {
                  const weekday = index + 1;
                  const checked = preferences.workingWeekdays.includes(weekday);
                  return (
                    <CheckField
                      key={weekday}
                      label={label}
                      checked={checked}
                      disabled={checked && preferences.workingWeekdays.length === 1}
                      onChange={(value) =>
                        updatePreferences({
                          workingWeekdays: value
                            ? [...preferences.workingWeekdays, weekday]
                            : preferences.workingWeekdays.filter(
                                (day) => day !== weekday
                              ),
                        })
                      }
                    />
                  );
                })}
              </div>
              {(country.collectiveLeave || mode === "comparison") && (
                <CheckField
                  label={copy.includeLeave}
                  checked={preferences.collectiveLeave}
                  onChange={(value) => updatePreferences({ collectiveLeave: value })}
                />
              )}
            </fieldset>
          </ModalDialog>
        )}
        {storageError && <Alert variant="warning">{copy.storageError}</Alert>}
        <section
          className={styles.stack}
          role="tabpanel"
          id={`holiday-planner-panel-${mode}`}
          aria-labelledby={`holiday-planner-tab-${mode}`}
        >
          {!stored.data || catalog.loading ? (
            <div className={styles.empty} role="status">
              {copy.loading}
            </div>
          ) : catalog.error ? (
            <RequestError error={catalog.error} retry={catalog.retry} />
          ) : countries && country && mode === "comparison" ? (
            <HolidayComparison
              countries={countries}
              location={location}
              setLocation={changeLocation}
              additional={additional}
              setAdditional={setAdditional}
              defaultRange={annual}
              today={today}
              weekdays={preferences.workingWeekdays}
              collective={preferences.collectiveLeave}
            />
          ) : (
            countries &&
            country && (
              <>
                {(mode === "optimizer" || mode === "weekends") && (
                  <VacationControls
                    finder={mode === "weekends"}
                    settings={settings}
                    onChange={changeSettings}
                    custom={custom}
                    setCustom={(value) =>
                      saveSettings({ custom: value, customRange: customRange ?? annual })
                    }
                    customRange={customRange ?? annual}
                    setCustomRange={(range) => saveSettings({ customRange: range })}
                  />
                )}
                {!valid || exceedsRange ? (
                  <Alert variant="warning">
                    {exceedsRange ? copy.rangeLimit : copy.invalidRange}
                  </Alert>
                ) : calendar.loading ? (
                  <div className={styles.empty} role="status">
                    {copy.loading}
                  </div>
                ) : calendar.error ? (
                  <RequestError error={calendar.error} retry={calendar.retry} />
                ) : (
                  calendar.data &&
                  (mode === "calendar" ? (
                    <HolidayCalendar
                      key={year}
                      data={calendar.data}
                      year={year}
                      today={today}
                      policy={policy}
                      location={location}
                      locationName={name}
                      regionName={region}
                      lastYear={country.lastYear}
                    />
                  ) : (
                    <>
                      <VacationResults
                        key={mode}
                        data={calendar.data}
                        year={year}
                        range={selectedRange}
                        policy={policy}
                        settings={settings}
                        saved={saved.plans[planKey] ?? []}
                        save={(plan) =>
                          persist({
                            ...saved,
                            plans: { ...saved.plans, [planKey]: plan },
                          })
                        }
                        today={today}
                        locationName={name}
                        finder={mode === "weekends"}
                      />
                      <Sources data={[calendar.data]} />
                    </>
                  ))
                )}
              </>
            )
          )}
        </section>
      </div>
      <div className="page-width">
        <ToolFaq
          title={copy.askTitle}
          className={styles.faq}
          items={[
            { question: copy.q1, answer: copy.a1 },
            { question: copy.q2, answer: copy.a2 },
            { question: copy.q3, answer: copy.a3 },
          ]}
        />
      </div>
    </>
  );
}
