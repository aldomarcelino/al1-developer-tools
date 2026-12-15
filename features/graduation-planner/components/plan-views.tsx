import { useRef } from "react";
import {
  ArrowRight,
  ArrowUpRight,
  BookOpen,
  CalendarDays,
  FileText,
  History,
  GraduationCap,
  Route,
} from "lucide-react";
import { Accordion } from "@/components/ui/accordion";
import { ActionButton } from "@/components/ui/action-button";
import type { Copy } from "../lib/copy-adapter";
import { calculate, type Plan, type RoadNode, type Scenario } from "../plan";
import {
  EligibilityNotice,
  ScenarioSelect,
  StatusLabel,
  type RoadmapData,
} from "./roadmap";
import styles from "../planner.module.css";

export function Preview({ copy }: { copy: Copy }) {
  const { t } = copy;
  return (
    <section className={styles.preview}>
      <h2 className={styles.previewHeading}>
        <Route size={18} aria-hidden="true" />
        {t("pathPreview")}
      </h2>
      <ol className={styles.previewPath}>
        <li className={styles.previewStart}>
          <CalendarDays size={16} aria-hidden="true" />
          {t("start")}
        </li>
        <li className={styles.previewBranches}>
          <svg viewBox="0 0 400 32" preserveAspectRatio="none" aria-hidden="true">
            <path d="M200 0V16H100V32M200 16H300V32" />
          </svg>
          <div className={styles.previewBranch} data-track="credits">
            <BookOpen size={20} aria-hidden="true" />
            <strong>{t("remaining")}</strong>
            <p>{t("creditsPreviewDetail")}</p>
          </div>
          <div className={styles.previewBranch} data-track="thesis">
            <FileText size={20} aria-hidden="true" />
            <strong>{t("preparationPreview")}</strong>
            <p>{t("thesisPreviewDetail")}</p>
          </div>
          <svg viewBox="0 0 400 32" preserveAspectRatio="none" aria-hidden="true">
            <path d="M100 0V16H200V32M300 0V16H200" />
          </svg>
        </li>
        <li className={styles.previewEnd}>
          <GraduationCap size={20} aria-hidden="true" />
          {t("graduationPreview")}
        </li>
      </ol>
    </section>
  );
}

function GraduationDates({
  plan,
  data,
  copy,
}: {
  plan: Plan;
  data: RoadmapData;
  copy: Copy;
}) {
  const { t, date } = copy;
  const { graduationTarget, defenseTarget } = plan.config;
  const { graduationEstimate, defenseEstimate } = data;
  const hasDefenseTarget = Boolean(defenseTarget && data.byId.has("defense"));
  if (!graduationTarget && !graduationEstimate && !hasDefenseTarget) return null;
  return (
    <div className={styles.graduationDates}>
      <dl className={styles.scenarioSummary}>
        {graduationTarget && (
          <div>
            <dt>{t("graduationTarget")}</dt>
            <dd>
              <time dateTime={graduationTarget}>{date(graduationTarget)}</time>
            </dd>
          </div>
        )}
        <div>
          <dt>{t("graduationEstimate")}</dt>
          <dd>
            {graduationEstimate ? (
              <time dateTime={graduationEstimate}>{date(graduationEstimate)}</time>
            ) : (
              t("unscheduled")
            )}
          </dd>
        </div>
        {hasDefenseTarget && (
          <div>
            <dt>{t("defenseTarget")}</dt>
            <dd>
              <time dateTime={defenseTarget}>{date(defenseTarget)}</time>
            </dd>
          </div>
        )}
      </dl>
      {graduationTarget && (
        <p
          className={
            graduationEstimate && graduationEstimate > graduationTarget
              ? styles.warning
              : styles.notice
          }
        >
          {t(
            !graduationEstimate
              ? "graduationMissing"
              : graduationEstimate > graduationTarget
                ? "graduationMiss"
                : "graduationFits"
          )}
        </p>
      )}
      {hasDefenseTarget && defenseEstimate && defenseEstimate > defenseTarget && (
        <p className={styles.warning}>{t("targetMiss")}</p>
      )}
    </div>
  );
}

