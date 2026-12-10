"use client";

import { trackToolUsed } from "@/lib/browser/analytics";

import { useState, useTransition } from "react";
import {
  FileDown,
  Upload,
  Copy,
  Check,
  Download,
  X,
  AlertTriangle,
  FileText,
  Clock,
  Sparkles,
  Columns,
  Code2,
  Eye,
  RotateCcw,
} from "lucide-react";
import { Checkbox } from "@/components/ui/checkbox";
import { DropArea } from "@/components/ui/drop-area";
import { ToolHeader } from "@/components/cummon/tool-header";
import { ActionButton } from "@/components/ui/action-button";
import { Snackbar } from "@/components/ui/snackbar";
import { useSnackbar } from "@/hooks/use-snackbar";
import { useI18n } from "@/lib/i18n/context";
import { downloadBlob } from "@/lib/browser/download";
import { renderMarkdownToHtml } from "@/features/markdown-editor/lib/markdown";
import {
  type PdfToMarkdownOptions,
  type PdfMarkdownResult,
  type ConversionProgress,
  PDF_MD_LIMITS,
  validatePdfFile,
  formatFileSize,
  sanitizeMarkdownFilename,
  getPdfJs,
  extractMarkdownFromPdf,
} from "../lib/pdf-to-markdown";
import styles from "../pdf-to-markdown.module.css";

