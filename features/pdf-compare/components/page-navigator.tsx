"use client";

import { PanelLeftClose, PanelLeftOpen } from "lucide-react";
import { ActionButton } from "@/components/ui/action-button";
import { useI18n } from "@/lib/i18n/context";
import type { Dictionary } from "@/lib/i18n/dictionaries";
import type { MatchStatus, PagePair } from "../types";

type PdfCompareCopy = Dictionary["pdfCompare"];
import styles from "../styles.module.css";

const extraCopyByLocale = {
  en: {
    collapse: "Collapse",
    pageFilters: "Page filters",
    textCount: (n: number) => `${n} text`,
  },
  id: {
    collapse: "Tutup panel",
    pageFilters: "Filter halaman",
    textCount: (n: number) => `${n} teks`,
  },
} as const;

export type PageFilter = "all" | "changed" | MatchStatus;

type Props = {
  copy: PdfCompareCopy;
  pairs: PagePair[];
  activePairId: string;
  filter: PageFilter;
  collapsed: boolean;
  embedded?: boolean;
  onToggleCollapse: () => void;
  onChangeFilter: (filter: PageFilter) => void;
  onSelectPair: (pairId: string) => void;
};

export function PageNavigator({
  copy,
  pairs,
  activePairId,
  filter,
  collapsed,
  embedded = false,
  onToggleCollapse,
  onChangeFilter,
  onSelectPair,
}: Props) {
  const { locale } = useI18n();
  const extra = extraCopyByLocale[locale];
  if (collapsed && !embedded) {
    return (
      <aside className={styles.collapsedRail} aria-label={copy.navigatorTitle}>
        <ActionButton
          iconOnly
          aria-label={copy.navigatorTitle}
          onClick={onToggleCollapse}
        >
          <PanelLeftOpen size={15} />
        </ActionButton>
      </aside>
    );
  }

  const visiblePairs = pairs.filter((p) => {
    if (filter === "all") return true;
    if (filter === "changed") return p.status !== "unchanged";
    return p.status === filter;
  });

  return (
    <aside
      className={embedded ? styles.sidePanelEmbedded : styles.sidePanel}
      aria-label={copy.navigatorTitle}
    >
      {!embedded ? (
        <div className={styles.panelHeader}>
          <span>
            {copy.navigatorTitle} ({visiblePairs.length})
          </span>
          <ActionButton iconOnly aria-label={extra.collapse} onClick={onToggleCollapse}>
            <PanelLeftClose size={14} />
          </ActionButton>
        </div>
      ) : null}

      <div className={styles.filterBar} role="group" aria-label={extra.pageFilters}>
        {(
          [
            ["all", copy.filterAll],
            ["changed", copy.filterChanged],
            ["unchanged", copy.filterUnchanged],
            ["added", copy.filterAdded],
            ["removed", copy.filterRemoved],
          ] as const
        ).map(([key, label]) => (
          <button
            key={key}
            type="button"
            className={styles.filterPill}
            aria-pressed={filter === key}
            onClick={() => onChangeFilter(key)}
          >
            {label}
          </button>
        ))}
      </div>

      <div className={styles.panelScroll}>
        {visiblePairs.map((pair) => (
          <button
            key={pair.pairId}
            type="button"
            className={styles.pageCard}
            aria-current={pair.pairId === activePairId ? "true" : undefined}
            onClick={() => onSelectPair(pair.pairId)}
          >
            <div className={styles.pageCardTop}>
              <span>
                A:{pair.originalPage ?? "—"} → B:{pair.revisedPage ?? "—"}
              </span>
              <span className={styles.statusBadge} data-status={pair.status}>
                {copy.statuses[pair.status]}
              </span>
            </div>
            <div className={styles.fileMeta}>
              {extra.textCount(pair.textChanges.length)}
              {pair.visualDiff
                ? ` · ${pair.visualDiff.changePercent.toFixed(1)}% visual`
                : ""}
            </div>
          </button>
        ))}
      </div>
    </aside>
  );
}
