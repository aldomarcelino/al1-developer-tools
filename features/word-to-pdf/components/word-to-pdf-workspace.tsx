"use client";

import { trackToolUsed } from "@/lib/browser/analytics";

import { useRef, useState } from "react";
import {
  FileText,
  Upload,
  Download,
  X,
  AlertCircle,
  CheckCircle2,
} from "lucide-react";
import { DropArea } from "@/components/ui/drop-area";
import { ToolHeader } from "@/components/cummon/tool-header";
import { ActionButton } from "@/components/ui/action-button";
import { CustomSelect } from "@/components/ui/custom-select";
import { Snackbar } from "@/components/ui/snackbar";
import { useSnackbar } from "@/hooks/use-snackbar";
import { downloadBlob } from "@/lib/browser/download";
import { useI18n } from "@/lib/i18n/context";
import {
  type PageSize,
  type Orientation,
  type MarginOption,
  type PageSettings,
  type ConversionProgress,
  WORD_LIMITS,
  PAGE_SIZE_OPTIONS,
  ORIENTATION_OPTIONS,
  MARGIN_OPTIONS,
  validateDocxFile,
  sanitizeOutputFilename,
  formatFileSize,
  convertRenderedDocxToPdf,
} from "../lib/word-to-pdf";
import { DocumentPreview } from "./document-preview";
import styles from "@/styles/shared/toolkit.module.css";
import local from "../word-to-pdf.module.css";

const copyByLocale = {
  en: {
    invalidWord: "Invalid Word document.",
    readFailed: "Failed to read the selected file.",
    previewNotReady: "Document preview is not ready yet. Please wait a moment.",
    startingConversion: "Starting PDF conversion...",
    pdfDownloaded: "PDF downloaded successfully!",
    convertedSuccess: (name: string) => `Converted "${name}" successfully.`,
    compileFailed: "Failed to compile PDF document.",
    title: "Word to PDF",
    dropLabel: "Upload Word document",
    dropTitle: "Convert Word (.docx, .doc) to PDF",
    dropDesc:
      "Drop your DOCX or DOC file here. Parse and convert to PDF directly in your browser with formatting preserved.",
    dropHint: "Supports .docx and .doc files up to 25 MB.",
    selectFile: "Select Word File",
    readyForConversion: "Ready for conversion",
    convertAnother: "Convert Another Document",
    pageSize: "Page Size",
    pageSizeAria: "Select page paper size",
    orientation: "Orientation",
    orientationAria: "Select page orientation",
    margin: "Margin",
    marginAria: "Select page margin",
    convertDownload: "Convert & Download PDF",
    reset: "Reset",
  },
  id: {
    invalidWord: "Dokumen Word tidak valid.",
    readFailed: "Gagal membaca file yang dipilih.",
    previewNotReady: "Pratinjau dokumen belum siap. Tunggu sebentar.",
    startingConversion: "Memulai konversi ke PDF...",
    pdfDownloaded: "PDF berhasil diunduh!",
    convertedSuccess: (name: string) => `Berhasil mengonversi "${name}".`,
    compileFailed: "Gagal menyusun dokumen PDF.",
    title: "Word ke PDF",
    dropLabel: "Unggah dokumen Word",
    dropTitle: "Ubah Word (.docx, .doc) ke PDF",
    dropDesc:
      "Letakkan file DOCX atau DOC di sini. Dokumen diproses dan diubah ke PDF langsung di browser dengan format tetap terjaga.",
    dropHint: "Mendukung file .docx dan .doc hingga 25 MB.",
    selectFile: "Pilih File Word",
    readyForConversion: "Siap dikonversi",
    convertAnother: "Ubah Dokumen Lain",
    pageSize: "Ukuran Kertas",
    pageSizeAria: "Pilih ukuran kertas halaman",
    orientation: "Orientasi",
    orientationAria: "Pilih orientasi halaman",
    margin: "Margin",
    marginAria: "Pilih margin halaman",
    convertDownload: "Konversi & Unduh PDF",
    reset: "Reset",
  },
} as const;

