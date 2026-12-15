import { TextField } from "@/components/ui/text-field";
import {
  cloneElement,
  useId,
  useMemo,
  useRef,
  useState,
  type ReactElement,
  type Dispatch,
  type SetStateAction,
} from "react";
import { ArrowUpRight, Plus, Trash2 } from "lucide-react";
import { Checkbox } from "@/components/ui/checkbox";
import { ActionButton } from "@/components/ui/action-button";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { Accordion } from "@/components/ui/accordion";
import { CustomSelect } from "@/components/ui/custom-select";
import { DatePicker } from "@/components/ui/date-picker";
import { NumberInput } from "@/components/ui/number-input";
import { useI18n } from "@/lib/i18n/context";
import { plannerCopy, type Copy } from "../lib/copy-adapter";
import {
  degreePresets,
  degrees,
  eligibilityModes,
  s1EligibilityExample,
  type EligibilityMode,
  type Config,
  type Degree,
  type Gate,
  type Pathway,
  validate,
} from "../plan";
import styles from "../planner.module.css";

const validationGroups: Partial<Record<Parameters<Copy["t"]>[0], string>> = {
  creditsError: "primary",
  degreeError: "primary",
  semesterError: "calendar",
  limitsError: "calendar",
  dateError: "calendar",
  targetError: "calendar",
  pathError: "path",
  minimumError: "eligibility",
  eligibilityError: "eligibility",
  requirementError: "requirements",
  overrideError: "overrides",
  customError: "milestones",
  cycleError: "milestones",
};

export function Field({
  label,
  children,
}: {
  label: string;
  children: ReactElement<{ id?: string }>;
}) {
  const generatedId = useId();
  const id = children.props.id ?? generatedId;
  return (
    <div className={styles.field}>
      <label htmlFor={id}>{label}</label>
      {cloneElement(children, { id })}
    </div>
  );
}

function NumberField({
  label,
  value,
  onChange,
  min,
  max,
  optional,
}: {
  label: string;
  value: number | null;
  onChange: (value: number | null) => void;
  min: number;
  max: number;
  optional?: boolean;
}) {
  return (
    <Field label={label}>
      <NumberInput
        min={min}
        max={max}
        step={1}
        value={value === null || Number.isNaN(value) ? "" : value}
        required={!optional}
        onChange={(event) =>
          onChange(
            event.currentTarget.value === "" ? null : event.currentTarget.valueAsNumber
          )
        }
      />
    </Field>
  );
}

