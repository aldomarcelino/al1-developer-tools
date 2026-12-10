"use client";

import { useMemo, useState } from "react";
import { FileImage, FileText, Printer, X } from "lucide-react";
import type { Translate } from "../lib/labels";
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
  t: Translate;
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
    () => renderPlannerStudioSvg(data, prefs, anchorDate, locale),
    [data, prefs, anchorDate, locale]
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
      setError(err instanceof Error ? err.message : "Export failed");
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
      setError(err instanceof Error ? err.message : "PDF export failed");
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
    <div className={styles.modalBackdrop} role="dialog" aria-modal="true" aria-label={t("Printable Planner Studio", "Studio Cetak Planner")}>
      <div className={`${styles.modalCard} ${styles.modalWide}`}>
        <div className={styles.sectionHeader}>
          <div>
            <h2 style={{ margin: 0, fontSize: "1.15rem", fontWeight: 800 }}>
              {t("Printable & Shareable Planner Studio", "Studio Planner Siap Cetak & Bagikan")}
            </h2>
            <p style={{ margin: "2px 0 0", fontSize: "0.82rem", color: "var(--muted)" }}>
              {t(
                "Customize layout, visual style, and page size, then export crisp PNG or PDF.",
                "Sesuaikan tata letak, gaya visual, dan ukuran halaman, lalu ekspor PNG atau PDF."
              )}
            </p>
          </div>
          <button type="button" className={styles.iconBtn} onClick={onClose} aria-label={t("Close", "Tutup")}>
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
            <label className={styles.label}>
              {t("Planner Title", "Judul Planner")}
              <input
                type="text"
                className={styles.input}
                value={prefs.title}
                onChange={(e) => updatePref("title", e.target.value)}
              />
            </label>

            <label className={styles.label}>
              {t("Layout", "Tata Letak")}
              <select
                className={styles.select}
                value={prefs.layout}
                onChange={(e) => updatePref("layout", e.target.value as StudioLayout)}
              >
                <option value="weekly">{t("Weekly planner", "Planner mingguan")}</option>
                <option value="daily">{t("Daily planner", "Planner harian")}</option>
                <option value="monthly">{t("Monthly calendar", "Kalender bulanan")}</option>
                <option value="timeblock">{t("Time-blocking schedule", "Jadwal time-blocking")}</option>
                <option value="priorities">{t("Daily priorities focus", "Fokus prioritas harian")}</option>
                <option value="blank">{t("Blank printable template", "Template kosong siap cetak")}</option>
              </select>
            </label>

            <label className={styles.label}>
              {t("Visual Style", "Gaya Visual")}
              <select
                className={styles.select}
                value={prefs.style}
                onChange={(e) => updatePref("style", e.target.value as StudioStyle)}
              >
                <option value="geometric_pop">Geometric Pop</option>
                <option value="minimal_ink">Minimal Ink</option>
                <option value="soft_pastel">Soft Pastel</option>
                <option value="editorial_bold">Editorial Bold</option>
                <option value="retro_grid">Retro Grid</option>
                <option value="clean_academic">Clean Academic</option>
              </select>
            </label>

            <div className={styles.fieldGrid}>
              <label className={styles.label}>
                {t("Page Size", "Ukuran Halaman")}
                <select
                  className={styles.select}
                  value={prefs.pageSize}
                  onChange={(e) => updatePref("pageSize", e.target.value as StudioPageSize)}
                >
                  <option value="a4">A4</option>
                  <option value="a5">A5</option>
                  <option value="letter">US Letter</option>
                  <option value="square">Square 1:1</option>
                  <option value="portrait_4_5">Social 4:5</option>
                  <option value="wallpaper_9_16">Mobile 9:16</option>
                </select>
              </label>

              <label className={styles.label}>
                {t("Orientation", "Orientasi")}
                <select
                  className={styles.select}
                  value={prefs.orientation}
                  onChange={(e) =>
                    updatePref("orientation", e.target.value as "portrait" | "landscape")
                  }
                >
                  <option value="landscape">{t("Landscape", "Lanskap")}</option>
                  <option value="portrait">{t("Portrait", "Potret")}</option>
                </select>
              </label>
            </div>

            <div className={styles.fieldGrid}>
              <label className={styles.label}>
                {t("Accent Color", "Warna Aksen")}
                <input
                  type="color"
                  className={styles.input}
                  style={{ padding: 3 }}
                  value={prefs.accentColor}
                  onChange={(e) => updatePref("accentColor", e.target.value)}
                />
              </label>
              <label className={styles.label}>
                {t("Background", "Latar")}
                <input
                  type="color"
                  className={styles.input}
                  style={{ padding: 3 }}
                  value={prefs.bgColor}
                  onChange={(e) => updatePref("bgColor", e.target.value)}
                />
              </label>
            </div>

            <label style={{ display: "flex", alignItems: "center", gap: 8, fontSize: "0.82rem", fontWeight: 600 }}>
              <input
                type="checkbox"
                checked={prefs.includeTasks}
                onChange={(e) => updatePref("includeTasks", e.target.checked)}
              />
              {t("Include tasks", "Sertakan tugas")}
            </label>
            <label style={{ display: "flex", alignItems: "center", gap: 8, fontSize: "0.82rem", fontWeight: 600 }}>
              <input
                type="checkbox"
                checked={prefs.includeCompleted}
                onChange={(e) => updatePref("includeCompleted", e.target.checked)}
              />
              {t("Include completed items", "Sertakan item selesai")}
            </label>
            <label style={{ display: "flex", alignItems: "center", gap: 8, fontSize: "0.82rem", fontWeight: 600 }}>
              <input
                type="checkbox"
                checked={prefs.includeNotes}
                onChange={(e) => updatePref("includeNotes", e.target.checked)}
              />
              {t("Include notes section", "Sertakan area catatan")}
            </label>
            <label style={{ display: "flex", alignItems: "center", gap: 8, fontSize: "0.82rem", fontWeight: 600 }}>
              <input
                type="checkbox"
                checked={prefs.inkFriendly}
                onChange={(e) => updatePref("inkFriendly", e.target.checked)}
              />
              {t("Ink-friendly print mode", "Mode hemat tinta")}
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
                {busy === "pdf" ? t("Exporting...", "Mengekspor...") : "PDF"}
              </button>
              <button
                type="button"
                className={styles.iconBtn}
                disabled={busy !== null}
                onClick={handlePng}
              >
                <FileImage size={15} />
                {busy === "png" ? t("Rendering...", "Membuat...") : "PNG"}
              </button>
              <button type="button" className={styles.iconBtn} onClick={handlePrint}>
                <Printer size={15} />
                {t("Print", "Cetak")}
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
