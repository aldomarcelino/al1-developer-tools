"use client";

import { useToolFile } from "@/hooks/use-tool-file";
import { useEffect, useRef, useState, useTransition } from "react";
import {
  Check,
  Clock,
  Code2,
  Columns,
  Copy,
  Download,
  Eye,
  FileDown,
  FileText,
  Maximize2,
  Minimize2,
  RefreshCw,
  RotateCcw,
  SlidersHorizontal,
  Trash2,
  Upload,
} from "lucide-react";
import { ToolHeader } from "@/components/cummon/tool-header";
import { ActionButton } from "@/components/ui/action-button";
import { Alert } from "@/components/ui/alert";
import { Checkbox } from "@/components/ui/checkbox";
import { DropArea } from "@/components/ui/drop-area";
import { ModalDialog } from "@/components/ui/modal-dialog";
import { SegmentedTabs } from "@/components/ui/segmented-tabs";
import { Snackbar } from "@/components/ui/snackbar";
import { renderMarkdownToHtml } from "@/lib/markdown/render-html";
import { useSnackbar } from "@/hooks/use-snackbar";
import { trackToolUsed } from "@/lib/browser/analytics";
import { downloadBlob } from "@/lib/browser/download";
import { useI18n } from "@/lib/i18n/context";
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

export function PdfToMarkdownWorkspace() {
  const { t } = useI18n();
  const c = t.pdfToMarkdown;
  const [file, setFile] = useState<File | null>(null);
  const [arrayBuffer, setArrayBuffer] = useState<ArrayBuffer | null>(null);
  const [options, setOptions] = useState<PdfToMarkdownOptions>(PDF_MD_LIMITS.defaultOptions);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [isFullscreen, setIsFullscreen] = useState(false);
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
  const replaceInputRef = useRef<HTMLInputElement | null>(null);

  const { snackbar, showSnackbar, dismissSnackbar } = useSnackbar();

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

  function handleReset() {
    setFile(null);
    setArrayBuffer(null);
    setResult(null);
    setEditableMarkdown("");
    setError("");
    setSettingsOpen(false);
    setIsFullscreen(false);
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

      const successNotice = c.convertedMsg
        .replace("{pages}", String(conversionResult.totalPages))
        .replace("{words}", conversionResult.totalWords.toLocaleString());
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
      void convertDocument(arrayBuffer, updated);
    }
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

  function handleDownloadTxt() {
    if (!editableMarkdown || !file) return;
    const blob = new Blob([editableMarkdown], { type: "text/plain;charset=utf-8" });
    const baseName = file.name.replace(/\.pdf$/i, "");
    const filename = `${baseName}.txt`;
    downloadBlob(blob, filename);
    showSnackbar(c.downloadedFile.replace("{name}", filename), "success");
  }

  const renderedPreviewHtml = renderMarkdownToHtml(editableMarkdown);

  useToolFile("pdf-to-markdown", (file) => void handleFiles([file]));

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
                disabled={isProcessing}
                dangerHover
              >
                <Trash2 size={14} />
                <span>{c.reset}</span>
              </ActionButton>
            </div>
          </div>

          {isProcessing && (
            <div className={styles.progressCard} role="status" aria-live="polite">
              <div className={styles.progressInfo}>
                <span>{progress.message || c.processing}</span>
                <span className={styles.progressPercent}>{progress.percent}%</span>
              </div>
              <div className={styles.progressBarTrack} aria-hidden="true">
                <div
                  className={styles.progressBarFill}
                  style={{ width: `${progress.percent}%` }}
                />
              </div>
            </div>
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
                  onChange={(val) => setViewMode(val as "split" | "markdown" | "preview")}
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
                <span className={styles.footerStat}>
                  <Clock size={13} aria-hidden="true" />
                  <span>{c.statReadTime}</span>
                  <strong>{c.minUnit.replace("{n}", String(result.readingTimeMinutes))}</strong>
                </span>
              </div>
            </div>
          )}

          {/* Inline status/validation alerts placed below the two-column editor/preview */}
          {(result?.hasScannedPages || (error && !isProcessing)) && (
            <div className={styles.alertsStack}>
              {error && !isProcessing && (
                <Alert variant="error" onDismiss={() => setError("")}>
                  {error}
                </Alert>
              )}

              {result?.hasScannedPages && (
                <Alert variant="warning" title={c.scannedTitle}>
                  {c.scannedDesc}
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
      </ModalDialog>

      <Snackbar snackbar={snackbar} onDismiss={dismissSnackbar} />
    </div>
  );
}
