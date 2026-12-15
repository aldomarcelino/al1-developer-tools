"use client";

import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import {
  ArrowLeft,
  ArrowRight,
  CalendarDays,
  GitCompareArrows,
  HardDrive,
  ListChecks,
  Settings2,
} from "lucide-react";
import { ToolHeader } from "@/components/cummon/tool-header";
import { ActionButton } from "@/components/ui/action-button";
import { Alert } from "@/components/ui/alert";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { SegmentedTabs } from "@/components/ui/segmented-tabs";
import { Snackbar } from "@/components/ui/snackbar";
import { useI18n } from "@/lib/i18n/context";
import { useSnackbar } from "@/hooks/use-snackbar";
import { plannerCopy } from "../lib/copy-adapter";
import {
  buildRoadmap,
  defaults,
  readPlan,
  todayLocal,
  type Config,
  type Degree,
  type Edit,
  type Plan,
  type Scenario,
} from "../plan";
import { AcademicForm } from "./academic-form";
import { MilestoneDetail, type MilestoneDraft } from "./milestone-detail";
import { Overview, Preview, Timeline } from "./plan-views";
import { Roadmap } from "./roadmap";
import styles from "../planner.module.css";

const STORAGE_KEY = "ramupod:graduation-planner:v1";
const views = ["overview", "roadmap", "timeline"] as const;
type View = (typeof views)[number];
const validViews = new Set<View>(views);
const landingFeatures = [
  {
    title: "featureWorkload",
    description: "featureWorkloadDetail",
    Icon: GitCompareArrows,
  },
  {
    title: "featureRequirements",
    description: "featureRequirementsDetail",
    Icon: ListChecks,
  },
  { title: "featureTimeline", description: "featureTimelineDetail", Icon: CalendarDays },
] as const;

function parseView(value: string | null): View {
  return value && validViews.has(value as View) ? (value as View) : "overview";
}

function syncTabParam(next: View) {
  if (typeof window === "undefined") return;
  const url = new URL(window.location.href);
  url.searchParams.set("tab", next);
  if (url.href !== window.location.href) {
    window.history.replaceState(null, "", url);
  }
}

