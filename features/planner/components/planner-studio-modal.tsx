"use client";

import { CustomSelect } from "@/components/ui/custom-select";
import { Checkbox } from "@/components/ui/checkbox";
import { TextField } from "@/components/ui/text-field";
import { useMemo, useState } from "react";
import { FileImage, FileText, Printer, X } from "lucide-react";
import type { PlannerMessages } from "../lib/labels";
import {
  renderPlannerStudioSvg,
  svgToPdfBlob,
  svgToPngBlob,
  studioDimensions,
} from "../lib/exports";
import type {
  ExportPreferences,
  PlannerWorkspaceData,
  StudioLayout,
  StudioPageSize,
  StudioStyle,
} from "../lib/model";
import styles from "../styles.module.css";

function triggerDownload(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  a.click();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export function PlannerStudioModal({
  data,
  anchorDate,
  locale,
  t,
  onSavePrefs,
  onClose,
}: {
  data: PlannerWorkspaceData;
  anchorDate: string;
  locale: "en" | "id";
  t: PlannerMessages;
  onSavePrefs: (prefs: ExportPreferences) => void;
  onClose: () => void;
}) {
  const [prefs, setPrefs] = useState<ExportPreferences>(data.exportPreferences);
  const [busy, setBusy] = useState<"png" | "pdf" | null>(null);
  const [error, setError] = useState<string | null>(null);

  const updatePref = <K extends keyof ExportPreferences>(
    key: K,
    val: ExportPreferences[K]
  ) => {
    setPrefs((prev) => {
      const next = { ...prev, [key]: val };
      onSavePrefs(next);
      return next;
    });
  };

  const svgMarkup = useMemo(
    () => renderPlannerStudioSvg(data, prefs, anchorDate, locale, t),
    [data, prefs, anchorDate, locale, t]
  );

  const dims = useMemo(
    () => studioDimensions(prefs.pageSize, prefs.orientation),
    [prefs.pageSize, prefs.orientation]
  );

  const handlePng = async () => {
    setBusy("png");
    setError(null);
    try {
      const blob = await svgToPngBlob(svgMarkup, dims.width, dims.height, 2);
      triggerDownload(blob, `ramupod-planner-${anchorDate}.png`);
    } catch (err) {
      setError(err instanceof Error ? err.message : t.pngExportFailed);
    } finally {
      setBusy(null);
    }
  };

  const handlePdf = async () => {
    setBusy("pdf");
    setError(null);
    try {
      const blob = await svgToPdfBlob(svgMarkup, prefs);
      triggerDownload(blob, `ramupod-planner-${anchorDate}.pdf`);
    } catch (err) {
      setError(err instanceof Error ? err.message : t.pdfExportFailed);
    } finally {
      setBusy(null);
    }
  };

  const handlePrint = () => {
    const win = window.open("", "_blank", "noopener,noreferrer");
    if (!win) {
      window.print();
      return;
    }
    win.document.write(
      `<!doctype html><html><head><title>${prefs.title || "Ramupod Planner"}</title><style>@page{margin:0}body{margin:0;display:flex;justify-content:center;align-items:center;min-height:100vh;background:#ffffff}svg{max-width:100vw;max-height:100vh;height:auto}</style></head><body>${svgMarkup}<script>window.onload=()=>{window.print();}</script></body></html>`
    );
    win.document.close();
  };

  return (
    <div
      className={styles.modalBackdrop}
      role="dialog"
      aria-modal="true"
      aria-label={t.printablePlannerStudio}
    >
      <div className={`${styles.modalCard} ${styles.modalWide}`}>
        <div className={styles.sectionHeader}>
          <div>
            <h2 style={{ margin: 0, fontSize: "1.15rem", fontWeight: 800 }}>
              {t.printableShareablePlannerStudio}
            </h2>
            <p style={{ margin: "2px 0 0", fontSize: "0.82rem", color: "var(--muted)" }}>
              {t.customizeLayoutVisualStyleAnd}
            </p>
          </div>
          <button
            type="button"
            className={styles.iconBtn}
            onClick={onClose}
            aria-label={t.close}
          >
            <X size={16} />
          </button>
        </div>

        <div
          style={{
            display: "grid",
            gridTemplateColumns: "minmax(250px, 310px) minmax(0, 1fr)",
            gap: 16,
            alignItems: "start",
          }}
        >
          {/* Controls */}
          <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
            <TextField
              variant="basic"
              label={t.plannerTitle}
              type="text"
              value={prefs.title}
              onChange={(e) => updatePref("title", e.target.value)}
            />

            <CustomSelect
              variant="basic"
              label={t.layout}
              value={prefs.layout}
              onChange={(value) => updatePref("layout", value as StudioLayout)}
              layout="stacked"
              options={[
                { value: "weekly", label: t.weeklyPlanner },
                { value: "daily", label: t.dailyPlanner },
                { value: "monthly", label: t.monthlyCalendar },
                {
                  value: "timeblock",
                  label: t.timeBlockingSchedule,
                },
                {
                  value: "priorities",
                  label: t.dailyPrioritiesFocus,
                },
                {
                  value: "blank",
                  label: t.blankPrintableTemplate,
                },
              ]}
            />

            <CustomSelect
              variant="basic"
              label={t.visualStyle}
              value={prefs.style}
              onChange={(value) => updatePref("style", value as StudioStyle)}
              layout="stacked"
              options={[
                { value: "geometric_pop", label: "Geometric Pop" },
                { value: "minimal_ink", label: "Minimal Ink" },
                { value: "soft_pastel", label: "Soft Pastel" },
                { value: "editorial_bold", label: "Editorial Bold" },
                { value: "retro_grid", label: "Retro Grid" },
                { value: "clean_academic", label: "Clean Academic" },
              ]}
            />

            <div className={styles.fieldGrid}>
              <CustomSelect
                variant="basic"
                label={t.pageSize}
                value={prefs.pageSize}
                onChange={(value) => updatePref("pageSize", value as StudioPageSize)}
                layout="stacked"
                options={[
                  { value: "a4", label: "A4" },
                  { value: "a5", label: "A5" },
                  { value: "letter", label: "US Letter" },
                  { value: "square", label: "Square 1:1" },
                  { value: "portrait_4_5", label: "Social 4:5" },
                  { value: "wallpaper_9_16", label: "Mobile 9:16" },
                ]}
              />

              <CustomSelect
                variant="basic"
                label={t.orientation}
                value={prefs.orientation}
                onChange={(value) =>
                  updatePref("orientation", value as "portrait" | "landscape")
                }
                layout="stacked"
                options={[
                  { value: "landscape", label: t.landscape },
                  { value: "portrait", label: t.portrait },
                ]}
              />
            </div>

            <div className={styles.fieldGrid}>
              <TextField
                variant="basic"
                label={t.accentColor}
                type="color"
                style={{ padding: 3 }}
                value={prefs.accentColor}
                onChange={(e) => updatePref("accentColor", e.target.value)}
              />
              <TextField
                variant="basic"
                label={t.background}
                type="color"
                style={{ padding: 3 }}
                value={prefs.bgColor}
                onChange={(e) => updatePref("bgColor", e.target.value)}
              />
            </div>

            <label
              style={{
                display: "flex",
                alignItems: "center",
                gap: 8,
                fontSize: "0.82rem",
                fontWeight: 600,
              }}
            >
              <Checkbox
                checked={prefs.includeTasks}
                onChange={(e) => updatePref("includeTasks", e.target.checked)}
              />
              {t.includeTasks}
            </label>
            <label
              style={{
                display: "flex",
                alignItems: "center",
                gap: 8,
                fontSize: "0.82rem",
                fontWeight: 600,
              }}
            >
              <Checkbox
                checked={prefs.includeCompleted}
                onChange={(e) => updatePref("includeCompleted", e.target.checked)}
              />
              {t.includeCompletedItems}
            </label>
            <label
              style={{
                display: "flex",
                alignItems: "center",
                gap: 8,
                fontSize: "0.82rem",
                fontWeight: 600,
              }}
            >
              <Checkbox
                checked={prefs.includeNotes}
                onChange={(e) => updatePref("includeNotes", e.target.checked)}
              />
              {t.includeNotesSection}
            </label>
            <label
              style={{
                display: "flex",
                alignItems: "center",
                gap: 8,
                fontSize: "0.82rem",
                fontWeight: 600,
              }}
            >
              <Checkbox
                checked={prefs.inkFriendly}
                onChange={(e) => updatePref("inkFriendly", e.target.checked)}
              />
              {t.inkFriendlyPrintMode}
            </label>

            {error && (
              <div style={{ color: "var(--error)", fontSize: "0.8rem", fontWeight: 600 }}>
                {error}
              </div>
            )}

            <div style={{ display: "flex", flexWrap: "wrap", gap: 8, marginTop: 6 }}>
              <button
                type="button"
                className={styles.primaryBtn}
                disabled={busy !== null}
                onClick={handlePdf}
              >
                <FileText size={15} />
                {busy === "pdf" ? t.exporting : "PDF"}
              </button>
              <button
                type="button"
                className={styles.iconBtn}
                disabled={busy !== null}
                onClick={handlePng}
              >
                <FileImage size={15} />
                {busy === "png" ? t.rendering : "PNG"}
              </button>
              <button type="button" className={styles.iconBtn} onClick={handlePrint}>
                <Printer size={15} />
                {t.print}
              </button>
            </div>
          </div>

          {/* Live SVG preview */}
          <div
            style={{
              background: "var(--surface-inset)",
              border: "1px solid var(--border)",
              borderRadius: 14,
              padding: 14,
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              maxHeight: "65vh",
              overflow: "auto",
            }}
          >
            <div
              style={{
                width: "100%",
                maxWidth: 680,
                boxShadow: "var(--shadow-md)",
                borderRadius: 8,
                overflow: "hidden",
              }}
              dangerouslySetInnerHTML={{ __html: svgMarkup }}
            />
          </div>
        </div>
      </div>
    </div>
  );
}