export function Overview({
  plan,
  data,
  copy,
  onOpen,
  onScenario,
  onSetup,
}: {
  plan: Plan;
  data: RoadmapData;
  copy: Copy;
  onOpen: (id: string) => void;
  onScenario: (scenario: Scenario) => void;
  onSetup: () => void;
}) {
  const { t, title, unit, year } = copy;
  const scenarios = {
    fast: calculate(plan.config, "fast"),
    light: calculate(plan.config, "light"),
  };
  const selected = scenarios[plan.scenario];
  const next = data.next ?? (selected.remaining ? undefined : data.blocked);
  const planSemester = !next && selected.remaining > 0;
  const needsRules = plan.config.eligibilityMode !== "confirmed";
  const scale = plan.config.limit;
  return (
    <>
      <section className={styles.next} aria-labelledby="planner-next">
        <div className={styles.nextBody}>
          <div className={styles.nextContext}>
            <h2 id="planner-next">
              <Route size={17} aria-hidden="true" /> {t("next")}
            </h2>
            <span>
              {t("current")} · {plan.config.semester}
            </span>
          </div>
          <strong className={styles.mediumMetric}>
            {next
              ? title(next, plan.config)
              : t(planSemester ? "planSemester" : "allTasks")}
          </strong>
          {next && <StatusLabel status={next.status} copy={copy} />}
          {!!next?.blockers.length && (
            <div className={styles.nextBlockers}>
              <strong>{t("blocks")}</strong>
              <ul>
                {next.blockers.map((id) => {
                  const blocker = data.byId.get(id);
                  return (
                    blocker && (
                      <li key={id}>
                        <button type="button" onClick={() => onOpen(id)}>
                          {title(blocker, plan.config)}
                        </button>
                      </li>
                    )
                  );
                })}
              </ul>
            </div>
          )}
        </div>
        <div className={styles.actions}>
          {needsRules && (
            <ActionButton onClick={onSetup}>{t("checkEligibility")}</ActionButton>
          )}
          {(next || planSemester) && (
            <ActionButton
              variant="primary"
              aria-haspopup="dialog"
              onClick={() => onOpen(next?.id ?? "semester-" + plan.config.semester)}
            >
              {t(next ? "details" : "current")}{" "}
              <ArrowUpRight size={16} aria-hidden="true" />
            </ActionButton>
          )}
        </div>
      </section>
      <EligibilityNotice {...{ data, plan, copy }} />
      <div className={styles.bento}>
        <article className={styles.academic}>
          <div className={styles.cardLabel}>{t("progress")}</div>
          <div className={styles.academicContent}>
            <div>
              <strong className={styles.metric}>
                {selected.percent}
                <span>%</span>
              </strong>
              <p>
                {plan.config.completed} / {plan.config.total} {unit}
              </p>
            </div>
            <svg aria-hidden="true" viewBox="0 0 112 112" className={styles.ring}>
              <circle cx="56" cy="56" r="43" />
              <circle
                cx="56"
                cy="56"
                r="43"
                pathLength="100"
                strokeDasharray={
                  (plan.config.completed / plan.config.total) * 100 + " 100"
                }
                transform="rotate(-90 56 56)"
              />
              {selected.percent === 100 ? (
                <path d="M44 56l8 8 16-17" />
              ) : (
                <rect x="51" y="51" width="10" height="10" rx="2" fill="currentColor" />
              )}
            </svg>
          </div>
          <meter
            aria-label={t("progress")}
            value={plan.config.completed}
            max={plan.config.total}
            className={styles.sr}
          />
        </article>
        <article className={styles.remaining}>
          <div className={styles.cardLabel}>{t("remaining")}</div>
          <strong className={styles.metric}>
            {selected.remaining}
            <span> {unit}</span>
          </strong>
        </article>
        <article className={styles.estimate}>
          <div className={styles.cardLabel}>{t("estimate")}</div>
          {selected.completion ? (
            <>
              <strong className={styles.mediumMetric}>
                {t("semester")} {selected.completion.semester}
              </strong>
              <p>{year(selected.completion.year)}</p>
            </>
          ) : (
            <strong className={styles.mediumMetric}>{t("allCredits")}</strong>
          )}
          <small>{t("estimateHelp")}</small>
        </article>
        <article className={styles.tracking}>
          {(["tasks", "thesis"] as const).map((metric) => (
            <div key={metric}>
              <span>{t(metric)}</span>
              <strong>
                {data[metric].done}
                <small> / {data[metric].total}</small>
              </strong>
              <progress
                max={Math.max(1, data[metric].total)}
                value={data[metric].done}
                aria-label={t(metric)}
              />
            </div>
          ))}
        </article>
      </div>
      <GraduationDates {...{ data, plan, copy }} />
      <section className={styles.scenarios}>
        <div className={styles.sectionHead}>
          <div>
            <h2>{t("scenarios")}</h2>
            <p>{t("compareHelp")}</p>
          </div>
        </div>
        <div className={styles.scenarioGrid}>
          {(["fast", "light"] as const).map((scenario) => {
            const result = scenarios[scenario];
            const active = plan.scenario === scenario;
            return (
              <article
                className={styles.scenarioCard}
                data-scenario={scenario}
                data-active={active || undefined}
                key={scenario}
              >
                <button
                  type="button"
                  aria-pressed={active}
                  onClick={() => onScenario(scenario)}
                  className={styles.scenarioButton}
                >
                  {t(scenario)}
                  {active ? (
                    <span className={styles.activeScenario}>{t("activeScenario")}</span>
                  ) : (
                    <ArrowRight size={17} aria-hidden="true" />
                  )}
                </button>
                {result.completion ? (
                  <>
                    <dl className={styles.scenarioSummary}>
                      <div>
                        <dt>{t("estimate")}</dt>
                        <dd>
                          {t("semester")} {result.completion.semester}
                        </dd>
                      </div>
                      <div>
                        <dt>{t("peakWorkload")}</dt>
                        <dd>
                          {Math.max(...result.terms.map(({ credits }) => credits))} {unit}
                        </dd>
                      </div>
                    </dl>
                    <Accordion title={t("workloadDetails")} variant="inline">
                      <ol className={styles.bars}>
                        {result.terms.map((term) => (
                          <li key={term.semester}>
                            <span>
                              {t("semester")} {term.semester}
                            </span>
                            <span className={styles.bar} aria-hidden="true">
                              <i style={{ width: (term.limit / scale) * 100 + "%" }} />
                              <b style={{ width: (term.credits / scale) * 100 + "%" }} />
                            </span>
                            <strong>
                              {term.credits}/{term.limit} {unit}
                            </strong>
                          </li>
                        ))}
                      </ol>
                    </Accordion>
                  </>
                ) : (
                  <p>{t("allCredits")}</p>
                )}
                {plan.config.target !== null && (
                  <p className={result.targetFeasible ? styles.notice : styles.warning}>
                    {result.targetFeasible
                      ? t("targetMet")
                      : result.shortfall +
                        " " +
                        t("shortfall") +
                        " " +
                        plan.config.target +
                        "."}
                  </p>
                )}
              </article>
            );
          })}
        </div>
      </section>
    </>
  );
}

