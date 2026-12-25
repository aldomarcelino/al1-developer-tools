"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import {
  ArrowDown,
  ArrowDownAZ,
  ArrowLeft,
  ArrowRight,
  ArrowUpRight,
  ChevronRight,
  Clock,
  Flame,
  ShieldCheck,
  Star,
  TrendingUp,
} from "lucide-react";
import { categoryCopy, isFeaturedTool, toolCopy, type Tool } from "@/config/tools";
import { toolCategories } from "@/config/tool-categories";
import { ToolIcon } from "@/components/cummon/tool-icon";
import { Snackbar } from "@/components/ui/snackbar";
import { useSnackbar } from "@/hooks/use-snackbar";
import { ToolCard } from "@/features/home/components/tool-card";
import { WebhookPreviewCard } from "@/features/home/components/webhook-preview-card";
import { useI18n } from "@/lib/i18n/context";
import { CSS_TOKENS } from "@/lib/brand-colors";
import {
  FAVORITE_TOOLS_KEY,
  RECENT_TOOLS_KEY,
  SETTINGS_CHANGE_EVENT,
  TOOL_USAGE_COUNTS_KEY,
  getFavoriteTools,
  getRecentTools,
  getTopUsedTools,
  toggleFavoriteTool,
} from "@/lib/browser/settings";
import homeStyles from "@/features/home/styles.module.css";
import styles from "@/features/home/categories.module.css";

type ToolCategoryGroup = (typeof toolCategories)[number];
type AccentTone = "green" | "lime" | "orange" | "lilac";

type SpotlightBadgeKind = "most-used" | "recent" | "favorite" | "top-pick";

interface SpotlightEntry {
  tool: Tool;
  kind: SpotlightBadgeKind;
  count?: number;
}

const ACCENT_CYCLE: readonly AccentTone[] = ["green", "orange", "lime", "lilac"];

function getCategoryAccent(slug: string): AccentTone {
  const index = toolCategories.findIndex((item) => item.slug === slug);
  return index >= 0 ? ACCENT_CYCLE[index % ACCENT_CYCLE.length] : "green";
}

