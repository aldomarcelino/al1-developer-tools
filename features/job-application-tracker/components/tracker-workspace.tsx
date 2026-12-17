"use client";

import { useToolFile, stageToolFile, type StagedToolFile } from "@/hooks/use-tool-file";
import { deleteTrackerApplications } from "@/lib/browser/delete-workspace-items";
import { subscribeToWorkspaceItemDeletion } from "@/lib/browser/workspace-item-deletions";
import { TextField } from "@/components/ui/text-field";
import dynamic from "next/dynamic";
import { useEffect, useMemo, useRef, useState } from "react";
import {
  AlertCircle,
  AlertTriangle,
  Archive,
  DatabaseBackup,
  FolderKanban,
  Plus,
  RotateCcw,
  Search,
  ShieldCheck,
  SlidersHorizontal,
  FlaskConical,
  X,
} from "lucide-react";
import { ActionButton } from "@/components/ui/action-button";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { CustomSelect } from "@/components/ui/custom-select";
import { SegmentedTabs } from "@/components/ui/segmented-tabs";
import { Snackbar } from "@/components/ui/snackbar";
import { useDebouncedValue } from "@/hooks/use-debounced-value";
import { useSnackbar } from "@/hooks/use-snackbar";
import { trackToolUsed } from "@/lib/browser/analytics";
import { useI18n } from "@/lib/i18n/context";
import {
  computeInsights,
  computeOverviewStats,
  filterApplications,
} from "../lib/analytics";
import { computeAttentionItems, parseLocalDate } from "../lib/attention";
import {
  addManualHistoryEntry,
  addPreparationTask,
  archiveApplications,
  bulkChangeStage,
  createApplication,
  createDefaultFilters,
  createEmptyStore,
  deleteApplication,
  deleteHistoryEntry,
  deletePreparationTask,
  deleteRecruitmentEvent,
  dismissFollowUpSuggestion,
  duplicateApplication,
  markFollowUpCompleted,
  moveApplicationStage,
  reorderApplicationsInStage,
  rescheduleFollowUp,
  todayIsoDate,
  togglePreparationTask,
  updateApplication,
  updateOfferDetails,
  upsertRecruitmentEvent,
  type CreateApplicationInput,
} from "../lib/model";
import { createSampleTrackerData } from "../lib/sample-data";
import { clearTrackerStore, loadTrackerStore, saveTrackerStore } from "../lib/storage";
import {
  APPLICATION_PRIORITIES,
  APPLICATION_SOURCES,
  APPLICATION_STAGES,
  WORK_ARRANGEMENTS,
  type ApplicationPriority,
  type ApplicationSource,
  type ApplicationStage,
  type JobApplication,
  type StatFilterKey,
  type TrackerFilters,
  type TrackerStoreData,
  type UserPreferences,
  type WorkArrangement,
  type WorkspaceView,
} from "../types";
import { ApplicationDetailDrawer } from "./application-detail-drawer";
import { ApplicationFormModal } from "./application-form-modal";
import { DataModal } from "./data-modal";
import { EmptyState } from "./empty-state";
import { KanbanBoard } from "./kanban-board";
import { ListView } from "./list-view";
import { OverviewStatsBar } from "./overview-stats";
import { SettingsModal } from "./settings-modal";
import { UpcomingActions } from "./upcoming-actions";
import styles from "../tracker.module.css";

const CalendarView = dynamic(
  () => import("./calendar-view").then((m) => m.CalendarView),
  { ssr: false }
);
const InsightsView = dynamic(
  () => import("./insights-view").then((m) => m.InsightsView),
  { ssr: false }
);

