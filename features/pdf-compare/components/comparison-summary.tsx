"use client";

import { AlertTriangle, CheckCircle2 } from "lucide-react";
import type { PdfCompareCopy } from "../lib/i18n";
import type { ComparisonSummary, MatchStatus } from "../types";
import styles from "../styles.module.css";

type Props = {
  copy: PdfCompareCopy;
  summary: ComparisonSummary;
  onFilterPages: (filter: "all" | MatchStatus | "changed") => void;
};

export function ComparisonSummaryStrip({ copy, summary, onFilterPages }: Props) {
  const noDiffs =
    summary.changedMatchedPages === 0 &&
    summary.totalTextChanges === 0 &&
    summary.addedPages === 0 &&
    summary.removedPages === 0;

  return (
    <div className={styles.root}>
      <div className={styles.summaryStrip} role="region" aria-label="Comparison summary">
        <button
          type="button"
          className={styles.summaryChip}
          data-tone={summary.changedMatchedPages > 0 ? "modified" : undefined}
          onClick={() => onFilterPages("changed")}
        >
          {copy.summaryMatchedChanged(summary.changedMatchedPages, summary.matchedPages)}
        </button>

        <button
          type="button"
          className={styles.summaryChip}
          data-tone={summary.totalTextChanges > 0 ? "modified" : undefined}
          onClick={() => onFilterPages("changed")}
        >
          {copy.summaryTextChanges(summary.totalTextChanges)}
        </button>

        <button
          type="button"
          className={styles.summaryChip}
          data-tone={summary.addedPages > 0 ? "added" : undefined}
          onClick={() => onFilterPages("added")}
        >
          {copy.summaryAddedPages(summary.addedPages)}
        </button>

        <button
          type="button"
          className={styles.summaryChip}
          data-tone={summary.removedPages > 0 ? "removed" : undefined}
          onClick={() => onFilterPages("removed")}
        >
          {copy.summaryRemovedPages(summary.removedPages)}
        </button>

        {summary.averageVisualSimilarity !== null && (
          <button
            type="button"
            className={styles.summaryChip}
            data-tone="visual"
            onClick={() => onFilterPages("all")}
          >
            {copy.summaryVisualSim(summary.averageVisualSimilarity)}
          </button>
        )}
      </div>

      {noDiffs && (
        <div className={styles.banner} role="status">
          <CheckCircle2 size={16} aria-hidden="true" />
          <span>
            {copy.identicalBanner}
            {summary.byteIdentical ? " (SHA-256 identical)" : ""}
          </span>
        </div>
      )}

      {summary.scannedPagesCount > 0 && (
        <div className={styles.banner} data-tone="warning" role="status">
          <AlertTriangle size={16} aria-hidden="true" />
          <span>{copy.scannedNotice}</span>
        </div>
      )}
    </div>
  );
}