function CategoryArtwork({
  slug,
  icon,
}: {
  slug: string;
  icon: ToolCategoryGroup["icon"];
}) {
  switch (slug) {
    case "image":
      return (
        <svg viewBox="0 0 300 210" className={styles.artworkSvg} aria-hidden="true">
          <rect
            x="20"
            y="20"
            width="260"
            height="170"
            rx="20"
            fill={CSS_TOKENS.white}
            stroke="var(--ink)"
            strokeWidth="2"
          />
          <rect
            x="34"
            y="34"
            width="154"
            height="112"
            rx="12"
            fill="var(--palette-lime)"
            stroke="var(--ink)"
            strokeWidth="1.8"
          />
          <circle
            cx="74"
            cy="68"
            r="14"
            fill="var(--palette-orange)"
            stroke="var(--ink)"
            strokeWidth="1.8"
          />
          <path
            d="M44 134 L86 88 L116 116 L144 94 L178 134 Z"
            fill="var(--palette-green)"
            stroke="var(--ink)"
            strokeWidth="1.8"
            strokeLinejoin="round"
          />
          <rect
            x="30"
            y="30"
            width="9"
            height="9"
            rx="2"
            fill={CSS_TOKENS.white}
            stroke="var(--ink)"
            strokeWidth="1.8"
          />
          <rect
            x="183"
            y="30"
            width="9"
            height="9"
            rx="2"
            fill={CSS_TOKENS.white}
            stroke="var(--ink)"
            strokeWidth="1.8"
          />
          <rect
            x="30"
            y="141"
            width="9"
            height="9"
            rx="2"
            fill={CSS_TOKENS.white}
            stroke="var(--ink)"
            strokeWidth="1.8"
          />
          <rect
            x="183"
            y="141"
            width="9"
            height="9"
            rx="2"
            fill={CSS_TOKENS.white}
            stroke="var(--ink)"
            strokeWidth="1.8"
          />
          <rect
            x="202"
            y="34"
            width="64"
            height="32"
            rx="9"
            fill="var(--palette-lilac)"
            stroke="var(--ink)"
            strokeWidth="1.8"
          />
          <text
            x="234"
            y="54"
            textAnchor="middle"
            fontSize="11"
            fontWeight="800"
            fill="var(--ink)"
          >
            PNG
          </text>
          <rect
            x="202"
            y="74"
            width="64"
            height="32"
            rx="9"
            fill="var(--palette-orange)"
            stroke="var(--ink)"
            strokeWidth="1.8"
          />
          <text
            x="234"
            y="94"
            textAnchor="middle"
            fontSize="11"
            fontWeight="800"
            fill="var(--ink)"
          >
            WEBP
          </text>
          <rect
            x="202"
            y="114"
            width="64"
            height="32"
            rx="9"
            fill={CSS_TOKENS.white}
            stroke="var(--ink)"
            strokeWidth="1.8"
          />
          <text
            x="234"
            y="134"
            textAnchor="middle"
            fontSize="11"
            fontWeight="800"
            fill="var(--ink)"
          >
            JPG
          </text>
          <line
            x1="36"
            y1="166"
            x2="264"
            y2="166"
            stroke="var(--ink)"
            strokeWidth="2.5"
            strokeLinecap="round"
          />
          <circle
            cx="164"
            cy="166"
            r="6.5"
            fill="var(--palette-orange)"
            stroke="var(--ink)"
            strokeWidth="2"
          />
        </svg>
      );

    case "documents":
      return (
        <svg viewBox="0 0 300 210" className={styles.artworkSvg} aria-hidden="true">
          <rect
            x="68"
            y="26"
            width="136"
            height="160"
            rx="14"
            fill="var(--palette-lilac)"
            stroke="var(--ink)"
            strokeWidth="2"
            transform="rotate(-6 136 106)"
          />
          <rect
            x="92"
            y="22"
            width="138"
            height="164"
            rx="14"
            fill={CSS_TOKENS.white}
            stroke="var(--ink)"
            strokeWidth="2"
          />
          <rect
            x="112"
            y="42"
            width="54"
            height="24"
            rx="6"
            fill="var(--palette-orange)"
            stroke="var(--ink)"
            strokeWidth="1.8"
          />
          <text
            x="139"
            y="58"
            textAnchor="middle"
            fontSize="11"
            fontWeight="800"
            fill="var(--ink)"
          >
            PDF
          </text>
          <line
            x1="112"
            y1="86"
            x2="208"
            y2="86"
            stroke="var(--ink)"
            strokeWidth="3"
            strokeLinecap="round"
          />
          <line
            x1="112"
            y1="106"
            x2="196"
            y2="106"
            stroke="var(--ink)"
            strokeWidth="3"
            strokeLinecap="round"
          />
          <line
            x1="112"
            y1="126"
            x2="180"
            y2="126"
            stroke="var(--ink)"
            strokeWidth="3"
            strokeLinecap="round"
          />
          <rect
            x="112"
            y="144"
            width="96"
            height="24"
            rx="7"
            fill="var(--palette-green)"
            stroke="var(--ink)"
            strokeWidth="1.8"
          />
        </svg>
      );

    case "developer":
    case "data":
      return (
        <svg viewBox="0 0 300 210" className={styles.artworkSvg} aria-hidden="true">
          <rect x="24" y="24" width="252" height="162" rx="18" fill="var(--ink)" />
          <circle cx="48" cy="46" r="5" fill="var(--palette-orange)" />
          <circle cx="64" cy="46" r="5" fill="var(--palette-lime)" />
          <circle cx="80" cy="46" r="5" fill="var(--palette-green)" />
          <rect x="42" y="70" width="92" height="14" rx="4" fill="var(--palette-lime)" />
          <rect
            x="144"
            y="70"
            width="76"
            height="14"
            rx="4"
            fill="var(--palette-lilac)"
          />
          <rect
            x="62"
            y="96"
            width="124"
            height="14"
            rx="4"
            fill="var(--palette-green)"
          />
          <rect x="62" y="122" width="158" height="14" rx="4" fill={CSS_TOKENS.white} />
          <rect
            x="42"
            y="148"
            width="72"
            height="14"
            rx="4"
            fill="var(--palette-orange)"
          />
        </svg>
      );

    case "design":
      return (
        <svg viewBox="0 0 300 210" className={styles.artworkSvg} aria-hidden="true">
          <rect
            x="24"
            y="24"
            width="252"
            height="162"
            rx="18"
            fill={CSS_TOKENS.white}
            stroke="var(--ink)"
            strokeWidth="2"
          />
          <rect
            x="40"
            y="40"
            width="50"
            height="50"
            rx="12"
            fill="var(--palette-lime)"
            stroke="var(--ink)"
            strokeWidth="1.8"
          />
          <rect
            x="98"
            y="40"
            width="50"
            height="50"
            rx="12"
            fill="var(--palette-lilac)"
            stroke="var(--ink)"
            strokeWidth="1.8"
          />
          <rect
            x="156"
            y="40"
            width="50"
            height="50"
            rx="12"
            fill="var(--palette-green)"
            stroke="var(--ink)"
            strokeWidth="1.8"
          />
          <rect
            x="214"
            y="40"
            width="46"
            height="50"
            rx="12"
            fill="var(--palette-orange)"
            stroke="var(--ink)"
            strokeWidth="1.8"
          />
          <path
            d="M44 152 C92 104, 182 172, 254 114"
            fill="none"
            stroke="var(--ink)"
            strokeWidth="3"
            strokeLinecap="round"
          />
          <circle
            cx="44"
            cy="152"
            r="6"
            fill="var(--palette-lime)"
            stroke="var(--ink)"
            strokeWidth="2"
          />
          <circle
            cx="149"
            cy="136"
            r="6"
            fill="var(--palette-orange)"
            stroke="var(--ink)"
            strokeWidth="2"
          />
          <circle
            cx="254"
            cy="114"
            r="6"
            fill="var(--palette-green)"
            stroke="var(--ink)"
            strokeWidth="2"
          />
        </svg>
      );

    default:
      return (
        <div className={styles.artworkFallback}>
          <div className={styles.artworkOrbit} aria-hidden="true">
            <span className={styles.artworkTileMain}>
              <ToolIcon name={icon} size={36} />
            </span>
            <span className={`${styles.artworkDot} ${styles.artworkDotOne}`} />
            <span className={`${styles.artworkDot} ${styles.artworkDotTwo}`} />
            <span className={`${styles.artworkDot} ${styles.artworkDotThree}`} />
          </div>
        </div>
      );
  }
}

