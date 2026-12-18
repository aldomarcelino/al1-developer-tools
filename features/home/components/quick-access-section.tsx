"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { Clock, Settings, Sparkles, Star } from "lucide-react";
import { ToolIcon } from "@/components/cummon/tool-icon";
import { SegmentedTabs } from "@/components/ui/segmented-tabs";
import { Snackbar } from "@/components/ui/snackbar";
import { featuredToolSlugs } from "@/config/tool-presentation";
import { availableTools, toolCategoryLabel, toolCopy } from "@/config/tools";
import { useSnackbar } from "@/hooks/use-snackbar";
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

const toolsBySlug = new Map(availableTools.map((tool) => [tool.slug, tool]));

function resolveTools(slugs: readonly string[]) {
  return [...new Set(slugs)].flatMap((slug) => toolsBySlug.get(slug) ?? []);
}

const recommendedTools = resolveTools(featuredToolSlugs);
const tabOrder = ["recents", "favorites"] as const;
type QuickAccessTab = (typeof tabOrder)[number];

export function QuickAccessSection() {
  const { locale, t } = useI18n();
  const copy = t.home.quickAccess;
  const [favoriteSlugs, setFavoriteSlugs] = useState<string[]>([]);
  const [recentSlugs, setRecentSlugs] = useState<string[]>([]);
  const [selectedTab, setSelectedTab] = useState<QuickAccessTab>();
  const { snackbar, showSnackbar, dismissSnackbar } = useSnackbar();

  useEffect(() => {
    const sync = () => {
      setFavoriteSlugs(getFavoriteTools());
      setRecentSlugs(getRecentTools());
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

  const favoriteTools = useMemo(() => resolveTools(favoriteSlugs), [favoriteSlugs]);
  const recentTools = useMemo(
    () => resolveTools(recentSlugs).slice(0, MAX_RECENT_TOOLS_HOME),
    [recentSlugs]
  );

  const hasRecents = recentTools.length > 0;
  const RecentIcon = hasRecents ? Clock : Sparkles;
  const tab =
    selectedTab ?? (!hasRecents && favoriteTools.length ? "favorites" : "recents");
  const activeItems =
    tab === "favorites" ? favoriteTools : hasRecents ? recentTools : recommendedTools;
  const showRecommendations = tab === "recents" && !hasRecents;

  return (
    <section
      id="quick-access"
      tabIndex={-1}
      className={`page-width ${styles.section}`}
      aria-labelledby="quick-access-title"
    >
      <div className={styles.intro}>
        <h2 id="quick-access-title">{hasRecents ? copy.title : copy.firstVisitTitle}</h2>
        <p>{hasRecents ? copy.subtitle : copy.firstVisitSubtitle}</p>
      </div>

      <div className={styles.workspace}>
        <div className={styles.header}>
          <SegmentedTabs<QuickAccessTab>
            value={tab}
            onChange={setSelectedTab}
            idPrefix="quick-access"
            ariaLabel={t.nav.quickLinks}
            options={[
              {
                value: "recents",
                label: (
                  <>
                    <RecentIcon size={14} aria-hidden="true" />
                    {hasRecents ? copy.recents : copy.recommended}
                  </>
                ),
                badge: hasRecents ? recentTools.length : undefined,
              },
              {
                value: "favorites",
                label: (
                  <>
                    <Star size={14} aria-hidden="true" />
                    {copy.favorites}
                  </>
                ),
                badge: favoriteTools.length || undefined,
              },
            ]}
          />

          {tab === "recents" && hasRecents && (
            <Link href="/settings" className={styles.clearButton}>
              <Settings size={13} aria-hidden="true" />
              {copy.clearInSettings}
            </Link>
          )}
        </div>

        {tabOrder.map((panel) => (
          <div
            key={panel}
            id={`quick-access-panel-${panel}`}
            role="tabpanel"
            aria-labelledby={`quick-access-tab-${panel}`}
            hidden={tab !== panel}
            tabIndex={tab === panel && activeItems.length === 0 ? 0 : undefined}
          >
            {tab === panel &&
              (activeItems.length === 0 ? (
                <p className={styles.empty}>{copy.emptyFavorites}</p>
              ) : (
                <ul
                  className={`${styles.grid} ${showRecommendations ? styles.recommendations : ""}`}
                >
                  {activeItems.map((entry) => {
                    const tool = toolCopy(entry, locale);
                    const starred = favoriteSlugs.includes(tool.slug);
                    return (
                      <li key={tool.slug} className={styles.card}>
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
                            setSelectedTab(tab);
                            const added = toggleFavoriteTool(tool.slug);
                            if (added) {
                              showSnackbar(
                                `${tool.name} ${t.nav.addedToFavorites}`,
                                "success"
                              );
                            } else {
                              showSnackbar(
                                `${tool.name} ${t.nav.removedFromFavorites}`,
                                "info"
                              );
                            }
                          }}
                        >
                          <Star
                            size={14}
                            aria-hidden="true"
                            fill={starred ? "currentColor" : "none"}
                          />
                        </button>
                      </li>
                    );
                  })}
                </ul>
              ))}
          </div>
        ))}
      </div>
      <Snackbar snackbar={snackbar} onDismiss={dismissSnackbar} />
    </section>
  );
}
