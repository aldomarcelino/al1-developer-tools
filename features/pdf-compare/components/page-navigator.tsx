"use client";

import { PanelLeftClose, PanelLeftOpen } from "lucide-react";
import { ActionButton } from "@/components/ui/action-button";
import type { PdfCompareCopy } from "../lib/i18n";
import type { MatchStatus, PagePair } from "../types";
import styles from "../styles.module.css";

export type PageFilter = "all" | "changed" | MatchStatus;

type Props = {
  copy: PdfCompareCopy;
  pairs: PagePair[];
  activePairId: string;
  filter: PageFilter;
  collapsed: boolean;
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
  onToggleCollapse,
  onChangeFilter,
  onSelectPair,
}: Props) {
  if (collapsed) {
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
    <aside className={styles.sidePanel} aria-label={copy.navigatorTitle}>
      <div className={styles.panelHeader}>
        <span>
          {copy.navigatorTitle} ({visiblePairs.length})
        </span>
        <ActionButton iconOnly aria-label="Collapse" onClick={onToggleCollapse}>
          <PanelLeftClose size={14} />
        </ActionButton>
      </div>

      <div className={styles.filterBar} role="group" aria-label="Page filters">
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
              {pair.textChanges.length} text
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
