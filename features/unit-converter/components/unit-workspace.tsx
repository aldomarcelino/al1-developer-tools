"use client";

import { trackToolUsed } from "@/lib/browser/analytics";
import { useI18n } from "@/lib/i18n/context";
import { useState } from "react";
import { ArrowLeftRight, Copy, Ruler } from "lucide-react";
import { ToolHeader } from "@/components/cummon/tool-header";
import { ActionButton } from "@/components/ui/action-button";
import { CustomSelect } from "@/components/ui/custom-select";
import { NumberInput } from "@/components/ui/number-input";
import { SegmentedTabs } from "@/components/ui/segmented-tabs";
import { Snackbar } from "@/components/ui/snackbar";
import { useSnackbar } from "@/hooks/use-snackbar";
import {
  categories,
  units,
  convertUnit,
  formatUnitValue,
  UnitConversionError,
  type Category,
} from "../lib/units";
import shared from "@/styles/shared/toolkit.module.css";
import styles from "../styles.module.css";
export function UnitWorkspace() {
  const { locale, t } = useI18n();
  const copy = t.unitConverter;
  const numberLocale = locale === "id" ? "id-ID" : "en-US";
  const [category, setCategory] = useState<Category>("length");
  const [from, setFrom] = useState("km");
  const [to, setTo] = useState("m");
  const [input, setInput] = useState("1");
  const { snackbar, showSnackbar, dismissSnackbar } = useSnackbar();
  let output: number | null = null,
    error = "";
  try {
    output = convertUnit(input, category, from, to);
  } catch (cause) {
    error = cause instanceof UnitConversionError ? copy.errors[cause.code] : copy.invalid;
  }
  const fromUnit = units[category].find((unit) => unit.value === from)!;
  const toUnit = units[category].find((unit) => unit.value === to)!;
  const categoryOptions = categories.map((item) => ({ ...item, label: copy.categories[item.value] }));
  const labels: Record<string, string> = copy.units;
  const unitOptions = units[category].map((item) => ({ ...item, label: labels[item.value] }));
  const relation = `1 ${fromUnit.symbol} = ${formatUnitValue(convertUnit("1", category, from, to), numberLocale)} ${toUnit.symbol}`;
  return (
    <div className={`workspace-page page-width ${shared.toolkit} ${styles.scope}`}>
      <ToolHeader title={copy.title} icon={<Ruler size={24} />} />
      <div className={styles.tabs}>
        <SegmentedTabs
          value={category}
          ariaLabel={copy.category}
          options={categoryOptions}
          onChange={(value) => {
            setCategory(value);
            setFrom(units[value][0].value);
            setTo(units[value][1].value);
            dismissSnackbar();
          }}
        />
      </div>
      <div className={styles.panels}>
        <section
          className={`${shared.panel} ${styles.panel}`}
          aria-label={copy.input}
        >
          <div className={styles.heading}>
            <h2>{copy.convert}</h2>
            <span className={shared.badge}>
              {copy.categories[category]}
            </span>
          </div>
          <label className={shared.field}>
            {copy.value}
            <NumberInput
              value={input}
              step="any"
              aria-invalid={!!error}
              aria-describedby="unit-validation"
              onChange={(event) => {
                setInput(event.target.value);
                if (event.target.value) trackToolUsed("unit-converter");
                dismissSnackbar();
              }}
            />
          </label>
          <div className={styles.unitRow}>
            <CustomSelect
              layout="stacked"
              label={copy.from}
              value={from}
              options={unitOptions}
              onChange={setFrom}
            />
            <ActionButton
              iconOnly
              title={copy.swap}
              aria-label={copy.swapLabel}
              onClick={() => {
                setFrom(to);
                setTo(from);
                dismissSnackbar();
              }}
            >
              <ArrowLeftRight size={17} aria-hidden="true" />
            </ActionButton>
            <CustomSelect
              layout="stacked"
              label={copy.to}
              value={to}
              options={unitOptions}
              onChange={setTo}
            />
          </div>
          <p className={shared.hint}>
            {category === "data"
              ? copy.dataHint
              : category === "temperature"
                ? copy.temperatureHint
                : copy.liveHint}
          </p>
        </section>
        <section
          className={`${shared.panel} ${styles.panel} ${styles.result}`}
          aria-label={copy.resultLabel}
        >
          <div className={styles.heading}>
            <h2>{copy.result}</h2>
            <ActionButton
              iconOnly
              title={copy.copy}
              aria-label={copy.copyLabel}
              disabled={output === null}
              onClick={async () => {
                try {
                  await navigator.clipboard.writeText(String(output));
                  trackToolUsed("unit-converter");
                  showSnackbar(copy.copied);
                } catch {
                  showSnackbar(
                    copy.copyFailed,
                    "error"
                  );
                }
              }}
            >
              <Copy size={16} aria-hidden="true" />
            </ActionButton>
          </div>
          <div className={styles.resultBody} aria-live="polite">
            <output className={styles.value}>
              {output === null ? "—" : formatUnitValue(output, numberLocale)}
            </output>
            <span className={styles.symbol}>{toUnit.symbol}</span>
          </div>
          <p
            id="unit-validation"
            className={`${shared.hint} ${error ? shared.error : ""}`}
            role={error ? "alert" : undefined}
          >
            {error || relation}
          </p>
          <p className={shared.hint}>
            {copy.precision}
          </p>
        </section>
      </div>
      <Snackbar snackbar={snackbar} onDismiss={dismissSnackbar} />
    </div>
  );
}
