import { TextAreaField } from "@/components/ui/text-field";
import { useId, useLayoutEffect, useRef, useState } from "react";
import { ArrowUpRight, Check, LockKeyhole, Zap } from "lucide-react";
import { ActionButton } from "@/components/ui/action-button";
import { Snackbar } from "@/components/ui/snackbar";
import { useSnackbar } from "@/hooks/use-snackbar";
import { ModalDialog } from "@/components/ui/modal-dialog";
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
import { EligibilityNotice, type RoadmapData, StatusLabel } from "./roadmap";
import styles from "../planner.module.css";

export type MilestoneDraft = {
  start?: string;
  end?: string;
  notes?: string;
  useEstimate?: boolean;
};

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
  draft,
  onDraft,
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
  draft?: MilestoneDraft;
  onDraft: (draft?: MilestoneDraft) => void;
}) {
  const formId = useId();
  const { snackbar, showSnackbar, dismissSnackbar } = useSnackbar();
  function openRelated(id: string) {
    dismissSnackbar();
    onOpen(id);
  }
  return (
    <ModalDialog
      open
      onClose={onClose}
      maxWidth={560}
      className={styles.milestoneDialog}
      bodyClassName={styles.milestoneBody}
      title={copy.title(node, plan.config)}
      footer={
        node.actionable && (
          <div className={styles.milestoneActions}>
            <Snackbar inline snackbar={snackbar} onDismiss={dismissSnackbar} />
            <ActionButton form={formId} type="submit" variant="primary" disabled={!draft}>
              {copy.t("saveDatesNotes")}
            </ActionButton>
          </div>
        )
      }
    >
      <DetailContent
        key={node.id}
        {...{
          node,
          plan,
          data,
          copy,
          today,
          onEdit,
          onSetup,
          draft,
          onDraft,
          formId,
          showSnackbar,
        }}
        onOpen={openRelated}
      />
    </ModalDialog>
  );
}