export function TrackerWorkspace() {
  const { locale, t } = useI18n();
  const copy = t.jobApplicationTracker;
  const [store, setStore] = useState<TrackerStoreData>(() => createEmptyStore(false));
  const [now, setNow] = useState<Date>(() => new Date());
  const [hydrated, setHydrated] = useState(false);
  const [storageFailed, setStorageFailed] = useState(false);
  const [filters, setFilters] = useState<TrackerFilters>(() => createDefaultFilters());
  const [selectedAppId, setSelectedAppId] = useState<string | null>(null);
  const [formOpen, setFormOpen] = useState(false);
  const [formStage, setFormStage] = useState<ApplicationStage>("applied");
  const [editingApp, setEditingApp] = useState<JobApplication | null>(null);
  const [dataModalOpen, setDataModalOpen] = useState(false);
  const [stagedFile, setStagedFile] = useState<StagedToolFile>();
  useToolFile("job-application-tracker", (file, mode) => {
    setStagedFile(stageToolFile(file, mode));
    setDataModalOpen(true);
  });

  const [settingsModalOpen, setSettingsModalOpen] = useState(false);
  const [deletingApp, setDeletingApp] = useState<JobApplication | null>(null);
  const [announcement, setAnnouncement] = useState("");
  const { snackbar, showSnackbar, dismissSnackbar } = useSnackbar();
  const trackedRef = useRef(false);

  useEffect(() => {
    let active = true;
    loadTrackerStore().then(({ data, storageFailed: failed }) => {
      if (!active) return;
      setStore(data);
      setStorageFailed(failed);
      setHydrated(true);
    });
    const interval = window.setInterval(() => setNow(new Date()), 60_000);
    return () => {
      active = false;
      window.clearInterval(interval);
    };
  }, []);

  useEffect(() => {
    if (!hydrated) return;
    saveTrackerStore(store).then((ok) => {
      if (!ok) setStorageFailed(true);
    });
  }, [store, hydrated]);

  useEffect(() => {
    if (!hydrated) return;
    return subscribeToWorkspaceItemDeletion("job-applications", (ids) => {
      dismissSnackbar();
      setStore((previous) =>
        previous.applications.some(({ id }) => ids.has(id))
          ? deleteTrackerApplications(previous, ids)
          : previous
      );
    });
  }, [dismissSnackbar, hydrated]);

  const markUsed = () => {
    if (!trackedRef.current) {
      trackedRef.current = true;
      trackToolUsed("job-application-tracker");
    }
  };

  const updateStore = (updater: (prev: TrackerStoreData) => TrackerStoreData) => {
    markUsed();
    setStore((prev) => updater(prev));
  };

  const attentionItems = useMemo(
    () => computeAttentionItems(store.applications, store.events, store.preferences, now),
    [store.applications, store.events, store.preferences, now]
  );

  const attentionAppIds = useMemo(
    () => new Set(attentionItems.map((i) => i.applicationId)),
    [attentionItems]
  );

  const upcomingEventAppIds = useMemo(() => {
    const cutoff = now.getTime() - 12 * 60 * 60 * 1000;
    return new Set(
      store.events
        .filter((e) => !e.completed && parseLocalDate(e.dateTime).getTime() >= cutoff)
        .map((e) => e.applicationId)
    );
  }, [store.events, now]);

  const stats = useMemo(
    () => computeOverviewStats(store.applications, store.events, attentionItems, now),
    [store.applications, store.events, attentionItems, now]
  );

  const debouncedQuery = useDebouncedValue(filters.query, 250);

  const effectiveFilters = useMemo(
    () =>
      debouncedQuery === filters.query ? filters : { ...filters, query: debouncedQuery },
    [filters, debouncedQuery]
  );

  const filteredApps = useMemo(
    () =>
      filterApplications(
        store.applications,
        effectiveFilters,
        attentionAppIds,
        upcomingEventAppIds
      ),
    [store.applications, effectiveFilters, attentionAppIds, upcomingEventAppIds]
  );

  const insights = useMemo(
    () => computeInsights(store.applications, store.stageHistory, store.events, now),
    [store.applications, store.stageHistory, store.events, now]
  );

  const selectedApp = useMemo(
    () => store.applications.find((a) => a.id === selectedAppId) ?? null,
    [store.applications, selectedAppId]
  );

  const activeFilterCount =
    (filters.query ? 1 : 0) +
    filters.stages.length +
    filters.workArrangements.length +
    filters.sources.length +
    filters.priorities.length +
    (filters.attentionOnly ? 1 : 0) +
    (filters.archived ? 1 : 0) +
    (filters.statFilter ? 1 : 0);

  const handleStatFilter = (key: StatFilterKey) => {
    setFilters((prev) => {
      if (key === "all") {
        return { ...prev, statFilter: undefined, archived: false };
      }
      return {
        ...prev,
        archived: false,
        statFilter: prev.statFilter === key ? undefined : key,
      };
    });
  };

  const handleMoveStage = (applicationId: string, toStage: ApplicationStage) => {
    const app = store.applications.find((a) => a.id === applicationId);
    if (!app || app.stage === toStage) return;

    const prevSnapshot = store;
    const label = copy.stageMovedToast
      .replace("{company}", app.companyName)
      .replace("{stage}", copy.stages[toStage]);

    showSnackbar(label, "info", {
      label: copy.undo,
      onClick: () => setStore(prevSnapshot),
    });
    setAnnouncement(label);
    updateStore((prev) => moveApplicationStage(prev, applicationId, toStage));
  };

  const handleFormSubmit = (input: CreateApplicationInput) => {
    if (editingApp) {
      updateStore((prev) => updateApplication(prev, editingApp.id, input));
      setEditingApp(null);
      setFormOpen(false);
      return;
    }
    updateStore((prev) => createApplication(prev, input).store);
    setFormOpen(false);
  };

  const handleActivateSample = () => {
    markUsed();
    setStore(createSampleTrackerData());
    setFilters(createDefaultFilters());
  };

  const handleExitDemo = () => {
    setStore(createEmptyStore(false));
    setSelectedAppId(null);
    setFilters(createDefaultFilters());
    void clearTrackerStore();
  };

  const handleKeepDemo = () => {
    updateStore((prev) => ({ ...prev, isDemoMode: false }));
  };

  const updatePreferences = (patch: Partial<UserPreferences>) => {
    updateStore((prev) => ({
      ...prev,
      preferences: { ...prev.preferences, ...patch },
    }));
  };

  const viewOptions: Array<{ value: WorkspaceView; label: string }> = [
    { value: "board", label: copy.views.board },
    { value: "list", label: copy.views.list },
    { value: "calendar", label: copy.views.calendar },
    { value: "insights", label: copy.views.insights },
  ];

  const hasAnyApps = store.applications.length > 0;

  return (
    <div className={`page-width ${styles.shell}`}>
      {/* Screen-reader live region for stage updates */}
      <div className="sr-only" aria-live="polite" aria-atomic="true">
        {announcement}
      </div>

      {/* Compact Tool Header */}
      <header className={styles.headerBar}>
        <div className={styles.headerTitleGroup}>
          <div className={styles.headerTitleRow}>
            <h1 className={`tool-page-title ${styles.headerTitle}`}>{copy.title}</h1>
            <span className={styles.headerIcon} aria-hidden="true">
              <FolderKanban size={20} />
            </span>
          </div>
        </div>

        <div className={styles.headerActions}>
          <ActionButton
            variant="primary"
            onClick={() => {
              setEditingApp(null);
              setFormStage("applied");
              setFormOpen(true);
            }}
          >
            <Plus size={16} />
            {copy.addApplication}
          </ActionButton>
          <ActionButton variant="secondary" onClick={() => setDataModalOpen(true)}>
            <DatabaseBackup size={16} />
            {copy.importExport}
          </ActionButton>
          <ActionButton
            variant="secondary"
            iconOnly
            aria-label={copy.settings}
            title={copy.settings}
            onClick={() => setSettingsModalOpen(true)}
          >
            <SlidersHorizontal size={16} />
          </ActionButton>
        </div>
      </header>

      {/* Storage Failure Banner */}
      {storageFailed && (
        <div className={`${styles.banner} ${styles.bannerWarning}`} role="alert">
          <span className={styles.bannerText}>
            <AlertTriangle size={16} />
            {copy.storageWarning}
          </span>
        </div>
      )}

      {/* Demo Mode Banner */}
      {store.isDemoMode && (
        <div className={styles.banner} role="status">
          <span className={styles.bannerText}>
            <FlaskConical size={16} />
            {copy.demoBanner}
          </span>
          <div className={styles.bannerActions}>
            <ActionButton size="sm" variant="secondary" onClick={handleKeepDemo}>
              {copy.keepDemo}
            </ActionButton>
            <ActionButton size="sm" variant="primary" onClick={handleExitDemo}>
              {copy.exitDemo}
            </ActionButton>
          </div>
        </div>
      )}

      {!hasAnyApps ? (
        <EmptyState
          variant="onboarding"
          copy={copy}
          onAddFirst={() => {
            setEditingApp(null);
            setFormStage("applied");
            setFormOpen(true);
          }}
          onExploreSample={handleActivateSample}
        />
      ) : (
        <>
          {/* Overview Bento Stats */}
          <OverviewStatsBar
            stats={stats}
            activeFilter={filters.statFilter}
            onSelectFilter={handleStatFilter}
            copy={copy}
          />

          {/* Upcoming & Needs Attention */}
          <UpcomingActions
            items={attentionItems}
            copy={copy}
            locale={locale}
            onOpenApplication={(id) => setSelectedAppId(id)}
            onMarkFollowUpDone={(id) =>
              updateStore((prev) => markFollowUpCompleted(prev, id))
            }
            onSnoozeFollowUp={(id) => {
              const next = new Date();
              next.setDate(next.getDate() + 7);
              updateStore((prev) => rescheduleFollowUp(prev, id, todayIsoDate(next)));
            }}
            onDismissSuggestion={(id) =>
              updateStore((prev) => dismissFollowUpSuggestion(prev, id))
            }
            onCompleteEvent={(evtId) =>
              updateStore((prev) => {
                const target = prev.events.find((e) => e.id === evtId);
                if (!target) return prev;
                return upsertRecruitmentEvent(prev, { ...target, completed: true });
              })
            }
          />

          {/* View Switcher & Quick Toggles */}
          <div className={styles.toolbar}>
            <SegmentedTabs
              value={store.preferences.preferredView}
              onChange={(view) => updatePreferences({ preferredView: view })}
              options={viewOptions}
              ariaLabel={copy.views.ariaLabel}
            />

            {store.preferences.preferredView === "board" && (
              <button
                type="button"
                aria-pressed={store.preferences.hideTerminalStages}
                className={`${styles.filterChip} ${
                  store.preferences.hideTerminalStages ? styles.filterChipActive : ""
                }`}
                onClick={() =>
                  updatePreferences({
                    hideTerminalStages: !store.preferences.hideTerminalStages,
                  })
                }
              >
                {copy.filters.hideTerminal}
              </button>
            )}
          </div>

          {/* Search & Filters Bar */}
          {(store.preferences.preferredView === "board" ||
            store.preferences.preferredView === "list") && (
            <div className={styles.filterBar} role="search">
              <div className={styles.filterTopRow}>
                <div className={styles.searchWrap}>
                  <Search size={15} className={styles.searchIcon} aria-hidden="true" />
                  <TextField
                    type="text"
                    variant="compact"
                    className={styles.searchInput}
                    placeholder={copy.filters.searchPlaceholder}
                    value={filters.query}
                    onChange={(e) => setFilters((f) => ({ ...f, query: e.target.value }))}
                    standalone
                    aria-label={copy.filters.searchPlaceholder}
                  />
                  {filters.query && (
                    <button
                      type="button"
                      className={styles.searchClear}
                      aria-label={copy.filters.reset}
                      onClick={() => setFilters((f) => ({ ...f, query: "" }))}
                    >
                      <X size={14} aria-hidden="true" />
                    </button>
                  )}
                </div>

                <div className={styles.filterToggles}>
                  <button
                    type="button"
                    aria-pressed={filters.attentionOnly}
                    className={`${styles.filterChip} ${
                      filters.attentionOnly ? styles.filterChipActive : ""
                    }`}
                    onClick={() =>
                      setFilters((f) => ({ ...f, attentionOnly: !f.attentionOnly }))
                    }
                  >
                    <AlertCircle size={14} aria-hidden="true" />
                    <span>{copy.filters.attentionOnly}</span>
                    {attentionItems.length > 0 && (
                      <span className={styles.chipCount}>{attentionItems.length}</span>
                    )}
                  </button>

                  <button
                    type="button"
                    aria-pressed={filters.archived}
                    className={`${styles.filterChip} ${
                      filters.archived ? styles.filterChipActive : ""
                    }`}
                    onClick={() => setFilters((f) => ({ ...f, archived: !f.archived }))}
                  >
                    <Archive size={14} aria-hidden="true" />
                    <span>{copy.filters.showArchived}</span>
                  </button>

                  {activeFilterCount > 0 && (
                    <button
                      type="button"
                      className={styles.filterResetBtn}
                      onClick={() => setFilters(createDefaultFilters())}
                    >
                      <RotateCcw size={13} aria-hidden="true" />
                      <span>{copy.filters.reset}</span>
                      <span className={styles.chipCount}>{activeFilterCount}</span>
                    </button>
                  )}
                </div>
              </div>

              <div className={styles.filterSelectsGrid}>
                <CustomSelect
                  variant="compact"
                  layout="stacked"
                  className={filters.stages.length ? styles.selectActive : ""}
                  ariaLabel={copy.filters.allStages}
                  value={filters.stages[0] ?? ""}
                  onChange={(val) =>
                    setFilters((f) => ({
                      ...f,
                      stages: val ? [val as ApplicationStage] : [],
                    }))
                  }
                  options={[
                    { value: "", label: copy.filters.allStages },
                    ...APPLICATION_STAGES.map((s) => ({
                      value: s,
                      label: copy.stages[s],
                    })),
                  ]}
                />

                <CustomSelect
                  variant="compact"
                  layout="stacked"
                  className={filters.workArrangements.length ? styles.selectActive : ""}
                  ariaLabel={copy.filters.allArrangements}
                  value={filters.workArrangements[0] ?? ""}
                  onChange={(val) =>
                    setFilters((f) => ({
                      ...f,
                      workArrangements: val ? [val as WorkArrangement] : [],
                    }))
                  }
                  options={[
                    { value: "", label: copy.filters.allArrangements },
                    ...WORK_ARRANGEMENTS.map((w) => ({
                      value: w,
                      label: copy.workArrangements[w],
                    })),
                  ]}
                />

                <CustomSelect
                  variant="compact"
                  layout="stacked"
                  className={filters.sources.length ? styles.selectActive : ""}
                  ariaLabel={copy.filters.allSources}
                  value={filters.sources[0] ?? ""}
                  onChange={(val) =>
                    setFilters((f) => ({
                      ...f,
                      sources: val ? [val as ApplicationSource] : [],
                    }))
                  }
                  options={[
                    { value: "", label: copy.filters.allSources },
                    ...APPLICATION_SOURCES.map((s) => ({
                      value: s,
                      label: copy.sources[s],
                    })),
                  ]}
                />

                <CustomSelect
                  variant="compact"
                  layout="stacked"
                  className={filters.priorities.length ? styles.selectActive : ""}
                  ariaLabel={copy.filters.allPriorities}
                  value={filters.priorities[0] ?? ""}
                  onChange={(val) =>
                    setFilters((f) => ({
                      ...f,
                      priorities: val ? [val as ApplicationPriority] : [],
                    }))
                  }
                  options={[
                    { value: "", label: copy.filters.allPriorities },
                    ...APPLICATION_PRIORITIES.map((p) => ({
                      value: p,
                      label: copy.priorities[p],
                    })),
                  ]}
                />
              </div>
            </div>
          )}

          {/* Main Active Workspace View */}
          {store.preferences.preferredView === "board" &&
            (filteredApps.length === 0 && activeFilterCount > 0 ? (
              <EmptyState
                variant={filters.archived ? "no-archived" : "no-matches"}
                copy={copy}
                onResetFilters={() => setFilters(createDefaultFilters())}
              />
            ) : (
              <KanbanBoard
                applications={filteredApps}
                events={store.events}
                attentionAppIds={attentionAppIds}
                collapsedStages={store.preferences.collapsedStages}
                hideTerminalStages={store.preferences.hideTerminalStages}
                copy={copy}
                locale={locale}
                onToggleCollapseStage={(stage) => {
                  const collapsed = store.preferences.collapsedStages.includes(stage)
                    ? store.preferences.collapsedStages.filter((s) => s !== stage)
                    : [...store.preferences.collapsedStages, stage];
                  updatePreferences({ collapsedStages: collapsed });
                }}
                onMoveStage={handleMoveStage}
                onReorderStage={(stage, orderedIds) =>
                  updateStore((prev) =>
                    reorderApplicationsInStage(prev, stage, orderedIds)
                  )
                }
                onOpenApplication={(id) => setSelectedAppId(id)}
                onQuickAddInStage={(stage) => {
                  setEditingApp(null);
                  setFormStage(stage);
                  setFormOpen(true);
                }}
                onEditApplication={(app) => {
                  setEditingApp(app);
                  setFormOpen(true);
                }}
                onDuplicateApplication={(id) =>
                  updateStore((prev) => duplicateApplication(prev, id).store)
                }
                onArchiveApplication={(id, archived) =>
                  updateStore((prev) => archiveApplications(prev, [id], archived))
                }
                onDeleteApplication={(app) => setDeletingApp(app)}
              />
            ))}

          {store.preferences.preferredView === "list" && (
            <ListView
              applications={filteredApps}
              events={store.events}
              visibleColumns={store.preferences.visibleColumns}
              showingArchived={filters.archived}
              copy={copy}
              locale={locale}
              onUpdateVisibleColumns={(cols) =>
                updatePreferences({ visibleColumns: cols })
              }
              onOpenApplication={(id) => setSelectedAppId(id)}
              onMoveStage={handleMoveStage}
              onBulkMoveStage={(ids, toStage) =>
                updateStore((prev) => bulkChangeStage(prev, ids, toStage))
              }
              onBulkArchive={(ids, archived) =>
                updateStore((prev) => archiveApplications(prev, ids, archived))
              }
            />
          )}

          {store.preferences.preferredView === "calendar" && (
            <CalendarView
              applications={store.applications}
              events={store.events}
              copy={copy}
              locale={locale}
              onOpenApplication={(id) => setSelectedAppId(id)}
              onAddEvent={(evt) =>
                updateStore((prev) => upsertRecruitmentEvent(prev, evt))
              }
            />
          )}

          {store.preferences.preferredView === "insights" && (
            <InsightsView
              insights={insights}
              weeklyGoal={store.preferences.weeklyGoal}
              copy={copy}
            />
          )}
        </>
      )}

      <p className={styles.privacyNote}>
        <ShieldCheck size={14} />
        <span>{copy.localPrivacyNote}</span>
      </p>

      {/* Modals & Drawers */}
      <ApplicationFormModal
        key={editingApp?.id ?? `new-${formStage}-${formOpen}`}
        open={formOpen}
        initialStage={formStage}
        editingApp={editingApp}
        copy={copy}
        onClose={() => {
          setFormOpen(false);
          setEditingApp(null);
        }}
        onSubmit={handleFormSubmit}
      />

      <ApplicationDetailDrawer
        key={selectedApp?.id ?? "none"}
        application={selectedApp}
        history={store.stageHistory.filter((h) => h.applicationId === selectedApp?.id)}
        events={store.events.filter((e) => e.applicationId === selectedApp?.id)}
        tasks={store.tasks.filter((t) => t.applicationId === selectedApp?.id)}
        copy={copy}
        locale={locale}
        onClose={() => setSelectedAppId(null)}
        onEdit={(app) => {
          setEditingApp(app);
          setFormOpen(true);
        }}
        onDuplicate={(id) => {
          const res = duplicateApplication(store, id);
          updateStore(() => res.store);
          if (res.application) setSelectedAppId(res.application.id);
        }}
        onDelete={(app) => setDeletingApp(app)}
        onMoveStage={handleMoveStage}
        onUpdateNotes={(id, notes) =>
          updateStore((prev) => updateApplication(prev, id, { notes }))
        }
        onAddManualHistory={(entry) =>
          updateStore((prev) => addManualHistoryEntry(prev, entry))
        }
        onDeleteHistory={(histId) =>
          updateStore((prev) => deleteHistoryEntry(prev, histId))
        }
        onUpsertEvent={(evt) => updateStore((prev) => upsertRecruitmentEvent(prev, evt))}
        onDeleteEvent={(evtId) =>
          updateStore((prev) => deleteRecruitmentEvent(prev, evtId))
        }
        onAddTask={(appId, title) =>
          updateStore((prev) => addPreparationTask(prev, appId, title))
        }
        onToggleTask={(taskId) =>
          updateStore((prev) => togglePreparationTask(prev, taskId))
        }
        onDeleteTask={(taskId) =>
          updateStore((prev) => deletePreparationTask(prev, taskId))
        }
        onUpdateOffer={(appId, offer) =>
          updateStore((prev) => updateOfferDetails(prev, appId, offer))
        }
      />

      <DataModal
        stagedFile={stagedFile}
        open={dataModalOpen}
        store={store}
        copy={copy}
        onClose={() => setDataModalOpen(false)}
        onReplaceStore={(next, msg) => {
          setStore(next);
          showSnackbar(msg);
        }}
        onClearAll={() => {
          setStore(createEmptyStore(false));
          setSelectedAppId(null);
          void clearTrackerStore();
        }}
      />

      <SettingsModal
        key={settingsModalOpen ? "open" : "closed"}
        open={settingsModalOpen}
        preferences={store.preferences}
        copy={copy}
        onClose={() => setSettingsModalOpen(false)}
        onSave={(patch) => updatePreferences(patch)}
      />

      <ConfirmDialog
        open={Boolean(deletingApp)}
        onClose={() => setDeletingApp(null)}
        onConfirm={() => {
          if (!deletingApp) return;
          const id = deletingApp.id;
          updateStore((prev) => deleteApplication(prev, id));
          if (selectedAppId === id) setSelectedAppId(null);
          setDeletingApp(null);
        }}
        title={copy.detail.deleteConfirmTitle}
        description={
          deletingApp
            ? copy.detail.deleteConfirmDesc
                .replace("{company}", deletingApp.companyName)
                .replace("{role}", deletingApp.jobTitle)
            : ""
        }
        confirmLabel={copy.detail.deleteConfirmBtn}
        tone="danger"
      />

      <Snackbar snackbar={snackbar} onDismiss={dismissSnackbar} />
    </div>
  );
}
