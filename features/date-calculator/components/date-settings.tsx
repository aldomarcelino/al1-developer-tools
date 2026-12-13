import { Accordion } from "@/components/ui/accordion";
import { ActionButton } from "@/components/ui/action-button";
import { Alert } from "@/components/ui/alert";
import { Checkbox } from "@/components/ui/checkbox";
import { SearchableSelect } from "@/components/ui/searchable-select";
import { getSubdivisions, getSupportedCountries } from "@/lib/holidays/client";
import { type RangeOptions } from "@/lib/holidays/working-days";
import { useI18n } from "@/lib/i18n/context";
import { useCallback, useState } from "react";
import { useHolidayRequest } from "@/lib/holidays/use-holiday-request";
import styles from "../styles.module.css";

type Settings = Required<
  Pick<
    RangeOptions,
    | "workingWeekdays"
    | "excludeWeekends"
    | "excludePublicHolidays"
    | "excludeCollectiveLeave"
  >
> &
  Pick<RangeOptions, "includeStart" | "includeEnd"> & {
    countryCode: string;
    subdivisionCode: string;
  };

export type DateSettingsValue = Settings;

export function DateSettings({
  settings,
  onChange,
  difference,
  reverse,
  weekdayLabels,
}: {
  settings: Settings;
  onChange: (value: Settings) => void;
  difference: boolean;
  reverse: boolean;
  weekdayLabels: string[];
}) {
  const {
    locale,
    t: { dateCalculator: copy },
  } = useI18n();
  const [hasOpened, setHasOpened] = useState(false);
  const countries = useHolidayRequest(hasOpened ? getSupportedCountries : null);
  const countryCode = settings.countryCode;
  const loadSubdivisions = useCallback(() => getSubdivisions(countryCode), [countryCode]);
  const regions = useHolidayRequest(
    hasOpened && countryCode && countryCode !== "ID" ? loadSubdivisions : null
  );
  const catalog = countries.data?.data;
  const country = catalog?.find(({ code }) => code === countryCode);
  const countryNames = new Intl.DisplayNames(locale, {
    type: "region",
    fallback: "none",
  });
  const countryOptions = (catalog ?? [])
    .map(({ code, name }) => ({
      value: code,
      label: countryNames.of(code) ?? name,
      keywords: [code, name],
    }))
    .sort((a, b) => a.label.localeCompare(b.label, locale));

  function set<K extends keyof Settings>(key: K, value: Settings[K]) {
    onChange({ ...settings, [key]: value });
  }

  const checkbox = (
    label: string,
    checked: boolean,
    onCheck: (checked: boolean) => void,
    disabled = false
  ) => (
    <label className={styles.checkboxLabel}>
      <Checkbox
        checked={checked}
        onChange={(event) => onCheck(event.target.checked)}
        disabled={disabled}
      />
      <span>{label}</span>
    </label>
  );

  return (
    <Accordion
      variant="inline"
      className={styles.accordion}
      title={<span className={styles.accordionTitle}>{copy.workingSettings}</span>}
      onToggle={(event) => {
        if (event.currentTarget.open) setHasOpened(true);
      }}
    >
      <div className={styles.settings}>
        {difference && (
          <div className={styles.checkboxes}>
            {checkbox(copy.includeStart, settings.includeStart ?? reverse, (checked) =>
              set("includeStart", checked)
            )}
            {checkbox(copy.includeEnd, settings.includeEnd ?? !reverse, (checked) =>
              set("includeEnd", checked)
            )}
          </div>
        )}
        {checkbox(copy.excludeWeekends, settings.excludeWeekends, (checked) =>
          set("excludeWeekends", checked)
        )}
        <fieldset className={styles.weekdays}>
          <legend>{copy.workingWeekdays}</legend>
          <div className={styles.checkboxes}>
            {weekdayLabels.map((label, index) => {
              const day = index + 1;
              const checked = settings.workingWeekdays.includes(day);
              return (
                <label className={styles.checkboxLabel} key={day}>
                  <Checkbox
                    checked={checked}
                    onChange={(event) =>
                      set(
                        "workingWeekdays",
                        event.target.checked
                          ? [...settings.workingWeekdays, day]
                          : settings.workingWeekdays.filter((weekday) => weekday !== day)
                      )
                    }
                    disabled={checked && settings.workingWeekdays.length === 1}
                  />
                  <span>{label}</span>
                </label>
              );
            })}
          </div>
        </fieldset>
        <div className={styles.selectField}>
          <span className={styles.selectLabel}>{copy.holidayCountry}</span>
          <SearchableSelect
            value={countryCode}
            variant="basic"
            ariaLabel={copy.holidayCountry}
            placeholder={copy.selectCountry}
            searchLabel={copy.searchCountry}
            searchPlaceholder={copy.searchCountry}
            emptyMessage={copy.noLocationsFound}
            options={
              countryCode
                ? [{ value: "", label: copy.noCalendar }, ...countryOptions]
                : countryOptions
            }
            disabled={!catalog}
            onChange={(value) =>
              onChange({
                ...settings,
                countryCode: value,
                subdivisionCode: "",
                excludePublicHolidays: Boolean(value),
                excludeCollectiveLeave: false,
              })
            }
          />
        </div>
        {regions.data?.data.length ? (
          <div className={styles.selectField}>
            <span className={styles.selectLabel}>{copy.subdivision}</span>
            <SearchableSelect
              value={settings.subdivisionCode}
              variant="basic"
              ariaLabel={copy.subdivision}
              searchLabel={copy.searchSubdivision}
              searchPlaceholder={copy.searchSubdivision}
              emptyMessage={copy.noLocationsFound}
              options={[
                { value: "", label: copy.nationwide },
                ...regions.data.data.map(({ code, name }) => ({
                  value: code,
                  label: name,
                  keywords: [code],
                })),
              ]}
              onChange={(value) => set("subdivisionCode", value)}
            />
          </div>
        ) : null}
        {(countries.loading || regions.loading) && (
          <p role="status" className={styles.hintText}>
            {copy.loadingLocations}
          </p>
        )}
        {countries.error || regions.error ? (
          <Alert
            variant="error"
            size="sm"
            action={
              <ActionButton
                size="sm"
                variant="secondary"
                onClick={countries.error ? countries.retry : regions.retry}
              >
                {copy.retry}
              </ActionButton>
            }
          >
            {copy.locationError}
          </Alert>
        ) : null}
        {(countries.data?.freshness === "stale" ||
          regions.data?.freshness === "stale") && (
          <Alert size="sm" variant="warning">
            {copy.staleLocations}
          </Alert>
        )}
        {countryCode &&
          checkbox(copy.excludePublic, settings.excludePublicHolidays, (checked) =>
            set("excludePublicHolidays", checked)
          )}
        {country?.collectiveLeave &&
          checkbox(copy.excludeLeave, settings.excludeCollectiveLeave, (checked) =>
            set("excludeCollectiveLeave", checked)
          )}
        {country && (
          <p className={styles.hintText}>
            {copy.coverage
              .replace("{first}", String(country.firstYear))
              .replace("{last}", String(country.lastYear))}
          </p>
        )}
      </div>
    </Accordion>
  );
}
