"use client";

import { ColorPicker } from "@/components/ui/color-picker";
import { ActionButton } from "@/components/ui/action-button";
import { BRAND_COLORS } from "@/lib/brand-colors";
import { Checkbox } from "@/components/ui/checkbox";
import { CustomSelect } from "@/components/ui/custom-select";
import { ModalDialog } from "@/components/ui/modal-dialog";
import { TextField } from "@/components/ui/text-field";
import { useMemo, useState } from "react";
import { FileImage, FileText, Printer } from "lucide-react";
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
      `<!doctype html><html><head><title>${prefs.title || "Ramupod Planner"}</title><style>@page{margin:0}body{margin:0;display:flex;justify-content:center;align-items:center;min-height:100vh;background:${BRAND_COLORS.white}}svg{max-width:100vw;max-height:100vh;height:auto}</style></head><body>${svgMarkup}<script>window.onload=()=>{window.print();}</script></body></html>`
    );
    win.document.close();
  };

  return (
    <ModalDialog
      open
      onClose={onClose}
      maxWidth={1040}
      ariaLabel={t.printablePlannerStudio}
      eyebrow={t.customizeLayoutVisualStyleAnd}
      title={t.printableShareablePlannerStudio}
    >
      <div className={styles.studioGrid}>
        <div className={styles.studioControls}>
          <TextField
            label={t.plannerTitle}
            type="text"
            value={prefs.title}
            onChange={(e) => updatePref("title", e.target.value)}
          />

          <CustomSelect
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
            <label>
              {t.accentColor}
              <ColorPicker
                aria-label={t.accentColor}
                style={{ padding: 3 }}
                value={prefs.accentColor}
                onChange={(hex) => updatePref("accentColor", hex)}
              />
            </label>
            <label>
              {t.background}
              <ColorPicker
                aria-label={t.background}
                style={{ padding: 3 }}
                value={prefs.bgColor}
                onChange={(hex) => updatePref("bgColor", hex)}
              />
            </label>
          </div>

          <label className={styles.checkboxLabel}>
            <Checkbox
              checked={prefs.includeTasks}
              onChange={(e) => updatePref("includeTasks", e.target.checked)}
            />
            {t.includeTasks}
          </label>
          <label className={styles.checkboxLabel}>
            <Checkbox
              checked={prefs.includeCompleted}
              onChange={(e) => updatePref("includeCompleted", e.target.checked)}
            />
            {t.includeCompletedItems}
          </label>
          <label className={styles.checkboxLabel}>
            <Checkbox
              checked={prefs.includeNotes}
              onChange={(e) => updatePref("includeNotes", e.target.checked)}
            />
            {t.includeNotesSection}
          </label>
          <label className={styles.checkboxLabel}>
            <Checkbox
              checked={prefs.inkFriendly}
              onChange={(e) => updatePref("inkFriendly", e.target.checked)}
            />
            {t.inkFriendlyPrintMode}
          </label>

          {error && <div className={styles.icsErrorText}>{error}</div>}

          <div className={styles.modalFooterGroup} style={{ marginTop: 6 }}>
            <ActionButton
              variant="primary"
              size="sm"
              loading={busy === "pdf"}
              disabled={busy !== null}
              onClick={handlePdf}
            >
              <FileText size={15} aria-hidden="true" />
              {busy === "pdf" ? t.exporting : "PDF"}
            </ActionButton>
            <ActionButton
              size="sm"
              loading={busy === "png"}
              disabled={busy !== null}
              onClick={handlePng}
            >
              <FileImage size={15} aria-hidden="true" />
              {busy === "png" ? t.rendering : "PNG"}
            </ActionButton>
            <ActionButton size="sm" onClick={handlePrint}>
              <Printer size={15} aria-hidden="true" />
              {t.print}
            </ActionButton>
          </div>
        </div>

        <div className={styles.studioPreviewFrame}>
          <div
            style={{
              width: "100%",
              maxWidth: 680,
              marginInline: "auto",
              boxShadow: "var(--shadow-md)",
              borderRadius: 8,
              overflow: "hidden",
            }}
            dangerouslySetInnerHTML={{ __html: svgMarkup }}
          />
        </div>
      </div>
    </ModalDialog>
  );
}
