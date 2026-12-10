"use client";

import { useEffect, useState } from "react";
import { X } from "lucide-react";
import { ActionButton } from "@/components/ui/action-button";
import { Checkbox } from "@/components/ui/checkbox";
import { NumberInput } from "@/components/ui/number-input";
import { useI18n } from "@/lib/i18n/context";
import type { Dictionary } from "@/lib/i18n/dictionaries";

type TrackerCopy = Dictionary["jobApplicationTracker"];
import type { UserPreferences } from "../types";
import styles from "../tracker.module.css";

interface SettingsModalProps {
  open: boolean;
  preferences: UserPreferences;
  copy: TrackerCopy;
  onClose: () => void;
  onSave: (patch: Partial<UserPreferences>) => void;
}

function validateIntegerRange(raw: string, min: number, max: number): number | null {
  const trimmed = raw.trim();
  if (!/^\d+$/.test(trimmed)) return null;
  const num = Number(trimmed);
  if (!Number.isSafeInteger(num) || num < min || num > max) return null;
  return num;
}

export function SettingsModal({
  open,
  preferences,
  copy,
  onClose,
  onSave,
}: SettingsModalProps) {
  const { locale } = useI18n();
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

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [open, onClose]);

  if (!open) return null;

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
    <div
      className={`${styles.backdrop} ${styles.backdropCenter}`}
      role="dialog"
      aria-modal="true"
      aria-labelledby="settings-modal-title"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <form
        className={styles.modal}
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
        <div className={styles.modalHeader}>
          <h2 id="settings-modal-title" style={{ margin: 0, fontSize: 18, fontWeight: 800 }}>
            {copy.settingsModal.title}
          </h2>
          <button
            type="button"
            className={styles.miniBtn}
            onClick={onClose}
            aria-label={copy.detail.close}
          >
            <X size={16} />
          </button>
        </div>

        <div className={styles.modalBody}>
          <label
            style={{
              display: "flex",
              alignItems: "center",
              gap: 10,
              fontSize: 13,
              fontWeight: 600,
            }}
          >
            <Checkbox
              checked={followUpEnabled}
              onChange={(e) => setFollowUpEnabled(e.target.checked)}
            />
            {copy.settingsModal.followUpEnabled}
          </label>

          <label className={styles.field}>
            <span className={styles.fieldLabel}>{copy.settingsModal.followUpDays} (1–90)</span>
            <NumberInput
              min={1}
              max={90}
              step={1}
              disabled={!followUpEnabled}
              aria-invalid={Boolean(daysError && (submitted || followUpDays.trim() !== ""))}
              className={styles.input}
              value={followUpDays}
              onChange={(e) => setFollowUpDays(e.target.value)}
            />
            {daysError && (submitted || followUpDays.trim() !== "") ? (
              <span role="alert" style={{ fontSize: 11, color: "var(--error)" }}>
                {daysError}
              </span>
            ) : null}
          </label>

          <label
            style={{
              display: "flex",
              alignItems: "center",
              gap: 10,
              fontSize: 13,
              fontWeight: 600,
            }}
          >
            <Checkbox
              checked={weeklyEnabled}
              onChange={(e) => setWeeklyEnabled(e.target.checked)}
            />
            {copy.settingsModal.weeklyGoalEnabled}
          </label>

          <label className={styles.field}>
            <span className={styles.fieldLabel}>
              {copy.settingsModal.weeklyGoalTarget} (1–100)
            </span>
            <NumberInput
              min={1}
              max={100}
              step={1}
              disabled={!weeklyEnabled}
              aria-invalid={Boolean(targetError && (submitted || weeklyTarget.trim() !== ""))}
              className={styles.input}
              value={weeklyTarget}
              onChange={(e) => setWeeklyTarget(e.target.value)}
            />
            {targetError && (submitted || weeklyTarget.trim() !== "") ? (
              <span role="alert" style={{ fontSize: 11, color: "var(--error)" }}>
                {targetError}
              </span>
            ) : null}
          </label>
        </div>

        <div className={styles.modalFooter}>
          <ActionButton variant="secondary" onClick={onClose}>
            {copy.form.cancel}
          </ActionButton>
          <ActionButton variant="primary" type="submit" disabled={submitted && hasErrors}>
            {copy.settingsModal.save}
          </ActionButton>
        </div>
      </form>
    </div>
  );
}
