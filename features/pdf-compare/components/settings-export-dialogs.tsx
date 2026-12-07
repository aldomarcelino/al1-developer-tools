"use client";

import { useEffect, useRef, useState } from "react";
import { Check, Copy, Download, X } from "lucide-react";
import { Checkbox } from "@/components/ui/checkbox";
import { ActionButton } from "@/components/ui/action-button";
import { CustomSelect } from "@/components/ui/custom-select";
import { downloadBlob } from "@/lib/browser/download";
import type { PdfCompareCopy } from "../lib/i18n";
import {
  generateCsvReport,
  generatePdfReport,
  generateTextSummary,
} from "../lib/report-generator";
import type {
  CompareSettings,
  ComparisonSummary,
  DetectedChange,
  MatchingMode,
  PagePair,
  RenderQuality,
  VisualSensitivity,
} from "../types";
import styles from "../styles.module.css";

export function ComparisonSettingsDialog({
  open,
  copy,
  settings,
  onClose,
  onApply,
}: {
  open: boolean;
  copy: PdfCompareCopy;
  settings: CompareSettings;
  onClose: () => void;
  onApply: (next: CompareSettings) => void;
}) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const [draft, setDraft] = useState(settings);

  useEffect(() => {
    setDraft(settings);
  }, [settings, open]);

  useEffect(() => {
    const node = dialogRef.current;
    if (open && !node?.open) node?.showModal();
    if (!open && node?.open) node?.close();
  }, [open]);

  return (
    <dialog
      ref={dialogRef}
      className={styles.dialog}
      aria-label={copy.settings}
      onClose={onClose}
    >
      <div className={styles.dialogHeader}>
        <h2>{copy.settings}</h2>
        <ActionButton iconOnly aria-label="Close" onClick={onClose}>
          <X size={16} />
        </ActionButton>
      </div>

      <div className={styles.dialogBody}>
        <CustomSelect
          label="Page matching"
          value={draft.pages.matchingMode}
          onChange={(v) =>
            setDraft({
              ...draft,
              pages: { ...draft.pages, matchingMode: v as MatchingMode },
            })
          }
          options={[
            { value: "smart", label: "Smart matching (handles inserted/removed pages)" },
            { value: "sequential", label: "Page-by-page (1:1)" },
          ]}
        />

        <CustomSelect
          label="Text comparison"
          value={draft.text.granularity}
          onChange={(v) =>
            setDraft({
              ...draft,
              text: { ...draft.text, granularity: v as "word" | "line" },
            })
          }
          options={[
            { value: "word", label: "Word-level" },
            { value: "line", label: "Line-level" },
          ]}
        />

        <label className={styles.footerGroup}>
          <Checkbox
            checked={draft.text.ignoreExtraWhitespace}
            onChange={(e) =>
              setDraft({
                ...draft,
                text: { ...draft.text, ignoreExtraWhitespace: e.target.checked },
              })
            }
          />
          <span>Ignore extra whitespace</span>
        </label>

        <label className={styles.footerGroup}>
          <Checkbox
            checked={draft.text.ignoreCase}
            onChange={(e) =>
              setDraft({
                ...draft,
                text: { ...draft.text, ignoreCase: e.target.checked },
              })
            }
          />
          <span>Ignore case</span>
        </label>

        <label className={styles.footerGroup}>
          <Checkbox
            checked={draft.text.ignorePunctuation}
            onChange={(e) =>
              setDraft({
                ...draft,
                text: { ...draft.text, ignorePunctuation: e.target.checked },
              })
            }
          />
          <span>Ignore punctuation</span>
        </label>

        <label className={styles.footerGroup}>
          <Checkbox
            checked={draft.text.ignoreRepeatedHeadersFooters}
            onChange={(e) =>
              setDraft({
                ...draft,
                text: { ...draft.text, ignoreRepeatedHeadersFooters: e.target.checked },
              })
            }
          />
          <span>Ignore repeated headers & footers</span>
        </label>

        <CustomSelect
          label="Visual sensitivity"
          value={draft.visual.sensitivity}
          onChange={(v) =>
            setDraft({
              ...draft,
              visual: { ...draft.visual, sensitivity: v as VisualSensitivity },
            })
          }
          options={[
            { value: "low", label: "Low" },
            { value: "balanced", label: "Balanced" },
            { value: "high", label: "High" },
          ]}
        />

        <CustomSelect
          label="Render quality"
          value={draft.visual.renderQuality}
          onChange={(v) =>
            setDraft({
              ...draft,
              visual: { ...draft.visual, renderQuality: v as RenderQuality },
            })
          }
          options={[
            { value: "fast", label: "Fast" },
            { value: "balanced", label: "Balanced" },
            { value: "high", label: "High quality" },
          ]}
        />

        <div className={styles.cardActions}>
          <ActionButton
            variant="primary"
            onClick={() => {
              onApply(draft);
              onClose();
            }}
          >
            Apply settings
          </ActionButton>
          <ActionButton variant="ghost" onClick={onClose}>
            {copy.cancel}
          </ActionButton>
        </div>
      </div>
    </dialog>
  );
}

