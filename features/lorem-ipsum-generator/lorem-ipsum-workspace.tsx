"use client";

import { useMemo, useState } from "react";
import { AlignLeft, Check, Copy, FileDown, Text } from "lucide-react";
import { ToolHeader } from "@/components/cummon/tool-header";
import { ActionButton } from "@/components/ui/action-button";
import { Alert } from "@/components/ui/alert";
import { Checkbox } from "@/components/ui/checkbox";
import { RangeInput } from "@/components/ui/range-input";
import { SegmentedTabs, type TabOption } from "@/components/ui/segmented-tabs";
import { Snackbar } from "@/components/ui/snackbar";
import { TextAreaField, TextField } from "@/components/ui/text-field";
import { useSnackbar } from "@/hooks/use-snackbar";
import { trackToolUsed } from "@/lib/browser/analytics";
import { downloadBlob } from "@/lib/browser/download";
import { useI18n } from "@/lib/i18n/context";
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
  const [copiedFlag, setCopiedFlag] = useState(false);
  const { snackbar, showSnackbar, dismissSnackbar } = useSnackbar();

  const unitOptions: TabOption<Unit>[] = useMemo(
    () => units.map((value) => ({ value, label: copy[value] })),
    [copy]
  );

  const stats = useMemo(() => {
    const trimmed = result.trim();
    const words = trimmed ? trimmed.split(/\s+/).length : 0;
    const chars = result.length;
    const paragraphs = trimmed ? trimmed.split(/\n\s*\n/).length : 0;
    return { words, chars, paragraphs };
  }, [result]);

  async function copyText() {
    try {
      await navigator.clipboard.writeText(result);
      trackToolUsed("lorem-ipsum-generator");
      setCopiedFlag(true);
      setTimeout(() => setCopiedFlag(false), 1800);
      showSnackbar(copy.copiedNotice, "success");
    } catch {
      showSnackbar(copy.copyFailed, "error");
    }
  }

  const numericAmount = Math.max(1, Math.min(limits[unit], Number(amount) || 1));

  return (
    <div className={`workspace-page page-width ${styles.scope}`}>
      <ToolHeader
        toolSlug="lorem-ipsum-generator"
        title="Lorem Ipsum Generator"
        icon={<AlignLeft size={24} />}
      />

      <div className={styles.layout}>
        <form
          className={styles.card}
          onSubmit={(event) => {
            event.preventDefault();
            setResult(generateLoremIpsum(unit, numericAmount, classicStart));
            trackToolUsed("lorem-ipsum-generator");
            showSnackbar(copy.generated, "success");
          }}
        >
          <div className={styles.cardHeader}>
            <span className={styles.cardTitleGroup}>
              <span
                className={`${styles.partDot} ${styles.partDotSettings}`}
                aria-hidden="true"
              />
              <h2>{copy.settingsTitle}</h2>
            </span>
          </div>

          <div className={styles.cardBody}>
            <div className={styles.fieldGroup}>
              <span className={styles.fieldLabel}>{copy.generateBy}</span>
              <SegmentedTabs
                value={unit}
                onChange={(nextUnit) => {
                  setUnit(nextUnit);
                  if (Number(amount) > limits[nextUnit]) {
                    setAmount(String(limits[nextUnit]));
                  }
                }}
                options={unitOptions}
                size="sm"
                ariaLabel={copy.generateBy}
              />
            </div>

            <div className={styles.fieldGroup}>
              <span className={styles.fieldLabel}>
                {copy.amountLabel.replace("{limit}", String(limits[unit]))}
              </span>
              <div className={styles.amountRow}>
                <TextField
                  variant="basic"
                  mono
                  type="number"
                  aria-label={copy.amountLabel.replace("{limit}", String(limits[unit]))}
                  fieldClassName={styles.amountInputField}
                  min={1}
                  max={limits[unit]}
                  step={1}
                  required
                  value={amount}
                  onChange={(event) => setAmount(event.target.value)}
                />
                <RangeInput
                  aria-label={copy.amount}
                  className={styles.amountRange}
                  min={1}
                  max={limits[unit]}
                  step={1}
                  value={numericAmount}
                  onChange={(event) => setAmount(event.target.value)}
                />
              </div>
            </div>

            <label className={styles.opening}>
              <Checkbox
                checked={classicStart}
                onChange={(event) => setClassicStart(event.target.checked)}
              />
              <span>{copy.classic}</span>
            </label>

            <ActionButton variant="primary" type="submit">
              <Text size={15} aria-hidden="true" /> {copy.generate}
            </ActionButton>
          </div>
        </form>

        <section className={styles.card} aria-label={copy.output}>
          <div className={styles.cardHeader}>
            <span className={styles.cardTitleGroup}>
              <span
                className={`${styles.partDot} ${styles.partDotOutput}`}
                aria-hidden="true"
              />
              <h2>{copy.generatedText}</h2>
            </span>
            <div className={styles.cardActions} role="group" aria-label={copy.actions}>
              <ActionButton
                variant="secondary"
                size="sm"
                success={copiedFlag}
                onClick={copyText}
              >
                {copiedFlag ? (
                  <Check size={14} aria-hidden="true" />
                ) : (
                  <Copy size={14} aria-hidden="true" />
                )}
                {copiedFlag ? copy.copied : copy.copy}
              </ActionButton>
              <ActionButton
                variant="ghost"
                iconOnly
                size="sm"
                title={copy.download}
                aria-label={copy.download}
                onClick={() => {
                  downloadBlob(
                    new Blob([result], { type: "text/plain;charset=utf-8" }),
                    "lorem-ipsum.txt"
                  );
                  showSnackbar(copy.downloadedNotice, "success");
                }}
              >
                <FileDown size={15} aria-hidden="true" />
              </ActionButton>
            </div>
          </div>

          <div className={styles.cardBody}>
            <TextAreaField
              variant="basic"
              lang="la"
              aria-label={copy.generatedText}
              fieldClassName={styles.previewField}
              className={styles.previewTextarea}
              id="lorem-ipsum-output"
              value={result}
              readOnly
              spellCheck={false}
            />

            <div className={styles.statsGrid}>
              <div className={styles.statCard}>
                <span className={styles.statLabel}>{copy.statWords}</span>
                <span className={styles.statValue}>{stats.words}</span>
              </div>
              <div className={styles.statCard}>
                <span className={styles.statLabel}>{copy.statChars}</span>
                <span className={styles.statValue}>{stats.chars}</span>
              </div>
              <div className={styles.statCard}>
                <span className={styles.statLabel}>{copy.statParagraphs}</span>
                <span className={styles.statValue}>{stats.paragraphs}</span>
              </div>
            </div>
          </div>
        </section>
      </div>

      <div className={styles.statusAlert}>
        <Alert variant="info">{copy.infoNotice}</Alert>
      </div>

      <Snackbar snackbar={snackbar} onDismiss={dismissSnackbar} />
    </div>
  );
}
