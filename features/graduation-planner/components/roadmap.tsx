import { useLayoutEffect, useMemo, useRef, useState } from "react";
import {
  ArrowDown,
  ArrowUpRight,
  Check,
  ChevronDown,
  Circle,
  CircleHelp,
  Clock,
  List,
  LockKeyhole,
  Maximize,
  Minimize,
  Route,
  SlidersHorizontal,
  Timer,
  Zap,
} from "lucide-react";
import { ActionButton } from "@/components/ui/action-button";
import { Checkbox } from "@/components/ui/checkbox";
import { ModalDialog } from "@/components/ui/modal-dialog";
import type { Copy } from "../lib/copy-adapter";
import {
  type buildRoadmap,
  type Plan,
  type RoadNode,
  type Scenario,
  type Status,
} from "../plan";
import { type Box, routeEdges } from "../roadmap-layout";
import { CustomSelect } from "@/components/ui/custom-select";
import styles from "../planner.module.css";

export type RoadmapData = NonNullable<ReturnType<typeof buildRoadmap>>;
const statusIcons = {
  idle: Circle,
  planned: Clock,
  started: Zap,
  done: Check,
  blocked: LockKeyhole,
  overdue: Timer,
  confirm: CircleHelp,
};

export function StatusLabel({ status, copy }: { status: Status; copy: Copy }) {
  const Icon = statusIcons[status];
  return (
    <span className={styles.status} data-status={status}>
      <Icon size={14} aria-hidden="true" />
      {copy.status(status)}
    </span>
  );
}

export function ScenarioSelect({
  copy,
  value,
  change,
}: {
  copy: Copy;
  value: Scenario;
  change: (value: Scenario) => void;
}) {
  return (
    <CustomSelect
      layout="stacked"
      label={copy.t("scenario")}
      value={value}
      options={[
        { value: "fast", label: copy.t("fast") },
        { value: "light", label: copy.t("light") },
      ]}
      onChange={(value) => change(value as Scenario)}
    />
  );
}

export function EligibilityNotice({
  data,
  plan,
  copy,
}: {
  data: RoadmapData;
  plan: Plan;
  copy: Copy;
}) {
  const { t, date } = copy;
  const mode = plan.config.eligibilityMode;
  if (mode === "confirmed" && data.byId.get("eligibility")?.status === "done")
    return null;
  return (
    <div className={styles.notice}>
      <strong>
        {t(
          mode === "unconfirmed"
            ? "rulesUnconfirmed"
            : mode === "simulation"
              ? "rulesSimulation"
              : "eligibilityRules"
        )}
      </strong>
      <p>
        {t(
          mode === "unconfirmed"
            ? "unconfirmedHelp"
            : mode === "simulation"
              ? "simulationHelp"
              : "waitingEligibility"
        )}
      </p>
      {data.eligibilityDate && (
        <p>
          {t("eligibleFrom")} ·{" "}
          <time dateTime={data.eligibilityDate}>{date(data.eligibilityDate)}</time>
        </p>
      )}
    </div>
  );
}

