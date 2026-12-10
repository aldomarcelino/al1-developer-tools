"use client";

import { useState } from "react";
import { Download, Keyboard, Shield, Trash2, Upload, X } from "lucide-react";
import { useI18n } from "@/lib/i18n/context";
import type { Translate } from "../lib/labels";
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
  t: Translate;
  onUpdatePreferences: (prefs: PlannerPreferences) => void;
  onRestoreWorkspace: (next: PlannerWorkspaceData) => void;
  onImportIcsBlocks: (blocks: PlannerWorkspaceData["blocks"]) => void;
  onClearAll: () => void;
  onClose: () => void;
}) {
  const { t: i18n } = useI18n();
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
      setStatusMsg(t("Backup restored successfully.", "Cadangan berhasil dipulihkan."));
    } catch (err) {
      setStatusMsg(err instanceof Error ? err.message : t("Invalid backup file.", "File cadangan tidak valid."));
    }
  };

  const handleIcsUpload = async (file: File) => {
    const text = await file.text();
    const preview = parseIcsPreview(text, data.blocks, data.categories[0]?.id ?? "work");
    setIcsPreview(preview);
  };

  return (
    <div className={styles.modalBackdrop} role="dialog" aria-modal="true" aria-label={t("Planner Settings", "Pengaturan Planner")}>
      <div className={`${styles.modalCard} ${styles.modalWide}`}>
        <div className={styles.sectionHeader}>
          <h2 style={{ margin: 0, fontSize: "1.15rem", fontWeight: 800 }}>
            {t("Planner Settings, Backup & Shortcuts", "Pengaturan Planner, Cadangan & Pintasan")}
          </h2>
          <button type="button" className={styles.iconBtn} onClick={onClose} aria-label={t("Close", "Tutup")}>
            <X size={16} />
          </button>
        </div>

        <div className={styles.fieldGrid}>
          <label className={styles.label}>
            {t("Start of week", "Awal minggu")}
            <select
              className={styles.select}
              value={prefs.weekStartsOn}
              onChange={(e) => updatePref("weekStartsOn", Number(e.target.value) as 0 | 1)}
            >
              <option value={1}>{t("Monday", "Senin")}</option>
              <option value={0}>{t("Sunday", "Minggu")}</option>
            </select>
          </label>

          <label className={styles.label}>
            {t("Time format", "Format waktu")}
            <select
              className={styles.select}
              value={prefs.timeFormat}
              onChange={(e) => updatePref("timeFormat", e.target.value as "12h" | "24h")}
            >
              <option value="24h">24-hour (14:00)</option>
              <option value="12h">12-hour (2:00 PM)</option>
            </select>
          </label>

          <label className={styles.label}>
            {t("Working hours start", "Jam kerja mulai")}
            <input
              type="number"
              min={0}
              max={22}
              className={styles.input}
              value={prefs.workStartHour}
              onChange={(e) => updatePref("workStartHour", parseInt(e.target.value, 10) || 8)}
            />
          </label>

          <label className={styles.label}>
            {t("Working hours end", "Jam kerja selesai")}
            <input
              type="number"
              min={1}
              max={24}
              className={styles.input}
              value={prefs.workEndHour}
              onChange={(e) => updatePref("workEndHour", parseInt(e.target.value, 10) || 18)}
            />
          </label>

          <label className={styles.label}>
            {t("Snap interval", "Interval snap")}
            <select
              className={styles.select}
              value={prefs.snapMinutes}
              onChange={(e) =>
                updatePref("snapMinutes", Number(e.target.value) as 5 | 15 | 30 | 60)
              }
            >
              <option value={5}>5 min</option>
              <option value={15}>15 min</option>
              <option value={30}>30 min</option>
              <option value={60}>60 min</option>
            </select>
          </label>

          <label style={{ display: "flex", alignItems: "center", gap: 8, fontSize: "0.85rem", fontWeight: 600, marginTop: 18 }}>
            <input
              type="checkbox"
              checked={prefs.showWeekends}
              onChange={(e) => updatePref("showWeekends", e.target.checked)}
            />
            {t("Show weekends in weekly view", "Tampilkan akhir pekan")}
          </label>
        </div>

        {/* Data & Interop */}
        <div className={styles.seoCard}>
          <div style={{ display: "flex", alignItems: "center", gap: 8, marginBottom: 8 }}>
            <Shield size={16} color="var(--palette-green)" />
            <strong>{t("Local-First Storage & Backups", "Penyimpanan Lokal & Cadangan")}</strong>
          </div>
          <p style={{ margin: "0 0 12px", fontSize: "0.82rem", color: "var(--muted)" }}>
            {t(
              "Your planner data is stored locally in this browser's IndexedDB and is never uploaded to a server. Clearing browser site data will erase local records, so export a JSON backup periodically.",
              "Data planner disimpan secara lokal di IndexedDB browser ini dan tidak pernah dikirim ke server. Menghapus data browser akan menghapus catatan lokal, jadi ekspor cadangan JSON secara berkala."
            )}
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
              {t("JSON Backup", "Cadangan JSON")}
            </button>

            <label className={styles.iconBtn} style={{ cursor: "pointer" }}>
              <Upload size={14} />
              {t("Restore JSON", "Pulihkan JSON")}
              <input
                type="file"
                accept=".json,application/json"
                hidden
                onChange={(e) => {
                  const file = e.target.files?.[0];
                  if (file) handleJsonUpload(file);
                }}
              />
            </label>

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
              {t("Export CSV", "Ekspor CSV")}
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
              {t("Export .ICS", "Ekspor .ICS")}
            </button>

            <label className={styles.iconBtn} style={{ cursor: "pointer" }}>
              <Upload size={14} />
              {t("Import .ICS", "Impor .ICS")}
              <input
                type="file"
                accept=".ics,text/calendar"
                hidden
                onChange={(e) => {
                  const file = e.target.files?.[0];
                  if (file) handleIcsUpload(file);
                }}
              />
            </label>
          </div>

          {statusMsg && (
            <div style={{ marginTop: 8, fontSize: "0.82rem", fontWeight: 700, color: "var(--palette-green)" }}>
              {statusMsg}
            </div>
          )}

          {icsPreview && (
            <div style={{ marginTop: 10, padding: 10, borderRadius: 10, background: "var(--surface-inset)", border: "1px solid var(--border)" }}>
              {!icsPreview.valid ? (
                <div style={{ color: "var(--error)", fontSize: "0.82rem" }}>{icsPreview.error}</div>
              ) : (
                <>
                  <div style={{ fontSize: "0.82rem", fontWeight: 700 }}>
                    {t(
                      `Found ${icsPreview.events.length} event(s) (${icsPreview.events.filter((e) => !e.isDuplicate).length} new).`,
                      `Ditemukan ${icsPreview.events.length} acara (${icsPreview.events.filter((e) => !e.isDuplicate).length} baru).`
                    )}
                  </div>
                  {icsPreview.unsupportedProperties.length > 0 && (
                    <div style={{ fontSize: "0.75rem", color: "var(--muted)" }}>
                      {t("Unsupported ICS properties skipped:", "Properti ICS tidak didukung:")}{" "}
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
                        setStatusMsg(t(`Imported ${fresh.length} event(s).`, `Mengimpor ${fresh.length} acara.`));
                      }}
                    >
                      {t("Import New Events", "Impor Acara Baru")}
                    </button>
                    <button
                      type="button"
                      className={styles.iconBtn}
                      onClick={() => setIcsPreview(null)}
                    >
                      {t("Cancel", "Batal")}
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
            <strong>{t("Keyboard Shortcuts", "Pintasan Keyboard")}</strong>
          </div>
          <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(210px, 1fr))", gap: 6 }}>
            {i18n.planner.shortcuts.map((s) => (
              <div key={s.key} style={{ display: "flex", justifyContent: "space-between", fontSize: "0.8rem" }}>
                <span style={{ color: "var(--muted)" }}>{s.label}</span>
                <kbd className={styles.badge}>{s.key}</kbd>
              </div>
            ))}
          </div>
        </div>

        {/* Clear all data */}
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: 8 }}>
          {!confirmClear ? (
            <button
              type="button"
              className={styles.iconBtn}
              style={{ color: "var(--error)" }}
              onClick={() => setConfirmClear(true)}
            >
              <Trash2 size={14} />
              {t("Clear all planner data", "Hapus semua data planner")}
            </button>
          ) : (
            <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
              <span style={{ fontSize: "0.82rem", color: "var(--error)", fontWeight: 700 }}>
                {t("Erase everything permanently?", "Hapus permanen semua data?")}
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
                {t("Yes, clear all", "Ya, hapus semua")}
              </button>
              <button
                type="button"
                className={styles.iconBtn}
                onClick={() => setConfirmClear(false)}
              >
                {t("Cancel", "Batal")}
              </button>
            </div>
          )}
          <button type="button" className={styles.iconBtn} onClick={onClose}>
            {t("Done", "Selesai")}
          </button>
        </div>
      </div>
    </div>
  );
}
