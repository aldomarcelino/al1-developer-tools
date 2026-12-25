"use client";

import Link from "next/link";
import { useMemo } from "react";
import {
  BookOpen,
  ChevronRight,
  FolderOpen,
  Home,
  Search,
  Settings,
  Share2,
  Star,
} from "lucide-react";
import { ModalDialog } from "@/components/ui/modal-dialog";
import { ToolIcon } from "@/components/cummon/tool-icon";
import { toolCategories } from "@/config/tool-categories";
import {
  availableTools,
  categoryCopy,
  toolCategoriesList,
  toolCopy,
  toolHasCategory,
  type Tool,
} from "@/config/tools";
import { useI18n } from "@/lib/i18n/context";
import styles from "./mobile-tool-more-sheet.module.css";

export const OPEN_TOOL_GUIDE_EVENT = "ramupod:open-tool-guide";

export function MobileToolMoreSheet({
  open,
  onClose,
  tool,
  toolTitle,
  isFavorite,
  onToggleFavorite,
  onOpenSearch,
  onShare,
}: {
  open: boolean;
  onClose: () => void;
  tool?: Tool;
  toolTitle: string;
  isFavorite: boolean;
  onToggleFavorite: () => void;
  onOpenSearch: () => void;
  onShare: () => void;
}) {
  const { locale, t } = useI18n();
  const isId = locale === "id";

  const primaryCategory = useMemo(() => {
    if (!tool) return undefined;
    const catName = toolCategoriesList(tool)[0];
    return toolCategories.find((entry) => entry.name === catName);
  }, [tool]);

  const relatedTools = useMemo(() => {
    if (!tool) return [];
    const toolCats = toolCategoriesList(tool);
    return availableTools
      .filter((entry) => entry.slug !== tool.slug)
      .filter((entry) => toolCats.some((cat) => toolHasCategory(entry, cat)))
      .slice(0, 4);
  }, [tool]);

  const handleOpenGuide = () => {
    onClose();
    window.dispatchEvent(new CustomEvent(OPEN_TOOL_GUIDE_EVENT));
    requestAnimationFrame(() => {
      const target = document.getElementById("tool-guide");
      target?.scrollIntoView({ behavior: "smooth", block: "start" });
    });
  };

  return (
    <ModalDialog
      open={open}
      onClose={onClose}
      title={toolTitle}
      eyebrow={
        primaryCategory
          ? categoryCopy(primaryCategory, locale).filterLabel
          : isId
            ? "Opsi alat"
            : "Tool options"
      }
      bodyClassName={styles.sheetBody}
    >
      <div className={styles.quickGrid}>
        <button
          type="button"
          className={styles.quickTile}
          onClick={() => {
            onClose();
            onOpenSearch();
          }}
        >
          <span className={styles.quickIcon} data-tone="lime" aria-hidden="true">
            <Search size={18} />
          </span>
          <span>{isId ? "Ganti alat" : "Switch tool"}</span>
        </button>

        <button
          type="button"
          className={styles.quickTile}
          onClick={() => {
            onClose();
            onShare();
          }}
        >
          <span className={styles.quickIcon} data-tone="green" aria-hidden="true">
            <Share2 size={18} />
          </span>
          <span>{isId ? "Bagikan" : "Share"}</span>
        </button>

        <button type="button" className={styles.quickTile} onClick={handleOpenGuide}>
          <span className={styles.quickIcon} data-tone="lilac" aria-hidden="true">
            <BookOpen size={18} />
          </span>
          <span>{isId ? "Panduan" : "Guide"}</span>
        </button>

        <button
          type="button"
          className={styles.quickTile}
          aria-pressed={isFavorite}
          onClick={() => {
            onToggleFavorite();
          }}
        >
          <span
            className={styles.quickIcon}
            data-tone={isFavorite ? "lime" : "orange"}
            aria-hidden="true"
          >
            <Star size={18} fill={isFavorite ? "currentColor" : "none"} />
          </span>
          <span>
            {isFavorite
              ? isId
                ? "Tersimpan"
                : "Starred"
              : isId
                ? "Favorit"
                : "Favorite"}
          </span>
        </button>
      </div>

      {relatedTools.length > 0 ? (
        <section className={styles.section} aria-labelledby="tool-more-related">
          <h2 id="tool-more-related" className={styles.sectionTitle}>
            {isId ? "Alat terkait" : "Related tools"}
          </h2>
          <ul className={styles.relatedList}>
            {relatedTools.map((entry) => {
              const copy = toolCopy(entry, locale);
              return (
                <li key={entry.slug}>
                  <Link
                    href={`/tools/${entry.slug}`}
                    prefetch={false}
                    onClick={onClose}
                    className={styles.relatedRow}
                  >
                    <span className={styles.relatedIcon} aria-hidden="true">
                      <ToolIcon name={entry.icon} size={17} />
                    </span>
                    <span className={styles.relatedName}>{copy.name}</span>
                    <ChevronRight
                      size={16}
                      className={styles.relatedChevron}
                      aria-hidden="true"
                    />
                  </Link>
                </li>
              );
            })}
          </ul>
        </section>
      ) : null}

      <div className={styles.navFooter}>
        {primaryCategory ? (
          <Link
            href={`/categories/${primaryCategory.slug}`}
            prefetch={false}
            onClick={onClose}
            className={styles.navChip}
          >
            <FolderOpen size={14} aria-hidden="true" />
            <span>{categoryCopy(primaryCategory, locale).filterLabel}</span>
          </Link>
        ) : null}
        <Link href="/" onClick={onClose} className={styles.navChip}>
          <Home size={14} aria-hidden="true" />
          <span>{t.nav.home}</span>
        </Link>
        <Link href="/settings" onClick={onClose} className={styles.navChip}>
          <Settings size={14} aria-hidden="true" />
          <span>{t.nav.settings}</span>
        </Link>
      </div>
    </ModalDialog>
  );
}
