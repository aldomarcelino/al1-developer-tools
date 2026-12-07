"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useId, useRef, useState } from "react";
import {
  ArrowDown,
  ArrowUpRight,
  ChevronDown,
  Clock,
  Home,
  LayoutGrid,
  Menu,
  Search,
  Settings,
  Star,
  X,
} from "lucide-react";
import { Tooltip } from "@/components/ui/tooltip";
import { Snackbar } from "@/components/ui/snackbar";
import { useSnackbar } from "@/hooks/use-snackbar";
import {
  FAVORITE_TOOLS_KEY,
  RECENT_TOOLS_KEY,
  SETTINGS_CHANGE_EVENT,
  THEME_STORAGE_KEY,
  applyThemePreference,
  getFavoriteTools,
  getRecentTools,
  getStoredThemePreference,
  isFavoriteTool,
  recordRecentTool,
  toggleFavoriteTool,
} from "@/lib/browser/settings";
import { brand } from "@/config/brand";
import { headerTools, toolCopy, tools } from "@/config/tools";
import { ToolIcon } from "@/components/cummon/tool-icon";
import { RamupodLogo } from "@/components/cummon/ramupod-logo";
import { SiteFooter } from "./site-footer";
import { SearchModal } from "@/components/layout/tool-search-dialog";
import { useI18n } from "@/lib/i18n/context";
import { ToolSearchContext, ToolSearchTrigger } from "./tool-search-trigger";

