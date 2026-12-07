/* eslint-disable @next/next/no-img-element -- Local canvas data URLs stay in browser. */
"use client";

import React, { useEffect, useState } from "react";
import {
  CalendarPlus,
  Check,
  Copy,
  Download,
  FileDown,
  FileUp,
  Image as ImageIcon,
  Printer,
  Share2,
  Smartphone,
  Trash2,
} from "lucide-react";
import {
  DEFAULT_WALLPAPER_CONFIG,
  exportScheduleImageBlob,
  exportSchedulePdfBlob,
  PRINT_PAPERS,
  renderScheduleToCanvas,
  WALLPAPER_PRESETS,
  type PrintPaperId,
  type WallpaperConfig,
  type WallpaperLayoutMode,
  type WallpaperPresetId,
} from "../lib/canvas-export";
import {
  commitImportedRows,
  exportScheduleToCsv,
  exportScheduleToFormattedText,
  exportScheduleToIcs,
  parseManualScheduleLines,
  parseScheduleCsv,
  previewCsvRows,
  SAMPLE_CSV_TEMPLATE,
  type ImportedRowPreview,
} from "../lib/import-export";
import { parseScheduleBackupJson } from "../lib/storage";
import type { ScheduleDocument } from "../lib/types";
import { downloadBlob } from "@/lib/browser/download";
import { SegmentedTabs } from "@/components/ui/segmented-tabs";
import { CustomSelect } from "@/components/ui/custom-select";
import { DatePicker } from "@/components/ui/date-picker";
import { NumberInput } from "@/components/ui/number-input";
import { RangeInput } from "@/components/ui/range-input";
import { Checkbox } from "@/components/ui/checkbox";
import { DropArea } from "@/components/ui/drop-area";
import { ActionButton } from "@/components/ui/action-button";
import styles from "../styles.module.css";

export type StudioSubTab = "wallpaper" | "print" | "calendar" | "import";

interface ExportShareStudioProps {
  initialTab?: StudioSubTab;
  schedule: ScheduleDocument;
  allSchedules: ScheduleDocument[];
  onImportIntoSchedule: (courses: ScheduleDocument["courses"], sessions: ScheduleDocument["sessions"]) => void;
  onRestoreBackup: (schedules: ScheduleDocument[]) => void;
  onDeleteAllData: () => void;
  onNotify: (msg: string, variant?: "success" | "error" | "info") => void;
}

