"use client";

import { useEffect, useId, useState, type ReactNode } from "react";
import { Bell, Target } from "lucide-react";
import { ActionButton } from "@/components/ui/action-button";
import { Checkbox } from "@/components/ui/checkbox";
import fieldStyles from "@/components/ui/field-control.module.css";
import { ModalDialog } from "@/components/ui/modal-dialog";
import { NumberInput } from "@/components/ui/number-input";
import textFieldStyles from "@/components/ui/text-field.module.css";
import { useI18n } from "@/lib/i18n/context";
import type { Dictionary } from "@/lib/i18n/dictionaries";
import type { UserPreferences } from "../types";
import styles from "../tracker.module.css";

type TrackerCopy = Dictionary["jobApplicationTracker"];

interface SettingsModalProps {
  open: boolean;
  preferences: UserPreferences;
  copy: TrackerCopy;
  onClose: () => void;
  onSave: (patch: Partial<UserPreferences>) => void;
}

const FOLLOW_UP_PRESETS = ["7", "14", "21", "30"] as const;
const WEEKLY_GOAL_PRESETS = ["3", "5", "10", "15"] as const;

function validateIntegerRange(raw: string, min: number, max: number): number | null {
  const trimmed = raw.trim();
  if (!/^\d+$/.test(trimmed)) return null;
  const num = Number(trimmed);
  if (!Number.isSafeInteger(num) || num < min || num > max) return null;
  return num;
}

interface SettingFieldCardProps {
  inputId: string;
  icon: ReactNode;
  toggleLabel: string;
  enabled: boolean;
  onToggle: (checked: boolean) => void;
  fieldLabel: string;
  min: number;
  max: number;
  value: string;
  onChange: (value: string) => void;
  unit: string;
  presets: readonly string[];
  presetSuffix?: string;
  error: string;
  showError: boolean;
}

function SettingFieldCard({
  inputId,
  icon,
  toggleLabel,
  enabled,
  onToggle,
  fieldLabel,
  min,
  max,
  value,
  onChange,
  unit,
  presets,
  presetSuffix = "",
  error,
  showError,
}: SettingFieldCardProps) {
  return (
    <section className={styles.settingCard} data-disabled={!enabled || undefined}>
      <label className={styles.settingToggleRow}>
        <Checkbox checked={enabled} onChange={(e) => onToggle(e.target.checked)} />
        <span className={styles.settingToggleTitle}>
          {icon}
          <span>{toggleLabel}</span>
        </span>
      </label>

      <div
        className={`${fieldStyles.field} ${textFieldStyles.field} ${styles.settingFieldGroup}`}
      >
        <label className={fieldStyles.label} htmlFor={inputId}>
          {fieldLabel}{" "}
          <span className={styles.settingRangeHint}>
            ({min}–{max})
          </span>
        </label>

        <div className={styles.settingInputRow}>
          <div className={styles.settingNumberWrap}>
            <NumberInput
              id={inputId}
              min={min}
              max={max}
              step={1}
              disabled={!enabled}
              data-field-variant="compact"
              aria-invalid={showError || undefined}
              aria-describedby={showError ? `${inputId}-error` : undefined}
              className={`${fieldStyles.control} ${styles.settingNumberInput}`}
              value={value}
              onChange={(e) => onChange(e.target.value)}
            />
            <span className={styles.settingUnit}>{unit}</span>
          </div>

          <div className={styles.settingPresets}>
            {presets.map((preset) => (
              <ActionButton
                key={preset}
                size="sm"
                variant="ghost"
                active={enabled && value.trim() === preset}
                disabled={!enabled}
                onClick={() => onChange(preset)}
              >
                {preset}
                {presetSuffix}
              </ActionButton>
            ))}
          </div>
        </div>

        {showError ? (
          <p id={`${inputId}-error`} className={textFieldStyles.error} role="alert">
            {error}
          </p>
        ) : null}
      </div>
    </section>
  );
}

