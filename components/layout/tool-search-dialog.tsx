"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { ArrowRight, Clock, Delete, Search, Star, X } from "lucide-react";
import {
  availableTools,
  categoryFilters,
  tools,
  searchTools,
  isFeaturedTool,
  toolCategoryLabel,
  toolCopy,
} from "@/config/tools";
import {
  MAX_RECENT_TOOLS_SEARCH,
  SETTINGS_CHANGE_EVENT,
  getFavoriteTools,
  getRecentTools,
} from "@/lib/browser/settings";
import { ToolIcon } from "@/components/cummon/tool-icon";
import { useI18n } from "@/lib/i18n/context";

interface SearchModalProps {
  onClose: () => void;
}

export function SearchModal({ onClose }: SearchModalProps) {
  const { locale, t } = useI18n();
  const dialogRef = useRef<HTMLDialogElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const listRef = useRef<HTMLDivElement>(null);
  const [query, setQuery] = useState("");
  const [debouncedQuery, setDebouncedQuery] = useState("");
  const [selectedCategory, setSelectedCategory] = useState<string>("All");
  const [favoriteSlugs, setFavoriteSlugs] = useState<string[]>([]);
  const [recentSlugs, setRecentSlugs] = useState<string[]>([]);

  useEffect(() => {
    const syncLists = () => {
      setFavoriteSlugs(getFavoriteTools());
      setRecentSlugs(getRecentTools());
    };
    syncLists();
    window.addEventListener(SETTINGS_CHANGE_EVENT, syncLists);
    return () => window.removeEventListener(SETTINGS_CHANGE_EVENT, syncLists);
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
        .slice(0, MAX_RECENT_TOOLS_SEARCH),
    [recentSlugs]
  );

  useEffect(() => {
    if (!query.trim()) {
      setDebouncedQuery("");
      return;
    }
    const timer = setTimeout(() => setDebouncedQuery(query), 150);
    return () => clearTimeout(timer);
  }, [query]);

  const term = debouncedQuery.trim();
  const filteredTools = useMemo(
    () => (term ? searchTools(tools, term, selectedCategory, locale) : []),
    [term, selectedCategory, locale]
  );

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    const previousFocus = document.activeElement;
    dialog.showModal();
    inputRef.current?.focus();

    return () => {
      dialog.close();
      if (previousFocus instanceof HTMLElement)
        previousFocus.focus({ preventScroll: true });
    };
  }, []);

  const handleInputKeyDown = (event: React.KeyboardEvent<HTMLInputElement>) => {
    if (event.nativeEvent.isComposing) return;

    const results = listRef.current?.querySelectorAll("a");
    if (!results?.length) return;

    if (event.key === "Enter" && term && filteredTools.length === 1) {
      event.preventDefault();
      results[0].click();
      return;
    }

    if (["Enter", "ArrowDown", "ArrowUp"].includes(event.key)) {
      event.preventDefault();
      results[event.key === "ArrowUp" ? results.length - 1 : 0]?.focus();
    }
  };

  const handleResultsKeyDown = (event: React.KeyboardEvent<HTMLDivElement>) => {
    if (!["ArrowDown", "ArrowUp"].includes(event.key) || event.nativeEvent.isComposing)
      return;
    const links = Array.from(event.currentTarget.querySelectorAll("a"));
    const index = links.findIndex((link) => link === event.target);
    if (index < 0) return;
    event.preventDefault();
    const next = links[index + (event.key === "ArrowDown" ? 1 : -1)];
    (next ?? inputRef.current)?.focus();
  };

  return (
    <dialog
      ref={dialogRef}
      className="search-modal-backdrop"
      onCancel={(event) => {
        event.preventDefault();
        onClose();
      }}
      onKeyDown={(event) => {
        if (event.key !== "Escape" || event.nativeEvent.isComposing) return;
        event.preventDefault();
        onClose();
      }}
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
      aria-label={t.nav.searchToolsShortcut}
    >
      <div className="search-modal-container">
        {/* Search Input Bar */}
        <div className="search-modal-header">
          <Search size={18} className="search-modal-icon" aria-hidden="true" />
          <input
            ref={inputRef}
            type="search"
            name="q"
            className="search-modal-input"
            value={query}
            onChange={(event) => setQuery(event.currentTarget.value)}
            onKeyDown={handleInputKeyDown}
            placeholder={t.nav.searchPlaceholder}
            maxLength={64}
            autoComplete="off"
            spellCheck={false}
            aria-label={t.nav.searchToolsShortcut}
          />
          <div className="search-modal-action-slot">
            {query ? (
              <button
                type="button"
                className="search-modal-clear"
                onClick={() => {
                  setQuery("");
                  setDebouncedQuery("");
                  inputRef.current?.focus();
                }}
                aria-label={t.nav.clearSearch}
              >
                <Delete size={16} aria-hidden="true" />
              </button>
            ) : null}
            <button
              type="button"
              className="search-modal-clear"
              onClick={onClose}
              aria-label={t.nav.closeSearch}
            >
              <X size={16} aria-hidden="true" />
            </button>
          </div>
        </div>

        <span className="sr-only" role="status">
          {term
            ? `${filteredTools.length} ${filteredTools.length === 1 ? "tool" : "tools"} found.`
            : ""}
        </span>
        {(term || favoriteTools.length > 0 || recentTools.length > 0) && (
          <div className="search-modal-content">
            <div className="search-modal-content-inner">
              {!term ? (
                <div
                  className="search-modal-results"
                  ref={listRef}
                  onKeyDown={handleResultsKeyDown}
                >
                  {favoriteTools.length > 0 && (
                    <div className="search-quick-group">
                      <div className="search-section-label">
                        <Star size={12} aria-hidden="true" />
                        {t.nav.favorites}
                      </div>
                      {favoriteTools
                        .map((tool) => toolCopy(tool, locale))
                        .map((tool) => (
                          <Link
                            key={`fav-${tool.slug}`}
                            href={`/tools/${tool.slug}`}
                            className="search-result-item"
                            prefetch={false}
                            onNavigate={onClose}
                          >
                            <div className="search-result-icon" aria-hidden="true">
                              <ToolIcon name={tool.icon} size={18} />
                            </div>
                            <div className="search-result-body">
                              <div className="search-result-title-row">
                                <span className="search-result-name">{tool.name}</span>
                                <span className="search-result-cat">
                                  {toolCategoryLabel(tool.category, locale)}
                                </span>
                              </div>
                              <p className="search-result-desc">{tool.description}</p>
                            </div>
                            <div className="search-result-action" aria-hidden="true">
                              <ArrowRight size={14} className="search-result-arrow" />
                            </div>
                          </Link>
                        ))}
                    </div>
                  )}

                  {recentTools.length > 0 && (
                    <div className="search-quick-group">
                      <div className="search-section-label">
                        <Clock size={12} aria-hidden="true" />
                        {t.nav.recentlyUsed}
                      </div>
                      {recentTools
                        .map((tool) => toolCopy(tool, locale))
                        .map((tool) => (
                          <Link
                            key={`recent-${tool.slug}`}
                            href={`/tools/${tool.slug}`}
                            className="search-result-item"
                            prefetch={false}
                            onNavigate={onClose}
                          >
                            <div className="search-result-icon" aria-hidden="true">
                              <ToolIcon name={tool.icon} size={18} />
                            </div>
                            <div className="search-result-body">
                              <div className="search-result-title-row">
                                <span className="search-result-name">{tool.name}</span>
                                <span className="search-result-cat">
                                  {toolCategoryLabel(tool.category, locale)}
                                </span>
                              </div>
                              <p className="search-result-desc">{tool.description}</p>
                            </div>
                            <div className="search-result-action" aria-hidden="true">
                              <ArrowRight size={14} className="search-result-arrow" />
                            </div>
                          </Link>
                        ))}
                    </div>
                  )}
                </div>
              ) : (
                <>
                  {/* Category Filter Pills */}
                  <div
                    className="search-modal-categories"
                    role="group"
                    aria-label={t.categories.allCategories}
                  >
                    {categoryFilters.map(({ value }) => (
                      <button
                        key={value}
                        type="button"
                        aria-pressed={selectedCategory === value}
                        className={`search-cat-pill ${selectedCategory === value ? "active" : ""}`}
                        onClick={() => setSelectedCategory(value)}
                      >
                        {value === "All"
                          ? t.nav.allCategories
                          : toolCategoryLabel(value, locale)}
                      </button>
                    ))}
                  </div>

                  {/* Results List */}
                  <div
                    className="search-modal-results"
                    ref={listRef}
                    onKeyDown={handleResultsKeyDown}
                  >
                    {filteredTools.length > 0 ? (
                      filteredTools
                        .map((tool) => toolCopy(tool, locale))
                        .map((tool) => (
                          <Link
                            key={tool.slug}
                            href={`/tools/${tool.slug}`}
                            className="search-result-item"
                            prefetch={false}
                            onNavigate={onClose}
                          >
                            <div className="search-result-icon" aria-hidden="true">
                              <ToolIcon name={tool.icon} size={18} />
                            </div>
                            <div className="search-result-body">
                              <div className="search-result-title-row">
                                <span className="search-result-name">{tool.name}</span>
                                {favoriteSlugs.includes(tool.slug) && (
                                  <span className="search-result-tag">
                                    <Star
                                      size={10}
                                      fill="currentColor"
                                      aria-hidden="true"
                                    />
                                    {t.nav.favoriteTag}
                                  </span>
                                )}
                                {isFeaturedTool(tool.slug) && (
                                  <span className="search-result-tag">
                                    <span
                                      className="search-result-tag-dot"
                                      aria-hidden="true"
                                    />
                                    {t.nav.featuredTag}
                                  </span>
                                )}
                                <span className="search-result-cat">
                                  {toolCategoryLabel(tool.category, locale)}
                                </span>
                              </div>
                              <p className="search-result-desc">
                                {tool.status === "available"
                                  ? tool.description
                                  : t.nav.comingSoonDesc}
                              </p>
                              {tool.status === "available" &&
                                tool.highlights &&
                                tool.highlights.length > 0 && (
                                  <div className="search-result-highlights">
                                    {tool.highlights.slice(0, 3).map((item) => (
                                      <span
                                        key={item}
                                        className="search-result-highlight"
                                      >
                                        {item}
                                      </span>
                                    ))}
                                  </div>
                                )}
                            </div>
                            <div className="search-result-action" aria-hidden="true">
                              <ArrowRight size={14} className="search-result-arrow" />
                            </div>
                          </Link>
                        ))
                    ) : (
                      <div className="search-empty-state">
                        <Search size={32} className="search-empty-icon" />
                        <p className="search-empty-title">
                          {t.nav.noToolsFound} &ldquo;{term}&rdquo;
                        </p>
                        <p className="search-empty-hint">{t.nav.noToolsHint}</p>
                      </div>
                    )}
                  </div>
                </>
              )}

              {/* Modal Footer with Keyboard Shortcuts */}
              <div className="search-modal-footer">
                <div className="search-footer-shortcuts">
                  <span className="search-shortcut-item">
                    <kbd>↑</kbd>
                    <kbd>↓</kbd>
                    <span>{t.nav.navigateHint}</span>
                  </span>
                  <span className="search-shortcut-item">
                    <kbd>↵</kbd>
                    <span>{t.nav.chooseHint}</span>
                  </span>
                  <span className="search-shortcut-item">
                    <kbd>esc</kbd>
                    <span>{t.nav.closeHint}</span>
                  </span>
                </div>
                <span className="search-footer-meta">
                  {availableTools.length} {t.nav.availableToolsCount}
                </span>
              </div>
            </div>
          </div>
        )}
      </div>
    </dialog>
  );
}
