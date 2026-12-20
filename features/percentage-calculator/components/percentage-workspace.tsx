"use client";

import { useState } from "react";
import { Check, Copy, Percent, RotateCcw, Calculator } from "lucide-react";
import { ToolHeader } from "@/components/cummon/tool-header";
import { ActionButton } from "@/components/ui/action-button";
import { Alert } from "@/components/ui/alert";
import { SegmentedTabs } from "@/components/ui/segmented-tabs";
import { Snackbar } from "@/components/ui/snackbar";
import { StatTile } from "@/components/ui/stat-tile";
import { TextField } from "@/components/ui/text-field";
import {
  type PercentageMode,
  calculatePercentage,
  percentageModes,
} from "@/features/percentage-calculator/lib/percentage";
import { useSnackbar } from "@/hooks/use-snackbar";
import { trackToolUsed } from "@/lib/browser/analytics";
import { useI18n } from "@/lib/i18n/context";
import styles from "../styles.module.css";

export function PercentageWorkspace() {
  const { locale, t } = useI18n();
  const copy = t.percentageCalculator;
  const { snackbar, showSnackbar, dismissSnackbar } = useSnackbar();

  const [mode, setMode] = useState<PercentageMode>("of");
  const [first, setFirst] = useState("20");
  const [second, setSecond] = useState("250");
  const [copied, setCopied] = useState(false);

  let result: ReturnType<typeof calculatePercentage> | undefined;
  let error = "";
  if (first.trim() && second.trim()) {
    try {
      result = calculatePercentage(mode, first, second);
    } catch (cause) {
      const message = cause instanceof Error ? cause.message : "";
      error = (copy.errors as Record<string, string>)[message] ?? copy.invalid;
    }
  }

  const formatted = result
    ? `${new Intl.NumberFormat(locale === "id" ? "id-ID" : "en-US", {
        maximumSignificantDigits: 12,
      }).format(result.value)}${result.suffix}`
    : "-";

  return (
    <div className={`workspace-page page-width ${styles.scope}`}>
      <ToolHeader
        toolSlug="percentage-calculator"
        title="Percentage Calculator"
        icon={<Percent size={24} />}
      />

      <div className={styles.toolbar}>
        <SegmentedTabs
          size="sm"
          mobileSize="xs"
          ariaLabel={copy.calculation}
          value={mode}
          onChange={(value) => {
            setMode(value as PercentageMode);
            setCopied(false);
          }}
          options={percentageModes.map((entry) => ({
            value: entry.value,
            label: copy.modes[entry.value],
          }))}
        />
      </div>

      <div className={styles.splitLayout}>
        {/* Left: Inputs */}
        <section className={styles.panel} aria-label={copy.settings}>
          <div className={styles.panelHeader}>
            <h2 className={styles.panelTitle}>
              <span className={`${styles.geoAccent} ${styles.accentOrange}`} />
              {copy.inputsHeading}
            </h2>
          </div>

          <TextField
            variant="basic"
            mono
            type="number"
            step="any"
            className={styles.numberFieldClean}
            label={copy.fields[mode][0]}
            value={first}
            placeholder={mode === "of" ? "20" : "100"}
            onWheel={(e) => e.currentTarget.blur()}
            onChange={(e) => {
              setFirst(e.target.value);
              setCopied(false);
              if (e.target.value && second) trackToolUsed("percentage-calculator");
            }}
          />

          <TextField
            variant="basic"
            mono
            type="number"
            step="any"
            className={styles.numberFieldClean}
            label={copy.fields[mode][1]}
            value={second}
            placeholder={mode === "discount" ? "20" : "250"}
            onWheel={(e) => e.currentTarget.blur()}
            onChange={(e) => {
              setSecond(e.target.value);
              setCopied(false);
              if (e.target.value && first) trackToolUsed("percentage-calculator");
            }}
          />

          <p className={styles.hintText}>{copy.hint}</p>

          <div className={styles.actionsRow}>
            <ActionButton
              size="sm"
              variant="secondary"
              onClick={() => {
                setFirst(mode === "of" ? "20" : "100");
                setSecond(mode === "discount" ? "20" : "250");
                setCopied(false);
                showSnackbar(copy.exampleNotice, "info");
              }}
            >
              <Calculator size={14} aria-hidden="true" />
              {copy.tryExample}
            </ActionButton>

            <ActionButton
              size="sm"
              variant="secondary"
              dangerHover
              disabled={!first && !second}
              onClick={() => {
                setFirst("");
                setSecond("");
                setCopied(false);
                showSnackbar(copy.clearedNotice, "info");
              }}
            >
              <RotateCcw size={14} aria-hidden="true" />
              {copy.clear}
            </ActionButton>
          </div>
        </section>

        {/* Right: Result */}
        <section className={styles.panel} aria-label={copy.result} aria-live="polite">
          <div className={styles.panelHeader}>
            <h2 className={styles.panelTitle}>
              <span className={`${styles.geoAccent} ${styles.accentGreen}`} />
              {copy.result}
            </h2>

            <ActionButton
              size="sm"
              variant="primary"
              success={copied}
              disabled={!result}
              onClick={async () => {
                if (!result) return;
                try {
                  await navigator.clipboard.writeText(`${result.value}${result.suffix}`);
                  trackToolUsed("percentage-calculator");
                  setCopied(true);
                  showSnackbar(copy.copiedNotice, "success");
                  setTimeout(() => setCopied(false), 2000);
                } catch {
                  showSnackbar(copy.copyFailed, "error");
                }
              }}
            >
              {copied ? (
                <Check size={14} aria-hidden="true" />
              ) : (
                <Copy size={14} aria-hidden="true" />
              )}
              <span>{copied ? copy.copied : copy.copy}</span>
            </ActionButton>
          </div>

          {result && !error ? (
            <>
              <div className={styles.heroResult}>
                <span className={styles.heroLabel}>{copy.fields[mode][2]}</span>
                <strong className={styles.heroValue}>{formatted}</strong>
                {mode === "change" && (
                  <div className={styles.badgeRow}>
                    <span
                      className={`${styles.pill} ${
                        result.value > 0
                          ? styles.pillIncrease
                          : result.value < 0
                            ? styles.pillDecrease
                            : ""
                      }`}
                    >
                      {result.value > 0
                        ? copy.increase
                        : result.value < 0
                          ? copy.decrease
                          : copy.noChange}
                    </span>
                  </div>
                )}
              </div>

              <StatTile label={copy.formulaLabel} value={result.formula} tone="mint" />
            </>
          ) : (
            <div className={styles.emptyState}>{copy.empty}</div>
          )}
        </section>
      </div>

      {/* Inline validation alert below the two-column workspace */}
      {error && <Alert variant="error">{error}</Alert>}

      <Snackbar snackbar={snackbar} onDismiss={dismissSnackbar} />
    </div>
  );
}
