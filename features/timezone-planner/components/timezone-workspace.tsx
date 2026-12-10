"use client";

import { trackToolUsed } from "@/lib/browser/analytics";
import { useEffect, useMemo, useState } from "react";
import { Globe2, Plus, X, Copy, CalendarSearch, Check, Clock3 } from "lucide-react";
import { ToolHeader } from "@/components/cummon/tool-header";
import { Snackbar } from "@/components/ui/snackbar";
import { useSnackbar } from "@/hooks/use-snackbar";
import { useI18n } from "@/lib/i18n/context";
import plannerStyles from "../styles.module.css";
import { DatePicker } from "@/components/ui/date-picker";
import { TimePicker } from "@/components/ui/time-picker";
import { CustomSelect } from "@/components/ui/custom-select";
import { getZoneOptions, todayInZone, zoneLabel } from "../lib/zones";
import type { ZoneTime } from "../lib/timezone";
import styles from "@/styles/shared/toolkit.module.css";

const copyByLocale = {
  en: {
    compareError: "Could not compare these times.",
    overlapFound: "Selected the next shared 30-minute work slot.",
    overlapNone:
      "No shared 09:00–17:00 weekday slot was found in the next seven days. Try different cities or choose a time manually.",
    overlapError: "Could not find a meeting slot.",
    meetingSettingsAria: "Meeting settings",
    planTitle: "Plan a meeting",
    planSubtitle: "Set a local time, then see how it fits across your cities.",
    citiesCount: (n: number) => `${n} / 8 cities`,
    refCityLabel: "Reference city",
    dateLabel: "Date",
    localTimeLabel: "Local time",
    addCityLabel: "Add comparison city",
    addCityBtn: "Add city",
    findOverlapTitle: "Find a shared work slot",
    findOverlapHint: "30 minutes · Weekdays, 09:00–17:00 · Next 7 days",
    findingSlot: "Finding a slot…",
    findOverlapBtn: "Find next work overlap",
    dstHint:
      "Times update automatically. Dates and daylight saving rules follow each city’s time zone.",
    removeCityAria: (lbl: string) => `Remove ${lbl}`,
    refBadge: "Reference",
    sameDate: "Same date",
    dayDiff: (diff: number) => {
      const abs = Math.abs(diff);
      return `${abs} day${abs === 1 ? "" : "s"} ${diff < 0 ? "earlier" : "later"}`;
    },
    withinWork: "Within work window",
    outsideWork: "Outside work window",
    shareAria: "Share meeting times",
    shareTitle: "Share meeting times",
    shareSubtitle: (n: number) =>
      `One summary for all ${n} ${n === 1 ? "city" : "cities"}. Ready to paste into your invite or chat.`,
    copiedToast: "Meeting times copied to clipboard.",
    copyErrToast: "Could not copy meeting times. Select the summary to copy manually.",
    copiedBtn: "Copied!",
    copyBtn: "Copy meeting times",
    summaryLabel: "Meeting summary",
  },
  id: {
    compareError: "Tidak dapat membandingkan waktu kota-kota ini.",
    overlapFound: "Slot kerja bersama 30 menit berikutnya berhasil dipilih.",
    overlapNone:
      "Tidak ada irisan jam kerja (09:00–17:00, hari kerja) dalam 7 hari ke depan. Coba ubah kota atau pilih jam secara manual.",
    overlapError: "Gagal mencari slot pertemuan.",
    meetingSettingsAria: "Pengaturan jadwal pertemuan",
    planTitle: "Rencanakan pertemuan",
    planSubtitle: "Atur waktu lokal, lalu lihat padanannya di berbagai kota.",
    citiesCount: (n: number) => `${n} / 8 kota`,
    refCityLabel: "Kota acuan",
    dateLabel: "Tanggal",
    localTimeLabel: "Waktu lokal",
    addCityLabel: "Tambah kota pembanding",
    addCityBtn: "Tambah kota",
    findOverlapTitle: "Cari jam kerja yang beririsan",
    findOverlapHint: "30 menit · Hari kerja, 09:00–17:00 · 7 hari ke depan",
    findingSlot: "Mencari slot…",
    findOverlapBtn: "Cari jam kerja bersama",
    dstHint:
      "Waktu otomatis diperbarui. Tanggal dan aturan daylight saving mengikuti zona waktu masing-masing kota.",
    removeCityAria: (lbl: string) => `Hapus ${lbl}`,
    refBadge: "Acuan",
    sameDate: "Tanggal sama",
    dayDiff: (diff: number) =>
      `${Math.abs(diff)} hari ${diff < 0 ? "lebih awal" : "lebih lambat"}`,
    withinWork: "Dalam jam kerja",
    outsideWork: "Di luar jam kerja",
    shareAria: "Bagikan jadwal pertemuan",
    shareTitle: "Bagikan jadwal pertemuan",
    shareSubtitle: (n: number) =>
      `Ringkasan untuk ${n} kota sekaligus. Siap ditempel ke undangan kalender atau chat.`,
    copiedToast: "Jadwal pertemuan berhasil disalin ke clipboard.",
    copyErrToast: "Gagal menyalin jadwal. Pilih teks ringkasan untuk menyalin manual.",
    copiedBtn: "Tersalin!",
    copyBtn: "Salin jadwal",
    summaryLabel: "Ringkasan pertemuan",
  },
} as const;

