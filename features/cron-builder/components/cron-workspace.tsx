"use client";

import { trackToolUsed } from "@/lib/browser/analytics";
import { useEffect, useMemo, useState } from "react";
import { CalendarClock, Copy, RefreshCw } from "lucide-react";
import { ToolHeader } from "@/components/cummon/tool-header";
import { ActionButton } from "@/components/ui/action-button";
import { CustomSelect } from "@/components/ui/custom-select";
import { NumberInput } from "@/components/ui/number-input";
import { SegmentedTabs } from "@/components/ui/segmented-tabs";
import { Snackbar } from "@/components/ui/snackbar";
import { useSnackbar } from "@/hooks/use-snackbar";
import { useI18n } from "@/lib/i18n/context";
import {
  fields,
  presets,
  toBuilder,
  buildExpression,
  validateCron,
  describeCron,
  getTimezones,
  type BuilderField,
  type FieldMode,
} from "../lib/cron";
import { useCronPreview } from "../hooks/use-cron-preview";
import shared from "@/styles/shared/toolkit.module.css";
import styles from "../styles.module.css";
const copyByLocale = {
  en: {
    modes: [
      { value: "every" as FieldMode, label: "Every value" },
      { value: "value" as FieldMode, label: "Specific value" },
      { value: "interval" as FieldMode, label: "Interval" },
      { value: "range" as FieldMode, label: "Range" },
    ],
    settingsAria: "Cron settings",
    buildHeading: "Build your schedule",
    modeAria: "Cron input mode",
    builderTab: "Builder",
    expressionTab: "Expression",
    cannotRepresent:
      "This expression cannot be represented by Builder. It is unchanged; keep editing in Expression or choose a preset.",
    presetLabel: "Preset",
    customSchedule: "Custom schedule",
    sunNote: " · Sun = 0 or 7",
    everyPrefix: "Every",
    intervalPrefix: "Every",
    toWord: "to",
    cronExprLabel: "Cron expression",
    cronHint: "minute · hour · day of month · month · day of week",
    copyTitle: "Copy cron expression",
    copiedMsg: "Cron expression copied.",
    copyError: "Could not copy. Select the expression to copy manually.",
    numericHint:
      "Numeric five-field cron: *, lists, ranges, and / steps. No seconds, Quartz, or extensions.",
    semanticsSummary: "Day matching & daylight saving",
    semanticsP1:
      "If day of month and day of week both differ from *, either may match (OR). Otherwise the restricted field must match. Month always applies. Sunday is 0 or 7.",
    semanticsP2:
      "Times use the selected IANA zone. The parser moves a skipped DST hour forward and avoids executing a repeated hour twice. Actual schedulers may use different DST rules. This tool only previews schedules; it does not run jobs.",
    nextExecAria: "Next executions",
    nextExecTitle: "Next 10 executions",
    timezoneLabel: "Timezone:",
    refreshTitle: "Refresh preview from now",
    refreshAria: "Refresh next executions from now",
    previewTzLabel: "Preview timezone",
    afterLabel: "After",
    loadingText: "loading…",
    fixExprHint: "Correct the expression to preview its schedule.",
    calculating: "Calculating next executions…",
    noFurther: "No further executions found within the preview limits.",
    noExecFound:
      "No executions found within the preview limits. Check the selected days and months.",
    limitHint:
      "Preview searches up to 50 years ahead, with a 3-second processing limit. All calculations stay in your browser.",
  },
  id: {
    modes: [
      { value: "every" as FieldMode, label: "Setiap nilai" },
      { value: "value" as FieldMode, label: "Nilai tertentu" },
      { value: "interval" as FieldMode, label: "Interval" },
      { value: "range" as FieldMode, label: "Rentang" },
    ],
    settingsAria: "Pengaturan cron",
    buildHeading: "Atur jadwal cron",
    modeAria: "Mode input cron",
    builderTab: "Builder",
    expressionTab: "Ekspresi",
    cannotRepresent:
      "Ekspresi ini terlalu kompleks untuk mode Builder. Lanjutkan mengedit di mode Ekspresi atau pilih preset yang tersedia.",
    presetLabel: "Preset",
    customSchedule: "Jadwal kustom",
    sunNote: " · Minggu = 0 atau 7",
    everyPrefix: "Setiap",
    intervalPrefix: "Setiap",
    toWord: "sampai",
    cronExprLabel: "Ekspresi cron",
    cronHint: "menit · jam · tanggal · bulan · hari",
    copyTitle: "Salin ekspresi cron",
    copiedMsg: "Ekspresi cron tersalin.",
    copyError: "Gagal menyalin. Pilih ekspresi secara manual untuk menyalin.",
    numericHint:
      "Cron numerik 5 kolom: *, daftar, rentang, dan langkah /. Tidak mendukung detik, Quartz, atau ekstensi lain.",
    semanticsSummary: "Aturan pencocokan hari & DST",
    semanticsP1:
      "Jika tanggal dan hari sama-sama bukan *, keduanya berlaku sebagai OR (salah satu cocok). Jika hanya salah satu yang diisi, kolom tersebut wajib cocok. Bulan selalu berlaku. Minggu bernilai 0 atau 7.",
    semanticsP2:
      "Waktu mengikuti zona IANA yang dipilih. Alat ini hanya mempratinjau jadwal di browser dan tidak menjalankan job secara nyata.",
    nextExecAria: "Jadwal eksekusi berikutnya",
    nextExecTitle: "10 eksekusi berikutnya",
    timezoneLabel: "Zona waktu:",
    refreshTitle: "Muat ulang pratinjau dari sekarang",
    refreshAria: "Muat ulang jadwal berikutnya dari sekarang",
    previewTzLabel: "Zona waktu pratinjau",
    afterLabel: "Setelah",
    loadingText: "memuat…",
    fixExprHint: "Perbaiki ekspresi cron untuk melihat pratinjau jadwalnya.",
    calculating: "Menghitung jadwal berikutnya…",
    noFurther: "Tidak ada jadwal lagi dalam batas pratinjau.",
    noExecFound:
      "Tidak ada jadwal yang cocok dalam batas pratinjau. Periksa kembali pilihan hari dan bulan.",
    limitHint:
      "Pratinjau mencari hingga 50 tahun ke depan dengan batas komputasi 3 detik. Semua perhitungan berjalan lokal di browser.",
  },
} as const;

