import { TextAreaField } from "@/components/ui/text-field";
import { useEffect, useRef, useState } from "react";
import { ArrowUpRight, Check, LockKeyhole, X, Zap } from "lucide-react";
import { ActionButton } from "@/components/ui/action-button";
import type { Copy } from "../lib/copy-adapter";
import {
  buildRoadmap,
  duration,
  isDate,
  type Edit,
  type Plan,
  type RoadNode,
} from "../plan";
import { DatePicker } from "@/components/ui/date-picker";
import { Field } from "./academic-form";
import { type RoadmapData, StatusLabel } from "./roadmap";
import styles from "../planner.module.css";

export function MilestoneDetail({
  node,
  plan,
  data,
  copy,
  today,
  onClose,
  onOpen,
  onEdit,
  onSetup,
}: {
  node: RoadNode;
  plan: Plan;
  data: RoadmapData;
  copy: Copy;
  today: string;
  onClose: () => void;
  onOpen: (id: string) => void;
  onEdit: (id: string, edit: Edit) => boolean;
  onSetup: () => void;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const element = dialog.current;
    if (element && !element.open) element.showModal();
    return () => element?.close();
  }, []);
  return (
    <dialog
      ref={dialog}
      className={styles.detail}
      aria-labelledby="planner-node-title"
      onCancel={(event) => {
        event.preventDefault();
        onClose();
      }}
      onClick={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
    >
      <DetailContent
        key={node.id}
        {...{ node, plan, data, copy, today, onClose, onOpen, onEdit, onSetup }}
      />
    </dialog>
  );
}