export function AcademicForm({
  copy,
  initial,
  draft,
  onDraft,
  editing,
  dirty,
  onSave,
  onCancel,
  onExample,
  onDelete,
  deleteError,
}: {
  copy: Copy;
  initial: Config;
  draft: Config;
  onDraft: Dispatch<SetStateAction<Config | undefined>>;
  editing: boolean;
  dirty: boolean;
  onCancel: () => void;
  onDelete?: () => void;
  deleteError: boolean;
  onSave: (config: Config) => void;
  onExample?: (degree: Degree) => void;
}) {
  const setDraft = (update: (previous: Config) => Config) =>
    onDraft((previous) => update(previous ?? initial));
  const { locale } = copy;
  const { t: dict } = useI18n();
  const { degree } = draft;
  const { t, degreeLabel } = useMemo(
    () => plannerCopy(locale, degree, dict.graduationPlanner),
    [locale, degree, dict.graduationPlanner]
  );
  type Message = Parameters<typeof t>[0];
  const [error, setError] = useState<Message>();
  const advanced = useRef<HTMLDivElement>(null);
  const isWhole = (value: number, min: number, max: number) =>
    Number.isInteger(value) && value >= min && value <= max;
  const location =
    error === "semesterError" && !isWhole(draft.semester, 1, 40)
      ? "primary"
      : error === "limitsError" && !isWhole(draft.limit, 1, 40)
        ? "primary"
        : error && validationGroups[error];
  const errorAt = (group: string) =>
    error &&
    location === group && (
      <p className={styles.error} tabIndex={-1} ref={message} role="alert">
        {t(error)}
      </p>
    );
  const [confirm, setConfirm] = useState<{
    kind: "path" | "remove" | "example";
    action: () => void;
  } | null>(null);
  const message = useRef<HTMLParagraphElement>(null);
  const patch = <K extends keyof Config>(key: K, value: Config[K]) => {
    setDraft((previous) => ({ ...previous, [key]: value }));
    setError(undefined);
  };
  function chooseDegree(degree: Degree) {
    if (degree === draft.degree) return;
    const previous = degreePresets[draft.degree];
    const next = degreePresets[degree];
    setDraft((current) => ({
      ...current,
      degree,
      total: !editing && current.total === previous.total ? next.total : current.total,
      limit: !editing && current.limit === previous.limit ? next.limit : current.limit,
      light:
        !editing && current.light === previous.light
          ? Math.min(
              next.light,
              current.limit === previous.limit ? next.limit : current.limit
            )
          : current.light,
      pathway:
        !editing && current.pathway === previous.pathway ? next.pathway : current.pathway,
    }));
    setError(undefined);
  }
  const number = (
    key: "completed" | "total" | "semester" | "year" | "limit" | "light",
    label: string,
    min: number,
    max: number
  ) => (
    <NumberField
      label={label}
      min={min}
      max={max}
      value={draft[key]}
      onChange={(value) => {
        if (key === "limit" && value !== null) {
          setDraft((previous) => {
            const recommended = degreePresets[previous.degree].light;
            const preferred =
              previous.light === Math.min(recommended, previous.limit)
                ? recommended
                : previous.light;
            return { ...previous, limit: value, light: Math.min(preferred, value) };
          });
          setError(undefined);
        } else patch(key, value ?? NaN);
      }}
    />
  );
  const check = (key: "seminar" | "approval" | "acceptance", label: string) => (
    <label className={styles.check}>
      <Checkbox
        checked={draft[key]}
        onChange={(event) => patch(key, event.target.checked)}
      />{" "}
      {label}
    </label>
  );
  const remove = (action: () => void, existing: boolean) =>
    existing ? setConfirm({ kind: "remove", action }) : action();

  return (
    <form
      className={styles.setup}
      noValidate
      onSubmit={(event) => {
        event.preventDefault();
        const result = validate(draft);
        if (result) {
          const disclosure = advanced.current?.querySelector("details");
          if (disclosure) disclosure.open = true;
          setError(result as Message);
          requestAnimationFrame(() => message.current?.focus());
          return;
        }
        if (editing && initial.pathway !== draft.pathway)
          setConfirm({ kind: "path", action: () => onSave(draft) });
        else onSave(draft);
      }}
    >
      <div className={styles.setupIntro}>
        <h2>{t("settings")}</h2>
        <p>{t(editing ? "editSetupHelp" : "initialSetupHelp")}</p>
      </div>
      <div className={styles.degreeField}>
        <CustomSelect
          layout="stacked"
          label={t("degree")}
          value={draft.degree}
          options={degrees.map((degree) => ({
            value: degree,
            label: degreeLabel(degree),
          }))}
          onChange={(value) => chooseDegree(value as Degree)}
        />
        {!editing && <p>{t("degreeHint")}</p>}
      </div>
      <div className={styles.fields}>
        {number("completed", t("completed"), 0, draft.total || 300)}
        {number("total", t("total"), 1, 300)}
        {number("semester", t("current"), 1, 40)}
        {number("limit", t("limit"), 1, 40)}
      </div>
      {errorAt("primary")}
      <section className={styles.editGroup}>
        <CustomSelect
          layout="stacked"
          label={t("eligibilityRules")}
          value={draft.eligibilityMode}
          options={eligibilityModes.map((mode) => ({
            value: mode,
            label: t(
              mode === "unconfirmed"
                ? "rulesUnconfirmed"
                : mode === "simulation"
                  ? "rulesSimulation"
                  : "rulesConfirmed"
            ),
          }))}
          onChange={(value) => {
            const eligibilityMode = value as EligibilityMode;
            setDraft((current) => ({
              ...current,
              eligibilityMode,
              ...(eligibilityMode === "simulation" &&
              current.degree === "s1" &&
              current.earliestSemester === null &&
              current.minimum === null
                ? s1EligibilityExample
                : {}),
            }));
            setError(undefined);
          }}
        />
        <p>
          {t(
            draft.eligibilityMode === "unconfirmed"
              ? "unconfirmedHelp"
              : draft.eligibilityMode === "simulation"
                ? "simulationHelp"
                : "confirmedHelp"
          )}
        </p>
        {(draft.eligibilityMode !== "unconfirmed" || location === "eligibility") && (
          <div className={styles.fields}>
            <NumberField
              label={t("earliestSemester")}
              min={1}
              max={40}
              value={draft.earliestSemester}
              optional
              onChange={(value) => patch("earliestSemester", value)}
            />
            <NumberField
              label={t("minimum")}
              min={0}
              max={Number.isFinite(draft.total) ? draft.total : 300}
              value={draft.minimum}
              optional
              onChange={(value) => patch("minimum", value)}
            />
          </div>
        )}
        {errorAt("eligibility")}
      </section>
      <div ref={advanced}>
        <Accordion title={t("advanced")} variant="inline" className={styles.disclosure}>
          <div className={styles.advanced}>
            <section className={styles.editGroup}>
              <h3>{t("calendarTargets")}</h3>
              <div className={styles.fields}>
                {number("year", t("academicYear"), 1900, 2200)}
                <CustomSelect
                  layout="stacked"
                  label={t("term")}
                  value={String(draft.term)}
                  options={[
                    { value: "1", label: t("termOne") },
                    { value: "2", label: t("termTwo") },
                  ]}
                  onChange={(value) => patch("term", value === "2" ? 2 : 1)}
                />
                <DatePicker
                  label={t("semesterStart")}
                  locale={copy.locale}
                  value={draft.start}
                  min="1900-01-01"
                  max="2200-12-31"
                  onChange={(value) => patch("start", value)}
                />
                {number(
                  "light",
                  t("lightLimit"),
                  1,
                  Number.isFinite(draft.limit) ? draft.limit : 40
                )}
                <NumberField
                  label={t("target")}
                  min={Number.isFinite(draft.semester) ? draft.semester : 1}
                  max={(Number.isFinite(draft.semester) ? draft.semester : 1) + 100}
                  value={draft.target}
                  optional
                  onChange={(value) => patch("target", value)}
                />
                <DatePicker
                  label={t("graduationTarget")}
                  locale={copy.locale}
                  value={draft.graduationTarget}
                  min="1900-01-01"
                  max="2500-12-31"
                  onChange={(value) => patch("graduationTarget", value)}
                />
                {draft.pathway !== "journal" && (
                  <DatePicker
                    label={t("defenseTarget")}
                    locale={copy.locale}
                    value={draft.defenseTarget}
                    min="1900-01-01"
                    max="2500-12-31"
                    onChange={(value) => patch("defenseTarget", value)}
                  />
                )}
              </div>
              {errorAt("calendar")}
            </section>
            <section className={styles.editGroup}>
              <h3>{t("pathway")}</h3>
              <CustomSelect
                label={t("pathway")}
                layout="stacked"
                value={draft.pathway}
                options={(["traditional", "journal", "custom"] as const).map((path) => ({
                  value: path,
                  label: t(path),
                }))}
                onChange={(value) => patch("pathway", value as Pathway)}
              />
              {draft.pathway === "traditional" && (
                <div className={styles.checks}>
                  {check("seminar", t("seminarRequired"))}
                  {check("approval", t("approvalRequired"))}
                </div>
              )}
              {draft.pathway === "journal" &&
                check("acceptance", t("acceptanceRequired"))}
              {errorAt("path")}
            </section>
            <section className={styles.editGroup}>
              <h3>{t("campusRules")}</h3>
              <p>{t("requirementsHint")}</p>
              {errorAt("requirements")}
              {draft.requirements
                .filter(
                  (item) =>
                    (draft.pathway !== "journal" || item.gate !== "defense") &&
                    (draft.pathway !== "custom" || item.gate !== "collection")
                )
                .map((item) => (
                  <div key={item.id} className={styles.editRow}>
                    <Field label={t("requirementName")}>
                      <TextField
                        value={item.title}
                        required
                        maxLength={120}
                        onChange={(event) =>
                          patch(
                            "requirements",
                            draft.requirements.map((entry) =>
                              entry.id === item.id
                                ? { ...entry, title: event.target.value }
                                : entry
                            )
                          )
                        }
                        standalone
                      />
                    </Field>
                    <CustomSelect
                      label={t("gateLabel")}
                      layout="stacked"
                      value={item.gate}
                      options={(
                        ["registration", "collection", "defense", "audit"] as const
                      )
                        .filter(
                          (gate) =>
                            (gate !== "collection" || draft.pathway !== "custom") &&
                            (gate !== "defense" || draft.pathway !== "journal")
                        )
                        .map((gate) => ({ value: gate, label: t(gate) }))}
                      onChange={(value) =>
                        patch(
                          "requirements",
                          draft.requirements.map((entry) =>
                            entry.id === item.id
                              ? { ...entry, gate: value as Gate }
                              : entry
                          )
                        )
                      }
                    />

                    <ActionButton
                      iconOnly
                      aria-label={t("remove") + " " + item.title}
                      onClick={() =>
                        remove(
                          () =>
                            patch(
                              "requirements",
                              draft.requirements.filter(({ id }) => id !== item.id)
                            ),
                          initial.requirements.some(({ id }) => id === item.id)
                        )
                      }
                    >
                      <Trash2 />
                    </ActionButton>
                  </div>
                ))}
              <ActionButton
                disabled={draft.requirements.length >= 40}
                onClick={() =>
                  patch("requirements", [
                    ...draft.requirements,
                    {
                      id: "course-" + crypto.randomUUID(),
                      title: "",
                      gate: "registration",
                    },
                  ])
                }
              >
                <Plus /> {t("addRequirement")}
              </ActionButton>
            </section>
            <section className={styles.editGroup}>
              <h3>{t("overrides")}</h3>
              <p>{t("overridesHint")}</p>
              {errorAt("overrides")}
              {draft.overrides.map((item, index) => (
                <div key={index} className={styles.editRow}>
                  <NumberField
                    label={t("semester")}
                    min={draft.semester}
                    max={draft.semester + 100}
                    value={item.semester}
                    onChange={(value) =>
                      patch(
                        "overrides",
                        draft.overrides.map((entry, i) =>
                          i === index ? { ...entry, semester: value ?? NaN } : entry
                        )
                      )
                    }
                  />
                  <NumberField
                    label={t("limit")}
                    min={0}
                    max={draft.limit}
                    value={item.limit}
                    onChange={(value) =>
                      patch(
                        "overrides",
                        draft.overrides.map((entry, i) =>
                          i === index ? { ...entry, limit: value ?? NaN } : entry
                        )
                      )
                    }
                  />
                  <ActionButton
                    iconOnly
                    aria-label={t("remove") + " " + t("semester") + " " + item.semester}
                    onClick={() =>
                      patch(
                        "overrides",
                        draft.overrides.filter((_, i) => i !== index)
                      )
                    }
                  >
                    <Trash2 />
                  </ActionButton>
                </div>
              ))}
              <ActionButton
                disabled={draft.overrides.length >= 40}
                onClick={() => {
                  const used = new Set(draft.overrides.map(({ semester }) => semester));
                  let semester = draft.semester || 1;
                  while (used.has(semester)) semester++;
                  patch("overrides", [...draft.overrides, { semester, limit: 0 }]);
                }}
              >
                <Plus /> {t("addOverride")}
              </ActionButton>
            </section>
            {draft.pathway !== "custom" && location === "milestones" && (
              <section className={styles.editGroup}>
                {errorAt("milestones")}
                <ActionButton onClick={() => patch("pathway", "custom")}>
                  {t("customTasks")}
                </ActionButton>
              </section>
            )}
            {draft.pathway === "custom" && (
              <section className={styles.editGroup}>
                <h3>{t("customTasks")}</h3>
                {errorAt("milestones")}
                {draft.custom.map((item) => (
                  <div className={styles.customItem} key={item.id}>
                    <div className={styles.editRow}>
                      <Field label={t("taskName")}>
                        <TextField
                          value={item.title}
                          required
                          maxLength={120}
                          onChange={(event) =>
                            patch(
                              "custom",
                              draft.custom.map((entry) =>
                                entry.id === item.id
                                  ? { ...entry, title: event.target.value }
                                  : entry
                              )
                            )
                          }
                          standalone
                        />
                      </Field>
                      <NumberField
                        label={t("taskDays")}
                        min={1}
                        max={365}
                        value={item.days}
                        onChange={(value) =>
                          patch(
                            "custom",
                            draft.custom.map((entry) =>
                              entry.id === item.id
                                ? { ...entry, days: value ?? NaN }
                                : entry
                            )
                          )
                        }
                      />
                      <ActionButton
                        iconOnly
                        aria-label={t("remove") + " " + item.title}
                        onClick={() =>
                          remove(
                            () =>
                              patch(
                                "custom",
                                draft.custom
                                  .filter(({ id }) => id !== item.id)
                                  .map((entry) => ({
                                    ...entry,
                                    prerequisites: entry.prerequisites.filter(
                                      (id) => id !== item.id
                                    ),
                                  }))
                              ),
                            initial.custom.some(({ id }) => id === item.id)
                          )
                        }
                      >
                        <Trash2 />
                      </ActionButton>
                    </div>
                    {draft.custom.some(
                      (candidate) => candidate.id !== item.id && candidate.title.trim()
                    ) && (
                      <Accordion
                        title={
                          t("prerequisites") + " (" + item.prerequisites.length + ")"
                        }
                        variant="inline"
                      >
                        <div className={styles.checks}>
                          {draft.custom
                            .filter(
                              (candidate) =>
                                candidate.id !== item.id && candidate.title.trim()
                            )
                            .map((candidate) => (
                              <label className={styles.check} key={candidate.id}>
                                <Checkbox
                                  checked={item.prerequisites.includes(candidate.id)}
                                  onChange={(event) => {
                                    const prerequisites = event.target.checked
                                      ? [...item.prerequisites, candidate.id]
                                      : item.prerequisites.filter(
                                          (id) => id !== candidate.id
                                        );
                                    patch(
                                      "custom",
                                      draft.custom.map((entry) =>
                                        entry.id === item.id
                                          ? { ...entry, prerequisites }
                                          : entry
                                      )
                                    );
                                  }}
                                />{" "}
                                {candidate.title}
                              </label>
                            ))}
                        </div>
                      </Accordion>
                    )}
                  </div>
                ))}
                <ActionButton
                  disabled={draft.custom.length >= 60}
                  onClick={() =>
                    patch("custom", [
                      ...draft.custom,
                      {
                        id: "task-" + crypto.randomUUID(),
                        title: "",
                        days: 14,
                        prerequisites: [],
                      },
                    ])
                  }
                >
                  <Plus /> {t("addTask")}
                </ActionButton>
              </section>
            )}
          </div>
        </Accordion>
      </div>
      {onDelete && (
        <Accordion
          title={t("planManagement")}
          variant="inline"
          className={styles.disclosure}
        >
          <div className={styles.management}>
            <p>{t("deleteDescription")}</p>
            {deleteError && (
              <p role="alert" className={styles.error}>
                {t("deleteError")}
              </p>
            )}
            <ActionButton variant="danger" onClick={onDelete}>
              <Trash2 size={16} aria-hidden="true" /> {t("deletePlan")}
            </ActionButton>
          </div>
        </Accordion>
      )}
      <div className={styles.setupActions}>
        {dirty && <span className={styles.unsaved}>{t("unsavedSetup")}</span>}
        <div className={styles.actions}>
          <ActionButton variant="ghost" onClick={onCancel}>
            {dict.common.cancel}
          </ActionButton>
          {onExample && (
            <ActionButton
              onClick={() => {
                if (dirty)
                  setConfirm({ kind: "example", action: () => onExample(draft.degree) });
                else onExample(draft.degree);
              }}
            >
              {t("example")}
            </ActionButton>
          )}
          <ActionButton type="submit" variant="primary">
            {t(editing ? "savePlan" : "startPlan")} <ArrowUpRight />
          </ActionButton>
        </div>
      </div>
      <ConfirmDialog
        open={confirm !== null}
        onClose={() => setConfirm(null)}
        onConfirm={() => {
          confirm?.action();
          setConfirm(null);
        }}
        title={t(
          confirm?.kind === "path"
            ? "pathwayChange"
            : confirm?.kind === "example"
              ? "discardSetup"
              : "removeWarning"
        )}
        description={t(
          confirm?.kind === "path"
            ? "pathwayWarning"
            : confirm?.kind === "example"
              ? "discardSetupHelp"
              : "removeDescription"
        )}
        confirmLabel={t(
          confirm?.kind === "path"
            ? "savePlan"
            : confirm?.kind === "example"
              ? "example"
              : "remove"
        )}
        tone={confirm?.kind === "path" ? "primary" : "danger"}
      />
    </form>
  );
}
