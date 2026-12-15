"use client";

import { useEffect, useState } from "react";
import { ActionButton } from "@/components/ui/action-button";
import { ModalDialog } from "@/components/ui/modal-dialog";
import { NumberInput } from "@/components/ui/number-input";
import { TextField } from "@/components/ui/text-field";
import { useI18n } from "@/lib/i18n/context";
import type { AssignmentWorkspace } from "../types/index";
import styles from "../styles.module.css";

interface WorkspaceSetupModalProps {
  open: boolean;
  mode: "create" | "edit";
  existingWorkspace?: AssignmentWorkspace | null;
  onClose: () => void;
  onSubmit: (payload: {
    name: string;
    institution: string;
    semesterName: string;
    studyDays: number[];
    dailyStudyMinutes: number;
    maxSessionMinutes: number;
  }) => void;
}

export function WorkspaceSetupModal({
  open,
  mode,
  existingWorkspace,
  onClose,
  onSubmit,
}: WorkspaceSetupModalProps) {
  const { t } = useI18n();
  const dict = t.assignmentTracker;

  const [name, setName] = useState("");
  const [institution, setInstitution] = useState("");
  const [semesterName, setSemesterName] = useState("");
  const [studyDays, setStudyDays] = useState<number[]>([1, 2, 3, 4, 5]);
  const [dailyMinutes, setDailyMinutes] = useState<number>(180);
  const [maxSession, setMaxSession] = useState<number>(90);

  useEffect(() => {
    if (!open) return;
    if (mode === "edit" && existingWorkspace) {
      setName(existingWorkspace.name);
      setInstitution(existingWorkspace.institution);
      const activeSem = existingWorkspace.semesters.find((s) => s.isActive)?.name ?? "";
      setSemesterName(activeSem);
      setStudyDays(existingWorkspace.studyPreferences.studyDays);
      setDailyMinutes(existingWorkspace.studyPreferences.dailyStudyMinutes);
      setMaxSession(existingWorkspace.studyPreferences.maxSessionMinutes);
    } else {
      setName("");
      setInstitution("");
      setSemesterName("");
      setStudyDays([1, 2, 3, 4, 5]);
      setDailyMinutes(180);
      setMaxSession(90);
    }
  }, [open, mode, existingWorkspace]);

  const toggleDay = (d: number) => {
    setStudyDays((prev) =>
      prev.includes(d)
        ? prev.length > 1
          ? prev.filter((x) => x !== d)
          : prev
        : [...prev, d].sort((a, b) => a - b)
    );
  };

  return (
    <ModalDialog
      open={open}
      onClose={onClose}
      title={dict.setupModal.title}
      maxWidth={560}
      footer={
        <>
          <ActionButton variant="secondary" onClick={onClose}>
            {dict.common.cancel}
          </ActionButton>
          <ActionButton
            variant="primary"
            onClick={() => {
              onSubmit({
                name: name.trim(),
                institution: institution.trim(),
                semesterName: semesterName.trim(),
                studyDays,
                dailyStudyMinutes:
                  Number.isFinite(dailyMinutes) && dailyMinutes > 0 ? dailyMinutes : 180,
                maxSessionMinutes:
                  Number.isFinite(maxSession) && maxSession >= 15 ? maxSession : 90,
              });
              onClose();
            }}
          >
            {dict.setupModal.saveBtn}
          </ActionButton>
        </>
      }
    >
      <div className={styles.root}>
        <TextField
          label={dict.setupModal.nameLabel}
          value={name}
          onChange={(e) => setName(e.target.value)}
          placeholder={dict.setupModal.namePlaceholder}
          variant="compact"
        />
        <div className={styles.twoCol}>
          <TextField
            label={dict.setupModal.institutionLabel}
            value={institution}
            onChange={(e) => setInstitution(e.target.value)}
            placeholder={dict.setupModal.institutionPlaceholder}
            variant="compact"
          />
          <TextField
            label={dict.setupModal.semesterLabel}
            value={semesterName}
            onChange={(e) => setSemesterName(e.target.value)}
            placeholder={dict.setupModal.semesterPlaceholder}
            variant="compact"
          />
        </div>
        <div className={styles.twoCol}>
          <NumberInput
            label={dict.setupModal.dailyMinutesLabel}
            value={dailyMinutes}
            min={30}
            max={720}
            variant="compact"
            onChange={(e) => {
              const n = Number(e.target.value);
              setDailyMinutes(Number.isFinite(n) ? n : 180);
            }}
          />
          <NumberInput
            label={dict.setupModal.maxSessionLabel}
            value={maxSession}
            min={15}
            max={240}
            variant="compact"
            onChange={(e) => {
              const n = Number(e.target.value);
              setMaxSession(Number.isFinite(n) ? n : 90);
            }}
          />
        </div>

        <div>
          <span
            className={styles.statLabel}
            style={{ display: "block", marginBottom: "8px" }}
          >
            {dict.setupModal.studyDaysLabel}
          </span>
          <div className={styles.pillToggleGroup}>
            {dict.calendar.weekdays.map((dayName, idx) => (
              <button
                key={dayName}
                type="button"
                className={`${styles.pillToggle} ${
                  studyDays.includes(idx) ? styles.pillToggleActive : ""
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