const copyByLocale = {
  en: {
    loadingPdf: "Loading PDF document...",
    convertedMsg: (pages: number, words: string) =>
      `Successfully converted ${pages} page(s) to Markdown (${words} words).`,
    convertError: "Failed to convert PDF document.",
    invalidPdf: "Invalid PDF file.",
    readError: "Failed to read the selected file.",
    copiedMd: "Markdown copied to clipboard!",
    copyFailed: "Failed to copy to clipboard.",
    downloadedFile: (name: string) => `Downloaded ${name}`,
    dropLabel: "Upload PDF document",
    dropTitle: "Convert PDF to Markdown (.md)",
    dropDesc:
      "Drop your PDF here. Extracts text, headings, and formatting directly into clean Markdown in your browser.",
    dropHint: "Supports text-based PDF files up to 50 MB.",
    selectPdf: "Select PDF File",
    pagesUnit: (n: number) => `${n} page(s)`,
    wordsUnit: (n: string) => `${n} words`,
    changePdf: "Change PDF",
    optionsTitle: "Formatting Options",
    updating: "Updating...",
    optHeadings: "Detect Headings (#, ##, ###)",
    optDividers: "Page Dividers (---)",
    optLists: "Detect Bullet & Numbered Lists",
    optLinks: "Extract Hyperlinks",
    optCode: "Detect Code & Monospace",
    optComments: "Page Comments (<!-- Page N -->)",
    optLineBreaks: "Preserve Exact Line Breaks",
    processing: "Processing...",
    scannedTitle: "Notice: Scanned pages detected.",
    scannedDesc:
      "Some pages in this document do not contain selectable text. Image-based or photocopy scans require OCR to extract text into Markdown.",
    statPages: "Pages:",
    statWords: "Words:",
    statChars: "Characters:",
    statReadTime: "Reading time:",
    minUnit: (n: number) => `~${n} min`,
    splitTitle: "Side-by-side Editor & Preview",
    splitLabel: "Split",
    mdTitle: "Raw Markdown Editor",
    mdLabel: "Markdown",
    previewTitle: "Rendered Document Preview",
    previewLabel: "Preview",
    copiedBtn: "Copied!",
    copyMdBtn: "Copy Markdown",
    downloadMdBtn: "Download .md",
    mdPlaceholder: "Extracted Markdown appears here...",
    mdAria: "Extracted Markdown content",
    previewAria: "Rendered Markdown Preview",
  },
  id: {
    loadingPdf: "Memuat dokumen PDF...",
    convertedMsg: (pages: number, words: string) =>
      `Berhasil mengubah ${pages} halaman ke Markdown (${words} kata).`,
    convertError: "Gagal mengonversi dokumen PDF.",
    invalidPdf: "File PDF tidak valid.",
    readError: "Gagal membaca file yang dipilih.",
    copiedMd: "Markdown berhasil disalin ke clipboard!",
    copyFailed: "Gagal menyalin ke clipboard.",
    downloadedFile: (name: string) => `Berhasil mengunduh ${name}`,
    dropLabel: "Unggah dokumen PDF",
    dropTitle: "Ubah PDF ke Markdown (.md)",
    dropDesc:
      "Taruh file PDF di sini. Teks, heading, dan format langsung diekstrak menjadi Markdown yang bersih di browser Anda.",
    dropHint: "Mendukung file PDF berbasis teks hingga 50 MB.",
    selectPdf: "Pilih File PDF",
    pagesUnit: (n: number) => `${n} halaman`,
    wordsUnit: (n: string) => `${n} kata`,
    changePdf: "Ganti PDF",
    optionsTitle: "Opsi Pemformatan",
    updating: "Memperbarui...",
    optHeadings: "Deteksi Heading (#, ##, ###)",
    optDividers: "Pemisah Halaman (---)",
    optLists: "Deteksi Daftar Poin & Bernomor",
    optLinks: "Ekstrak Tautan (Hyperlink)",
    optCode: "Deteksi Blok Kode & Monospace",
    optComments: "Komentar Halaman (<!-- Page N -->)",
    optLineBreaks: "Pertahankan Pemisah Baris Asli",
    processing: "Memproses...",
    scannedTitle: "Catatan: Terdeteksi halaman hasil scan.",
    scannedDesc:
      "Sebagian halaman di dokumen ini tidak memiliki teks yang dapat diseleksi. Dokumen berbasis gambar atau hasil fotokopi memerlukan OCR untuk diekstrak ke Markdown.",
    statPages: "Halaman:",
    statWords: "Kata:",
    statChars: "Karakter:",
    statReadTime: "Estimasi baca:",
    minUnit: (n: number) => `~${n} mnt`,
    splitTitle: "Editor & Pratinjau Berdampingan",
    splitLabel: "Berdampingan",
    mdTitle: "Editor Markdown Mentah",
    mdLabel: "Markdown",
    previewTitle: "Pratinjau Dokumen",
    previewLabel: "Pratinjau",
    copiedBtn: "Tersalin!",
    copyMdBtn: "Salin Markdown",
    downloadMdBtn: "Unduh .md",
    mdPlaceholder: "Hasil Markdown akan muncul di sini...",
    mdAria: "Konten Markdown hasil ekstraksi",
    previewAria: "Pratinjau Markdown",
  },
} as const;

