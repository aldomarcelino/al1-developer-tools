"use client";

import { useCallback, useMemo, useState, type ReactNode } from "react";
import { Download } from "lucide-react";
import { ActionButton } from "@/components/ui/action-button";
import { Alert } from "@/components/ui/alert";
import { Checkbox } from "@/components/ui/checkbox";
import { CustomSelect } from "@/components/ui/custom-select";
import { DatePicker } from "@/components/ui/date-picker";
import { SearchableSelect } from "@/components/ui/searchable-select";
import { downloadBlob } from "@/lib/browser/download";
import { getHolidaysForDateRange, getSubdivisions } from "@/lib/holidays/client";
import {
  HolidayDataError,
  type Holiday,
  type HolidayCountry,
  type HolidayLocation,
  type HolidayType,
} from "@/lib/holidays/types";
import { useHolidayRequest } from "@/lib/holidays/use-holiday-request";
import { useI18n } from "@/lib/i18n/context";
import { isPublic, type DateRange } from "../lib/planning";
import type { ImageFormat, ImageSummary } from "../lib/share-image";
import styles from "../styles.module.css";

export type CalendarData = Awaited<ReturnType<typeof getHolidaysForDateRange>>;
export type HolidayFilter = "all" | HolidayType;

export function usePlannerCopy() {
  const { locale, t } = useI18n();
  const copy = t.holidayLeavePlanner;
  const format = useMemo(() => {
    const short = new Intl.DateTimeFormat(locale, {
      month: "short",
      day: "numeric",
      timeZone: "UTC",
    });
    const full = new Intl.DateTimeFormat(locale, { dateStyle: "full", timeZone: "UTC" });
    const month = new Intl.DateTimeFormat(locale, { month: "long", timeZone: "UTC" });
    const weekday = new Intl.DateTimeFormat(locale, {
      weekday: "short",
      timeZone: "UTC",
    });
    const region = new Intl.DisplayNames(locale, { type: "region", fallback: "none" });
    const date = (value: string) => new Date(`${value}T12:00:00Z`);
    return {
      short: (value: string) => short.format(date(value)),
      full: (value: string) => full.format(date(value)),
      month: (value: string) => month.format(date(value)),
      weekdays: Array.from({ length: 7 }, (_, day) =>
        weekday.format(Date.UTC(2024, 0, day + 1))
      ),
      country: (code: string, fallback = code) => region.of(code) ?? fallback,
      range: ({ start, end }: DateRange) => short.formatRange(date(start), date(end)),
      number: new Intl.NumberFormat(locale, { maximumFractionDigits: 1 }).format,
    };
  }, [locale]);
  return { locale, copy, format };
}

export function CheckField({
  label,
  checked,
  onChange,
  disabled = false,
}: {
  label: string;
  checked: boolean;
  onChange: (checked: boolean) => void;
  disabled?: boolean;
}) {
  return (
    <label className={styles.check}>
      <Checkbox
        checked={checked}
        disabled={disabled}
        onChange={(event) => onChange(event.target.checked)}
      />
      {label}
    </label>
  );
}

export function RangeFields({
  range,
  onChange,
  blackout = false,
}: {
  range: DateRange;
  onChange: (range: DateRange) => void;
  blackout?: boolean;
}) {
  const { locale, copy } = usePlannerCopy();
  return (
    <div className={styles.fields}>
      <DatePicker
        locale={locale}
        label={blackout ? copy.blackoutStart : copy.start}
        value={range.start}
        onChange={(start) => onChange({ ...range, start })}
      />
      <DatePicker
        locale={locale}
        label={blackout ? copy.blackoutEnd : copy.end}
        value={range.end}
        onChange={(end) => onChange({ ...range, end })}
      />
    </div>
  );
}

export function LocationFields({
  location,
  countries,
  onChange,
  reserved = [],
  label,
  fieldsClassName = "",
  hideLabels = false,
  children,
  disabled = false,
}: {
  location: HolidayLocation;
  countries: readonly HolidayCountry[];
  onChange: (location: HolidayLocation) => void;
  reserved?: readonly string[];
  label?: string;
  fieldsClassName?: string;
  hideLabels?: boolean;
  children?: ReactNode;
  disabled?: boolean;
}) {
  const { copy, format, locale } = usePlannerCopy();
  const { countryCode, subdivisionCode } = location;
  const countryLabel = label ?? copy.country;
  const load = useCallback(() => getSubdivisions(countryCode), [countryCode]);
  const regions = useHolidayRequest(countryCode && countryCode !== "ID" ? load : null);
  const choices = useMemo(
    () =>
      countries
        .map(({ code, name }) => ({
          value: code,
          label: format.country(code, name),
          keywords: [code, name],
        }))
        .sort((a, b) => a.label.localeCompare(b.label, locale)),
    [countries, format, locale]
  );

  return (
    <>
      <div className={fieldsClassName || styles.fields}>
        <SearchableSelect
          className={styles.field}
          value={countryCode}
          ariaLabel={countryLabel}
          label={hideLabels ? undefined : countryLabel}
          searchLabel={copy.searchCountry}
          searchPlaceholder={copy.searchCountry}
          disabled={disabled}
          options={choices.filter(({ value }) => !reserved.includes(value))}
          onChange={(value) => onChange({ countryCode: value, subdivisionCode: "" })}
        />
        {!!regions.data?.data.length && (
          <SearchableSelect
            className={styles.field}
            value={subdivisionCode ?? ""}
            ariaLabel={copy.region}
            label={hideLabels ? undefined : copy.region}
            searchLabel={copy.searchRegion}
            searchPlaceholder={copy.searchRegion}
            options={[
              { value: "", label: copy.nationwide },
              ...regions.data.data.map(({ code, name }) => ({
                value: code,
                label: name,
                keywords: [code],
              })),
            ]}
            onChange={(value) => onChange({ countryCode, subdivisionCode: value })}
          />
        )}
        {children}
      </div>
      {regions.loading && (
        <p className={styles.small} role="status">
          {copy.loading}
        </p>
      )}
      {!!regions.error && <RequestError error={regions.error} retry={regions.retry} />}
    </>
  );
}

