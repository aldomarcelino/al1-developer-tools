"use client";

import { useToolFile } from "@/hooks/use-tool-file";
import { useCallback, useRef, useState } from "react";
import { Download, FileSliders, FileText, RefreshCw, Trash2, Upload } from "lucide-react";
import { ToolHeader } from "@/components/cummon/tool-header";
import { ActionButton } from "@/components/ui/action-button";
import { Alert } from "@/components/ui/alert";
import { CustomSelect } from "@/components/ui/custom-select";
import { DropArea } from "@/components/ui/drop-area";
import { Snackbar } from "@/components/ui/snackbar";
import { useSnackbar } from "@/hooks/use-snackbar";
import { trackToolUsed } from "@/lib/browser/analytics";
import { downloadBlob } from "@/lib/browser/download";
import { useI18n } from "@/lib/i18n/context";
import {
  type ConversionProgress,
  type MarginOption,
  type Orientation,
  type PageSettings,
  type PageSize,
  MARGIN_OPTIONS,
  ORIENTATION_OPTIONS,
  PAGE_SIZE_OPTIONS,
  WORD_LIMITS,
  convertRenderedDocxToPdf,
  formatFileSize,
  sanitizeOutputFilename,
  validateDocxFile,
} from "../lib/word-to-pdf";
import local from "../word-to-pdf.module.css";
import { DocumentPreview } from "./document-preview";