export function CronWorkspace() {
  const { locale } = useI18n();
  const c = copyByLocale[locale];
  const [mode, setMode] = useState<"builder" | "expression">("builder");
  const [expression, setExpression] = useState("*/5 * * * *");
  const [builder, setBuilder] = useState<BuilderField[]>(() => toBuilder("*/5 * * * *")!);
  const [timezone, setTimezone] = useState("UTC");
  const [after, setAfter] = useState("");
  const zones = useMemo(() => getTimezones(), []);
  const { snackbar, showSnackbar, dismissSnackbar } = useSnackbar();
  useEffect(() => {
    setAfter(new Date().toISOString());
  }, []);
  let error = "",
    description: ReturnType<typeof describeCron> | null = null;
  try {
    validateCron(expression);
    description = describeCron(expression);
  } catch (cause) {
    error = (cause as Error).message;
  }
  const preview = useCronPreview(expression, timezone, after, !error);
  const formatter = useMemo(
    () =>
      new Intl.DateTimeFormat(locale === "id" ? "id-ID" : "en-GB", {
        timeZone: timezone,
        weekday: "short",
        year: "numeric",
        month: "short",
        day: "2-digit",
        hour: "2-digit",
        minute: "2-digit",
        hourCycle: "h23",
        timeZoneName: "longOffset",
      }),
    [timezone, locale]
  );
  function updateField(index: number, patch: Partial<BuilderField>) {
    const next = builder.map((field, position) =>
      index === position ? { ...field, ...patch } : field
    );
    setBuilder(next);
    setExpression(buildExpression(next));
    trackToolUsed("cron-builder");
    dismissSnackbar();
  }
  return (
    <div className={`workspace-page page-width ${shared.toolkit} ${styles.scope}`}>
      <ToolHeader toolSlug="cron-builder" title="Cron Builder & Explainer" icon={<CalendarClock size={24} />} />
      <div className={styles.layout}>
        <section className={`${shared.panel} ${styles.panel}`} aria-label={c.settingsAria}>
          <div className={styles.heading}>
            <h2>{c.buildHeading}</h2>
            <SegmentedTabs
              size="sm"
              ariaLabel={c.modeAria}
              value={mode}
              options={[
                { value: "builder", label: c.builderTab },
                { value: "expression", label: c.expressionTab },
              ]}
              onChange={(value) => {
                if (value === "builder") {
                  const parsed = toBuilder(expression);
                  if (!parsed) {
                    showSnackbar(c.cannotRepresent, "info");
                    return;
                  }
                  setBuilder(parsed);
                }
                setMode(value);
                dismissSnackbar();
              }}
            />
          </div>
          <CustomSelect
            layout="stacked"
            label={c.presetLabel}
            value={
              presets.some((preset) => preset.value === expression)
                ? expression
                : "custom"
            }
            options={[
              { value: "custom", label: c.customSchedule, disabled: true },
              ...presets,
            ]}
            onChange={(value) => {
              setExpression(value);
              setBuilder(toBuilder(value)!);
              dismissSnackbar();
            }}
          />
          {mode === "builder" ? (
            <div className={styles.builder}>
              {fields.map((field, index) => (
                <div className={styles.fieldRow} key={field.label}>
                  <div className={styles.fieldName}>
                    <strong>{field.label}</strong>
                    <span>
                      {field.min}–{field.max}
                      {index === 4 ? c.sunNote : ""}
                    </span>
                  </div>
                  <CustomSelect
                    ariaLabel={`${field.label} mode`}
                    value={builder[index].mode}
                    options={[...c.modes]}
                    onChange={(value) => updateField(index, { mode: value as FieldMode })}
                  />
                  <div className={styles.fieldValues}>
                    {builder[index].mode === "every" ? (
                      <span className={shared.hint}>
                        {c.everyPrefix} {field.label.toLowerCase()}
                      </span>
                    ) : builder[index].mode === "interval" ? (
                      <label>
                        {c.intervalPrefix}
                        <NumberInput
                          aria-label={`${field.label} interval`}
                          min={1}
                          max={field.max - field.min + 1}
                          step={1}
                          value={builder[index].step}
                          onChange={(event) =>
                            updateField(index, { step: event.target.value })
                          }
                        />
                      </label>
                    ) : (
                      <>
                        <NumberInput
                          aria-label={`${field.label} ${builder[index].mode === "range" ? "range start" : "value"}`}
                          min={field.min}
                          max={field.max}
                          step={1}
                          value={builder[index].start}
                          onChange={(event) =>
                            updateField(index, { start: event.target.value })
                          }
                        />
                        {builder[index].mode === "range" ? (
                          <>
                            <span>{c.toWord}</span>
                            <NumberInput
                              aria-label={`${field.label} range end`}
                              min={field.min}
                              max={field.max}
                              step={1}
                              value={builder[index].end}
                              onChange={(event) =>
                                updateField(index, { end: event.target.value })
                              }
                            />
                          </>
                        ) : null}
                      </>
                    )}
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <label className={shared.field}>
              {c.cronExprLabel}
              <textarea
                value={expression}
                maxLength={250}
                spellCheck={false}
                aria-invalid={!!error}
                aria-describedby="cron-validation"
                onChange={(event) => {
                  setExpression(event.target.value);
                  if (event.target.value) trackToolUsed("cron-builder");
                  dismissSnackbar();
                }}
                placeholder="*/5 * * * *"
              />
              <span className={shared.hint}>{c.cronHint}</span>
            </label>
          )}
          <div className={styles.expressionBar}>
            <code>{expression || "—"}</code>
            <ActionButton
              iconOnly
              title={c.copyTitle}
              aria-label={c.copyTitle}
              disabled={!!error}
              onClick={async () => {
                try {
                  await navigator.clipboard.writeText(expression.trim());
                  trackToolUsed("cron-builder");
                  showSnackbar(c.copiedMsg);
                } catch {
                  showSnackbar(c.copyError, "error");
                }
              }}
            >
              <Copy size={16} aria-hidden="true" />
            </ActionButton>
          </div>
          <div
            id="cron-validation"
            role={error ? "alert" : undefined}
            className={error ? shared.error : styles.explanation}
          >
            {error || description?.summary}
          </div>
          <p className={shared.hint}>{c.numericHint}</p>
          <details className={styles.semantics}>
            <summary>{c.semanticsSummary}</summary>
            <p>{c.semanticsP1}</p>
            <p>{c.semanticsP2}</p>
          </details>
        </section>
        <section
          className={`${shared.panel} ${styles.panel}`}
          aria-label={c.nextExecAria}
        >
          <div className={styles.heading}>
            <div>
              <h2>{c.nextExecTitle}</h2>
              <p className={shared.hint}>
                {c.timezoneLabel} <strong>{timezone}</strong>
              </p>
            </div>
            <ActionButton
              iconOnly
              title={c.refreshTitle}
              aria-label={c.refreshAria}
              onClick={() => setAfter(new Date().toISOString())}
            >
              <RefreshCw size={15} aria-hidden="true" />
            </ActionButton>
          </div>
          <CustomSelect
            layout="stacked"
            label={c.previewTzLabel}
            value={timezone}
            options={zones}
            onChange={setTimezone}
          />
          <p className={shared.hint}>
            {c.afterLabel} {after ? formatter.format(new Date(after)) : c.loadingText}
          </p>
          {error ? (
            <p className={shared.hint}>{c.fixExprHint}</p>
          ) : !preview ? (
            <p role="status" className={shared.hint}>
              {c.calculating}
            </p>
          ) : preview.error ? (
            <p role="alert" className={shared.error}>
              {preview.error}
            </p>
          ) : (
            <>
              <ol className={styles.executions}>
                {preview.result?.times.map((instant, index) => (
                  <li key={instant}>
                    <span>{String(index + 1).padStart(2, "0")}</span>
                    <time dateTime={instant}>{formatter.format(new Date(instant))}</time>
                  </li>
                ))}
              </ol>
              {preview.result?.limited ? (
                <p role="status" className={shared.hint}>
                  {preview.result.times.length ? c.noFurther : c.noExecFound}
                </p>
              ) : null}
            </>
          )}
          <p className={`${shared.hint} ${styles.limit}`}>{c.limitHint}</p>
        </section>
      </div>
      <Snackbar snackbar={snackbar} onDismiss={dismissSnackbar} />
    </div>
  );
}
