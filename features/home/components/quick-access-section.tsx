"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { Clock, Settings, Star } from "lucide-react";
import { tools, toolCategoryLabel } from "@/config/tools";
import { ToolIcon } from "@/components/cummon/tool-icon";
import { Snackbar } from "@/components/ui/snackbar";
import { useSnackbar } from "@/hooks/use-snackbar";
import { toolCopy } from "@/config/tools";
import { useI18n } from "@/lib/i18n/context";
import {
  FAVORITE_TOOLS_KEY,
  MAX_RECENT_TOOLS_HOME,
  RECENT_TOOLS_KEY,
  SETTINGS_CHANGE_EVENT,
  getFavoriteTools,
  getRecentTools,
  toggleFavoriteTool,
} from "@/lib/browser/settings";
import styles from "../quick-access.module.css";

type ActiveTab = "favorites" | "recents";

export function QuickAccessSection() {
  const { locale, t } = useI18n();
  const [favoriteSlugs, setFavoriteSlugs] = useState<string[]>([]);
  const [recentSlugs, setRecentSlugs] = useState<string[]>([]);
  const [tab, setTab] = useState<ActiveTab>("favorites");
  const { snackbar, showSnackbar, dismissSnackbar } = useSnackbar();

  useEffect(() => {
    const sync = () => {
      const favs = getFavoriteTools();
      const recents = getRecentTools();
      setFavoriteSlugs(favs);
      setRecentSlugs(recents);
      setTab((prev) => {
        if (prev === "favorites" && favs.length === 0 && recents.length > 0) {
          return "recents";
        }
        return prev;
      });
    };

    sync();

    const handleStorage = (event: StorageEvent) => {
      if (
        event.key === FAVORITE_TOOLS_KEY ||
        event.key === RECENT_TOOLS_KEY ||
        event.key === null
      ) {
        sync();
      }
    };

    window.addEventListener("storage", handleStorage);
    window.addEventListener(SETTINGS_CHANGE_EVENT, sync);
    return () => {
      window.removeEventListener("storage", handleStorage);
      window.removeEventListener(SETTINGS_CHANGE_EVENT, sync);
    };
  }, []);

  const favoriteTools = useMemo(
    () =>
      favoriteSlugs
        .map((slug) => tools.find((tool) => tool.slug === slug))
        .filter((tool): tool is (typeof tools)[number] => Boolean(tool)),
    [favoriteSlugs]
  );

  const recentTools = useMemo(
    () =>
      recentSlugs
        .map((slug) => tools.find((tool) => tool.slug === slug))
        .filter((tool): tool is (typeof tools)[number] => Boolean(tool))
        .slice(0, MAX_RECENT_TOOLS_HOME),
    [recentSlugs]
  );

  if (favoriteTools.length === 0 && recentTools.length === 0) {
    return null;
  }

  const activeItems = tab === "favorites" ? favoriteTools : recentTools;

  return (
    <section
      id="quick-access"
      tabIndex={-1}
      className={`page-width ${styles.section}`}
      aria-label={`${t.nav.favorites} · ${t.nav.recents}`}
    >
      <div className={styles.header}>
        <div className={styles.tabs} role="tablist" aria-label={t.nav.quickLinks}>
          <button
            type="button"
            role="tab"
            aria-selected={tab === "favorites"}
            className={`${styles.tab} ${tab === "favorites" ? styles.tabActive : ""}`}
            onClick={() => setTab("favorites")}
          >
            <Star
              size={14}
              aria-hidden="true"
              fill={tab === "favorites" ? "currentColor" : "none"}
            />
            {t.home.quickAccess.favorites}
            <span className={styles.count}>{favoriteTools.length}</span>
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={tab === "recents"}
            className={`${styles.tab} ${tab === "recents" ? styles.tabActive : ""}`}
            onClick={() => setTab("recents")}
          >
            <Clock size={14} aria-hidden="true" />
            {t.home.quickAccess.recents}
            <span className={styles.count}>{recentTools.length}</span>
          </button>
        </div>

        {tab === "recents" && recentTools.length > 0 && (
          <Link href="/settings" className={styles.clearButton}>
            <Settings size={13} aria-hidden="true" />
            {t.home.quickAccess.clearInSettings}
          </Link>
        )}
      </div>

      {activeItems.length === 0 ? (
        <p className={styles.empty}>
          {tab === "favorites"
            ? t.home.quickAccess.emptyFavorites
            : t.home.quickAccess.emptyRecents}
        </p>
      ) : (
        <div className={styles.grid} role="tabpanel">
          {activeItems.map((entry) => {
            const tool = toolCopy(entry, locale);
            const starred = favoriteSlugs.includes(tool.slug);
            return (
              <div key={tool.slug} className={styles.card}>
                <Link
                  href={`/tools/${tool.slug}`}
                  prefetch={false}
                  className={styles.cardLink}
                >
                  <span className={styles.iconBox} aria-hidden="true">
                    <ToolIcon name={tool.icon} size={18} />
                  </span>
                  <span className={styles.cardMeta}>
                    <span className={styles.cardName}>{tool.name}</span>
                    <span className={styles.cardCategory}>
                      {toolCategoryLabel(tool.category, locale)}
                    </span>
                  </span>
                </Link>
                <button
                  type="button"
                  className={`${styles.starButton} ${starred ? styles.starButtonActive : ""}`}
                  aria-label={
                    starred
                      ? `${t.nav.removeFromFavorites}: ${tool.name}`
                      : `${t.nav.addToFavorites}: ${tool.name}`
                  }
                  aria-pressed={starred}
                  onClick={() => {
                    const added = toggleFavoriteTool(tool.slug);
                    if (added) {
                      showSnackbar(`${tool.name} ${t.nav.addedToFavorites}`, "success");
                    } else {
                      showSnackbar(`${tool.name} ${t.nav.removedFromFavorites}`, "info");
                    }
                  }}
                >
                  <Star
                    size={14}
                    aria-hidden="true"
                    fill={starred ? "currentColor" : "none"}
                  />
                </button>
              </div>
            );
          })}
        </div>
      )}
      <Snackbar snackbar={snackbar} onDismiss={dismissSnackbar} />
    </section>
  );
}
