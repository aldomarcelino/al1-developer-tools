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
import { useI18n } from "@/lib/i18n/context";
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
  const { t } = useI18n();
  const ex = t.classScheduleMaker.exportStudio;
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
        onNotify(ex.msgBgLoaded, "info");
      }
    };
    reader.readAsDataURL(file);
  };

  const handleDownloadWallpaper = async () => {
    setExporting(true);
    try {
      const blob = await exportScheduleImageBlob(schedule, wallpaper, imgFormat, transparentImg);
      downloadBlob(blob, `${filename || "class-schedule"}.${imgFormat === "jpeg" ? "jpg" : imgFormat}`);
      onNotify(
        ex.msgExportedImg
          .replace("{fmt}", imgFormat.toUpperCase())
          .replace("{w}", String(wallpaper.width))
          .replace("{h}", String(wallpaper.height)),
        "success"
      );
    } catch (err) {
      onNotify(err instanceof Error ? err.message : ex.msgImgFailed, "error");
    } finally {
      setExporting(false);
    }
  };

  const handleCopyImage = async () => {
    try {
      if (typeof ClipboardItem === "undefined" || !navigator.clipboard?.write) {
        throw new Error(ex.msgClipboardUnsupported);
      }
      const blob = await exportScheduleImageBlob(schedule, wallpaper, "png", transparentImg);
      await navigator.clipboard.write([new ClipboardItem({ "image/png": blob })]);
      onNotify(ex.msgImgCopied, "success");
    } catch (err) {
      onNotify(err instanceof Error ? err.message : ex.msgClipboardFailed, "error");
    }
  };

  const handleExportPdf = async () => {
    setExporting(true);
    try {
      const blob = await exportSchedulePdfBlob(schedule, paper, orientation, grayscale);
      downloadBlob(blob, `${filename || "class-schedule"}-${paper}.pdf`);
      onNotify(ex.msgPdfExported, "success");
    } catch (err) {
      onNotify(err instanceof Error ? err.message : ex.msgPdfFailed, "error");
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
    onNotify(ex.msgIcsExported, "success");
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
    onNotify(
      ex.msgRestoredJson.replace("{count}", String(parsed.schedules.length)),
      "success"
    );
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
          ariaLabel={ex.tabsAria}
          value={tab}
          onChange={setTab}
          options={[
            { value: "wallpaper", label: <><Smartphone size={14} /> {ex.tabWallpaper}</> },
            { value: "print", label: <><Printer size={14} /> {ex.tabPrint}</> },
            { value: "calendar", label: <><CalendarPlus size={14} /> {ex.tabIcs}</> },
            { value: "import", label: <><FileUp size={14} /> {ex.tabImport}</> },
          ]}
        />
      </div>

      {/* WALLPAPER & IMAGE EXPORT */}
      {tab === "wallpaper" && (
        <div className={styles.studioGrid}>
          <section className={styles.mainPanel}>
            <div className={styles.panelHeader}>
              <h2 className={styles.panelTitle}>
                <ImageIcon size={16} /> {ex.wallpaperTitle}
              </h2>
            </div>

            <div className={styles.grid2}>
              <CustomSelect
                label={ex.sizePreset}
                layout="stacked"
                value={wallpaper.presetId}
                onChange={(v) => handlePresetChange(v as WallpaperPresetId)}
                options={WALLPAPER_PRESETS.map((p) => ({ value: p.id, label: p.label }))}
              />
              <CustomSelect
                label={ex.layoutMode}
                layout="stacked"
                value={wallpaper.layout}
                onChange={(v) => setWallpaper((w) => ({ ...w, layout: v as WallpaperLayoutMode }))}
                options={[
                  { value: "stacked-cards", label: ex.layoutCards },
                  { value: "vertical-agenda", label: ex.layoutAgenda },
                  { value: "compact-grid", label: ex.layoutGrid },
                  { value: "bento", label: ex.layoutBento },
                  { value: "minimal-text", label: ex.layoutMinimal },
                ]}
              />
            </div>

            {wallpaper.presetId === "custom" && (
              <div className={styles.grid2}>
                <div className={styles.field}>
                  <label className={styles.label} htmlFor="wp-w">{ex.widthPx}</label>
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
                  <label className={styles.label} htmlFor="wp-h">{ex.heightPx}</label>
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
                <label className={styles.label} htmlFor="wp-title">{ex.wallpaperTitleLabel}</label>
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
                <label className={styles.label} htmlFor="wp-quote">{ex.motivationalQuote}</label>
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
                  <span className={styles.label}>
                    {ex.topSafeArea.replace("{px}", String(wallpaper.topSafePx))}
                  </span>
                  <RangeInput
                    min={60}
                    max={720}
                    step={20}
                    value={wallpaper.topSafePx}
                    onChange={(e) => setWallpaper((w) => ({ ...w, topSafePx: Number(e.target.value) }))}
                  />
                </div>
                <div className={styles.field}>
                  <span className={styles.label}>
                    {ex.bottomSafeArea.replace("{px}", String(wallpaper.bottomSafePx))}
                  </span>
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
              title={wallpaper.bgImageDataUrl ? ex.replaceBg : ex.optionalBg}
              accept="image/*"
              onFiles={handleBgUpload}
            />
            {wallpaper.bgImageDataUrl && (
              <div className={styles.toolbarGroup} style={{ justifyContent: "space-between" }}>
                <div className={styles.field} style={{ flex: 1 }}>
                  <span className={styles.label}>{ex.readabilityOverlay}</span>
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
                  {ex.removeImage}
                </ActionButton>
              </div>
            )}

            <div className={styles.grid3}>
              <div className={styles.field}>
                <label className={styles.label} htmlFor="exp-fname">{ex.filename}</label>
                <input
                  id="exp-fname"
                  type="text"
                  className={styles.input}
                  value={filename}
                  onChange={(e) => setFilename(e.target.value)}
                />
              </div>
              <CustomSelect
                label={ex.format}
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
                  <span>{ex.transparentBg}</span>
                </label>
              </div>
            </div>

            <div className={styles.toolbarGroup}>
              <ActionButton variant="primary" loading={exporting} onClick={handleDownloadWallpaper}>
                <Download size={15} /> {ex.downloadFmt.replace("{fmt}", imgFormat.toUpperCase())}
              </ActionButton>
              <ActionButton onClick={handleCopyImage}>
                <Copy size={15} /> {ex.copyImage}
              </ActionButton>
            </div>
          </section>

          {/* Device Frame Preview */}
          <section className={styles.mainPanel}>
            <div className={styles.panelHeader}>
              <h2 className={styles.panelTitle}>
                {ex.previewSize
                  .replace("{w}", String(wallpaper.width))
                  .replace("{h}", String(wallpaper.height))}
              </h2>
              <div className={styles.toolbarGroup}>
                <SegmentedTabs<"lock" | "home" | "full">
                  size="sm"
                  value={deviceView}
                  onChange={setDeviceView}
                  options={[
                    { value: "lock", label: ex.deviceLock },
                    { value: "home", label: ex.deviceHome },
                    { value: "full", label: ex.deviceRaw },
                  ]}
                />
              </div>
            </div>

            {isPortrait && deviceView !== "full" && (
              <label className={styles.checkboxLabel}>
                <Checkbox checked={showSafeGuides} onChange={(e) => setShowSafeGuides(e.target.checked)} />
                <span>{ex.showSafeGuides}</span>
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
                    alt={ex.previewAlt}
                    style={{ width: "100%", height: "100%", objectFit: "cover", display: "block" }}
                  />
                )}
                {deviceView === "lock" && isPortrait && (
                  <div className={styles.lockClockOverlay}>
                    <div style={{ fontSize: "32px", fontWeight: 800, lineHeight: 1 }}>09:41</div>
                    <div style={{ fontSize: "11px", fontWeight: 600 }}>{ex.mockClockDate}</div>
                  </div>
                )}
                {isPortrait && deviceView !== "full" && showSafeGuides && (
                  <>
                    <div className={styles.safeAreaGuide} style={{ top: 0, height: `${safeTopPct}%` }}>
                      {ex.clockSafeGuide}
                    </div>
                    <div className={styles.safeAreaGuide} style={{ bottom: 0, height: `${safeBotPct}%` }}>
                      {ex.bottomSafeGuide}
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
              <Printer size={16} /> {ex.printTitle}
            </h2>
          </div>

          <div className={styles.grid3}>
            <CustomSelect
              label={ex.paperSize}
              layout="stacked"
              value={paper}
              onChange={(v) => setPaper(v as PrintPaperId)}
              options={Object.entries(PRINT_PAPERS).map(([id, spec]) => ({
                value: id,
                label: spec.name,
              }))}
            />
            <CustomSelect
              label={ex.orientation}
              layout="stacked"
              value={orientation}
              onChange={(v) => setOrientation(v as "landscape" | "portrait")}
              options={[
                { value: "landscape", label: ex.landscapeRec },
                { value: "portrait", label: ex.portrait },
              ]}
            />
            <div style={{ display: "flex", alignItems: "flex-end" }}>
              <label className={styles.checkboxLabel}>
                <Checkbox checked={grayscale} onChange={(e) => setGrayscale(e.target.checked)} />
                <span>{ex.grayscaleMode}</span>
              </label>
            </div>
          </div>

          <div className={styles.toolbarGroup}>
            <ActionButton variant="primary" loading={exporting} onClick={handleExportPdf}>
              <FileDown size={15} /> {ex.exportPdf}
            </ActionButton>
            <ActionButton onClick={() => window.print()}>
              <Printer size={15} /> {ex.printPage}
            </ActionButton>
          </div>
        </section>
      )}

      {/* ICS & SHARE */}
      {tab === "calendar" && (
        <section className={styles.mainPanel}>
          <div className={styles.panelHeader}>
            <h2 className={styles.panelTitle}>
              <Share2 size={16} /> {ex.icsTitle}
            </h2>
          </div>

          <div className={styles.grid3}>
            <DatePicker
              id="ics-start"
              label={ex.semesterStart}
              value={schedule.settings.periodStart ?? ""}
              onChange={() => {}}
              readOnly
            />
            <DatePicker
              id="ics-end"
              label={ex.semesterEnd}
              value={schedule.settings.periodEnd ?? ""}
              onChange={() => {}}
              readOnly
            />
            <CustomSelect
              label={ex.classReminder}
              layout="stacked"
              value={reminderMin}
              onChange={setReminderMin}
              options={[
                { value: "0", label: ex.remNone },
                { value: "10", label: ex.rem10 },
                { value: "15", label: ex.rem15 },
                { value: "30", label: ex.rem30 },
              ]}
            />
          </div>

          <p style={{ margin: 0, fontSize: "12.5px", color: "var(--muted)" }}>
            {ex.icsDesc}
          </p>

          <div className={styles.toolbarGroup}>
            <ActionButton variant="primary" onClick={handleDownloadIcs}>
              <CalendarPlus size={15} /> {ex.exportIcs}
            </ActionButton>
            <ActionButton
              onClick={() => {
                const csv = exportScheduleToCsv(schedule);
                downloadBlob(new Blob([csv], { type: "text/csv;charset=utf-8" }), `${filename}.csv`);
              }}
            >
              <Download size={15} /> {ex.exportCsv}
            </ActionButton>
            <ActionButton
              success={copiedText}
              onClick={async () => {
                await navigator.clipboard.writeText(exportScheduleToFormattedText(schedule));
                setCopiedText(true);
                setTimeout(() => setCopiedText(false), 1800);
                onNotify(ex.msgTextCopied, "success");
              }}
            >
              {copiedText ? <Check size={15} /> : <Copy size={15} />}
              {copiedText ? ex.copiedText : ex.copyText}
            </ActionButton>
            <ActionButton
              onClick={() => {
                const json = JSON.stringify(allSchedules, null, 2);
                downloadBlob(new Blob([json], { type: "application/json" }), "ramupod-schedules-backup.json");
              }}
            >
              <Download size={15} /> {ex.jsonBackup}
            </ActionButton>
            <ActionButton variant="danger" onClick={onDeleteAllData}>
              <Trash2 size={15} /> {ex.deleteAllLocal}
            </ActionButton>
          </div>
        </section>
      )}

      {/* IMPORT */}
      {tab === "import" && (
        <section className={styles.mainPanel}>
          <div className={styles.panelHeader}>
            <h2 className={styles.panelTitle}>
              <FileUp size={16} /> {ex.importTitle}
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
              <Download size={14} /> {ex.csvTemplate}
            </ActionButton>
          </div>

          <div className={styles.grid2}>
            <div className={styles.field}>
              <label className={styles.label} htmlFor="imp-manual">
                {ex.manualPasteLabel}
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
                  {ex.previewPasted}
                </ActionButton>
              </div>
            </div>

            <div className={styles.field} style={{ gap: "10px" }}>
              <DropArea title={ex.dropCsv} accept=".csv,text/csv" onFiles={handleImportCsv} />
              <DropArea title={ex.restoreJson} accept=".json,application/json" onFiles={handleImportBackup} />
            </div>
          </div>

          {importPreview.length > 0 && (
            <div style={{ display: "flex", flexDirection: "column", gap: "10px" }}>
              <div style={{ overflowX: "auto", border: "1px solid var(--border)", borderRadius: "10px" }}>
                <table style={{ width: "100%", borderCollapse: "collapse", fontSize: "12.5px" }}>
                  <thead>
                    <tr style={{ background: "var(--surface-inset)", textAlign: "left" }}>
                      <th style={{ padding: "8px" }}>#</th>
                      <th style={{ padding: "8px" }}>{ex.colCourse}</th>
                      <th style={{ padding: "8px" }}>{ex.colDay}</th>
                      <th style={{ padding: "8px" }}>{ex.colStatus}</th>
                    </tr>
                  </thead>
                  <tbody>
                    {importPreview.map((row) => (
                      <tr key={row.rowIndex} style={{ borderTop: "1px solid var(--border)" }}>
                        <td style={{ padding: "8px" }}>{row.rowIndex}</td>
                        <td style={{ padding: "8px" }}>{row.courseName || "—"}</td>
                        <td style={{ padding: "8px" }}>{row.day !== null ? row.day : "—"}</td>
                        <td style={{ padding: "8px", color: row.error ? "var(--error)" : "var(--success)" }}>
                          {row.error ?? ex.statusReady}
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
                      onNotify(ex.msgNoValidRows, "error");
                      return;
                    }
                    const committed = commitImportedRows(validRows, schedule.courses);
                    onImportIntoSchedule(committed.courses, committed.sessions);
                    setImportPreview([]);
                    onNotify(
                      ex.msgImportedSessions.replace("{count}", String(committed.sessions.length)),
                      "success"
                    );
                  }}
                >
                  {ex.importValidRows}
                </ActionButton>
              </div>
            </div>
          )}
        </section>
      )}
    </div>
  );
}
