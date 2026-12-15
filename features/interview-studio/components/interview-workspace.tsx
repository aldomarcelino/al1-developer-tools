"use client";

import { useToolFile } from "@/hooks/use-tool-file";
import { parseImportedProjectJson } from "../services/exports";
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
  Archive,
  ArrowLeft,
  BarChart3,
  BookOpen,
  Building2,
  Copy,
  LayoutDashboard,
  Mic,
  PenLine,
  Plus,
  Settings2,
  Trash2,
} from "lucide-react";
import { ActionButton } from "@/components/ui/action-button";
import { Alert } from "@/components/ui/alert";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { CustomSelect } from "@/components/ui/custom-select";
import { SegmentedTabs } from "@/components/ui/segmented-tabs";
import { Snackbar } from "@/components/ui/snackbar";
import { useI18n } from "@/lib/i18n/context";
import { useSnackbar } from "@/hooks/use-snackbar";
import shared from "@/styles/shared/toolkit.module.css";
import { CURATED_QUESTIONS } from "../data/questions";
import { useInterviewStore } from "../store/use-interview-store";
import type { InterviewProject, StudioTab } from "../types";
import { AnswerWorkshopTab } from "./answer-workshop-tab";
import { InterviewLanding } from "./interview-landing";
import { OverviewTab } from "./overview-tab";
import { ProjectSetupModal } from "./project-setup-modal";
import { QuestionBankTab } from "./question-bank-tab";
import { ResearchTab } from "./research-tab";
import styles from "../styles.module.css";

const MockInterviewTab = lazy(() =>
  import("./mock-interview-tab").then((m) => ({ default: m.MockInterviewTab }))
);
const ProgressTab = lazy(() =>
  import("./progress-tab").then((m) => ({ default: m.ProgressTab }))
);

const TABS: Array<{ id: StudioTab; icon: typeof LayoutDashboard }> = [
  { id: "overview", icon: LayoutDashboard },
  { id: "questions", icon: BookOpen },
  { id: "workshop", icon: PenLine },
  { id: "mock", icon: Mic },
  { id: "research", icon: Building2 },
  { id: "progress", icon: BarChart3 },
];

const VALID_TABS = new Set<StudioTab>(TABS.map((t) => t.id));

function parseTab(value: string | null): StudioTab {
  return value && VALID_TABS.has(value as StudioTab) ? (value as StudioTab) : "overview";
}

function syncTabParam(next: StudioTab) {
  if (typeof window === "undefined") return;
  const url = new URL(window.location.href);
  url.searchParams.set("tab", next);
  if (url.href !== window.location.href) {
    window.history.replaceState(null, "", url);
  }
}

