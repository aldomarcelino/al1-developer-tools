"use client";

import { useStagedToolFile, type StagedToolFile } from "@/hooks/use-tool-file";
import { ConfirmFileRestore } from "@/components/ui/confirm-file-restore";
import { ActionButton } from "@/components/ui/action-button";
import { Checkbox } from "@/components/ui/checkbox";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { CustomSelect } from "@/components/ui/custom-select";
import { DropArea } from "@/components/ui/drop-area";
import { ModalDialog } from "@/components/ui/modal-dialog";
import { NumberInput } from "@/components/ui/number-input";
import { useShortcutModifier } from "@/hooks/use-shortcut-modifier";
import { formatMessage } from "@/lib/i18n/format-message";
import { useRef, useState } from "react";
import { Download, Keyboard, Shield, Trash2, Upload } from "lucide-react";
import type { PlannerMessages } from "../lib/labels";
import {
  exportTasksCsv,
  exportWorkspaceJson,
  parseAndValidateBackupJson,
} from "../lib/exports";
import { exportBlocksToIcs, parseIcsPreview, type IcsImportPreview } from "../lib/ics";
import type { PlannerPreferences, PlannerWorkspaceData } from "../lib/model";
import styles from "../styles.module.css";

function downloadText(content: string, filename: string, mime: string) {
  const blob = new Blob([content], { type: mime });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  a.click();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export function SettingsModal({
  stagedFile,
  data,
  locale,
  t,
  onUpdatePreferences,
  onRestoreWorkspace,
  onImportIcsBlocks,
  onClearAll,
  onClose,
}: {
  stagedFile?: StagedToolFile;
  data: PlannerWorkspaceData;
  locale: "en" | "id";
  t: PlannerMessages;
  onUpdatePreferences: (prefs: PlannerPreferences) => void;
  onRestoreWorkspace: (next: PlannerWorkspaceData) => void;
  onImportIcsBlocks: (blocks: PlannerWorkspaceData["blocks"]) => void;
  onClearAll: () => void;
  onClose: () => void;
}) {
  const jsonInputRef = useRef<HTMLInputElement>(null);
  const modifier = useShortcutModifier();
  const icsInputRef = useRef<HTMLInputElement>(null);
  const [prefs, setPrefs] = useState<PlannerPreferences>(data.preferences);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);
  const [icsPreview, setIcsPreview] = useState<IcsImportPreview | null>(null);
  const [confirmClear, setConfirmClear] = useState(false);

  const updatePref = <K extends keyof PlannerPreferences>(
    key: K,
    value: PlannerPreferences[K]
  ) => {
    setPrefs((prev) => {
      const next = { ...prev, [key]: value };
      if (next.workEndHour <= next.workStartHour) {
        next.workEndHour = Math.min(24, next.workStartHour + 1);
      }
      onUpdatePreferences(next);
      return next;
    });
  };

  const handleJsonUpload = async (file: File) => {
    try {
      const text = await file.text();
      const restored = parseAndValidateBackupJson(text);
      onRestoreWorkspace(restored);
      setStatusMsg(t.backupRestoredSuccessfully);
    } catch {
      setStatusMsg(t.invalidBackupFile);
    }
  };

  const handleIcsUpload = async (file: File) => {
    const text = await file.text();
    const preview = parseIcsPreview(text, data.blocks, data.categories[0]?.id ?? "work");
    setIcsPreview(preview);
  };

  const [incomingBackup, setIncomingBackup] = useState<File>();
  useStagedToolFile(stagedFile, (file, mode) => {
    if (mode === "backup") setIncomingBackup(file);
    else void handleIcsUpload(file).catch(() => setStatusMsg(t.invalidBackupFile));
  });

  return (
    <>
      <ConfirmFileRestore
        file={incomingBackup}
        onClose={() => setIncomingBackup(undefined)}
        onRestore={(file) => void handleJsonUpload(file)}
      />
      <ModalDialog
        open
        onClose={onClose}
        maxWidth={860}
        ariaLabel={t.plannerSettingsTitle}
        title={t.plannerSettingsBackupShortcuts}
      >
        <div className={styles.modalBodyStack}>
          <div className={styles.fieldGrid}>
            <CustomSelect
              label={t.startOfWeek}
              value={String(prefs.weekStartsOn)}
              onChange={(value) => updatePref("weekStartsOn", Number(value) as 0 | 1)}
              layout="stacked"
              options={[
                { value: "1", label: t.monday },
                { value: "0", label: t.sunday },
              ]}
            />

            <CustomSelect
              label={t.timeFormat}
              value={prefs.timeFormat}
              onChange={(value) => updatePref("timeFormat", value as "12h" | "24h")}
              layout="stacked"
              options={[
                { value: "24h", label: "24-hour (14:00)" },
                { value: "12h", label: "12-hour (2:00 PM)" },
              ]}
            />

            <NumberInput
              label={t.workingHoursStart}
              min={0}
              max={22}
              value={prefs.workStartHour}
              onChange={(e) =>
                updatePref("workStartHour", parseInt(e.target.value, 10) || 8)
              }
            />

            <NumberInput
              label={t.workingHoursEnd}
              min={1}
              max={24}
              value={prefs.workEndHour}
              onChange={(e) =>
                updatePref("workEndHour", parseInt(e.target.value, 10) || 18)
              }
            />

            <CustomSelect
              label={t.snapInterval}
              value={String(prefs.snapMinutes)}
              onChange={(value) =>
                updatePref("snapMinutes", Number(value) as 5 | 15 | 30 | 60)
              }
              layout="stacked"
              options={[
                { value: "5", label: "5 min" },
                { value: "15", label: "15 min" },
                { value: "30", label: "30 min" },
                { value: "60", label: "60 min" },
              ]}
            />

            <label className={styles.checkboxLabel}>
              <Checkbox
                checked={prefs.showWeekends}
                onChange={(e) => updatePref("showWeekends", e.target.checked)}
              />
              {t.showWeekendsInWeeklyView}
            </label>
          </div>

          <div className={styles.seoCard}>
            <div className={styles.sidebarTitleWithIcon} style={{ marginBottom: 8 }}>
              <Shield size={16} color="var(--palette-green)" aria-hidden="true" />
              <strong>{t.localFirstStorageBackups}</strong>
            </div>
            <p style={{ marginBottom: 12 }}>{t.yourPlannerDataIsStored}</p>

            <div className={styles.modalFooterGroup}>
              <ActionButton
                size="sm"
                onClick={() =>
                  downloadText(
                    exportWorkspaceJson(data),
                    `ramupod-planner-backup-${new Date().toISOString().slice(0, 10)}.json`,
                    "application/json"
                  )
                }
              >
                <Download size={14} aria-hidden="true" />
                {t.jsonBackup}
              </ActionButton>

              <ActionButton size="sm" onClick={() => jsonInputRef.current?.click()}>
                <Upload size={14} aria-hidden="true" />
                {t.restoreJson}
              </ActionButton>
              <DropArea
                hidden
                inputRef={jsonInputRef}
                accept=".json,application/json"
                title={t.restoreJson}
                onFiles={([file]) => {
                  if (file) void handleJsonUpload(file);
                }}
              />

              <ActionButton
                size="sm"
                onClick={() =>
                  downloadText(
                    exportTasksCsv(data.tasks, data.categories, locale),
                    `ramupod-planner-tasks-${new Date().toISOString().slice(0, 10)}.csv`,
                    "text/csv"
                  )
                }
              >
                <Download size={14} aria-hidden="true" />
                {t.exportCsv}
              </ActionButton>

              <ActionButton
                size="sm"
                onClick={() =>
                  downloadText(
                    exportBlocksToIcs(data.blocks),
                    `ramupod-planner-${new Date().toISOString().slice(0, 10)}.ics`,
                    "text/calendar"
                  )
                }
              >
                <Download size={14} aria-hidden="true" />
                {t.exportIcs}
              </ActionButton>

              <ActionButton size="sm" onClick={() => icsInputRef.current?.click()}>
                <Upload size={14} aria-hidden="true" />
                {t.importIcs}
              </ActionButton>
              <DropArea
                hidden
                inputRef={icsInputRef}
                accept=".ics,text/calendar"
                title={t.importIcs}
                onFiles={([file]) => {
                  if (file) void handleIcsUpload(file);
                }}
              />
            </div>

            {statusMsg && <div className={styles.statusBanner}>{statusMsg}</div>}

            {icsPreview && (
              <div className={styles.icsPreviewBox}>
                {!icsPreview.valid ? (
                  <div className={styles.icsErrorText}>{t.invalidCalendarFile}</div>
                ) : (
                  <>
                    <div className={styles.icsSummaryText}>
                      {formatMessage(t.icsImportSummary, {
                        count: icsPreview.events.length,
                        newCount: icsPreview.events.filter((e) => !e.isDuplicate).length,
                      })}
                    </div>
                    {icsPreview.unsupportedProperties.length > 0 && (
                      <div className={styles.icsUnsupportedText}>
                        {t.unsupportedIcsPropertiesSkipped}{" "}
                        {icsPreview.unsupportedProperties.join(", ")}
                      </div>
                    )}
                    <div className={styles.modalFooterGroup} style={{ marginTop: 8 }}>
                      <ActionButton
                        variant="primary"
                        size="sm"
                        onClick={() => {
                          const fresh = icsPreview.events
                            .filter((e) => !e.isDuplicate)
                            .map((e) => e.block);
                          onImportIcsBlocks(fresh);
                          setIcsPreview(null);
                          setStatusMsg(
                            t.eventsImported.replace("{count}", () =>
                              String(fresh.length)
                            )
                          );
                        }}
                      >
                        {t.importNewEvents}
                      </ActionButton>
                      <ActionButton size="sm" onClick={() => setIcsPreview(null)}>
                        {t.cancel}
                      </ActionButton>
                    </div>
                  </>
                )}
              </div>
            )}
          </div>

          <div className={styles.seoCard}>
            <div className={styles.sidebarTitleWithIcon} style={{ marginBottom: 8 }}>
              <Keyboard size={16} aria-hidden="true" />
              <strong>{t.keyboardShortcuts}</strong>
            </div>
            <div className={styles.shortcutsGrid}>
              {t.shortcuts.map((s) => (
                <div key={s.key} className={styles.shortcutRow}>
                  <span className={styles.shortcutLabel}>{s.label}</span>
                  <kbd className={styles.badge}>{formatMessage(s.key, { modifier })}</kbd>
                </div>
              ))}
            </div>
          </div>

          <div className={styles.modalFooterBetween}>
            <ActionButton size="sm" dangerHover onClick={() => setConfirmClear(true)}>
              <Trash2 size={14} aria-hidden="true" />
              {t.clearAllPlannerData}
            </ActionButton>
            <ActionButton size="sm" onClick={onClose}>
              {t.doneButton}
            </ActionButton>
          </div>
        </div>
      </ModalDialog>

      <ConfirmDialog
        open={confirmClear}
        onClose={() => setConfirmClear(false)}
        onConfirm={() => {
          onClearAll();
          setConfirmClear(false);
          onClose();
        }}
        title={t.clearAllPlannerData}
        description={t.eraseEverythingPermanently}
        confirmLabel={t.yesClearAll}
        cancelLabel={t.cancel}
        tone="danger"
      />
    </>
  );
}
