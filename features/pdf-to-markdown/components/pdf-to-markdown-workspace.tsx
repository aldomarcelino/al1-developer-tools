"use client";

import { useToolFile } from "@/hooks/use-tool-file";
import { useEffect, useMemo, useRef, useState, useTransition } from "react";
import {
  Check,
  Clock,
  Code2,
  Columns,
  Copy,
  Download,
  Eye,
  FileArchive,
  FileDown,
  FileText,
  Image as ImageIcon,
  Maximize2,
  Minimize2,
  RefreshCw,
  RotateCcw,
  ScanText,
  SlidersHorizontal,
  Table2,
  Trash2,
  Upload,
} from "lucide-react";
import { ToolHeader } from "@/components/cummon/tool-header";
import { ActionButton } from "@/components/ui/action-button";
import { Alert } from "@/components/ui/alert";
import { Checkbox } from "@/components/ui/checkbox";
import { CustomSelect } from "@/components/ui/custom-select";
import { DropArea } from "@/components/ui/drop-area";
import { ModalDialog } from "@/components/ui/modal-dialog";
import { PdfPagePreview } from "@/components/ui/pdf-page-preview";
import { RamuStatusStrip } from "@/components/ui/ramu-status-strip";
import { SegmentedTabs } from "@/components/ui/segmented-tabs";
import { Snackbar } from "@/components/ui/snackbar";
import { useSnackbar } from "@/hooks/use-snackbar";
import { trackToolUsed } from "@/lib/browser/analytics";
import { downloadBlob } from "@/lib/browser/download";
import { useI18n } from "@/lib/i18n/context";
import type { OcrLanguage } from "@/lib/ocr/tesseract-ocr";
import {
  createMarkdownZipBlob,
  embedAssetsAsBase64Markdown,
  renderPdfMarkdownPreview,
} from "../lib/markdown-assets";
import {
  type ConversionProgress,
  type PdfMarkdownResult,
  type PdfToMarkdownOptions,
  PDF_MD_LIMITS,
  extractMarkdownFromPdf,
  formatFileSize,
  getPdfJs,
  sanitizeMarkdownFilename,
  validatePdfFile,
} from "../lib/pdf-to-markdown";
import styles from "../pdf-to-markdown.module.css";

type ViewMode = "split" | "markdown" | "preview" | "compare";

function isAbortError(err: unknown): boolean {
  return err instanceof DOMException
    ? err.name === "AbortError"
    : err instanceof Error && err.name === "AbortError";
}

