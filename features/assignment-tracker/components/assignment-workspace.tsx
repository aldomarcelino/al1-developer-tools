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
import { ArrowLeft, Bell, Clock, Plus, Settings2, Trash2 } from "lucide-react";
import { ActionButton } from "@/components/ui/action-button";
import { Alert } from "@/components/ui/alert";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { CustomSelect } from "@/components/ui/custom-select";
import { ModalDialog } from "@/components/ui/modal-dialog";
import { SegmentedTabs } from "@/components/ui/segmented-tabs";
import { Snackbar } from "@/components/ui/snackbar";
import { TextField } from "@/components/ui/text-field";
import { useI18n } from "@/lib/i18n/context";
import shared from "@/styles/shared/toolkit.module.css";
import { INACTIVE_STATUSES, SUBMITTED_STATUSES } from "../constants/index";
import {
  addDaysIso,
  formatIsoDate,
  isAssignmentOverdue,
} from "../services/priority-engine";
import {
  getTimerElapsedMs,
  useAssignmentTrackerStore,
} from "../store/use-assignment-store";
import type { AssignmentStatus, TrackerTab } from "../types/index";
import { AssignmentLanding } from "./assignment-landing";
import { OverviewTab } from "./overview-tab";
import { QuickAddModal } from "./quick-add-modal";
import { WorkspaceSetupModal } from "./workspace-setup-modal";
import styles from "../styles.module.css";

const AssignmentsTab = lazy(() =>
  import("./assignments-tab").then((m) => ({ default: m.AssignmentsTab }))
);
const CalendarTab = lazy(() =>
  import("./calendar-tab").then((m) => ({ default: m.CalendarTab }))
);
const PlannerTab = lazy(() =>
  import("./planner-tab").then((m) => ({ default: m.PlannerTab }))
);
const SubjectsTab = lazy(() =>
  import("./subjects-tab").then((m) => ({ default: m.SubjectsTab }))
);
const InsightsTab = lazy(() =>
  import("./insights-tab").then((m) => ({ default: m.InsightsTab }))
);
const AssignmentDetailPanel = lazy(() =>
  import("./assignment-detail-panel").then((m) => ({
    default: m.AssignmentDetailPanel,
  }))
);

const TABS: TrackerTab[] = [
  "overview",
  "assignments",
  "calendar",
  "planner",
  "subjects",
  "insights",
];
const VALID_TABS = new Set<TrackerTab>(TABS);

function parseTab(val: string | null): TrackerTab {
  return val && VALID_TABS.has(val as TrackerTab) ? (val as TrackerTab) : "overview";
}

function syncTabUrl(tab: TrackerTab) {
  if (typeof window === "undefined") return;
  const url = new URL(window.location.href);
  url.searchParams.set("tab", tab);
  if (url.href !== window.location.href) {
    window.history.replaceState(null, "", url);
  }
}

