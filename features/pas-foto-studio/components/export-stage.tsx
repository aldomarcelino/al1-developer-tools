"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import {
  AlertTriangle,
  ArrowLeft,
  CheckCircle2,
  ClipboardCopy,
  Download,
  FolderArchive,
  Printer,
  Share2,
} from "lucide-react";
import { ActionButton } from "@/components/ui/action-button";
import { NumberInput } from "@/components/ui/number-input";
import { RangeInput } from "@/components/ui/range-input";
import { SegmentedTabs } from "@/components/ui/segmented-tabs";
import { downloadBlob } from "@/lib/browser/download";
import { formatBytes } from "@/lib/format/file-size";
import {
  exportBatchPortraitsZip,
  exportPortraitDigital,
} from "../lib/exporter";
import {
  computePrintSheetPlan,
  exportPrintSheetPdf,
  renderPrintSheetPageCanvas,
} from "../lib/print-layout";
import { renderPasFoto } from "../lib/renderer";
import type {
  DigitalExportFormat,
  LoadedPortrait,
  PrintSheetConfig,
} from "../types";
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

const copyByLocale = {
  en: {
    targetPresets: [
      { value: "none", label: "No limit" },
      { value: "100", label: "< 100 KB" },
      { value: "200", label: "< 200 KB" },
      { value: "300", label: "< 300 KB" },
      { value: "500", label: "< 500 KB" },
      { value: "1024", label: "< 1 MB" },
      { value: "custom", label: "Custom" },
    ],
    targetWarning: (actual: string, w: number, h: number) =>
      `Smallest achievable size is ${actual} at ${w}×${h} px.`,
    downloadedFile: (name: string, ext: string, size: string) =>
      `Downloaded ${name}.${ext} (${size}).`,
    downloadedZip: (count: number) => `Downloaded ${count} ID photos in ZIP.`,
    copiedClipboard: "ID photo copied to clipboard.",
    clipboardUnsupported: "Image clipboard is not supported in this browser.",
    shareTitle: "ID Photo Studio",
    printPdfDownloaded: "Print-ready PDF sheet downloaded.",
    printImageDownloaded: (fmt: string) => `Print sheet ${fmt} downloaded.`,
    printDocTitle: "Print ID Photo",
    backToEditor: "Back to Editor",
    digitalAria: "Download Digital File",
    digitalTitle: "1. Digital ID Photo File",
    estimatedSize: "Estimated size:",
    exifHint: "EXIF & GPS metadata are stripped automatically.",
    fileFormat: "File Format",
    imageQuality: "Image Quality",
    targetSizeOptional: "Target File Size (Optional)",
    targetAchieved: (actual: string, w: number, h: number) =>
      `Target achieved (${actual}) without resizing ${w}×${h} px.`,
    filename: "File Name",
    processingBatch: (done: number, total: number) => `Processing ${done}/${total}...`,
    cancel: "Cancel",
    downloadFmt: (fmt: string) => `Download ${fmt}`,
    downloadAllZip: (count: number) => `Download All (${count} ZIP)`,
    copy: "Copy",
    share: "Share",
    printAria: "Print-Ready Sheet",
    printTitle: (paper: string) => `2. Print-Ready Sheet (${paper})`,
    configureSheet: "Configure Sheet",
    paperLabel: "Paper:",
    totalPhotosLabel: "Total photos:",
    pagesSuffix: (n: number) => `(${n} ${n === 1 ? "page" : "pages"})`,
    efficiencyLabel: "Paper efficiency:",
    overflowWarning: (count: number) =>
      `${count} photo(s) exceed the selected paper size. Reduce margins or pick a larger paper.`,
    downloadPrintPdf: "Download Print-Ready PDF",
    browserPrint: "Browser Print",
    printTipStrong: "Print Tip:",
    printTip1: " Print at 100% scale or ",
    printTipActual: "Actual Size",
    printTip2: ". Disable ",
    printTipFit: "Fit to Page",
    printTip3: " so ID photo dimensions stay exact. Printer margins may affect paper edges.",
  },
  id: {
    targetPresets: [
      { value: "none", label: "Tanpa batas" },
      { value: "100", label: "< 100 KB" },
      { value: "200", label: "< 200 KB" },
      { value: "300", label: "< 300 KB" },
      { value: "500", label: "< 500 KB" },
      { value: "1024", label: "< 1 MB" },
      { value: "custom", label: "Kustom" },
    ],
    targetWarning: (actual: string, w: number, h: number) =>
      `Ukuran terkecil yang tercapai ${actual} pada dimensi ${w}×${h} px.`,
    downloadedFile: (name: string, ext: string, size: string) =>
      `Berhasil mengunduh ${name}.${ext} (${size}).`,
    downloadedZip: (count: number) => `Berhasil mengunduh ${count} pas foto dalam ZIP.`,
    copiedClipboard: "Pas foto disalin ke clipboard.",
    clipboardUnsupported: "Clipboard gambar tidak didukung di browser ini.",
    shareTitle: "Pas Foto Studio",
    printPdfDownloaded: "PDF lembar siap cetak berhasil diunduh.",
    printImageDownloaded: (fmt: string) => `Lembar cetak ${fmt} berhasil diunduh.`,
    printDocTitle: "Cetak Pas Foto",
    backToEditor: "Kembali ke Editor",
    digitalAria: "Unduh File Digital",
    digitalTitle: "1. File Digital Pas Foto",
    estimatedSize: "Perkiraan ukuran:",
    exifHint: "Metadata EXIF & GPS otomatis dihapus.",
    fileFormat: "Format File",
    imageQuality: "Kualitas Gambar",
    targetSizeOptional: "Target Ukuran File (Opsional)",
    targetAchieved: (actual: string, w: number, h: number) =>
      `Target tercapai (${actual}) tanpa mengubah dimensi ${w}×${h} px.`,
    filename: "Nama File",
    processingBatch: (done: number, total: number) => `Memproses ${done}/${total}...`,
    cancel: "Batalkan",
    downloadFmt: (fmt: string) => `Unduh ${fmt}`,
    downloadAllZip: (count: number) => `Unduh Semua (${count} ZIP)`,
    copy: "Salin",
    share: "Bagikan",
    printAria: "Lembar Siap Cetak",
    printTitle: (paper: string) => `2. Lembar Siap Cetak (${paper})`,
    configureSheet: "Atur Lembar",
    paperLabel: "Kertas:",
    totalPhotosLabel: "Total foto:",
    pagesSuffix: (n: number) => `(${n} halaman)`,
    efficiencyLabel: "Efisiensi kertas:",
    overflowWarning: (count: number) =>
      `${count} foto melebihi ukuran kertas yang dipilih. Perkecil margin atau pilih kertas lebih besar.`,
    downloadPrintPdf: "Unduh PDF Siap Cetak",
    browserPrint: "Cetak Browser",
    printTipStrong: "Tips Cetak:",
    printTip1: " Cetak dengan skala 100% atau ",
    printTipActual: "Actual Size",
    printTip2: ". Nonaktifkan ",
    printTipFit: "Fit to Page",
    printTip3: " agar ukuran pas foto tidak berubah. Margin cetak printer dapat memengaruhi tepi kertas.",
  },
} as const;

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
  const { locale } = useI18n();
  const c = copyByLocale[locale];
  const digitalCanvasRef = useRef<HTMLCanvasElement>(null);
  const sheetCanvasRef = useRef<HTMLCanvasElement>(null);
  const [format, setFormat] = useState<DigitalExportFormat>("jpg");
  const [quality, setQuality] = useState(0.9);
  const [targetMode, setTargetMode] = useState("none");
  const [customTargetKb, setCustomTargetKb] = useState(200);
  const [filename, setFilename] = useState("pas-foto");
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
    const kb = targetMode === "custom" ? Math.max(20, customTargetKb) : Number(targetMode);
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
          setTargetWarning(c.targetWarning(formatBytes(res.actualBytes), widthPx, heightPx));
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

  // Render print sheet preview (page 0)
  useEffect(() => {
    const sheet = renderPrintSheetPageCanvas(
      activePortrait,
      printPlan,
      0,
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
  }, [activePortrait, printPlan, printConfig, dpi]);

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
      const safeBase =
        filename.trim().replace(/[^a-zA-Z0-9_-]+/g, "-") || "pas-foto";
      downloadBlob(res.blob, `${safeBase}.${format}`);
      onShowNotice(c.downloadedFile(safeBase, format, formatBytes(res.actualBytes)));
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
      onShowNotice(c.downloadedZip(portraits.length));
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
      const bytes = await exportPrintSheetPdf(activePortrait, printPlan, printConfig, dpi);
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
      onShowNotice(c.printImageDownloaded(fmt.toUpperCase()));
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
    <div style={{ display: "flex", flexDirection: "column", gap: 16 }}>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
        <ActionButton size="sm" variant="secondary" onClick={onBackToEdit}>
          <ArrowLeft size={14} /> {c.backToEditor}
        </ActionButton>
      </div>

      <div className={styles.exportGrid}>
        {/* Digital File Export */}
        <section className={styles.card} aria-label={c.digitalAria}>
          <h2 className={styles.propsTitle}>{c.digitalTitle}</h2>

          <div
            style={{
              display: "flex",
              alignItems: "center",
              gap: 16,
              padding: 12,
              borderRadius: 14,
              background: "var(--surface-inset)",
            }}
          >
            <div className={styles.canvasCheckerWrap} style={{ maxWidth: 110 }}>
              <canvas
                ref={digitalCanvasRef}
                style={{ display: "block", width: "100%", height: "auto" }}
              />
            </div>
            <div style={{ fontSize: 12, display: "flex", flexDirection: "column", gap: 4 }}>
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
                <div className={styles.toolGroup}>
                  {c.targetPresets.map((tp) => (
                    <button
                      key={tp.value}
                      type="button"
                      className={`${styles.miniBtn} ${
                        targetMode === tp.value ? styles.miniBtnActive : ""
                      }`}
                      onClick={() => setTargetMode(tp.value)}
                    >
                      {tp.label}
                    </button>
                  ))}
                </div>
                {targetMode === "custom" && (
                  <div style={{ display: "flex", alignItems: "center", gap: 8, marginTop: 4 }}>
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
            <div className={styles.noticeBox} role="status">
              <AlertTriangle size={14} style={{ flex: "none", marginTop: 2 }} />
              <span>{targetWarning}</span>
            </div>
          ) : targetMaxBytes && estimatedBytes !== null ? (
            <div className={`${styles.noticeBox} ${styles.okBox}`} role="status">
              <CheckCircle2 size={14} style={{ flex: "none", marginTop: 2 }} />
              <span>
                {c.targetAchieved(formatBytes(estimatedBytes), widthPx, heightPx)}
              </span>
            </div>
          ) : null}

          <label className={styles.field}>
            <span className={styles.fieldLabel}>{c.filename}</span>
            <input
              type="text"
              className={styles.input}
              value={filename}
              onChange={(e) => setFilename(e.target.value)}
            />
          </label>

          {batchProgress && (
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
              <span style={{ fontSize: 12, fontWeight: 700 }}>
                {c.processingBatch(batchProgress.done, batchProgress.total)}
              </span>
              <button
                type="button"
                className={styles.miniBtn}
                onClick={() => abortRef.current?.abort()}
              >
                {c.cancel}
              </button>
            </div>
          )}

          <div className={styles.toolGroup}>
            <ActionButton variant="primary" disabled={busy} onClick={() => void handleDownloadDigital()}>
              <Download size={15} /> {c.downloadFmt(format.toUpperCase())}
            </ActionButton>
            {portraits.length > 1 && (
              <ActionButton
                variant="secondary"
                disabled={busy}
                onClick={() => void handleDownloadBatchZip()}
              >
                <FolderArchive size={15} /> {c.downloadAllZip(portraits.length)}
              </ActionButton>
            )}
            <ActionButton variant="secondary" disabled={busy} onClick={() => void handleCopyClipboard()}>
              <ClipboardCopy size={14} /> {c.copy}
            </ActionButton>
            {typeof navigator !== "undefined" && typeof navigator.share === "function" && (
              <ActionButton variant="secondary" disabled={busy} onClick={() => void handleShare()}>
                <Share2 size={14} /> {c.share}
              </ActionButton>
            )}
          </div>
        </section>

        {/* Print Sheet Export */}
        <section className={styles.card} aria-label={c.printAria}>
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
            <h2 className={styles.propsTitle}>{c.printTitle(printConfig.paper.toUpperCase())}</h2>
            <button type="button" className={styles.miniBtn} onClick={onOpenPrintEditor}>
              {c.configureSheet}
            </button>
          </div>

          <div
            style={{
              padding: 14,
              borderRadius: 14,
              background: "var(--surface-inset)",
              display: "flex",
              justifyContent: "center",
            }}
          >
            <canvas
              ref={sheetCanvasRef}
              style={{
                maxWidth: "100%",
                maxHeight: 280,
                width: "auto",
                height: "auto",
                boxShadow: "var(--shadow-md)",
                borderRadius: 4,
              }}
            />
          </div>

          <div style={{ fontSize: 12, color: "var(--muted)", display: "flex", flexWrap: "wrap", gap: 10 }}>
            <span>
              {c.paperLabel} <strong>{printPlan.paperWidthCm.toFixed(1)} × {printPlan.paperHeightCm.toFixed(1)} cm</strong>
            </span>
            <span>
              {c.totalPhotosLabel} <strong>{printPlan.placed.length}</strong> {c.pagesSuffix(printPlan.totalPages)}
            </span>
            <span>
              {c.efficiencyLabel} <strong>{printPlan.utilizationPct}%</strong>
            </span>
          </div>

          {printPlan.unplacedCount > 0 && (
            <div className={styles.noticeBox} role="alert">
              <AlertTriangle size={14} style={{ flex: "none", marginTop: 2 }} />
              <span>{c.overflowWarning(printPlan.unplacedCount)}</span>
            </div>
          )}

          <div className={styles.toolGroup}>
            <ActionButton variant="primary" disabled={busy} onClick={() => void handleDownloadPrintPdf()}>
              <Download size={15} /> {c.downloadPrintPdf}
            </ActionButton>
            <ActionButton variant="secondary" disabled={busy} onClick={() => void handleDownloadPrintImage("jpg")}>
              JPG
            </ActionButton>
            <ActionButton variant="secondary" disabled={busy} onClick={() => void handleDownloadPrintImage("png")}>
              PNG
            </ActionButton>
            <ActionButton variant="secondary" onClick={handleBrowserPrint}>
              <Printer size={14} /> {c.browserPrint}
            </ActionButton>
          </div>

          <p className={styles.hintText}>
            <strong>{c.printTipStrong}</strong>
            {c.printTip1}
            <em>{c.printTipActual}</em>
            {c.printTip2}
            <em>{c.printTipFit}</em>
            {c.printTip3}
          </p>
        </section>
      </div>
    </div>
  );
}
