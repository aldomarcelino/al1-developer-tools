"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import {
  Briefcase,
  ChevronRight,
  Clapperboard,
  Clock,
  Code2,
  GraduationCap,
  Heart,
  Info,
  Search,
  Settings,
  Sparkles,
  Star,
} from "lucide-react";
import { ModalDialog } from "@/components/ui/modal-dialog";
import { SegmentedTabs } from "@/components/ui/segmented-tabs";
import { ToolIcon } from "@/components/cummon/tool-icon";
import { audienceToolkits, type AudienceToolkit } from "@/config/audiences";
import { featuredToolSlugs } from "@/config/tool-presentation";
import { toolCategories } from "@/config/tool-categories";
import {
  availableTools,
  categoryCopy,
  toolCategoryLabel,
  toolCopy,
} from "@/config/tools";
import {
  FAVORITE_TOOLS_KEY,
  MAX_RECENT_TOOLS_HOME,
  RECENT_TOOLS_KEY,
  SETTINGS_CHANGE_EVENT,
  getFavoriteTools,
  getRecentTools,
  toggleFavoriteTool,
} from "@/lib/browser/settings";
import { useI18n } from "@/lib/i18n/context";
import styles from "./mobile-nav-sheets.module.css";

const AUDIENCE_ICONS: Record<AudienceToolkit["slug"], typeof GraduationCap> = {
  students: GraduationCap,
  "job-seekers": Briefcase,
  creators: Clapperboard,
  developers: Code2,
};

const toolsBySlug = new Map(availableTools.map((tool) => [tool.slug, tool]));

function resolveTools(slugs: readonly string[]) {
  return [...new Set(slugs)].flatMap((slug) => toolsBySlug.get(slug) ?? []);
}

const recommendedTools = resolveTools(featuredToolSlugs);
type ActivityTab = "recents" | "favorites";

export function MobileBrowseSheet({
  open,
  currentPath,
  onClose,
  onOpenSearch,
}: {
  open: boolean;
  currentPath: string;
  onClose: () => void;
  onOpenSearch: () => void;
}) {
  const { locale, t } = useI18n();
  const isId = locale === "id";
  const audienceNames: Record<AudienceToolkit["slug"], string> = {
    students: t.nav.footer.students,
    "job-seekers": t.nav.footer.jobSeekers,
    creators: t.nav.footer.creators,
    developers: t.nav.footer.developers,
  };

  return (
    <ModalDialog
      open={open}
      onClose={onClose}
      title={isId ? "Jelajahi Alat" : "Browse Tools"}
      eyebrow={`${availableTools.length} ${t.common.tools}`}
      bodyClassName={styles.sheetBody}
    >
      <button
        type="button"
        className={styles.searchShortcut}
        onClick={() => {
          onClose();
          onOpenSearch();
        }}
      >
        <Search size={16} aria-hidden="true" />
        <span>
          {isId
            ? "Cari alat (PDF, gambar, JSON...)"
            : "Search tools (PDF, image, JSON...)"}
        </span>
      </button>

      <section className={styles.section} aria-labelledby="mobile-browse-toolkits">
        <div className={styles.sectionHeader}>
          <h2 id="mobile-browse-toolkits" className={styles.sectionTitle}>
            {t.nav.footer.toolkitsHeading}
          </h2>
        </div>
        <div className={styles.toolkitGrid}>
          {audienceToolkits.map((audience) => {
            const Icon = AUDIENCE_ICONS[audience.slug];
            const href = `/for/${audience.slug}`;
            const active = currentPath === href;
            return (
              <Link
                key={audience.slug}
                href={href}
                prefetch={false}
                onClick={onClose}
                aria-current={active ? "page" : undefined}
                className={styles.toolkitTile}
                data-accent={audience.accent}
              >
                <span className={styles.toolkitIcon} aria-hidden="true">
                  <Icon size={16} />
                </span>
                <span className={styles.toolkitMeta}>
                  <strong>{audienceNames[audience.slug]}</strong>
                  <small>
                    {audience.tools.length} {t.common.tools}
                  </small>
                </span>
              </Link>
            );
          })}
        </div>
      </section>

      <section className={styles.section} aria-labelledby="mobile-browse-categories">
        <div className={styles.sectionHeader}>
          <h2 id="mobile-browse-categories" className={styles.sectionTitle}>
            {t.nav.browseByCategory}
          </h2>
          <span className={styles.sectionCount}>{toolCategories.length}</span>
        </div>
        <ul className={styles.categoryGrid}>
          {toolCategories.map((entry) => {
            const cat = categoryCopy(entry, locale);
            const href = `/categories/${cat.slug}`;
            const active = currentPath === href;
            return (
              <li key={cat.slug}>
                <Link
                  href={href}
                  prefetch={false}
                  onClick={onClose}
                  aria-current={active ? "page" : undefined}
                  className={styles.categoryTile}
                >
                  <span className={styles.categoryIcon} aria-hidden="true">
                    <ToolIcon name={entry.icon} size={17} />
                  </span>
                  <span className={styles.categoryMeta}>
                    <span className={styles.categoryName}>{cat.filterLabel}</span>
                    <span className={styles.categoryCount}>
                      {entry.tools.length}{" "}
                      {entry.tools.length === 1 ? t.common.tool : t.common.tools}
                    </span>
                  </span>
                </Link>
              </li>
            );
          })}
        </ul>
      </section>

      <div className={styles.quickFooter}>
        <Link
          href="/about"
          prefetch={false}
          onClick={onClose}
          className={styles.footerChip}
        >
          <Info size={14} aria-hidden="true" />
          <span>{t.nav.about}</span>
        </Link>
        <Link
          href="/support"
          prefetch={false}
          onClick={onClose}
          className={styles.footerChip}
        >
          <Heart size={14} aria-hidden="true" />
          <span>{t.support.title}</span>
        </Link>
      </div>
    </ModalDialog>
  );
}