export function AssignmentWorkspaceShell({ children }: { children?: ReactNode }) {
  const { t, locale } = useI18n();
  const dict = t.assignmentTracker;
  const lang = locale === "id" ? "id" : "en";

  const {
    store,
    activeWorkspace,
    quotaWarning,
    storageStats,
    classScheduleInfo,
    activeTimer,
    snackbar,
    dismissSnackbar,
    createWorkspace,
    loadSampleWorkspace,
    selectWorkspace,
    updateWorkspace,
    deleteWorkspace,
    addAssignment,
    updateAssignment,
    duplicateAssignment,
    deleteAssignment,
    attachFile,
    removeAttachment,
    savePlannedBlocks,
    addManualStudyBlock,
    togglePlannedBlockDone,
    addStudyLog,
    startFocusTimer,
    pauseFocusTimer,
    resumeFocusTimer,
    finishFocusTimer,
    saveSemester,
    saveSubject,
    deleteSubject,
    importCoursesFromClassSchedule,
    saveCustomTemplate,
    saveWeeklyReview,
    importWorkspaces,
  } = useAssignmentTrackerStore(lang);

  const [inWorkspace, setInWorkspace] = useState(false);
  const [tab, setTab] = useState<TrackerTab>("overview");
  const [selectedAssignmentId, setSelectedAssignmentId] = useState<string | null>(null);

  // Modals
  const [quickAddState, setQuickAddState] = useState<{
    open: boolean;
    initialTitle: string;
    initialDueDate: string;
    initialStatus?: AssignmentStatus;
  }>({ open: false, initialTitle: "", initialDueDate: "" });

  const [setupModal, setSetupModal] = useState<{
    open: boolean;
    mode: "create" | "edit";
  }>({ open: false, mode: "create" });

  const [remindersOpen, setRemindersOpen] = useState(false);
  const [confirmDeleteWsId, setConfirmDeleteWsId] = useState<string | null>(null);

  // Confirm Submission Modal (separates completing work from submitting it)
  const [submitModal, setSubmitModal] = useState<{
    assignmentId: string;
    targetStatus: AssignmentStatus;
    submittedAtLocal: string;
    submissionUrl: string;
  } | null>(null);

  const [timerTick, setTimerTick] = useState(() => Date.now());

  useEffect(() => {
    if (!activeTimer?.running) return;
    const id = window.setInterval(() => setTimerTick(Date.now()), 1000);
    return () => window.clearInterval(id);
  }, [activeTimer?.running]);

  const pageRef = useRef<HTMLDivElement>(null);
  const previousMode = useRef(false);

  useEffect(() => {
    const syncFromWindow = () => {
      const edit = window.location.hash === "#edit";
      const params = new URLSearchParams(window.location.search);
      setInWorkspace(edit);
      setTab(edit ? parseTab(params.get("tab")) : "overview");
    };
    syncFromWindow();
    window.addEventListener("hashchange", syncFromWindow);
    window.addEventListener("popstate", syncFromWindow);
    return () => {
      window.removeEventListener("hashchange", syncFromWindow);
      window.removeEventListener("popstate", syncFromWindow);
    };
  }, []);

  useEffect(() => {
    if (previousMode.current === inWorkspace) return;
    previousMode.current = inWorkspace;
    pageRef.current?.focus({ preventScroll: true });
    window.scrollTo({ top: 0, behavior: "instant" });
  }, [inWorkspace]);

  const enterWorkspace = useCallback((initialTab: TrackerTab = "overview") => {
    const url = new URL(window.location.href);
    url.hash = "edit";
    url.searchParams.set("tab", initialTab);
    if (url.href !== window.location.href) {
      window.history.pushState(null, "", url);
    }
    setSelectedAssignmentId(null);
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
    setSelectedAssignmentId(null);
    setInWorkspace(false);
  }, []);

  const selectTab = useCallback(
    (next: TrackerTab) => {
      setSelectedAssignmentId(null);
      setTab(next);
      if (inWorkspace) syncTabUrl(next);
    },
    [inWorkspace]
  );

  const selectedAssignment = useMemo(() => {
    if (!activeWorkspace || !selectedAssignmentId) return null;
    return activeWorkspace.assignments.find((a) => a.id === selectedAssignmentId) ?? null;
  }, [activeWorkspace, selectedAssignmentId]);

  const openConfirmSubmit = (
    assignmentId: string,
    targetStatus: AssignmentStatus = "submitted"
  ) => {
    const target = activeWorkspace?.assignments.find((a) => a.id === assignmentId);
    const nowLocal = new Date(Date.now() - new Date().getTimezoneOffset() * 60000)
      .toISOString()
      .slice(0, 16);
    setSubmitModal({
      assignmentId,
      targetStatus,
      submittedAtLocal: target?.actualSubmittedAt ?? nowLocal,
      submissionUrl: target?.submissionUrl ?? "",
    });
  };

  const handleStatusChange = (id: string, nextStatus: AssignmentStatus) => {
    const target = activeWorkspace?.assignments.find((a) => a.id === id);
    if (!target) return;
    if (
      (nextStatus === "submitted" || nextStatus === "graded") &&
      !target.submissionConfirmed
    ) {
      openConfirmSubmit(id, nextStatus);
      return;
    }
    updateAssignment(id, { status: nextStatus }, `Status -> ${nextStatus}`);
  };

  // In-app reminders computation
  const remindersList = useMemo(() => {
    if (!activeWorkspace) return [];
    const now = new Date();
    const todayIso = formatIsoDate(now);
    const threeDaysIso = addDaysIso(todayIso, 3);
    const sevenDaysIso = addDaysIso(todayIso, 7);
    const r = activeWorkspace.reminders;

    const list: Array<{ id: string; assignmentId: string; text: string }> = [];
    for (const a of activeWorkspace.assignments) {
      if (
        a.archived ||
        SUBMITTED_STATUSES.has(a.status) ||
        INACTIVE_STATUSES.has(a.status)
      ) {
        continue;
      }
      if (r.overdue && isAssignmentOverdue(a, now.getTime())) {
        list.push({
          id: `rem-ov-${a.id}`,
          assignmentId: a.id,
          text: `Overdue: ${a.title} (due ${a.dueDate})`,
        });
      } else if (
        r.due3d &&
        a.hasDeadline &&
        a.dueDate &&
        a.dueDate >= todayIso &&
        a.dueDate <= threeDaysIso
      ) {
        list.push({
          id: `rem-3d-${a.id}`,
          assignmentId: a.id,
          text: `Due soon (${a.dueDate}): ${a.title}`,
        });
      } else if (
        r.due7d &&
        a.hasDeadline &&
        a.dueDate &&
        a.dueDate > threeDaysIso &&
        a.dueDate <= sevenDaysIso
      ) {
        list.push({
          id: `rem-7d-${a.id}`,
          assignmentId: a.id,
          text: `Due within 7 days (${a.dueDate}): ${a.title}`,
        });
      }
      if (r.readyNotSubmitted && a.status === "ready_to_submit") {
        list.push({
          id: `rem-rdy-${a.id}`,
          assignmentId: a.id,
          text: `Ready to submit (unconfirmed): ${a.title}`,
        });
      }
    }
    return list;
  }, [activeWorkspace]);

  const pageClass = `workspace-page page-width ${shared.toolkit} ${styles.root}`;

  if (!inWorkspace) {
    return (
      <>
        <div className={pageClass} ref={pageRef} tabIndex={-1}>
          <AssignmentLanding
            hasWorkspaces={store.workspaces.length > 0}
            activeWorkspace={activeWorkspace}
            onEnterWorkspace={enterWorkspace}
            onQuickCaptureFromHero={(title) => {
              setQuickAddState({
                open: true,
                initialTitle: title,
                initialDueDate: "",
              });
            }}
            onTrySampleSemester={() => {
              loadSampleWorkspace();
              enterWorkspace("overview");
            }}
            onOpenWorkspaceSetup={() => setSetupModal({ open: true, mode: "create" })}
            onTriggerImport={() => {
              if (!activeWorkspace) loadSampleWorkspace();
              enterWorkspace("insights");
            }}
          />
        </div>
        {children}

        <QuickAddModal
          open={quickAddState.open}
          workspace={activeWorkspace}
          initialTitle={quickAddState.initialTitle}
          initialDueDate={quickAddState.initialDueDate}
          onClose={() => setQuickAddState((s) => ({ ...s, open: false }))}
          onCreate={(payload, opts) => {
            const created = addAssignment(payload, {
              applyBreakdownTemplate: opts.applyBreakdownTemplate,
            });
            enterWorkspace("overview");
            if (opts.openAfter) setSelectedAssignmentId(created.id);
          }}
        />

        <WorkspaceSetupModal
          open={setupModal.open}
          mode={setupModal.mode}
          existingWorkspace={activeWorkspace}
          onClose={() => setSetupModal((s) => ({ ...s, open: false }))}
          onSubmit={(payload) => {
            createWorkspace({
              locale: lang,
              name: payload.name,
              institution: payload.institution,
              semesterName: payload.semesterName,
              studyDays: payload.studyDays,
              dailyStudyMinutes: payload.dailyStudyMinutes,
            });
            enterWorkspace("subjects");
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
      aria-label={dict.topbar.workspace}
    >
      {/* Topbar */}
      <header className={styles.topbar}>
        <div className={styles.topbarInner}>
          <div className={styles.topbarRow}>
            <div className={styles.topbarGroup}>
              <ActionButton
                size="sm"
                variant="ghost"
                iconOnly
                aria-label={dict.topbar.back}
                tooltip={dict.topbar.back}
                onClick={leaveWorkspace}
              >
                <ArrowLeft size={16} aria-hidden="true" />
              </ActionButton>

              {store.workspaces.length > 0 && (
                <CustomSelect
                  value={activeWorkspace?.id ?? ""}
                  onChange={(id) => {
                    selectWorkspace(id);
                    setSelectedAssignmentId(null);
                  }}
                  variant="compact"
                  ariaLabel={dict.topbar.workspace}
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
                aria-label={dict.topbar.settings}
                tooltip={dict.topbar.settings}
                disabled={!activeWorkspace}
                onClick={() => setSetupModal({ open: true, mode: "edit" })}
              >
                <Settings2 size={15} aria-hidden="true" />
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
                onClick={() => setSetupModal({ open: true, mode: "create" })}
              >
                <Plus size={14} aria-hidden="true" />
                {dict.topbar.newWorkspace}
              </ActionButton>
            </div>

            <div className={styles.topbarGroup}>
              {activeTimer && (
                <ActionButton
                  size="sm"
                  variant="secondary"
                  onClick={() => setSelectedAssignmentId(activeTimer.assignmentId)}
                >
                  <Clock size={14} aria-hidden="true" />
                  {Math.floor(getTimerElapsedMs(activeTimer, timerTick) / 60000)}m
                </ActionButton>
              )}

              <ActionButton
                size="sm"
                variant="secondary"
                onClick={() => setRemindersOpen(true)}
              >
                <Bell size={14} aria-hidden="true" />
                {dict.topbar.reminders} ({remindersList.length})
              </ActionButton>

              <ActionButton
                size="sm"
                variant="primary"
                onClick={() =>
                  setQuickAddState({
                    open: true,
                    initialTitle: "",
                    initialDueDate: "",
                  })
                }
              >
                <Plus size={15} aria-hidden="true" />
                {dict.topbar.quickAdd}
              </ActionButton>
            </div>
          </div>

          <div className={styles.navScroll}>
            <SegmentedTabs
              value={tab}
              onChange={(val) => selectTab(val as TrackerTab)}
              size="sm"
              options={TABS.map((id) => ({
                value: id,
                label: dict.tabs[id],
              }))}
            />
          </div>
        </div>
      </header>

      <main className={styles.workspaceBody}>
        {quotaWarning && (
          <Alert variant="warning">
            Browser storage quota is nearly full. Export a JSON backup or remove large
            attachments.
          </Alert>
        )}

        {!activeWorkspace ? (
          <div className={styles.panel}>
            <div className={styles.emptyState}>
              <h2 className={styles.sectionTitle}>{dict.overview.emptyTitle}</h2>
              <div className={styles.heroActions}>
                <ActionButton
                  variant="primary"
                  onClick={() =>
                    setQuickAddState({
                      open: true,
                      initialTitle: "",
                      initialDueDate: "",
                    })
                  }
                >
                  <Plus size={15} aria-hidden="true" /> {dict.topbar.quickAdd}
                </ActionButton>
                <ActionButton variant="secondary" onClick={loadSampleWorkspace}>
                  {dict.hero.sampleCta}
                </ActionButton>
              </div>
            </div>
          </div>
        ) : selectedAssignment ? (
          <Suspense
            fallback={<div className={styles.panel}>{dict.common.loadingAssignment}</div>}
          >
            <AssignmentDetailPanel
              workspace={activeWorkspace}
              assignment={selectedAssignment}
              activeTimer={activeTimer}
              onBack={() => setSelectedAssignmentId(null)}
              onUpdate={(patch, note) =>
                updateAssignment(selectedAssignment.id, patch, note)
              }
              onDuplicate={() => {
                const copy = duplicateAssignment(
                  selectedAssignment.id,
                  dict.common.copySuffix
                );
                if (copy) setSelectedAssignmentId(copy.id);
              }}
              onDelete={() => {
                deleteAssignment(selectedAssignment.id);
                setSelectedAssignmentId(null);
              }}
              onConfirmSubmission={(id) => openConfirmSubmit(id, "submitted")}
              onAttachFile={(f, kind) => attachFile(selectedAssignment.id, f, kind)}
              onRemoveAttachment={(att) => removeAttachment(selectedAssignment.id, att)}
              onSaveTemplate={saveCustomTemplate}
              onStartTimer={(subId) => startFocusTimer(selectedAssignment.id, subId)}
              onPauseTimer={pauseFocusTimer}
              onResumeTimer={resumeFocusTimer}
              onFinishTimer={finishFocusTimer}
              onAddManualLog={addStudyLog}
            />
          </Suspense>
        ) : (
          <Suspense
            fallback={<div className={styles.panel}>{dict.common.loadingView}</div>}
          >
            {tab === "overview" && (
              <OverviewTab
                workspace={activeWorkspace}
                onSelectAssignment={setSelectedAssignmentId}
                onStartFocus={(id) => {
                  startFocusTimer(id, null);
                  setSelectedAssignmentId(id);
                }}
                onMarkReady={(id) =>
                  updateAssignment(
                    id,
                    { status: "ready_to_submit" },
                    "Marked ready to submit"
                  )
                }
                onConfirmSubmitPrompt={(id) => openConfirmSubmit(id, "submitted")}
                onOpenQuickAdd={() =>
                  setQuickAddState({
                    open: true,
                    initialTitle: "",
                    initialDueDate: "",
                  })
                }
                onQuickCaptureInline={(title, duePreset) => {
                  const baseIso = formatIsoDate(new Date());
                  addAssignment({
                    title,
                    hasDeadline: true,
                    dueDate: duePreset === "today" ? baseIso : addDaysIso(baseIso, 1),
                    dueTime: "23:59",
                  });
                }}
                onNavigateTab={selectTab}
              />
            )}

            {tab === "assignments" && (
              <AssignmentsTab
                workspace={activeWorkspace}
                onSelectAssignment={setSelectedAssignmentId}
                onUpdateStatus={handleStatusChange}
                onQuickCreateInStatus={(status, title) =>
                  addAssignment({ title, status })
                }
                onOpenQuickAdd={() =>
                  setQuickAddState({
                    open: true,
                    initialTitle: "",
                    initialDueDate: "",
                  })
                }
              />
            )}

            {tab === "calendar" && (
              <CalendarTab
                workspace={activeWorkspace}
                onSelectAssignment={setSelectedAssignmentId}
                onQuickCreateOnDate={(dateIso) =>
                  setQuickAddState({
                    open: true,
                    initialTitle: "",
                    initialDueDate: dateIso,
                  })
                }
                onToggleBlockDone={togglePlannedBlockDone}
              />
            )}

            {tab === "planner" && (
              <PlannerTab
                workspace={activeWorkspace}
                classBusyWindows={classScheduleInfo.busyWindows}
                hasClassSchedule={classScheduleInfo.hasSchedule}
                onUpdateStudyPrefs={(patch) =>
                  updateWorkspace({
                    studyPreferences: {
                      ...activeWorkspace.studyPreferences,
                      ...patch,
                    },
                  })
                }
                onSavePlannedBlocks={savePlannedBlocks}
                onAddManualBlock={addManualStudyBlock}
                onToggleBlockDone={togglePlannedBlockDone}
              />
            )}

            {tab === "subjects" && (
              <SubjectsTab
                workspace={activeWorkspace}
                hasClassSchedule={classScheduleInfo.hasSchedule}
                onSaveSemester={saveSemester}
                onSaveSubject={saveSubject}
                onDeleteSubject={deleteSubject}
                onImportClassSchedule={importCoursesFromClassSchedule}
              />
            )}

            {tab === "insights" && (
              <InsightsTab
                workspace={activeWorkspace}
                allWorkspaces={store.workspaces}
                storageStats={storageStats}
                onUpdateReminders={(patch) =>
                  updateWorkspace({
                    reminders: { ...activeWorkspace.reminders, ...patch },
                  })
                }
                onSaveWeeklyReview={saveWeeklyReview}
                onImportWorkspaces={importWorkspaces}
              />
            )}
          </Suspense>
        )}
      </main>

      {/* Modals */}
      <QuickAddModal
        open={quickAddState.open}
        workspace={activeWorkspace}
        initialTitle={quickAddState.initialTitle}
        initialDueDate={quickAddState.initialDueDate}
        onClose={() => setQuickAddState((s) => ({ ...s, open: false }))}
        onCreate={(payload, opts) => {
          const created = addAssignment(payload, {
            applyBreakdownTemplate: opts.applyBreakdownTemplate,
          });
          if (opts.openAfter) setSelectedAssignmentId(created.id);
        }}
      />

      <WorkspaceSetupModal
        open={setupModal.open}
        mode={setupModal.mode}
        existingWorkspace={activeWorkspace}
        onClose={() => setSetupModal((s) => ({ ...s, open: false }))}
        onSubmit={(payload) => {
          if (setupModal.mode === "edit" && activeWorkspace) {
            updateWorkspace({
              name: payload.name || activeWorkspace.name,
              institution: payload.institution,
              studyPreferences: {
                ...activeWorkspace.studyPreferences,
                studyDays: payload.studyDays,
                dailyStudyMinutes: payload.dailyStudyMinutes,
                maxSessionMinutes: payload.maxSessionMinutes,
              },
            });
          } else {
            createWorkspace({
              locale: lang,
              name: payload.name,
              institution: payload.institution,
              semesterName: payload.semesterName,
              studyDays: payload.studyDays,
              dailyStudyMinutes: payload.dailyStudyMinutes,
            });
          }
        }}
      />

      {/* Confirm Submission Modal */}
      <ModalDialog
        open={Boolean(submitModal)}
        onClose={() => setSubmitModal(null)}
        title={dict.detail.confirmSubmitTitle}
        maxWidth={480}
        footer={
          <>
            <ActionButton variant="secondary" onClick={() => setSubmitModal(null)}>
              {dict.common.cancel}
            </ActionButton>
            <ActionButton
              variant="primary"
              onClick={() => {
                if (!submitModal) return;
                updateAssignment(
                  submitModal.assignmentId,
                  {
                    status: submitModal.targetStatus,
                    submissionConfirmed: true,
                    actualSubmittedAt:
                      submitModal.submittedAtLocal || new Date().toISOString(),
                    submissionUrl: submitModal.submissionUrl,
                  },
                  "Confirmed assignment submission"
                );
                setSubmitModal(null);
              }}
            >
              {dict.overview.quickActions.markSubmitted}
            </ActionButton>
          </>
        }
      >
        {submitModal && (
          <div className={styles.root}>
            <p className={styles.sectionSub}>{dict.detail.confirmSubmitDesc}</p>
            <TextField
              label={dict.detail.actualSubmittedAt}
              type="datetime-local"
              value={submitModal.submittedAtLocal}
              onChange={(e) =>
                setSubmitModal((p) =>
                  p ? { ...p, submittedAtLocal: e.target.value } : p
                )
              }
              variant="compact"
            />
            <TextField
              label={dict.detail.portalReceiptLabel}
              value={submitModal.submissionUrl}
              onChange={(e) =>
                setSubmitModal((p) => (p ? { ...p, submissionUrl: e.target.value } : p))
              }
              placeholder="https://..."
              variant="compact"
            />
          </div>
        )}
      </ModalDialog>

      {/* Reminders Center Modal */}
      <ModalDialog
        open={remindersOpen}
        onClose={() => setRemindersOpen(false)}
        title={dict.topbar.reminders}
        maxWidth={540}
        footer={
          <ActionButton variant="secondary" onClick={() => setRemindersOpen(false)}>
            {dict.common.close}
          </ActionButton>
        }
      >
        {remindersList.length === 0 ? (
          <p className={styles.sectionSub}>
            No upcoming deadline alerts or unconfirmed submissions right now.
          </p>
        ) : (
          <div className={styles.listRows}>
            {remindersList.map((rem) => (
              <div key={rem.id} className={styles.listRow}>
                <span>{rem.text}</span>
                <ActionButton
                  size="sm"
                  variant="secondary"
                  onClick={() => {
                    setRemindersOpen(false);
                    setSelectedAssignmentId(rem.assignmentId);
                  }}
                >
                  Open
                </ActionButton>
              </div>
            ))}
          </div>
        )}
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
