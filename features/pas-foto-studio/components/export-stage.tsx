"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import {
  ArrowLeft,
  ClipboardCopy,
  Download,
  FolderArchive,
  Printer,
  Share2,
} from "lucide-react";
import { ActionButton } from "@/components/ui/action-button";
import { Alert } from "@/components/ui/alert";
import { NumberInput } from "@/components/ui/number-input";
import { RangeInput } from "@/components/ui/range-input";
import { SegmentedTabs } from "@/components/ui/segmented-tabs";
import { TextField } from "@/components/ui/text-field";
import { downloadBlob } from "@/lib/browser/download";
import { formatBytes } from "@/lib/format/file-size";
import { exportBatchPortraitsZip, exportPortraitDigital } from "../lib/exporter";
import {
  computePrintSheetPlan,
  exportPrintSheetPdf,
  renderPrintSheetPageCanvas,
} from "../lib/print-layout";
import { renderPasFoto } from "../lib/renderer";
import type { DigitalExportFormat, LoadedPortrait, PrintSheetConfig } from "../types";
import { useI18n } from "@/lib/i18n/context";
import styles from "../studio.module.css";

interface ExportStageProps {
  portraits: LoadedPortrait[];
  activePortrait: LoadedPortrait;
  widthPx: number;
  heightPx: number;
  dpi: number;
  printConfig: PrintSheetConfig;
  onBackToEdit: () => void;
  onOpenPrintEditor: () => void;
  onShowNotice: (msg: string) => void;
}