function DetailContent({
  node,
  plan,
  data,
  copy,
  today,
  onClose,
  onOpen,
  onEdit,
  onSetup,
}: {
  node: RoadNode;
  plan: Plan;
  data: RoadmapData;
  copy: Copy;
  today: string;
  onClose: () => void;
  onOpen: (id: string) => void;
  onEdit: (id: string, edit: Edit) => boolean;
  onSetup: () => void;
}) {
  const { t, title, description, date, days, unit, year } = copy;
  const old = plan.edits[node.id] ?? {};
  const [start, setStart] = useState(node.start ?? "");
  const [end, setEnd] = useState(node.end ?? "");
  const [notes, setNotes] = useState(old.notes ?? "");
  const [feedback, setFeedback] = useState<"dateError" | "saved" | "storageError" | null>(
    null
  );
  const heading = useRef<HTMLHeadingElement>(null);
  useEffect(() => {
    heading.current?.focus();
  }, []);
  const incoming = data.edges.filter(
    ({ target, source }) =>
      target === node.id && !["start", "semester"].includes(data.byId.get(source)!.type)
  );
  const outgoing = data.edges.filter(({ source }) => source === node.id);
  const links = (ids: string[]) => (
    <ul className={styles.links}>
      {ids.map((id) => {
        const next = data.byId.get(id);
        return next ? (
          <li key={id}>
            <button type="button" onClick={() => onOpen(id)}>
              {title(next, plan.config)} <ArrowUpRight size={14} aria-hidden="true" />
            </button>
          </li>
        ) : null;
      })}
    </ul>
  );

  function save(edit: Edit) {
    setFeedback(onEdit(node.id, edit) ? "saved" : "storageError");
  }

  return (
    <div className={styles.detailContent}>
      <div className={styles.detailTop}>
        <span className={styles.eyebrow}>{t("details")}</span>
        <ActionButton iconOnly aria-label={t("close")} onClick={onClose}>
          <X />
        </ActionButton>
      </div>
      <h2 tabIndex={-1} ref={heading} id="planner-node-title">
        {title(node, plan.config)}
      </h2>
      {node.type !== "start" && node.type !== "semester" && (
        <StatusLabel status={node.status} copy={copy} />
      )}
      {description(node) && <p>{description(node)}</p>}
      <dl className={styles.detailFacts}>
        <div>
          <dt>{t("semester")}</dt>
          <dd>{node.semester}</dd>
        </div>
        {node.type === "start" && (
          <>
            <div>
              <dt>{t("completed")}</dt>
              <dd>
                {plan.config.completed}/{plan.config.total} {unit}
              </dd>
            </div>
            <div>
              <dt>{t("remaining")}</dt>
              <dd>
                {plan.config.total - plan.config.completed} {unit}
              </dd>
            </div>
          </>
        )}
        {node.term && (
          <div>
            <dt>{t("academicYear")}</dt>
            <dd>{year(node.term.year)}</dd>
          </div>
        )}
        {node.term && (
          <div>
            <dt>{t("scenario")}</dt>
            <dd>
              {node.term.credits}/{node.term.limit} {unit}
            </dd>
          </div>
        )}
        {node.start && node.end && (
          <div>
            <dt>{node.locked ? t("locked") : t("approximate")}</dt>
            <dd>
              {date(node.start)} – {date(node.end)} ·{" "}
              {days(duration(node.start, node.end))}
            </dd>
          </div>
        )}
        {old.completedOn && (
          <div>
            <dt>{t("completedOn")}</dt>
            <dd>{date(old.completedOn)}</dd>
          </div>
        )}
      </dl>
      {node.id === "minimum" && (
        <p className={styles.notice}>
          {t("required")} {plan.config.minimum} {unit} · {t("completed")}{" "}
          {plan.config.completed} · {t("remaining")}{" "}
          {Math.max(0, (plan.config.minimum ?? 0) - plan.config.completed)}
        </p>
      )}
      {node.id === "credits" && (
        <p className={styles.notice}>
          {plan.config.completed}/{plan.config.total} {unit}
        </p>
      )}
      {node.status === "confirm" && node.id !== "pathway" && (
        <p className={styles.notice}>{t("confirmHelp")}</p>
      )}
      {node.id === "registration" &&
        plan.config.minimum === null &&
        node.status !== "confirm" && <p className={styles.notice}>{t("confirmHelp")}</p>}
      {node.blockers.length > 0 && (
        <section className={styles.warning}>
          <h3>
            <LockKeyhole size={15} aria-hidden="true" /> {t("blocks")}
          </h3>
          {node.inconsistent && <p>{t("inconsistent")}</p>}
          {links(node.blockers)}
        </section>
      )}
      {node.conflicts.length > 0 && (
        <section className={styles.warning}>
          <h3>{t("conflict")}</h3>
          <p>{t("conflictHelp")}</p>
          {links(node.conflicts)}
        </section>
      )}
      {node.actionable && (
        <form
          className={styles.detailForm}
          noValidate
          onSubmit={(event) => {
            event.preventDefault();
            if (!isDate(start) || !isDate(end) || end < start) {
              setFeedback("dateError");
              return;
            }
            const dateChanged = node.locked || node.start !== start || node.end !== end;
            save({
              ...old,
              start: dateChanged ? start : undefined,
              end: dateChanged ? end : undefined,
              notes,
            });
          }}
        >
          <div className={styles.actions}>
            {old.status !== "started" && old.status !== "done" && (
              <ActionButton
                onClick={() =>
                  save({ ...old, status: "started", completedOn: undefined })
                }
              >
                <Zap />
                {t("markStarted")}
              </ActionButton>
            )}
            {old.status !== "done" && (
              <ActionButton
                variant="primary"
                onClick={() =>
                  save({
                    ...old,
                    start: node.start,
                    end: node.end,
                    status: "done",
                    completedOn: today,
                  })
                }
              >
                <Check />
                {t("markDone")}
              </ActionButton>
            )}
            {old.status && old.status !== "idle" && (
              <ActionButton
                variant="ghost"
                onClick={() => save({ ...old, status: "idle", completedOn: undefined })}
              >
                {t("reset")}
              </ActionButton>
            )}
          </div>
          <div className={styles.fields}>
            <DatePicker
              label={t("startDate")}
              locale={copy.locale}
              value={start}
              min="1900-01-01"
              max="2500-12-31"
              onChange={setStart}
            />
            <DatePicker
              label={t("endDate")}
              locale={copy.locale}
              value={end}
              min={isDate(start) ? start : "1900-01-01"}
              max="2500-12-31"
              onChange={setEnd}
            />
          </div>
          <Field label={t("notes")}>
            <TextAreaField
              rows={3}
              maxLength={2000}
              value={notes}
              onChange={(event) => setNotes(event.target.value)}
              standalone
            />
          </Field>
          <div className={styles.actions}>
            <ActionButton type="submit">{t("save")}</ActionButton>
            {node.locked && (
              <ActionButton
                variant="ghost"
                onClick={() => {
                  const updated = { ...old, start: undefined, end: undefined, notes };
                  const result = onEdit(node.id, updated);
                  const recalculated = buildWithoutLocks(plan, node.id, updated, today);
                  setStart(recalculated?.start ?? "");
                  setEnd(recalculated?.end ?? "");
                  setFeedback(result ? "saved" : "storageError");
                }}
              >
                {t("estimateDates")}
              </ActionButton>
            )}
          </div>
          {feedback && (
            <p
              className={feedback === "saved" ? styles.notice : styles.error}
              role={feedback === "dateError" ? "alert" : "status"}
            >
              {t(feedback)}
            </p>
          )}
        </form>
      )}
      {["pathway", "credits", "minimum"].includes(node.id) && (
        <ActionButton onClick={onSetup}>
          {t("settings")} <ArrowUpRight />
        </ActionButton>
      )}
      {incoming.length > 0 && (
        <section>
          <h3>{t("prerequisites")}</h3>
          {(["required", "suggested", "parallel"] as const).map((kind) => {
            const items = incoming.filter((edge) => edge.kind === kind);
            return (
              items.length > 0 && (
                <div key={kind}>
                  <small>{t(kind)}</small>
                  {links(items.map(({ source }) => source))}
                </div>
              )
            );
          })}
        </section>
      )}
      {outgoing.length > 0 && (
        <section>
          <h3>{t(node.status === "blocked" ? "affected" : "related")}</h3>
          {links(outgoing.map(({ target }) => target))}
        </section>
      )}
    </div>
  );
}

function buildWithoutLocks(plan: Plan, id: string, edit: Edit, today: string) {
  return buildRoadmap({ ...plan, edits: { ...plan.edits, [id]: edit } }, today)?.byId.get(
    id
  );
}