export function SettingsModal({
  open,
  preferences,
  copy,
  onClose,
  onSave,
}: SettingsModalProps) {
  const { locale } = useI18n();
  const formId = useId();
  const daysId = useId();
  const targetId = useId();

  const [followUpEnabled, setFollowUpEnabled] = useState(
    preferences.followUpRemindersEnabled
  );
  const [followUpDays, setFollowUpDays] = useState(String(preferences.followUpDays));
  const [weeklyEnabled, setWeeklyEnabled] = useState(preferences.weeklyGoal.enabled);
  const [weeklyTarget, setWeeklyTarget] = useState(String(preferences.weeklyGoal.target));
  const [submitted, setSubmitted] = useState(false);

  useEffect(() => {
    if (!open) return;
    setFollowUpEnabled(preferences.followUpRemindersEnabled);
    setFollowUpDays(String(preferences.followUpDays));
    setWeeklyEnabled(preferences.weeklyGoal.enabled);
    setWeeklyTarget(String(preferences.weeklyGoal.target));
    setSubmitted(false);
  }, [open, preferences]);

  const parsedDays = validateIntegerRange(followUpDays, 1, 90);
  const parsedTarget = validateIntegerRange(weeklyTarget, 1, 100);

  const daysError =
    followUpEnabled && parsedDays === null
      ? locale === "id"
        ? "Masukkan bilangan bulat antara 1 dan 90 hari."
        : "Enter a whole number between 1 and 90 days."
      : "";

  const targetError =
    weeklyEnabled && parsedTarget === null
      ? locale === "id"
        ? "Masukkan bilangan bulat antara 1 dan 100 lamaran."
        : "Enter a whole number between 1 and 100 applications."
      : "";

  const hasErrors = Boolean(daysError || targetError);

  return (
    <ModalDialog
      open={open}
      onClose={onClose}
      title={copy.settingsModal.title}
      maxWidth={520}
      footer={
        <>
          <ActionButton variant="secondary" onClick={onClose}>
            {copy.form.cancel}
          </ActionButton>
          <ActionButton
            variant="primary"
            type="submit"
            form={formId}
            disabled={submitted && hasErrors}
          >
            {copy.settingsModal.save}
          </ActionButton>
        </>
      }
    >
      <form
        id={formId}
        className={styles.settingsForm}
        noValidate
        onSubmit={(e) => {
          e.preventDefault();
          setSubmitted(true);
          if (hasErrors) return;

          onSave({
            followUpRemindersEnabled: followUpEnabled,
            followUpDays: parsedDays ?? preferences.followUpDays,
            weeklyGoal: {
              enabled: weeklyEnabled,
              target: parsedTarget ?? preferences.weeklyGoal.target,
            },
          });
          onClose();
        }}
      >
        <SettingFieldCard
          inputId={daysId}
          icon={<Bell size={15} className={styles.settingIcon} aria-hidden="true" />}
          toggleLabel={copy.settingsModal.followUpEnabled}
          enabled={followUpEnabled}
          onToggle={setFollowUpEnabled}
          fieldLabel={copy.settingsModal.followUpDays}
          min={1}
          max={90}
          value={followUpDays}
          onChange={setFollowUpDays}
          unit={locale === "id" ? "hari" : "days"}
          presets={FOLLOW_UP_PRESETS}
          presetSuffix={locale === "id" ? "h" : "d"}
          error={daysError}
          showError={Boolean(daysError && (submitted || followUpDays.trim() !== ""))}
        />

        <SettingFieldCard
          inputId={targetId}
          icon={<Target size={15} className={styles.settingIcon} aria-hidden="true" />}
          toggleLabel={copy.settingsModal.weeklyGoalEnabled}
          enabled={weeklyEnabled}
          onToggle={setWeeklyEnabled}
          fieldLabel={copy.settingsModal.weeklyGoalTarget}
          min={1}
          max={100}
          value={weeklyTarget}
          onChange={setWeeklyTarget}
          unit={locale === "id" ? "lamaran / minggu" : "apps / week"}
          presets={WEEKLY_GOAL_PRESETS}
          error={targetError}
          showError={Boolean(targetError && (submitted || weeklyTarget.trim() !== ""))}
        />
      </form>
    </ModalDialog>
  );
}
