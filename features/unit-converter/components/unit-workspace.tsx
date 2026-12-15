"use client";

import { useState } from "react";
import { ArrowLeftRight, Copy, RotateCcw, Ruler } from "lucide-react";
import { ToolHeader } from "@/components/cummon/tool-header";
import { ActionButton } from "@/components/ui/action-button";
import { Alert } from "@/components/ui/alert";
import { CustomSelect } from "@/components/ui/custom-select";
import { SegmentedTabs } from "@/components/ui/segmented-tabs";
import { Snackbar } from "@/components/ui/snackbar";
import { TextField } from "@/components/ui/text-field";
import { useSnackbar } from "@/hooks/use-snackbar";
import { trackToolUsed } from "@/lib/browser/analytics";
import { useI18n } from "@/lib/i18n/context";
import {
  categories,
  convertUnit,
  formatUnitValue,
  UnitConversionError,
  units,
  type Category,
} from "../lib/units";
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

  let output: number | null = null;
  let error = "";
  try {
    output = convertUnit(input, category, from, to);
  } catch (cause) {
    error = cause instanceof UnitConversionError ? copy.errors[cause.code] : copy.invalid;
  }

  const fromUnit = units[category].find((unit) => unit.value === from)!;
  const toUnit = units[category].find((unit) => unit.value === to)!;
  const categoryOptions = categories.map((item) => ({
    ...item,
    label: copy.categories[item.value],
  }));
  const labels: Record<string, string> = copy.units;
  const unitOptions = units[category].map((item) => ({
    ...item,
    label: labels[item.value],
  }));
  const relation = `1 ${fromUnit.symbol} = ${formatUnitValue(convertUnit("1", category, from, to), numberLocale)} ${toUnit.symbol}`;

  const copyValue = async (val: number | null) => {
    if (val === null) return;
    try {
      await navigator.clipboard.writeText(String(val));
      trackToolUsed("unit-converter");
      showSnackbar(copy.copied, "success");
    } catch {
      showSnackbar(copy.copyFailed, "error");
    }
  };

  const handleReset = () => {
    setCategory("length");
    setFrom("km");
    setTo("m");
    setInput("1");
    showSnackbar(copy.resetNotice, "info");
  };

  return (
    <div className={`workspace-page page-width ${styles.scope}`}>
      <ToolHeader title={copy.title} icon={<Ruler size={24} />} />

      <div className={styles.toolbar}>
        <div className={styles.tabs}>
          <SegmentedTabs
            size="sm"
            value={category}
            ariaLabel={copy.category}
            className={styles.tabsGroup}
            options={categoryOptions}
            onChange={(value) => {
              setCategory(value);
              setFrom(units[value][0].value);
              setTo(units[value][1].value);
              dismissSnackbar();
            }}
          />
        </div>

        <ActionButton
          size="sm"
          variant="secondary"
          dangerHover
          onClick={handleReset}
        >
          <RotateCcw size={14} aria-hidden="true" />
          {copy.reset}
        </ActionButton>
      </div>

      <div className={styles.panels}>
        <section className={styles.panel} aria-label={copy.input}>
          <div className={styles.heading}>
            <h2>{copy.convert}</h2>
            <span className={styles.categoryBadge}>
              {copy.categories[category]}
            </span>
          </div>

          <TextField
            variant="basic"
            mono
            type="number"
            step="any"
            label={copy.value}
            value={input}
            aria-invalid={!!error}
            aria-describedby="unit-validation"
            onChange={(event) => {
              setInput(event.target.value);
              if (event.target.value) trackToolUsed("unit-converter");
              dismissSnackbar();
            }}
          />

          <div className={styles.unitRow}>
            <CustomSelect
              variant="basic"
              layout="stacked"
              label={copy.from}
              value={from}
              options={unitOptions}
              onChange={setFrom}
            />
            <ActionButton
              iconOnly
              size="md"
              variant="secondary"
              title={copy.swap}
              aria-label={copy.swapLabel}
              onClick={() => {
                setFrom(to);
                setTo(from);
                dismissSnackbar();
              }}
            >
              <ArrowLeftRight size={16} aria-hidden="true" />
            </ActionButton>
            <CustomSelect
              variant="basic"
              layout="stacked"
              label={copy.to}
              value={to}
              options={unitOptions}
              onChange={setTo}
            />
          </div>

          <p className={styles.hintText}>
            {category === "data"
              ? copy.dataHint
              : category === "temperature"
                ? copy.temperatureHint
                : copy.liveHint}
          </p>
        </section>

        <section
          className={`${styles.panel} ${styles.result}`}
          aria-label={copy.resultLabel}
        >
          <div className={styles.heading}>
            <h2>{copy.result}</h2>
            <ActionButton
              iconOnly
              size="sm"
              variant="secondary"
              title={copy.copy}
              aria-label={copy.copyLabel}
              disabled={output === null}
              onClick={() => void copyValue(output)}
            >
              <Copy size={15} aria-hidden="true" />
            </ActionButton>
          </div>

          <div className={styles.resultBody} aria-live="polite">
            <output className={styles.value}>
              {output === null ? "-" : formatUnitValue(output, numberLocale)}
            </output>
            <span className={styles.symbol}>{toUnit.symbol}</span>
          </div>

          <div className={styles.resultFooter}>
            <span className={styles.relationPill}>{relation}</span>
            <p className={styles.hintText}>{copy.precision}</p>
          </div>
        </section>
      </div>

      {error ? (
        <Alert variant="error" size="sm" role="alert">
          {error}
        </Alert>
      ) : null}

      {!error && output !== null ? (
        <section
          className={styles.allUnitsSection}
          aria-label={copy.allUnitsTitle.replace("{category}", copy.categories[category])}
        >
          <h3 className={styles.allUnitsTitle}>
            {copy.allUnitsTitle.replace("{category}", copy.categories[category])}
          </h3>
          <div className={styles.allUnitsGrid}>
            {units[category].map((unit) => {
              let converted: number | null = null;
              try {
                converted = convertUnit(input, category, from, unit.value);
              } catch {
                converted = null;
              }
              const formatted =
                converted !== null ? formatUnitValue(converted, numberLocale) : "-";
              return (
                <div
                  key={unit.value}
                  className={styles.unitCard}
                  data-active={unit.value === to ? "true" : undefined}
                >
                  <div className={styles.unitCardMeta}>
                    <span className={styles.unitCardLabel}>{labels[unit.value]}</span>
                    <span className={styles.unitCardValue}>
                      {formatted} {unit.symbol}
                    </span>
                  </div>
                  <ActionButton
                    iconOnly
                    size="sm"
                    variant="secondary"
                    aria-label={copy.copyUnitLabel.replace("{unit}", unit.symbol)}
                    tooltip={copy.copy}
                    disabled={converted === null}
                    onClick={() => void copyValue(converted)}
                  >
                    <Copy size={13} aria-hidden="true" />
                  </ActionButton>
                </div>
              );
            })}
          </div>
        </section>
      ) : null}

      <Snackbar snackbar={snackbar} onDismiss={dismissSnackbar} />
    </div>
  );
}