export function ExportStage({
  portraits,
  activePortrait,
  widthPx,
  heightPx,
  dpi,
  printConfig,
  onBackToEdit,
  onOpenPrintEditor,
  onShowNotice,
}: ExportStageProps) {
  const { locale, t } = useI18n();
  const c = t.pasFotoStudio.exportStage;
  const editorCopy = t.pasFotoStudio.editor;
  const digitalCanvasRef = useRef<HTMLCanvasElement>(null);
  const sheetCanvasRef = useRef<HTMLCanvasElement>(null);
  const [format, setFormat] = useState<DigitalExportFormat>("jpg");
  const [quality, setQuality] = useState(0.9);
  const [targetMode, setTargetMode] = useState("none");
  const [customTargetKb, setCustomTargetKb] = useState(200);
  const [filename, setFilename] = useState(locale === "id" ? "pas-foto" : "id-photo");
  const [sheetPageIndex, setSheetPageIndex] = useState(0);
  const [estimatedBytes, setEstimatedBytes] = useState<number | null>(null);
  const [targetWarning, setTargetWarning] = useState("");
  const [busy, setBusy] = useState(false);
  const [batchProgress, setBatchProgress] = useState<{
    done: number;
    total: number;
  } | null>(null);
  const abortRef = useRef<AbortController | null>(null);

  const targetMaxBytes = useMemo(() => {
    if (targetMode === "none" || format === "png") return undefined;
    const kb =
      targetMode === "custom" ? Math.max(20, customTargetKb) : Number(targetMode);
    return kb * 1024;
  }, [targetMode, customTargetKb, format]);

  const printPlan = useMemo(
    () => computePrintSheetPlan(printConfig, dpi),
    [printConfig, dpi]
  );

  // Render digital preview + estimate size
  useEffect(() => {
    const rendered = renderPasFoto(activePortrait, widthPx, heightPx, {
      maxPreviewDimension: 720,
    });
    const target = digitalCanvasRef.current;
    if (target) {
      target.width = rendered.width;
      target.height = rendered.height;
      target.getContext("2d")?.drawImage(rendered, 0, 0);
    }
    rendered.width = 0;
    rendered.height = 0;
  }, [activePortrait, widthPx, heightPx]);

  useEffect(() => {
    let active = true;
    const timer = window.setTimeout(async () => {
      try {
        const res = await exportPortraitDigital(
          activePortrait,
          widthPx,
          heightPx,
          dpi,
          format,
          { quality, targetMaxBytes }
        );
        if (!active) return;
        setEstimatedBytes(res.actualBytes);
        if (targetMaxBytes && !res.targetAchieved) {
          setTargetWarning(
            c.targetWarning
              .replace("{actual}", formatBytes(res.actualBytes))
              .replace("{w}", String(widthPx))
              .replace("{h}", String(heightPx))
          );
        } else {
          setTargetWarning("");
        }
      } catch {
        // ignore preview estimation errors
      }
    }, 240);
    return () => {
      active = false;
      window.clearTimeout(timer);
    };
  }, [activePortrait, widthPx, heightPx, dpi, format, quality, targetMaxBytes, c]);

  const safeSheetPage = Math.min(sheetPageIndex, Math.max(0, printPlan.totalPages - 1));

  // Render print sheet preview (active page)
  useEffect(() => {
    const sheet = renderPrintSheetPageCanvas(
      activePortrait,
      printPlan,
      safeSheetPage,
      printConfig,
      dpi,
      720
    );
    const target = sheetCanvasRef.current;
    if (target) {
      target.width = sheet.width;
      target.height = sheet.height;
      target.getContext("2d")?.drawImage(sheet, 0, 0);
    }
    sheet.width = 0;
    sheet.height = 0;
  }, [activePortrait, printPlan, safeSheetPage, printConfig, dpi]);

  const handleDownloadDigital = async () => {
    setBusy(true);
    try {
      const res = await exportPortraitDigital(
        activePortrait,
        widthPx,
        heightPx,
        dpi,
        format,
        { quality, targetMaxBytes }
      );
      const safeBase = filename.trim().replace(/[^a-zA-Z0-9_-]+/g, "-") || "pas-foto";
      downloadBlob(res.blob, `${safeBase}.${format}`);
      onShowNotice(
        c.downloadedFile
          .replace("{name}", safeBase)
          .replace("{ext}", format)
          .replace("{size}", formatBytes(res.actualBytes))
      );
    } finally {
      setBusy(false);
    }
  };

  const handleDownloadBatchZip = async () => {
    setBusy(true);
    abortRef.current?.abort();
    const ctrl = new AbortController();
    abortRef.current = ctrl;
    try {
      const zipBytes = await exportBatchPortraitsZip(
        portraits,
        widthPx,
        heightPx,
        dpi,
        format,
        {
          quality,
          targetMaxBytes,
          signal: ctrl.signal,
          onProgress: (done, total) => setBatchProgress({ done, total }),
        }
      );
      downloadBlob(
        new Blob([new Uint8Array(zipBytes)], { type: "application/zip" }),
        "pas-foto-batch.zip"
      );
      onShowNotice(c.downloadedZip.replace("{count}", String(portraits.length)));
    } finally {
      setBusy(false);
      setBatchProgress(null);
    }
  };

  const handleCopyClipboard = async () => {
    if (typeof navigator === "undefined" || !navigator.clipboard?.write) return;
    setBusy(true);
    try {
      const res = await exportPortraitDigital(
        activePortrait,
        widthPx,
        heightPx,
        dpi,
        "png"
      );
      await navigator.clipboard.write([new ClipboardItem({ "image/png": res.blob })]);
      onShowNotice(c.copiedClipboard);
    } catch {
      onShowNotice(c.clipboardUnsupported);
    } finally {
      setBusy(false);
    }
  };

  const handleShare = async () => {
    if (typeof navigator === "undefined" || typeof navigator.share !== "function") return;
    setBusy(true);
    try {
      const fmt = format === "pdf" ? "jpg" : format;
      const res = await exportPortraitDigital(
        activePortrait,
        widthPx,
        heightPx,
        dpi,
        fmt,
        { quality, targetMaxBytes }
      );
      const file = new File([res.blob], `${filename || "pas-foto"}.${fmt}`, {
        type: res.blob.type,
      });
      await navigator.share({ files: [file], title: c.shareTitle });
    } catch {
      // user cancelled
    } finally {
      setBusy(false);
    }
  };

  const handleDownloadPrintPdf = async () => {
    setBusy(true);
    try {
      const bytes = await exportPrintSheetPdf(
        activePortrait,
        printPlan,
        printConfig,
        dpi
      );
      downloadBlob(
        new Blob([new Uint8Array(bytes)], { type: "application/pdf" }),
        `lembar-cetak-${printConfig.paper}.pdf`
      );
      onShowNotice(c.printPdfDownloaded);
    } finally {
      setBusy(false);
    }
  };

  const handleDownloadPrintImage = async (fmt: "jpg" | "png") => {
    setBusy(true);
    try {
      const canvas = renderPrintSheetPageCanvas(
        activePortrait,
        printPlan,
        0,
        printConfig,
        dpi
      );
      const blob = await new Promise<Blob>((resolve, reject) =>
        canvas.toBlob(
          (b) => (b ? resolve(b) : reject(new Error("Export failed"))),
          fmt === "png" ? "image/png" : "image/jpeg",
          fmt === "jpg" ? 0.94 : undefined
        )
      );
      canvas.width = 0;
      canvas.height = 0;
      downloadBlob(blob, `lembar-cetak-${printConfig.paper}.${fmt}`);
      onShowNotice(c.printImageDownloaded.replace("{fmt}", fmt.toUpperCase()));
    } finally {
      setBusy(false);
    }
  };

  const handleBrowserPrint = () => {
    const canvas = renderPrintSheetPageCanvas(
      activePortrait,
      printPlan,
      0,
      printConfig,
      dpi
    );
    const dataUrl = canvas.toDataURL("image/png");
    canvas.width = 0;
    canvas.height = 0;
    const win = window.open("", "_blank");
    if (!win) return;
    win.document.write(
      `<!doctype html><html><head><title>${c.printDocTitle}</title><style>@page{margin:0}body{margin:0;display:flex;justify-content:center;align-items:center}img{width:${printPlan.paperWidthCm}cm;height:${printPlan.paperHeightCm}cm}</style></head><body><img src="${dataUrl}" onload="window.print()" /></body></html>`
    );
    win.document.close();
  };

  return (
    <div className={styles.exportShell}>
      <div className={styles.exportGrid}>
        {/* Digital File Export */}
        <section className={styles.card} aria-label={c.digitalAria}>
          <div
            style={{
              display: "flex",
              justifyContent: "space-between",
              alignItems: "center",
              gap: 8,
            }}
          >
            <h2 className={styles.propsTitle}>{c.digitalTitle}</h2>
            <ActionButton size="sm" variant="secondary" onClick={onBackToEdit}>
              <ArrowLeft size={13} /> {c.backToEditor}
            </ActionButton>
          </div>

          <div className={styles.exportPreviewBox}>
            <div className={styles.canvasCheckerWrap} style={{ maxWidth: 96 }}>
              <canvas
                ref={digitalCanvasRef}
                style={{ display: "block", width: "100%", height: "auto" }}
              />
            </div>
            <div
              style={{ fontSize: 12, display: "flex", flexDirection: "column", gap: 4 }}
            >
              <strong>
                {widthPx} × {heightPx} px · {dpi} DPI
              </strong>
              {estimatedBytes !== null && (
                <span>
                  {c.estimatedSize} <strong>{formatBytes(estimatedBytes)}</strong>
                </span>
              )}
              <span className={styles.hintText}>{c.exifHint}</span>
            </div>
          </div>

          <div className={styles.field}>
            <span className={styles.fieldLabel}>{c.fileFormat}</span>
            <SegmentedTabs
              size="sm"
              value={format}
              onChange={(v) => setFormat(v as DigitalExportFormat)}
              options={[
                { value: "jpg", label: "JPG" },
                { value: "png", label: "PNG" },
                { value: "webp", label: "WebP" },
                { value: "pdf", label: "PDF" },
              ]}
            />
          </div>

          {format !== "png" && (
            <>
              <div className={styles.field}>
                <span className={styles.fieldLabel}>
                  <span>{c.imageQuality}</span>
                  <span>{Math.round(quality * 100)}%</span>
                </span>
                <RangeInput
                  min={35}
                  max={98}
                  value={Math.round(quality * 100)}
                  onChange={(e) => setQuality(Number(e.target.value) / 100)}
                />
              </div>

              <div className={styles.field}>
                <span className={styles.fieldLabel}>{c.targetSizeOptional}</span>
                <SegmentedTabs
                  size="xs"
                  value={targetMode}
                  onChange={(v) => setTargetMode(v as typeof targetMode)}
                  ariaLabel={c.targetSizeOptional}
                  options={c.targetPresets.map((tp) => ({
                    value: tp.value,
                    label: tp.label,
                  }))}
                />
                {targetMode === "custom" && (
                  <div
                    style={{
                      display: "flex",
                      alignItems: "center",
                      gap: 8,
                      marginTop: 4,
                    }}
                  >
                    <NumberInput
                      className={styles.input}
                      style={{ maxWidth: 110 }}
                      min={20}
                      max={5000}
                      value={customTargetKb}
                      onChange={(e) => setCustomTargetKb(Number(e.target.value) || 200)}
                    />
                    <span style={{ fontSize: 12, fontWeight: 700 }}>KB</span>
                  </div>
                )}
              </div>
            </>
          )}

          {targetWarning ? (
            <Alert variant="warning">{targetWarning}</Alert>
          ) : targetMaxBytes && estimatedBytes !== null ? (
            <Alert variant="success">
              {c.targetAchieved
                .replace("{actual}", formatBytes(estimatedBytes))
                .replace("{w}", String(widthPx))
                .replace("{h}", String(heightPx))}
            </Alert>
          ) : null}

          <div className={styles.filenameRow}>
            <div className={styles.filenameField}>
              <TextField
                variant="basic"
                label={c.filename}
                value={filename}
                onChange={(e) => setFilename(e.target.value)}
              />
            </div>
            <span className={styles.extBadge} aria-hidden="true">
              .{format}
            </span>
          </div>

          {batchProgress && (
            <div
              style={{
                display: "flex",
                justifyContent: "space-between",
                alignItems: "center",
              }}
            >
              <span style={{ fontSize: 12, fontWeight: 700 }}>
                {c.processingBatch
                  .replace("{done}", String(batchProgress.done))
                  .replace("{total}", String(batchProgress.total))}
              </span>
              <ActionButton
                size="sm"
                variant="secondary"
                onClick={() => abortRef.current?.abort()}
              >
                {c.cancel}
              </ActionButton>
            </div>
          )}

          <div className={styles.cardActions}>
            <ActionButton
              variant="primary"
              disabled={busy}
              onClick={() => void handleDownloadDigital()}
            >
              <Download size={15} />{" "}
              {c.downloadFmt.replace("{fmt}", format.toUpperCase())}
            </ActionButton>
            {portraits.length > 1 && (
              <ActionButton
                variant="secondary"
                disabled={busy}
                onClick={() => void handleDownloadBatchZip()}
              >
                <FolderArchive size={15} />{" "}
                {c.downloadAllZip.replace("{count}", String(portraits.length))}
              </ActionButton>
            )}
            <ActionButton
              variant="secondary"
              disabled={busy}
              onClick={() => void handleCopyClipboard()}
            >
              <ClipboardCopy size={14} /> {c.copy}
            </ActionButton>
            {typeof navigator !== "undefined" &&
              typeof navigator.share === "function" && (
                <ActionButton
                  variant="secondary"
                  disabled={busy}
                  onClick={() => void handleShare()}
                >
                  <Share2 size={14} /> {c.share}
                </ActionButton>
              )}
          </div>
        </section>

        {/* Print Sheet Export */}
        <section className={styles.card} aria-label={c.printAria}>
          <div
            style={{
              display: "flex",
              justifyContent: "space-between",
              alignItems: "center",
              gap: 8,
            }}
          >
            <h2 className={styles.propsTitle}>
              {c.printTitle.replace("{paper}", printConfig.paper.toUpperCase())}
            </h2>
            <ActionButton size="sm" variant="secondary" onClick={onOpenPrintEditor}>
              {c.configureSheet}
            </ActionButton>
          </div>

          <div className={styles.sheetPreviewBox}>
            <canvas
              ref={sheetCanvasRef}
              style={{
                maxWidth: "100%",
                maxHeight: 240,
                width: "auto",
                height: "auto",
                boxShadow: "var(--shadow-md)",
                borderRadius: 4,
              }}
            />
            {printPlan.totalPages > 1 && (
              <div className={styles.toolGroup}>
                <button
                  type="button"
                  className={styles.miniBtn}
                  disabled={safeSheetPage === 0}
                  onClick={() => setSheetPageIndex((p) => Math.max(0, p - 1))}
                >
                  {editorCopy.prevPage}
                </button>
                <span
                  style={{
                    fontSize: 11.5,
                    fontWeight: 700,
                    fontVariantNumeric: "tabular-nums",
                  }}
                >
                  {editorCopy.pageOf
                    .replace("{cur}", String(safeSheetPage + 1))
                    .replace("{total}", String(printPlan.totalPages))}
                </span>
                <button
                  type="button"
                  className={styles.miniBtn}
                  disabled={safeSheetPage >= printPlan.totalPages - 1}
                  onClick={() => setSheetPageIndex((p) => p + 1)}
                >
                  {editorCopy.nextPage}
                </button>
              </div>
            )}
          </div>

          <div
            style={{
              fontSize: 12,
              color: "var(--muted)",
              display: "flex",
              flexWrap: "wrap",
              gap: 10,
            }}
          >
            <span>
              {c.paperLabel}{" "}
              <strong>
                {printPlan.paperWidthCm.toFixed(1)} × {printPlan.paperHeightCm.toFixed(1)}{" "}
                cm
              </strong>
            </span>
            <span>
              {c.totalPhotosLabel} <strong>{printPlan.placed.length}</strong>{" "}
              {(printPlan.totalPages === 1
                ? c.pagesSuffixSingular
                : c.pagesSuffixPlural
              ).replace("{n}", String(printPlan.totalPages))}
            </span>
            <span>
              {c.efficiencyLabel} <strong>{printPlan.utilizationPct}%</strong>
            </span>
          </div>

          {printPlan.unplacedCount > 0 && (
            <Alert variant="warning">
              {c.overflowWarning.replace("{count}", String(printPlan.unplacedCount))}
            </Alert>
          )}

          <p className={styles.hintText}>
            <strong>{c.printTipStrong}</strong>
            {c.printTip1}
            <em>{c.printTipActual}</em>
            {c.printTip2}
            <em>{c.printTipFit}</em>
            {c.printTip3}
          </p>

          <div className={styles.cardActions}>
            <ActionButton
              variant="primary"
              disabled={busy}
              onClick={() => void handleDownloadPrintPdf()}
            >
              <Download size={15} /> {c.downloadPrintPdf}
            </ActionButton>
            <ActionButton
              variant="secondary"
              disabled={busy}
              onClick={() => void handleDownloadPrintImage("jpg")}
              title={c.downloadFmt.replace("{fmt}", "JPG")}
            >
              <Download size={13} /> JPG
            </ActionButton>
            <ActionButton
              variant="secondary"
              disabled={busy}
              onClick={() => void handleDownloadPrintImage("png")}
              title={c.downloadFmt.replace("{fmt}", "PNG")}
            >
              <Download size={13} /> PNG
            </ActionButton>
            <ActionButton variant="secondary" onClick={handleBrowserPrint}>
              <Printer size={14} /> {c.browserPrint}
            </ActionButton>
          </div>
        </section>
      </div>
    </div>
  );
}