function DetailContent({
  node,
  plan,
  data,
  copy,
  today,
  onOpen,
  onEdit,
  onSetup,
  draft,
  onDraft,
  formId,
  showSnackbar,
}: {
  node: RoadNode;
  plan: Plan;
  data: RoadmapData;
  copy: Copy;
  today: string;
  onOpen: (id: string) => void;
  onEdit: (id: string, edit: Edit) => boolean;
  onSetup: () => void;
  draft?: MilestoneDraft;
  onDraft: (draft?: MilestoneDraft) => void;
  formId: string;
  showSnackbar: ReturnType<typeof useSnackbar>["showSnackbar"];
}) {
  const { t, title, description, date, days, unit, year } = copy;
  const old = plan.edits[node.id] ?? {};
  const estimate = draft?.useEstimate
    ? buildRoadmap(
        {
          ...plan,
          edits: {
            ...plan.edits,
            [node.id]: { ...old, start: undefined, end: undefined },
          },
        },
        today
      )?.byId.get(node.id)
    : node;
  const start = draft?.start ?? estimate?.start ?? "";
  const end = draft?.end ?? estimate?.end ?? "";
  const notes = draft?.notes ?? old.notes ?? "";
  const [invalidDates, setInvalidDates] = useState(false);
  const content = useRef<HTMLDivElement>(null);
  const dates = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    const element = content.current;
    if (!element?.closest("dialog[open]")) return;
    element.parentElement?.scrollTo(0, 0);
    element.focus({ preventScroll: true });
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

  function save(edit: Edit, status = false) {
    if (!onEdit(node.id, edit)) {
      showSnackbar(t("saveError"), "error");
      return;
    }
    if (!status) onDraft(undefined);
    showSnackbar(t(status ? "statusSaved" : "saved"), "success");
  }

  function changeDate(field: "start" | "end", value: string) {
    const next = { ...draft };
    const original = field === "start" ? estimate?.start : estimate?.end;
    if (value === (original ?? "")) delete next[field];
    else next[field] = value;
    onDraft(Object.keys(next).length ? next : undefined);
    setInvalidDates(false);
  }

  return (
    <div
      className={styles.detailContent}
      ref={content}
      tabIndex={-1}
      aria-label={title(node, plan.config)}
    >
      <div className={styles.detailTop}>
        {node.type !== "start" && node.type !== "semester" && (
          <StatusLabel status={node.status} copy={copy} />
        )}
      </div>
      {node.actionable && (
        <section className={styles.detailSection} aria-label={t("status")}>
          <div className={styles.actions}>
            {node.canStart && old.status !== "started" && old.status !== "done" && (
              <ActionButton
                onClick={() =>
                  save({ ...old, status: "started", completedOn: undefined }, true)
                }
              >
                <Zap /> {t("markStarted")}
              </ActionButton>
            )}
            {node.canStart && old.status !== "done" && (
              <ActionButton
                variant="primary"
                onClick={() => save({ ...old, status: "done", completedOn: today }, true)}
              >
                <Check /> {t("markDone")}
              </ActionButton>
            )}
            {old.status && old.status !== "idle" && (
              <ActionButton
                variant="ghost"
                onClick={() =>
                  save({ ...old, status: "idle", completedOn: undefined }, true)
                }
              >
                {t("reset")}
              </ActionButton>
            )}
          </div>
          <p className={styles.detailHint}>
            {t(
              node.canStart || old.status === "done" ? "statusHelp" : "milestoneWaiting"
            )}
          </p>
        </section>
      )}
      {description(node) && <p>{description(node)}</p>}
      {node.optional && <p className={styles.notice}>{t("optionalPrepHelp")}</p>}
      {node.id === "eligibility" && (
        <>
          <EligibilityNotice {...{ data, plan, copy }} />
          {plan.config.eligibilityMode !== "unconfirmed" && (
            <dl className={styles.detailFacts}>
              {plan.config.earliestSemester !== null && (
                <div>
                  <dt>{t("earliestSemester")}</dt>
                  <dd>
                    {t("semester")} {plan.config.earliestSemester}
                  </dd>
                </div>
              )}
              {plan.config.minimum !== null && (
                <div>
                  <dt>{t("minimum")}</dt>
                  <dd>
                    {plan.config.completed}/{plan.config.minimum} {unit}
                  </dd>
                </div>
              )}
            </dl>
          )}
        </>
      )}
      {node.id === "credits" && (
        <p className={styles.notice}>
          {plan.config.completed}/{plan.config.total} {unit}
        </p>
      )}
      {node.status === "confirm" &&
        !["pathway", "eligibility", "custom-setup"].includes(node.id) && (
          <p className={styles.notice}>{t("confirmHelp")}</p>
        )}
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
          <p>{t("projectionBlocked")}</p>
          {links(node.conflicts)}
        </section>
      )}
      {["pathway", "credits", "eligibility", "custom-setup"].includes(node.id) && (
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
      <dl className={styles.detailFacts}>
        <div>
          <dt>{t("semester")}</dt>
          <dd>
            {node.start || node.type === "start" || node.type === "semester"
              ? node.semester
              : t("unscheduled")}
          </dd>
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
      {node.actionable && (
        <form
          id={formId}
          className={styles.detailForm}
          noValidate
          onSubmit={(event) => {
            event.preventDefault();
            if (!draft) return;
            const manualDates = draft.start !== undefined || draft.end !== undefined;
            if (manualDates && (!isDate(start) || !isDate(end) || end < start)) {
              setInvalidDates(true);
              requestAnimationFrame(() =>
                dates.current
                  ?.querySelector<HTMLInputElement>('input[aria-invalid="true"]')
                  ?.focus()
              );
              return;
            }
            save({
              ...old,
              start: manualDates ? start : draft.useEstimate ? undefined : old.start,
              end: manualDates ? end : draft.useEstimate ? undefined : old.end,
              notes,
            });
          }}
        >
          <div className={styles.detailSection}>
            <h3>{t("datesNotes")}</h3>
            <p className={styles.detailHint}>
              {t(draft ? "milestoneDraft" : "datesNotesHelp")}
            </p>
          </div>
          <div className={styles.fields} ref={dates}>
            <DatePicker
              label={t("startDate")}
              locale={copy.locale}
              value={start}
              error={invalidDates && !isDate(start) ? t("dateError") : undefined}
              min="1900-01-01"
              max="2500-12-31"
              onChange={(value) => changeDate("start", value)}
            />
            <DatePicker
              label={t("endDate")}
              locale={copy.locale}
              value={end}
              error={invalidDates && isDate(start) ? t("dateError") : undefined}
              min={isDate(start) ? start : "1900-01-01"}
              max="2500-12-31"
              onChange={(value) => changeDate("end", value)}
            />
          </div>
          {node.locked && !draft?.useEstimate && (
            <ActionButton
              className={styles.estimateButton}
              variant="ghost"
              onClick={() => {
                const next: MilestoneDraft = { useEstimate: true };
                if (draft?.notes !== undefined) next.notes = draft.notes;
                onDraft(next);
                setInvalidDates(false);
              }}
            >
              {t("estimateDates")}
            </ActionButton>
          )}
          <Field label={t("notes")}>
            <TextAreaField
              rows={3}
              maxLength={2000}
              value={notes}
              onChange={(event) => {
                const next = { ...draft };
                if (event.target.value === (old.notes ?? "")) delete next.notes;
                else next.notes = event.target.value;
                onDraft(Object.keys(next).length ? next : undefined);
              }}
              standalone
            />
          </Field>
          {draft && (
            <ActionButton
              className={styles.estimateButton}
              variant="ghost"
              onClick={() => {
                onDraft(undefined);
                setInvalidDates(false);
              }}
            >
              {t("discardDraft")}
            </ActionButton>
          )}
        </form>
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