export function MobileActivitySheet({
  open,
  onClose,
  onFavoriteToggle,
}: {
  open: boolean;
  onClose: () => void;
  onFavoriteToggle: (toolName: string, added: boolean) => void;
}) {
  const { locale, t } = useI18n();
  const isId = locale === "id";
  const [favoriteSlugs, setFavoriteSlugs] = useState<string[]>([]);
  const [recentSlugs, setRecentSlugs] = useState<string[]>([]);
  const [selectedTab, setSelectedTab] = useState<ActivityTab>();

  useEffect(() => {
    if (!open) return;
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
  }, [open]);

  const favoriteTools = useMemo(() => resolveTools(favoriteSlugs), [favoriteSlugs]);
  const recentTools = useMemo(
    () => resolveTools(recentSlugs).slice(0, MAX_RECENT_TOOLS_HOME),
    [recentSlugs]
  );

  const hasRecents = recentTools.length > 0;
  const RecentIcon = hasRecents ? Clock : Sparkles;
  const tab =
    selectedTab ?? (!hasRecents && favoriteTools.length > 0 ? "favorites" : "recents");
  const activeItems =
    tab === "favorites" ? favoriteTools : hasRecents ? recentTools : recommendedTools;

  return (
    <ModalDialog
      open={open}
      onClose={onClose}
      title={isId ? "Akses Cepat" : "Quick Access"}
      eyebrow={
        hasRecents
          ? isId
            ? "Terakhir dibuka"
            : "Recently used"
          : isId
            ? "Alat populer"
            : "Popular picks"
      }
      bodyClassName={styles.sheetBody}
    >
      <div className={styles.activityControls}>
        <SegmentedTabs<ActivityTab>
          value={tab}
          onChange={setSelectedTab}
          idPrefix="mobile-activity"
          ariaLabel={t.nav.quickLinks}
          options={[
            {
              value: "recents",
              label: (
                <>
                  <RecentIcon size={14} aria-hidden="true" />
                  {hasRecents
                    ? isId
                      ? "Terbaru"
                      : "Recents"
                    : isId
                      ? "Rekomendasi"
                      : "Recommended"}
                </>
              ),
              badge: hasRecents ? recentTools.length : undefined,
            },
            {
              value: "favorites",
              label: (
                <>
                  <Star size={14} aria-hidden="true" />
                  {t.nav.favorites}
                </>
              ),
              badge: favoriteTools.length || undefined,
            },
          ]}
        />
      </div>

      {activeItems.length === 0 ? (
        <div className={styles.emptyBox}>
          <Star size={20} aria-hidden="true" />
          <p>
            {isId
              ? "Belum ada alat favorit. Ketuk ikon bintang pada alat mana saja untuk menyimpannya di sini."
              : "No favorite tools yet. Tap the star icon on any tool to pin it here."}
          </p>
        </div>
      ) : (
        <ul className={styles.toolList}>
          {activeItems.map((entry) => {
            const tool = toolCopy(entry, locale);
            const starred = favoriteSlugs.includes(tool.slug);
            return (
              <li key={tool.slug} className={styles.toolRow}>
                <Link
                  href={`/tools/${tool.slug}`}
                  prefetch={false}
                  onClick={onClose}
                  className={styles.toolRowLink}
                >
                  <span className={styles.toolRowIcon} aria-hidden="true">
                    <ToolIcon name={tool.icon} size={18} />
                  </span>
                  <span className={styles.toolRowMeta}>
                    <span className={styles.toolRowName}>{tool.name}</span>
                    <span className={styles.toolRowCategory}>
                      {toolCategoryLabel(tool.category, locale)}
                    </span>
                  </span>
                  <ChevronRight
                    size={16}
                    className={styles.toolRowChevron}
                    aria-hidden="true"
                  />
                </Link>
                <button
                  type="button"
                  className={`${styles.starBtn} ${starred ? styles.starBtnActive : ""}`}
                  aria-label={
                    starred
                      ? `${t.nav.removeFromFavorites}: ${tool.name}`
                      : `${t.nav.addToFavorites}: ${tool.name}`
                  }
                  aria-pressed={starred}
                  onClick={() => {
                    setSelectedTab(tab);
                    const added = toggleFavoriteTool(tool.slug);
                    onFavoriteToggle(tool.name, added);
                  }}
                >
                  <Star
                    size={15}
                    aria-hidden="true"
                    fill={starred ? "currentColor" : "none"}
                  />
                </button>
              </li>
            );
          })}
        </ul>
      )}

      {tab === "recents" && hasRecents ? (
        <div className={styles.activityFooter}>
          <Link
            href="/settings"
            prefetch={false}
            onClick={onClose}
            className={styles.manageLink}
          >
            <Settings size={14} aria-hidden="true" />
            <span>
              {isId ? "Kelola riwayat di Pengaturan" : "Manage history in Settings"}
            </span>
          </Link>
        </div>
      ) : null}
    </ModalDialog>
  );
}