export function PdfToMarkdownWorkspace() {
  const { locale } = useI18n();
  const c = copyByLocale[locale];
  const [file, setFile] = useState<File | null>(null);
  const [arrayBuffer, setArrayBuffer] = useState<ArrayBuffer | null>(null);
  const [options, setOptions] = useState<PdfToMarkdownOptions>(PDF_MD_LIMITS.defaultOptions);
  const [result, setResult] = useState<PdfMarkdownResult | null>(null);
  const [editableMarkdown, setEditableMarkdown] = useState<string>("");
  const [viewMode, setViewMode] = useState<"split" | "markdown" | "preview">("split");
  const [copied, setCopied] = useState(false);
  const [isProcessing, setIsProcessing] = useState(false);
  const [, startTransition] = useTransition();
  const [error, setError] = useState("");
  const [progress, setProgress] = useState<ConversionProgress>({
    status: "idle",
    message: "",
    percent: 0,
    current: 0,
    total: 0,
  });

  const { snackbar, showSnackbar, dismissSnackbar } = useSnackbar();

  function handleReset() {
    setFile(null);
    setArrayBuffer(null);
    setResult(null);
    setEditableMarkdown("");
    setError("");
    setProgress({
      status: "idle",
      message: "",
      percent: 0,
      current: 0,
      total: 0,
    });
    setIsProcessing(false);
  }

  async function convertDocument(buffer: ArrayBuffer, opts: PdfToMarkdownOptions) {
    setIsProcessing(true);
    setError("");
    setProgress({
      status: "parsing",
      message: c.loadingPdf,
      percent: 10,
      current: 0,
      total: 0,
    });

    try {
      const pdfjs = await getPdfJs();
      const pdfDoc = await pdfjs.getDocument({ data: buffer }).promise;

      const conversionResult = await extractMarkdownFromPdf(pdfDoc, opts, (p) => {
        setProgress(p);
      });

      setResult(conversionResult);
      trackToolUsed("pdf-to-markdown");
      setEditableMarkdown(conversionResult.markdown);

      const successNotice = c.convertedMsg(
        conversionResult.totalPages,
        conversionResult.totalWords.toLocaleString()
      );
      showSnackbar(successNotice, "success");
    } catch (cause) {
      const errorMsg = cause instanceof Error ? cause.message : c.convertError;
      setError(errorMsg);
      showSnackbar(errorMsg, "error");
      setProgress({
        status: "error",
        message: errorMsg,
        percent: 0,
        current: 0,
        total: 0,
      });
    } finally {
      setIsProcessing(false);
    }
  }

  async function handleFiles(files: File[]) {
    if (!files.length) return;
    const selectedFile = files[0];
    const validation = validatePdfFile(selectedFile);
    if (!validation.valid) {
      const errorMsg = validation.error ?? c.invalidPdf;
      setError(errorMsg);
      showSnackbar(errorMsg, "error");
      return;
    }

    setError("");
    setFile(selectedFile);

    try {
      const buffer = await selectedFile.arrayBuffer();
      setArrayBuffer(buffer);
      await convertDocument(buffer, options);
    } catch {
      const readError = c.readError;
      setError(readError);
      showSnackbar(readError, "error");
    }
  }

  function handleToggleOption(key: keyof PdfToMarkdownOptions) {
    const updated = {
      ...options,
      [key]: !options[key],
    };
    setOptions(updated);
    if (arrayBuffer && !isProcessing) {
      convertDocument(arrayBuffer, updated);
    }
  }

  async function handleCopy() {
    if (!editableMarkdown) return;
    try {
      await navigator.clipboard.writeText(editableMarkdown);
      setCopied(true);
      showSnackbar(c.copiedMd, "success");
      setTimeout(() => setCopied(false), 2000);
    } catch {
      showSnackbar(c.copyFailed, "error");
    }
  }

  function handleDownloadMd() {
    if (!editableMarkdown || !file) return;
    const blob = new Blob([editableMarkdown], { type: "text/markdown;charset=utf-8" });
    const filename = sanitizeMarkdownFilename(file.name);
    downloadBlob(blob, filename);
    showSnackbar(c.downloadedFile(filename), "success");
  }

  function handleDownloadTxt() {
    if (!editableMarkdown || !file) return;
    const blob = new Blob([editableMarkdown], { type: "text/plain;charset=utf-8" });
    const baseName = file.name.replace(/\.pdf$/i, "");
    const filename = `${baseName}.txt`;
    downloadBlob(blob, filename);
    showSnackbar(c.downloadedFile(filename), "success");
  }

  const renderedPreviewHtml = renderMarkdownToHtml(editableMarkdown);

  return (
    <div className={`workspace-page page-width ${styles.workspace}`}>
      <ToolHeader
        toolSlug="pdf-to-markdown"
        title="PDF to Markdown"
        icon={<FileDown size={24} />}
      />

      {!file && (
        <div className="drop-stage">
          <DropArea
            variant="stacked"
            iconTone="lilac"
            label={c.dropLabel}
            title={c.dropTitle}
            description={c.dropDesc}
            hint={c.dropHint}
            accept="application/pdf,.pdf"
            multiple={false}
            buttonLabel={c.selectPdf}
            buttonIcon={<Upload size={15} />}
            loading={isProcessing}
            disabled={isProcessing}
            onFiles={handleFiles}
          />
        </div>
      )}

      {file && (
        <>
          <div className={styles.fileSummary}>
            <div className={styles.fileInfo}>
              <div className={styles.fileIcon}>
                <FileText size={22} />
              </div>
              <div className={styles.fileDetails}>
                <div className={styles.fileName} title={file.name}>
                  {file.name}
                </div>
                <div className={styles.fileMeta}>
                  <span>{formatFileSize(file.size)}</span>
                  {result && (
                    <>
                      <span>•</span>
                      <span>{c.pagesUnit(result.totalPages)}</span>
                      <span>•</span>
                      <span>{c.wordsUnit(result.totalWords.toLocaleString())}</span>
                    </>
                  )}
                </div>
              </div>
            </div>
            <div className={styles.fileActions}>
              <ActionButton
                variant="secondary"
                size="sm"
                onClick={handleReset}
                disabled={isProcessing}
              >
                <RotateCcw size={14} />
                <span>{c.changePdf}</span>
              </ActionButton>
            </div>
          </div>

          <div className={styles.optionsCard}>
            <div className={styles.optionsHeader}>
              <h3 className={styles.optionsTitle}>{c.optionsTitle}</h3>
              {isProcessing && (
                <span className={styles.fileMeta}>
                  <Sparkles size={14} /> {c.updating}
                </span>
              )}
            </div>
            <div className={styles.optionsGrid}>
              <label className={styles.optionToggle}>
                <Checkbox
                  checked={options.headingDetection}
                  onChange={() => handleToggleOption("headingDetection")}
                  disabled={isProcessing}
                />
                <span>{c.optHeadings}</span>
              </label>

              <label className={styles.optionToggle}>
                <Checkbox
                  checked={options.includePageDividers}
                  onChange={() => handleToggleOption("includePageDividers")}
                  disabled={isProcessing}
                />
                <span>{c.optDividers}</span>
              </label>

              <label className={styles.optionToggle}>
                <Checkbox
                  checked={options.detectLists}
                  onChange={() => handleToggleOption("detectLists")}
                  disabled={isProcessing}
                />
                <span>{c.optLists}</span>
              </label>

              <label className={styles.optionToggle}>
                <Checkbox
                  checked={options.detectLinks}
                  onChange={() => handleToggleOption("detectLinks")}
                  disabled={isProcessing}
                />
                <span>{c.optLinks}</span>
              </label>

              <label className={styles.optionToggle}>
                <Checkbox
                  checked={options.detectCodeBlocks}
                  onChange={() => handleToggleOption("detectCodeBlocks")}
                  disabled={isProcessing}
                />
                <span>{c.optCode}</span>
              </label>

              <label className={styles.optionToggle}>
                <Checkbox
                  checked={options.includePageHeaders}
                  onChange={() => handleToggleOption("includePageHeaders")}
                  disabled={isProcessing}
                />
                <span>{c.optComments}</span>
              </label>

              <label className={styles.optionToggle}>
                <Checkbox
                  checked={options.preserveLineBreaks}
                  onChange={() => handleToggleOption("preserveLineBreaks")}
                  disabled={isProcessing}
                />
                <span>{c.optLineBreaks}</span>
              </label>
            </div>
          </div>

          {isProcessing && (
            <div className={styles.progressCard}>
              <div className={styles.progressInfo}>
                <span>{progress.message || c.processing}</span>
                <span>{progress.percent}%</span>
              </div>
              <div className={styles.progressBarTrack}>
                <div
                  className={styles.progressBarFill}
                  style={{ width: `${progress.percent}%` }}
                />
              </div>
            </div>
          )}

          {result?.hasScannedPages && (
            <div className={styles.alertWarning}>
              <AlertTriangle size={18} />
              <div>
                <strong>{c.scannedTitle}</strong> {c.scannedDesc}
              </div>
            </div>
          )}

          {result && (
            <>
              <div className={styles.statsBar}>
                <div className={styles.statItem}>
                  <FileText size={14} />
                  <span>{c.statPages}</span>
                  <strong>{result.totalPages}</strong>
                </div>
                <div className={styles.statItem}>
                  <span>{c.statWords}</span>
                  <strong>{result.totalWords.toLocaleString()}</strong>
                </div>
                <div className={styles.statItem}>
                  <span>{c.statChars}</span>
                  <strong>{result.totalCharacters.toLocaleString()}</strong>
                </div>
                <div className={styles.statItem}>
                  <Clock size={14} />
                  <span>{c.statReadTime}</span>
                  <strong>{c.minUnit(result.readingTimeMinutes)}</strong>
                </div>
              </div>

              <div className={styles.resultCard}>
                <div className={styles.resultToolbar}>
                  <div className={styles.viewModeButtons}>
                    <button
                      type="button"
                      className={`${styles.modeButton} ${
                        viewMode === "split" ? styles.modeButtonActive : ""
                      }`}
                      onClick={() => setViewMode("split")}
                      title={c.splitTitle}
                    >
                      <Columns size={14} />
                      <span>{c.splitLabel}</span>
                    </button>
                    <button
                      type="button"
                      className={`${styles.modeButton} ${
                        viewMode === "markdown" ? styles.modeButtonActive : ""
                      }`}
                      onClick={() => setViewMode("markdown")}
                      title={c.mdTitle}
                    >
                      <Code2 size={14} />
                      <span>{c.mdLabel}</span>
                    </button>
                    <button
                      type="button"
                      className={`${styles.modeButton} ${
                        viewMode === "preview" ? styles.modeButtonActive : ""
                      }`}
                      onClick={() => setViewMode("preview")}
                      title={c.previewTitle}
                    >
                      <Eye size={14} />
                      <span>{c.previewLabel}</span>
                    </button>
                  </div>

                  <div className={styles.actionButtons}>
                    <ActionButton
                      variant="secondary"
                      size="sm"
                      onClick={handleCopy}
                    >
                      {copied ? <Check size={14} /> : <Copy size={14} />}
                      <span>{copied ? c.copiedBtn : c.copyMdBtn}</span>
                    </ActionButton>

                    <ActionButton
                      variant="primary"
                      size="sm"
                      onClick={handleDownloadMd}
                    >
                      <Download size={14} />
                      <span>{c.downloadMdBtn}</span>
                    </ActionButton>

                    <ActionButton
                      variant="secondary"
                      size="sm"
                      onClick={handleDownloadTxt}
                    >
                      <span>.txt</span>
                    </ActionButton>
                  </div>
                </div>

                <div
                  className={`${styles.viewerContainer} ${
                    viewMode === "split" ? styles.viewerContainerSplit : ""
                  }`}
                >
                  {(viewMode === "split" || viewMode === "markdown") && (
                    <div className={styles.editorPane}>
                      <textarea
                        className={styles.editorTextarea}
                        value={editableMarkdown}
                        onChange={(e) => {
                          const val = e.target.value;
                          startTransition(() => {
                            setEditableMarkdown(val);
                          });
                        }}
                        placeholder={c.mdPlaceholder}
                        spellCheck={false}
                        aria-label={c.mdAria}
                      />
                    </div>
                  )}

                  {(viewMode === "split" || viewMode === "preview") && (
                    <div
                      className={styles.previewPane}
                      dangerouslySetInnerHTML={{ __html: renderedPreviewHtml }}
                      aria-label={c.previewAria}
                    />
                  )}
                </div>
              </div>
            </>
          )}
        </>
      )}

      {error && !isProcessing && (
        <div className={styles.alertWarning}>
          <AlertTriangle size={18} />
          <div>{error}</div>
        </div>
      )}

      <Snackbar snackbar={snackbar} onDismiss={dismissSnackbar} />
    </div>
  );
}
