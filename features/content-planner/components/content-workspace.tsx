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
  CalendarPlus,
  Copy,
  Lightbulb,
  Plus,
  Settings2,
  Trash2,
} from "lucide-react";
import { ActionButton } from "@/components/ui/action-button";
import { Alert } from "@/components/ui/alert";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { CustomSelect } from "@/components/ui/custom-select";
import { DatePicker } from "@/components/ui/date-picker";
import { ModalDialog } from "@/components/ui/modal-dialog";
import { SegmentedTabs } from "@/components/ui/segmented-tabs";
import { Snackbar } from "@/components/ui/snackbar";
import { TextField } from "@/components/ui/text-field";
import { useI18n } from "@/lib/i18n/context";
import shared from "@/styles/shared/toolkit.module.css";
import { CONTENT_FORMATS } from "../constants";
import { PLATFORM_SPECS } from "../data/platform-specs";
import type { WorkspacePresetId } from "../data/presets";
import { useContentPlannerStore } from "../store/use-content-store";
import type { ContentFormat, PlannerTab, PlatformId } from "../types";
import { ContentLanding } from "./content-landing";
import { OverviewTab } from "./overview-tab";
import { WeeklyPlannerModal } from "./weekly-planner-modal";
import { WorkspaceSetupModal } from "./workspace-setup-modal";
import styles from "../styles.module.css";

const CalendarTab = lazy(() =>
  import("./calendar-tab").then((m) => ({ default: m.CalendarTab }))
);
const BoardTab = lazy(() => import("./board-tab").then((m) => ({ default: m.BoardTab })));
const IdeaBankTab = lazy(() =>
  import("./idea-bank-tab").then((m) => ({ default: m.IdeaBankTab }))
);
const LibraryTab = lazy(() =>
  import("./library-tab").then((m) => ({ default: m.LibraryTab }))
);
const StrategyTab = lazy(() =>
  import("./strategy-tab").then((m) => ({ default: m.StrategyTab }))
);
const AnalyticsTab = lazy(() =>
  import("./analytics-tab").then((m) => ({ default: m.AnalyticsTab }))
);
const ContentEditorPanel = lazy(() =>
  import("./content-editor-panel").then((m) => ({
    default: m.ContentEditorPanel,
  }))
);

const TAB_ORDER: PlannerTab[] = [
  "overview",
  "calendar",
  "board",
  "ideas",
  "library",
  "strategy",
  "analytics",
];
const VALID_TABS = new Set<PlannerTab>(TAB_ORDER);

function parseTab(value: string | null): PlannerTab {
  return value && VALID_TABS.has(value as PlannerTab)
    ? (value as PlannerTab)
    : "overview";
}

function syncTabParam(next: PlannerTab) {
  if (typeof window === "undefined") return;
  const url = new URL(window.location.href);
  url.searchParams.set("tab", next);
  if (url.href !== window.location.href) {
    window.history.replaceState(null, "", url);
  }
}

