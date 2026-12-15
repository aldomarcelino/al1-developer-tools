"use client";

import { useEffect, useState } from "react";
import { ActionButton } from "@/components/ui/action-button";
import { ModalDialog } from "@/components/ui/modal-dialog";
import { NumberInput } from "@/components/ui/number-input";
import { TextAreaField, TextField } from "@/components/ui/text-field";
import { useI18n } from "@/lib/i18n/context";
import { PLATFORMS } from "../constants";
import { PLATFORM_SPECS } from "../data/platform-specs";
import { WORKSPACE_PRESETS, type WorkspacePresetId } from "../data/presets";
import type { ContentWorkspace, PlatformId } from "../types";
import styles from "../styles.module.css";

interface WorkspaceSetupModalProps {
  open: boolean;
  mode: "create" | "edit";
  initialPresetId?: WorkspacePresetId;
  initialName?: string;
  existingWorkspace?: ContentWorkspace | null;
  onClose: () => void;
  onSubmit: (payload: {
    presetId: WorkspacePresetId;
    name: string;
    brandName: string;
    targetAudience: string;
    objectives: string;
    activePlatforms: PlatformId[];
    publishingFrequencyPerWeek: number;
    preferredDays: number[];
    timeZone: string;
  }) => void;
}

export function WorkspaceSetupModal({
  open,
  mode,
  initialPresetId = "personal_branding",
  initialName = "",
  existingWorkspace,
  onClose,
  onSubmit,
}: WorkspaceSetupModalProps) {
  const { t, locale } = useI18n();
  const dict = t.contentPlanner;
  const lang = locale === "id" ? "id" : "en";

  const [presetId, setPresetId] = useState<WorkspacePresetId>(initialPresetId);
  const [name, setName] = useState("");
  const [brandName, setBrandName] = useState("");
  const [targetAudience, setTargetAudience] = useState("");
  const [objectives, setObjectives] = useState("");
  const [activePlatforms, setActivePlatforms] = useState<PlatformId[]>([
    "linkedin",
    "instagram",
  ]);
  const [frequency, setFrequency] = useState<number>(3);
  const [preferredDays, setPreferredDays] = useState<number[]>([1, 3, 5]);
  const [timeZone, setTimeZone] = useState("UTC");

  useEffect(() => {
    if (!open) return;
    if (mode === "edit" && existingWorkspace) {
      setName(existingWorkspace.name);
      setBrandName(existingWorkspace.brandName);
      setTargetAudience(existingWorkspace.targetAudience);
      setObjectives(existingWorkspace.objectives);
      setActivePlatforms(existingWorkspace.activePlatforms);
      setFrequency(existingWorkspace.publishingFrequencyPerWeek || 3);
      setPreferredDays(existingWorkspace.preferredDays);
      setTimeZone(existingWorkspace.timeZone || "UTC");
    } else {
      const preset =
        WORKSPACE_PRESETS.find((p) => p.id === initialPresetId) ?? WORKSPACE_PRESETS[0];
      setPresetId(preset.id);
      setName(initialName);
      setBrandName("");
      setTargetAudience("");
      setObjectives("");
      setActivePlatforms([...preset.platforms]);
      setFrequency(preset.frequencyPerWeek);
      setPreferredDays([...preset.preferredDays]);
      setTimeZone(
        typeof Intl !== "undefined"
          ? Intl.DateTimeFormat().resolvedOptions().timeZone || "UTC"
          : "UTC"
      );
    }
  }, [open, mode, initialPresetId, initialName, existingWorkspace]);

  const applyPresetDefaults = (id: WorkspacePresetId) => {
    setPresetId(id);
    const preset = WORKSPACE_PRESETS.find((p) => p.id === id);
    if (!preset) return;
    setActivePlatforms([...preset.platforms]);
    setFrequency(preset.frequencyPerWeek);
    setPreferredDays([...preset.preferredDays]);
  };

  const togglePlatform = (platform: PlatformId) => {
    setActivePlatforms((prev) =>
      prev.includes(platform)
        ? prev.length > 1
          ? prev.filter((p) => p !== platform)
          : prev
        : [...prev, platform]
    );
  };

  const toggleDay = (dayIdx: number) => {
    setPreferredDays((prev) =>
      prev.includes(dayIdx)
        ? prev.length > 1
          ? prev.filter((d) => d !== dayIdx)
          : prev
        : [...prev, dayIdx].sort((a, b) => a - b)
    );
  };

  const handleSave = () => {
    onSubmit({
      presetId,
      name: name.trim(),
      brandName: brandName.trim(),
      targetAudience: targetAudience.trim(),
      objectives: objectives.trim(),
      activePlatforms,
      publishingFrequencyPerWeek:
        Number.isFinite(frequency) && frequency > 0 ? frequency : 3,
      preferredDays,
      timeZone: timeZone.trim() || "UTC",
    });
    onClose();
  };

  return (
    <ModalDialog
      open={open}
      onClose={onClose}
      title={mode === "edit" ? dict.setupModal.editTitle : dict.setupModal.createTitle}
      maxWidth={680}
      footer={
        <>
          <ActionButton variant="secondary" onClick={onClose}>
            {dict.common.cancel}
          </ActionButton>
          <ActionButton variant="primary" onClick={handleSave}>
            {mode === "edit" ? dict.setupModal.saveBtn : dict.setupModal.createBtn}
          </ActionButton>
        </>
      }
    >
      <div className={styles.root}>
        {mode === "create" && (
          <div>
            <p className={styles.sectionSub}>{dict.setupModal.presetLabel}</p>
            <div className={styles.pillToggleGroup} style={{ marginTop: "8px" }}>
              {WORKSPACE_PRESETS.map((preset) => (
                <button
                  key={preset.id}
                  type="button"
                  className={`${styles.pillToggle} ${
                    presetId === preset.id ? styles.pillToggleActive : ""
                  }`}
                  onClick={() => applyPresetDefaults(preset.id)}
                >
                  {preset.name[lang]}
                </button>
              ))}
            </div>
          </div>
        )}

        <div className={styles.twoCol}>
          <TextField
            label={dict.setupModal.nameLabel}
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder={dict.setupModal.namePlaceholder}
            variant="compact"
          />
          <TextField
            label={dict.setupModal.brandLabel}
            value={brandName}
            onChange={(e) => setBrandName(e.target.value)}
            placeholder={dict.setupModal.brandPlaceholder}
            variant="compact"
          />
        </div>

        <TextField
          label={dict.setupModal.audienceLabel}
          value={targetAudience}
          onChange={(e) => setTargetAudience(e.target.value)}
          placeholder={dict.setupModal.audiencePlaceholder}
          variant="compact"
        />

        <TextAreaField
          label={dict.setupModal.objectivesLabel}
          value={objectives}
          onChange={(e) => setObjectives(e.target.value)}
          placeholder={dict.setupModal.objectivesPlaceholder}
          rows={2}
        />

        <div>
          <p className={styles.statLabel} style={{ marginBottom: "8px" }}>
            {dict.setupModal.platformsLabel}
          </p>
          <div className={styles.pillToggleGroup}>
            {PLATFORMS.map((p) => (
              <button
                key={p}
                type="button"
                className={`${styles.pillToggle} ${
                  activePlatforms.includes(p) ? styles.pillToggleActive : ""
                }`}
                onClick={() => togglePlatform(p)}
              >
                {PLATFORM_SPECS[p].name}
              </button>
            ))}
          </div>
        </div>

        <div className={styles.twoCol}>
          <NumberInput
            label={dict.setupModal.frequencyLabel}
            value={frequency}
            min={1}
            max={21}
            variant="compact"
            onChange={(e) => {
              const parsed = Number(e.target.value);
              setFrequency(Number.isFinite(parsed) ? parsed : 3);
            }}
          />
          <TextField
            label={dict.setupModal.timezoneLabel}
            value={timeZone}
            onChange={(e) => setTimeZone(e.target.value)}
            placeholder={dict.setupModal.timezonePlaceholder}
            variant="compact"
          />
        </div>

        <div>
          <p className={styles.statLabel} style={{ marginBottom: "8px" }}>
            {dict.setupModal.preferredDaysLabel}
          </p>
          <div className={styles.pillToggleGroup}>
            {dict.calendar.weekdays.map((dayName, idx) => (
              <button
                key={dayName}
                type="button"
                className={`${styles.pillToggle} ${
                  preferredDays.includes(idx) ? styles.pillToggleActive : ""
                }`}
                onClick={() => toggleDay(idx)}
              >
                {dayName}
              </button>
            ))}
          </div>
        </div>
      </div>
    </ModalDialog>
  );
}