export function CategoryPageView({ category }: { category: ToolCategoryGroup }) {
  const { locale, t } = useI18n();
  const copy = categoryCopy(category, locale);
  const count = category.tools.length;
  const accent = getCategoryAccent(category.slug);
  const { snackbar, showSnackbar, dismissSnackbar } = useSnackbar();

  const [recentSlugs, setRecentSlugs] = useState<string[]>([]);
  const [favoriteSlugs, setFavoriteSlugs] = useState<string[]>([]);
  const [topUsed, setTopUsed] = useState<Array<{ slug: string; count: number }>>([]);
  const [mobileFilter, setMobileFilter] = useState<"all" | "featured" | "favorites">(
    "all"
  );
  const [mobileSortAz, setMobileSortAz] = useState(false);
  const categoryRailRef = useRef<HTMLElement>(null);

  useEffect(() => {
    setMobileFilter("all");
    setMobileSortAz(false);
    const rail = categoryRailRef.current;
    if (!rail) return;
    const activeEl = rail.querySelector<HTMLElement>('[aria-current="page"]');
    if (!activeEl) return;
    const targetLeft =
      activeEl.offsetLeft - rail.clientWidth / 2 + activeEl.clientWidth / 2;
    rail.scrollTo({ left: Math.max(0, targetLeft), behavior: "instant" });
  }, [category.slug]);

  useEffect(() => {
    const sync = () => {
      setRecentSlugs(getRecentTools());
      setFavoriteSlugs(getFavoriteTools());
      setTopUsed(getTopUsedTools());
    };

    sync();

    const handleStorage = (event: StorageEvent) => {
      if (
        event.key === RECENT_TOOLS_KEY ||
        event.key === FAVORITE_TOOLS_KEY ||
        event.key === TOOL_USAGE_COUNTS_KEY ||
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

  const categoryToolMap = useMemo(
    () => new Map(category.tools.map((tool) => [tool.slug, tool])),
    [category.tools]
  );

  // Extract unique highlight tags across tools in this category for the hero summary strip
  const categoryCapabilities = useMemo(() => {
    const seen = new Set<string>();
    const list: string[] = [];
    for (const tool of category.tools) {
      const tc = toolCopy(tool, locale);
      for (const h of tc.highlights ?? []) {
        const key = h.toLowerCase();
        if (!seen.has(key)) {
          seen.add(key);
          list.push(h);
        }
        if (list.length >= 4) return list;
      }
    }
    return list;
  }, [category.tools, locale]);

  // Latest recently used tool within this category for instant hero resume CTA
  const lastUsedInCategory = useMemo(() => {
    for (const slug of recentSlugs) {
      const found = categoryToolMap.get(slug);
      if (found) return found;
    }
    return null;
  }, [recentSlugs, categoryToolMap]);

  // Prefer personal activity before filling open slots in category order.
  const { spotlightItems, hasPersonalActivity } = useMemo(() => {
    const picked = new Map<string, SpotlightEntry>();

    // 1. Most used in this category (count >= 2 first, or top used)
    for (const entry of topUsed) {
      if (picked.size >= 3) break;
      const tool = categoryToolMap.get(entry.slug);
      if (tool && entry.count >= 2 && !picked.has(tool.slug)) {
        picked.set(tool.slug, { tool, kind: "most-used", count: entry.count });
      }
    }

    // 2. Recently used in this category
    for (const slug of recentSlugs) {
      if (picked.size >= 3) break;
      const tool = categoryToolMap.get(slug);
      if (tool && !picked.has(tool.slug)) {
        picked.set(tool.slug, { tool, kind: "recent" });
      }
    }

    // 3. Favorited in this category
    for (const slug of favoriteSlugs) {
      if (picked.size >= 3) break;
      const tool = categoryToolMap.get(slug);
      if (tool && !picked.has(tool.slug)) {
        picked.set(tool.slug, { tool, kind: "favorite" });
      }
    }

    const personalCount = picked.size;

    for (const tool of category.tools) {
      if (picked.size >= 3) break;
      if (!picked.has(tool.slug)) {
        picked.set(tool.slug, { tool, kind: "top-pick" });
      }
    }

    return {
      spotlightItems: Array.from(picked.values()),
      hasPersonalActivity: personalCount > 0,
    };
  }, [category.tools, categoryToolMap, topUsed, recentSlugs, favoriteSlugs]);

  const relatedCategories = useMemo(() => {
    const idx = toolCategories.findIndex((item) => item.slug === category.slug);
    const ordered = [
      ...toolCategories.slice(idx + 1),
      ...toolCategories.slice(0, Math.max(0, idx)),
    ];
    return ordered.filter((item) => item.tools.length > 0).slice(0, 4);
  }, [category.slug]);

  const featuredCount = useMemo(
    () => category.tools.filter((tool) => isFeaturedTool(tool.slug)).length,
    [category.tools]
  );

  const categoryFavoriteCount = useMemo(
    () => category.tools.filter((tool) => favoriteSlugs.includes(tool.slug)).length,
    [category.tools, favoriteSlugs]
  );

  const displayedTools = useMemo(() => {
    let list = category.tools;
    if (mobileFilter === "featured") {
      list = list.filter((tool) => isFeaturedTool(tool.slug));
    } else if (mobileFilter === "favorites") {
      list = list.filter((tool) => favoriteSlugs.includes(tool.slug));
    }
    if (mobileSortAz) {
      return [...list].sort((a, b) =>
        toolCopy(a, locale).name.localeCompare(toolCopy(b, locale).name)
      );
    }
    return list;
  }, [category.tools, favoriteSlugs, locale, mobileFilter, mobileSortAz]);

  const isId = locale === "id";

  return (
    <div className={`${homeStyles.scope} ${styles.page}`} data-accent={accent}>
      {/* Sticky 13-Category Switcher Rail (mobile only) */}
      <nav
        ref={categoryRailRef}
        className={styles.mobileCategoryRail}
        aria-label={t.categories.allCategories}
      >
        {toolCategories
          .filter((item) => item.tools.length > 0)
          .map((item) => {
            const itemCopy = categoryCopy(item, locale);
            const active = item.slug === category.slug;
            return (
              <Link
                key={item.slug}
                href={`/categories/${item.slug}`}
                prefetch={false}
                aria-current={active ? "page" : undefined}
                data-accent={getCategoryAccent(item.slug)}
                className={styles.mobileCategoryPill}
              >
                <ToolIcon name={item.icon} size={14} />
                <span>{itemCopy.filterLabel}</span>
                <span className={styles.mobileCategoryPillCount}>
                  {item.tools.length}
                </span>
              </Link>
            );
          })}
      </nav>

      <header className={`page-width ${styles.intro}`}>
        <Link href="/#tools" className={styles.back}>
          <ArrowLeft size={15} aria-hidden="true" />
          <span>{t.categories.allCategories}</span>
        </Link>

        {/* Clean Editorial Bento Hero (No search bar, no category list) */}
        <div className={styles.bentoHero}>
          <div className={styles.heroMainCard}>
            <div className={styles.heroMainTop}>
              <div className={styles.badgeRow}>
                <span className={styles.badge}>
                  <span className={styles.badgeIcon} aria-hidden="true">
                    <ToolIcon name={category.icon} size={14} />
                  </span>
                  {copy.filterLabel}
                </span>

                <span className={styles.mobileCountPill}>
                  {count} {count === 1 ? t.common.tool : t.common.tools}
                </span>

                <span className={styles.privacyMeta}>
                  <ShieldCheck size={14} aria-hidden="true" />
                  {t.categories.localPrivacy}
                </span>
              </div>

              <h1>{copy.title}</h1>
              <p className={styles.description}>{copy.description}</p>
            </div>

            {count > 0 ? (
              <div className={styles.heroActionRow}>
                <a href="#category-tools-title" className={styles.heroPrimaryBtn}>
                  <span>
                    {t.categories.browseToolsCta.replace("{count}", String(count))}
                  </span>
                  <ArrowDown size={15} aria-hidden="true" />
                </a>

                {lastUsedInCategory ? (
                  <Link
                    href={`/tools/${lastUsedInCategory.slug}`}
                    className={styles.heroResumeLink}
                  >
                    <Clock size={14} aria-hidden="true" />
                    <span>
                      {t.categories.resumeLastTool.replace(
                        "{tool}",
                        toolCopy(lastUsedInCategory, locale).name
                      )}
                    </span>
                    <ArrowRight size={14} aria-hidden="true" />
                  </Link>
                ) : null}
              </div>
            ) : null}
          </div>

          <div className={styles.heroArtworkCard}>
            <div className={styles.heroArtworkStage} aria-hidden="true">
              <CategoryArtwork slug={category.slug} icon={category.icon} />
            </div>

            {categoryCapabilities.length > 0 ? (
              <div className={styles.capabilityRow} aria-label={t.categories.keyFeatures}>
                {categoryCapabilities.map((cap) => (
                  <span key={cap} className={styles.capabilityChip}>
                    {cap}
                  </span>
                ))}
              </div>
            ) : null}
          </div>
        </div>
      </header>

      {/* Top & Recently Used Spotlight + Full Tool Grid */}
      <section
        className={`tool-discovery ${styles.results}`}
        aria-labelledby="category-tools-title"
      >
        <div className="page-width">
          {/* Top / Most Used / Recently Used Spotlight Strip */}
          {spotlightItems.length > 0 ? (
            <div className={styles.spotlightBlock}>
              <div className={styles.spotlightHeader}>
                <div>
                  <h2 className={styles.spotlightTitle}>
                    <span className={styles.spotlightTitleDot} aria-hidden="true" />
                    {hasPersonalActivity
                      ? t.categories.spotlightPersonalTitle.replace(
                          "{category}",
                          copy.filterLabel
                        )
                      : t.categories.spotlightTopTitle.replace(
                          "{category}",
                          copy.filterLabel
                        )}
                  </h2>
                  <p className={styles.spotlightDesc}>
                    {hasPersonalActivity
                      ? t.categories.spotlightPersonalDesc.replace(
                          "{category}",
                          copy.filterLabel
                        )
                      : t.categories.spotlightTopDesc}
                  </p>
                </div>
              </div>

              <div className={styles.spotlightGrid}>
                {spotlightItems.map(({ tool, kind, count: useCount }) => {
                  const tc = toolCopy(tool, locale);
                  const starred = favoriteSlugs.includes(tool.slug);
                  const badgeLabel =
                    kind === "most-used"
                      ? t.categories.badgeMostUsed.replace(
                          "{count}",
                          String(useCount ?? 2)
                        )
                      : kind === "recent"
                        ? t.categories.badgeRecent
                        : kind === "favorite"
                          ? t.categories.badgeStarred
                          : t.categories.badgeTopPick;

                  return (
                    <article
                      key={tool.slug}
                      className={styles.spotlightCard}
                      data-kind={kind}
                    >
                      <div className={styles.spotlightTopRow}>
                        <span className={styles.spotlightBadge} data-kind={kind}>
                          {kind === "most-used" ? (
                            <Flame size={12} aria-hidden="true" />
                          ) : kind === "recent" ? (
                            <Clock size={12} aria-hidden="true" />
                          ) : kind === "favorite" ? (
                            <Star size={12} fill="currentColor" aria-hidden="true" />
                          ) : (
                            <TrendingUp size={12} aria-hidden="true" />
                          )}
                          {badgeLabel}
                        </span>

                        <button
                          type="button"
                          className={`${styles.spotlightStarBtn} ${
                            starred ? styles.spotlightStarActive : ""
                          }`}
                          aria-label={
                            starred
                              ? `${t.nav.removeFromFavorites}: ${tc.name}`
                              : `${t.nav.addToFavorites}: ${tc.name}`
                          }
                          aria-pressed={starred}
                          onClick={() => {
                            const added = toggleFavoriteTool(tool.slug);
                            showSnackbar(
                              added
                                ? `${tc.name} ${t.nav.addedToFavorites}`
                                : `${tc.name} ${t.nav.removedFromFavorites}`,
                              added ? "success" : "info"
                            );
                          }}
                        >
                          <Star
                            size={14}
                            fill={starred ? "currentColor" : "none"}
                            aria-hidden="true"
                          />
                        </button>
                      </div>

                      <Link
                        href={`/tools/${tool.slug}`}
                        className={styles.spotlightCardLink}
                      >
                        <div className={styles.spotlightIdentity}>
                          <span className={styles.spotlightIconBox} aria-hidden="true">
                            <ToolIcon name={tool.icon} size={20} />
                          </span>
                          <div className={styles.spotlightTextCol}>
                            <h3 className={styles.spotlightName}>{tc.name}</h3>
                            <p className={styles.spotlightSummary}>{tc.description}</p>
                          </div>
                        </div>

                        <span className={styles.spotlightFooter}>
                          <span>{t.categories.openTool}</span>
                          <ArrowUpRight size={14} aria-hidden="true" />
                        </span>
                      </Link>
                    </article>
                  );
                })}
              </div>
            </div>
          ) : null}

          {/* All Category Tools (<ToolCard> preserved untouched) */}
          <div className={`section-top ${styles.resultsHeader}`}>
            <div>
              <h2 id="category-tools-title">
                {count > 0 ? t.categories.chooseTool : t.categories.comingSoon}
              </h2>
              <p>
                {count > 0 ? t.categories.chooseToolDesc : t.categories.emptyCategoryDesc}
              </p>
            </div>
          </div>

          {count > 1 ? (
            <div
              className={styles.mobileFilterBar}
              role="toolbar"
              aria-label={isId ? "Filter alat kategori" : "Filter category tools"}
            >
              <div className={styles.mobileFilterChips}>
                <button
                  type="button"
                  aria-pressed={mobileFilter === "all"}
                  className={styles.mobileFilterChip}
                  onClick={() => setMobileFilter("all")}
                >
                  {isId ? "Semua" : "All"}
                  <span className={styles.mobileFilterCount}>{count}</span>
                </button>
                {featuredCount > 0 ? (
                  <button
                    type="button"
                    aria-pressed={mobileFilter === "featured"}
                    className={styles.mobileFilterChip}
                    onClick={() => setMobileFilter("featured")}
                  >
                    {t.categories.featured}
                    <span className={styles.mobileFilterCount}>{featuredCount}</span>
                  </button>
                ) : null}
                <button
                  type="button"
                  aria-pressed={mobileFilter === "favorites"}
                  className={styles.mobileFilterChip}
                  onClick={() => setMobileFilter("favorites")}
                >
                  <Star size={12} aria-hidden="true" />
                  {t.nav.favorites}
                  {categoryFavoriteCount > 0 ? (
                    <span className={styles.mobileFilterCount}>
                      {categoryFavoriteCount}
                    </span>
                  ) : null}
                </button>
              </div>
              <button
                type="button"
                aria-pressed={mobileSortAz}
                aria-label={isId ? "Urutkan A sampai Z" : "Sort A to Z"}
                className={styles.mobileSortBtn}
                onClick={() => setMobileSortAz((prev) => !prev)}
              >
                <ArrowDownAZ size={14} aria-hidden="true" />
                <span>A–Z</span>
              </button>
            </div>
          ) : null}

          {displayedTools.length === 0 && mobileFilter !== "all" ? (
            <div className={styles.mobileEmptyFilter}>
              <p>
                {isId
                  ? "Belum ada alat favorit di kategori ini."
                  : "No favorite tools in this category yet."}
              </p>
              <button
                type="button"
                className={styles.mobileFilterReset}
                onClick={() => setMobileFilter("all")}
              >
                {isId ? "Tampilkan semua alat" : "Show all tools"}
              </button>
            </div>
          ) : (
            <div className={`tool-grid ${styles.toolGrid}`}>
              {displayedTools.map((tool) => (
                <ToolCard key={tool.slug} tool={tool} />
              ))}
            </div>
          )}

          {category.slug === "developer" && <WebhookPreviewCard />}
        </div>
      </section>

      {/* Bottom Cross-Navigation */}
      <footer className={`page-width ${styles.footer}`}>
        <div className={styles.relatedHeader}>
          <h2 className={styles.relatedTitle}>{t.categories.exploreRelated}</h2>
          <Link href="/#tools" className={styles.back}>
            <ArrowLeft size={15} aria-hidden="true" />
            <span>{t.categories.browseAllCategories}</span>
          </Link>
        </div>

        <div className={styles.relatedGrid}>
          {relatedCategories.map((item) => {
            const itemCopy = categoryCopy(item, locale);
            const itemAccent = getCategoryAccent(item.slug);
            return (
              <Link
                key={item.slug}
                href={`/categories/${item.slug}`}
                prefetch={false}
                className={styles.relatedCard}
                data-accent={itemAccent}
              >
                <span className={styles.relatedIcon} aria-hidden="true">
                  <ToolIcon name={item.icon} size={18} />
                </span>
                <span className={styles.relatedMeta}>
                  <span className={styles.relatedName}>{itemCopy.filterLabel}</span>
                  <span className={styles.relatedCount}>
                    {item.tools.length}{" "}
                    {item.tools.length === 1 ? t.common.tool : t.common.tools}
                  </span>
                </span>
                <ChevronRight
                  size={16}
                  className={styles.relatedChevron}
                  aria-hidden="true"
                />
              </Link>
            );
          })}
        </div>
      </footer>

      <Snackbar snackbar={snackbar} onDismiss={dismissSnackbar} />
    </div>
  );
}
