import {
  ArrowDown,
  ArrowRight,
  ArrowUpRight,
  CalendarDays,
  Clock,
  GraduationCap,
  Route,
} from "lucide-react";
import { ActionButton } from "@/components/ui/action-button";
import type { Copy } from "../lib/copy-adapter";
import { calculate, duration, type Plan, type Scenario } from "../plan";
import { ScenarioSelect, StatusLabel, type RoadmapData } from "./roadmap";
import styles from "../planner.module.css";

export function Preview({ copy }: { copy: Copy }) {
  const { t } = copy;
  return (
    <div className={styles.preview} role="img" aria-label={t("pathPreview")}>
      <div className={styles.previewPath} aria-hidden="true">
        <svg viewBox="0 0 320 190" preserveAspectRatio="none">
          <path d="M160 33V65H76V83M160 65H244V83M76 123V144H160V157M244 123V144H160" />
        </svg>
        <div>
          <span className={styles.previewStart}>
            <Route size={17} />
            {t("start")}
          </span>
        </div>
        <div>
          <span className={styles.previewCredits}>{t("remaining")}</span>
          <span className={styles.previewThesis}>{t("preparationPreview")}</span>
        </div>
        <div>
          <span className={styles.previewEnd}>
            <GraduationCap size={19} />
            {t("credits")}
          </span>
        </div>
      </div>
    </div>
  );
}

export function Overview({
  plan,
  data,
  copy,
  onOpen,
  onScenario,
}: {
  plan: Plan;
  data: RoadmapData;
  copy: Copy;
  onOpen: (id: string) => void;
  onScenario: (scenario: Scenario) => void;
}) {
  const { t, title, unit, year } = copy;
  const scenarios = {
    fast: calculate(plan.config, "fast"),
    light: calculate(plan.config, "light"),
  };
  const selected = scenarios[plan.scenario];
  const next = data.next ?? data.blocked;
  const scale = plan.config.limit;
  return (
    <>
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
        <article className={styles.next}>
          <div className={styles.cardLabel}>
            <ArrowDown size={16} aria-hidden="true" /> {t("next")}
          </div>
          <strong className={styles.mediumMetric}>
            {next ? title(next, plan.config) : t("allTasks")}
          </strong>
          {!data.next && data.blocked && <StatusLabel status="blocked" copy={copy} />}
          {next && (
            <ActionButton onClick={() => onOpen(next.id)}>
              {t("details")} <ArrowUpRight />
            </ActionButton>
          )}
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
                key={scenario}
              >
                <button
                  type="button"
                  aria-pressed={active}
                  onClick={() => onScenario(scenario)}
                  className={styles.scenarioButton}
                >
                  {t(scenario)} <ArrowRight size={17} aria-hidden="true" />
                </button>
                {result.terms.length ? (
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
  const { t, title, date, days } = copy;
  const dated = data.nodes
    .filter((node) => node.start && node.end)
    .sort((a, b) => a.start!.localeCompare(b.start!));
  const past = dated.filter((node) => node.start! < today);
  const current = dated.filter((node) => node.start === today);
  const future = dated.filter((node) => node.start! > today);
  const defense = data.byId.get("defense");
  const defenseTarget = defense ? plan.config.defenseTarget : "";
  function rows(list: typeof dated) {
    return list.map((node) => (
      <li key={node.id}>
        <button type="button" aria-haspopup="dialog" onClick={() => onOpen(node.id)}>
          <span className={styles.timelineDate}>
            <CalendarDays size={17} aria-hidden="true" />{" "}
            <time dateTime={node.start}>{date(node.start!)}</time>
          </span>
          <span className={styles.timelineName}>
            <strong>{title(node, plan.config)}</strong>
            <span>
              {date(node.start!)} – {date(node.end!)} ·{" "}
              {days(duration(node.start!, node.end!))}
            </span>
          </span>
          <span className={styles.timelineStatus}>
            <StatusLabel status={node.status} copy={copy} />
            {node.actionable &&
              node.end! < today &&
              !["overdue", "done"].includes(node.status) && (
                <small>{copy.status("overdue")}</small>
              )}
            {node.locked && <small>{t("locked")}</small>}
            {node.conflicts.length > 0 && (
              <small className={styles.error}>{t("conflict")}</small>
            )}
          </span>
          <ArrowUpRight size={16} aria-hidden="true" />
        </button>
      </li>
    ));
  }
  return (
    <section className={styles.timeline} aria-label={t("timeline")}>
      <div className={styles.toolbar}>
        <ScenarioSelect copy={copy} value={plan.scenario} change={onScenario} />
        {defenseTarget && (
          <div className={styles.taskCount}>
            <span>{t("defenseTarget")}</span>
            <strong>{date(defenseTarget)}</strong>
          </div>
        )}
        {defenseTarget && defense?.start && defense.start > defenseTarget && (
          <span className={styles.error}>{t("targetMiss")}</span>
        )}
      </div>
      <ol className={styles.timelineRows}>
        {rows(past)}
        <li className={styles.today}>
          <Clock size={16} aria-hidden="true" />
          {t("today")} · <time dateTime={today}>{date(today)}</time>
        </li>
        {rows(current)}
        {future.length > 0 && <li className={styles.upcoming}>{t("upcoming")}</li>}
        {rows(future)}
      </ol>
    </section>
  );
}