export function AppShell({ children }: { children: React.ReactNode }) {
  const { locale, t } = useI18n();
  const path = usePathname();
  const [open, setOpen] = useState(false);
  const [searchModalOpen, setSearchModalOpen] = useState(false);
  const [isFavorite, setIsFavorite] = useState(false);
  const [quickAccessLabel, setQuickAccessLabel] = useState<
    "Favorites" | "Recents" | null
  >(null);
  const [settingsSpinning, setSettingsSpinning] = useState(false);
  const [activeTooltip, setActiveTooltip] = useState<
    "favorite" | "settings" | "menu" | null
  >(null);
  const tooltipTimerRef = useRef<NodeJS.Timeout | null>(null);
  const tooltipId = useId();
  const favoriteButtonRef = useRef<HTMLButtonElement>(null);
  const settingsLinkRef = useRef<HTMLAnchorElement>(null);
  const { snackbar, showSnackbar, dismissSnackbar } = useSnackbar();

  const isToolPage = Boolean(path && path.startsWith("/tools/"));
  const toolSlug = isToolPage ? path.split("/")[2] : "";
  const activeTool = tools.find((tool) => tool.slug === toolSlug);
  const toolTitle =
    (activeTool && toolCopy(activeTool, locale).name) ||
    toolSlug.replace(/-/g, " ").replace(/\b\w/g, (letter) => letter.toUpperCase());

  const [headerDetached, setHeaderDetached] = useState(false);
  const [headerVisible, setHeaderVisible] = useState(true);

  const header = useRef<HTMLElement>(null);
  const menuButton = useRef<HTMLButtonElement>(null);
  const mobileMenuButton = useRef<HTMLButtonElement>(null);
  const timeoutRef = useRef<NodeJS.Timeout | null>(null);
  const lastHoverTime = useRef<number>(0);

  const clearCloseTimer = () => {
    if (timeoutRef.current) {
      clearTimeout(timeoutRef.current);
      timeoutRef.current = null;
    }
  };

  const isTouchOrMobile = () => {
    if (typeof window === "undefined") return false;
    return (
      window.matchMedia("(max-width: 640px)").matches ||
      !window.matchMedia("(hover: hover)").matches
    );
  };

  const handleToolsMouseEnter = () => {
    if (isTouchOrMobile()) return;
    clearCloseTimer();
    lastHoverTime.current = Date.now();
    setOpen(true);
  };

  const handleToolsMouseLeave = () => {
    if (isTouchOrMobile()) return;
    clearCloseTimer();
    timeoutRef.current = setTimeout(() => {
      setOpen(false);
    }, 200);
  };

  const handleMenuMouseEnter = () => {
    if (isTouchOrMobile()) return;
    clearCloseTimer();
  };

  const handleMenuMouseLeave = () => {
    if (isTouchOrMobile()) return;
    clearCloseTimer();
    timeoutRef.current = setTimeout(() => {
      setOpen(false);
    }, 200);
  };

  const handleOtherNavHover = () => {
    if (isTouchOrMobile()) return;
    clearCloseTimer();
    setOpen(false);
  };

  const handleToolsClick = () => {
    if (open && Date.now() - lastHoverTime.current < 400) {
      setOpen(true);
      return;
    }
    clearCloseTimer();
    setOpen((prev) => !prev);
  };

  useEffect(() => {
    return () => {
      if (timeoutRef.current) {
        clearTimeout(timeoutRef.current);
      }
      if (tooltipTimerRef.current) {
        clearTimeout(tooltipTimerRef.current);
      }
    };
  }, []);

  const showTooltip = (target: "favorite" | "settings" | "menu") => {
    if (tooltipTimerRef.current) {
      clearTimeout(tooltipTimerRef.current);
      tooltipTimerRef.current = null;
    }
    setActiveTooltip(target);
  };

  const hideTooltip = () => {
    if (tooltipTimerRef.current) {
      clearTimeout(tooltipTimerRef.current);
    }
    tooltipTimerRef.current = setTimeout(() => {
      setActiveTooltip(null);
    }, 80);
  };

  useEffect(() => {
    const syncTheme = () => {
      applyThemePreference(getStoredThemePreference());
    };

    syncTheme();

    const handleStorageChange = (event: StorageEvent) => {
      if (event.key === THEME_STORAGE_KEY || event.key === null) {
        syncTheme();
      }
    };

    const mediaQuery = window.matchMedia("(prefers-color-scheme: dark)");
    const handleMediaChange = () => {
      if (getStoredThemePreference() === "system") {
        syncTheme();
      }
    };

    window.addEventListener("storage", handleStorageChange);
    window.addEventListener(SETTINGS_CHANGE_EVENT, syncTheme);
    mediaQuery.addEventListener("change", handleMediaChange);
    return () => {
      window.removeEventListener("storage", handleStorageChange);
      window.removeEventListener(SETTINGS_CHANGE_EVENT, syncTheme);
      mediaQuery.removeEventListener("change", handleMediaChange);
    };
  }, []);

  useEffect(() => {
    const syncQuickAccess = () => {
      const hasFavorites = getFavoriteTools().length > 0;
      const hasRecents = getRecentTools().length > 0;
      setQuickAccessLabel(hasFavorites ? "Favorites" : hasRecents ? "Recents" : null);
    };

    syncQuickAccess();

    const handleStorage = (event: StorageEvent) => {
      if (
        event.key === FAVORITE_TOOLS_KEY ||
        event.key === RECENT_TOOLS_KEY ||
        event.key === null
      ) {
        syncQuickAccess();
      }
    };

    window.addEventListener("storage", handleStorage);
    window.addEventListener(SETTINGS_CHANGE_EVENT, syncQuickAccess);
    return () => {
      window.removeEventListener("storage", handleStorage);
      window.removeEventListener(SETTINGS_CHANGE_EVENT, syncQuickAccess);
    };
  }, []);

  useEffect(() => {
    if (isToolPage && toolSlug) {
      recordRecentTool(toolSlug);
      setIsFavorite(isFavoriteTool(toolSlug));
    } else {
      setIsFavorite(false);
    }
  }, [isToolPage, toolSlug]);

  useEffect(() => {
    if (!isToolPage || !toolSlug) return;
    const syncFavorite = () => setIsFavorite(isFavoriteTool(toolSlug));
    const handleStorage = (event: StorageEvent) => {
      if (event.key === FAVORITE_TOOLS_KEY || event.key === null) {
        syncFavorite();
      }
    };
    window.addEventListener("storage", handleStorage);
    window.addEventListener(SETTINGS_CHANGE_EVENT, syncFavorite);
    return () => {
      window.removeEventListener("storage", handleStorage);
      window.removeEventListener(SETTINGS_CHANGE_EVENT, syncFavorite);
    };
  }, [isToolPage, toolSlug]);

  useEffect(() => {
    clearCloseTimer();
    setOpen(false);
  }, [path]);

  useEffect(() => {
    const mobile = window.matchMedia("(max-width: 640px)");
    const headerElement = header.current;
    let lastY = window.scrollY;
    let detached = isToolPage && !mobile.matches && lastY > 12;
    headerElement?.toggleAttribute("data-scrolled", lastY > 0);
    setHeaderDetached(detached);
    setHeaderVisible(true);
    const handleScroll = () => {
      const y = Math.max(0, window.scrollY);
      headerElement?.toggleAttribute("data-scrolled", y > 0);
      if (!isToolPage) return;

      if (mobile.matches) {
        setHeaderDetached(false);
        if (y <= 25 || y < lastY - 12 || open) {
          setHeaderVisible(true);
        } else if (y > 50 && y > lastY + 8) {
          setHeaderVisible(false);
        }
        lastY = y;
        return;
      }
      setHeaderVisible(true);
      // Stay detached while scrolling back up; reconnect only at the very top.
      const next = y === 0 ? false : y > 12 ? true : detached;
      if (next !== detached) {
        detached = next;
        setHeaderDetached(next);
      }
    };
    const handleResize = () => {
      detached = !mobile.matches && window.scrollY > 12;
      setHeaderDetached(detached);
      setHeaderVisible(true);
      lastY = window.scrollY;
    };
    window.addEventListener("scroll", handleScroll, { passive: true });
    if (isToolPage) mobile.addEventListener("change", handleResize);
    return () => {
      window.removeEventListener("scroll", handleScroll);
      mobile.removeEventListener("change", handleResize);
    };
  }, [isToolPage, path, open]);

  // One global search shortcut, including the homepage.
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.defaultPrevented) return;
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setSearchModalOpen((prev) => !prev);
        return;
      }

      if (
        e.key === "/" &&
        !["INPUT", "TEXTAREA"].includes((e.target as HTMLElement)?.tagName) &&
        !(e.target as HTMLElement)?.isContentEditable
      ) {
        e.preventDefault();
        setSearchModalOpen(true);
      }
    };

    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, []);

  useEffect(() => {
    if (!open) return;
    const closeOutside = (event: PointerEvent) => {
      if (!header.current?.contains(event.target as Node)) {
        clearCloseTimer();
        setOpen(false);
      }
    };
    const closeEscape = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        clearCloseTimer();
        setOpen(false);
        const activeButton =
          isToolPage || window.matchMedia("(max-width: 640px)").matches
            ? mobileMenuButton
            : menuButton;
        activeButton.current?.focus();
      }
    };
    document.addEventListener("pointerdown", closeOutside);
    document.addEventListener("keydown", closeEscape);
    return () => {
      document.removeEventListener("pointerdown", closeOutside);
      document.removeEventListener("keydown", closeEscape);
    };
  }, [open, isToolPage]);

  const closeMenu = () => {
    clearCloseTimer();
    setOpen(false);
  };

  return (
    <ToolSearchContext value={setSearchModalOpen}>
      <a href="#main" className="skip-link">
        Skip to main content
      </a>
      <header
        ref={header}
        data-detached={isToolPage && headerDetached ? "true" : undefined}
        className={`site-header ${isToolPage ? "header-focus header-detail-mobile" : ""} ${isToolPage && !headerVisible ? "header-hidden" : ""}`}
      >
        <div
          className={`header-inner ${
            path === "/" ? "header-inner-home" : ""
          } ${isToolPage ? "header-inner-detail" : ""}`}
        >
          {isToolPage ? (
            <div className="workspace-brand">
              <RamupodLogo size={28} />
              <Link href="/" className="brand-wordmark" aria-label={`Ramupod · ${t.nav.home}`}>
                {brand.wordmark}
              </Link>
            </div>
          ) : (
            <div className="brand header-brand">
              <RamupodLogo />
              <Link href="/" className="brand-wordmark" aria-label={`Ramupod · ${t.nav.home}`}>
                {brand.wordmark}
              </Link>
            </div>
          )}

          {isToolPage && (
            <div
              className="header-mobile-tool-title"
              title={toolTitle}
              aria-hidden="true"
            >
              <span>{toolTitle}</span>
            </div>
          )}

          {!isToolPage && (
            <nav className="header-nav" aria-label={t.nav.mainNavigation}>
              <Link
                href="/"
                aria-current={path === "/" ? "page" : undefined}
                onMouseEnter={handleOtherNavHover}
              >
                {t.nav.home}
              </Link>
              <button
                ref={menuButton}
                className={open ? "nav-trigger is-open" : "nav-trigger"}
                aria-expanded={open}
                aria-controls="tool-navigation"
                onClick={handleToolsClick}
                onMouseEnter={handleToolsMouseEnter}
                onMouseLeave={handleToolsMouseLeave}
              >
                {t.nav.tools} <ChevronDown size={15} />
              </button>
              {quickAccessLabel && (
                <Link
                  href={path === "/" ? "#quick-access" : "/#quick-access"}
                  onClick={closeMenu}
                  onMouseEnter={handleOtherNavHover}
                >
                  {quickAccessLabel === "Favorites" ? t.nav.favorites : t.nav.recents}
                </Link>
              )}
              <Link
                href="/#principles"
                onClick={closeMenu}
                onMouseEnter={handleOtherNavHover}
              >
                {t.nav.ourApproach}
              </Link>
            </nav>
          )}

          <div className="header-actions">
            {/* Wrapper grouping search, switcher mode, and burger icon */}
            <div className="header-actions-wrapper">
              {path !== "/" && (
                <ToolSearchTrigger
                  className={
                    path.startsWith("/categories/")
                      ? "header-search-trigger search-trigger-transparent"
                      : "header-search-trigger"
                  }
                />
              )}
              <div className="header-end-icons">
                {isToolPage && toolSlug && (
                  <button
                    ref={favoriteButtonRef}
                    type="button"
                    className={`icon-button favorite-button ${isFavorite ? "is-favorite" : ""}`}
                    aria-label={isFavorite ? t.nav.removeFromFavorites : t.nav.addToFavorites}
                    aria-pressed={isFavorite}
                    aria-describedby={
                      activeTooltip === "favorite" ? `${tooltipId}-fav` : undefined
                    }
                    onPointerEnter={() => showTooltip("favorite")}
                    onPointerLeave={hideTooltip}
                    onFocus={() => showTooltip("favorite")}
                    onBlur={hideTooltip}
                    onClick={() => {
                      const added = toggleFavoriteTool(toolSlug);
                      setIsFavorite(added);
                      if (added) {
                        showSnackbar(`${toolTitle} ${t.nav.addedToFavorites}`, "success");
                      } else {
                        showSnackbar(`${toolTitle} ${t.nav.removedFromFavorites}`, "info");
                      }
                    }}
                  >
                    <Star
                      size={18}
                      aria-hidden="true"
                      fill={isFavorite ? "currentColor" : "none"}
                    />
                  </button>
                )}
                <Link
                  ref={settingsLinkRef}
                  href="/settings"
                  className="icon-button settings-button"
                  aria-label={t.nav.settings}
                  aria-current={path === "/settings" ? "page" : undefined}
                  aria-describedby={
                    activeTooltip === "settings" ? `${tooltipId}-settings` : undefined
                  }
                  onPointerEnter={() => showTooltip("settings")}
                  onPointerLeave={hideTooltip}
                  onFocus={() => showTooltip("settings")}
                  onBlur={hideTooltip}
                  onClick={() => {
                    if (!window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
                      setSettingsSpinning(true);
                    }
                    closeMenu();
                  }}
                >
                  <span
                    className="settings-button-icon"
                    data-spinning={settingsSpinning ? "true" : undefined}
                    aria-hidden="true"
                    onAnimationEnd={() => setSettingsSpinning(false)}
                  >
                    <Settings size={19} />
                  </span>
                </Link>
              </div>
              <button
                ref={mobileMenuButton}
                className="icon-button mobile-menu"
                aria-label={
                  open
                    ? t.nav.closeNav
                    : isToolPage
                      ? t.nav.moreTools
                      : t.nav.openNav
                }
                aria-expanded={open}
                aria-controls="tool-navigation"
                aria-describedby={
                  activeTooltip === "menu" ? `${tooltipId}-menu` : undefined
                }
                onPointerEnter={() => showTooltip("menu")}
                onPointerLeave={hideTooltip}
                onFocus={() => showTooltip("menu")}
                onBlur={hideTooltip}
                onClick={() => setOpen(!open)}
              >
                {open ? <X size={20} /> : <Menu size={20} />}
              </button>
            </div>

            {!isToolPage && (
              <Link
                href={path === "/" ? "#tools" : "/#tools"}
                className="button primary brand-primary header-cta"
                onClick={closeMenu}
              >
                {t.nav.allTools} <ArrowDown size={16} aria-hidden="true" />
              </Link>
            )}
          </div>
        </div>

        {open && (
          <nav
            className="header-menu"
            id="tool-navigation"
            aria-label={t.nav.tools}
            onMouseEnter={handleMenuMouseEnter}
            onMouseLeave={handleMenuMouseLeave}
            onBlur={(e) => {
              if (!e.currentTarget.parentElement?.contains(e.relatedTarget as Node)) {
                clearCloseTimer();
                setOpen(false);
              }
            }}
          >
            <div className="mobile-nav-links">
              <Link href="/" onClick={closeMenu}>
                {t.nav.home}
              </Link>
              <Link href="/#tools" onClick={closeMenu}>
                {t.nav.allTools}
              </Link>
              {quickAccessLabel && (
                <Link
                  href={path === "/" ? "#quick-access" : "/#quick-access"}
                  onClick={closeMenu}
                >
                  {quickAccessLabel === "Favorites" ? t.nav.favorites : t.nav.recents}
                </Link>
              )}
              <Link href="/#principles" onClick={closeMenu}>
                {t.nav.ourApproach}
              </Link>
            </div>
            <div className="menu-heading">
              <span>{t.nav.quickLinks}</span>
              <span>{t.nav.freeNoAccount}</span>
            </div>
            <div className="menu-tool-grid">
              {headerTools.map((tool) => toolCopy(tool, locale)).map((tool) => (
                <Link
                  key={tool.slug}
                  href={`/tools/${tool.slug}`}
                  onClick={closeMenu}
                  prefetch={false}
                  aria-current={path === `/tools/${tool.slug}` ? "page" : undefined}
                >
                  <ToolIcon name={tool.icon} />
                  <span>
                    {tool.name}
                    <small>{tool.description}</small>
                  </span>
                  <ArrowUpRight size={14} />
                </Link>
              ))}
            </div>
            <div className="menu-footer">
              <Link href="/#tools" onClick={closeMenu} className="menu-see-all">
                {t.nav.viewAllTools} <ArrowUpRight size={14} />
              </Link>
            </div>
          </nav>
        )}
      </header>

      <main
        id="main"
        tabIndex={-1}
        className={isToolPage ? "workspace-focused" : undefined}
      >
        {children}
      </main>
      <SiteFooter />

      {!isToolPage && (
        <nav
          className="mobile-bottom-nav"
          aria-label={locale === "id" ? "Navigasi seluler" : "Mobile navigation"}
        >
          <Link
            href="/"
            className="mobile-bottom-item"
            aria-current={path === "/" ? "page" : undefined}
          >
            <Home size={20} aria-hidden="true" />
            <span>{t.nav.home}</span>
          </Link>

          <Link
            href={path === "/" ? "#tools" : "/#tools"}
            className="mobile-bottom-item"
          >
            <LayoutGrid size={20} aria-hidden="true" />
            <span>{locale === "id" ? "Jelajah" : "Browse"}</span>
          </Link>

          <button
            type="button"
            className="mobile-bottom-search"
            aria-label={t.nav.search}
            onClick={() => setSearchModalOpen(true)}
          >
            <Search size={21} strokeWidth={2.2} aria-hidden="true" />
          </button>

          <Link
            href={path === "/" ? "#quick-access" : "/#quick-access"}
            className="mobile-bottom-item"
          >
            <Clock size={20} aria-hidden="true" />
            <span>{locale === "id" ? "Terbaru" : "Recent"}</span>
          </Link>

          <Link
            href="/settings"
            className="mobile-bottom-item"
            aria-current={path === "/settings" ? "page" : undefined}
          >
            <Settings size={20} aria-hidden="true" />
            <span>{t.nav.settings}</span>
          </Link>
        </nav>
      )}

      {searchModalOpen && <SearchModal onClose={() => setSearchModalOpen(false)} />}
      {activeTooltip === "favorite" && isToolPage && toolSlug && (
        <Tooltip
          id={`${tooltipId}-fav`}
          content={isFavorite ? t.nav.removeFromFavorites : t.nav.addToFavorites}
          anchorRef={favoriteButtonRef}
          onPointerEnter={() => showTooltip("favorite")}
          onPointerLeave={hideTooltip}
        />
      )}
      {activeTooltip === "settings" && (
        <Tooltip
          id={`${tooltipId}-settings`}
          content={t.nav.settings}
          anchorRef={settingsLinkRef}
          onPointerEnter={() => showTooltip("settings")}
          onPointerLeave={hideTooltip}
        />
      )}
      {activeTooltip === "menu" && (
        <Tooltip
          id={`${tooltipId}-menu`}
          content={
            open ? t.nav.closeNav : isToolPage ? t.nav.moreTools : t.nav.openNav
          }
          anchorRef={mobileMenuButton}
          onPointerEnter={() => showTooltip("menu")}
          onPointerLeave={hideTooltip}
        />
      )}
      <Snackbar snackbar={snackbar} onDismiss={dismissSnackbar} />
    </ToolSearchContext>
  );
}