export function TimezoneWorkspace() {
  const { locale } = useI18n();
  const c = copyByLocale[locale];
  const [base, setBase] = useState("Asia/Jakarta"),
    [date, setDate] = useState(""),
    [time, setTime] = useState("09:00");
  const [zones, setZones] = useState(["Europe/London", "America/New_York"]);
  const [addition, setAddition] = useState("Asia/Singapore");
  const [result, setResult] = useState<{
    key: string;
    instant: string;
    times: ZoneTime[];
  } | null>(null);
  const [failure, setFailure] = useState<{ key: string; text: string } | null>(null);
  const [notice, setNotice] = useState("");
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
        const result = planZones(date, time, base, JSON.parse(key)[3]);
        if (active) {
          setResult({ key, ...result });
          setFailure(null);
        }
      } catch (error) {
        if (active)
          setFailure({
            key,
            text:
              error instanceof Error ? error.message : c.compareError,
          });
      }
    }, 120);
    return () => {
      active = false;
      clearTimeout(timer);
    };
  }, [key, date, time, base, c.compareError]);
  async function find() {
    setSearching(true);
    setNotice("");
    try {
      const { findNextOverlap } = await import("../lib/timezone");
      const slot = findNextOverlap(date, time, base, comparisons);
      if (slot) {
        setDate(slot.date);
        setTime(slot.time);
        setNotice(c.overlapFound);
      } else setNotice(c.overlapNone);
    } catch (error) {
      setNotice(error instanceof Error ? error.message : c.overlapError);
    } finally {
      setSearching(false);
    }
  }
  const meetingSummary =
    latest?.times
      .map(
        (value) =>
          `${value.zone}: ${value.weekday}, ${value.date} ${value.time} (UTC${value.offset})`
      )
      .join("\n") ?? "";
  return (
    <div className={`workspace-page page-width ${styles.toolkit}`}>
      <Snackbar snackbar={snackbar} onDismiss={dismissSnackbar} />
      <ToolHeader toolSlug="timezone-planner" title="Timezone Planner" icon={<Globe2 size={24} />} />
      <section
        className={`${styles.panel} ${plannerStyles.controls}`}
        aria-label={c.meetingSettingsAria}
      >
        <div className={plannerStyles.sectionHeading}>
          <div>
            <h2>{c.planTitle}</h2>
            <p className={styles.hint}>{c.planSubtitle}</p>
          </div>
          <span className={styles.badge}>
            <Globe2 size={13} aria-hidden="true" /> {c.citiesCount(displayed.length)}
          </span>
        </div>
        <div className={plannerStyles.referenceFields}>
          <CustomSelect
            layout="stacked"
            label={c.refCityLabel}
            value={base}
            options={options}
            disabled={searching}
            onChange={(value) => {
              setBase(value);
              trackToolUsed("timezone-planner");
              setNotice("");
            }}
          />
          <DatePicker
            label={c.dateLabel}
            value={date}
            min="1900-01-01"
            max="9999-12-31"
            disabled={searching}
            onChange={(value) => {
              setDate(value);
              if (value) trackToolUsed("timezone-planner");
              setNotice("");
            }}
          />
          <TimePicker
            label={c.localTimeLabel}
            value={time}
            disabled={searching}
            onChange={(value) => {
              setTime(value);
              if (value) trackToolUsed("timezone-planner");
              setNotice("");
            }}
          />
        </div>
        <div className={plannerStyles.comparisonRow}>
          <div className={plannerStyles.addCity}>
            <CustomSelect
              layout="stacked"
              label={c.addCityLabel}
              value={nextAddition}
              options={available}
              disabled={searching || displayed.length >= 8}
              onChange={setAddition}
            />
            <button
              type="button"
              className="button"
              disabled={searching || displayed.length >= 8 || !nextAddition}
              onClick={() => {
                setZones([...comparisons, nextAddition]);
                setNotice("");
              }}
            >
              <Plus size={14} aria-hidden="true" />
              {c.addCityBtn}
            </button>
          </div>
          <div className={plannerStyles.overlap}>
            <div>
              <strong>{c.findOverlapTitle}</strong>
              <p className={styles.hint}>{c.findOverlapHint}</p>
            </div>
            <button
              type="button"
              className="button primary"
              disabled={!latest || searching || !comparisons.length}
              onClick={find}
            >
              <CalendarSearch size={14} aria-hidden="true" />
              {searching ? c.findingSlot : c.findOverlapBtn}
            </button>
          </div>
        </div>
        <p className={styles.hint}>{c.dstHint}</p>
      </section>
      <div className={styles.section}>
        {failure?.key === key ? (
          <p role="alert" className={`${styles.notice} ${styles.error}`}>
            {failure.text}
          </p>
        ) : latest ? (
          <>
            <div className={styles.cityGrid}>
              {latest.times.map((value, index) => (
                <section
                  className={`${styles.panel} ${styles.stack}`}
                  key={value.zone}
                  aria-label={zoneLabel(value.zone)}
                >
                  <div className={styles.cityHeading}>
                    <h2>
                      {value.zone === "UTC"
                        ? "UTC"
                        : value.zone.split("/").at(-1)!.replaceAll("_", " ")}
                    </h2>
                    {index ? (
                      <button
                        className={styles.iconButton}
                        disabled={searching}
                        aria-label={c.removeCityAria(zoneLabel(value.zone))}
                        onClick={() =>
                          setZones(comparisons.filter((zone) => zone !== value.zone))
                        }
                      >
                        <X size={14} />
                      </button>
                    ) : (
                      <span className={styles.badge}>{c.refBadge}</span>
                    )}
                  </div>
                  <strong className={styles.cityTime}>{value.time}</strong>
                  <div>
                    <p className={styles.hint}>
                      {value.weekday}, {value.date}
                    </p>
                    <p className={styles.hint}>
                      UTC{value.offset} · {value.zone}
                    </p>
                  </div>
                  <span className={styles.badge}>
                    {value.dayDifference === 0
                      ? c.sameDate
                      : c.dayDiff(value.dayDifference)}
                  </span>
                  <p
                    className={`${styles.hint} ${value.inWorkWindow ? styles.pass : ""}`}
                  >
                    {value.inWorkWindow ? c.withinWork : c.outsideWork}
                  </p>
                </section>
              ))}
            </div>
            <section
              className={`${styles.panel} ${styles.section} ${plannerStyles.share}`}
              aria-label={c.shareAria}
            >
              <div className={plannerStyles.sectionHeading}>
                <div>
                  <h2>{c.shareTitle}</h2>
                  <p className={styles.hint}>{c.shareSubtitle(latest.times.length)}</p>
                </div>
                <button
                  type="button"
                  className="button primary"
                  onClick={async () => {
                    try {
                      await navigator.clipboard.writeText(meetingSummary);
                      trackToolUsed("timezone-planner");
                      showSnackbar(c.copiedToast);
                    } catch {
                      showSnackbar(c.copyErrToast, "error");
                    }
                  }}
                >
                  {snackbar?.variant === "success" ? (
                    <Check size={14} aria-hidden="true" />
                  ) : (
                    <Copy size={14} aria-hidden="true" />
                  )}
                  {snackbar?.variant === "success" ? c.copiedBtn : c.copyBtn}
                </button>
              </div>
              <label className={plannerStyles.summaryLabel}>
                {c.summaryLabel}
                <textarea
                  readOnly
                  value={meetingSummary}
                  rows={latest.times.length}
                  spellCheck={false}
                />
              </label>
              <div className={plannerStyles.universalTime}>
                <Clock3 size={14} aria-hidden="true" />
                <span>Universal time (UTC)</span>
                <time dateTime={latest.instant}>
                  {latest.instant.replace("T", " · ").replace(/Z$/, "")}
                </time>
              </div>
            </section>
          </>
        ) : (
          <p className={styles.hint} role="status">
            {date && time
              ? "Comparing times…"
              : "Choose a date and time to compare cities."}
          </p>
        )}
      </div>
      <p role="status" className={styles.notice}>
        {notice}
      </p>
    </div>
  );
}