export function PlannerWorkspace({ children }: { children?: ReactNode }) {
  const { locale, t: dict } = useI18n();
  const { snackbar, showSnackbar, dismissSnackbar } = useSnackbar();
  const [plan, setPlan] = useState<Plan | null>(null);
  const degree = plan?.config.degree;
  const copy = useMemo(
    () => plannerCopy(locale, degree, dict.graduationPlanner),
    [locale, degree, dict.graduationPlanner]
  );
  const { t } = copy;
  const tabOptions = useMemo(
    () => views.map((name) => ({ value: name, label: t(name) })),
    [t]
  );
  const [inWorkspace, setInWorkspace] = useState(false);
  const [today, setToday] = useState("");
  const [view, setView] = useState<View>("overview");
  const [setup, setSetup] = useState(false);
  const [setupDraft, setSetupDraft] = useState<Config>();
  const [milestoneDrafts, setMilestoneDrafts] = useState<
    Partial<Record<string, MilestoneDraft>>
  >({});
  const [confirmDiscard, setConfirmDiscard] = useState(false);
  const [pendingExample, setPendingExample] = useState<Degree>();
  const [selected, setSelected] = useState<string>();
  const [storageError, setStorageError] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [deleteError, setDeleteError] = useState(false);
  const pageRef = useRef<HTMLDivElement>(null);
  const previousMode = useRef(false);
  const headerRef = useRef<HTMLElement>(null);
  const enteredFromLanding = useRef(false);
  const setupRef = useRef<HTMLDivElement>(null);
  const heading = useRef<HTMLHeadingElement>(null);
  const tabPanel = useRef<HTMLDivElement>(null);
  const opener = useRef<HTMLElement | null>(null);

  useEffect(() => {
    const readMode = () => {
      const edit = window.location.hash === "#edit";
      const params = new URLSearchParams(window.location.search);
      setInWorkspace(edit);
      setView(edit ? parseView(params.get("tab")) : "overview");
      setSelected(undefined);
      setSetup(false);
      setConfirmDelete(false);
      setConfirmDiscard(false);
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

  useEffect(() => {
    setToday(todayLocal());
    try {
      setPlan(readPlan(localStorage.getItem(STORAGE_KEY)));
    } catch {
      setStorageError(true);
    }
    const interval = window.setInterval(() => setToday(todayLocal()), 60_000);
    const synchronize = (event: StorageEvent) => {
      if (
        event.storageArea === localStorage &&
        (event.key === STORAGE_KEY || event.key === null)
      ) {
        setPlan(readPlan(event.newValue));
        setSelected(undefined);
        setSetup(false);
        setConfirmDelete(false);
        setDeleteError(false);
      }
    };
    window.addEventListener("storage", synchronize);
    return () => {
      window.clearInterval(interval);
      window.removeEventListener("storage", synchronize);
    };
  }, []);

  const initialConfig = useMemo(
    () => plan?.config ?? defaults(today),
    [plan?.config, today]
  );
  const setupDirty = Boolean(
    setupDraft && JSON.stringify(setupDraft) !== JSON.stringify(initialConfig)
  );
  const hasDrafts = setupDirty || Object.keys(milestoneDrafts).length > 0;

  useEffect(() => {
    if (!hasDrafts) return;
    const protect = (event: BeforeUnloadEvent) => {
      event.preventDefault();
      event.returnValue = true;
    };
    window.addEventListener("beforeunload", protect);
    return () => window.removeEventListener("beforeunload", protect);
  }, [hasDrafts]);

  const data = useMemo(() => (plan ? buildRoadmap(plan, today) : null), [plan, today]);
  const detail = selected ? data?.byId.get(selected) : undefined;

  const selectView = useCallback(
    (next: View) => {
      if (next !== view && window.scrollY > 0) window.scrollTo(0, 0);
      setView(next);
      if (inWorkspace) syncTabParam(next);
    },
    [inWorkspace, view]
  );

  const openWorkspace = useCallback((initialView: View = "overview") => {
    const url = new URL(window.location.href);
    url.hash = "edit";
    url.searchParams.set("tab", initialView);
    if (url.href !== window.location.href) {
      enteredFromLanding.current = true;
      window.history.pushState(null, "", url);
    }
    setView(initialView);
    setInWorkspace(true);
  }, []);

  const closeWorkspace = useCallback(() => {
    if (enteredFromLanding.current) {
      window.history.back();
      return;
    }
    const url = new URL(window.location.href);
    url.hash = "";
    url.searchParams.delete("tab");
    if (url.href !== window.location.href) window.history.replaceState(null, "", url);
    setInWorkspace(false);
    setSelected(undefined);
    setSetup(false);
  }, []);

  function commit(next: Plan) {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
      setPlan(next);
      setStorageError(false);
      return true;
    } catch {
      setStorageError(true);
      return false;
    }
  }

  function deletePlan() {
    setConfirmDelete(false);
    try {
      localStorage.removeItem(STORAGE_KEY);
    } catch {
      setDeleteError(true);
      return;
    }
    setPlan(null);
    setSetupDraft(undefined);
    setMilestoneDrafts({});
    selectView("overview");
    setSetup(false);
    setSelected(undefined);
    setStorageError(false);
    setDeleteError(false);
    showSnackbar(t("planDeleted"), "info");
    requestAnimationFrame(() => heading.current?.focus());
  }

  function configure(config: Config) {
    const validIds = new Set(
      [...config.requirements, ...config.custom].map(({ id }) => id)
    );
    const keepsMilestone = ([id]: [string, unknown]) =>
      (!id.startsWith("task-") && !id.startsWith("course-")) || validIds.has(id);
    const edits = Object.fromEntries(
      Object.entries(plan?.edits ?? {}).filter(keepsMilestone)
    );
    const ok = commit({ version: 1, config, scenario: plan?.scenario ?? "fast", edits });
    if (!ok) return;
    if (!plan) selectView("overview");
    setMilestoneDrafts((previous) =>
      Object.fromEntries(Object.entries(previous).filter(keepsMilestone))
    );
    setSetupDraft(undefined);
    setSetup(false);
    showSnackbar(t("planSaved"), "success");
    requestAnimationFrame(() =>
      (plan
        ? headerRef.current?.querySelector<HTMLButtonElement>("[data-setup-trigger]")
        : heading.current
      )?.focus()
    );
  }

  function cancelSetup(discard = false) {
    if (setupDirty && !discard) {
      setConfirmDiscard(true);
      return;
    }
    setConfirmDiscard(false);
    setSetupDraft(undefined);
    setSetup(false);
    if (!plan) closeWorkspace();
    else
      requestAnimationFrame(() =>
        headerRef.current
          ?.querySelector<HTMLButtonElement>("[data-setup-trigger]")
          ?.focus()
      );
  }

  function startWithExample(level: Degree, discard = false) {
    if (!today) return;
    if (setupDirty && !discard) {
      setPendingExample(level);
      return;
    }
    setPendingExample(undefined);
    configure(defaults(today, true, level));
    openWorkspace("overview");
  }

  function open(id: string, goToRoadmap = false) {
    if (!selected && document.activeElement instanceof HTMLElement)
      opener.current = document.activeElement;
    if (goToRoadmap) {
      selectView("roadmap");
      requestAnimationFrame(() => {
        tabPanel.current
          ?.querySelector('[data-node="' + id + '"]')
          ?.scrollIntoView({ block: "center" });
      });
    }
    setSelected(id);
  }

  function close() {
    setSelected(undefined);
    requestAnimationFrame(() => {
      if (opener.current?.isConnected) opener.current.focus({ preventScroll: true });
      else tabPanel.current?.focus({ preventScroll: true });
      opener.current = null;
    });
  }

  function showSetup() {
    if (document.fullscreenElement) void document.exitFullscreen().catch(() => {});
    setSelected(undefined);
    setSetup(true);
    requestAnimationFrame(() => {
      setupRef.current?.scrollIntoView({ block: "start" });
      setupRef.current?.focus({ preventScroll: true });
    });
  }

  function changeScenario(scenario: Scenario) {
    if (plan && scenario !== plan.scenario) commit({ ...plan, scenario });
  }

  if (!inWorkspace) {
    return (
      <>
        <div
          className={`workspace-page page-width ${styles.workspace} ${styles.landingPage}`}
          ref={pageRef}
          tabIndex={-1}
        >
          <section className={styles.landing}>
            <div className={styles.hero}>
              <ToolHeader title={t("title")} />
              <p className={styles.intro}>{t("intro")}</p>
              <div className={styles.landingActions}>
                <ActionButton
                  variant="primary"
                  disabled={!today}
                  onClick={() => openWorkspace(view)}
                >
                  {plan ? t("continuePlanning") : t("startPlanning")}{" "}
                  <ArrowRight size={16} aria-hidden="true" />
                </ActionButton>
                <p className={styles.privacyNote}>
                  <HardDrive size={15} aria-hidden="true" />
                  {t("privacy")}
                </p>
              </div>
              {!plan && (
                <div className={styles.examples} role="group" aria-label={t("example")}>
                  <p>{t("example")}</p>
                  <div className={styles.actions}>
                    <ActionButton
                      size="sm"
                      disabled={!today}
                      onClick={() => startWithExample("s1")}
                    >
                      {copy.degreeLabel("s1")}
                    </ActionButton>
                    <ActionButton
                      size="sm"
                      disabled={!today}
                      onClick={() => startWithExample("s2")}
                    >
                      {copy.degreeLabel("s2")}
                    </ActionButton>
                  </div>
                </div>
              )}
            </div>
            <div className={styles.previewStage}>
              <Preview copy={copy} />
            </div>
          </section>
          <section
            className={styles.landingFeatures}
            aria-labelledby="graduation-planner-features"
          >
            <h2 id="graduation-planner-features">{t("landingFeatures")}</h2>
            <ul className={styles.featureList}>
              {landingFeatures.map(({ title, description, Icon }) => (
                <li key={title} className={styles.featureCard}>
                  <Icon className={styles.featureIcon} size={20} aria-hidden="true" />
                  <div>
                    <h3>{t(title)}</h3>
                    <p>{t(description)}</p>
                  </div>
                </li>
              ))}
            </ul>
          </section>
        </div>
        {children}
        <ConfirmDialog
          open={Boolean(pendingExample)}
          onClose={() => setPendingExample(undefined)}
          onConfirm={() => pendingExample && startWithExample(pendingExample, true)}
          title={t("discardSetup")}
          description={t("discardSetupHelp")}
          confirmLabel={pendingExample ? copy.degreeLabel(pendingExample) : t("example")}
          cancelLabel={dict.common.cancel}
          confirmIcon={null}
        />
      </>
    );
  }

  return (
    <div
      className={`workspace-page page-width ${styles.workspace} ${styles.workspaceFull}`}
      ref={pageRef}
      tabIndex={-1}
      role="region"
      aria-label={t("title")}
    >
      <div className={styles.fullShell}>
        <header className={styles.planHeader} ref={headerRef}>
          <div className={styles.planHeaderLead}>
            <ActionButton
              size="sm"
              variant="ghost"
              iconOnly
              aria-label={t("back")}
              title={t("back")}
              onClick={closeWorkspace}
            >
              <ArrowLeft size={17} aria-hidden="true" />
            </ActionButton>
            <div>
              <h1 className={styles.workspaceTitle} ref={heading} tabIndex={-1}>
                {t("title")}
              </h1>
              {plan && (
                <p className={styles.degreeLabel}>
                  {copy.degreeLabel(plan.config.degree)}
                </p>
              )}
            </div>
          </div>

          {plan && (
            <ActionButton
              data-setup-trigger
              className={styles.settingsButton}
              size="sm"
              active={setup}
              onClick={() => (setup ? cancelSetup() : showSetup())}
              aria-expanded={setup}
            >
              <Settings2 size={16} aria-hidden="true" />
              <span>{t("settings")}</span>
              {setupDirty && !setup && (
                <span className={styles.draftDot} aria-label={t("unsavedSetup")} />
              )}
            </ActionButton>
          )}
        </header>

        {storageError && <Alert variant="error">{t("saveError")}</Alert>}

        {today && (!plan || setup) && (
          <div className={styles.setupCard} tabIndex={-1} ref={setupRef}>
            <AcademicForm
              copy={copy}
              initial={initialConfig}
              draft={setupDraft ?? initialConfig}
              onDraft={setSetupDraft}
              editing={Boolean(plan)}
              dirty={setupDirty}
              onSave={configure}
              onCancel={() => cancelSetup()}
              onExample={
                plan ? undefined : (level) => configure(defaults(today, true, level))
              }
              onDelete={
                plan
                  ? () => {
                      setDeleteError(false);
                      setConfirmDelete(true);
                    }
                  : undefined
              }
              deleteError={deleteError}
            />
          </div>
        )}

        {plan && data && !setup && (
          <>
            <div className={styles.viewNav}>
              <SegmentedTabs
                value={view}
                onChange={selectView}
                options={tabOptions}
                idPrefix="graduation-planner"
                ariaLabel={t("views")}
                size="sm"
              />
            </div>
            {views.map((panel) => (
              <div
                key={panel}
                ref={view === panel ? tabPanel : undefined}
                className={styles.view}
                id={"graduation-planner-panel-" + panel}
                aria-labelledby={"graduation-planner-tab-" + panel}
                role="tabpanel"
                tabIndex={0}
                hidden={view !== panel}
              >
                {view === panel && (
                  <>
                    {panel === "overview" && (
                      <Overview
                        {...{ plan, data, copy }}
                        onOpen={(id) => open(id, true)}
                        onSetup={showSetup}
                        onScenario={changeScenario}
                      />
                    )}
                    {panel === "roadmap" && (
                      <Roadmap
                        {...{ plan, data, copy, selected }}
                        onOpen={open}
                        onScenario={changeScenario}
                      />
                    )}
                    {panel === "timeline" && (
                      <Timeline
                        {...{ plan, data, copy, today }}
                        onOpen={open}
                        onScenario={changeScenario}
                      />
                    )}
                  </>
                )}
              </div>
            ))}
            <p className={styles.privacy}>{t("privacy")}</p>
            {detail && (
              <MilestoneDetail
                {...{ plan, data, copy, today }}
                node={detail}
                onClose={close}
                onOpen={open}
                draft={milestoneDrafts[detail.id]}
                onDraft={(draft) =>
                  setMilestoneDrafts((previous) => {
                    const next = { ...previous };
                    if (draft) next[detail.id] = draft;
                    else delete next[detail.id];
                    return next;
                  })
                }
                onEdit={(id: string, edit: Edit) =>
                  commit({ ...plan, edits: { ...plan.edits, [id]: edit } })
                }
                onSetup={showSetup}
              />
            )}
          </>
        )}
        <ConfirmDialog
          open={confirmDiscard}
          onClose={() => setConfirmDiscard(false)}
          onConfirm={() => cancelSetup(true)}
          title={t("discardSetup")}
          description={t("discardSetupHelp")}
          confirmLabel={t("discard")}
          cancelLabel={t("keepEditing")}
          confirmIcon={null}
        />
        <ConfirmDialog
          open={confirmDelete}
          onClose={() => setConfirmDelete(false)}
          onConfirm={deletePlan}
          title={t("deleteTitle")}
          description={t("deleteDescription")}
          confirmLabel={t("deletePlan")}
        />
        <Snackbar snackbar={snackbar} onDismiss={dismissSnackbar} />
      </div>
    </div>
  );
}