export function ExportShareStudio({
  initialTab = "wallpaper",
  schedule,
  allSchedules,
  onImportIntoSchedule,
  onRestoreBackup,
  onDeleteAllData,
  onNotify,
}: ExportShareStudioProps) {
  const [tab, setTab] = useState<StudioSubTab>(initialTab);

  // Wallpaper state
  const [wallpaper, setWallpaper] = useState<WallpaperConfig>(DEFAULT_WALLPAPER_CONFIG);
  const [deviceView, setDeviceView] = useState<"lock" | "home" | "full">("lock");
  const [showSafeGuides, setShowSafeGuides] = useState(true);
  const [previewUrl, setPreviewUrl] = useState<string>("");
  const [imgFormat, setImgFormat] = useState<"png" | "jpeg" | "webp">("png");
  const [transparentImg, setTransparentImg] = useState(false);
  const [filename, setFilename] = useState("class-schedule");
  const [exporting, setExporting] = useState(false);

  // Print & PDF state
  const [paper, setPaper] = useState<PrintPaperId>("a4");
  const [orientation, setOrientation] = useState<"landscape" | "portrait">("landscape");
  const [grayscale, setGrayscale] = useState(false);

  // ICS state
  const [reminderMin, setReminderMin] = useState("15");
  const [copiedText, setCopiedText] = useState(false);

  // Import state
  const [manualText, setManualText] = useState(
    "Monday, 08:00, 10:00, Web Programming, Room 301\nWednesday, 13:00-15:00, Database Lab, Lab 2"
  );
  const [importPreview, setImportPreview] = useState<ImportedRowPreview[]>([]);

  useEffect(() => {
    setTab(initialTab);
  }, [initialTab]);

  // Render live wallpaper preview whenever schedule or wallpaper config changes
  useEffect(() => {
    if (tab !== "wallpaper") return;
    let active = true;
    const scale = Math.min(0.4, 340 / Math.max(320, wallpaper.width));
    renderScheduleToCanvas(schedule, wallpaper, {
      transparentBg: transparentImg && imgFormat !== "jpeg",
      scale,
    })
      .then((canvas) => {
        if (active) setPreviewUrl(canvas.toDataURL("image/png"));
      })
      .catch(() => {
        // Ignore transient preview errors
      });
    return () => {
      active = false;
    };
  }, [tab, schedule, wallpaper, transparentImg, imgFormat]);

  const handlePresetChange = (id: WallpaperPresetId) => {
    const preset = WALLPAPER_PRESETS.find((p) => p.id === id);
    if (!preset) return;
    setWallpaper((prev) => ({
      ...prev,
      presetId: id,
      width: preset.width,
      height: preset.height,
      layout: preset.height >= preset.width ? "stacked-cards" : "compact-grid",
    }));
  };

  const handleBgUpload = async (files: File[]) => {
    const file = files[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === "string") {
        setWallpaper((w) => ({ ...w, bgImageDataUrl: reader.result as string }));
        onNotify("Custom background image loaded.", "info");
      }
    };
    reader.readAsDataURL(file);
  };

  const handleDownloadWallpaper = async () => {
    setExporting(true);
    try {
      const blob = await exportScheduleImageBlob(schedule, wallpaper, imgFormat, transparentImg);
      downloadBlob(blob, `${filename || "class-schedule"}.${imgFormat === "jpeg" ? "jpg" : imgFormat}`);
      onNotify(`Exported ${imgFormat.toUpperCase()} (${wallpaper.width}×${wallpaper.height}).`, "success");
    } catch (err) {
      onNotify(err instanceof Error ? err.message : "Image export failed.", "error");
    } finally {
      setExporting(false);
    }
  };

  const handleCopyImage = async () => {
    try {
      if (typeof ClipboardItem === "undefined" || !navigator.clipboard?.write) {
        throw new Error("Clipboard image copy is not supported in this browser.");
      }
      const blob = await exportScheduleImageBlob(schedule, wallpaper, "png", transparentImg);
      await navigator.clipboard.write([new ClipboardItem({ "image/png": blob })]);
      onNotify("Schedule image copied to clipboard.", "success");
    } catch (err) {
      onNotify(err instanceof Error ? err.message : "Clipboard copy failed.", "error");
    }
  };

  const handleExportPdf = async () => {
    setExporting(true);
    try {
      const blob = await exportSchedulePdfBlob(schedule, paper, orientation, grayscale);
      downloadBlob(blob, `${filename || "class-schedule"}-${paper}.pdf`);
      onNotify("Print-ready PDF exported.", "success");
    } catch (err) {
      onNotify(err instanceof Error ? err.message : "PDF export failed.", "error");
    } finally {
      setExporting(false);
    }
  };

  const handleDownloadIcs = () => {
    const res = exportScheduleToIcs(schedule, {
      reminderMinutes: Number(reminderMin) || 0,
    });
    if (res.error) {
      onNotify(res.error, "error");
      return;
    }
    downloadBlob(new Blob([res.ics], { type: "text/calendar;charset=utf-8" }), `${filename || "schedule"}.ics`);
    onNotify("ICS calendar file exported. Import it into Apple, Google, or Outlook Calendar.", "success");
  };

  const handleImportCsv = async (files: File[]) => {
    const file = files[0];
    if (!file) return;
    const text = await file.text();
    const parsed = parseScheduleCsv(text);
    if (parsed.error && parsed.rows.length === 0) {
      onNotify(parsed.error, "error");
      return;
    }
    setImportPreview(previewCsvRows(parsed.rows, parsed.mapping));
  };

  const handleImportBackup = async (files: File[]) => {
    const file = files[0];
    if (!file) return;
    const text = await file.text();
    const parsed = parseScheduleBackupJson(text);
    if (parsed.error) {
      onNotify(parsed.error, "error");
      return;
    }
    onRestoreBackup(parsed.schedules);
    onNotify(`Restored ${parsed.schedules.length} schedule(s) from JSON backup.`, "success");
  };

  const isPortrait = wallpaper.height >= wallpaper.width;
  const frameW = isPortrait ? 260 : 380;
  const frameH = Math.round((frameW * wallpaper.height) / Math.max(1, wallpaper.width));
  const safeTopPct = Math.round((wallpaper.topSafePx / Math.max(1, wallpaper.height)) * 100);
  const safeBotPct = Math.round((wallpaper.bottomSafePx / Math.max(1, wallpaper.height)) * 100);

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: "16px" }}>
      <div className={styles.topToolbar}>
        <SegmentedTabs<StudioSubTab>
          size="sm"
          ariaLabel="Export & Import Studio"
          value={tab}
          onChange={setTab}
          options={[
            { value: "wallpaper", label: <><Smartphone size={14} /> Wallpaper & Image</> },
            { value: "print", label: <><Printer size={14} /> Print & PDF</> },
            { value: "calendar", label: <><CalendarPlus size={14} /> ICS & Share</> },
            { value: "import", label: <><FileUp size={14} /> Import</> },
          ]}
        />
      </div>

      {/* WALLPAPER & IMAGE EXPORT */}
      {tab === "wallpaper" && (
        <div className={styles.studioGrid}>
          <section className={styles.mainPanel}>
            <div className={styles.panelHeader}>
              <h2 className={styles.panelTitle}>
                <ImageIcon size={16} /> Wallpaper & Image Studio
              </h2>
            </div>

            <div className={styles.grid2}>
              <CustomSelect
                label="Size Preset"
                layout="stacked"
                value={wallpaper.presetId}
                onChange={(v) => handlePresetChange(v as WallpaperPresetId)}
                options={WALLPAPER_PRESETS.map((p) => ({ value: p.id, label: p.label }))}
              />
              <CustomSelect
                label="Layout Mode"
                layout="stacked"
                value={wallpaper.layout}
                onChange={(v) => setWallpaper((w) => ({ ...w, layout: v as WallpaperLayoutMode }))}
                options={[
                  { value: "stacked-cards", label: "Stacked Weekday Cards" },
                  { value: "vertical-agenda", label: "Vertical Daily Agenda" },
                  { value: "compact-grid", label: "Compact Weekly Grid" },
                  { value: "bento", label: "Bento Schedule" },
                  { value: "minimal-text", label: "Minimal Text" },
                ]}
              />
            </div>

            {wallpaper.presetId === "custom" && (
              <div className={styles.grid2}>
                <div className={styles.field}>
                  <label className={styles.label} htmlFor="wp-w">Width (px)</label>
                  <NumberInput
                    id="wp-w"
                    className={styles.input}
                    min={400}
                    max={4096}
                    value={wallpaper.width}
                    onChange={(e) => setWallpaper((w) => ({ ...w, width: Number(e.target.value) || 1080 }))}
                  />
                </div>
                <div className={styles.field}>
                  <label className={styles.label} htmlFor="wp-h">Height (px)</label>
                  <NumberInput
                    id="wp-h"
                    className={styles.input}
                    min={400}
                    max={4096}
                    value={wallpaper.height}
                    onChange={(e) => setWallpaper((w) => ({ ...w, height: Number(e.target.value) || 1920 }))}
                  />
                </div>
              </div>
            )}

            <div className={styles.grid2}>
              <div className={styles.field}>
                <label className={styles.label} htmlFor="wp-title">Wallpaper Title</label>
                <input
                  id="wp-title"
                  type="text"
                  className={styles.input}
                  placeholder={schedule.settings.name}
                  value={wallpaper.customTitle}
                  onChange={(e) => setWallpaper((w) => ({ ...w, customTitle: e.target.value }))}
                />
              </div>
              <div className={styles.field}>
                <label className={styles.label} htmlFor="wp-quote">Motivational Quote</label>
                <input
                  id="wp-quote"
                  type="text"
                  className={styles.input}
                  value={wallpaper.quote}
                  onChange={(e) => setWallpaper((w) => ({ ...w, quote: e.target.value }))}
                />
              </div>
            </div>

            {isPortrait && (
              <div className={styles.grid2}>
                <div className={styles.field}>
                  <span className={styles.label}>Top Safe Area ({wallpaper.topSafePx}px)</span>
                  <RangeInput
                    min={60}
                    max={720}
                    step={20}
                    value={wallpaper.topSafePx}
                    onChange={(e) => setWallpaper((w) => ({ ...w, topSafePx: Number(e.target.value) }))}
                  />
                </div>
                <div className={styles.field}>
                  <span className={styles.label}>Bottom Safe Area ({wallpaper.bottomSafePx}px)</span>
                  <RangeInput
                    min={40}
                    max={420}
                    step={20}
                    value={wallpaper.bottomSafePx}
                    onChange={(e) => setWallpaper((w) => ({ ...w, bottomSafePx: Number(e.target.value) }))}
                  />
                </div>
              </div>
            )}

            <DropArea
              title={wallpaper.bgImageDataUrl ? "Replace background image" : "Optional custom background image"}
              accept="image/*"
              onFiles={handleBgUpload}
            />
            {wallpaper.bgImageDataUrl && (
              <div className={styles.toolbarGroup} style={{ justifyContent: "space-between" }}>
                <div className={styles.field} style={{ flex: 1 }}>
                  <span className={styles.label}>Readability Overlay</span>
                  <RangeInput
                    min={0}
                    max={0.85}
                    step={0.05}
                    value={wallpaper.textOverlayOpacity}
                    onChange={(e) =>
                      setWallpaper((w) => ({ ...w, textOverlayOpacity: Number(e.target.value) }))
                    }
                  />
                </div>
                <ActionButton
                  size="sm"
                  variant="ghost"
                  onClick={() => setWallpaper((w) => ({ ...w, bgImageDataUrl: undefined }))}
                >
                  Remove Image
                </ActionButton>
              </div>
            )}

            <div className={styles.grid3}>
              <div className={styles.field}>
                <label className={styles.label} htmlFor="exp-fname">Filename</label>
                <input
                  id="exp-fname"
                  type="text"
                  className={styles.input}
                  value={filename}
                  onChange={(e) => setFilename(e.target.value)}
                />
              </div>
              <CustomSelect
                label="Format"
                layout="stacked"
                value={imgFormat}
                onChange={(v) => setImgFormat(v as "png" | "jpeg" | "webp")}
                options={[
                  { value: "png", label: "PNG" },
                  { value: "jpeg", label: "JPG" },
                  { value: "webp", label: "WebP" },
                ]}
              />
              <div style={{ display: "flex", alignItems: "flex-end" }}>
                <label className={styles.checkboxLabel}>
                  <Checkbox
                    checked={transparentImg}
                    disabled={imgFormat === "jpeg"}
                    onChange={(e) => setTransparentImg(e.target.checked)}
                  />
                  <span>Transparent BG</span>
                </label>
              </div>
            </div>

            <div className={styles.toolbarGroup}>
              <ActionButton variant="primary" loading={exporting} onClick={handleDownloadWallpaper}>
                <Download size={15} /> Download {imgFormat.toUpperCase()}
              </ActionButton>
              <ActionButton onClick={handleCopyImage}>
                <Copy size={15} /> Copy Image
              </ActionButton>
            </div>
          </section>

          {/* Device Frame Preview */}
          <section className={styles.mainPanel}>
            <div className={styles.panelHeader}>
              <h2 className={styles.panelTitle}>
                Preview ({wallpaper.width} × {wallpaper.height})
              </h2>
              <div className={styles.toolbarGroup}>
                <SegmentedTabs<"lock" | "home" | "full">
                  size="sm"
                  value={deviceView}
                  onChange={setDeviceView}
                  options={[
                    { value: "lock", label: "Lock Screen" },
                    { value: "home", label: "Home" },
                    { value: "full", label: "Raw" },
                  ]}
                />
              </div>
            </div>

            {isPortrait && deviceView !== "full" && (
              <label className={styles.checkboxLabel}>
                <Checkbox checked={showSafeGuides} onChange={(e) => setShowSafeGuides(e.target.checked)} />
                <span>Show approximate lock-screen safe area guides (never exported)</span>
              </label>
            )}

            <div className={styles.deviceFrameStage}>
              <div
                className={deviceView === "full" ? undefined : styles.phoneMockup}
                style={{
                  width: `${frameW}px`,
                  height: `${frameH}px`,
                  borderRadius: deviceView === "full" ? "12px" : isPortrait ? "28px" : "12px",
                  position: "relative",
                  overflow: "hidden",
                }}
              >
                {previewUrl && (
                  <img
                    src={previewUrl}
                    alt="Schedule wallpaper preview"
                    style={{ width: "100%", height: "100%", objectFit: "cover", display: "block" }}
                  />
                )}
                {deviceView === "lock" && isPortrait && (
                  <div className={styles.lockClockOverlay}>
                    <div style={{ fontSize: "32px", fontWeight: 800, lineHeight: 1 }}>09:41</div>
                    <div style={{ fontSize: "11px", fontWeight: 600 }}>Monday, 7 September</div>
                  </div>
                )}
                {isPortrait && deviceView !== "full" && showSafeGuides && (
                  <>
                    <div className={styles.safeAreaGuide} style={{ top: 0, height: `${safeTopPct}%` }}>
                      Clock / Widgets Safe Area
                    </div>
                    <div className={styles.safeAreaGuide} style={{ bottom: 0, height: `${safeBotPct}%` }}>
                      Bottom Nav Safe Area
                    </div>
                  </>
                )}
              </div>
            </div>
          </section>
        </div>
      )}

      {/* PRINT & PDF */}
      {tab === "print" && (
        <section className={styles.mainPanel}>
          <div className={styles.panelHeader}>
            <h2 className={styles.panelTitle}>
              <Printer size={16} /> Printable Schedule & PDF
            </h2>
          </div>

          <div className={styles.grid3}>
            <CustomSelect
              label="Paper Size"
              layout="stacked"
              value={paper}
              onChange={(v) => setPaper(v as PrintPaperId)}
              options={Object.entries(PRINT_PAPERS).map(([id, spec]) => ({
                value: id,
                label: spec.name,
              }))}
            />
            <CustomSelect
              label="Orientation"
              layout="stacked"
              value={orientation}
              onChange={(v) => setOrientation(v as "landscape" | "portrait")}
              options={[
                { value: "landscape", label: "Landscape (Recommended)" },
                { value: "portrait", label: "Portrait" },
              ]}
            />
            <div style={{ display: "flex", alignItems: "flex-end" }}>
              <label className={styles.checkboxLabel}>
                <Checkbox checked={grayscale} onChange={(e) => setGrayscale(e.target.checked)} />
                <span>Grayscale / Ink-Saving Mode</span>
              </label>
            </div>
          </div>

          <div className={styles.toolbarGroup}>
            <ActionButton variant="primary" loading={exporting} onClick={handleExportPdf}>
              <FileDown size={15} /> Export Print-Ready PDF
            </ActionButton>
            <ActionButton onClick={() => window.print()}>
              <Printer size={15} /> Print Page
            </ActionButton>
          </div>
        </section>
      )}

      {/* ICS & SHARE */}
      {tab === "calendar" && (
        <section className={styles.mainPanel}>
          <div className={styles.panelHeader}>
            <h2 className={styles.panelTitle}>
              <Share2 size={16} /> Calendar Export (ICS), Backups & Sharing
            </h2>
          </div>

          <div className={styles.grid3}>
            <DatePicker
              id="ics-start"
              label="Semester Start Date"
              value={schedule.settings.periodStart ?? ""}
              onChange={() => {}}
              readOnly
            />
            <DatePicker
              id="ics-end"
              label="Semester End Date"
              value={schedule.settings.periodEnd ?? ""}
              onChange={() => {}}
              readOnly
            />
            <CustomSelect
              label="Class Reminder"
              layout="stacked"
              value={reminderMin}
              onChange={setReminderMin}
              options={[
                { value: "0", label: "No reminder" },
                { value: "10", label: "10 minutes before" },
                { value: "15", label: "15 minutes before" },
                { value: "30", label: "30 minutes before" },
              ]}
            />
          </div>

          <p style={{ margin: 0, fontSize: "12.5px", color: "var(--muted)" }}>
            Download a standards-compliant <code>.ics</code> file bounded to your semester dates,
            then import it into Google Calendar, Apple Calendar, or Outlook.
          </p>

          <div className={styles.toolbarGroup}>
            <ActionButton variant="primary" onClick={handleDownloadIcs}>
              <CalendarPlus size={15} /> Export ICS Calendar
            </ActionButton>
            <ActionButton
              onClick={() => {
                const csv = exportScheduleToCsv(schedule);
                downloadBlob(new Blob([csv], { type: "text/csv;charset=utf-8" }), `${filename}.csv`);
              }}
            >
              <Download size={15} /> Export CSV
            </ActionButton>
            <ActionButton
              success={copiedText}
              onClick={async () => {
                await navigator.clipboard.writeText(exportScheduleToFormattedText(schedule));
                setCopiedText(true);
                setTimeout(() => setCopiedText(false), 1800);
                onNotify("Formatted schedule copied to clipboard.", "success");
              }}
            >
              {copiedText ? <Check size={15} /> : <Copy size={15} />}
              {copiedText ? "Copied Text" : "Copy as Text"}
            </ActionButton>
            <ActionButton
              onClick={() => {
                const json = JSON.stringify(allSchedules, null, 2);
                downloadBlob(new Blob([json], { type: "application/json" }), "ramupod-schedules-backup.json");
              }}
            >
              <Download size={15} /> JSON Backup
            </ActionButton>
            <ActionButton variant="danger" onClick={onDeleteAllData}>
              <Trash2 size={15} /> Delete All Local Data
            </ActionButton>
          </div>
        </section>
      )}

      {/* IMPORT */}
      {tab === "import" && (
        <section className={styles.mainPanel}>
          <div className={styles.panelHeader}>
            <h2 className={styles.panelTitle}>
              <FileUp size={16} /> Import Schedule (Paste, CSV, or JSON Backup)
            </h2>
            <ActionButton
              size="sm"
              onClick={() =>
                downloadBlob(
                  new Blob([SAMPLE_CSV_TEMPLATE], { type: "text/csv;charset=utf-8" }),
                  "schedule-template.csv"
                )
              }
            >
              <Download size={14} /> CSV Template
            </ActionButton>
          </div>

          <div className={styles.grid2}>
            <div className={styles.field}>
              <label className={styles.label} htmlFor="imp-manual">
                Manual Paste (Day, Start, End, Course, Room)
              </label>
              <textarea
                id="imp-manual"
                className={styles.textarea}
                value={manualText}
                onChange={(e) => setManualText(e.target.value)}
              />
              <div>
                <ActionButton
                  size="sm"
                  onClick={() => setImportPreview(parseManualScheduleLines(manualText))}
                >
                  Preview Pasted Lines
                </ActionButton>
              </div>
            </div>

            <div className={styles.field} style={{ gap: "10px" }}>
              <DropArea title="Drop CSV schedule file" accept=".csv,text/csv" onFiles={handleImportCsv} />
              <DropArea title="Restore JSON backup (.json)" accept=".json,application/json" onFiles={handleImportBackup} />
            </div>
          </div>

          {importPreview.length > 0 && (
            <div style={{ display: "flex", flexDirection: "column", gap: "10px" }}>
              <div style={{ overflowX: "auto", border: "1px solid var(--border)", borderRadius: "10px" }}>
                <table style={{ width: "100%", borderCollapse: "collapse", fontSize: "12.5px" }}>
                  <thead>
                    <tr style={{ background: "var(--surface-inset)", textAlign: "left" }}>
                      <th style={{ padding: "8px" }}>#</th>
                      <th style={{ padding: "8px" }}>Course</th>
                      <th style={{ padding: "8px" }}>Day</th>
                      <th style={{ padding: "8px" }}>Status</th>
                    </tr>
                  </thead>
                  <tbody>
                    {importPreview.map((row) => (
                      <tr key={row.rowIndex} style={{ borderTop: "1px solid var(--border)" }}>
                        <td style={{ padding: "8px" }}>{row.rowIndex}</td>
                        <td style={{ padding: "8px" }}>{row.courseName || "—"}</td>
                        <td style={{ padding: "8px" }}>{row.day !== null ? row.day : "—"}</td>
                        <td style={{ padding: "8px", color: row.error ? "var(--error)" : "var(--success)" }}>
                          {row.error ?? "Ready"}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              <div>
                <ActionButton
                  variant="primary"
                  onClick={() => {
                    const validRows = importPreview.filter((r) => !r.error);
                    if (validRows.length === 0) {
                      onNotify("No valid rows to import.", "error");
                      return;
                    }
                    const committed = commitImportedRows(validRows, schedule.courses);
                    onImportIntoSchedule(committed.courses, committed.sessions);
                    setImportPreview([]);
                    onNotify(`Imported ${committed.sessions.length} class session(s).`, "success");
                  }}
                >
                  Import Valid Rows
                </ActionButton>
              </div>
            </div>
          )}
        </section>
      )}
    </div>
  );
}
