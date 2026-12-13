"use client";

import { formatMessage } from "@/lib/i18n/format-message";
import { CustomSelect } from "@/components/ui/custom-select";
import { Checkbox } from "@/components/ui/checkbox";
import { TextField } from "@/components/ui/text-field";
import { ActionButton } from "@/components/ui/action-button";
import { DropArea } from "@/components/ui/drop-area";
import { useRef, useState } from "react";
import { Download, Keyboard, Shield, Trash2, Upload, X } from "lucide-react";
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
  data,
  locale,
  t,
  onUpdatePreferences,
  onRestoreWorkspace,
  onImportIcsBlocks,
  onClearAll,
  onClose,
}: {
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

  return (
    <div
      className={styles.modalBackdrop}
      role="dialog"
      aria-modal="true"
      aria-label={t.plannerSettingsTitle}
    >
      <div className={`${styles.modalCard} ${styles.modalWide}`}>
        <div className={styles.sectionHeader}>
          <h2 style={{ margin: 0, fontSize: "1.15rem", fontWeight: 800 }}>
            {t.plannerSettingsBackupShortcuts}
          </h2>
          <button
            type="button"
            className={styles.iconBtn}
            onClick={onClose}
            aria-label={t.close}
          >
            <X size={16} />
          </button>
        </div>

        <div className={styles.fieldGrid}>
          <CustomSelect
            variant="basic"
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
            variant="basic"
            label={t.timeFormat}
            value={prefs.timeFormat}
            onChange={(value) => updatePref("timeFormat", value as "12h" | "24h")}
            layout="stacked"
            options={[
              { value: "24h", label: "24-hour (14:00)" },
              { value: "12h", label: "12-hour (2:00 PM)" },
            ]}
          />

          <TextField
            variant="basic"
            label={t.workingHoursStart}
            type="number"
            min={0}
            max={22}
            value={prefs.workStartHour}
            onChange={(e) =>
              updatePref("workStartHour", parseInt(e.target.value, 10) || 8)
            }
          />

          <TextField
            variant="basic"
            label={t.workingHoursEnd}
            type="number"
            min={1}
            max={24}
            value={prefs.workEndHour}
            onChange={(e) =>
              updatePref("workEndHour", parseInt(e.target.value, 10) || 18)
            }
          />

          <CustomSelect
            variant="basic"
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

          <label
            style={{
              display: "flex",
              alignItems: "center",
              gap: 8,
              fontSize: "0.85rem",
              fontWeight: 600,
              marginTop: 18,
            }}
          >
            <Checkbox
              checked={prefs.showWeekends}
              onChange={(e) => updatePref("showWeekends", e.target.checked)}
            />
            {t.showWeekendsInWeeklyView}
          </label>
        </div>

        {/* Data & Interop */}
        <div className={styles.seoCard}>
          <div style={{ display: "flex", alignItems: "center", gap: 8, marginBottom: 8 }}>
            <Shield size={16} color="var(--palette-green)" />
            <strong>{t.localFirstStorageBackups}</strong>
          </div>
          <p style={{ margin: "0 0 12px", fontSize: "0.82rem", color: "var(--muted)" }}>
            {t.yourPlannerDataIsStored}
          </p>

          <div style={{ display: "flex", flexWrap: "wrap", gap: 8 }}>
            <button
              type="button"
              className={styles.iconBtn}
              onClick={() =>
                downloadText(
                  exportWorkspaceJson(data),
                  `ramupod-planner-backup-${new Date().toISOString().slice(0, 10)}.json`,
                  "application/json"
                )
              }
            >
              <Download size={14} />
              {t.jsonBackup}
            </button>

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

            <button
              type="button"
              className={styles.iconBtn}
              onClick={() =>
                downloadText(
                  exportTasksCsv(data.tasks, data.categories, locale),
                  `ramupod-planner-tasks-${new Date().toISOString().slice(0, 10)}.csv`,
                  "text/csv"
                )
              }
            >
              <Download size={14} />
              {t.exportCsv}
            </button>

            <button
              type="button"
              className={styles.iconBtn}
              onClick={() =>
                downloadText(
                  exportBlocksToIcs(data.blocks),
                  `ramupod-planner-${new Date().toISOString().slice(0, 10)}.ics`,
                  "text/calendar"
                )
              }
            >
              <Download size={14} />
              {t.exportIcs}
            </button>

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

          {statusMsg && (
            <div
              style={{
                marginTop: 8,
                fontSize: "0.82rem",
                fontWeight: 700,
                color: "var(--palette-green)",
              }}
            >
              {statusMsg}
            </div>
          )}

          {icsPreview && (
            <div
              style={{
                marginTop: 10,
                padding: 10,
                borderRadius: 10,
                background: "var(--surface-inset)",
                border: "1px solid var(--border)",
              }}
            >
              {!icsPreview.valid ? (
                <div style={{ color: "var(--error)", fontSize: "0.82rem" }}>
                  {t.invalidCalendarFile}
                </div>
              ) : (
                <>
                  <div style={{ fontSize: "0.82rem", fontWeight: 700 }}>
                    {formatMessage(t.icsImportSummary, {
                      count: icsPreview.events.length,
                      newCount: icsPreview.events.filter((e) => !e.isDuplicate).length,
                    })}
                  </div>
                  {icsPreview.unsupportedProperties.length > 0 && (
                    <div style={{ fontSize: "0.75rem", color: "var(--muted)" }}>
                      {t.unsupportedIcsPropertiesSkipped}{" "}
                      {icsPreview.unsupportedProperties.join(", ")}
                    </div>
                  )}
                  <div style={{ display: "flex", gap: 8, marginTop: 8 }}>
                    <button
                      type="button"
                      className={styles.primaryBtn}
                      onClick={() => {
                        const fresh = icsPreview.events
                          .filter((e) => !e.isDuplicate)
                          .map((e) => e.block);
                        onImportIcsBlocks(fresh);
                        setIcsPreview(null);
                        setStatusMsg(
                          t.eventsImported.replace("{count}", () => String(fresh.length))
                        );
                      }}
                    >
                      {t.importNewEvents}
                    </button>
                    <button
                      type="button"
                      className={styles.iconBtn}
                      onClick={() => setIcsPreview(null)}
                    >
                      {t.cancel}
                    </button>
                  </div>
                </>
              )}
            </div>
          )}
        </div>

        {/* Keyboard shortcuts */}
        <div className={styles.seoCard}>
          <div style={{ display: "flex", alignItems: "center", gap: 8, marginBottom: 8 }}>
            <Keyboard size={16} />
            <strong>{t.keyboardShortcuts}</strong>
          </div>
          <div
            style={{
              display: "grid",
              gridTemplateColumns: "repeat(auto-fit, minmax(210px, 1fr))",
              gap: 6,
            }}
          >
            {t.shortcuts.map((s) => (
              <div
                key={s.key}
                style={{
                  display: "flex",
                  justifyContent: "space-between",
                  fontSize: "0.8rem",
                }}
              >
                <span style={{ color: "var(--muted)" }}>{s.label}</span>
                <kbd className={styles.badge}>{s.key}</kbd>
              </div>
            ))}
          </div>
        </div>

        {/* Clear all data */}
        <div
          style={{
            display: "flex",
            justifyContent: "space-between",
            alignItems: "center",
            flexWrap: "wrap",
            gap: 8,
          }}
        >
          {!confirmClear ? (
            <button
              type="button"
              className={styles.iconBtn}
              style={{ color: "var(--error)" }}
              onClick={() => setConfirmClear(true)}
            >
              <Trash2 size={14} />
              {t.clearAllPlannerData}
            </button>
          ) : (
            <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
              <span
                style={{ fontSize: "0.82rem", color: "var(--error)", fontWeight: 700 }}
              >
                {t.eraseEverythingPermanently}
              </span>
              <button
                type="button"
                className={styles.primaryBtn}
                onClick={() => {
                  onClearAll();
                  setConfirmClear(false);
                  onClose();
                }}
              >
                {t.yesClearAll}
              </button>
              <button
                type="button"
                className={styles.iconBtn}
                onClick={() => setConfirmClear(false)}
              >
                {t.cancel}
              </button>
            </div>
          )}
          <button type="button" className={styles.iconBtn} onClick={onClose}>
            {t.doneButton}
          </button>
        </div>
      </div>
    </div>
  );
}
