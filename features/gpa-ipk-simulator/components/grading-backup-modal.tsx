"use client";

import { useRef, useState } from "react";
import { Download, RotateCcw, Trash2, Upload } from "lucide-react";
import { ActionButton } from "@/components/ui/action-button";
import { Checkbox } from "@/components/ui/checkbox";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { CustomSelect } from "@/components/ui/custom-select";
import { ModalDialog } from "@/components/ui/modal-dialog";
import { NumberInput } from "@/components/ui/number-input";
import { TextField } from "@/components/ui/text-field";
import { useI18n } from "@/lib/i18n/context";
import { defaultGradingPolicy } from "../lib/grading";
import type { AcademicProfile, GradingScalePresetId, RetakePolicy } from "../lib/types";
import styles from "../styles.module.css";

interface GradingBackupModalProps {
  open: boolean;
  onClose: () => void;
  profile: AcademicProfile;
  canDeleteProfile: boolean;
  onUpdateProfile: (patch: Partial<AcademicProfile>) => void;
  onDeleteProfile: () => void;
  onExportJson: () => void;
  onExportCsv: () => void;
  onImportJson: (file: File) => void;
  onResetAll: () => void;
}

export function GradingBackupModal({
  open,
  onClose,
  profile,
  canDeleteProfile,
  onUpdateProfile,
  onDeleteProfile,
  onExportJson,
  onExportCsv,
  onImportJson,
  onResetAll,
}: GradingBackupModalProps) {
  const { t } = useI18n();
  const c = t.gpaIpkSimulator.settings;
  const importRef = useRef<HTMLInputElement>(null);
  const [confirmResetOpen, setConfirmResetOpen] = useState(false);
  const [confirmDeleteOpen, setConfirmDeleteOpen] = useState(false);

  return (
    <>
      <ModalDialog
        open={open}
        onClose={onClose}
        eyebrow={c.eyebrow}
        title={c.title}
        maxWidth={720}
      >
        {/* Profile Settings */}
        <section className={styles.modalSection}>
          <div className={styles.sectionHeader}>
            <h3 className={styles.sectionTitle}>{c.profileSection}</h3>
            {canDeleteProfile ? (
              <ActionButton
                size="sm"
                variant="danger"
                onClick={() => setConfirmDeleteOpen(true)}
              >
                <Trash2 size={14} /> {c.deleteProfile}
              </ActionButton>
            ) : null}
          </div>

          <div className={styles.twoColGrid}>
            <TextField
              variant="basic"
              label={c.profileName}
              value={profile.name}
              onChange={(e) => onUpdateProfile({ name: e.target.value })}
            />
            <label className={styles.stackCol} style={{ gap: 6 }}>
              <span className={styles.kicker}>{c.gradCredits}</span>
              <NumberInput
                min={20}
                max={300}
                step={1}
                value={profile.graduationCreditRequirement}
                onChange={(e) =>
                  onUpdateProfile({
                    graduationCreditRequirement: Math.max(
                      1,
                      Number(e.target.value) || 144
                    ),
                  })
                }
              />
            </label>
          </div>
        </section>

        {/* Grading & Retake Policy */}
        <section className={styles.modalSection}>
          <h3 className={styles.sectionTitle}>{c.policySection}</h3>
          <div className={styles.twoColGrid}>
            <CustomSelect
              variant="basic"
              layout="stacked"
              label={c.scalePreset}
              value={profile.policy.presetId}
              onChange={(val) => {
                const preset = val as GradingScalePresetId;
                if (preset === "custom") {
                  onUpdateProfile({
                    policy: { ...profile.policy, presetId: "custom" },
                  });
                  return;
                }
                const nextPolicy = defaultGradingPolicy(preset);
                onUpdateProfile({
                  policy: {
                    ...nextPolicy,
                    retakePolicy: profile.policy.retakePolicy,
                    countFailedInGpa: profile.policy.countFailedInGpa,
                  },
                });
              }}
              options={[
                { value: "id_4_0", label: c.presets.id_4_0 },
                { value: "id_ab_bc", label: c.presets.id_ab_bc },
                { value: "standard_4_0", label: c.presets.standard_4_0 },
                { value: "us_plus_minus", label: c.presets.us_plus_minus },
                { value: "custom", label: c.presets.custom },
              ]}
            />

            <CustomSelect
              variant="basic"
              layout="stacked"
              label={c.retakePolicy}
              value={profile.policy.retakePolicy}
              onChange={(val) =>
                onUpdateProfile({
                  policy: {
                    ...profile.policy,
                    retakePolicy: val as RetakePolicy,
                  },
                })
              }
              options={[
                { value: "grade_replacement", label: c.retakePolicies.grade_replacement },
                { value: "latest_attempt", label: c.retakePolicies.latest_attempt },
                { value: "highest_grade", label: c.retakePolicies.highest_grade },
                { value: "both_counted", label: c.retakePolicies.both_counted },
              ]}
            />
          </div>

          <label
            style={{ display: "inline-flex", alignItems: "center", gap: 8, fontSize: 13 }}
          >
            <Checkbox
              checked={profile.policy.countFailedInGpa}
              onChange={(e) =>
                onUpdateProfile({
                  policy: {
                    ...profile.policy,
                    countFailedInGpa: e.target.checked,
                  },
                })
              }
            />
            <span>{c.countFailed}</span>
          </label>

          <div className={styles.stackCol} style={{ gap: 8 }}>
            <span className={styles.kicker}>{c.customScales}</span>
            <div className={styles.scaleGrid}>
              {profile.policy.scales.map((sc, idx) => (
                <div key={sc.label} className={styles.scaleRow}>
                  <span className={styles.scaleLabel}>{sc.label}</span>
                  <NumberInput
                    min={0}
                    max={5}
                    step={0.1}
                    value={sc.points}
                    onChange={(e) => {
                      const nextVal = Math.max(0, Number(e.target.value) || 0);
                      const nextScales = profile.policy.scales.map((item, i) =>
                        i === idx ? { ...item, points: nextVal } : item
                      );
                      const maxGpa = Math.max(...nextScales.map((s) => s.points), 4);
                      onUpdateProfile({
                        policy: {
                          ...profile.policy,
                          presetId: "custom",
                          maxGpa,
                          scales: nextScales,
                        },
                      });
                    }}
                  />
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* Export, Import & Reset */}
        <section className={styles.modalSection}>
          <h3 className={styles.sectionTitle}>{c.backupSection}</h3>
          <input
            ref={importRef}
            hidden
            type="file"
            accept=".json,application/json"
            onChange={(e) => {
              const file = e.target.files?.[0];
              e.target.value = "";
              if (file) onImportJson(file);
            }}
          />
          <div className={styles.toolbarGroup}>
            <ActionButton size="sm" variant="secondary" onClick={onExportJson}>
              <Download size={14} /> {c.exportJson}
            </ActionButton>
            <ActionButton size="sm" variant="secondary" onClick={onExportCsv}>
              <Download size={14} /> {c.exportCsv}
            </ActionButton>
            <ActionButton
              size="sm"
              variant="secondary"
              onClick={() => importRef.current?.click()}
            >
              <Upload size={14} /> {c.importJson}
            </ActionButton>
            <ActionButton
              size="sm"
              variant="danger"
              onClick={() => setConfirmResetOpen(true)}
            >
              <RotateCcw size={14} /> {c.resetAll}
            </ActionButton>
          </div>
        </section>
      </ModalDialog>

      <ConfirmDialog
        open={confirmResetOpen}
        onClose={() => setConfirmResetOpen(false)}
        onConfirm={() => {
          setConfirmResetOpen(false);
          onClose();
          onResetAll();
        }}
        title={c.confirmResetTitle}
        description={c.confirmResetDesc}
        confirmLabel={c.resetAll}
        tone="danger"
      />

      <ConfirmDialog
        open={confirmDeleteOpen}
        onClose={() => setConfirmDeleteOpen(false)}
        onConfirm={() => {
          setConfirmDeleteOpen(false);
          onClose();
          onDeleteProfile();
        }}
        title={c.confirmDeleteProfileTitle}
        description={c.confirmDeleteProfileDesc.replace("{name}", profile.name)}
        confirmLabel={c.deleteProfile}
        tone="danger"
      />
    </>
  );
}
