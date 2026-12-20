/* eslint-disable @next/next/no-img-element -- Local canvas data URLs stay in browser. */
"use client";

import { useStagedToolFile, type StagedToolFile } from "@/hooks/use-tool-file";
import { ConfirmFileRestore } from "@/components/ui/confirm-file-restore";
import { TextField, TextAreaField } from "@/components/ui/text-field";
import React, { useEffect, useMemo, useState } from "react";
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
  type ImportedRowPreview,
} from "../lib/import-export";
import { parseScheduleBackupJson } from "../lib/storage";
import type { ScheduleDocument } from "../lib/types";
import { downloadBlob } from "@/lib/browser/download";
import { SegmentedTabs } from "@/components/ui/segmented-tabs";
import { CustomSelect } from "@/components/ui/custom-select";
import { DatePicker } from "@/components/ui/date-picker";
import { RangeInput } from "@/components/ui/range-input";
import { Checkbox } from "@/components/ui/checkbox";
import { DropArea } from "@/components/ui/drop-area";
import { Alert } from "@/components/ui/alert";
import { ActionButton } from "@/components/ui/action-button";
import { useI18n } from "@/lib/i18n/context";
import styles from "../styles.module.css";

export type StudioSubTab = "wallpaper" | "print" | "calendar" | "import";

interface ExportShareStudioProps {
  stagedFile?: StagedToolFile;
  initialTab?: StudioSubTab;
  example: ScheduleDocument;
  schedule: ScheduleDocument;
  allSchedules: ScheduleDocument[];
  onImportIntoSchedule: (
    courses: ScheduleDocument["courses"],
    sessions: ScheduleDocument["sessions"]
  ) => void;
  onRestoreBackup: (schedules: ScheduleDocument[]) => void;
  onDeleteAllData: () => void;
  onNotify: (msg: string, variant?: "success" | "error" | "info") => void;
}

