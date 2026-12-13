"use client";

import { useEffect, useMemo, useState } from "react";
import { CalendarPlus, CalendarSearch, Check, Clock3, Copy, Globe2, Plus, X } from "lucide-react";
import { ToolHeader } from "@/components/cummon/tool-header";
import { ActionButton } from "@/components/ui/action-button";
import { Alert } from "@/components/ui/alert";
import { DatePicker } from "@/components/ui/date-picker";
import { SearchableSelect } from "@/components/ui/searchable-select";
import { SegmentedTabs } from "@/components/ui/segmented-tabs";
import { Snackbar } from "@/components/ui/snackbar";
import { TextAreaField, TextField } from "@/components/ui/text-field";
import { TimePicker } from "@/components/ui/time-picker";
import { useSnackbar } from "@/hooks/use-snackbar";
import { trackToolUsed } from "@/lib/browser/analytics";
import { downloadBlob } from "@/lib/browser/download";
import { useI18n } from "@/lib/i18n/context";
import type { ZoneTime } from "../lib/timezone";
import { getZoneOptions, todayInZone, zoneLabel } from "../lib/zones";
import styles from "../styles.module.css";

export function TimezoneWorkspace() {
  const { locale, t } = useI18n();
  const c = t.timezonePlanner;
  const [base, setBase] = useState("Asia/Jakarta");
  const [date, setDate] = useState("");
  const [time, setTime] = useState("09:00");
  const [zones, setZones] = useState(["Europe/London", "America/New_York"]);
  const [addition, setAddition] = useState("Asia/Singapore");
  const [result, setResult] = useState<{
    key: string;
    instant: string;
    times: ZoneTime[];
  } | null>(null);
  const [failure, setFailure] = useState<{ key: string; text: string } | null>(null);
  const [notice, setNotice] = useState<{ text: string; variant: "info" | "warning" } | null>(
    null
  );
  const [copied, setCopied] = useState(false);
  const [summaryFormat, setSummaryFormat] = useState<"readable" | "chat" | "compact">("readable");
  const [meetingTitle, setMeetingTitle] = useState("");
  const { snackbar, showSnackbar, dismissSnackbar } = useSnackbar();
  const [searching, setSearching] = useState(false);

  const options = useMemo(() => getZoneOptions(), []);
  const comparisons = zones.filter((zone) => zone !== base);
  const displayed = [base, ...comparisons];
  const key = JSON.stringify([date, time, base, displayed]);
  const latest = result?.key === key ? result : null;
  const available = options.filter((option) => !displayed.includes(option.value));
  const nextAddition = available.some((option) => option.value === addition)
    ? addition
    : (available[0]?.value ?? "");

  useEffect(() => {
    setDate(todayInZone("Asia/Jakarta"));
  }, []);

  useEffect(() => {
    let active = true;
    if (!date || !time) return;
    const timer = setTimeout(async () => {
      try {
        const { planZones } = await import("../lib/timezone");
        const res = planZones(date, time, base, JSON.parse(key)[3]);
        if (active) {
          setResult({ key, ...res });
          setFailure(null);
        }
      } catch (error) {
        if (active) {
          setFailure({
            key,
            text: error instanceof Error ? error.message : c.compareError,
          });
        }
      }
    }, 120);
    return () => {
      active = false;
      clearTimeout(timer);
    };
  }, [key, date, time, base, c.compareError]);

  async function find() {
    setSearching(true);
    setNotice(null);
    try {
      const { findNextOverlap } = await import("../lib/timezone");
      const slot = findNextOverlap(date, time, base, comparisons);
      if (slot) {
        setDate(slot.date);
        setTime(slot.time);
        setNotice({ text: c.overlapFound, variant: "info" });
        showSnackbar(c.overlapFound, "success");
      } else {
        setNotice({ text: c.overlapNone, variant: "warning" });
        showSnackbar(c.overlapNone, "info");
      }
    } catch (error) {
      const msg = error instanceof Error ? error.message : c.overlapError;
      setNotice({ text: msg, variant: "warning" });
      showSnackbar(msg, "error");
    } finally {
      setSearching(false);
    }
  }

  const meetingSummary = (() => {
    if (!latest?.times.length) return "";
    const heading = meetingTitle.trim();
    const utcLine = `UTC: ${latest.instant.replace("T", " ").replace(/Z$/, "")} UTC`;

    if (summaryFormat === "compact") {
      const joined = latest.times
        .map((v) => `${zoneLabel(v.zone)} ${v.time} (UTC${v.offset})`)
        .join(" | ");
      return heading ? `${heading} — ${joined}` : joined;
    }

    if (summaryFormat === "chat") {
      const lines = latest.times.map(
        (v) => `- *${zoneLabel(v.zone)}*: ${v.weekday}, ${v.date} · ${v.time} (UTC${v.offset})`
      );
      return [heading ? `*${heading}*` : null, ...lines, utcLine]
        .filter(Boolean)
        .join("\n");
    }

    const lines = latest.times.map(
      (v) => `• ${zoneLabel(v.zone)} (${v.zone}): ${v.weekday}, ${v.date} · ${v.time} (UTC${v.offset})`
    );
    return [heading || null, ...lines, utcLine].filter(Boolean).join("\n");
  })();

  const handleDownloadIcs = () => {
    if (!latest) return;
    const start = new Date(latest.instant);
    const end = new Date(start.getTime() + 30 * 60_000);
    const fmt = (d: Date) =>
      d.toISOString().replace(/[-:]/g, "").replace(/\.\d{3}Z$/, "Z");
    const summaryText = meetingTitle.trim() || c.shareTitle;
    const desc = meetingSummary.replace(/\n/g, "\\n");
    const ics = [
      "BEGIN:VCALENDAR",
      "VERSION:2.0",
      "PRODID:-//Ramupod//Timezone Planner//EN",
      "BEGIN:VEVENT",
      `UID:${Date.now()}@ramupod.com`,
      `DTSTAMP:${fmt(new Date())}`,
      `DTSTART:${fmt(start)}`,
      `DTEND:${fmt(end)}`,
      `SUMMARY:${summaryText}`,
      `DESCRIPTION:${desc}`,
      "END:VEVENT",
      "END:VCALENDAR",
    ].join("\r\n");
    downloadBlob(new Blob([ics], { type: "text/calendar;charset=utf-8" }), "meeting.ics");
    trackToolUsed("timezone-planner");
    showSnackbar(c.icsDownloaded, "success");
  };

  return (
    <div className={`workspace-page page-width ${styles.scope}`}>
      <ToolHeader
        toolSlug="timezone-planner"
        title="Timezone Planner"
        icon={<Globe2 size={24} />}
      />

      {/* Meeting Settings Panel */}
      <section className={styles.panel} aria-label={c.meetingSettingsAria}>
        <div className={styles.sectionHeading}>
          <div>
            <h2 className={styles.panelTitle}>
              <span className={`${styles.geoAccent} ${styles.accentOrange}`} />
              {c.planTitle}
            </h2>
            <p className={styles.panelSubtitle}>{c.planSubtitle}</p>
          </div>
          <span className={styles.countBadge}>
            <Globe2 size={13} aria-hidden="true" />
            {c.citiesCount.replace("{n}", String(displayed.length))}
          </span>
        </div>

        <div className={styles.referenceFields}>
          <div className={styles.selectField}>
            <span className={styles.fieldLabel}>{c.refCityLabel}</span>
            <SearchableSelect
              variant="basic"
              ariaLabel={c.refCityLabel}
              searchPlaceholder={c.searchCityPlaceholder}
              emptyMessage={c.noCityFound}
              value={base}
              options={options}
              disabled={searching}
              onChange={(value) => {
                setBase(value);
                trackToolUsed("timezone-planner");
                setNotice(null);
              }}
            />
          </div>
          <DatePicker
            locale={locale}
            label={c.dateLabel}
            value={date}
            min="1900-01-01"
            max="9999-12-31"
            disabled={searching}
            onChange={(value) => {
              setDate(value);
              if (value) trackToolUsed("timezone-planner");
              setNotice(null);
            }}
          />
          <TimePicker
            label={c.localTimeLabel}
            value={time}
            disabled={searching}
            onChange={(value) => {
              setTime(value);
              if (value) trackToolUsed("timezone-planner");
              setNotice(null);
            }}
          />
        </div>

        <div className={styles.comparisonRow}>
          <div className={styles.addCity}>
            <div className={styles.selectField}>
              <span className={styles.fieldLabel}>{c.addCityLabel}</span>
              <SearchableSelect
                variant="basic"
                ariaLabel={c.addCityLabel}
                searchPlaceholder={c.searchCityPlaceholder}
                emptyMessage={c.noCityFound}
                value={nextAddition}
                options={available}
                disabled={searching || displayed.length >= 8}
                onChange={setAddition}
              />
            </div>
            <ActionButton
              variant="secondary"
              disabled={searching || displayed.length >= 8 || !nextAddition}
              onClick={() => {
                setZones([...comparisons, nextAddition]);
                setNotice(null);
                showSnackbar(
                  c.cityAddedMsg.replace("{city}", zoneLabel(nextAddition)),
                  "success"
                );
              }}
            >
              <Plus size={14} aria-hidden="true" />
              {c.addCityBtn}
            </ActionButton>
          </div>

          <div className={styles.overlap}>
            <div className={styles.overlapText}>
              <strong className={styles.overlapTitle}>{c.findOverlapTitle}</strong>
              <p className={styles.overlapHint}>{c.findOverlapHint}</p>
            </div>
            <ActionButton
              variant="primary"
              loading={searching}
              disabled={!latest || searching || !comparisons.length}
              onClick={find}
            >
              <CalendarSearch size={14} aria-hidden="true" />
              {searching ? c.findingSlot : c.findOverlapBtn}
            </ActionButton>
          </div>
        </div>

        <p className={styles.hintText}>{c.dstHint}</p>
      </section>

      {/* City Cards & Share Summary */}
      {failure?.key === key ? (
        <Alert variant="error">{failure.text}</Alert>
      ) : latest ? (
        <>
          <div className={styles.cityGrid}>
            {latest.times.map((value, index) => (
              <section
                className={[
                  styles.cityCard,
                  index === 0 ? styles.cityCardRef : "",
                ]
                  .filter(Boolean)
                  .join(" ")}
                key={value.zone}
                aria-label={zoneLabel(value.zone)}
              >
                <div className={styles.cityHeading}>
                  <h2 className={styles.cityName}>
                    {value.zone === "UTC"
                      ? "UTC"
                      : value.zone.split("/").at(-1)!.replaceAll("_", " ")}
                  </h2>
                  {index ? (
                    <ActionButton
                      size="sm"
                      iconOnly
                      dangerHover
                      disabled={searching}
                      aria-label={c.removeCityAria.replace("{lbl}", zoneLabel(value.zone))}
                      onClick={() => {
                        setZones(comparisons.filter((zone) => zone !== value.zone));
                        showSnackbar(
                          c.cityRemovedMsg.replace("{city}", zoneLabel(value.zone)),
                          "info"
                        );
                      }}
                    >
                      <X size={14} />
                    </ActionButton>
                  ) : (
                    <span className={`${styles.pill} ${styles.pillRef}`}>{c.refBadge}</span>
                  )}
                </div>

                <strong className={styles.cityTime}>{value.time}</strong>

                <div className={styles.cityMeta}>
                  <p className={styles.cityMetaLine}>
                    {value.weekday}, {value.date}
                  </p>
                  <p className={styles.cityMetaLine}>
                    UTC{value.offset} · {value.zone}
                  </p>
                </div>

                <div className={styles.cityBadges}>
                  <span className={styles.pill}>
                    {value.dayDifference === 0
                      ? c.sameDate
                      : (value.dayDifference < 0
                          ? Math.abs(value.dayDifference) === 1
                            ? c.dayDiffEarlierOne
                            : c.dayDiffEarlierMany
                          : Math.abs(value.dayDifference) === 1
                            ? c.dayDiffLaterOne
                            : c.dayDiffLaterMany
                        ).replace("{abs}", String(Math.abs(value.dayDifference)))}
                  </span>
                  <span
                    className={`${styles.pill} ${
                      value.inWorkWindow ? styles.pillWorkOk : styles.pillWorkOut
                    }`}
                  >
                    {value.inWorkWindow ? c.withinWork : c.outsideWork}
                  </span>
                </div>
              </section>
            ))}
          </div>

          <section className={styles.panel} aria-label={c.shareAria}>
            <div className={styles.sectionHeading}>
              <div>
                <h2 className={styles.panelTitle}>
                  <span className={`${styles.geoAccent} ${styles.accentGreen}`} />
                  {c.shareTitle}
                </h2>
                <p className={styles.panelSubtitle}>
                  {(latest.times.length === 1
                    ? c.shareSubtitleOne
                    : c.shareSubtitleMany
                  ).replace("{n}", String(latest.times.length))}
                </p>
              </div>

              <div className={styles.shareActions}>
                <ActionButton
                  variant="secondary"
                  size="sm"
                  onClick={handleDownloadIcs}
                >
                  <CalendarPlus size={14} aria-hidden="true" />
                  <span>{c.downloadIcs}</span>
                </ActionButton>

                <ActionButton
                  variant="primary"
                  size="sm"
                  success={copied}
                  onClick={async () => {
                    try {
                      await navigator.clipboard.writeText(meetingSummary);
                      trackToolUsed("timezone-planner");
                      setCopied(true);
                      showSnackbar(c.copiedToast, "success");
                      setTimeout(() => setCopied(false), 2000);
                    } catch {
                      showSnackbar(c.copyErrToast, "error");
                    }
                  }}
                >
                  {copied ? (
                    <Check size={14} aria-hidden="true" />
                  ) : (
                    <Copy size={14} aria-hidden="true" />
                  )}
                  <span>{copied ? c.copiedBtn : c.copyBtn}</span>
                </ActionButton>
              </div>
            </div>

            <div className={styles.shareControls}>
              <TextField
                variant="basic"
                label={c.meetingTitleLabel}
                placeholder={c.meetingTitlePlaceholder}
                value={meetingTitle}
                onChange={(e) => setMeetingTitle(e.target.value)}
                fieldClassName={styles.meetingTitleField}
              />

              <SegmentedTabs
                size="xs"
                value={summaryFormat}
                onChange={setSummaryFormat}
                ariaLabel={c.summaryFormatAria}
                options={[
                  { value: "readable", label: c.formatReadable },
                  { value: "chat", label: c.formatChat },
                  { value: "compact", label: c.formatCompact },
                ]}
              />
            </div>

            <TextAreaField
              variant="basic"
              mono
              readOnly
              label={c.summaryLabel}
              className={styles.summaryTextarea}
              value={meetingSummary}
              rows={Math.max(3, Math.min(10, meetingSummary.split("\n").length))}
              spellCheck={false}
            />

            <div className={styles.universalTime}>
              <Clock3 size={14} aria-hidden="true" />
              <span>{c.universalTimeLabel}</span>
              <time dateTime={latest.instant}>
                {latest.instant.replace("T", " · ").replace(/Z$/, "")}
              </time>
            </div>
          </section>
        </>
      ) : (
        <div className={styles.emptyState} role="status">
          {date && time ? c.comparingTimes : c.chooseDatePrompt}
        </div>
      )}

      {notice && (
        <Alert variant={notice.variant} onDismiss={() => setNotice(null)}>
          {notice.text}
        </Alert>
      )}

      <Snackbar snackbar={snackbar} onDismiss={dismissSnackbar} />
    </div>
  );
}