export function ContentWorkspaceShell({ children }: { children?: ReactNode }) {
  const { t, locale } = useI18n();
  const dict = t.contentPlanner;
  const lang = locale === "id" ? "id" : "en";

  const {
    store,
    activeWorkspace,
    quotaWarning,
    storageStats,
    snackbar,
    dismissSnackbar,
    createWorkspace,
    loadSampleWorkspace,
    selectWorkspace,
    updateWorkspaceSettings,
    duplicateWorkspace,
    deleteWorkspace,
    addContentItem,
    addManyContentItems,
    updateContentItem,
    duplicateContentItem,
    deleteContentItem,
    addSnapshotToItem,
    attachFileAsset,
    attachLinkAsset,
    removeAsset,
    addIdea,
    updateIdea,
    deleteIdea,
    convertIdeaToContent,
    savePillar,
    deletePillar,
    saveCampaign,
    deleteCampaign,
    updateStatuses,
    saveCustomTemplate,
    saveGoal,
    deleteGoal,
    saveWeeklyReview,
    importWorkspaces,
  } = useContentPlannerStore(lang);

  const [inWorkspace, setInWorkspace] = useState(false);
  const [tab, setTab] = useState<PlannerTab>("overview");
  const [editingContentId, setEditingContentId] = useState<string | null>(null);

  // Modals
  const [setupModal, setSetupModal] = useState<{
    open: boolean;
    mode: "create" | "edit";
    presetId: WorkspacePresetId;
    initialName?: string;
  }>({ open: false, mode: "create", presetId: "personal_branding" });
  const [weeklyModalOpen, setWeeklyModalOpen] = useState(false);
  const [confirmDeleteWsId, setConfirmDeleteWsId] = useState<string | null>(null);
  const [quickNewModal, setQuickNewModal] = useState<{
    open: boolean;
    title: string;
    platform: PlatformId;
    format: ContentFormat;
    plannedDate: string;
  }>({
    open: false,
    title: "",
    platform: "linkedin",
    format: "linkedin_text",
    plannedDate: "",
  });

  const pageRef = useRef<HTMLDivElement>(null);
  const previousMode = useRef(false);

  // Sync #edit hash and ?tab= query parameter cleanly on load & history events
  useEffect(() => {
    const readLocation = () => {
      const edit = window.location.hash === "#edit";
      const params = new URLSearchParams(window.location.search);
      setInWorkspace(edit);
      setTab(edit ? parseTab(params.get("tab")) : "overview");
    };
    readLocation();
    window.addEventListener("hashchange", readLocation);
    window.addEventListener("popstate", readLocation);
    return () => {
      window.removeEventListener("hashchange", readLocation);
      window.removeEventListener("popstate", readLocation);
    };
  }, []);

  useEffect(() => {
    if (previousMode.current === inWorkspace) return;
    previousMode.current = inWorkspace;
    pageRef.current?.focus({ preventScroll: true });
    window.scrollTo({ top: 0, behavior: "instant" });
  }, [inWorkspace]);

  const enterWorkspace = useCallback((initialTab: PlannerTab = "overview") => {
    const url = new URL(window.location.href);
    url.hash = "edit";
    url.searchParams.set("tab", initialTab);
    if (url.href !== window.location.href) {
      window.history.pushState(null, "", url);
    }
    setEditingContentId(null);
    setTab(initialTab);
    setInWorkspace(true);
  }, []);

  const leaveWorkspace = useCallback(() => {
    const url = new URL(window.location.href);
    url.hash = "";
    url.searchParams.delete("tab");
    if (url.href !== window.location.href) {
      window.history.replaceState(null, "", url);
    }
    setEditingContentId(null);
    setInWorkspace(false);
  }, []);

  const selectTab = useCallback(
    (next: PlannerTab) => {
      setEditingContentId(null);
      setTab(next);
      if (inWorkspace) syncTabParam(next);
    },
    [inWorkspace]
  );

  const editingItem = useMemo(() => {
    if (!activeWorkspace || !editingContentId) return null;
    return activeWorkspace.items.find((i) => i.id === editingContentId) ?? null;
  }, [activeWorkspace, editingContentId]);

  const openQuickNewContent = (presetDate = "") => {
    setQuickNewModal({
      open: true,
      title: "",
      platform: activeWorkspace?.activePlatforms[0] ?? "linkedin",
      format: "linkedin_text",
      plannedDate: presetDate,
    });
  };

  const handleCreateQuickContent = () => {
    if (!quickNewModal.title.trim()) return;
    const created = addContentItem({
      title: quickNewModal.title.trim(),
      platform: quickNewModal.platform,
      format: quickNewModal.format,
      plannedDate: quickNewModal.plannedDate || null,
    });
    setQuickNewModal((prev) => ({ ...prev, open: false, title: "" }));
    if (created) {
      setEditingContentId(created.id);
    }
  };

  const pageClass = `workspace-page page-width ${shared.toolkit} ${styles.root}`;

  if (!inWorkspace) {
    return (
      <>
        <div className={pageClass} ref={pageRef} tabIndex={-1}>
          <ContentLanding
            hasExistingWorkspaces={store.workspaces.length > 0}
            activeWorkspace={activeWorkspace}
            onEnterWorkspace={(targetTab = "overview") => {
              if (!activeWorkspace) {
                setSetupModal({
                  open: true,
                  mode: "create",
                  presetId: "personal_branding",
                });
                return;
              }
              enterWorkspace(targetTab);
            }}
            onTrySampleWorkspace={() => {
              loadSampleWorkspace();
              enterWorkspace("overview");
            }}
            onOpenNewWorkspaceModal={(
              presetId = "personal_branding",
              initialName = ""
            ) => {
              setSetupModal({
                open: true,
                mode: "create",
                presetId,
                initialName,
              });
            }}
          />
        </div>
        {children}
        <WorkspaceSetupModal
          open={setupModal.open}
          mode={setupModal.mode}
          initialPresetId={setupModal.presetId}
          initialName={setupModal.initialName}
          existingWorkspace={activeWorkspace}
          onClose={() => setSetupModal((s) => ({ ...s, open: false }))}
          onSubmit={(payload) => {
            createWorkspace(payload);
            enterWorkspace("overview");
          }}
        />
        <Snackbar snackbar={snackbar} onDismiss={dismissSnackbar} />
      </>
    );
  }

  return (
    <div
      className={`${pageClass} ${styles.workspaceFull}`}
      ref={pageRef}
      tabIndex={-1}
      role="region"
      aria-label={dict.topbar.workspaceLabel}
    >
      {/* Topbar */}
      <header className={styles.topbar}>
        <div className={styles.topbarRow}>
          <div className={styles.topbarGroup}>
            <ActionButton
              size="sm"
              variant="ghost"
              iconOnly
              onClick={leaveWorkspace}
              aria-label={dict.topbar.backToLanding}
              tooltip={dict.topbar.backToLanding}
            >
              <ArrowLeft size={16} aria-hidden="true" />
            </ActionButton>

            {store.workspaces.length > 0 && (
              <CustomSelect
                value={activeWorkspace?.id ?? ""}
                onChange={(id) => {
                  selectWorkspace(id);
                  setEditingContentId(null);
                }}
                variant="compact"
                ariaLabel={dict.topbar.workspaceLabel}
                options={store.workspaces.map((w) => ({
                  value: w.id,
                  label: w.name,
                }))}
              />
            )}

            <ActionButton
              size="sm"
              variant="secondary"
              iconOnly
              aria-label={dict.topbar.editWorkspace}
              tooltip={dict.topbar.editWorkspace}
              disabled={!activeWorkspace}
              onClick={() =>
                setSetupModal({
                  open: true,
                  mode: "edit",
                  presetId: "personal_branding",
                })
              }
            >
              <Settings2 size={15} aria-hidden="true" />
            </ActionButton>

            <ActionButton
              size="sm"
              variant="secondary"
              iconOnly
              aria-label={dict.common.duplicate}
              tooltip={dict.common.duplicate}
              disabled={!activeWorkspace}
              onClick={() => {
                if (activeWorkspace) {
                  duplicateWorkspace(activeWorkspace.id, "Copy");
                }
              }}
            >
              <Copy size={15} aria-hidden="true" />
            </ActionButton>

            <ActionButton
              size="sm"
              variant="secondary"
              iconOnly
              aria-label={dict.common.delete}
              tooltip={dict.common.delete}
              disabled={!activeWorkspace || store.workspaces.length <= 1}
              onClick={() => {
                if (activeWorkspace) setConfirmDeleteWsId(activeWorkspace.id);
              }}
            >
              <Trash2 size={15} aria-hidden="true" />
            </ActionButton>

            <ActionButton
              size="sm"
              variant="secondary"
              onClick={() =>
                setSetupModal({
                  open: true,
                  mode: "create",
                  presetId: "personal_branding",
                })
              }
            >
              <Plus size={14} aria-hidden="true" />
              {dict.topbar.newWorkspace}
            </ActionButton>
          </div>

          <div className={styles.topbarGroup}>
            {activeWorkspace && (
              <>
                <ActionButton
                  size="sm"
                  variant="secondary"
                  onClick={() => selectTab("ideas")}
                >
                  <Lightbulb size={14} aria-hidden="true" />
                  {dict.topbar.quickIdea}
                </ActionButton>
                <ActionButton
                  size="sm"
                  variant="secondary"
                  onClick={() => setWeeklyModalOpen(true)}
                >
                  <CalendarPlus size={14} aria-hidden="true" />
                  {dict.topbar.weeklyPlanner}
                </ActionButton>
                <ActionButton
                  size="sm"
                  variant="primary"
                  onClick={() => openQuickNewContent()}
                >
                  <Plus size={15} aria-hidden="true" />
                  {dict.topbar.newContent}
                </ActionButton>
              </>
            )}
          </div>
        </div>

        {/* Main 7-Section Navigation */}
        <div className={styles.navScroll}>
          <SegmentedTabs
            value={tab}
            onChange={(val) => selectTab(val as PlannerTab)}
            size="sm"
            options={TAB_ORDER.map((id) => ({
              value: id,
              label: dict.tabs[id],
            }))}
          />
        </div>
      </header>

      {/* Main Workspace Area */}
      <main className={styles.workspaceBody}>
        {quotaWarning && (
          <Alert variant="warning">
            Browser storage quota is nearly full. Export a JSON backup or remove unused
            local attachments.
          </Alert>
        )}

        {!activeWorkspace ? (
          <div className={styles.panel}>
            <div className={styles.emptyState}>
              <h2 className={styles.sectionTitle}>{dict.setupModal.createTitle}</h2>
              <div className={styles.heroActions}>
                <ActionButton
                  variant="primary"
                  onClick={() =>
                    setSetupModal({
                      open: true,
                      mode: "create",
                      presetId: "personal_branding",
                    })
                  }
                >
                  <Plus size={15} aria-hidden="true" />
                  {dict.setupModal.createBtn}
                </ActionButton>
                <ActionButton variant="secondary" onClick={loadSampleWorkspace}>
                  {dict.hero.sampleCta}
                </ActionButton>
              </div>
            </div>
          </div>
        ) : editingItem ? (
          <Suspense
            fallback={<div className={styles.panel}>{dict.common.loadingEditor}</div>}
          >
            <ContentEditorPanel
              workspace={activeWorkspace}
              item={editingItem}
              onBack={() => setEditingContentId(null)}
              onUpdate={(patch) => updateContentItem(editingItem.id, patch)}
              onDuplicate={() => {
                const copy = duplicateContentItem(editingItem.id, dict.common.copySuffix);
                if (copy) setEditingContentId(copy.id);
              }}
              onDelete={() => {
                deleteContentItem(editingItem.id);
                setEditingContentId(null);
              }}
              onAttachFile={(file) => attachFileAsset(editingItem.id, file)}
              onAttachLink={(title, url) => attachLinkAsset(editingItem.id, title, url)}
              onRemoveAsset={(asset) => removeAsset(editingItem.id, asset)}
              onAddSnapshot={(snap) => addSnapshotToItem(editingItem.id, snap)}
              onSaveCustomTemplate={saveCustomTemplate}
            />
          </Suspense>
        ) : (
          <Suspense
            fallback={<div className={styles.panel}>{dict.common.loadingView}</div>}
          >
            {tab === "overview" && (
              <OverviewTab
                workspace={activeWorkspace}
                onSelectContent={setEditingContentId}
                onNavigateTab={selectTab}
                onOpenNewContent={() => openQuickNewContent()}
                onOpenWeeklyPlanner={() => setWeeklyModalOpen(true)}
              />
            )}

            {tab === "calendar" && (
              <CalendarTab
                workspace={activeWorkspace}
                onSelectContent={setEditingContentId}
                onUpdateContent={updateContentItem}
                onDuplicateContent={(id) => duplicateContentItem(id, "Copy")}
                onQuickCreateOnDate={(dateIso) => openQuickNewContent(dateIso)}
              />
            )}

            {tab === "board" && (
              <BoardTab
                workspace={activeWorkspace}
                onSelectContent={setEditingContentId}
                onUpdateContent={updateContentItem}
                onQuickCreateInStage={(statusId, title) => {
                  addContentItem({
                    title,
                    statusId,
                    platform: activeWorkspace.activePlatforms[0] ?? "linkedin",
                    format: "linkedin_text",
                  });
                }}
                onUpdateStatuses={updateStatuses}
              />
            )}

            {tab === "ideas" && (
              <IdeaBankTab
                workspace={activeWorkspace}
                onAddIdea={addIdea}
                onUpdateIdea={updateIdea}
                onDeleteIdea={deleteIdea}
                onConvertIdea={(ideaId) => {
                  const created = convertIdeaToContent(ideaId);
                  if (created) setEditingContentId(created.id);
                }}
              />
            )}

            {tab === "library" && (
              <LibraryTab
                workspace={activeWorkspace}
                onSelectContent={setEditingContentId}
                onDuplicateContent={(id, refreshDates) => {
                  const copy = duplicateContentItem(
                    id,
                    refreshDates ? "Refreshed" : "Copy",
                    refreshDates
                  );
                  if (copy && refreshDates) setEditingContentId(copy.id);
                }}
                onDeleteContent={deleteContentItem}
                onCreateRepurposed={(items) => addManyContentItems(items)}
              />
            )}

            {tab === "strategy" && (
              <StrategyTab
                workspace={activeWorkspace}
                onSavePillar={savePillar}
                onDeletePillar={deletePillar}
                onSaveCampaign={saveCampaign}
                onDeleteCampaign={deleteCampaign}
                onSaveGoal={saveGoal}
                onDeleteGoal={deleteGoal}
                onSaveReview={saveWeeklyReview}
              />
            )}

            {tab === "analytics" && (
              <AnalyticsTab
                workspace={activeWorkspace}
                allWorkspaces={store.workspaces}
                storageStats={storageStats}
                onSelectContent={setEditingContentId}
                onAddSnapshot={addSnapshotToItem}
                onImportWorkspaces={importWorkspaces}
              />
            )}
          </Suspense>
        )}
      </main>

      {/* Modals */}
      <WorkspaceSetupModal
        open={setupModal.open}
        mode={setupModal.mode}
        initialPresetId={setupModal.presetId}
        existingWorkspace={activeWorkspace}
        onClose={() => setSetupModal((s) => ({ ...s, open: false }))}
        onSubmit={(payload) => {
          if (setupModal.mode === "edit" && activeWorkspace) {
            updateWorkspaceSettings(payload);
          } else {
            createWorkspace(payload);
          }
        }}
      />

      {activeWorkspace && (
        <WeeklyPlannerModal
          open={weeklyModalOpen}
          workspace={activeWorkspace}
          onClose={() => setWeeklyModalOpen(false)}
          onApplySlots={(items) => addManyContentItems(items)}
        />
      )}

      <ModalDialog
        open={quickNewModal.open}
        onClose={() => setQuickNewModal((p) => ({ ...p, open: false }))}
        title={dict.topbar.newContent}
        maxWidth={480}
        footer={
          <>
            <ActionButton
              variant="secondary"
              onClick={() => setQuickNewModal((p) => ({ ...p, open: false }))}
            >
              {dict.common.cancel}
            </ActionButton>
            <ActionButton
              variant="primary"
              disabled={!quickNewModal.title.trim()}
              onClick={handleCreateQuickContent}
            >
              {dict.topbar.newContent}
            </ActionButton>
          </>
        }
      >
        <div className={styles.root}>
          <TextField
            label={dict.common.fields.title}
            value={quickNewModal.title}
            onChange={(e) => setQuickNewModal((p) => ({ ...p, title: e.target.value }))}
            placeholder={dict.editor.titleQuickPlaceholder}
            variant="compact"
          />
          <CustomSelect
            label={dict.common.fields.platform}
            layout="stacked"
            variant="compact"
            value={quickNewModal.platform}
            onChange={(v) =>
              setQuickNewModal((p) => ({ ...p, platform: v as PlatformId }))
            }
            options={(activeWorkspace?.activePlatforms ?? ["linkedin"]).map((p) => ({
              value: p,
              label: PLATFORM_SPECS[p].name,
            }))}
          />
          <CustomSelect
            label={dict.common.fields.format}
            layout="stacked"
            variant="compact"
            value={quickNewModal.format}
            onChange={(v) =>
              setQuickNewModal((p) => ({ ...p, format: v as ContentFormat }))
            }
            options={CONTENT_FORMATS.map((f) => ({
              value: f,
              label: f.replace(/_/g, " "),
            }))}
          />
          <DatePicker
            label={dict.calendar.dateModePublish}
            value={quickNewModal.plannedDate}
            onChange={(v) => setQuickNewModal((p) => ({ ...p, plannedDate: v }))}
            locale={lang}
            variant="compact"
          />
        </div>
      </ModalDialog>

      <ConfirmDialog
        open={Boolean(confirmDeleteWsId)}
        onClose={() => setConfirmDeleteWsId(null)}
        onConfirm={() => {
          if (confirmDeleteWsId) deleteWorkspace(confirmDeleteWsId);
          setConfirmDeleteWsId(null);
        }}
        title={dict.common.confirmDeleteTitle}
        description={dict.common.confirmDeleteDesc}
        confirmLabel={dict.common.delete}
        cancelLabel={dict.common.cancel}
        tone="danger"
      />

      <Snackbar snackbar={snackbar} onDismiss={dismissSnackbar} />
    </div>
  );
}