export function PdfToMarkdownWorkspace() {
  const { t } = useI18n();
  const c = t.pdfToMarkdown;
  const [file, setFile] = useState<File | null>(null);
  const [arrayBuffer, setArrayBuffer] = useState<ArrayBuffer | null>(null);
  const [options, setOptions] = useState<PdfToMarkdownOptions>(
    PDF_MD_LIMITS.defaultOptions
  );
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [result, setResult] = useState<PdfMarkdownResult | null>(null);
  const [editableMarkdown, setEditableMarkdown] = useState<string>("");
  const [viewMode, setViewMode] = useState<ViewMode>("split");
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

  const replaceInputRef = useRef<HTMLInputElement | null>(null);
  const abortRef = useRef<AbortController | null>(null);
  const pdfTaskDestroyRef = useRef<(() => void) | null>(null);

  const { snackbar, showSnackbar, dismissSnackbar } = useSnackbar();

  // Manage local object URLs for extracted images & charts and revoke cleanly.
  const assetUrls = useMemo(() => {
    const map = new Map<string, string>();
    if (!result?.assets?.length) return map;
    for (const asset of result.assets) {
      const blob = new Blob([asset.bytes.slice()], { type: asset.mime });
      map.set(asset.filename, URL.createObjectURL(blob));
    }
    return map;
  }, [result]);

  useEffect(() => {
    return () => {
      for (const url of assetUrls.values()) {
        URL.revokeObjectURL(url);
      }
    };
  }, [assetUrls]);

  // Abort any in-flight conversion when unmounting.
  useEffect(() => {
    return () => {
      abortRef.current?.abort();
      pdfTaskDestroyRef.current?.();
    };
  }, []);

  useEffect(() => {
    if (!isFullscreen) return;
    const prevBodyOverflow = document.body.style.overflow;
    const prevHtmlOverflow = document.documentElement.style.overflow;
    document.body.style.overflow = "hidden";
    document.documentElement.style.overflow = "hidden";

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape" && !settingsOpen) {
        setIsFullscreen(false);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => {
      document.body.style.overflow = prevBodyOverflow;
      document.documentElement.style.overflow = prevHtmlOverflow;
      window.removeEventListener("keydown", onKeyDown);
    };
  }, [isFullscreen, settingsOpen]);

  function handleCancel() {
    abortRef.current?.abort();
    pdfTaskDestroyRef.current?.();
    pdfTaskDestroyRef.current = null;
    setIsProcessing(false);
    setProgress({
      status: "idle",
      message: "",
      percent: 0,
      current: 0,
      total: 0,
    });
    showSnackbar(c.cancelledMsg, "info");
  }

  function handleReset() {
    abortRef.current?.abort();
    pdfTaskDestroyRef.current?.();
    pdfTaskDestroyRef.current = null;
    setFile(null);
    setArrayBuffer(null);
    setResult(null);
    setEditableMarkdown("");
    setError("");
    setSettingsOpen(false);
    setIsFullscreen(false);
    setViewMode("split");
    setProgress({
      status: "idle",
      message: "",
      percent: 0,
      current: 0,
      total: 0,
    });
    setIsProcessing(false);
    showSnackbar(c.resetMsg, "info");
  }

  async function convertDocument(buffer: ArrayBuffer, opts: PdfToMarkdownOptions) {
    abortRef.current?.abort();
    pdfTaskDestroyRef.current?.();
    const controller = new AbortController();
    abortRef.current = controller;

    setIsProcessing(true);
    setError("");
    setProgress({
      status: "parsing",
      message: c.loadingPdf,
      percent: 5,
      current: 0,
      total: 0,
    });

    let task: { destroy: () => Promise<void> } | null = null;
    try {
      const pdfjs = await getPdfJs();
      controller.signal.throwIfAborted();

      // Clone bytes so pdf.js worker transfer never detaches the stored buffer.
      const loadingTask = pdfjs.getDocument({
        data: new Uint8Array(buffer.slice(0)),
      });
      task = loadingTask;
      pdfTaskDestroyRef.current = () => void loadingTask.destroy().catch(() => {});

      const pdfDoc = await loadingTask.promise;
      controller.signal.throwIfAborted();

      const conversionResult = await extractMarkdownFromPdf(pdfDoc, opts, {
        signal: controller.signal,
        opsEnum: pdfjs.OPS as unknown as Record<string, number>,
        onProgress: (p) => {
          if (!controller.signal.aborted) setProgress(p);
        },
      });

      if (controller.signal.aborted) return;

      setResult(conversionResult);
      trackToolUsed("pdf-to-markdown");
      setEditableMarkdown(conversionResult.markdown);

      const successNotice = c.convertedMsg
        .replace("{pages}", String(conversionResult.totalPages))
        .replace("{words}", conversionResult.totalWords.toLocaleString());
      showSnackbar(successNotice, "success");
    } catch (cause) {
      if (isAbortError(cause) || controller.signal.aborted) return;
      const errName = cause instanceof Error ? cause.name : "";
      const errMsgRaw = cause instanceof Error ? cause.message : "";
      let errorMsg = c.convertError;
      if (errName === "PasswordException" || /password|encrypt/i.test(errMsgRaw)) {
        errorMsg = c.passwordError;
      } else if (
        errName === "InvalidPDFException" ||
        /invalid pdf|format error|no pdf header/i.test(errMsgRaw)
      ) {
        errorMsg = c.corruptedError;
      } else if (errMsgRaw) {
        errorMsg = errMsgRaw;
      }
      setResult(null);
      setEditableMarkdown("");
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
      if (task) {
        await task.destroy().catch(() => {});
      }
      if (abortRef.current === controller) {
        abortRef.current = null;
        pdfTaskDestroyRef.current = null;
        setIsProcessing(false);
      }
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
    setResult(null);
    setEditableMarkdown("");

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
      void convertDocument(arrayBuffer, updated);
    }
  }

  function handleOcrLanguageChange(value: string) {
    const lang = value as OcrLanguage;
    const updated = { ...options, ocrLanguage: lang };
    setOptions(updated);
    if (arrayBuffer && !isProcessing && options.enableOcr) {
      void convertDocument(arrayBuffer, updated);
    }
  }

  function handleRunOcr() {
    if (!arrayBuffer || isProcessing) return;
    const updated = { ...options, enableOcr: true };
    setOptions(updated);
    void convertDocument(arrayBuffer, updated);
  }

  function handleRunImageOcr() {
    if (!arrayBuffer || isProcessing) return;
    const updated = { ...options, extractImages: true, ocrImages: true };
    setOptions(updated);
    void convertDocument(arrayBuffer, updated);
  }

  function handleResetOptions() {
    setOptions(PDF_MD_LIMITS.defaultOptions);
    showSnackbar(c.optionsResetMsg, "info");
    if (arrayBuffer && !isProcessing) {
      void convertDocument(arrayBuffer, PDF_MD_LIMITS.defaultOptions);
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
    showSnackbar(c.downloadedFile.replace("{name}", filename), "success");
  }

  function handleDownloadZip() {
    if (!editableMarkdown || !file || !result?.assets.length) return;
    const mdFilename = sanitizeMarkdownFilename(file.name);
    const zipFilename = mdFilename.replace(/\.md$/i, ".zip");
    const blob = createMarkdownZipBlob(mdFilename, editableMarkdown, result.assets);
    downloadBlob(blob, zipFilename);
    showSnackbar(
      c.downloadZipDone
        .replace("{name}", zipFilename)
        .replace("{count}", String(result.assets.length)),
      "success"
    );
  }

  function handleDownloadOfflineMd() {
    if (!editableMarkdown || !file || !result?.assets.length) return;
    const baseName = sanitizeMarkdownFilename(file.name).replace(/\.md$/i, "");
    const offlineName = `${baseName}-offline.md`;
    const embedded = embedAssetsAsBase64Markdown(editableMarkdown, result.assets);
    const blob = new Blob([embedded], { type: "text/markdown;charset=utf-8" });
    downloadBlob(blob, offlineName);
    showSnackbar(c.downloadOfflineDone.replace("{name}", offlineName), "success");
  }

  function handleDownloadTxt() {
    if (!editableMarkdown || !file) return;
    const blob = new Blob([editableMarkdown], { type: "text/plain;charset=utf-8" });
    const baseName = file.name.replace(/\.pdf$/i, "");
    const filename = `${baseName}.txt`;
    downloadBlob(blob, filename);
    showSnackbar(c.downloadedFile.replace("{name}", filename), "success");
  }

  const renderedPreviewHtml = useMemo(
    () => renderPdfMarkdownPreview(editableMarkdown, assetUrls),
    [editableMarkdown, assetUrls]
  );

  const ocrLanguageOptions = useMemo(
    () => [
      { value: "ind+eng", label: c.ocrLangBoth },
      { value: "ind", label: c.ocrLangId },
      { value: "eng", label: c.ocrLangEn },
    ],
    [c.ocrLangBoth, c.ocrLangEn, c.ocrLangId]
  );

  const lowConfidencePages = useMemo(() => {
    if (!result?.warnings.length) return [];
    return result.warnings.filter((w) => w.kind === "lowConfidence");
  }, [result]);

  const ocrFailedPages = useMemo(() => {
    if (!result?.warnings.length) return [];
    return result.warnings.filter((w) => w.kind === "ocrFailed");
  }, [result]);

  const showScannedPrompt = Boolean(result?.hasScannedPages && !options.enableOcr);
  const showImageOcrPrompt = Boolean(
    result && result.assets.length > 0 && !options.ocrImages
  );

  useToolFile("pdf-to-markdown", (nextFile) => void handleFiles([nextFile]));

  return (
    <div className={`workspace-page page-width ${styles.scope}`}>
      <ToolHeader
        toolSlug="pdf-to-markdown"
        title="PDF to Markdown"
        icon={<FileDown size={24} />}
      />

      {!file ? (
        <div className="drop-stage">
          <DropArea
            variant="stacked"
            iconTone="lilac"
            fileKind="pdf"
            label={c.dropLabel}
            title={c.dropTitle}
            description={c.dropDesc}
            hint={c.dropHint}
            accept="application/pdf,.pdf"
            multiple={false}
            buttonLabel={c.selectPdf}
            buttonIcon={<Upload size={15} />}
            privacyLabel={c.privacyNote}
            loading={isProcessing}
            disabled={isProcessing}
            onFiles={handleFiles}
          />
          {error && (
            <div className={styles.dropErrorWrap}>
              <Alert variant="error" onDismiss={() => setError("")}>
                {error}
              </Alert>
            </div>
          )}
        </div>
      ) : (
        <div className={styles.workspaceBody}>
          {/* Loaded File Summary Bar */}
          <div className={styles.fileBar}>
            <div className={styles.fileInfo}>
              <div className={styles.fileIcon} aria-hidden="true">
                <FileText size={20} />
              </div>
              <div className={styles.fileDetails}>
                <div className={styles.fileName} title={file.name}>
                  {file.name}
                </div>
                <div className={styles.fileMeta}>
                  {formatFileSize(file.size)}
                  {result && (
                    <>
                      {" · "}
                      {c.pagesUnit.replace("{n}", String(result.totalPages))}
                      {" · "}
                      {c.wordsUnit.replace("{n}", result.totalWords.toLocaleString())}
                    </>
                  )}
                </div>
              </div>
            </div>

            <div className={styles.fileActions}>
              <input
                ref={replaceInputRef}
                type="file"
                accept="application/pdf,.pdf"
                style={{ display: "none" }}
                onChange={(e) => {
                  const list = e.target.files ? Array.from(e.target.files) : [];
                  if (list.length > 0) void handleFiles(list);
                  e.target.value = "";
                }}
              />
              <ActionButton
                variant="secondary"
                size="sm"
                onClick={() => setSettingsOpen(true)}
              >
                <SlidersHorizontal size={14} />
                <span>{c.settingsBtn}</span>
              </ActionButton>
              <ActionButton
                variant="secondary"
                size="sm"
                onClick={() => replaceInputRef.current?.click()}
                disabled={isProcessing}
              >
                <RefreshCw size={14} />
                <span>{c.replacePdf}</span>
              </ActionButton>
              <ActionButton
                variant="secondary"
                size="sm"
                onClick={handleReset}
                dangerHover
              >
                <Trash2 size={14} />
                <span>{c.reset}</span>
              </ActionButton>
            </div>
          </div>

          {isProcessing && (
            <RamuStatusStrip
              mood={progress.status === "ocr" ? "processing" : "scanning"}
              message={progress.message || c.processing}
              progress={{
                label:
                  progress.total > 0
                    ? `${progress.current}/${progress.total} · ${progress.percent}%`
                    : `${progress.percent}%`,
                percent: progress.percent,
                ariaLabel: progress.message || c.processing,
                cancelLabel: c.cancelBtn,
                onCancel: handleCancel,
              }}
            />
          )}

          {showScannedPrompt && !isProcessing && (
            <Alert variant="warning" title={c.scannedTitle}>
              <div className={styles.ocrPromptRow}>
                <span>{c.scannedDesc}</span>
                <div className={styles.ocrPromptControls}>
                  <CustomSelect
                    ariaLabel={c.ocrLangLabel}
                    value={options.ocrLanguage ?? "ind+eng"}
                    onChange={handleOcrLanguageChange}
                    options={ocrLanguageOptions}
                  />
                  <ActionButton variant="primary" size="sm" onClick={handleRunOcr}>
                    <ScanText size={14} />
                    <span>{c.runOcrBtn}</span>
                  </ActionButton>
                </div>
              </div>
            </Alert>
          )}

          {showImageOcrPrompt && !isProcessing && (
            <Alert
              variant="info"
              title={c.imagesDetectedTitle.replace(
                "{count}",
                String(result?.assets.length ?? 0)
              )}
            >
              <div className={styles.ocrPromptRow}>
                <span>{c.imagesDetectedDesc}</span>
                <div className={styles.ocrPromptControls}>
                  <ActionButton variant="secondary" size="sm" onClick={handleRunImageOcr}>
                    <ScanText size={14} />
                    <span>{c.ocrImagesBtn}</span>
                  </ActionButton>
                </div>
              </div>
            </Alert>
          )}

          {result && (
            <div
              className={[
                styles.resultCard,
                isFullscreen ? styles.resultCardFullscreen : "",
              ]
                .filter(Boolean)
                .join(" ")}
            >
              <div className={styles.resultToolbar}>
                <SegmentedTabs
                  size="sm"
                  mobileSize="xs"
                  ariaLabel={c.mdAria}
                  value={viewMode}
                  onChange={(val) => setViewMode(val as ViewMode)}
                  options={[
                    {
                      value: "split",
                      title: c.splitTitle,
                      label: (
                        <>
                          <Columns size={14} />
                          <span>{c.splitLabel}</span>
                        </>
                      ),
                    },
                    {
                      value: "markdown",
                      title: c.mdTitle,
                      label: (
                        <>
                          <Code2 size={14} />
                          <span>{c.mdLabel}</span>
                        </>
                      ),
                    },
                    {
                      value: "preview",
                      title: c.previewTitle,
                      label: (
                        <>
                          <Eye size={14} />
                          <span>{c.previewLabel}</span>
                        </>
                      ),
                    },
                    {
                      value: "compare",
                      title: c.compareTitle,
                      label: (
                        <>
                          <FileText size={14} />
                          <span>{c.compareLabel}</span>
                        </>
                      ),
                    },
                  ]}
                />

                <div className={styles.actionButtons}>
                  <ActionButton
                    variant="secondary"
                    size="sm"
                    success={copied}
                    onClick={handleCopy}
                  >
                    {copied ? <Check size={14} /> : <Copy size={14} />}
                    <span>{copied ? c.copiedBtn : c.copyMdBtn}</span>
                  </ActionButton>

                  <ActionButton variant="primary" size="sm" onClick={handleDownloadMd}>
                    <Download size={14} />
                    <span>{c.downloadMdBtn}</span>
                  </ActionButton>

                  {result.assets.length > 0 && (
                    <>
                      <ActionButton
                        variant="secondary"
                        size="sm"
                        onClick={handleDownloadZip}
                      >
                        <FileArchive size={14} />
                        <span>{c.downloadZipBtn}</span>
                      </ActionButton>
                      <ActionButton
                        variant="secondary"
                        size="sm"
                        onClick={handleDownloadOfflineMd}
                        title={c.downloadOfflineTitle}
                      >
                        <ImageIcon size={14} />
                        <span>{c.downloadOfflineBtn}</span>
                      </ActionButton>
                    </>
                  )}

                  <ActionButton variant="secondary" size="sm" onClick={handleDownloadTxt}>
                    <span>.txt</span>
                  </ActionButton>

                  <ActionButton
                    variant="secondary"
                    size="sm"
                    iconOnly
                    active={isFullscreen}
                    aria-pressed={isFullscreen}
                    onClick={() => setIsFullscreen((prev) => !prev)}
                    title={isFullscreen ? c.exitFullscreen : c.enterFullscreen}
                    aria-label={isFullscreen ? c.exitFullscreen : c.enterFullscreen}
                  >
                    {isFullscreen ? <Minimize2 size={14} /> : <Maximize2 size={14} />}
                  </ActionButton>
                </div>
              </div>

              <div
                className={`${styles.viewerContainer} ${
                  viewMode === "split" || viewMode === "compare"
                    ? styles.viewerContainerSplit
                    : ""
                }`}
              >
                {viewMode === "compare" && arrayBuffer && (
                  <div className={styles.pdfPreviewPane}>
                    <PdfPagePreview
                      pdf={arrayBuffer}
                      className={styles.pdfCanvas}
                      label={c.compareTitle}
                      copy={{
                        loadingPreview: c.pdfLoadingPreview,
                        failedPreview: c.pdfFailedPreview,
                        previous: c.pdfPrev,
                        next: c.pdfNext,
                        page: c.pdfPageLabel,
                      }}
                    />
                  </div>
                )}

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

                {(viewMode === "split" ||
                  viewMode === "preview" ||
                  viewMode === "compare") && (
                  <div
                    className={styles.previewPane}
                    dangerouslySetInnerHTML={{ __html: renderedPreviewHtml }}
                    aria-label={c.previewAria}
                  />
                )}
              </div>

              <div className={styles.editorFooter}>
                <span className={styles.footerStat}>
                  <FileText size={13} aria-hidden="true" />
                  <span>{c.statPages}</span>
                  <strong>{result.totalPages}</strong>
                </span>
                <span className={styles.footerStat}>
                  <span>{c.statWords}</span>
                  <strong>{result.totalWords.toLocaleString()}</strong>
                </span>
                <span className={styles.footerStat}>
                  <span>{c.statChars}</span>
                  <strong>{result.totalCharacters.toLocaleString()}</strong>
                </span>
                {result.tablesCount > 0 && (
                  <span className={styles.footerStat}>
                    <Table2 size={13} aria-hidden="true" />
                    <span>{c.statTables}</span>
                    <strong>{result.tablesCount}</strong>
                  </span>
                )}
                {result.assets.length > 0 && (
                  <span className={styles.footerStat}>
                    <ImageIcon size={13} aria-hidden="true" />
                    <span>{c.statImages}</span>
                    <strong>{result.assets.length}</strong>
                  </span>
                )}
                {result.ocrPagesCount > 0 && (
                  <span className={styles.footerStat}>
                    <ScanText size={13} aria-hidden="true" />
                    <span>{c.statOcrPages}</span>
                    <strong>{result.ocrPagesCount}</strong>
                  </span>
                )}
                <span className={styles.footerStat}>
                  <Clock size={13} aria-hidden="true" />
                  <span>{c.statReadTime}</span>
                  <strong>
                    {c.minUnit.replace("{n}", String(result.readingTimeMinutes))}
                  </strong>
                </span>
              </div>
            </div>
          )}

          {/* Inline status/validation alerts */}
          {(lowConfidencePages.length > 0 ||
            ocrFailedPages.length > 0 ||
            (error && !isProcessing)) && (
            <div className={styles.alertsStack}>
              {error && !isProcessing && (
                <Alert variant="error" onDismiss={() => setError("")}>
                  {error}
                </Alert>
              )}

              {lowConfidencePages.length > 0 && (
                <Alert variant="warning">
                  {c.ocrLowConfidenceWarn.replace(
                    "{pages}",
                    lowConfidencePages
                      .map((w) =>
                        w.confidence !== undefined
                          ? `${w.pageNumber} (${w.confidence}%)`
                          : String(w.pageNumber)
                      )
                      .join(", ")
                  )}
                </Alert>
              )}

              {ocrFailedPages.length > 0 && (
                <Alert variant="error">
                  {c.ocrFailedWarn.replace(
                    "{pages}",
                    ocrFailedPages.map((w) => w.pageNumber).join(", ")
                  )}
                </Alert>
              )}
            </div>
          )}
        </div>
      )}

      {/* Formatting Options Modal */}
      <ModalDialog
        open={settingsOpen}
        onClose={() => setSettingsOpen(false)}
        title={c.optionsTitle}
        maxWidth={560}
        footer={
          <div className={styles.modalFooter}>
            <div className={styles.modalStatus}>
              {isProcessing && (
                <>
                  <RefreshCw size={14} />
                  <span>{c.updating}</span>
                </>
              )}
            </div>
            <div className={styles.fileActions}>
              <ActionButton
                variant="secondary"
                size="sm"
                onClick={handleResetOptions}
                disabled={isProcessing}
              >
                <RotateCcw size={14} />
                <span>{c.resetOptionsBtn}</span>
              </ActionButton>
              <ActionButton
                variant="primary"
                size="sm"
                onClick={() => setSettingsOpen(false)}
              >
                <span>{c.doneBtn}</span>
              </ActionButton>
            </div>
          </div>
        }
      >
        <div className={styles.modalOptionsGrid}>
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
              checked={options.detectTables !== false}
              onChange={() => handleToggleOption("detectTables")}
              disabled={isProcessing}
            />
            <span>{c.optTables}</span>
          </label>

          <label className={styles.optionToggle}>
            <Checkbox
              checked={options.removeHeadersFooters !== false}
              onChange={() => handleToggleOption("removeHeadersFooters")}
              disabled={isProcessing}
            />
            <span>{c.optHeadersFooters}</span>
          </label>

          <label className={styles.optionToggle}>
            <Checkbox
              checked={options.extractImages !== false}
              onChange={() => handleToggleOption("extractImages")}
              disabled={isProcessing}
            />
            <span>{c.optImages}</span>
          </label>

          <label className={styles.optionToggle}>
            <Checkbox
              checked={Boolean(options.ocrImages)}
              onChange={() => handleToggleOption("ocrImages")}
              disabled={isProcessing || options.extractImages === false}
            />
            <span>{c.optOcrImages}</span>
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

          <label className={styles.optionToggle}>
            <Checkbox
              checked={Boolean(options.enableOcr)}
              onChange={() => handleToggleOption("enableOcr")}
              disabled={isProcessing}
            />
            <span>{c.optOcr}</span>
          </label>
        </div>

        <div className={styles.modalSelectRow}>
          <CustomSelect
            label={c.ocrLangLabel}
            layout="stacked"
            value={options.ocrLanguage ?? "ind+eng"}
            onChange={handleOcrLanguageChange}
            options={ocrLanguageOptions}
            disabled={isProcessing}
          />
        </div>
      </ModalDialog>

      <Snackbar snackbar={snackbar} onDismiss={dismissSnackbar} />
    </div>
  );
}
