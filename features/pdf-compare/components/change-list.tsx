"use client";

import { useMemo, useState } from "react";
import { ChevronLeft, ChevronRight, Copy, PanelRightClose, PanelRightOpen } from "lucide-react";
import { ActionButton } from "@/components/ui/action-button";
import { useI18n } from "@/lib/i18n/context";
import type { Dictionary } from "@/lib/i18n/dictionaries";
import type { ChangeCategory, DetectedChange } from "../types";

type PdfCompareCopy = Dictionary["pdfCompare"];
import styles from "../styles.module.css";

const extraCopyByLocale = {
  en: {
    collapse: "Collapse",
    copyChange: "Copy change",
    categories: {
      all: "all",
      modified: "modified",
      added: "added",
      removed: "removed",
      visual: "visual",
      "page-added": "page added",
      "page-removed": "page removed",
    } satisfies Record<"all" | ChangeCategory, string>,
  },
  id: {
    collapse: "Tutup panel",
    copyChange: "Salin perubahan",
    categories: {
      all: "semua",
      modified: "diubah",
      added: "ditambah",
      removed: "dihapus",
      visual: "visual",
      "page-added": "halaman ditambah",
      "page-removed": "halaman dihapus",
    } satisfies Record<"all" | ChangeCategory, string>,
  },
} as const;

type Props = {
  copy: PdfCompareCopy;
  changes: DetectedChange[];
  activeChangeId: string | null;
  collapsed: boolean;
  onToggleCollapse: () => void;
  onSelectChange: (change: DetectedChange) => void;
  onPrevChange: () => void;
  onNextChange: () => void;
  onCopyChange: (change: DetectedChange) => void;
};

export function ChangeListPanel({
  copy,
  changes,
  activeChangeId,
  collapsed,
  onToggleCollapse,
  onSelectChange,
  onPrevChange,
  onNextChange,
  onCopyChange,
}: Props) {
  const { locale } = useI18n();
  const extra = extraCopyByLocale[locale];
  const [query, setQuery] = useState("");
  const [categoryFilter, setCategoryFilter] = useState<"all" | ChangeCategory>("all");

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return changes.filter((c) => {
      if (categoryFilter !== "all" && c.category !== categoryFilter) return false;
      if (!q) return true;
      return (
        c.beforeText.toLowerCase().includes(q) ||
        c.afterText.toLowerCase().includes(q) ||
        c.category.toLowerCase().includes(q)
      );
    });
  }, [changes, query, categoryFilter]);

  if (collapsed) {
    return (
      <aside className={styles.collapsedRail} aria-label={copy.changesTitle}>
        <ActionButton
          iconOnly
          aria-label={copy.changesTitle}
          onClick={onToggleCollapse}
        >
          <PanelRightOpen size={15} />
        </ActionButton>
      </aside>
    );
  }

  return (
    <aside className={styles.sidePanel} aria-label={copy.changesTitle}>
      <div className={styles.panelHeader}>
        <span>
          {copy.changesTitle} ({filtered.length})
        </span>
        <div className={styles.footerGroup}>
          <ActionButton
            iconOnly
            aria-label={copy.prevChange}
            disabled={!changes.length}
            onClick={onPrevChange}
          >
            <ChevronLeft size={14} />
          </ActionButton>
          <ActionButton
            iconOnly
            aria-label={copy.nextChange}
            disabled={!changes.length}
            onClick={onNextChange}
          >
            <ChevronRight size={14} />
          </ActionButton>
          <ActionButton iconOnly aria-label={extra.collapse} onClick={onToggleCollapse}>
            <PanelRightClose size={14} />
          </ActionButton>
        </div>
      </div>

      <div className={styles.filterBar}>
        <input
          type="search"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder={copy.searchChangesPlaceholder}
          aria-label={copy.searchChangesPlaceholder}
          className={styles.colFilterInput}
        />
        {(["all", "modified", "added", "removed", "visual"] as const).map((cat) => (
          <button
            key={cat}
            type="button"
            className={styles.filterPill}
            aria-pressed={categoryFilter === cat}
            onClick={() => setCategoryFilter(cat)}
          >
            {extra.categories[cat]}
          </button>
        ))}
      </div>

      <div className={styles.panelScroll}>
        {!filtered.length ? (
          <p className={styles.dropDesc}>{copy.noChangesFound}</p>
        ) : (
          filtered.map((chg) => (
            <div
              key={chg.id}
              className={styles.changeItem}
              role="button"
              tabIndex={0}
              aria-current={chg.id === activeChangeId ? "true" : undefined}
              onClick={() => onSelectChange(chg)}
              onKeyDown={(e) => {
                if (e.key === "Enter" || e.key === " ") {
                  e.preventDefault();
                  onSelectChange(chg);
                }
              }}
            >
              <div className={styles.changeHeader}>
                <span>
                  A:{chg.originalPage ?? "—"} → B:{chg.revisedPage ?? "—"} · {extra.categories[chg.category]}
                </span>
                <ActionButton
                  iconOnly
                  aria-label={extra.copyChange}
                  onClick={(e) => {
                    e.stopPropagation();
                    onCopyChange(chg);
                  }}
                >
                  <Copy size={12} />
                </ActionButton>
              </div>
              {chg.beforeText && (
                <div className={styles.beforeSnippet}>{chg.beforeText}</div>
              )}
              {chg.afterText && (
                <div className={styles.afterSnippet}>{chg.afterText}</div>
              )}
            </div>
          ))
        )}
      </div>
    </aside>
  );
}
