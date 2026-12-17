"use client";

import { useId, useMemo, useState } from "react";
import {
  CheckSquare,
  Copy,
  Download,
  Eye,
  EyeOff,
  FileDown,
  FileText,
  FolderInput,
  Grid2x2,
  LayoutList,
  PenLine,
  RotateCcw,
  Search,
  SlidersHorizontal,
  Star,
  Trash2,
  X,
} from "lucide-react";
import { ActionButton } from "@/components/ui/action-button";
import { Checkbox } from "@/components/ui/checkbox";
import { CustomSelect } from "@/components/ui/custom-select";
import { DatePicker } from "@/components/ui/date-picker";
import { TextField } from "@/components/ui/text-field";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { useI18n } from "@/lib/i18n/context";
import { formatMessage } from "@/lib/i18n/format-message";
import {
  MOOD_IDS,
  type EntriesDisplayMode,
  type EntriesSortMode,
  type ExportMetadataOptions,
  type JournalCollection,
  type JournalEntry,
  type JournalTemplate,
  type MoodId,
} from "../types";
import { getActiveEntries, getTrashedEntries } from "../lib/analytics";
import { formatMediumDate, formatMonthGroupLabel, monthKeyFromDate } from "../lib/dates";
import {
  downloadEntriesPdf,
  downloadEntryMarkdown,
  downloadEntryPlainText,
} from "../lib/exports";
import { buildExcerpt } from "../lib/rich-text";
import { MascotCompanion } from "./mascot-companion";
import { MoodIcon } from "./mood-icon";
import styles from "../styles.module.css";

interface EntriesViewProps {
  entries: readonly JournalEntry[];
  collections: readonly JournalCollection[];
  templates: readonly JournalTemplate[];
  hideContentPreviews: boolean;
  showMascot: boolean;
  collectionFilter: string | null;
  onCollectionFilterChange: (collectionId: string | null) => void;
  exportOptions: ExportMetadataOptions;
  onToggleHidePreviews: () => void;
  onOpenEntry: (entryId: string) => void;
  onDuplicateEntry: (entry: JournalEntry) => void;
  onToggleFavorite: (entry: JournalEntry) => void;
  onMoveCollection: (entry: JournalEntry, collectionId: string | null) => void;
  onSoftDelete: (entryId: string) => void;
  onRestoreEntry: (entryId: string) => void;
  onPermanentDelete: (entryId: string) => void;
  onEmptyTrash: () => void;
  onStartWriting: () => void;
  onDismissMascot: () => void;
  onNotify: (message: string, variant?: "success" | "error" | "info") => void;
}

