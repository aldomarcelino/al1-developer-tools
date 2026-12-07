"use client";

import { trackToolUsed } from "@/lib/browser/analytics";

import { useState } from "react";
import { Check, Copy, Percent, RotateCcw, Sparkles } from "lucide-react";
import {
  calculatePercentage,
  percentageModes,
  type PercentageMode,
} from "@/features/percentage-calculator/lib/percentage";
import { CustomSelect } from "@/components/ui/custom-select";
import { useI18n } from "@/lib/i18n/context";
import { ToolHeader } from "@/components/cummon/tool-header";
import { NumberInput } from "@/components/ui/number-input";
import { ActionButton } from "@/components/ui/action-button";
export function PercentageWorkspace() {
  const { locale, t } = useI18n();
  const copy = t.percentageCalculator;
  const [mode, setMode] = useState<PercentageMode>("of");
  const [first, setFirst] = useState("");
  const [second, setSecond] = useState("");
  const [notice, setNotice] = useState("");
  const copied = notice === copy.copiedNotice;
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
    ? `${new Intl.NumberFormat(locale === "id" ? "id-ID" : "en-US", { maximumSignificantDigits: 12 }).format(result.value)}${result.suffix}`
    : "-";
  return (
    <div className="workspace-page page-width utility-tool percentage-workspace">
      <ToolHeader toolSlug="percentage-calculator" title="Percentage Calculator" icon={<Percent size={24} />} />
      <div className="utility-grid">
        <section className="utility-panel utility-form" aria-label={copy.settings}>
          <CustomSelect
            layout="stacked"
            label={copy.calculation}
            value={mode}
            onChange={(value) => {
              setMode(value as PercentageMode);
              setNotice("");
            }}
            options={percentageModes.map((entry) => ({ ...entry, label: copy.modes[entry.value] }))}
          />
          <label className="utility-field">
            {copy.fields[mode][0]}
            <NumberInput
              step="any"
              value={first}
              onChange={(e) => {
                setFirst(e.target.value);
                if (e.target.value && second) trackToolUsed("percentage-calculator");
                setNotice("");
              }}
              placeholder={mode === "of" ? "20" : "100"}
            />
          </label>
          <label className="utility-field">
            {copy.fields[mode][1]}
            <NumberInput
              step="any"
              value={second}
              onChange={(e) => {
                setSecond(e.target.value);
                if (e.target.value && first) trackToolUsed("percentage-calculator");
                setNotice("");
              }}
              placeholder={mode === "discount" ? "20" : "250"}
            />
          </label>
          <div className="utility-toolbar percentage-actions">
            <ActionButton
              onClick={() => {
                setFirst(mode === "of" ? "20" : "100");
                setSecond(mode === "discount" ? "20" : "250");
                setNotice(copy.exampleNotice);
              }}
            >
              <Sparkles aria-hidden="true" />
              {copy.tryExample}
            </ActionButton>
            <ActionButton
              variant="ghost"
              disabled={!first && !second}
              onClick={() => {
                setFirst("");
                setSecond("");
                setNotice("");
              }}
            >
              <RotateCcw aria-hidden="true" />
              {copy.clear}
            </ActionButton>
          </div>
          <p className="utility-hint">
            {copy.hint}
          </p>
        </section>
        <section
          className="utility-panel percentage-result"
          aria-label={copy.result}
          aria-live="polite"
        >
          <span className="percentage-label">{copy.fields[mode][2]}</span>
          <strong>{formatted}</strong>
          <p className="utility-hint">
            {error || (result ? result.formula : copy.empty)}
          </p>
          {mode === "change" && result && (
            <p className="percentage-direction">
              {result.value > 0
                ? copy.increase
                : result.value < 0
                  ? copy.decrease
                  : copy.noChange}
            </p>
          )}
          <ActionButton
            variant="primary"
            success={copied}
            disabled={!result}
            onClick={async () => {
              if (!result) return;
              try {
                await navigator.clipboard.writeText(`${result.value}${result.suffix}`);
                trackToolUsed("percentage-calculator");
                setNotice(copy.copiedNotice);
              } catch {
                setNotice(copy.copyFailed);
              }
            }}
          >
            {copied ? <Check aria-hidden="true" /> : <Copy aria-hidden="true" />}
            {copied ? copy.copied : copy.copy}
          </ActionButton>
        </section>
      </div>
      <p className="utility-notice" role="status">
        {notice}
      </p>
    </div>
  );
}