export function Roadmap({
  data,
  plan,
  copy,
  selected,
  onOpen,
  onScenario,
}: {
  data: RoadmapData;
  plan: Plan;
  copy: Copy;
  selected?: string;
  onOpen: (id: string) => void;
  onScenario: (scenario: Scenario) => void;
}) {
  const { t, title, unit, year } = copy;
  const [collapsed, setCollapsed] = useState<Set<number>>(new Set());
  const [incomplete, setIncomplete] = useState(false);
  const [filtersOpen, setFiltersOpen] = useState(false);
  const [list, setList] = useState(
    () => typeof window !== "undefined" && window.matchMedia("(max-width: 720px)").matches
  );
  const [full, setFull] = useState(false);
  const [lines, setLines] = useState<ReturnType<typeof routeEdges>>([]);
  const outer = useRef<HTMLElement>(null);
  const graph = useRef<HTMLDivElement>(null);
  const live = useMemo(
    () =>
      data.layers.map(({ semester, rows }) => ({
        semester,
        rows: rows
          .map((row) =>
            row.filter((node) => {
              if (node.type === "semester" || node.type === "start") return true;
              return (
                (semester === "unscheduled" || !collapsed.has(node.semester)) &&
                (!incomplete || node.status !== "done" || node.id === selected)
              );
            })
          )
          .filter((row) => row.length > 0),
      })),
    [collapsed, data.layers, incomplete, selected]
  );

  useLayoutEffect(() => {
    const canvas = graph.current;
    if (!canvas || list) return;
    const nodes = Array.from(canvas.querySelectorAll<HTMLElement>("[data-node]"));
    const measure = () => {
      const frame = canvas.getBoundingClientRect();
      const boxes = new Map<string, Box>(
        nodes.map((node) => {
          const rect = node.getBoundingClientRect();
          return [
            node.dataset.node!,
            {
              top: Math.round(rect.top - frame.top),
              bottom: Math.round(rect.bottom - frame.top),
              left: Math.round(rect.left - frame.left),
              right: Math.round(rect.right - frame.left),
            },
          ];
        })
      );
      setLines(routeEdges(boxes, Math.round(frame.width), data.edges));
    };
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(canvas);
    for (const node of nodes) observer.observe(node);
    return () => observer.disconnect();
  }, [live, list, data.edges]);

  useLayoutEffect(() => {
    const update = () => setFull(document.fullscreenElement === outer.current);
    document.addEventListener("fullscreenchange", update);
    return () => document.removeEventListener("fullscreenchange", update);
  }, []);

  const allClosed = data.layers.every(
    ({ semester }) => typeof semester !== "number" || collapsed.has(semester)
  );
  const connected = new Set(
    selected
      ? data.edges.flatMap(({ source, target }) =>
          source === selected ? [target] : target === selected ? [source] : []
        )
      : []
  );

  function jump(node: RoadNode | undefined, open = false) {
    if (!node) return;
    setCollapsed(
      (previous) =>
        new Set([...previous].filter((semester) => semester !== node.semester))
    );
    if (node.status === "done") setIncomplete(false);
    if (open) onOpen(node.id);
    requestAnimationFrame(() => {
      const button = graph.current?.querySelector<HTMLButtonElement>(
        `[data-node="${node.id}"] button`
      );
      button?.scrollIntoView({ block: "center" });
      if (!open) button?.focus({ preventScroll: true });
    });
  }

  function nodeButton(node: RoadNode) {
    const heading = node.type === "semester" || node.type === "start";
    const outgoing = data.edges.filter(({ source }) => source === node.id);
    const incoming = data.edges.filter(({ target }) => target === node.id);
    return (
      <div
        key={node.id}
        data-node={node.id}
        data-type={node.type}
        className={styles.nodeSlot}
      >
        <button
          type="button"
          data-status={node.status}
          data-related={connected.has(node.id) || undefined}
          aria-haspopup="dialog"
          aria-current={selected === node.id ? "true" : undefined}
          onClick={() => onOpen(node.id)}
          className={styles.node}
        >
          <span className={styles.nodeTitle}>
            {title(node, plan.config)} <ArrowUpRight size={15} aria-hidden="true" />
          </span>
          {node.type === "start" && (
            <span>
              {t("semester")} {node.semester} · {plan.config.completed}/
              {plan.config.total} {unit} · {t("remaining")}{" "}
              {plan.config.total - plan.config.completed}
            </span>
          )}
          {node.term && (
            <span>
              {t(node.term.term === 1 ? "termOne" : "termTwo")} · {year(node.term.year)} ·{" "}
              {node.term.credits}/{node.term.limit} {unit}
            </span>
          )}
          {!heading && <StatusLabel status={node.status} copy={copy} />}
          {node.optional && <small>{t("optionalPrep")}</small>}
          {node.id === "eligibility" &&
            plan.config.eligibilityMode !== "unconfirmed" &&
            plan.config.minimum !== null && (
              <span>
                {plan.config.completed}/{plan.config.minimum} {unit}
              </span>
            )}
          {node.conflicts.length > 0 && <small>{t("conflict")}</small>}
          {node.inconsistent && <small>{t("inconsistent")}</small>}
        </button>
        {list && !heading && (
          <div className={styles.listLinks}>
            {incoming.length > 0 && (
              <p>
                {t("prerequisites")}:{" "}
                {incoming
                  .map(
                    (edge) =>
                      title(data.byId.get(edge.source)!, plan.config) +
                      " (" +
                      t(edge.kind) +
                      ")"
                  )
                  .join(" · ")}
              </p>
            )}
            {outgoing.length > 0 && (
              <p>
                {t("related")}:{" "}
                {outgoing
                  .map((edge) => title(data.byId.get(edge.target)!, plan.config))
                  .join(" · ")}
              </p>
            )}
          </div>
        )}
      </div>
    );
  }

  const current = data.byId.get("semester-" + plan.config.semester);
  const next =
    data.next ?? (plan.config.completed === plan.config.total ? data.blocked : undefined);
  return (
    <section ref={outer} className={styles.roadmap} aria-label={t("roadmap")}>
      <div className={styles.toolbar}>
        <ScenarioSelect copy={copy} value={plan.scenario} change={onScenario} />
        <div className={styles.taskCount}>
          <span>{t("tasks")}</span>
          <strong>
            {data.tasks.done}/{data.tasks.total}
          </strong>
        </div>
        <div className={styles.toolbarActions}>
          <ActionButton
            size="sm"
            variant={next ? "secondary" : "primary"}
            onClick={() => jump(current)}
          >
            <ArrowDown />
            {t("current")}
          </ActionButton>
          {next && (
            <ActionButton size="sm" variant="primary" onClick={() => jump(next, true)}>
              {t("jumpNext")}
            </ActionButton>
          )}
          <ActionButton size="sm" onClick={() => setList(!list)}>
            {list ? <Route /> : <List />}
            {t(list ? "graph" : "list")}
          </ActionButton>
          {typeof document !== "undefined" && document.fullscreenEnabled && (
            <ActionButton
              size="sm"
              iconOnly
              aria-label={t(full ? "exitFullscreen" : "fullscreen")}
              onClick={() => {
                void (
                  full ? document.exitFullscreen() : outer.current?.requestFullscreen()
                )?.catch(() => {});
              }}
            >
              {full ? <Minimize /> : <Maximize />}
            </ActionButton>
          )}
          <ActionButton
            size="sm"
            active={incomplete}
            aria-haspopup="dialog"
            onClick={() => setFiltersOpen(true)}
          >
            <SlidersHorizontal size={16} aria-hidden="true" />
            {t("roadmapFilters")}
          </ActionButton>
        </div>
      </div>
      <ModalDialog
        open={filtersOpen}
        onClose={() => setFiltersOpen(false)}
        title={t("roadmapOptions")}
        maxWidth={400}
        footer={
          <ActionButton variant="primary" onClick={() => setFiltersOpen(false)}>
            {t("filtersDone")}
          </ActionButton>
        }
      >
        <label className={styles.check}>
          <Checkbox
            checked={incomplete}
            onChange={(event) => setIncomplete(event.currentTarget.checked)}
          />
          {t("incomplete")}
        </label>
        <div className={styles.actions}>
          <ActionButton
            size="sm"
            onClick={() =>
              setCollapsed(
                allClosed
                  ? new Set()
                  : new Set(
                      data.layers.flatMap(({ semester }) =>
                        typeof semester === "number" ? [semester] : []
                      )
                    )
              )
            }
          >
            {t(allClosed ? "expand" : "collapse")}
          </ActionButton>
        </div>
      </ModalDialog>
      <div className={styles.roadmapNotice}>
        <EligibilityNotice {...{ data, plan, copy }} />
      </div>
      {!list && (
        <div className={styles.legend}>
          <span>
            <i />
            {t("required")}
          </span>
          <span>
            <i />
            {t("suggested")}
          </span>
          <span>
            <i />
            {t("parallel")}
          </span>
        </div>
      )}
      <div ref={graph} className={list ? styles.graphList : styles.graph}>
        {!list && (
          <svg className={styles.connectors} aria-hidden="true">
            {lines.map(({ source, target, kind, path }, index) => (
              <path
                key={source + target + index}
                d={path}
                data-kind={kind}
                data-highlight={source === selected || target === selected || undefined}
              />
            ))}
          </svg>
        )}
        {live.map(({ semester, rows }) => (
          <section
            key={semester ?? "start"}
            aria-label={
              semester === "unscheduled"
                ? t("unscheduled")
                : semester
                  ? t("semester") + " " + semester
                  : t("start")
            }
            className={styles.semester}
          >
            {semester === "unscheduled" && (
              <h2 className={styles.unscheduledHeading}>{t("unscheduled")}</h2>
            )}
            {typeof semester === "number" && (
              <div className={styles.groupHeading}>
                <button
                  type="button"
                  aria-expanded={!collapsed.has(semester)}
                  onClick={() =>
                    setCollapsed((previous) => {
                      const next = new Set(previous);
                      if (next.has(semester)) next.delete(semester);
                      else next.add(semester);
                      return next;
                    })
                  }
                >
                  <ChevronDown size={15} aria-hidden="true" />
                  {t("semester")} {semester}
                </button>
              </div>
            )}
            {list ? (
              <ol className={styles.structuredList}>
                {rows.flat().map((node) => (
                  <li key={node.id}>{nodeButton(node)}</li>
                ))}
              </ol>
            ) : (
              rows.map((row, index) => (
                <div key={index} className={styles.graphRow} data-count={row.length}>
                  {row.map(nodeButton)}
                </div>
              ))
            )}
          </section>
        ))}
      </div>
    </section>
  );
}