export function holidayMatches(
  holiday: Holiday,
  filter: HolidayFilter,
  collective: boolean
) {
  if (!collective && holiday.type === "collective-leave") return false;
  if (filter === "public") return isPublic(holiday);
  return filter === "all" || holiday.type === filter;
}

export function TypeFilter({
  value,
  onChange,
}: {
  value: HolidayFilter;
  onChange: (value: HolidayFilter) => void;
}) {
  const { copy } = usePlannerCopy();
  const filters = [
    "all",
    "public",
    "regional",
    "collective-leave",
    "observance",
    "other",
  ] as const;
  return (
    <CustomSelect
      label={copy.holidayType}
      layout="stacked"
      variant="basic"
      value={value}
      options={filters.map((filter) => ({
        value: filter,
        label: filter === "all" ? copy.allTypes : copy[filter],
      }))}
      onChange={(filter) => onChange(filter as HolidayFilter)}
    />
  );
}

export function RequestError({ error, retry }: { error: unknown; retry: () => void }) {
  const { copy } = usePlannerCopy();
  let message = copy.dataError;
  if (error instanceof HolidayDataError) {
    if (error.code === "unsupported-country") message = copy.unsupportedCountry;
    if (error.code === "unsupported-subdivision") message = copy.unsupportedRegion;
    if (error.code === "unsupported-year")
      message = copy.unsupportedYear.replace("{year}", String(error.year ?? "–"));
    if (error.code === "incomplete") message = copy.incomplete;
  }
  return (
    <Alert
      variant="error"
      action={
        <ActionButton size="sm" variant="secondary" onClick={retry}>
          {copy.retry}
        </ActionButton>
      }
    >
      {message}
    </Alert>
  );
}

export function Sources({ data }: { data: readonly CalendarData[] }) {
  const { copy, format } = usePlannerCopy();
  const sources = [
    ...new Map(
      data.flatMap((entry) => entry.sources).map((source) => [source.url, source])
    ).values(),
  ];
  const timestamps = data.flatMap(({ staleSince }) =>
    staleSince === undefined ? [] : [staleSince]
  );
  return (
    <aside className={styles.sources} aria-label={copy.sources}>
      {!!timestamps.length && (
        <Alert size="sm" variant="warning">
          {copy.stale.replace(
            "{date}",
            format.short(new Date(Math.min(...timestamps)).toISOString().slice(0, 10))
          )}
        </Alert>
      )}
      <div>
        {sources.map(({ url, name }) => (
          <a key={url} href={url} target="_blank" rel="noreferrer">
            {name}
          </a>
        ))}
      </div>
      {sources.some(({ kind }) => kind === "rules") && (
        <p className={styles.small}>{copy.ruleBased}</p>
      )}
    </aside>
  );
}

export function ShareImageAction({
  summary,
  filename,
}: {
  summary: ImageSummary;
  filename: string;
}) {
  const { copy } = usePlannerCopy();
  const [format, setFormat] = useState<ImageFormat>("square");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(false);

  async function download() {
    setBusy(true);
    setError(false);
    try {
      const { renderShareImage } = await import("../lib/share-image");
      downloadBlob(await renderShareImage(format, summary), `${filename}-${format}.png`);
    } catch {
      setError(true);
    } finally {
      setBusy(false);
    }
  }

  return (
    <>
      <div className={styles.exportFormat}>
        <CustomSelect
          className={styles.exportSelect}
          label={copy.imageFormat}
          value={format}
          variant="compact"
          options={(["square", "portrait", "story"] as const).map((value) => ({
            value,
            label: copy[value],
          }))}
          onChange={(value) => setFormat(value as ImageFormat)}
        />
        <ActionButton
          size="sm"
          variant="secondary"
          className={styles.exportButton}
          disabled={busy}
          onClick={download}
        >
          <Download size={16} aria-hidden="true" />
          {busy ? copy.exporting : copy.image}
        </ActionButton>
      </div>
      {error && (
        <Alert variant="error" size="sm" className={styles.exportError}>
          {copy.exportError}
        </Alert>
      )}
    </>
  );
}

export function holidayName(holiday: Holiday, locale: string) {
  return locale === "id" ? (holiday.localName ?? holiday.name) : holiday.name;
}

export function imageSource(data: CalendarData, staleLabel: string) {
  const attribution = [
    ...new Set(
      data.sources.map(({ name, url }) => {
        const host = new URL(url).hostname.replace(/^www\./, "");
        return `${name} · ${host}`;
      })
    ),
  ].join(" / ");
  return data.staleSince === undefined
    ? attribution
    : `${attribution} · ${staleLabel.replace("{date}", new Date(data.staleSince).toISOString().slice(0, 10))}`;
}
