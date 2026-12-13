"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { GraduationCap, Settings2, Trash2 } from "lucide-react";
import { ActionButton } from "@/components/ui/action-button";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { SegmentedTabs } from "@/components/ui/segmented-tabs";
import { useI18n } from "@/lib/i18n/context";
import { plannerCopy } from "../lib/copy-adapter";
import {
  buildRoadmap,
  defaults,
  readPlan,
  todayLocal,
  type Config,
  type Edit,
  type Plan,
  type Scenario,
} from "../plan";
import { AcademicForm } from "./academic-form";
import { MilestoneDetail } from "./milestone-detail";
import { Overview, Preview, Timeline } from "./plan-views";
import { Roadmap } from "./roadmap";
import styles from "../planner.module.css";

const STORAGE_KEY = "ramupod:graduation-planner:v1";
const views = ["overview", "roadmap", "timeline"] as const;
type View = (typeof views)[number];

export function PlannerWorkspace() {
  const { locale, t: dict } = useI18n();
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
  const [today, setToday] = useState("");
  const [view, setView] = useState<View>("overview");
  const [setup, setSetup] = useState(false);
  const [selected, setSelected] = useState<string>();
  const [storageError, setStorageError] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [deleteError, setDeleteError] = useState(false);
  const setupRef = useRef<HTMLDivElement>(null);
  const heading = useRef<HTMLHeadingElement>(null);
  const tabPanel = useRef<HTMLDivElement>(null);
  const opener = useRef<HTMLElement | null>(null);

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

  const data = useMemo(() => (plan ? buildRoadmap(plan, today) : null), [plan, today]);
  const detail = selected ? data?.byId.get(selected) : undefined;

  function commit(next: Plan) {
    setPlan(next);
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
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
    setView("overview");
    setSetup(false);
    setSelected(undefined);
    setStorageError(false);
    setDeleteError(false);
    requestAnimationFrame(() => heading.current?.focus());
  }

  function configure(config: Config) {
    const validIds = new Set(
      [...config.requirements, ...config.custom].map(({ id }) => id)
    );
    const edits = Object.fromEntries(
      Object.entries(plan?.edits ?? {}).filter(
        ([id]) =>
          (!id.startsWith("task-") && !id.startsWith("course-")) || validIds.has(id)
      )
    );
    commit({ version: 1, config, scenario: plan?.scenario ?? "fast", edits });
    setView("overview");
    setSetup(false);
    requestAnimationFrame(() => heading.current?.focus());
  }

  function open(id: string, goToRoadmap = false) {
    if (!selected && document.activeElement instanceof HTMLElement)
      opener.current = document.activeElement;
    if (goToRoadmap) {
      setView("roadmap");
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

  return (
    <div className={"workspace-page page-width " + styles.workspace}>
      {!plan ? (
        <div className={styles.landing}>
          <header className={styles.hero}>
            <h1 tabIndex={-1} ref={heading} className={`tool-page-title ${styles.heroTitle}`}>
              <GraduationCap size={21} aria-hidden="true" />
              {t("title")}
            </h1>
            <p className={styles.headline}>{t("hero")}</p>
            <p className={styles.intro}>{t("intro")}</p>
            <Preview copy={copy} />
          </header>
          <div className={styles.setupCard}>
            {today && (
              <AcademicForm
                copy={copy}
                initial={defaults(today)}
                editing={false}
                onSave={configure}
                onExample={(level) => configure(defaults(today, true, level))}
              />
            )}
          </div>
        </div>
      ) : (
        <header className={styles.planHeader}>
          <div>
            <h1 className="tool-page-title" ref={heading} tabIndex={-1}>
              {t("title")}
            </h1>
            <p className={styles.degreeLabel}>{copy.degreeLabel(plan.config.degree)}</p>
          </div>
          <div className={styles.actions}>
            <ActionButton
              onClick={() => (setup ? setSetup(false) : showSetup())}
              aria-expanded={setup}
            >
              <Settings2 />
              {t("settings")}
            </ActionButton>
            <ActionButton
              dangerHover
              onClick={() => {
                setDeleteError(false);
                setConfirmDelete(true);
              }}
            >
              <Trash2 />
              {t("deletePlan")}
            </ActionButton>
          </div>
        </header>
      )}
      {plan && setup && (
        <div className={styles.setupCard} tabIndex={-1} ref={setupRef}>
          <AcademicForm copy={copy} initial={plan.config} editing onSave={configure} />
        </div>
      )}
      {deleteError && (
        <p role="alert" className={styles.warning}>
          {t("deleteError")}
        </p>
      )}
      {storageError && (
        <p role="status" className={styles.warning}>
          {t("storageError")}
        </p>
      )}
      {plan && data && (
        <>
          <div className={styles.viewNav}>
            <SegmentedTabs
              value={view}
              onChange={setView}
              options={tabOptions}
              idPrefix="graduation-planner"
              ariaLabel={t("views")}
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
              onEdit={(id: string, edit: Edit) =>
                commit({ ...plan, edits: { ...plan.edits, [id]: edit } })
              }
              onSetup={showSetup}
            />
          )}
        </>
      )}
      <ConfirmDialog
        open={confirmDelete}
        onClose={() => setConfirmDelete(false)}
        onConfirm={deletePlan}
        title={t("deleteTitle")}
        description={t("deleteDescription")}
        confirmLabel={t("deletePlan")}
      />
    </div>
  );
}