export function InterviewWorkspace({ children }: { children?: ReactNode }) {
  const { locale, t: dict } = useI18n();
  const t = dict.interviewStudio;
  const { snackbar, showSnackbar, dismissSnackbar } = useSnackbar();

  const {
    store,
    status,
    storageError,
    activeProject,
    updateActiveProject,
    addProject,
    createAndActivateSample,
    selectProject,
    duplicateProject,
    archiveProject,
    deleteProject,
    storeRecording,
    loadRecording,
    removeRecording,
    clearAllRecordings,
  } = useInterviewStore(locale);

  const [inWorkspace, setInWorkspace] = useState(false);
  const [tab, setTab] = useState<StudioTab>("overview");
  const [showSetupModal, setShowSetupModal] = useState(false);
  const [editingProject, setEditingProject] = useState<InterviewProject | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [workshopQuestionId, setWorkshopQuestionId] = useState<string>(
    CURATED_QUESTIONS[0]?.id ?? "gen-01"
  );
  const [mockInitialQuestionId, setMockInitialQuestionId] = useState<string | null>(null);

  const pageRef = useRef<HTMLDivElement>(null);
  const previousMode = useRef(false);

  useEffect(() => {
    const readMode = () => {
      const edit = window.location.hash === "#edit";
      const params = new URLSearchParams(window.location.search);
      setInWorkspace(edit);
      setTab(edit ? parseTab(params.get("tab")) : "overview");
    };
    readMode();
    window.addEventListener("hashchange", readMode);
    window.addEventListener("popstate", readMode);
    return () => {
      window.removeEventListener("hashchange", readMode);
      window.removeEventListener("popstate", readMode);
    };
  }, []);

  useEffect(() => {
    if (previousMode.current === inWorkspace) return;
    previousMode.current = inWorkspace;
    pageRef.current?.focus({ preventScroll: true });
    window.scrollTo({ top: 0, behavior: "instant" });
  }, [inWorkspace]);

  const selectTab = useCallback(
    (next: StudioTab) => {
      setTab(next);
      if (inWorkspace) syncTabParam(next);
    },
    [inWorkspace]
  );

  const openWorkspace = useCallback((initialTab: StudioTab = "overview") => {
    const url = new URL(window.location.href);
    url.hash = "edit";
    url.searchParams.set("tab", initialTab);
    if (url.href !== window.location.href) window.history.pushState(null, "", url);
    setTab(initialTab);
    setInWorkspace(true);
  }, []);

  const closeWorkspace = useCallback(() => {
    const url = new URL(window.location.href);
    url.hash = "";
    url.searchParams.delete("tab");
    if (url.href !== window.location.href) window.history.replaceState(null, "", url);
    setInWorkspace(false);
  }, []);

  useToolFile("interview-preparation-studio", (file) => {
    void file
      .text()
      .then((text) => {
        addProject(parseImportedProjectJson(text));
        openWorkspace("progress");
        showSnackbar(t.actions.importJson, "success");
      })
      .catch(() =>
        showSnackbar(
          locale === "id"
            ? "Gagal mengimpor file proyek JSON."
            : "Could not import project JSON file.",
          "error"
        )
      );
  });

  const allQuestions = useMemo(
    () =>
      activeProject
        ? [...activeProject.customQuestions, ...CURATED_QUESTIONS]
        : CURATED_QUESTIONS,
    [activeProject]
  );

  const pageClass = `workspace-page page-width ${shared.toolkit} ${styles.shell}`;

  if (!inWorkspace) {
    return (
      <>
        <div className={pageClass} ref={pageRef} tabIndex={-1}>
          <InterviewLanding
            t={t}
            ready={status === "ready"}
            hasProjects={store.projects.length > 0}
            onStart={() => {
              openWorkspace("overview");
              if (store.projects.length === 0) setShowSetupModal(true);
            }}
            onTrySample={() => {
              createAndActivateSample();
              openWorkspace("overview");
            }}
            onOpenTab={(targetTab) => {
              if (store.projects.length === 0) {
                createAndActivateSample();
              }
              openWorkspace(targetTab);
            }}
          />
        </div>
        {children}
      </>
    );
  }

  return (
    <div
      className={`${pageClass} ${styles.workspaceFull}`}
      ref={pageRef}
      tabIndex={-1}
      role="region"
      aria-label={t.title}
    >
      <div className={styles.fullShell}>
        <header className={styles.topbar}>
          <div className={styles.topbarRow}>
            <div className={styles.topbarLead}>
              <ActionButton
                size="sm"
                variant="ghost"
                iconOnly
                aria-label={t.back}
                title={t.back}
                onClick={closeWorkspace}
              >
                <ArrowLeft size={17} aria-hidden="true" />
              </ActionButton>

              {store.projects.length > 0 && (
                <CustomSelect
                  variant="compact"
                  ariaLabel={t.setup.modalTitle}
                  value={activeProject?.id ?? ""}
                  onChange={selectProject}
                  options={store.projects.map((p) => ({
                    value: p.id,
                    label: `${p.companyName} - ${p.jobTitle}${p.archived ? " (Archived)" : ""}`,
                  }))}
                />
              )}

              <ActionButton
                variant="primary"
                size="sm"
                onClick={() => {
                  setEditingProject(null);
                  setShowSetupModal(true);
                }}
              >
                <Plus size={15} aria-hidden="true" />
                {t.actions.newProject}
              </ActionButton>
            </div>

            {activeProject && (
              <div className={styles.actions}>
                <ActionButton
                  size="sm"
                  iconOnly
                  title={t.setup.modalTitle}
                  aria-label={t.setup.modalTitle}
                  onClick={() => {
                    setEditingProject(activeProject);
                    setShowSetupModal(true);
                  }}
                >
                  <Settings2 size={15} aria-hidden="true" />
                </ActionButton>
                <ActionButton
                  size="sm"
                  iconOnly
                  title={t.actions.duplicate}
                  aria-label={t.actions.duplicate}
                  onClick={() => {
                    duplicateProject(activeProject);
                    showSnackbar(t.actions.duplicate, "info");
                  }}
                >
                  <Copy size={15} aria-hidden="true" />
                </ActionButton>
                <ActionButton
                  size="sm"
                  iconOnly
                  title={activeProject.archived ? t.actions.unarchive : t.actions.archive}
                  aria-label={
                    activeProject.archived ? t.actions.unarchive : t.actions.archive
                  }
                  onClick={() => archiveProject(activeProject.id)}
                >
                  <Archive size={15} aria-hidden="true" />
                </ActionButton>
                <ActionButton
                  size="sm"
                  iconOnly
                  dangerHover
                  title={t.actions.delete}
                  aria-label={t.actions.delete}
                  onClick={() => setConfirmDeleteId(activeProject.id)}
                >
                  <Trash2 size={15} aria-hidden="true" />
                </ActionButton>
              </div>
            )}
          </div>

          {activeProject && (
            <SegmentedTabs<StudioTab>
              ariaLabel={t.title}
              value={tab}
              onChange={selectTab}
              size="sm"
              mobileSize="xs"
              options={TABS.map(({ id, icon: Icon }) => ({
                value: id,
                label: (
                  <>
                    <Icon size={14} aria-hidden="true" />
                    {t.tabs[id]}
                  </>
                ),
              }))}
            />
          )}
        </header>

        {storageError && <Alert variant="warning">{storageError}</Alert>}

        {!activeProject ? (
          <div className={styles.emptyHeroCard}>
            <h2>{t.setup.modalTitle}</h2>
            <p className={styles.mutedText}>{t.subtitle}</p>
            <div className={styles.actions}>
              <ActionButton
                variant="primary"
                onClick={() => {
                  setEditingProject(null);
                  setShowSetupModal(true);
                }}
              >
                <Plus size={15} aria-hidden="true" />
                {t.actions.newProject}
              </ActionButton>
              <ActionButton onClick={createAndActivateSample}>
                {t.landing.trySample}
              </ActionButton>
            </div>
          </div>
        ) : (
          <main className={styles.mainContent}>
            {tab === "overview" && (
              <OverviewTab
                project={activeProject}
                t={t}
                onNavigate={selectTab}
                onStartMock={() => {
                  setMockInitialQuestionId(null);
                  selectTab("mock");
                }}
                onUpdateProject={updateActiveProject}
              />
            )}

            {tab === "questions" && (
              <QuestionBankTab
                project={activeProject}
                allQuestions={allQuestions}
                t={t}
                onUpdateProject={updateActiveProject}
                onBuildAnswer={(qId) => {
                  setWorkshopQuestionId(qId);
                  selectTab("workshop");
                }}
                onPracticeQuestion={(qId) => {
                  setMockInitialQuestionId(qId);
                  selectTab("mock");
                }}
              />
            )}

            {tab === "workshop" && (
              <AnswerWorkshopTab
                project={activeProject}
                allQuestions={allQuestions}
                selectedQuestionId={workshopQuestionId}
                onSelectQuestion={setWorkshopQuestionId}
                t={t}
                onUpdateProject={updateActiveProject}
                onPracticeQuestion={(qId) => {
                  setMockInitialQuestionId(qId);
                  selectTab("mock");
                }}
              />
            )}

            {tab === "mock" && (
              <Suspense fallback={<p role="status">Loading Mock Interview Studio...</p>}>
                <MockInterviewTab
                  project={activeProject}
                  allQuestions={allQuestions}
                  initialQuestionId={mockInitialQuestionId}
                  t={t}
                  onUpdateProject={updateActiveProject}
                  onStoreRecording={storeRecording}
                  onLoadRecording={loadRecording}
                  onRemoveRecording={removeRecording}
                />
              </Suspense>
            )}

            {tab === "research" && (
              <ResearchTab
                project={activeProject}
                t={t}
                onUpdateProject={updateActiveProject}
              />
            )}

            {tab === "progress" && (
              <Suspense fallback={<p role="status">Loading Progress & Exports...</p>}>
                <ProgressTab
                  project={activeProject}
                  allQuestions={allQuestions}
                  t={t}
                  onUpdateProject={updateActiveProject}
                  onImportProject={(imported) => {
                    addProject(imported);
                    showSnackbar(t.actions.importJson, "success");
                  }}
                  onClearRecordings={clearAllRecordings}
                />
              </Suspense>
            )}
          </main>
        )}

        {showSetupModal && (
          <ProjectSetupModal
            t={t}
            locale={locale}
            existingProject={editingProject}
            onSave={(proj) => {
              if (editingProject) {
                updateActiveProject(() => proj);
              } else {
                addProject(proj);
              }
              showSnackbar(t.actions.save, "success");
            }}
            onClose={() => {
              setShowSetupModal(false);
              setEditingProject(null);
            }}
          />
        )}

        <ConfirmDialog
          open={Boolean(confirmDeleteId)}
          onClose={() => setConfirmDeleteId(null)}
          onConfirm={() => {
            if (confirmDeleteId) void deleteProject(confirmDeleteId);
            setConfirmDeleteId(null);
          }}
          title={t.actions.delete}
          description="Delete this interview project and all its local recordings?"
          confirmLabel={t.actions.delete}
          cancelLabel={t.actions.cancel}
          tone="danger"
        />

        <Snackbar snackbar={snackbar} onDismiss={dismissSnackbar} />
      </div>
    </div>
  );
}
