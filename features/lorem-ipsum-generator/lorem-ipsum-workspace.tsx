"use client";

import { useI18n } from "@/lib/i18n/context";

import { trackToolUsed } from "@/lib/browser/analytics";

import { Check, Copy, FileDown, WandSparkles } from "lucide-react";
import { useState } from "react";
import { Checkbox } from "@/components/ui/checkbox";
import { ActionButton } from "@/components/ui/action-button";
import { CustomSelect } from "@/components/ui/custom-select";
import { NumberInput } from "@/components/ui/number-input";
import { Snackbar } from "@/components/ui/snackbar";
import { useSnackbar } from "@/hooks/use-snackbar";
import { downloadBlob } from "@/lib/browser/download";
import {
  defaultAmount,
  generateLoremIpsum,
  limits,
  sampleText,
  type Unit,
} from "./lorem-ipsum";
import styles from "./styles.module.css";

const units = ["paragraphs", "sentences", "words"] as const;

export function LoremIpsumWorkspace() {
  const { t } = useI18n();
  const copy = t.loremIpsum;
  const [unit, setUnit] = useState<Unit>("paragraphs");
  const [amount, setAmount] = useState(String(defaultAmount));
  const [classicStart, setClassicStart] = useState(true);
  const [result, setResult] = useState(sampleText);
  const { snackbar, showSnackbar, dismissSnackbar } = useSnackbar();

  const copied = snackbar?.message === copy.copiedNotice;

  async function copyText() {
    try {
      await navigator.clipboard.writeText(result);
      trackToolUsed("lorem-ipsum-generator");
      showSnackbar(copy.copiedNotice);
    } catch {
      showSnackbar(
        copy.copyFailed,
        "error"
      );
    }
  }

  return (
    <div className={`utility-tool utility-panel ${styles.workspace}`}>
      <Snackbar snackbar={snackbar} onDismiss={dismissSnackbar} />
      <form
        className={styles.settings}
        onSubmit={(event) => {
          event.preventDefault();
          setResult(generateLoremIpsum(unit, Number(amount), classicStart));
          trackToolUsed("lorem-ipsum-generator");
          showSnackbar(copy.generated);
        }}
      >
        <CustomSelect
          label={copy.generateBy}
          layout="side"
          className={styles.field}
          value={unit}
          options={units.map((value) => ({ value, label: copy[value] }))}
          onChange={(value) => {
            const nextUnit = value as Unit;
            setUnit(nextUnit);
            if (Number(amount) > limits[nextUnit]) setAmount(String(limits[nextUnit]));
          }}
        />
        <label className={`utility-field ${styles.field} ${styles.amount}`}>
          {copy.amount}
          <span className={styles.amountControl}>
            <NumberInput
              aria-label={copy.amountLabel.replace("{limit}", String(limits[unit]))}
              min={1}
              max={limits[unit]}
              step={1}
              required
              value={amount}
              onChange={(event) => setAmount(event.target.value)}
            />
            <span aria-hidden="true">1–{limits[unit]}</span>
          </span>
        </label>
        <label className={`utility-check ${styles.opening}`}>
          <Checkbox
            checked={classicStart}
            onChange={(event) => setClassicStart(event.target.checked)}
          />
          {copy.classic}
        </label>
        <ActionButton variant="primary" type="submit">
          <WandSparkles size={16} aria-hidden="true" /> {copy.generate}
        </ActionButton>
      </form>

      <section className={styles.output} aria-label={copy.output}>
        <div className="utility-panel-heading">
          <label htmlFor="lorem-ipsum-output">{copy.generatedText}</label>
          <div className={styles.actions} role="group" aria-label={copy.actions}>
            <ActionButton size="sm" success={copied} onClick={copyText}>
              {copied ? (
                <Check size={16} aria-hidden="true" />
              ) : (
                <Copy size={16} aria-hidden="true" />
              )}
              {copied ? copy.copied : copy.copy}
            </ActionButton>
            <ActionButton
              iconOnly
              size="sm"
              aria-label={copy.download}
              onClick={() =>
                downloadBlob(
                  new Blob([result], { type: "text/plain;charset=utf-8" }),
                  "lorem-ipsum.txt"
                )
              }
            >
              <FileDown size={16} aria-hidden="true" />
            </ActionButton>
          </div>
        </div>
        <textarea
          lang="la"
          className={styles.preview}
          id="lorem-ipsum-output"
          value={result}
          readOnly
          spellCheck={false}
        />
      </section>
    </div>
  );
}
