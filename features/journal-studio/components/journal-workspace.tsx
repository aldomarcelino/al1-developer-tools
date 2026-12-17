"use client";

import {
  lazy,
  Suspense,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react";
import {
  ArrowLeft,
  BarChart3,
  BookOpen,
  CalendarDays,
  Download,
  Feather,
  FolderOpen,
  LayoutDashboard,
  LayoutTemplate,
  LockKeyhole,
  Menu,
  Plus,
  RefreshCw,
  ShieldCheck,
  SlidersHorizontal,
} from "lucide-react";
import { ActionButton } from "@/components/ui/action-button";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { ModalDialog } from "@/components/ui/modal-dialog";
import { Snackbar } from "@/components/ui/snackbar";
import { useSnackbar } from "@/hooks/use-snackbar";
import { useI18n } from "@/lib/i18n/context";
import { formatMessage } from "@/lib/i18n/format-message";
import type {
  ExportMetadataOptions,
  JournalEntry,
  JournalTemplate,
  JournalView,
} from "../types";
import { useJournalStore } from "../hooks/use-journal-store";
import { deriveAllTags, getActiveEntries } from "../lib/analytics";
import { daysSinceIso, formatMediumDate, todayDateKey } from "../lib/dates";
import { createId, createNewEntry } from "../lib/model";
import { promptToRichDocument, templateQuestionsToRichDocument } from "../lib/rich-text";
import { JournalLanding } from "./journal-landing";
import { MoodIcon } from "./mood-icon";
import { OverviewView } from "./overview-view";
import { VaultLockScreen } from "./vault-lock-screen";
import type { SettingsTab } from "./settings-backup-modal";
import styles from "../styles.module.css";

const JournalEditor = lazy(() =>
  import("./journal-editor").then((m) => ({ default: m.JournalEditor }))
);
const EntriesView = lazy(() =>
  import("./entries-view").then((m) => ({ default: m.EntriesView }))
);
const CalendarView = lazy(() =>
  import("./calendar-view").then((m) => ({ default: m.CalendarView }))
);
const InsightsView = lazy(() =>
  import("./insights-view").then((m) => ({ default: m.InsightsView }))
);
const TemplatesModal = lazy(() =>
  import("./templates-modal").then((m) => ({ default: m.TemplatesModal }))
);
const SettingsBackupModal = lazy(() =>
  import("./settings-backup-modal").then((m) => ({ default: m.SettingsBackupModal }))
);

const VALID_VIEWS = new Set<JournalView>([
  "overview",
  "write",
  "entries",
  "calendar",
  "insights",
]);

function parseViewParam(value: string | null): JournalView {
  return value && VALID_VIEWS.has(value as JournalView)
    ? (value as JournalView)
    : "overview";
}

function isStudioUrl(search: string, hash: string): boolean {
  const params = new URLSearchParams(search);
  return (
    params.get("mode") === "studio" ||
    params.get("mode") === "edit" ||
    Boolean(params.get("tab")) ||
    hash === "#edit"
  );
}

function syncStudioUrl(
  inStudio: boolean,
  nextView: JournalView,
  options?: { push?: boolean; preview?: boolean }
) {
  if (typeof window === "undefined") return;
  const url = new URL(window.location.href);
  if (inStudio) {
    url.searchParams.set("mode", "studio");
    url.searchParams.set("tab", nextView);
    if (options?.preview) {
      url.searchParams.set("preview", "1");
    } else if (options?.preview === false) {
      url.searchParams.delete("preview");
    }
    url.hash = "";
  } else {
    url.searchParams.delete("mode");
    url.searchParams.delete("tab");
    url.searchParams.delete("preview");
    url.hash = "";
  }
  if (url.href !== window.location.href) {
    if (options?.push) {
      window.history.pushState(null, "", url);
    } else {
      window.history.replaceState(null, "", url);
    }
  }
}

interface JournalWorkspaceProps {
  children?: ReactNode;
}

export function JournalWorkspace({ children }: JournalWorkspaceProps) {
  const { locale, t } = useI18n();
  const c = t.journalStudio;
  const store = useJournalStore(locale);
  const { enterPreviewMode, exitPreviewMode } = store;
  const { snackbar, showSnackbar, dismissSnackbar } = useSnackbar();

  const [inWorkspace, setInWorkspace] = useState(false);
  const [view, setView] = useState<JournalView>("overview");
  const [activeEntryId, setActiveEntryId] = useState<string | null>(null);
  const [ephemeralDraft, setEphemeralDraft] = useState<JournalEntry | null>(null);
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [distractionFree, setDistractionFree] = useState(false);

  const [templatesOpen, setTemplatesOpen] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [settingsTab, setSettingsTab] = useState<SettingsTab>("privacy");

  const [collectionFilter, setCollectionFilter] = useState<string | null>(null);
  const [calendarDateFocus, setCalendarDateFocus] = useState<string | null>(null);
  const [confirmResetCorrupt, setConfirmResetCorrupt] = useState(false);

  const workspaceRootRef = useRef<HTMLDivElement>(null);
  const previousModeRef = useRef(false);
  const centerStageRef = useRef<HTMLDivElement>(null);
  const previewRequestedRef = useRef(false);

  const [exportOptions, setExportOptions] = useState<ExportMetadataOptions>({
    includeDate: true,
    includeMood: true,
    includeSecondaryEmotions: true,
    includeTags: true,
    includeCollection: true,
  });

  const setStudioPreview = useCallback(
    (enabled: boolean) => {
      if (enabled === previewRequestedRef.current) return;
      previewRequestedRef.current = enabled;
      setActiveEntryId(null);
      setEphemeralDraft(null);
      setCollectionFilter(null);
      setCalendarDateFocus(null);
      setDistractionFree(false);
      setMobileMenuOpen(false);
      setTemplatesOpen(false);
      setSettingsOpen(false);
      setConfirmResetCorrupt(false);
      if (enabled) enterPreviewMode();
      else exitPreviewMode();
    },
    [enterPreviewMode, exitPreviewMode]
  );

  // Read URL params on initial mount & respond to browser Back/Forward navigation
  useEffect(() => {
    const syncFromLocation = () => {
      const studioActive = isStudioUrl(window.location.search, window.location.hash);
      const params = new URLSearchParams(window.location.search);
      setInWorkspace(studioActive);
      setStudioPreview(studioActive && params.get("preview") === "1");
      if (studioActive) {
        setView(parseViewParam(params.get("tab")));
      } else {
        setDistractionFree(false);
        setMobileMenuOpen(false);
      }
    };
    syncFromLocation();
    window.addEventListener("popstate", syncFromLocation);
    window.addEventListener("hashchange", syncFromLocation);
    return () => {
      window.removeEventListener("popstate", syncFromLocation);
      window.removeEventListener("hashchange", syncFromLocation);
    };
  }, [setStudioPreview]);

  // Scroll cleanly to top & manage focus when toggling between Landing and Fullscreen Studio
  useEffect(() => {
    if (previousModeRef.current === inWorkspace) return;
    previousModeRef.current = inWorkspace;
    workspaceRootRef.current?.focus({ preventScroll: true });
    window.scrollTo({ top: 0, behavior: "instant" });
  }, [inWorkspace]);

  useEffect(() => {
    if (!inWorkspace) return;
    centerStageRef.current?.scrollTo({ top: 0, behavior: "instant" });
    window.scrollTo({ top: 0, behavior: "instant" });
  }, [inWorkspace, view, activeEntryId]);

  const activeEntries = useMemo(
    () => getActiveEntries(store.workspace.entries),
    [store.workspace.entries]
  );

  const recentEntries = useMemo(
    () =>
      [...activeEntries]
        .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt))
        .slice(0, 6),
    [activeEntries]
  );

  const allTags = useMemo(() => deriveAllTags(activeEntries), [activeEntries]);

  const activeEntry = useMemo(() => {
    if (ephemeralDraft && activeEntryId === ephemeralDraft.id) {
      return ephemeralDraft;
    }
    if (activeEntryId) {
      const found = activeEntries.find((e) => e.id === activeEntryId);
      if (found) return found;
    }
    return recentEntries[0] ?? null;
  }, [activeEntries, activeEntryId, ephemeralDraft, recentEntries]);

  const entryHasMeaningfulContent = (entry: JournalEntry): boolean =>
    Boolean(
      entry.title.trim() ||
      entry.plainText.trim() ||
      entry.mood !== null ||
      entry.tags.length > 0 ||
      entry.attachments.length > 0 ||
      !entry.isDraft
    );

  const startFreshEntry = useCallback(
    (params?: Parameters<typeof createNewEntry>[0]) => {
      const created = createNewEntry({
        collectionId: store.workspace.preferences.defaultCollectionId,
        ...params,
      });
      if (entryHasMeaningfulContent(created)) {
        setEphemeralDraft(null);
        store.upsertEntry(created, true);
      } else {
        setEphemeralDraft(created);
      }
      setActiveEntryId(created.id);
      setView("write");
      setInWorkspace(true);
      syncStudioUrl(true, "write", { push: !inWorkspace });
      setMobileMenuOpen(false);
    },
    [inWorkspace, store]
  );

  const handleEnterStudio = useCallback(
    (targetView: JournalView = "overview", options?: { startNew?: boolean }) => {
      if (options?.startNew) {
        startFreshEntry();
        return;
      }
      if (targetView === "write" && !activeEntry) {
        startFreshEntry();
        return;
      }
      setView(targetView);
      setInWorkspace(true);
      syncStudioUrl(true, targetView, { push: true });
    },
    [activeEntry, startFreshEntry]
  );

  const handleEnterPreviewFromLanding = useCallback(() => {
    setStudioPreview(true);
    setView("overview");
    setInWorkspace(true);
    syncStudioUrl(true, "overview", { push: true, preview: true });
  }, [setStudioPreview]);

  const handleExitStudio = useCallback(() => {
    setEphemeralDraft(null);
    setDistractionFree(false);
    setMobileMenuOpen(false);
    setStudioPreview(false);
    setInWorkspace(false);
    syncStudioUrl(false, "overview", { push: true });
  }, [setStudioPreview]);

  const handleEditorChange = useCallback(
    (updated: JournalEntry, immediate = false) => {
      if (ephemeralDraft && updated.id === ephemeralDraft.id) {
        if (!entryHasMeaningfulContent(updated)) {
          setEphemeralDraft(updated);
          return;
        }
        setEphemeralDraft(null);
        store.upsertEntry(updated, immediate);
        return;
      }
      store.upsertEntry(updated, immediate);
    },
    [ephemeralDraft, store]
  );

  const handleUseTemplate = useCallback(
    (template: JournalTemplate) => {
      const content = templateQuestionsToRichDocument(template.questions);
      startFreshEntry({
        content,
        templateId: template.id,
        collectionId:
          template.category === "study"
            ? "col-study"
            : template.category === "career"
              ? "col-career"
              : template.category === "gratitude"
                ? "col-gratitude"
                : template.category === "creative"
                  ? "col-creative"
                  : store.workspace.preferences.defaultCollectionId,
        isDraft: true,
      });
    },
    [startFreshEntry, store.workspace.preferences.defaultCollectionId]
  );

  const handleStartTemplateById = useCallback(
    (templateId: string) => {
      const found = store.allTemplates.find((tpl) => tpl.id === templateId);
      if (found) {
        handleUseTemplate(found);
      } else {
        startFreshEntry();
      }
    },
    [handleUseTemplate, startFreshEntry, store.allTemplates]
  );

  const handleAnswerPrompt = useCallback(
    (promptText: string) => {
      startFreshEntry({
        content: promptToRichDocument(promptText),
        isDraft: true,
      });
    },
    [startFreshEntry]
  );

  const handleOpenEntry = useCallback((entryId: string) => {
    setEphemeralDraft(null);
    setActiveEntryId(entryId);
    setView("write");
    syncStudioUrl(true, "write");
    setMobileMenuOpen(false);
  }, []);

  const handleDuplicateEntry = useCallback(
    (entry: JournalEntry) => {
      const nowIso = new Date().toISOString();
      const copy: JournalEntry = {
        ...entry,
        id: createId("entry"),
        title: entry.title ? `${entry.title} (Copy)` : "",
        createdAt: nowIso,
        updatedAt: nowIso,
        deletedAt: null,
      };
      store.upsertEntry(copy, true);
    },
    [store]
  );

  const openSettings = (tab: SettingsTab) => {
    setSettingsTab(tab);
    setSettingsOpen(true);
    setMobileMenuOpen(false);
  };

  // Backup reminder calculation
  const daysSinceBackup = useMemo(() => {
    const { backupReminderDays, lastBackupAt } = store.workspace.preferences;
    if (!backupReminderDays || activeEntries.length < 3) return null;
    if (!lastBackupAt) {
      const oldest = activeEntries.reduce(
        (min, e) => (e.createdAt < min ? e.createdAt : min),
        activeEntries[0].createdAt
      );
      const age = daysSinceIso(oldest);
      return age !== null && age >= backupReminderDays ? age : null;
    }
    const elapsed = daysSinceIso(lastBackupAt);
    return elapsed !== null && elapsed >= backupReminderDays ? elapsed : null;
  }, [activeEntries, store.workspace.preferences]);

  const navItems: ReadonlyArray<{
    id: JournalView;
    label: string;
    icon: typeof LayoutDashboard;
  }> = [
    { id: "overview", label: c.nav.overview, icon: LayoutDashboard },
    { id: "write", label: c.nav.write, icon: Feather },
    { id: "entries", label: c.nav.entries, icon: BookOpen },
    { id: "calendar", label: c.nav.calendar, icon: CalendarDays },
    { id: "insights", label: c.nav.insights, icon: BarChart3 },
  ];

  const handleNavSelect = (nextView: JournalView) => {
    if (nextView !== "write") {
      setEphemeralDraft(null);
      setDistractionFree(false);
    } else if (!activeEntry) {
      startFreshEntry();
      return;
    }
    setView(nextView);
    syncStudioUrl(true, nextView);
    setMobileMenuOpen(false);
  };

  // Ensure entering `?mode=studio&tab=write` with no saved entries spawns a blank draft
  useEffect(() => {
    if (inWorkspace && store.ready && !store.locked && view === "write" && !activeEntry) {
      const created = createNewEntry({
        collectionId: store.workspace.preferences.defaultCollectionId,
      });
      setEphemeralDraft(created);
      setActiveEntryId(created.id);
    }
  }, [
    activeEntry,
    inWorkspace,
    store.locked,
    store.ready,
    store.workspace.preferences.defaultCollectionId,
    view,
  ]);

  const activeCollections = useMemo(
    () => store.workspace.collections.filter((col) => !col.archived),
    [store.workspace.collections]
  );
  const activeCollectionFilter =
    activeCollections.find((collection) => collection.id === collectionFilter)?.id ??
    null;

  // DEFAULT ROUTE: SEO-Rich Editorial Landing Page + ToolContext guide
  if (!inWorkspace) {
    return (
      <div
        ref={workspaceRootRef}
        tabIndex={-1}
        className={`page-width ${styles.landingPageWrap}`}
      >
        <JournalLanding
          ready={store.ready}
          hasExistingData={
            activeEntries.length > 0 || store.workspace.moodCheckIns.length > 0
          }
          entryCount={activeEntries.length}
          moodCount={store.workspace.moodCheckIns.length}
          isLocked={store.locked}
          builtInTemplates={store.builtInTemplates}
          onEnterStudio={handleEnterStudio}
          onLaunchTemplate={handleStartTemplateById}
          onEnterPreview={handleEnterPreviewFromLanding}
        />
        {children}
      </div>
    );
  }

  const newEntryButton = (
    <ActionButton
      variant="primary"
      className={styles.fullWidthBtn}
      onClick={() => startFreshEntry()}
    >
      <Plus size={15} aria-hidden="true" />
      <span>{c.nav.newEntry}</span>
    </ActionButton>
  );

  const renderSidebarNav = (compact = false) => (
    <nav className={styles.primaryNavList} aria-label={c.toolTitle}>
      {navItems.map((item) => {
        const Icon = item.icon;
        const active = view === item.id;
        return (
          <button
            key={item.id}
            type="button"
            aria-label={item.label}
            aria-current={active ? "page" : undefined}
            title={compact ? item.label : undefined}
            className={`${styles.navBtn} ${active ? styles.navBtnActive : ""}`}
            onClick={() => handleNavSelect(item.id)}
          >
            <Icon size={compact ? 19 : 16} aria-hidden="true" />
            <span>{item.label}</span>
          </button>
        );
      })}
    </nav>
  );

  const sidebarDetails = (
    <div className={styles.sidebarDetails}>
      {/* Secondary Utility Actions */}
      <div className={styles.sidebarSection}>
        <button
          type="button"
          className={styles.utilityNavBtn}
          onClick={() => {
            setTemplatesOpen(true);
            setMobileMenuOpen(false);
          }}
        >
          <LayoutTemplate size={15} aria-hidden="true" />
          <span>{c.nav.templates}</span>
        </button>
        <button
          type="button"
          className={styles.utilityNavBtn}
          onClick={() => openSettings("backup")}
        >
          <Download size={15} aria-hidden="true" />
          <span>{c.nav.backupExport}</span>
        </button>
        <button
          type="button"
          className={styles.utilityNavBtn}
          onClick={() => openSettings("privacy")}
        >
          <ShieldCheck size={15} aria-hidden="true" />
          <span>{c.nav.privacySettings}</span>
        </button>
        <button
          type="button"
          className={styles.utilityNavBtn}
          onClick={() => openSettings("preferences")}
        >
          <SlidersHorizontal size={15} aria-hidden="true" />
          <span>{c.nav.collections}</span>
        </button>
      </div>

      {/* Collections Filter List */}
      <div className={styles.sidebarSection}>
        <span className={styles.sidebarSectionLabel}>{c.nav.collections}</span>
        <div className={styles.sidebarList}>
          <button
            type="button"
            aria-pressed={view === "entries" && activeCollectionFilter === null}
            className={`${styles.collectionNavItem} ${
              view === "entries" && activeCollectionFilter === null
                ? styles.collectionNavActive
                : ""
            }`}
            onClick={() => {
              setCollectionFilter(null);
              handleNavSelect("entries");
            }}
          >
            <FolderOpen size={14} aria-hidden="true" />
            <span>{c.nav.allCollections}</span>
            <span className={styles.sidebarCount}>{activeEntries.length}</span>
          </button>
          {activeCollections.map((col) => {
            const count = activeEntries.filter((e) => e.collectionId === col.id).length;
            return (
              <button
                key={col.id}
                type="button"
                aria-pressed={view === "entries" && activeCollectionFilter === col.id}
                className={`${styles.collectionNavItem} ${
                  view === "entries" && activeCollectionFilter === col.id
                    ? styles.collectionNavActive
                    : ""
                }`}
                onClick={() => {
                  setCollectionFilter(col.id);
                  handleNavSelect("entries");
                }}
              >
                <span className={styles.collectionDot} data-accent={col.accent} />
                <span className={styles.truncateText}>{col.name}</span>
                <span className={styles.sidebarCount}>{count}</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Recent Entries List */}
      {recentEntries.length > 0 && (
        <div className={styles.sidebarSection}>
          <span className={styles.sidebarSectionLabel}>{c.nav.recentEntries}</span>
          <div className={styles.sidebarList}>
            {recentEntries.map((entry) => (
              <button
                key={entry.id}
                type="button"
                className={`${styles.recentEntryBtn} ${
                  view === "write" && activeEntry?.id === entry.id
                    ? styles.recentEntryActive
                    : ""
                }`}
                onClick={() => handleOpenEntry(entry.id)}
              >
                <span className={styles.recentEntryTitle}>
                  {entry.mood && <MoodIcon mood={entry.mood} size={15} />}
                  <span className={styles.truncateText}>
                    {entry.title.trim() || c.entries.untitled}
                  </span>
                </span>
                <span className={styles.recentEntryDate}>
                  {formatMediumDate(entry.journalDate, locale)}
                </span>
              </button>
            ))}
          </div>
        </div>
      )}

      {store.encryptionMeta?.enabled && !store.previewMode && (
        <div className={styles.sidebarBottomLock}>
          <ActionButton
            variant="secondary"
            size="sm"
            className={styles.fullWidthBtn}
            onClick={store.lockVault}
          >
            <LockKeyhole size={14} aria-hidden="true" />
            {c.nav.lockVault}
          </ActionButton>
        </div>
      )}
    </div>
  );

  const canNavigate = store.ready && !store.locked;
  const showSidebar = canNavigate && !distractionFree;
  const sidebarToggleLabel = sidebarCollapsed
    ? c.nav.expandSidebar
    : c.nav.collapseSidebar;

  // FULLSCREEN STUDIO MODE (`?mode=studio&tab=...`)
  return (
    <div ref={workspaceRootRef} tabIndex={-1} className={styles.workspaceFull}>
      <div className={styles.workspaceFullInner}>
        {/* Fullscreen Studio Top Bar */}
        {!distractionFree && (
          <header className={styles.studioTopBar}>
            <div className={styles.studioTitleRow}>
              <button
                type="button"
                className={styles.backToLandingBtn}
                onClick={handleExitStudio}
                aria-label={c.landing.backToOverview}
              >
                <ArrowLeft size={15} aria-hidden="true" />
                <span className={styles.hideOnNarrow}>{c.landing.backToOverview}</span>
              </button>
              <button
                type="button"
                className={styles.mobileMenuBtn}
                disabled={!canNavigate}
                aria-haspopup="dialog"
                aria-expanded={mobileMenuOpen}
                onClick={() => setMobileMenuOpen(true)}
                aria-label={c.nav.openMenu}
              >
                <Menu size={18} aria-hidden="true" />
              </button>
              <h1 className={styles.studioTopTitle}>{c.toolTitle}</h1>
            </div>

            <div className={styles.studioHeaderActions}>
              <span className={styles.localPillBadge} title={c.nav.localOnlyBadge}>
                <ShieldCheck size={13} aria-hidden="true" />
                <span className={styles.hideOnNarrow}>{c.nav.localOnlyBadge}</span>
              </span>
              <ActionButton
                variant="secondary"
                size="sm"
                className={styles.mobileNewEntryBtn}
                aria-label={c.nav.newEntry}
                title={c.nav.newEntry}
                disabled={!canNavigate}
                onClick={() => startFreshEntry()}
              >
                <Plus size={17} aria-hidden="true" />
              </ActionButton>
            </div>
          </header>
        )}

        {canNavigate && !distractionFree && (
          <nav className={styles.mobilePrimaryBar} aria-label={c.toolTitle}>
            {navItems.map((item) => {
              const Icon = item.icon;
              const active = view === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  aria-current={active ? "page" : undefined}
                  className={`${styles.mobileNavBtn} ${
                    active ? styles.mobileNavBtnActive : ""
                  }`}
                  onClick={() => handleNavSelect(item.id)}
                >
                  <Icon size={16} aria-hidden="true" />
                  <span>{item.label}</span>
                </button>
              );
            })}
          </nav>
        )}

        <div
          className={styles.studioShell}
          data-sidebar={showSidebar ? (sidebarCollapsed ? "compact" : "full") : "hidden"}
        >
          {showSidebar && (
            <aside
              id="journal-sidebar"
              className={styles.leftRail}
              data-compact={sidebarCollapsed}
              aria-label={c.nav.sidebar}
            >
              <button
                type="button"
                className={styles.sidebarEdgeToggle}
                aria-expanded={!sidebarCollapsed}
                aria-controls="journal-sidebar-content"
                aria-label={sidebarToggleLabel}
                title={sidebarToggleLabel}
                onClick={() => setSidebarCollapsed((prev) => !prev)}
              />
              <div id="journal-sidebar-content" className={styles.sidebarScroller}>
                <div className={styles.sidebarInner}>
                  <div
                    className={`${styles.sidebarDisclosure} ${styles.sidebarTopAction}`}
                    inert={sidebarCollapsed}
                  >
                    <div className={styles.sidebarDisclosureBody}>
                      <div className={styles.sidebarTopActionBody}>{newEntryButton}</div>
                    </div>
                  </div>
                  {renderSidebarNav(sidebarCollapsed)}
                  <div className={styles.sidebarDisclosure} inert={sidebarCollapsed}>
                    <div className={styles.sidebarDisclosureBody}>{sidebarDetails}</div>
                  </div>
                </div>
              </div>
            </aside>
          )}

          <div
            className={styles.centerStage}
            ref={centerStageRef}
            role="region"
            aria-label={c.nav.content}
            tabIndex={0}
          >
            {store.previewMode && (
              <div className={styles.statusBanner} data-tone="info" role="status">
                <span>{c.nav.previewBanner}</span>
                <ActionButton
                  variant="secondary"
                  size="sm"
                  onClick={() => {
                    setStudioPreview(false);
                    syncStudioUrl(true, view, { preview: false });
                  }}
                >
                  {c.nav.exitPreview}
                </ActionButton>
              </div>
            )}

            {!store.previewMode && store.tabConflict && (
              <div className={styles.statusBanner} data-tone="warning" role="alert">
                <span>{c.nav.tabConflictBanner}</span>
                <ActionButton
                  variant="secondary"
                  size="sm"
                  onClick={() => void store.reloadFromStorage()}
                >
                  <RefreshCw size={13} aria-hidden="true" />
                  {c.nav.reloadTab}
                </ActionButton>
              </div>
            )}

            {!store.previewMode && store.corruptRecovery && (
              <div className={styles.statusBanner} data-tone="error" role="alert">
                <span>{c.nav.corruptBanner}</span>
                <ActionButton
                  variant="danger"
                  size="sm"
                  onClick={() => setConfirmResetCorrupt(true)}
                >
                  {c.nav.resetStorage}
                </ActionButton>
              </div>
            )}

            {!store.previewMode &&
              store.usingFallbackStorage &&
              !store.corruptRecovery && (
                <div className={styles.statusBanner} data-tone="warning" role="status">
                  <span>{c.nav.storageFallbackBanner}</span>
                  <ActionButton
                    variant="secondary"
                    size="sm"
                    onClick={() => openSettings("backup")}
                  >
                    {c.nav.backupNow}
                  </ActionButton>
                </div>
              )}

            {daysSinceBackup !== null && !store.previewMode && !store.locked && (
              <div className={styles.statusBanner} data-tone="info" role="status">
                <span>
                  {formatMessage(c.nav.backupReminderBanner, { days: daysSinceBackup })}
                </span>
                <ActionButton
                  variant="secondary"
                  size="sm"
                  onClick={() => openSettings("backup")}
                >
                  {c.nav.backupNow}
                </ActionButton>
              </div>
            )}

            {!store.ready ? (
              <div className={styles.loadingStage} aria-busy="true">
                <div className={styles.loadingCard} />
              </div>
            ) : store.locked ? (
              <VaultLockScreen onUnlock={store.unlockVault} />
            ) : (
              <Suspense
                key={store.previewMode ? "preview" : "journal"}
                fallback={<div className={styles.loadingCard} />}
              >
                {view === "overview" && (
                  <OverviewView
                    entries={store.workspace.entries}
                    moodCheckIns={store.workspace.moodCheckIns}
                    showMascot={store.workspace.preferences.showMascot}
                    skipMoodTracking={store.workspace.preferences.skipMoodTracking}
                    onboardingDismissed={store.workspace.preferences.onboardingDismissed}
                    previewMode={store.previewMode}
                    onStartFreeWrite={() => startFreshEntry()}
                    onStartTemplate={handleStartTemplateById}
                    onAnswerPrompt={handleAnswerPrompt}
                    onOpenEntry={handleOpenEntry}
                    onOpenTemplates={() => setTemplatesOpen(true)}
                    onSaveMoodCheckIn={store.upsertMoodCheckIn}
                    onToggleSkipMood={(skip) =>
                      store.updatePreferences({ skipMoodTracking: skip })
                    }
                    onDismissMascot={() => store.updatePreferences({ showMascot: false })}
                    onEnterPreview={() => {
                      setStudioPreview(true);
                      syncStudioUrl(true, view, { preview: true });
                    }}
                    onOpenDateInCalendar={(dateKey) => {
                      setCalendarDateFocus(dateKey);
                      handleNavSelect("calendar");
                    }}
                  />
                )}

                {view === "write" && activeEntry && (
                  <JournalEditor
                    entry={activeEntry}
                    collections={store.workspace.collections}
                    allTags={allTags}
                    saveStatus={store.saveStatus}
                    showMascot={store.workspace.preferences.showMascot}
                    editorWidth={store.workspace.preferences.editorWidth}
                    distractionFree={distractionFree}
                    onToggleDistractionFree={() => setDistractionFree((prev) => !prev)}
                    onChangeEntry={handleEditorChange}
                    onNewEntrySameDay={() =>
                      startFreshEntry({
                        journalDate: activeEntry.journalDate || todayDateKey(),
                      })
                    }
                    onOpenTemplates={() => setTemplatesOpen(true)}
                    onDismissMascot={() => store.updatePreferences({ showMascot: false })}
                    onNotify={showSnackbar}
                  />
                )}

                {view === "entries" && (
                  <EntriesView
                    entries={store.workspace.entries}
                    collections={store.workspace.collections}
                    templates={store.allTemplates}
                    hideContentPreviews={store.workspace.preferences.hideContentPreviews}
                    showMascot={store.workspace.preferences.showMascot}
                    collectionFilter={activeCollectionFilter}
                    onCollectionFilterChange={setCollectionFilter}
                    exportOptions={exportOptions}
                    onToggleHidePreviews={() =>
                      store.updatePreferences({
                        hideContentPreviews:
                          !store.workspace.preferences.hideContentPreviews,
                      })
                    }
                    onOpenEntry={handleOpenEntry}
                    onDuplicateEntry={handleDuplicateEntry}
                    onToggleFavorite={(entry) =>
                      store.upsertEntry(
                        {
                          ...entry,
                          favorite: !entry.favorite,
                          updatedAt: new Date().toISOString(),
                        },
                        true
                      )
                    }
                    onMoveCollection={(entry, colId) =>
                      store.upsertEntry(
                        {
                          ...entry,
                          collectionId: colId,
                          updatedAt: new Date().toISOString(),
                        },
                        true
                      )
                    }
                    onSoftDelete={store.softDeleteEntry}
                    onRestoreEntry={store.restoreEntry}
                    onPermanentDelete={store.permanentlyDeleteEntry}
                    onEmptyTrash={store.emptyTrash}
                    onStartWriting={() => startFreshEntry()}
                    onDismissMascot={() => store.updatePreferences({ showMascot: false })}
                    onNotify={showSnackbar}
                  />
                )}

                {view === "calendar" && (
                  <CalendarView
                    entries={store.workspace.entries}
                    moodCheckIns={store.workspace.moodCheckIns}
                    weekStartsOn={store.workspace.preferences.weekStartsOn}
                    pixelGridStyle={store.workspace.preferences.pixelGridStyle}
                    initialSelectedDate={calendarDateFocus}
                    onChangePixelStyle={(style) =>
                      store.updatePreferences({ pixelGridStyle: style })
                    }
                    onOpenEntry={handleOpenEntry}
                    onWriteForDate={(dateKey) =>
                      startFreshEntry({ journalDate: dateKey })
                    }
                    onSaveMoodCheckIn={store.upsertMoodCheckIn}
                    onDeleteMoodCheckIn={store.deleteMoodCheckIn}
                  />
                )}

                {view === "insights" && (
                  <InsightsView
                    entries={store.workspace.entries}
                    moodCheckIns={store.workspace.moodCheckIns}
                    templates={store.allTemplates}
                    showMascot={store.workspace.preferences.showMascot}
                    onOpenEntry={handleOpenEntry}
                    onDismissMascot={() => store.updatePreferences({ showMascot: false })}
                  />
                )}
              </Suspense>
            )}
          </div>
        </div>
      </div>

      <ModalDialog
        open={mobileMenuOpen && canNavigate}
        onClose={() => setMobileMenuOpen(false)}
        title={c.toolTitle}
        className={styles.mobileDrawer}
        bodyClassName={styles.sidebarDrawerBody}
        maxWidth={320}
      >
        <div className={styles.sidebarInner}>
          {newEntryButton}
          {renderSidebarNav()}
          {sidebarDetails}
        </div>
      </ModalDialog>

      {/* Lazy Modals */}
      <Suspense fallback={null}>
        {templatesOpen && (
          <TemplatesModal
            open={templatesOpen}
            onClose={() => setTemplatesOpen(false)}
            builtInTemplates={store.builtInTemplates}
            customTemplates={store.workspace.customTemplates}
            onUseTemplate={handleUseTemplate}
            onSaveCustomTemplate={store.upsertCustomTemplate}
            onDeleteCustomTemplate={store.deleteCustomTemplate}
          />
        )}

        {settingsOpen && (
          <SettingsBackupModal
            open={settingsOpen}
            initialTab={settingsTab}
            onClose={() => setSettingsOpen(false)}
            workspace={store.workspace}
            encryptionMeta={store.encryptionMeta}
            webCryptoSupported={store.webCryptoSupported && !store.previewMode}
            exportOptions={exportOptions}
            onChangeExportOptions={setExportOptions}
            onUpdatePreferences={store.updatePreferences}
            onUpsertCollection={store.upsertCollection}
            onArchiveCollection={store.archiveCollection}
            onEnableVault={store.enableVault}
            onDisableVault={store.disableVault}
            onChangeVaultPassphrase={store.changeVaultPassphrase}
            onLockVault={store.lockVault}
            getActiveVaultKey={store.getActiveVaultKey}
            onInspectBackup={store.inspectBackupFile}
            onDecryptBackupPreview={store.decryptBackupPreview}
            onApplyRestore={store.applyBackupRestore}
            onNotify={showSnackbar}
          />
        )}
      </Suspense>

      <ConfirmDialog
        open={confirmResetCorrupt}
        onClose={() => setConfirmResetCorrupt(false)}
        onConfirm={() => {
          void store.resetCorruptStorage();
          setConfirmResetCorrupt(false);
        }}
        title={c.nav.resetStorage}
        description={c.nav.corruptBanner}
        confirmLabel={c.nav.resetStorage}
        tone="danger"
      />

      <Snackbar snackbar={snackbar} onDismiss={dismissSnackbar} />
    </div>
  );
}