export function EntriesView({
  entries,
  collections,
  templates,
  hideContentPreviews,
  showMascot,
  collectionFilter,
  onCollectionFilterChange,
  exportOptions,
  onToggleHidePreviews,
  onOpenEntry,
  onDuplicateEntry,
  onToggleFavorite,
  onMoveCollection,
  onSoftDelete,
  onRestoreEntry,
  onPermanentDelete,
  onEmptyTrash,
  onStartWriting,
  onDismissMascot,
  onNotify,
}: EntriesViewProps) {
  const { locale, t } = useI18n();
  const c = t.journalStudio;
  const ec = c.entries;

  const [displayMode, setDisplayMode] = useState<EntriesDisplayMode>("timeline");
  const [sortMode, setSortMode] = useState<EntriesSortMode>("newest");
  const [searchQuery, setSearchQuery] = useState("");
  const [moodFilter, setMoodFilter] = useState<MoodId | "all">("all");
  const [templateFilter, setTemplateFilter] = useState<string>("all");
  const [favoritesOnly, setFavoritesOnly] = useState(false);
  const [draftsOnly, setDraftsOnly] = useState(false);
  const [dateFrom, setDateFrom] = useState("");
  const [dateTo, setDateTo] = useState("");
  const [showTrash, setShowTrash] = useState(false);
  const [filtersOpen, setFiltersOpen] = useState(false);
  const advancedFiltersId = useId();

  const [selectMode, setSelectMode] = useState(false);
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [confirmPermanentId, setConfirmPermanentId] = useState<string | null>(null);
  const [confirmEmptyTrash, setConfirmEmptyTrash] = useState(false);

  const activeEntries = useMemo(() => getActiveEntries(entries), [entries]);
  const trashedEntries = useMemo(() => getTrashedEntries(entries), [entries]);

  const collectionMap = useMemo(
    () => new Map(collections.map((col) => [col.id, col])),
    [collections]
  );

  const advancedFilterCount = [
    moodFilter !== "all",
    templateFilter !== "all",
    favoritesOnly,
    draftsOnly,
    Boolean(dateFrom || dateTo),
  ].filter(Boolean).length;
  const collectionOptions = collections
    .filter((collection) => !collection.archived)
    .map((collection) => ({ value: collection.id, label: collection.name }));
  const hasFilters =
    Boolean(searchQuery.trim()) || collectionFilter !== null || advancedFilterCount > 0;

  const filteredEntries = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const list = activeEntries.filter((entry) => {
      if (moodFilter !== "all" && entry.mood !== moodFilter) return false;
      if (templateFilter !== "all" && entry.templateId !== templateFilter) return false;
      if (collectionFilter !== null && entry.collectionId !== collectionFilter)
        return false;
      if (favoritesOnly && !entry.favorite) return false;
      if (draftsOnly && !entry.isDraft) return false;
      if (dateFrom && entry.journalDate < dateFrom) return false;
      if (dateTo && entry.journalDate > dateTo) return false;
      if (q) {
        const cleanTagQuery = q.startsWith("#") ? q.slice(1) : q;
        const inTitle = entry.title.toLowerCase().includes(q);
        const inBody = entry.plainText.toLowerCase().includes(q);
        const inTags = entry.tags.some((tag) =>
          tag.toLowerCase().includes(cleanTagQuery)
        );
        if (!inTitle && !inBody && !inTags) return false;
      }
      return true;
    });

    return [...list].sort((a, b) => {
      if (sortMode === "oldest") {
        const dateCmp = a.journalDate.localeCompare(b.journalDate);
        return dateCmp !== 0 ? dateCmp : a.journalTime.localeCompare(b.journalTime);
      }
      if (sortMode === "updated") {
        return b.updatedAt.localeCompare(a.updatedAt);
      }
      const dateCmp = b.journalDate.localeCompare(a.journalDate);
      return dateCmp !== 0 ? dateCmp : b.journalTime.localeCompare(a.journalTime);
    });
  }, [
    activeEntries,
    collectionFilter,
    dateFrom,
    dateTo,
    draftsOnly,
    favoritesOnly,
    moodFilter,
    searchQuery,
    sortMode,
    templateFilter,
  ]);

  const groupedByMonth = useMemo(() => {
    const groups: Array<{ monthKey: string; label: string; items: JournalEntry[] }> = [];
    const map = new Map<string, JournalEntry[]>();
    for (const entry of filteredEntries) {
      const mk = monthKeyFromDate(entry.journalDate);
      const list = map.get(mk);
      if (list) list.push(entry);
      else map.set(mk, [entry]);
    }
    for (const [monthKey, items] of map.entries()) {
      groups.push({
        monthKey,
        label: formatMonthGroupLabel(monthKey, locale),
        items,
      });
    }
    return groups;
  }, [filteredEntries, locale]);

  const clearAllFilters = () => {
    setSearchQuery("");
    setMoodFilter("all");
    setTemplateFilter("all");
    onCollectionFilterChange(null);
    setFavoritesOnly(false);
    setDraftsOnly(false);
    setDateFrom("");
    setDateTo("");
  };

  const toggleSelectId = (id: string) => {
    setSelectedIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
  };

  const handleBatchPdf = async () => {
    const chosen = activeEntries.filter((e) => selectedIds.includes(e.id));
    if (chosen.length === 0) return;
    await downloadEntriesPdf({
      entries: chosen,
      locale,
      options: exportOptions,
      moodLabels: c.moods,
      emotionLabels: c.emotions,
      collections,
      untitledLabel: ec.untitled,
      documentTitle: c.toolTitle,
    });
    setSelectMode(false);
    setSelectedIds([]);
  };

  const handleSingleExport = async (
    entry: JournalEntry,
    format: "pdf" | "md" | "txt"
  ) => {
    const params = {
      entry,
      locale,
      options: exportOptions,
      moodLabels: c.moods,
      emotionLabels: c.emotions,
      collections,
      untitledLabel: ec.untitled,
    };
    if (format === "md") {
      downloadEntryMarkdown(params);
    } else if (format === "txt") {
      downloadEntryPlainText(params);
    } else {
      await downloadEntriesPdf({
        entries: [entry],
        locale,
        options: exportOptions,
        moodLabels: c.moods,
        emotionLabels: c.emotions,
        collections,
        untitledLabel: ec.untitled,
        documentTitle: entry.title || ec.untitled,
      });
    }
  };

  const renderEntryCard = (entry: JournalEntry) => {
    const col = entry.collectionId ? collectionMap.get(entry.collectionId) : null;
    const fallbackTitle =
      entry.title.trim() ||
      `${ec.untitled} · ${formatMediumDate(entry.journalDate, locale)}`;
    const excerpt = buildExcerpt(entry.plainText);
    const isSelected = selectedIds.includes(entry.id);

    return (
      <article
        key={entry.id}
        className={`${styles.entryCard} ${
          displayMode === "list" ? styles.entryCardList : ""
        } ${isSelected ? styles.entryCardSelected : ""}`}
      >
        <div className={styles.entryCardTop}>
          <div className={styles.entryCardMeta}>
            {selectMode && (
              <Checkbox
                checked={isSelected}
                onChange={() => toggleSelectId(entry.id)}
                aria-label={fallbackTitle}
              />
            )}
            <span className={styles.entryDateText}>
              {formatMediumDate(entry.journalDate, locale)} · {entry.journalTime}
            </span>
            {entry.isDraft && (
              <span className={styles.draftMiniPill}>{c.editor.draftBadge}</span>
            )}
            {col && <span className={styles.collectionMiniPill}>{col.name}</span>}
          </div>

          <div className={styles.entryCardIcons}>
            {entry.mood && (
              <span className={styles.entryMoodChip} title={c.moods[entry.mood]}>
                <MoodIcon mood={entry.mood} size={20} />
                <span className={styles.hideOnNarrow}>{c.moods[entry.mood]}</span>
              </span>
            )}
            <button
              type="button"
              className={`${styles.iconGhostBtn} ${entry.favorite ? styles.starActive : ""}`}
              onClick={() => onToggleFavorite(entry)}
              aria-label={ec.actionFavorite}
              title={ec.actionFavorite}
            >
              <Star size={15} fill={entry.favorite ? "currentColor" : "none"} />
            </button>
          </div>
        </div>

        <button
          type="button"
          className={styles.entryCardClickable}
          onClick={() => (selectMode ? toggleSelectId(entry.id) : onOpenEntry(entry.id))}
        >
          <h4 className={styles.entryCardTitle}>{fallbackTitle}</h4>
          <p
            className={`${styles.entryCardPreview} ${hideContentPreviews ? styles.previewBlurred : ""}`}
          >
            {hideContentPreviews ? ec.previewHiddenText : excerpt || ec.noPreview}
          </p>
        </button>

        {entry.tags.length > 0 && (
          <div className={styles.entryCardTags}>
            {entry.tags.map((tag) => (
              <button
                key={tag}
                type="button"
                className={styles.tagMiniPill}
                onClick={() => setSearchQuery(`#${tag}`)}
              >
                #{tag}
              </button>
            ))}
          </div>
        )}

        <div className={styles.entryCardFooter}>
          <span className={styles.wordStatMini}>
            {formatMessage(c.editor.wordCount, { words: entry.wordCount })}
          </span>
          <div className={styles.entryCardActions}>
            <button
              type="button"
              className={styles.entryActionBtn}
              onClick={() => onOpenEntry(entry.id)}
              title={ec.actionOpen}
            >
              <PenLine size={13} aria-hidden="true" />
              <span>{ec.actionOpen}</span>
            </button>
            <button
              type="button"
              className={styles.entryActionBtn}
              onClick={() => {
                onDuplicateEntry(entry);
                onNotify(ec.duplicatedToast, "info");
              }}
              title={ec.actionDuplicate}
              aria-label={ec.actionDuplicate}
            >
              <Copy size={13} />
            </button>
            <button
              type="button"
              className={styles.entryActionBtn}
              onClick={() => void handleSingleExport(entry, "pdf")}
              title={ec.actionExportPdf}
              aria-label={ec.actionExportPdf}
            >
              <FileDown size={13} />
            </button>
            <button
              type="button"
              className={styles.entryActionBtn}
              onClick={() => void handleSingleExport(entry, "md")}
              title={ec.actionExportMd}
              aria-label={ec.actionExportMd}
            >
              <FileText size={13} />
            </button>
            <button
              type="button"
              className={styles.entryActionBtn}
              onClick={() => void handleSingleExport(entry, "txt")}
              title={ec.actionExportTxt}
              aria-label={ec.actionExportTxt}
            >
              <Download size={13} />
            </button>
            <div className={styles.moveCollectionWrap}>
              <FolderInput size={13} aria-hidden="true" />
              <CustomSelect
                ariaLabel={ec.actionMove}
                value={col && !col.archived ? col.id : ""}
                onChange={(value) => onMoveCollection(entry, value || null)}
                options={[
                  { value: "", label: c.editor.noCollection },
                  ...collectionOptions,
                ]}
                variant="compact"
              />
            </div>
            <button
              type="button"
              className={`${styles.entryActionBtn} ${styles.entryActionDanger}`}
              onClick={() => {
                onSoftDelete(entry.id);
                onNotify(ec.movedToTrashToast, "info");
              }}
              title={ec.actionDelete}
              aria-label={ec.actionDelete}
            >
              <Trash2 size={13} />
            </button>
          </div>
        </div>
      </article>
    );
  };

  if (showTrash) {
    return (
      <section className={styles.entriesShell}>
        <div className={styles.entriesHeaderBar}>
          <div>
            <h2 className={styles.viewHeading}>{c.nav.trash}</h2>
            <p className={styles.sectionSub}>{ec.trashNotice}</p>
          </div>
          <div className={styles.rowActions}>
            <ActionButton
              variant="secondary"
              size="sm"
              onClick={() => setShowTrash(false)}
            >
              {ec.backToEntries}
            </ActionButton>
            {trashedEntries.length > 0 && (
              <ActionButton
                variant="danger"
                size="sm"
                onClick={() => setConfirmEmptyTrash(true)}
              >
                <Trash2 size={14} aria-hidden="true" />
                {ec.emptyTrash}
              </ActionButton>
            )}
          </div>
        </div>

        {trashedEntries.length === 0 ? (
          <div className={styles.emptyStateCard}>
            <p className={styles.sectionSub}>{ec.emptyTrashState}</p>
          </div>
        ) : (
          <div className={styles.entriesListStack}>
            {trashedEntries.map((entry) => (
              <article key={entry.id} className={styles.entryCard}>
                <div className={styles.entryCardTop}>
                  <span className={styles.entryDateText}>
                    {formatMediumDate(entry.journalDate, locale)} · {entry.journalTime}
                  </span>
                  <div className={styles.rowActions}>
                    <ActionButton
                      variant="secondary"
                      size="sm"
                      onClick={() => {
                        onRestoreEntry(entry.id);
                        onNotify(ec.restoredToast, "success");
                      }}
                    >
                      <RotateCcw size={13} aria-hidden="true" />
                      {ec.restore}
                    </ActionButton>
                    <ActionButton
                      variant="danger"
                      size="sm"
                      onClick={() => setConfirmPermanentId(entry.id)}
                    >
                      <Trash2 size={13} aria-hidden="true" />
                      {ec.deleteForever}
                    </ActionButton>
                  </div>
                </div>
                <h4 className={styles.entryCardTitle}>
                  {entry.title.trim() || ec.untitled}
                </h4>
                <p className={styles.entryCardPreview}>
                  {hideContentPreviews
                    ? ec.previewHiddenText
                    : buildExcerpt(entry.plainText)}
                </p>
              </article>
            ))}
          </div>
        )}

        <ConfirmDialog
          open={confirmPermanentId !== null}
          onClose={() => setConfirmPermanentId(null)}
          onConfirm={() => {
            if (confirmPermanentId) onPermanentDelete(confirmPermanentId);
            setConfirmPermanentId(null);
          }}
          title={ec.deleteForeverTitle}
          description={ec.deleteForeverDesc}
          confirmLabel={ec.deleteForever}
          tone="danger"
        />

        <ConfirmDialog
          open={confirmEmptyTrash}
          onClose={() => setConfirmEmptyTrash(false)}
          onConfirm={() => {
            onEmptyTrash();
            setConfirmEmptyTrash(false);
          }}
          title={ec.emptyTrashTitle}
          description={formatMessage(ec.emptyTrashDesc, { count: trashedEntries.length })}
          confirmLabel={ec.emptyTrash}
          tone="danger"
        />
      </section>
    );
  }

  return (
    <section className={styles.entriesShell}>
      {/* Header & Utility Actions */}
      <div className={styles.entriesHeaderBar}>
        <div>
          <h2 className={styles.viewHeading}>{ec.title}</h2>
        </div>
        <div className={styles.rowActions}>
          <ActionButton
            variant="ghost"
            size="sm"
            active={hideContentPreviews}
            onClick={onToggleHidePreviews}
          >
            {hideContentPreviews ? <Eye size={14} /> : <EyeOff size={14} />}
            <span>{hideContentPreviews ? ec.showPreviews : ec.hidePreviews}</span>
          </ActionButton>

          {activeEntries.length > 0 && (
            <ActionButton
              variant={selectMode ? "primary" : "secondary"}
              size="sm"
              onClick={() => {
                if (selectMode && selectedIds.length > 0) {
                  void handleBatchPdf();
                } else {
                  setSelectMode((prev) => !prev);
                  setSelectedIds([]);
                }
              }}
            >
              <CheckSquare size={14} aria-hidden="true" />
              <span>
                {selectMode
                  ? selectedIds.length > 0
                    ? formatMessage(ec.exportSelectedPdf, { count: selectedIds.length })
                    : ec.cancelSelect
                  : ec.selectMode}
              </span>
            </ActionButton>
          )}

          <ActionButton variant="ghost" size="sm" onClick={() => setShowTrash(true)}>
            <Trash2 size={14} aria-hidden="true" />
            <span>{formatMessage(ec.trashButton, { count: trashedEntries.length })}</span>
          </ActionButton>
        </div>
      </div>

      {/* Search & Filter Toolbar */}
      <div className={styles.filterToolbar}>
        <div className={styles.searchFieldWrap}>
          <Search size={15} className={styles.searchIcon} aria-hidden="true" />
          <TextField
            standalone
            type="search"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder={ec.searchPlaceholder}
            aria-label={ec.searchPlaceholder}
            className={styles.searchInput}
          />
          {searchQuery && (
            <button
              type="button"
              className={styles.clearSearchBtn}
              onClick={() => setSearchQuery("")}
              aria-label="Clear search"
            >
              <X size={13} />
            </button>
          )}
        </div>

        <div className={styles.displayToggleGroup} role="group" aria-label="View mode">
          <button
            type="button"
            className={`${styles.displayToggleBtn} ${
              displayMode === "timeline" ? styles.displayToggleActive : ""
            }`}
            onClick={() => setDisplayMode("timeline")}
          >
            {ec.viewTimeline}
          </button>
          <button
            type="button"
            className={`${styles.displayToggleBtn} ${
              displayMode === "list" ? styles.displayToggleActive : ""
            }`}
            onClick={() => setDisplayMode("list")}
            aria-label={ec.viewList}
            title={ec.viewList}
          >
            <LayoutList size={14} />
          </button>
          <button
            type="button"
            className={`${styles.displayToggleBtn} ${
              displayMode === "grid" ? styles.displayToggleActive : ""
            }`}
            onClick={() => setDisplayMode("grid")}
            aria-label={ec.viewGrid}
            title={ec.viewGrid}
          >
            <Grid2x2 size={14} />
          </button>
        </div>
      </div>

      {/* Filter Pills & Selectors */}
      <div className={styles.filterControlsRow}>
        <CustomSelect
          ariaLabel={ec.filterAllCollections}
          value={collectionFilter ?? ""}
          onChange={(value) => onCollectionFilterChange(value || null)}
          options={[{ value: "", label: ec.filterAllCollections }, ...collectionOptions]}
          className={styles.entryCollectionFilter}
          variant="compact"
        />

        <ActionButton
          className={styles.mobileEntryFilterToggle}
          aria-expanded={filtersOpen}
          aria-controls={advancedFiltersId}
          aria-label={
            advancedFilterCount > 0
              ? formatMessage(ec.activeFilters, { count: advancedFilterCount })
              : ec.filters
          }
          onClick={() => setFiltersOpen((open) => !open)}
        >
          <SlidersHorizontal size={15} aria-hidden="true" />
          {ec.filters}
          {advancedFilterCount > 0 && (
            <span className={styles.activeFilterCount} aria-hidden="true">
              {advancedFilterCount}
            </span>
          )}
        </ActionButton>

        <div
          id={advancedFiltersId}
          className={styles.advancedEntryFilters}
          data-open={filtersOpen}
        >
          <CustomSelect
            ariaLabel={ec.filterAllMoods}
            value={moodFilter}
            onChange={(value) => setMoodFilter(value as MoodId | "all")}
            options={[
              { value: "all", label: ec.filterAllMoods },
              ...MOOD_IDS.map((mood) => ({ value: mood, label: c.moods[mood] })),
            ]}
            className={styles.entryAdvancedSelect}
            variant="compact"
          />

          <CustomSelect
            ariaLabel={ec.filterAllTemplates}
            value={templateFilter}
            onChange={setTemplateFilter}
            options={[
              { value: "all", label: ec.filterAllTemplates },
              ...templates.map((template) => ({
                value: template.id,
                label: template.name,
              })),
            ]}
            className={styles.entryAdvancedSelect}
            variant="compact"
          />

          <CustomSelect
            ariaLabel={ec.sortLabel}
            value={sortMode}
            onChange={(value) => setSortMode(value as EntriesSortMode)}
            options={[
              { value: "newest", label: ec.sortNewest },
              { value: "oldest", label: ec.sortOldest },
              { value: "updated", label: ec.sortUpdated },
            ]}
            className={`${styles.entryAdvancedSelect} ${styles.entrySortFilter}`}
            variant="compact"
          />

          <DatePicker
            label={ec.filterFrom}
            locale={locale}
            value={dateFrom}
            onChange={setDateFrom}
            variant="compact"
            containerClassName={styles.entryFilterDate}
          />
          <DatePicker
            label={ec.filterTo}
            locale={locale}
            value={dateTo}
            onChange={setDateTo}
            variant="compact"
            containerClassName={styles.entryFilterDate}
          />

          <button
            type="button"
            aria-pressed={favoritesOnly}
            className={`${styles.chipBtn} ${favoritesOnly ? styles.chipBtnActive : ""}`}
            onClick={() => setFavoritesOnly((prev) => !prev)}
          >
            <Star size={12} aria-hidden="true" /> {ec.filterFavorites}
          </button>

          <button
            type="button"
            aria-pressed={draftsOnly}
            className={`${styles.chipBtn} ${draftsOnly ? styles.chipBtnActive : ""}`}
            onClick={() => setDraftsOnly((prev) => !prev)}
          >
            {ec.filterDrafts}
          </button>
        </div>

        {hasFilters && (
          <button type="button" className={styles.textLinkBtn} onClick={clearAllFilters}>
            {ec.clearFilters}
          </button>
        )}
      </div>

      {/* Results Area */}
      {filteredEntries.length === 0 ? (
        <div className={styles.emptyStateCard}>
          <MascotCompanion
            scene="empty"
            visible={showMascot}
            onDismiss={onDismissMascot}
          />
          <p className={styles.emptyStateText}>
            {activeEntries.length === 0
              ? ec.emptyAll
              : favoritesOnly
                ? ec.emptyFavorites
                : ec.emptySearch}
          </p>
          {activeEntries.length === 0 ? (
            <ActionButton variant="primary" onClick={onStartWriting}>
              <PenLine size={15} aria-hidden="true" />
              {c.nav.newEntry}
            </ActionButton>
          ) : (
            <ActionButton variant="secondary" onClick={clearAllFilters}>
              {ec.clearFilters}
            </ActionButton>
          )}
        </div>
      ) : displayMode === "timeline" ? (
        <div className={styles.timelineGroups}>
          {groupedByMonth.map((group) => (
            <div key={group.monthKey} className={styles.monthGroup}>
              <h3 className={styles.monthGroupHeading}>{group.label}</h3>
              <div className={styles.entriesTimelineStack}>
                {group.items.map(renderEntryCard)}
              </div>
            </div>
          ))}
        </div>
      ) : (
        <div
          className={
            displayMode === "grid" ? styles.entriesGrid : styles.entriesListStack
          }
        >
          {filteredEntries.map(renderEntryCard)}
        </div>
      )}
    </section>
  );
}