export function Timeline({
  plan,
  data,
  copy,
  today,
  onOpen,
  onScenario,
}: {
  plan: Plan;
  data: RoadmapData;
  copy: Copy;
  today: string;
  onOpen: (id: string) => void;
  onScenario: (scenario: Scenario) => void;
}) {
  const { t, title, date, locale } = copy;
  const history = useRef<HTMLDivElement>(null);
  type DatedMilestone = RoadNode & { start: string; end: string };
  type Period = { date: string; node: DatedMilestone };
  const monthFormat = new Intl.DateTimeFormat(locale, {
    month: "long",
    year: "numeric",
    timeZone: "UTC",
  });
  const groups: Record<"ongoing" | "upcoming" | "late" | "history", Period[]> = {
    ongoing: [],
    upcoming: [],
    late: [],
    history: [],
  };

  const unscheduled: RoadNode[] = [];
  for (const node of data.nodes) {
    if (!node.start || !node.end) {
      if (node.actionable) unscheduled.push(node);
      continue;
    }
    const dated = { ...node, start: node.start, end: node.end };
    const recorded = plan.edits[node.id];
    if (node.status === "done") {
      groups.history.push({ date: recorded?.completedOn ?? node.end, node: dated });
    } else if (node.status === "overdue" || (node.locked && node.end < today)) {
      groups.late.push({ date: node.end, node: dated });
    } else if (
      node.status === "started" ||
      (node.locked && node.canStart && node.start <= today)
    ) {
      groups.ongoing.push({ date: node.end, node: dated });
    } else {
      groups.upcoming.push({ date: node.start, node: dated });
    }
  }

  function periods(items: Period[], recentFirst = false) {
    const months = new Map<string, Period[]>();
    const sorted = [...items].sort((a, b) =>
      recentFirst ? b.date.localeCompare(a.date) : a.date.localeCompare(b.date)
    );
    for (const item of sorted) {
      const key = item.date.slice(0, 7);
      const month = months.get(key) ?? [];
      month.push(item);
      months.set(key, month);
    }

    return [...months].map(([month, milestones]) => (
      <div key={month} className={styles.timelinePeriod}>
        <h3>{monthFormat.format(new Date(month + "-01T00:00:00Z"))}</h3>
        <ol className={styles.timelineRows}>
          {milestones.map(({ node }) => {
            const completedOn =
              node.status === "done" ? plan.edits[node.id]?.completedOn : undefined;
            return (
              <li key={node.id}>
                <button
                  type="button"
                  aria-haspopup="dialog"
                  onClick={() => onOpen(node.id)}
                >
                  <span className={styles.timelineName}>
                    <strong>{title(node, plan.config)}</strong>
                    <span>
                      <time dateTime={node.start}>{date(node.start)}</time>
                      {node.start !== node.end && (
                        <>
                          {" "}
                          – <time dateTime={node.end}>{date(node.end)}</time>
                        </>
                      )}
                    </span>
                    {completedOn && (
                      <span>
                        {t("completedOn")} ·{" "}
                        <time dateTime={completedOn}>{date(completedOn)}</time>
                      </span>
                    )}
                  </span>
                  <span className={styles.timelineStatus}>
                    <StatusLabel status={node.status} copy={copy} />
                    <small data-locked={node.locked || undefined}>
                      {t(node.locked ? "locked" : "approximate")}
                    </small>
                    {node.conflicts.length > 0 && (
                      <small className={styles.error}>{t("conflict")}</small>
                    )}
                  </span>
                  <ArrowUpRight size={16} aria-hidden="true" />
                </button>
              </li>
            );
          })}
        </ol>
      </div>
    ));
  }

  return (
    <section className={styles.timeline} aria-label={t("timeline")}>
      <div className={styles.toolbar}>
        <ScenarioSelect copy={copy} value={plan.scenario} change={onScenario} />
        <div className={styles.taskCount}>
          <span>{t("today")}</span>
          <time dateTime={today}>{date(today)}</time>
        </div>
        {groups.history.length > 0 && (
          <ActionButton
            className={styles.historyJump}
            size="sm"
            onClick={() => {
              const disclosure = history.current?.querySelector("details");
              if (!disclosure) return;
              disclosure.open = true;
              disclosure.scrollIntoView({ block: "start" });
              disclosure.querySelector("summary")?.focus({ preventScroll: true });
            }}
          >
            <History size={16} aria-hidden="true" /> {t("viewHistory")}
          </ActionButton>
        )}
      </div>
      <div className={styles.timelineGroups}>
        <EligibilityNotice {...{ data, plan, copy }} />
        <GraduationDates {...{ data, plan, copy }} />
        {(["late", "ongoing", "upcoming"] as const).map(
          (group) =>
            groups[group].length > 0 && (
              <section className={styles.timelineGroup} key={group} data-period={group}>
                <h2>
                  {t(group)} <span>{groups[group].length}</span>
                </h2>
                {periods(groups[group])}
              </section>
            )
        )}
        {unscheduled.length > 0 && (
          <Accordion
            title={t("unscheduled") + " (" + unscheduled.length + ")"}
            variant="inline"
          >
            <ol className={styles.timelineRows}>
              {unscheduled.map((node) => (
                <li key={node.id}>
                  <button
                    type="button"
                    aria-haspopup="dialog"
                    onClick={() => onOpen(node.id)}
                  >
                    <span className={styles.timelineName}>
                      <strong>{title(node, plan.config)}</strong>
                    </span>
                    <StatusLabel status={node.status} copy={copy} />
                    <ArrowUpRight size={16} aria-hidden="true" />
                  </button>
                </li>
              ))}
            </ol>
          </Accordion>
        )}
        {groups.history.length > 0 && (
          <div ref={history}>
            <Accordion
              title={t("history") + " (" + groups.history.length + ")"}
              variant="inline"
            >
              {periods(groups.history, true)}
            </Accordion>
          </div>
        )}
      </div>
    </section>
  );
}