export function ExportShareStudio({
  stagedFile,
  initialTab = "wallpaper",
  example,
  schedule,
  allSchedules,
  onImportIntoSchedule,
  onRestoreBackup,
  onDeleteAllData,
  onNotify,
}: ExportShareStudioProps) {
  const { t } = useI18n();
  const {
    exportStudio: ex,
    weekdays,
    planner,
    designer,
    durationUnits,
  } = t.classScheduleMaker;
  const canvasCopy = useMemo(
    () => ({
      weekdays,
      summaryLine: designer.summaryLine,
      classFallback: planner.classFallback,
      freeDay: ex.freeDay,
      durationUnits,
    }),
    [weekdays, designer.summaryLine, planner.classFallback, ex.freeDay, durationUnits]
  );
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
  const [manualDraft, setManualText] = useState<string>();
  const manualText = manualDraft ?? ex.manualExample;
  const [importError, setImportError] = useState<
    "noImportRows" | "fileReadFailed" | "backupInvalid" | "csvEmpty"
  >();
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
      copy: canvasCopy,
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
  }, [tab, schedule, wallpaper, transparentImg, imgFormat, canvasCopy]);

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
    reader.onerror = () => onNotify(ex.fileReadFailed, "error");
    reader.readAsDataURL(file);
  };

  const handleDownloadWallpaper = async () => {
    setExporting(true);
    try {
      const blob = await exportScheduleImageBlob(
        schedule,
        wallpaper,
        imgFormat,
        transparentImg,
        canvasCopy
      );
      downloadBlob(
        blob,
        `${filename || "class-schedule"}.${imgFormat === "jpeg" ? "jpg" : imgFormat}`
      );
      onNotify(
        ex.msgExportedImg
          .replace("{fmt}", imgFormat.toUpperCase())
          .replace("{w}", String(wallpaper.width))
          .replace("{h}", String(wallpaper.height)),
        "success"
      );
    } catch {
      onNotify(ex.msgImgFailed, "error");
    } finally {
      setExporting(false);
    }
  };

  const handleCopyImage = async () => {
    try {
      if (typeof ClipboardItem === "undefined" || !navigator.clipboard?.write) {
        onNotify(ex.msgClipboardUnsupported, "error");
        return;
      }
      const blob = await exportScheduleImageBlob(
        schedule,
        wallpaper,
        "png",
        transparentImg,
        canvasCopy
      );
      await navigator.clipboard.write([new ClipboardItem({ "image/png": blob })]);
      onNotify(ex.msgImgCopied, "success");
    } catch {
      onNotify(ex.msgClipboardFailed, "error");
    }
  };

  const handleExportPdf = async () => {
    setExporting(true);
    try {
      const blob = await exportSchedulePdfBlob(
        schedule,
        paper,
        orientation,
        grayscale,
        canvasCopy
      );
      downloadBlob(blob, `${filename || "class-schedule"}-${paper}.pdf`);
      onNotify(ex.msgPdfExported, "success");
    } catch {
      onNotify(ex.msgPdfFailed, "error");
    } finally {
      setExporting(false);
    }
  };

  const handleDownloadIcs = () => {
    const res = exportScheduleToIcs(schedule, {
      reminderMinutes: Number(reminderMin) || 0,
    });
    if (res.error) {
      onNotify(ex.errCalendarPeriod, "error");
      return;
    }
    downloadBlob(
      new Blob([res.ics], { type: "text/calendar;charset=utf-8" }),
      `${filename || "schedule"}.ics`
    );
    onNotify(ex.msgIcsExported, "success");
  };

  const downloadFile = (content: string, type: string, fileName: string) => {
    downloadBlob(new Blob([content], { type }), fileName);
    onNotify(ex.msgFileDownloaded, "success");
  };

  const handleImportFile = async (files: File[], format: "csv" | "json") => {
    const file = files[0];
    if (!file) return;
    setImportError(undefined);
    setImportPreview([]);
    try {
      const text = await file.text();
      if (format === "csv") {
        const parsed = parseScheduleCsv(text);
        if (!parsed.rows.length) {
          setImportError("csvEmpty");
          return;
        }
        setImportPreview(previewCsvRows(parsed.rows, parsed.mapping));
        onNotify(ex.csvLoaded, "success");
      } else {
        const parsed = parseScheduleBackupJson(text);
        if (!parsed.schedules.length) {
          setImportError("backupInvalid");
          return;
        }
        onRestoreBackup(parsed.schedules);
        onNotify(
          ex.msgRestoredJson.replace("{count}", String(parsed.schedules.length)),
          "success"
        );
      }
    } catch {
      setImportError("fileReadFailed");
    }
  };

  const [incomingBackup, setIncomingBackup] = useState<File>();
  useStagedToolFile(stagedFile, (file, mode) => {
    setTab("import");
    if (mode === "backup") setIncomingBackup(file);
    else void handleImportFile([file], "csv");
  });

  function restoreIncoming(file: File) {
    void handleImportFile([file], "json");
  }

  const previewManual = () => {
    const rows = parseManualScheduleLines(manualText);
    setImportPreview(rows);
    setImportError(rows.length ? undefined : "noImportRows");
  };

  const rowError = (row: ImportedRowPreview) => {
    if (row.day === null) return ex.invalidDay;
    if (row.startMin === null) return ex.invalidStart;
    if (row.endMin === null) return ex.invalidEnd;
    if (!row.courseName) return ex.missingCourse;
    return undefined;
  };

  const isPortrait = wallpaper.height >= wallpaper.width;
  const frameW = isPortrait ? 260 : 380;
  const frameH = Math.round((frameW * wallpaper.height) / Math.max(1, wallpaper.width));
  const safeTopPct = Math.round(
    (wallpaper.topSafePx / Math.max(1, wallpaper.height)) * 100
  );
  const safeBotPct = Math.round(
    (wallpaper.bottomSafePx / Math.max(1, wallpaper.height)) * 100
  );

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: "16px" }}>
      <ConfirmFileRestore
        file={incomingBackup}
        onClose={() => setIncomingBackup(undefined)}
        onRestore={(file) => void restoreIncoming(file)}
      />
      <div className={styles.topToolbar}>
        <SegmentedTabs<StudioSubTab>
          size="sm"
          ariaLabel={ex.tabsAria}
          value={tab}
          onChange={setTab}
          options={[
            {
              value: "wallpaper",
              label: (
                <>
                  <Smartphone size={14} /> {ex.tabWallpaper}
                </>
              ),
            },
            {
              value: "print",
              label: (
                <>
                  <Printer size={14} /> {ex.tabPrint}
                </>
              ),
            },
            {
              value: "calendar",
              label: (
                <>
                  <CalendarPlus size={14} /> {ex.tabIcs}
                </>
              ),
            },
            {
              value: "import",
              label: (
                <>
                  <FileUp size={14} /> {ex.tabImport}
                </>
              ),
            },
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
                variant="basic"
                label={ex.sizePreset}
                layout="stacked"
                value={wallpaper.presetId}
                onChange={(v) => handlePresetChange(v as WallpaperPresetId)}
                options={WALLPAPER_PRESETS.map((p) => ({
                  value: p.id,
                  label: ex.presets[p.id],
                }))}
              />
              <CustomSelect
                variant="basic"
                label={ex.layoutMode}
                layout="stacked"
                value={wallpaper.layout}
                onChange={(v) =>
                  setWallpaper((w) => ({ ...w, layout: v as WallpaperLayoutMode }))
                }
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
                  <label className={styles.label} htmlFor="wp-w">
                    {ex.widthPx}
                  </label>
                  <TextField
                    variant="basic"
                    type="number"
                    standalone
                    id="wp-w"
                    className={styles.input}
                    min={400}
                    max={4096}
                    value={wallpaper.width}
                    onChange={(e) =>
                      setWallpaper((w) => ({
                        ...w,
                        width: Number(e.target.value) || 1080,
                      }))
                    }
                  />
                </div>
                <div className={styles.field}>
                  <label className={styles.label} htmlFor="wp-h">
                    {ex.heightPx}
                  </label>
                  <TextField
                    variant="basic"
                    type="number"
                    standalone
                    id="wp-h"
                    className={styles.input}
                    min={400}
                    max={4096}
                    value={wallpaper.height}
                    onChange={(e) =>
                      setWallpaper((w) => ({
                        ...w,
                        height: Number(e.target.value) || 1920,
                      }))
                    }
                  />
                </div>
              </div>
            )}

            <div className={styles.grid2}>
              <div className={styles.field}>
                <TextField
                  variant="basic"
                  id="wp-title"
                  className={styles.input}
                  placeholder={schedule.settings.name}
                  value={wallpaper.customTitle}
                  onChange={(e) =>
                    setWallpaper((w) => ({ ...w, customTitle: e.target.value }))
                  }
                  label={ex.wallpaperTitleLabel}
                />
              </div>
              <div className={styles.field}>
                <TextField
                  variant="basic"
                  id="wp-quote"
                  className={styles.input}
                  value={wallpaper.quote}
                  onChange={(e) => setWallpaper((w) => ({ ...w, quote: e.target.value }))}
                  label={ex.motivationalQuote}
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
                    onChange={(e) =>
                      setWallpaper((w) => ({ ...w, topSafePx: Number(e.target.value) }))
                    }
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
                    onChange={(e) =>
                      setWallpaper((w) => ({
                        ...w,
                        bottomSafePx: Number(e.target.value),
                      }))
                    }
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
              <div
                className={styles.toolbarGroup}
                style={{ justifyContent: "space-between" }}
              >
                <div className={styles.field} style={{ flex: 1 }}>
                  <span className={styles.label}>{ex.readabilityOverlay}</span>
                  <RangeInput
                    min={0}
                    max={0.85}
                    step={0.05}
                    value={wallpaper.textOverlayOpacity}
                    onChange={(e) =>
                      setWallpaper((w) => ({
                        ...w,
                        textOverlayOpacity: Number(e.target.value),
                      }))
                    }
                  />
                </div>
                <ActionButton
                  size="sm"
                  variant="ghost"
                  onClick={() => {
                    setWallpaper((w) => ({ ...w, bgImageDataUrl: undefined }));
                    onNotify(ex.backgroundRemoved, "info");
                  }}
                >
                  {ex.removeImage}
                </ActionButton>
              </div>
            )}

            <div className={styles.grid3}>
              <div className={styles.field}>
                <TextField
                  variant="basic"
                  id="exp-fname"
                  className={styles.input}
                  value={filename}
                  onChange={(e) => setFilename(e.target.value)}
                  label={ex.filename}
                />
              </div>
              <CustomSelect
                variant="basic"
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
              <ActionButton
                variant="primary"
                loading={exporting}
                onClick={handleDownloadWallpaper}
              >
                <Download size={15} />{" "}
                {ex.downloadFmt.replace("{fmt}", imgFormat.toUpperCase())}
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
                <Checkbox
                  checked={showSafeGuides}
                  onChange={(e) => setShowSafeGuides(e.target.checked)}
                />
                <span>{ex.showSafeGuides}</span>
              </label>
            )}

            <div className={styles.deviceFrameStage}>
              <div
                className={`${styles.deviceFrame} ${deviceView === "full" ? "" : styles.phoneMockup}`}
                style={{
                  maxWidth: `${frameW}px`,
                  aspectRatio: `${frameW} / ${frameH}`,
                  borderRadius:
                    deviceView === "full" ? "12px" : isPortrait ? "28px" : "12px",
                  position: "relative",
                  overflow: "hidden",
                }}
              >
                {previewUrl && (
                  <img
                    src={previewUrl}
                    alt={ex.previewAlt}
                    style={{
                      width: "100%",
                      height: "100%",
                      objectFit: "cover",
                      display: "block",
                    }}
                  />
                )}
                {deviceView === "lock" && isPortrait && (
                  <div className={styles.lockClockOverlay}>
                    <div style={{ fontSize: "32px", fontWeight: 800, lineHeight: 1 }}>
                      09:41
                    </div>
                    <div style={{ fontSize: "11px", fontWeight: 600 }}>
                      {ex.mockClockDate}
                    </div>
                  </div>
                )}
                {isPortrait && deviceView !== "full" && showSafeGuides && (
                  <>
                    <div
                      className={styles.safeAreaGuide}
                      style={{ top: 0, height: `${safeTopPct}%` }}
                    >
                      {ex.clockSafeGuide}
                    </div>
                    <div
                      className={styles.safeAreaGuide}
                      style={{ bottom: 0, height: `${safeBotPct}%` }}
                    >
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
              variant="basic"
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
              variant="basic"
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
                <Checkbox
                  checked={grayscale}
                  onChange={(e) => setGrayscale(e.target.checked)}
                />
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
              variant="basic"
              id="ics-start"
              label={ex.semesterStart}
              value={schedule.settings.periodStart ?? ""}
              onChange={() => {}}
              readOnly
            />
            <DatePicker
              variant="basic"
              id="ics-end"
              label={ex.semesterEnd}
              value={schedule.settings.periodEnd ?? ""}
              onChange={() => {}}
              readOnly
            />
            <CustomSelect
              variant="basic"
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
                downloadFile(
                  csv,
                  "text/csv;charset=utf-8",
                  `${filename || "class-schedule"}.csv`
                );
              }}
            >
              <Download size={15} /> {ex.exportCsv}
            </ActionButton>
            <ActionButton
              success={copiedText}
              onClick={async () => {
                try {
                  await navigator.clipboard.writeText(
                    exportScheduleToFormattedText(
                      schedule,
                      weekdays.full,
                      planner.classFallback
                    )
                  );
                  setCopiedText(true);
                  setTimeout(() => setCopiedText(false), 1800);
                  onNotify(ex.msgTextCopied, "success");
                } catch {
                  onNotify(ex.msgClipboardFailed, "error");
                }
              }}
            >
              {copiedText ? <Check size={15} /> : <Copy size={15} />}
              {copiedText ? ex.copiedText : ex.copyText}
            </ActionButton>
            <ActionButton
              onClick={() => {
                const json = JSON.stringify(allSchedules, null, 2);
                downloadFile(json, "application/json", "ramupod-schedules-backup.json");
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
                downloadFile(
                  exportScheduleToCsv(example),
                  "text/csv;charset=utf-8",
                  "schedule-template.csv"
                )
              }
            >
              <Download size={14} /> {ex.csvTemplate}
            </ActionButton>
          </div>

          <div className={styles.grid2}>
            <div className={styles.field}>
              <TextAreaField
                variant="basic"
                id="imp-manual"
                className={styles.textarea}
                value={manualText}
                onChange={(e) => {
                  setManualText(e.target.value);
                  setImportPreview([]);
                  setImportError(undefined);
                }}
                label={ex.manualPasteLabel}
              />
              <div>
                <ActionButton size="sm" onClick={previewManual}>
                  {ex.previewPasted}
                </ActionButton>
              </div>
            </div>

            <div className={styles.field} style={{ gap: "10px" }}>
              <DropArea
                variant="compact"
                title={ex.dropCsv}
                accept=".csv,text/csv"
                onFiles={(files) => handleImportFile(files, "csv")}
              />
              <DropArea
                variant="compact"
                title={ex.restoreJson}
                accept=".json,application/json"
                onFiles={(files) => handleImportFile(files, "json")}
              />
            </div>
          </div>

          {importError && <Alert variant="error">{ex[importError]}</Alert>}

          {importPreview.length > 0 && (
            <div style={{ display: "flex", flexDirection: "column", gap: "10px" }}>
              <div
                style={{
                  overflowX: "auto",
                  border: "1px solid var(--border)",
                  borderRadius: "10px",
                }}
              >
                <table
                  style={{
                    width: "100%",
                    borderCollapse: "collapse",
                    fontSize: "12.5px",
                  }}
                >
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
                      <tr
                        key={row.rowIndex}
                        style={{ borderTop: "1px solid var(--border)" }}
                      >
                        <td style={{ padding: "8px" }}>{row.rowIndex}</td>
                        <td style={{ padding: "8px" }}>{row.courseName || "-"}</td>
                        <td style={{ padding: "8px" }}>
                          {row.day !== null ? weekdays.full[row.day] : "-"}
                        </td>
                        <td
                          style={{
                            padding: "8px",
                            color: row.error ? "var(--error)" : "var(--success)",
                          }}
                        >
                          {rowError(row) ?? ex.statusReady}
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
                      ex.msgImportedSessions.replace(
                        "{count}",
                        String(committed.sessions.length)
                      ),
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
