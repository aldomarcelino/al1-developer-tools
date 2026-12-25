"use client";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useId, useRef, useState } from "react";
import {
  ArrowDown,
  ArrowLeft,
  ArrowUpRight,
  ChevronDown,
  Clock,
  Home,
  LayoutGrid,
  Menu,
  Moon,
  MoreHorizontal,
  Search,
  Settings,
  Star,
  Sun,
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
  setThemePreference,
  toggleFavoriteTool,
} from "@/lib/browser/settings";
import { brand } from "@/config/brand";
import { findAudienceToolkit } from "@/config/audiences";
import { findToolCategory, toolCategories } from "@/config/tool-categories";
import {
  categoryCopy,
  headerTools,
  toolCategoriesList,
  toolCopy,
  tools,
} from "@/config/tools";
import { ToolIcon } from "@/components/cummon/tool-icon";
import { RamupodLogo } from "@/components/cummon/ramupod-logo";
import { SiteFooter } from "./site-footer";
import { SearchModal } from "@/components/layout/tool-search-dialog";
import { MobileActivitySheet, MobileBrowseSheet } from "./mobile-nav-sheets";
import { MobileToolMoreSheet } from "./mobile-tool-more-sheet";
import { useI18n } from "@/lib/i18n/context";
import { ToolSearchContext, ToolSearchTrigger } from "./tool-search-trigger";

const menuCategories = toolCategories.filter(({ slug }) =>
  ["image", "documents", "developer"].includes(slug)
);

