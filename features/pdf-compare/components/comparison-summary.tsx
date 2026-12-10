"use client";

import { AlertTriangle, CheckCircle2 } from "lucide-react";
import { useI18n } from "@/lib/i18n/context";
import type { Dictionary } from "@/lib/i18n/dictionaries";
import type { ComparisonSummary, MatchStatus } from "../types";

type PdfCompareCopy = Dictionary["pdfCompare"];
import styles from "../styles.module.css";

const extraCopyByLocale = {
  en: {
    summaryAria: "Comparison summary",
    shaIdentical: " (SHA-256 identical)",
  },
  id: {
    summaryAria: "Ringkasan perbandingan",
    shaIdentical: " (SHA-256 identik)",
  },
} as const;

type Props = {
  copy: PdfCompareCopy;
  summary: ComparisonSummary;
  onFilterPages: (filter: "all" | MatchStatus | "changed") => void;
};

export function ComparisonSummaryStrip({ copy, summary, onFilterPages }: Props) {
  const { locale } = useI18n();
  const extra = extraCopyByLocale[locale];
  const noDiffs =
    summary.changedMatchedPages === 0 &&
    summary.totalTextChanges === 0 &&
    summary.addedPages === 0 &&
    summary.removedPages === 0;

  return (
    <div className={styles.root}>
      <div className={styles.summaryStrip} role="region" aria-label={extra.summaryAria}>
        <button
          type="button"
          className={styles.summaryChip}
          data-tone={summary.changedMatchedPages > 0 ? "modified" : undefined}
          onClick={() => onFilterPages("changed")}
        >
          {copy.summaryMatchedChanged
            .replace("{changed}", String(summary.changedMatchedPages))
            .replace("{matched}", String(summary.matchedPages))}
        </button>

        <button
          type="button"
          className={styles.summaryChip}
          data-tone={summary.totalTextChanges > 0 ? "modified" : undefined}
          onClick={() => onFilterPages("changed")}
        >
          {(summary.totalTextChanges === 1
            ? copy.summaryTextChangeSingular
            : copy.summaryTextChangePlural
          ).replace("{n}", String(summary.totalTextChanges))}
        </button>

        <button
          type="button"
          className={styles.summaryChip}
          data-tone={summary.addedPages > 0 ? "added" : undefined}
          onClick={() => onFilterPages("added")}
        >
          {(summary.addedPages === 1
            ? copy.summaryAddedPageSingular
            : copy.summaryAddedPagePlural
          ).replace("{n}", String(summary.addedPages))}
        </button>

        <button
          type="button"
          className={styles.summaryChip}
          data-tone={summary.removedPages > 0 ? "removed" : undefined}
          onClick={() => onFilterPages("removed")}
        >
          {(summary.removedPages === 1
            ? copy.summaryRemovedPageSingular
            : copy.summaryRemovedPagePlural
          ).replace("{n}", String(summary.removedPages))}
        </button>

        {summary.averageVisualSimilarity !== null && (
          <button
            type="button"
            className={styles.summaryChip}
            data-tone="visual"
            onClick={() => onFilterPages("all")}
          >
            {copy.summaryVisualSim.replace(
              "{pct}",
              locale === "id"
                ? summary.averageVisualSimilarity.toLocaleString("id-ID", {
                    minimumFractionDigits: 1,
                    maximumFractionDigits: 1,
                  })
                : summary.averageVisualSimilarity.toFixed(1),
            )}
          </button>
        )}
      </div>

      {noDiffs && (
        <div className={styles.banner} role="status">
          <CheckCircle2 size={16} aria-hidden="true" />
          <span>
            {copy.identicalBanner}
            {summary.byteIdentical ? extra.shaIdentical : ""}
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
