"use client";

import { useEffect, useState } from "react";
import { ChevronDown, Plus } from "lucide-react";
import { ActionButton } from "@/components/ui/action-button";
import { Checkbox } from "@/components/ui/checkbox";
import { CustomSelect } from "@/components/ui/custom-select";
import { DatePicker } from "@/components/ui/date-picker";
import { ModalDialog } from "@/components/ui/modal-dialog";
import { NumberInput } from "@/components/ui/number-input";
import { TextField } from "@/components/ui/text-field";
import { useI18n } from "@/lib/i18n/context";
import { ASSIGNMENT_TYPES } from "../constants/index";
import { BREAKDOWN_TEMPLATES } from "../data/templates";
import { addDaysIso, formatIsoDate } from "../services/priority-engine";
import type { AssignmentItem, AssignmentType, AssignmentWorkspace } from "../types/index";
import styles from "../styles.module.css";

interface QuickAddModalProps {
  open: boolean;
  workspace: AssignmentWorkspace | null;
  initialTitle?: string;
  initialDueDate?: string;
  onClose: () => void;
  onCreate: (
    payload: Partial<AssignmentItem> & { title: string },
    options: { applyBreakdownTemplate?: boolean; openAfter?: boolean }
  ) => void;
}

export function QuickAddModal({
  open,
  workspace,
  initialTitle = "",
  initialDueDate = "",
  onClose,
  onCreate,
}: QuickAddModalProps) {
  const { t, locale } = useI18n();
  const dict = t.assignmentTracker;
  const lang = locale === "id" ? "id" : "en";
  const todayIso = formatIsoDate(new Date());

  const [title, setTitle] = useState("");
  const [subjectId, setSubjectId] = useState("none");
  const [hasDeadline, setHasDeadline] = useState(true);
  const [dueDate, setDueDate] = useState(() => addDaysIso(todayIso, 2));
  const [dueTime, setDueTime] = useState("23:59");
  const [effortStr, setEffortStr] = useState("");
  const [assignmentType, setAssignmentType] = useState<AssignmentType>("homework");
  const [weightStr, setWeightStr] = useState("");
  const [applyTemplate, setApplyTemplate] = useState(true);
  const [showAdvanced, setShowAdvanced] = useState(false);

  useEffect(() => {
    if (!open) return;
    setTitle(initialTitle);
    setSubjectId("none");
    setHasDeadline(true);
    setDueDate(initialDueDate || addDaysIso(formatIsoDate(new Date()), 2));
    setDueTime("23:59");
    setEffortStr("");
    setWeightStr("");
    setShowAdvanced(false);
  }, [open, initialTitle, initialDueDate]);

  const applyQuickDeadline = (
    preset: "today" | "tomorrow" | "in3days" | "weekend" | "nextWeek" | "none"
  ) => {
    if (preset === "none") {
      setHasDeadline(false);
      return;
    }
    setHasDeadline(true);
    const now = new Date();
    const baseIso = formatIsoDate(now);
    if (preset === "today") setDueDate(baseIso);
    else if (preset === "tomorrow") setDueDate(addDaysIso(baseIso, 1));
    else if (preset === "in3days") setDueDate(addDaysIso(baseIso, 3));
    else if (preset === "weekend") {
      const dow = now.getDay();
      const daysUntilSun = dow === 0 ? 7 : 7 - dow;
      setDueDate(addDaysIso(baseIso, daysUntilSun));
    } else if (preset === "nextWeek") {
      setDueDate(addDaysIso(baseIso, 7));
    }
  };

  const submitForm = (openAfter: boolean) => {
    if (!title.trim()) return;
    const est = effortStr.trim() === "" ? null : Number(effortStr);
    const weight = weightStr.trim() === "" ? null : Number(weightStr);

    onCreate(
      {
        title: title.trim(),
        subjectId: subjectId === "none" ? null : subjectId,
        hasDeadline,
        dueDate: hasDeadline ? dueDate : null,
        dueTime: hasDeadline ? dueTime || "23:59" : null,
        estimatedMinutes: est !== null && Number.isFinite(est) && est >= 0 ? est : null,
        assignmentType,
        gradeWeightPercent:
          weight !== null && Number.isFinite(weight) && weight >= 0 ? weight : null,
      },
      {
        applyBreakdownTemplate:
          applyTemplate && Boolean(BREAKDOWN_TEMPLATES[assignmentType]),
        openAfter,
      }
    );

    if (openAfter) {
      onClose();
    } else {
      setTitle("");
      setEffortStr("");
      setWeightStr("");
    }
  };

  return (
    <ModalDialog
      open={open}
      onClose={onClose}
      title={dict.quickAdd.title}
      maxWidth={600}
      footer={
        <>
          <ActionButton variant="secondary" onClick={onClose}>
            {dict.common.cancel}
          </ActionButton>
          <ActionButton
            variant="secondary"
            disabled={!title.trim()}
            onClick={() => submitForm(false)}
          >
            <Plus size={14} aria-hidden="true" />
            {dict.quickAdd.saveAnother}
          </ActionButton>
          <ActionButton
            variant="primary"
            disabled={!title.trim()}
            onClick={() => submitForm(true)}
          >
            {dict.quickAdd.saveOpen}
          </ActionButton>
        </>
      }
    >
      <div className={styles.root}>
        <TextField
          label={dict.quickAdd.titleLabel}
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          placeholder={dict.quickAdd.titlePlaceholder}
          variant="compact"
          autoFocus
        />

        {/* Quick Deadline Chips */}
        <div>
          <span
            className={styles.statLabel}
            style={{ display: "block", marginBottom: "6px" }}
          >
            {dict.quickAdd.deadlineLabel}
          </span>
          <div className={styles.pillToggleGroup}>
            <button
              type="button"
              className={`${styles.pillToggle} ${
                hasDeadline && dueDate === todayIso ? styles.pillToggleActive : ""
              }`}
              onClick={() => applyQuickDeadline("today")}
            >
              {dict.quickAdd.presets.today}
            </button>
            <button
              type="button"
              className={`${styles.pillToggle} ${
                hasDeadline && dueDate === addDaysIso(todayIso, 1)
                  ? styles.pillToggleActive
                  : ""
              }`}
              onClick={() => applyQuickDeadline("tomorrow")}
            >
              {dict.quickAdd.presets.tomorrow}
            </button>
            <button
              type="button"
              className={`${styles.pillToggle} ${
                hasDeadline && dueDate === addDaysIso(todayIso, 3)
                  ? styles.pillToggleActive
                  : ""
              }`}
              onClick={() => applyQuickDeadline("in3days")}
            >
              {dict.quickAdd.presets.in3days}
            </button>
            <button
              type="button"
              className={styles.pillToggle}
              onClick={() => applyQuickDeadline("weekend")}
            >
              {dict.quickAdd.presets.weekend}
            </button>
            <button
              type="button"
              className={styles.pillToggle}
              onClick={() => applyQuickDeadline("nextWeek")}
            >
              {dict.quickAdd.presets.nextWeek}
            </button>
            <button
              type="button"
              className={`${styles.pillToggle} ${
                !hasDeadline ? styles.pillToggleActive : ""
              }`}
              onClick={() => applyQuickDeadline("none")}
            >
              {dict.quickAdd.presets.noDeadline}
            </button>
          </div>
        </div>

        <div className={styles.twoCol}>
          {hasDeadline && (
            <DatePicker
              label={dict.quickAdd.deadlineLabel}
              value={dueDate}
              onChange={(v) => v && setDueDate(v)}
              locale={lang}
              variant="compact"
            />
          )}
          <CustomSelect
            label={dict.quickAdd.subjectLabel}
            layout="stacked"
            variant="compact"
            value={subjectId}
            onChange={setSubjectId}
            options={[
              { value: "none", label: dict.quickAdd.noSubject },
              ...(workspace?.subjects.map((s) => ({
                value: s.id,
                label: s.code ? `${s.code} - ${s.name}` : s.name,
              })) ?? []),
            ]}
          />
        </div>

        <div className={styles.twoCol}>
          <NumberInput
            label={dict.quickAdd.effortLabel}
            type="text"
            value={effortStr}
            onChange={(e) => setEffortStr(e.target.value)}
            placeholder={dict.common.effortPlaceholder}
            variant="compact"
          />
          <CustomSelect
            label={dict.quickAdd.typeLabel}
            layout="stacked"
            variant="compact"
            value={assignmentType}
            onChange={(v) => setAssignmentType(v as AssignmentType)}
            options={ASSIGNMENT_TYPES.map((tp) => ({
              value: tp,
              label: dict.types[tp],
            }))}
          />
        </div>

        <button
          type="button"
          onClick={() => setShowAdvanced((s) => !s)}
          style={{
            background: "none",
            border: "none",
            padding: 0,
            display: "inline-flex",
            alignItems: "center",
            gap: "6px",
            fontWeight: 700,
            fontSize: "0.84rem",
            color: "var(--muted)",
            cursor: "pointer",
            justifySelf: "start",
          }}
        >
          <ChevronDown size={15} aria-hidden="true" />
          {dict.quickAdd.advancedToggle}
        </button>

        {showAdvanced && (
          <div className={styles.root}>
            <div className={styles.twoCol}>
              {hasDeadline && (
                <TextField
                  label={dict.quickAdd.dueTimeLabel}
                  value={dueTime}
                  onChange={(e) => setDueTime(e.target.value)}
                  placeholder="23:59"
                  variant="compact"
                />
              )}
              <NumberInput
                label={dict.quickAdd.gradeWeight}
                type="text"
                value={weightStr}
                onChange={(e) => setWeightStr(e.target.value)}
                placeholder={dict.common.weightPlaceholder}
                variant="compact"
              />
            </div>

            {Boolean(BREAKDOWN_TEMPLATES[assignmentType]) && (
              <label
                style={{
                  display: "inline-flex",
                  alignItems: "center",
                  gap: "8px",
                  cursor: "pointer",
                  fontSize: "0.84rem",
                }}
              >
                <Checkbox
                  checked={applyTemplate}
                  onChange={(e) => setApplyTemplate(e.target.checked)}
                />
                <span>{dict.quickAdd.applyTemplate}</span>
              </label>
            )}
          </div>
        )}
      </div>
    </ModalDialog>
  );
}