export function WordToPdfWorkspace() {
  const { locale } = useI18n();
  const copy = copyByLocale[locale];
  const [file, setFile] = useState<File | null>(null);
  const [arrayBuffer, setArrayBuffer] = useState<ArrayBuffer | null>(null);
  const [settings, setSettings] = useState<PageSettings>({
    pageSize: WORD_LIMITS.defaultPageSize,
    orientation: WORD_LIMITS.defaultOrientation,
    margin: WORD_LIMITS.defaultMargin,
  });
  const [progress, setProgress] = useState<ConversionProgress>({
    status: "idle",
    message: "",
    percent: 0,
  });
  const [isConverting, setIsConverting] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  const { snackbar, showSnackbar, dismissSnackbar } = useSnackbar();
  const previewContainerRef = useRef<HTMLDivElement | null>(null);

  function handleReset() {
    setFile(null);
    setArrayBuffer(null);
    setError("");
    setNotice("");
    setProgress({ status: "idle", message: "", percent: 0 });
    setIsConverting(false);
  }

  async function handleFiles(files: File[]) {
    if (!files.length) return;
    const selectedFile = files[0];
    const validation = validateDocxFile(selectedFile);
    if (!validation.valid) {
      setError(validation.error ?? copy.invalidWord);
      showSnackbar(validation.error ?? copy.invalidWord, "error");
      return;
    }

    setError("");
    setNotice("");
    setFile(selectedFile);

    try {
      const buffer = await selectedFile.arrayBuffer();
      setArrayBuffer(buffer);
    } catch {
      setError(copy.readFailed);
      showSnackbar(copy.readFailed, "error");
    }
  }

  async function handleConvertPdf() {
    if (!file || !previewContainerRef.current) {
      setError(copy.previewNotReady);
      return;
    }

    setIsConverting(true);
    setError("");
    setNotice("");
    setProgress({
      status: "compiling",
      message: copy.startingConversion,
      percent: 5,
    });

    try {
      const outputBytes = await convertRenderedDocxToPdf(
        previewContainerRef.current,
        settings,
        (msg, pct) => {
          setProgress({
            status: "compiling",
            message: msg,
            percent: pct,
          });
        }
      );

      const outputFilename = sanitizeOutputFilename(file.name);
      const pdfBlob = new Blob([outputBytes.buffer as ArrayBuffer], {
        type: "application/pdf",
      });
      downloadBlob(pdfBlob, outputFilename);
      trackToolUsed("word-to-pdf");

      setProgress({
        status: "done",
        message: copy.pdfDownloaded,
        percent: 100,
      });

      const successMsg = copy.convertedSuccess(outputFilename);
      setNotice(successMsg);
      showSnackbar(successMsg, "success");
    } catch (cause) {
      const errorMsg =
        cause instanceof Error ? cause.message : copy.compileFailed;
      setError(errorMsg);
      showSnackbar(errorMsg, "error");
      setProgress({
        status: "error",
        message: errorMsg,
        percent: 0,
      });
    } finally {
      setIsConverting(false);
    }
  }

  return (
    <div className={`workspace-page page-width ${styles.toolkit}`}>
      <ToolHeader
        toolSlug="word-to-pdf"
        title={copy.title}
        icon={<FileText size={24} />}
      />

      <div className={local.workspace}>
        {/* Drop area when no file is loaded */}
        {!file && (
          <div className="drop-stage">
            <DropArea
              variant="stacked"
              iconTone="green"
              label={copy.dropLabel}
              title={copy.dropTitle}
              description={copy.dropDesc}
              hint={copy.dropHint}
              accept=".docx,.doc,application/vnd.openxmlformats-officedocument.wordprocessingml.document,application/msword"
              multiple={false}
              buttonLabel={copy.selectFile}
              buttonIcon={<Upload size={15} />}
              loading={false}
              disabled={isConverting}
              onFiles={handleFiles}
            />
          </div>
        )}

        {/* File loaded state and controls */}
        {file && (
          <>
            <div className={local.fileSummary}>
              <div className={local.fileInfo}>
                <div className={local.fileIcon}>
                  <FileText size={22} />
                </div>
                <div className={local.fileDetails}>
                  <div className={local.fileName} title={file.name}>
                    {file.name}
                  </div>
                  <div className={local.fileMeta}>
                    <span>{formatFileSize(file.size)}</span>
                    <span>·</span>
                    <span>{copy.readyForConversion}</span>
                  </div>
                </div>
              </div>

              <div className={local.actionsGroup}>
                <ActionButton
                  variant="secondary"
                  size="sm"
                  onClick={handleReset}
                  disabled={isConverting}
                  dangerHover
                >
                  <X size={14} />
                  {copy.convertAnother}
                </ActionButton>
              </div>
            </div>

            {/* Page settings card */}
            <div className={local.optionsCard}>
              <div className={local.optionsGrid}>
                <div className={local.optionItem}>
                  <span className={local.optionLabel}>{copy.pageSize}</span>
                  <CustomSelect
                    value={settings.pageSize}
                    onChange={(val) =>
                      setSettings((prev) => ({ ...prev, pageSize: val as PageSize }))
                    }
                    options={PAGE_SIZE_OPTIONS}
                    disabled={isConverting}
                    ariaLabel={copy.pageSizeAria}
                  />
                </div>

                <div className={local.optionItem}>
                  <span className={local.optionLabel}>{copy.orientation}</span>
                  <CustomSelect
                    value={settings.orientation}
                    onChange={(val) =>
                      setSettings((prev) => ({
                        ...prev,
                        orientation: val as Orientation,
                      }))
                    }
                    options={ORIENTATION_OPTIONS}
                    disabled={isConverting}
                    ariaLabel={copy.orientationAria}
                  />
                </div>

                <div className={local.optionItem}>
                  <span className={local.optionLabel}>{copy.margin}</span>
                  <CustomSelect
                    value={settings.margin}
                    onChange={(val) =>
                      setSettings((prev) => ({
                        ...prev,
                        margin: val as MarginOption,
                      }))
                    }
                    options={MARGIN_OPTIONS}
                    disabled={isConverting}
                    ariaLabel={copy.marginAria}
                  />
                </div>
              </div>

              <div className={local.actionsRow}>
                <div className={local.actionsGroup}>
                  <ActionButton
                    variant="primary"
                    onClick={handleConvertPdf}
                    disabled={isConverting || !arrayBuffer}
                    loading={isConverting}
                  >
                    <Download size={15} />
                    {copy.convertDownload}
                  </ActionButton>

                  <ActionButton
                    variant="secondary"
                    onClick={handleReset}
                    disabled={isConverting}
                    dangerHover
                  >
                    <X size={14} />
                    {copy.reset}
                  </ActionButton>
                </div>
              </div>
            </div>
          </>
        )}

        {/* Real-time conversion progress bar */}
        {isConverting && (
          <div className={local.progressContainer}>
            <div className={local.progressTop}>
              <span className={local.progressMessage}>{progress.message}</span>
              <span className={local.progressPercent}>{progress.percent}%</span>
            </div>
            <div className={local.progressBar}>
              <div
                className={local.progressFill}
                style={{ width: `${progress.percent}%` }}
              />
            </div>
          </div>
        )}

        {/* Alerts */}
        {error && (
          <div className={local.errorAlert} role="alert">
            <span style={{ display: "inline-flex", alignItems: "center", gap: 6 }}>
              <AlertCircle size={16} />
              {error}
            </span>
          </div>
        )}

        {notice && !error && (
          <div className={local.noticeAlert}>
            <span style={{ display: "inline-flex", alignItems: "center", gap: 6 }}>
              <CheckCircle2 size={16} color="var(--accent)" />
              {notice}
            </span>
          </div>
        )}

        {/* Live Document Preview */}
        {file && arrayBuffer && (
          <DocumentPreview
            arrayBuffer={arrayBuffer}
            settings={settings}
            containerRef={previewContainerRef}
            onError={(msg) => {
              setError(msg);
              showSnackbar(msg, "error");
            }}
          />
        )}
      </div>

      <Snackbar snackbar={snackbar} onDismiss={dismissSnackbar} />
    </div>
  );
}