export function WordToPdfWorkspace() {
  const { t } = useI18n();
  const c = t.wordToPdf.workspace;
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
  const replaceInputRef = useRef<HTMLInputElement | null>(null);

  const [ready, setReady] = useState(false);
  const onReady = useCallback(() => setReady(true), []);
  const onError = useCallback(
    (message: string) => {
      setReady(false);
      setError(message);
      showSnackbar(message, "error");
    },
    [showSnackbar]
  );

  function handleReset() {
    setReady(false);
    setFile(null);
    setArrayBuffer(null);
    setError("");
    setNotice("");
    setProgress({ status: "idle", message: "", percent: 0 });
    setIsConverting(false);
    showSnackbar(c.resetMsg, "info");
  }

  async function handleFiles(files: File[]) {
    if (!files.length) return;
    const selectedFile = files[0];
    const validation = validateDocxFile(selectedFile);
    if (!validation.valid) {
      const errMsg = validation.error ?? c.invalidWord;
      setError(errMsg);
      showSnackbar(errMsg, "error");
      return;
    }

    setError("");
    setNotice("");
    setReady(false);
    setArrayBuffer(null);
    setFile(selectedFile);

    try {
      const buffer = await selectedFile.arrayBuffer();
      setArrayBuffer(buffer);
      showSnackbar(c.fileLoadedMsg.replace("{name}", selectedFile.name), "success");
    } catch {
      setError(c.readFailed);
      showSnackbar(c.readFailed, "error");
    }
  }

  async function handleConvertPdf() {
    if (!file || !previewContainerRef.current) {
      setError(c.previewNotReady);
      return;
    }

    setIsConverting(true);
    setError("");
    setNotice("");
    setProgress({
      status: "compiling",
      message: c.startingConversion,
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
        message: c.pdfDownloaded,
        percent: 100,
      });

      const successMsg = c.convertedSuccess.replace("{name}", outputFilename);
      setNotice(successMsg);
      showSnackbar(successMsg, "success");
    } catch (cause) {
      const errorMsg = cause instanceof Error ? cause.message : c.compileFailed;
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

  useToolFile("word-to-pdf", (file) => void handleFiles([file]));

  return (
    <div className={`workspace-page page-width ${local.scope}`}>
      <ToolHeader toolSlug="word-to-pdf" title={c.title} icon={<FileText size={24} />} />

      {!file ? (
        <div className="drop-stage">
          <DropArea
            variant="stacked"
            iconTone="green"
            fileKind="doc"
            label={c.dropLabel}
            title={c.dropTitle}
            description={c.dropDesc}
            hint={c.dropHint}
            accept=".docx,.doc,application/vnd.openxmlformats-officedocument.wordprocessingml.document,application/msword"
            multiple={false}
            buttonLabel={c.selectFile}
            buttonIcon={<Upload size={15} />}
            privacyLabel={c.privacyNote}
            loading={false}
            disabled={isConverting}
            onFiles={handleFiles}
          />
          {error && (
            <div className={local.dropErrorWrap}>
              <Alert variant="error" onDismiss={() => setError("")}>
                {error}
              </Alert>
            </div>
          )}
        </div>
      ) : (
        <div className={local.workspaceBody}>
          {/* Loaded File Summary Bar */}
          <div className={local.fileBar}>
            <div className={local.fileInfo}>
              <div className={local.fileIcon} aria-hidden="true">
                <FileText size={20} />
              </div>
              <div className={local.fileDetails}>
                <div className={local.fileName} title={file.name}>
                  {file.name}
                </div>
                <div className={local.fileMeta}>
                  {formatFileSize(file.size)} · {c.readyForConversion}
                </div>
              </div>
            </div>

            <div className={local.actionsGroup}>
              <input
                ref={replaceInputRef}
                type="file"
                accept=".docx,.doc,application/vnd.openxmlformats-officedocument.wordprocessingml.document,application/msword"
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
                onClick={() => replaceInputRef.current?.click()}
                disabled={isConverting}
              >
                <RefreshCw size={14} />
                {c.replaceFile}
              </ActionButton>
              <ActionButton
                variant="secondary"
                size="sm"
                onClick={handleReset}
                disabled={isConverting}
                dangerHover
              >
                <Trash2 size={14} />
                {c.reset}
              </ActionButton>
            </div>
          </div>

          <div className={local.splitLayout}>
            {/* Left: Page Setup & Export */}
            <aside
              className={`${local.panel} ${local.configPanel}`}
              aria-label={c.configHeading}
            >
              <div className={local.panelHeader}>
                <h2 className={local.panelTitle}>
                  <span className={`${local.geoAccent} ${local.accentLime}`} />
                  <FileSliders size={16} />
                  {c.configHeading}
                </h2>
              </div>

              <div className={local.optionItem}>
                <span className={local.optionLabel}>{c.pageSize}</span>
                <CustomSelect
                  variant="basic"
                  value={settings.pageSize}
                  onChange={(val) =>
                    setSettings((prev) => ({ ...prev, pageSize: val as PageSize }))
                  }
                  options={[{ value: "source", label: c.original }, ...PAGE_SIZE_OPTIONS]}
                  disabled={isConverting}
                  ariaLabel={c.pageSizeAria}
                />
              </div>

              {settings.pageSize !== "source" && (
                <div className={local.optionItem}>
                  <span className={local.optionLabel}>{c.orientation}</span>
                  <CustomSelect
                    variant="basic"
                    value={settings.orientation}
                    onChange={(val) =>
                      setSettings((prev) => ({
                        ...prev,
                        orientation: val as Orientation,
                      }))
                    }
                    options={ORIENTATION_OPTIONS}
                    disabled={isConverting}
                    ariaLabel={c.orientationAria}
                  />
                </div>
              )}

              <div className={local.optionItem}>
                <span className={local.optionLabel}>{c.margin}</span>
                <CustomSelect
                  variant="basic"
                  value={settings.margin}
                  onChange={(val) =>
                    setSettings((prev) => ({
                      ...prev,
                      margin: val as MarginOption,
                    }))
                  }
                  options={[{ value: "source", label: c.original }, ...MARGIN_OPTIONS]}
                  disabled={isConverting}
                  ariaLabel={c.marginAria}
                />
              </div>

              {isConverting && (
                <div className={local.progressCard} role="status" aria-live="polite">
                  <div className={local.progressTop}>
                    <span className={local.progressMessage}>{progress.message}</span>
                    <span className={local.progressPercent}>{progress.percent}%</span>
                  </div>
                  <div className={local.progressBar} aria-hidden="true">
                    <div
                      className={local.progressFill}
                      style={{ width: `${progress.percent}%` }}
                    />
                  </div>
                </div>
              )}

              <ActionButton
                variant="primary"
                onClick={handleConvertPdf}
                disabled={isConverting || !arrayBuffer || !ready}
                loading={isConverting}
              >
                <Download size={15} />
                {c.convertDownload}
              </ActionButton>
            </aside>

            {/* Right: Live Document Preview */}
            {arrayBuffer && (
              <DocumentPreview
                arrayBuffer={arrayBuffer}
                settings={settings}
                containerRef={previewContainerRef}
                onReady={onReady}
                onError={onError}
              />
            )}
          </div>

          {/* Inline status/validation alerts placed below the two-column workspace */}
          {(error || notice) && (
            <div className={local.alertsStack}>
              {error && (
                <Alert variant="error" onDismiss={() => setError("")}>
                  {error}
                </Alert>
              )}
              {notice && !error && (
                <Alert variant="success" onDismiss={() => setNotice("")}>
                  {notice}
                </Alert>
              )}
            </div>
          )}
        </div>
      )}

      <Snackbar snackbar={snackbar} onDismiss={dismissSnackbar} />
    </div>
  );
}