export function AppShell({ children }: { children: React.ReactNode }) {
  const { locale, t } = useI18n();
  const path = usePathname();
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [navCollapsed, setNavCollapsed] = useState(false);
  const [overflowOpen, setOverflowOpen] = useState(false);
  const [searchModalOpen, setSearchModalOpen] = useState(false);
  const [mobileSheet, setMobileSheet] = useState<"browse" | "activity" | null>(null);
  const [toolMoreOpen, setToolMoreOpen] = useState(false);
  const [resolvedTheme, setResolvedTheme] = useState<"light" | "dark">("light");
  const [isFavorite, setIsFavorite] = useState(false);
  const navDepthRef = useRef(0);
  const lastPathRef = useRef(path);
  const [quickAccessLabel, setQuickAccessLabel] = useState<
    "Favorites" | "Recents" | null
  >(null);
  const [settingsSpinning, setSettingsSpinning] = useState(false);
  const [activeTooltip, setActiveTooltip] = useState<"favorite" | "settings" | null>(
    null
  );
  const tooltipTimerRef = useRef<NodeJS.Timeout | null>(null);
  const tooltipId = useId();
  const favoriteButtonRef = useRef<HTMLButtonElement>(null);
  const settingsLinkRef = useRef<HTMLAnchorElement>(null);
  const { snackbar, showSnackbar, dismissSnackbar } = useSnackbar();

  const isToolPage = Boolean(path && path.startsWith("/tools/"));
  const isHomePage = path === "/";
  const isMobileSubPage = Boolean(path && !isHomePage && !isToolPage);
  const toolSlug = isToolPage ? path.split("/")[2] : "";
  const activeTool = tools.find((tool) => tool.slug === toolSlug);
  const toolTitle =
    (activeTool && toolCopy(activeTool, locale).name) ||
    toolSlug.replace(/-/g, " ").replace(/\b\w/g, (letter) => letter.toUpperCase());

  const mobileSubPageMeta = (() => {
    if (!isMobileSubPage) return null;
    if (path.startsWith("/categories/")) {
      const slug = path.split("/")[2] ?? "";
      const category = findToolCategory(slug);
      return {
        title: category ? categoryCopy(category, locale).filterLabel : slug,
        backHref: "/#tools",
      };
    }
    if (path.startsWith("/for/")) {
      const slug = path.split("/")[2] ?? "";
      const audience = findAudienceToolkit(slug);
      const audienceLabels = {
        students: t.nav.footer.students,
        "job-seekers": t.nav.footer.jobSeekers,
        creators: t.nav.footer.creators,
        developers: t.nav.footer.developers,
      };
      return {
        title: audience ? audienceLabels[audience.slug] : slug,
        backHref: "/#toolkits",
      };
    }
    if (path === "/settings") return { title: t.nav.settings, backHref: "/" };
    if (path === "/about") return { title: t.nav.about, backHref: "/" };
    if (path === "/support") return { title: t.support.title, backHref: "/" };
    if (path === "/privacy") return { title: t.nav.footer.privacyPolicy, backHref: "/" };
    if (path === "/terms") return { title: t.nav.footer.termsOfUse, backHref: "/" };
    if (path === "/student-dashboard") {
      return {
        title: locale === "id" ? "Dashboard Mahasiswa" : "Student Dashboard",
        backHref: "/for/students",
      };
    }
    return { title: brand.name, backHref: "/" };
  })();

  const toolFallbackHref = (() => {
    if (!activeTool) return "/";
    const primaryCatName = toolCategoriesList(activeTool)[0];
    const cat = toolCategories.find((entry) => entry.name === primaryCatName);
    return cat ? `/categories/${cat.slug}` : "/";
  })();

  const handleMobileBack = () => {
    if (navDepthRef.current > 0) {
      navDepthRef.current = Math.max(0, navDepthRef.current - 1);
      router.back();
      return;
    }
    router.push(isToolPage ? toolFallbackHref : (mobileSubPageMeta?.backHref ?? "/"));
  };

  const handleToggleFavorite = () => {
    if (!toolSlug) return;
    const added = toggleFavoriteTool(toolSlug);
    setIsFavorite(added);
    if (added) {
      showSnackbar(`${toolTitle} ${t.nav.addedToFavorites}`, "success");
    } else {
      showSnackbar(`${toolTitle} ${t.nav.removedFromFavorites}`, "info");
    }
  };

  const handleShareTool = async () => {
    const shareUrl = window.location.href;
    if (navigator.share) {
      try {
        await navigator.share({ title: `${toolTitle} · ${brand.name}`, url: shareUrl });
        return;
      } catch (error) {
        if (error instanceof Error && error.name === "AbortError") return;
      }
    }
    try {
      await navigator.clipboard.writeText(shareUrl);
      showSnackbar(
        locale === "id" ? "Tautan alat disalin" : "Tool link copied",
        "success"
      );
    } catch {
      showSnackbar(
        locale === "id" ? "Gagal menyalin tautan" : "Could not copy link",
        "error"
      );
    }
  };

  const [headerDetached, setHeaderDetached] = useState(false);
  const [headerVisible, setHeaderVisible] = useState(true);

  const header = useRef<HTMLElement>(null);
  const headerInnerRef = useRef<HTMLDivElement>(null);
  const brandRef = useRef<HTMLDivElement>(null);
  const navRef = useRef<HTMLElement>(null);
  const actionsRef = useRef<HTMLDivElement>(null);
  const menuButton = useRef<HTMLButtonElement>(null);
  const mobileMenuButton = useRef<HTMLButtonElement>(null);
  const overflowRef = useRef<HTMLDivElement>(null);
  const overflowButtonRef = useRef<HTMLButtonElement>(null);
  const overflowMenuId = useId();
  const firstToolLink = useRef<HTMLAnchorElement>(null);
  const focusToolsOnOpen = useRef(false);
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
    setOverflowOpen(false);
    setOpen(true);
  };

  const handleMenuMouseEnter = () => {
    if (isTouchOrMobile()) return;
    clearCloseTimer();
  };

  const handleMenuMouseLeave = () => {
    if (isTouchOrMobile()) return;
    clearCloseTimer();
    timeoutRef.current = setTimeout(() => {
      if (firstToolLink.current?.closest("nav")?.contains(document.activeElement)) return;
      setOpen(false);
    }, 200);
  };

  const handleOtherNavHover = () => {
    if (isTouchOrMobile()) return;
    clearCloseTimer();
    setOpen(false);
  };

  const focusToolShortcuts = () => {
    clearCloseTimer();
    if (open) {
      firstToolLink.current?.focus();
    } else {
      focusToolsOnOpen.current = true;
      setOpen(true);
    }
  };

  useEffect(() => {
    if (open && focusToolsOnOpen.current) {
      focusToolsOnOpen.current = false;
      firstToolLink.current?.focus();
    }
  }, [open]);

  const handleToolsClick = (event: React.MouseEvent<HTMLButtonElement>) => {
    setOverflowOpen(false);
    if (event.detail === 0 && !open) {
      focusToolShortcuts();
      return;
    }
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

  const showTooltip = (target: "favorite" | "settings") => {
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
      setResolvedTheme(applyThemePreference(getStoredThemePreference()));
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
      setQuickAccessLabel(hasRecents ? "Recents" : hasFavorites ? "Favorites" : null);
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
    setOverflowOpen(false);
    setMobileSheet(null);
    setToolMoreOpen(false);
    if (lastPathRef.current !== path) {
      navDepthRef.current += 1;
      lastPathRef.current = path;
    }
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
        setHeaderVisible(true);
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

  useEffect(() => {
    if (!overflowOpen) return;
    const closeOutside = (event: PointerEvent) => {
      if (!overflowRef.current?.contains(event.target as Node)) {
        setOverflowOpen(false);
      }
    };
    const closeEscape = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setOverflowOpen(false);
        overflowButtonRef.current?.focus();
      }
    };
    document.addEventListener("pointerdown", closeOutside);
    document.addEventListener("keydown", closeEscape);
    return () => {
      document.removeEventListener("pointerdown", closeOutside);
      document.removeEventListener("keydown", closeEscape);
    };
  }, [overflowOpen]);

  const closeMenu = () => {
    clearCloseTimer();
    setOpen(false);
    setOverflowOpen(false);
  };

  const shortcutLinks = headerTools.map((item, index) => {
    const tool = toolCopy(item, locale);
    const href = `/tools/${tool.slug}`;
    return (
      <li key={tool.slug}>
        <Link
          href={href}
          ref={index === 0 ? firstToolLink : undefined}
          onClick={closeMenu}
          prefetch={false}
          aria-current={path === href ? "page" : undefined}
        >
          <ToolIcon name={tool.icon} />
          <span>
            <span className="nav-link-label">{tool.name}</span>
            <small>{tool.description}</small>
          </span>
        </Link>
      </li>
    );
  });

  const extraNavItems = [
    ...(quickAccessLabel
      ? [
          {
            id: "quick-access",
            href: path === "/" ? "#quick-access" : "/#quick-access",
            label: quickAccessLabel === "Favorites" ? t.nav.favorites : t.nav.recents,
          },
        ]
      : []),
    {
      id: "principles",
      href: "/#principles",
      label: t.nav.ourApproach,
    },
  ];
  const hasTabletOverflow = extraNavItems.length > 1;

  useEffect(() => {
    let active = true;
    const measureHeaderFit = () => {
      if (!active) return;
      const headerEl = header.current;
      const innerEl = headerInnerRef.current;
      const brandEl = brandRef.current;
      const navEl = navRef.current;
      const actionsEl = actionsRef.current;

      if (
        isToolPage ||
        !hasTabletOverflow ||
        !headerEl ||
        !innerEl ||
        !brandEl ||
        !navEl ||
        !actionsEl ||
        window.matchMedia("(max-width: 640px)").matches
      ) {
        headerEl?.removeAttribute("data-nav-collapsed");
        setNavCollapsed(false);
        setOverflowOpen(false);
        return;
      }

      const wasCollapsed = headerEl.getAttribute("data-nav-collapsed") === "true";
      headerEl.setAttribute("data-nav-measuring", "true");
      headerEl.removeAttribute("data-nav-collapsed");

      const innerStyle = getComputedStyle(innerEl);
      const contentWidth =
        innerEl.clientWidth -
        parseFloat(innerStyle.paddingLeft) -
        parseFloat(innerStyle.paddingRight);
      const gap = parseFloat(innerStyle.columnGap || innerStyle.gap) || 16;
      const brandWidth = brandEl.getBoundingClientRect().width;
      const navWidth = Math.max(navEl.scrollWidth, navEl.getBoundingClientRect().width);
      const actionsWidth = actionsEl.getBoundingClientRect().width;
      const needed =
        innerStyle.display === "grid"
          ? Math.max(brandWidth, actionsWidth) * 2 + navWidth + gap * 2 + 28
          : brandWidth + navWidth + actionsWidth + gap * 2 + 28;
      const shouldCollapse = needed > contentWidth;

      if (shouldCollapse) {
        headerEl.setAttribute("data-nav-collapsed", "true");
      } else {
        headerEl.removeAttribute("data-nav-collapsed");
        if (wasCollapsed) setOverflowOpen(false);
      }

      requestAnimationFrame(() => headerEl.removeAttribute("data-nav-measuring"));
      setNavCollapsed(shouldCollapse);
    };

    measureHeaderFit();
    const observer =
      typeof ResizeObserver !== "undefined" && headerInnerRef.current
        ? new ResizeObserver(measureHeaderFit)
        : null;
    if (observer && headerInnerRef.current) {
      observer.observe(headerInnerRef.current);
    }
    document.fonts?.ready.then(measureHeaderFit);

    return () => {
      active = false;
      observer?.disconnect();
    };
  }, [isToolPage, hasTabletOverflow, locale, path, quickAccessLabel]);

  return (
    <ToolSearchContext value={setSearchModalOpen}>
      <a href="#main" className="skip-link">
        Skip to main content
      </a>
      <header
        ref={header}
        data-detached={isToolPage && headerDetached ? "true" : undefined}
        data-nav-collapsed={navCollapsed ? "true" : undefined}
        className={`site-header ${isToolPage ? "header-focus header-detail-mobile" : ""} ${isMobileSubPage ? "header-mobile-subpage" : ""} ${isToolPage && !headerVisible ? "header-hidden" : ""}`}
      >
        <div
          ref={headerInnerRef}
          className={`header-inner ${
            path === "/" ? "header-inner-home" : ""
          } ${isToolPage ? "header-inner-detail" : ""}`}
        >
          {(isMobileSubPage && mobileSubPageMeta) || isToolPage ? (
            <button
              type="button"
              className="icon-button mobile-back-button"
              aria-label={locale === "id" ? "Kembali" : "Go back"}
              onClick={handleMobileBack}
            >
              <ArrowLeft size={19} aria-hidden="true" />
            </button>
          ) : null}

          {isToolPage ? (
            <div ref={brandRef} className="workspace-brand">
              <RamupodLogo size={28} />
              <Link
                href="/"
                className="brand-wordmark"
                aria-label={`Ramupod · ${t.nav.home}`}
              >
                {brand.wordmark}
              </Link>
            </div>
          ) : (
            <div ref={brandRef} className="brand header-brand">
              <RamupodLogo />
              {path === "/" && (
                <Link
                  href="/"
                  className="brand-wordmark"
                  aria-label={`Ramupod · ${t.nav.home}`}
                >
                  {brand.wordmark}
                </Link>
              )}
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

          {isMobileSubPage && mobileSubPageMeta && (
            <div
              className="header-mobile-page-title"
              title={mobileSubPageMeta.title}
              aria-hidden="true"
            >
              <span>{mobileSubPageMeta.title}</span>
            </div>
          )}

          {!isToolPage && (
            <nav ref={navRef} className="header-nav" aria-label={t.nav.mainNavigation}>
              <Link
                href="/"
                aria-current={path === "/" ? "page" : undefined}
                onMouseEnter={handleOtherNavHover}
                onClick={closeMenu}
              >
                <span className="nav-link-label">{t.nav.home}</span>
              </Link>
              <button
                ref={menuButton}
                className={open ? "nav-trigger is-open" : "nav-trigger"}
                aria-expanded={open}
                aria-controls="tool-navigation"
                onClick={handleToolsClick}
                onKeyDown={(event) => {
                  if (event.key === "ArrowDown") {
                    event.preventDefault();
                    focusToolShortcuts();
                  }
                }}
                onMouseEnter={handleToolsMouseEnter}
                onMouseLeave={handleMenuMouseLeave}
              >
                <span className="nav-link-label">{t.nav.tools}</span>{" "}
                <ChevronDown size={15} />
              </button>
              <Link
                href="/about"
                aria-current={path === "/about" ? "page" : undefined}
                onClick={closeMenu}
                onMouseEnter={handleOtherNavHover}
              >
                <span className="nav-link-label">{t.nav.about}</span>
              </Link>
              {extraNavItems.map((item) => (
                <Link
                  key={item.id}
                  href={item.href}
                  className={hasTabletOverflow ? "nav-tablet-overflow-item" : undefined}
                  onClick={closeMenu}
                  onMouseEnter={handleOtherNavHover}
                >
                  <span className="nav-link-label">{item.label}</span>
                </Link>
              ))}
              {hasTabletOverflow && (
                <div
                  ref={overflowRef}
                  className="nav-overflow"
                  onBlur={(event) => {
                    if (
                      !event.currentTarget.contains(event.relatedTarget as Node | null)
                    ) {
                      setOverflowOpen(false);
                    }
                  }}
                >
                  <button
                    ref={overflowButtonRef}
                    type="button"
                    className={
                      overflowOpen
                        ? "nav-overflow-trigger is-open"
                        : "nav-overflow-trigger"
                    }
                    aria-label={
                      overflowOpen
                        ? t.nav.closeNav
                        : locale === "id"
                          ? "Menu navigasi lainnya"
                          : "More navigation links"
                    }
                    aria-expanded={overflowOpen}
                    aria-controls={overflowMenuId}
                    onMouseEnter={handleOtherNavHover}
                    onClick={() => {
                      clearCloseTimer();
                      setOpen(false);
                      setOverflowOpen((prev) => !prev);
                    }}
                  >
                    {overflowOpen ? (
                      <X size={16} aria-hidden="true" />
                    ) : (
                      <Menu size={16} aria-hidden="true" />
                    )}
                  </button>
                  {overflowOpen && (
                    <div id={overflowMenuId} className="nav-overflow-menu">
                      {extraNavItems.map((item) => (
                        <Link key={item.id} href={item.href} onClick={closeMenu}>
                          <span className="nav-link-label">{item.label}</span>
                        </Link>
                      ))}
                    </div>
                  )}
                </div>
              )}
            </nav>
          )}

          <div ref={actionsRef} className="header-actions">
            {/* Wrapper grouping search, switcher mode, and burger icon */}
            <div className="header-actions-wrapper">
              {path === "/" && (
                <button
                  type="button"
                  className="icon-button mobile-theme-toggle"
                  aria-label={
                    resolvedTheme === "dark"
                      ? locale === "id"
                        ? "Ganti ke mode terang"
                        : "Switch to light mode"
                      : locale === "id"
                        ? "Ganti ke mode gelap"
                        : "Switch to dark mode"
                  }
                  onClick={() => {
                    const next = resolvedTheme === "dark" ? "light" : "dark";
                    setResolvedTheme(setThemePreference(next));
                  }}
                >
                  {resolvedTheme === "dark" ? (
                    <Sun size={18} aria-hidden="true" />
                  ) : (
                    <Moon size={18} aria-hidden="true" />
                  )}
                </button>
              )}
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
                    aria-label={
                      isFavorite ? t.nav.removeFromFavorites : t.nav.addToFavorites
                    }
                    aria-pressed={isFavorite}
                    aria-describedby={
                      activeTooltip === "favorite" ? `${tooltipId}-fav` : undefined
                    }
                    onPointerEnter={() => showTooltip("favorite")}
                    onPointerLeave={hideTooltip}
                    onFocus={() => showTooltip("favorite")}
                    onBlur={hideTooltip}
                    onClick={handleToggleFavorite}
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
              {isToolPage ? (
                <button
                  type="button"
                  className="icon-button mobile-tool-more"
                  aria-label={locale === "id" ? "Opsi alat lainnya" : "More tool options"}
                  aria-haspopup="dialog"
                  aria-expanded={toolMoreOpen}
                  onClick={() => setToolMoreOpen(true)}
                >
                  <MoreHorizontal size={20} aria-hidden="true" />
                </button>
              ) : null}
              <button
                ref={mobileMenuButton}
                className="icon-button mobile-menu"
                aria-label={
                  open ? t.nav.closeNav : isToolPage ? t.nav.moreTools : t.nav.openNav
                }
                aria-expanded={open}
                aria-controls="tool-navigation"
                onClick={() => setOpen(!open)}
              >
                {open ? <X size={20} /> : <Menu size={20} />}
              </button>
            </div>

            {!isToolPage && (
              <Link
                href={path === "/" ? "#tools" : "/#tools"}
                className="button primary brand-primary header-cta button-sweep"
                onClick={closeMenu}
              >
                {t.nav.allTools} <ArrowDown size={16} aria-hidden="true" />
              </Link>
            )}
          </div>
        </div>

        <nav
          className="header-menu"
          id="tool-navigation"
          data-open={open}
          aria-hidden={!open}
          inert={!open}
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
              <span className="nav-link-label">{t.nav.home}</span>
            </Link>
            <Link
              href="/about"
              onClick={closeMenu}
              aria-current={path === "/about" ? "page" : undefined}
            >
              <span className="nav-link-label">{t.nav.about}</span>
            </Link>
            {quickAccessLabel && (
              <Link
                href={path === "/" ? "#quick-access" : "/#quick-access"}
                onClick={closeMenu}
              >
                <span className="nav-link-label">
                  {quickAccessLabel === "Favorites" ? t.nav.favorites : t.nav.recents}
                </span>
              </Link>
            )}
            <Link href="/#principles" onClick={closeMenu}>
              <span className="nav-link-label">{t.nav.ourApproach}</span>
            </Link>
            <Link
              href="/settings"
              onClick={closeMenu}
              aria-current={path === "/settings" ? "page" : undefined}
            >
              <span className="nav-link-label">{t.nav.settings}</span>
            </Link>
          </div>
          <div className="tool-menu-content">
            <h2 id="tool-menu-title" className="tool-menu-label">
              {t.nav.quickLinks}
            </h2>
            <section className="tool-menu-shortcuts" aria-labelledby="tool-menu-title">
              <ul className="menu-tool-grid">{shortcutLinks.slice(0, 8)}</ul>
            </section>
            <div className="tool-menu-sidebar">
              <ul
                className="menu-tool-grid menu-tool-side-shortcuts"
                aria-labelledby="tool-menu-title"
              >
                {shortcutLinks.slice(8)}
              </ul>
              <section
                className="tool-menu-browse"
                aria-labelledby="tool-menu-categories"
              >
                <h2 id="tool-menu-categories" className="tool-menu-label">
                  {t.nav.browseByCategory}
                </h2>
                <ul className="tool-menu-categories">
                  {menuCategories.map((item) => {
                    const category = categoryCopy(item, locale);
                    const href = `/categories/${category.slug}`;
                    return (
                      <li key={category.slug}>
                        <Link
                          href={href}
                          onClick={closeMenu}
                          aria-current={path === href ? "page" : undefined}
                        >
                          <ToolIcon name={item.icon} />
                          <span className="nav-link-label">{category.filterLabel}</span>
                        </Link>
                      </li>
                    );
                  })}
                </ul>
                <Link href="/#tools" onClick={closeMenu} className="menu-see-all">
                  <span className="nav-link-label">{t.nav.viewAllTools}</span>{" "}
                  <ArrowUpRight size={14} aria-hidden="true" />
                </Link>
              </section>
            </div>
          </div>
        </nav>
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
            aria-current={path === "/" && !mobileSheet ? "page" : undefined}
            onClick={() => setMobileSheet(null)}
          >
            <span className="mobile-bottom-icon" aria-hidden="true">
              <Home size={19} />
            </span>
            <span>{t.nav.home}</span>
          </Link>

          <button
            type="button"
            className="mobile-bottom-item"
            data-active={
              mobileSheet === "browse" ||
              (!mobileSheet &&
                (path.startsWith("/categories/") || path.startsWith("/for/")))
                ? "true"
                : undefined
            }
            aria-haspopup="dialog"
            aria-expanded={mobileSheet === "browse"}
            onClick={() =>
              setMobileSheet((current) => (current === "browse" ? null : "browse"))
            }
          >
            <span className="mobile-bottom-icon" aria-hidden="true">
              <LayoutGrid size={19} />
            </span>
            <span>{locale === "id" ? "Jelajah" : "Browse"}</span>
          </button>

          <button
            type="button"
            className="mobile-bottom-search"
            aria-label={t.nav.search}
            aria-haspopup="dialog"
            onClick={() => {
              setMobileSheet(null);
              setSearchModalOpen(true);
            }}
          >
            <Search size={21} strokeWidth={2.3} aria-hidden="true" />
          </button>

          <button
            type="button"
            className="mobile-bottom-item"
            data-active={mobileSheet === "activity" ? "true" : undefined}
            aria-haspopup="dialog"
            aria-expanded={mobileSheet === "activity"}
            onClick={() =>
              setMobileSheet((current) => (current === "activity" ? null : "activity"))
            }
          >
            <span className="mobile-bottom-icon" aria-hidden="true">
              <Clock size={19} />
            </span>
            <span>{locale === "id" ? "Terbaru" : "Recent"}</span>
          </button>

          <Link
            href="/settings"
            className="mobile-bottom-item"
            aria-current={path === "/settings" && !mobileSheet ? "page" : undefined}
            onClick={() => setMobileSheet(null)}
          >
            <span className="mobile-bottom-icon" aria-hidden="true">
              <Settings size={19} />
            </span>
            <span>{t.nav.settings}</span>
          </Link>
        </nav>
      )}

      {!isToolPage && (
        <>
          <MobileBrowseSheet
            open={mobileSheet === "browse"}
            currentPath={path}
            onClose={() => setMobileSheet(null)}
            onOpenSearch={() => setSearchModalOpen(true)}
          />
          <MobileActivitySheet
            open={mobileSheet === "activity"}
            onClose={() => setMobileSheet(null)}
            onFavoriteToggle={(toolName, added) => {
              showSnackbar(
                added
                  ? `${toolName} ${t.nav.addedToFavorites}`
                  : `${toolName} ${t.nav.removedFromFavorites}`,
                added ? "success" : "info"
              );
            }}
          />
        </>
      )}

      {isToolPage && (
        <MobileToolMoreSheet
          open={toolMoreOpen}
          onClose={() => setToolMoreOpen(false)}
          tool={activeTool}
          toolTitle={toolTitle}
          isFavorite={isFavorite}
          onToggleFavorite={handleToggleFavorite}
          onOpenSearch={() => setSearchModalOpen(true)}
          onShare={() => void handleShareTool()}
        />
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
      <Snackbar snackbar={snackbar} onDismiss={dismissSnackbar} />
    </ToolSearchContext>
  );
}
