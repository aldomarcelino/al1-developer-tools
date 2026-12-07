"use client";

import { trackToolUsed } from "@/lib/browser/analytics";

import { useState } from "react";
import { CalendarDays, Copy, Check } from "lucide-react";
import { useI18n } from "@/lib/i18n/context";
import { ToolHeader } from "@/components/cummon/tool-header";
import { Checkbox } from "@/components/ui/checkbox";
import { SegmentedTabs } from "@/components/ui/segmented-tabs";
import { ActionButton } from "@/components/ui/action-button";
import { NumberInput } from "@/components/ui/number-input";
import { DatePicker } from "@/components/ui/date-picker";
import { useSnackbar } from "@/hooks/use-snackbar";
import { Snackbar } from "@/components/ui/snackbar";
import { dateDifference, shiftDate } from "../lib/date";
import styles from "@/styles/shared/toolkit.module.css";

export function DateWorkspace() {
  const { locale, t } = useI18n();
  const copy = t.dateCalculator;
  const numberLocale = locale === "id" ? "id-ID" : "en-US";
  const [mode, setMode] = useState<"difference" | "shift">("difference");
  const [start, setStart] = useState("");
  const [end, setEnd] = useState("");
  const [days, setDays] = useState("7");
  const [inclusive, setInclusive] = useState(false);
  const { snackbar, showSnackbar, dismissSnackbar } = useSnackbar();
  const [copied, setCopied] = useState("");
  let error = "",
    output = "";
  let result: ReturnType<typeof dateDifference> | null = null;
  try {
    if (mode === "difference" && start && end) {
      result = dateDifference(start, end, inclusive);
      output = copy.copySummary.replace("{days}", String(result.days)).replace("{business}", String(result.businessDays)).replace("{weekend}", String(result.weekendDays));
    } else if (mode === "shift" && start && days.trim()) {
      output = shiftDate(start, Number(days));
    }
  } catch (cause) {
    const message = cause instanceof Error ? cause.message : "";
    error = locale === "en" ? message || copy.invalid : (copy.errors as Record<string, string>)[message] ?? copy.invalid;
  }
  const update = (action: () => void) => {
    action();
    setCopied("");
    dismissSnackbar();
  };
  return (
    <div className={`workspace-page page-width ${styles.toolkit}`}>
      <ToolHeader toolSlug="date-calculator" title="Date Calculator" icon={<CalendarDays size={24} />} />
      <div className="workspace-toolbar">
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
      <div className={styles.layout}>
        <section className={`${styles.panel} ${styles.stack}`} aria-label={copy.inputs}>
          <h2>{mode === "difference" ? copy.compare : copy.findDate}</h2>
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
              <label className={styles.row}>
                <Checkbox
                  checked={inclusive}
                  onChange={(e) => update(() => setInclusive(e.target.checked))}
                />{" "}
                {copy.includeBoth}
              </label>
            </>
          ) : (
            <label className={styles.field}>
              {copy.daysToShift}
              <NumberInput
                min={-100000}
                max={100000}
                step={1}
                value={days}
                onChange={(event) =>
                  update(() => {
                    setDays(event.target.value);
                    if (start && event.target.value) trackToolUsed("date-calculator");
                  })
                }
              />
              <span className={styles.hint}>{copy.negativeHint}</span>
            </label>
          )}
          <div className={styles.row}>
            <ActionButton
              onClick={() =>
                update(() => {
                  const today = new Date();
                  const date = `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, "0")}-${String(today.getDate()).padStart(2, "0")}`;
                  setStart(date);
                  if (!end) setEnd(date);
                })
              }
            >
              {copy.today}
            </ActionButton>
            <ActionButton
              onClick={() =>
                update(() => {
                  setStart("2026-10-23");
                  setEnd("2026-10-26");
                  setDays("7");
                })
              }
            >
              {copy.tryExample}
            </ActionButton>
          </div>
        </section>
        <section className={`${styles.panel} ${styles.stack}`} aria-label={copy.resultLabel}>
          <h2>{mode === "difference" ? copy.differenceResult : copy.shiftResult}</h2>
          {output && !error ? (
            <>
              {result ? (
                <>
                  <div>
                    <div className={styles.ratio}>{result.days.toLocaleString(numberLocale)}</div>
                    <p className={styles.hint}>
                      {copy.weeks.replace("{weeks}", String(result.weeks)).replace("{days}", String(result.remainder))}{result.days < 0 ? copy.reverse : ""}
                    </p>
                  </div>
                  <div className={styles.checkGrid}>
                    <div className={styles.check}>
                      <span>{copy.businessDays}</span>
                      <strong>{result.businessDays.toLocaleString(numberLocale)}</strong>
                    </div>
                    <div className={styles.check}>
                      <span>{copy.weekendDays}</span>
                      <strong>{result.weekendDays.toLocaleString(numberLocale)}</strong>
                    </div>
                  </div>
                </>
              ) : (
                <strong className={styles.pageNumber}>{output}</strong>
              )}
              <ActionButton
                onClick={async () => {
                  try {
                    await navigator.clipboard.writeText(output);
                    trackToolUsed("date-calculator");
                    setCopied(output);
                    showSnackbar(copy.copied);
                  } catch {
                    showSnackbar(
                      copy.copyFailed,
                      "error"
                    );
                  }
                }}
              >
                {copied === output ? <Check size={15} /> : <Copy size={15} />} {copy.copy}
              </ActionButton>
            </>
          ) : (
            <p className={styles.hint}>
              {mode === "difference" ? copy.emptyDifference : copy.emptyShift}
            </p>
          )}
          {error && (
            <p className={`${styles.hint} ${styles.error}`} role="alert">
              {error}
            </p>
          )}
          <p className={styles.hint}>
            {copy.calendarHint}
          </p>
        </section>
      </div>
      <Snackbar snackbar={snackbar} onDismiss={dismissSnackbar} />
    </div>
  );
}