export function ExportDialog({
  open,
  copy,
  nameA,
  nameB,
  summary,
  pairs,
  changes,
  settings,
  onClose,
  onExportCurrentPng,
}: {
  open: boolean;
  copy: PdfCompareCopy;
  nameA: string;
  nameB: string;
  summary: ComparisonSummary;
  pairs: PagePair[];
  changes: DetectedChange[];
  settings: CompareSettings;
  onClose: () => void;
  onExportCurrentPng: () => Promise<void>;
}) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const [scope, setScope] = useState<"all" | "changed">("all");
  const [copied, setCopied] = useState(false);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    const node = dialogRef.current;
    if (open && !node?.open) node?.showModal();
    if (!open && node?.open) node?.close();
  }, [open]);

  const handlePdfExport = async () => {
    setBusy(true);
    try {
      const pdfBytes = await generatePdfReport({
        nameA,
        nameB,
        summary,
        pairs,
        changes,
        settings,
        scope,
      });
      downloadBlob(
        new Blob([new Uint8Array(pdfBytes)], { type: "application/pdf" }),
        "pdf-comparison-report.pdf"
      );
    } finally {
      setBusy(false);
    }
  };

  const handleCsvExport = () => {
    const csv = generateCsvReport(pairs, changes);
    downloadBlob(
      new Blob(["\uFEFF" + csv], { type: "text/csv;charset=utf-8" }),
      "pdf-comparison-changes.csv"
    );
  };

  const handleCopySummary = async () => {
    const text = generateTextSummary(nameA, nameB, summary, settings);
    await navigator.clipboard.writeText(text);
    setCopied(true);
    setTimeout(() => setCopied(false), 1800);
  };

  return (
    <dialog
      ref={dialogRef}
      className={styles.dialog}
      aria-label={copy.exportBtn}
      onClose={onClose}
    >
      <div className={styles.dialogHeader}>
        <h2>{copy.exportBtn}</h2>
        <ActionButton iconOnly aria-label="Close" onClick={onClose}>
          <X size={16} />
        </ActionButton>
      </div>

      <div className={styles.dialogBody}>
        <CustomSelect
          label="Report scope"
          value={scope}
          onChange={(v) => setScope(v as "all" | "changed")}
          options={[
            { value: "all", label: "All matched & unmatched pages" },
            { value: "changed", label: "Changed pages only" },
          ]}
        />

        <div className={styles.cardActions}>
          <ActionButton variant="primary" loading={busy} onClick={handlePdfExport}>
            <Download size={14} />
            {copy.exportPdf}
          </ActionButton>
          <ActionButton variant="secondary" onClick={handleCsvExport}>
            <Download size={14} />
            {copy.exportCsv}
          </ActionButton>
          <ActionButton
            variant="secondary"
            onClick={() => void onExportCurrentPng()}
          >
            <Download size={14} />
            {copy.exportPng}
          </ActionButton>
          <ActionButton variant="secondary" onClick={() => void handleCopySummary()}>
            {copied ? <Check size={14} /> : <Copy size={14} />}
            {copied ? copy.copied : copy.copySummary}
          </ActionButton>
        </div>
      </div>
    </dialog>
  );
}
