"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import {
  Archive,
  FileSliders,
  FileText,
  Images,
  RefreshCw,
  Trash2,
  Upload,
} from "lucide-react";
import { ToolHeader } from "@/components/cummon/tool-header";
import { ActionButton } from "@/components/ui/action-button";
import { Alert } from "@/components/ui/alert";
import { CustomSelect } from "@/components/ui/custom-select";
import { DropArea } from "@/components/ui/drop-area";
import { Snackbar } from "@/components/ui/snackbar";
import { StatTile } from "@/components/ui/stat-tile";
import { useSnackbar } from "@/hooks/use-snackbar";
import { useToolFile } from "@/hooks/use-tool-file";
import { trackToolUsed } from "@/lib/browser/analytics";
import { downloadBlob } from "@/lib/browser/download";
import { useI18n } from "@/lib/i18n/context";
import { BRAND_COLORS } from "../../../lib/brand-colors.ts";
import {
  type ConversionOptions,
  type ImageFormat,
  type RenderProgress,
  type RenderedPage,
  type ScaleOption,
  FORMAT_OPTIONS,
  PDF_LIMITS,
  SCALE_OPTIONS,
  canvasToBlob,
  formatFileSize,
  generatePageFilename,
  generateZipFilename,
  getPdfJs,
  getScaleFactor,
  packagePagesAsZip,
  sanitizeBaseFilename,
  validatePdfFile,
} from "../lib/pdf-to-image";
import local from "../pdf-to-image.module.css";
import { PagePreviewCard } from "./page-preview-card";

export function PdfToImageWorkspace() {
  const { t } = useI18n();
  const copy = t.pdfToImage.workspace;
  const { snackbar, showSnackbar, dismissSnackbar } = useSnackbar();

  const [file, setFile] = useState<File | null>(null);
  const [pages, setPages] = useState<RenderedPage[]>([]);
  const [options, setOptions] = useState<ConversionOptions>({
    format: PDF_LIMITS.defaultFormat,
    scale: PDF_LIMITS.defaultScale,
  });
  const [progress, setProgress] = useState<RenderProgress>({
    current: 0,
    total: 0,
    status: "idle",
    message: "",
  });
  const [isRendering, setIsRendering] = useState(false);
  const [isZipping, setIsZipping] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  const activeUrls = useRef<Set<string>>(new Set());
  const abortControllerRef = useRef<AbortController | null>(null);
  const replaceInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    const urls = activeUrls.current;
    return () => {
      for (const url of urls) {
        URL.revokeObjectURL(url);
      }
      urls.clear();
    };
  }, []);

  function revokeAllUrls() {
    for (const url of activeUrls.current) {
      URL.revokeObjectURL(url);
    }
    activeUrls.current.clear();
  }

  function handleReset() {
    if (abortControllerRef.current) {
      abortControllerRef.current.abort();
      abortControllerRef.current = null;
    }
    revokeAllUrls();
    setFile(null);
    setPages([]);
    setError("");
    setNotice("");
    setProgress({ current: 0, total: 0, status: "idle", message: "" });
    setIsRendering(false);
    showSnackbar(copy.resetMsg, "info");
  }

  async function startConversion(pdfFile: File, currentOptions: ConversionOptions) {
    const validation = validatePdfFile(pdfFile);
    if (!validation.valid) {
      const errMsg = validation.error ?? copy.invalidPdf;
      setError(errMsg);
      showSnackbar(errMsg, "error");
      return;
    }

    if (abortControllerRef.current) {
      abortControllerRef.current.abort();
    }
    const abortController = new AbortController();
    abortControllerRef.current = abortController;

    revokeAllUrls();
    setPages([]);
    setError("");
    setNotice("");
    setIsRendering(true);
    setProgress({
      current: 0,
      total: 0,
      status: "loading",
      message: copy.loadingPdf,
    });

    try {
      const pdfjs = await getPdfJs();
      const buffer = await pdfFile.arrayBuffer();

      if (abortController.signal.aborted) return;

      const loadingTask = pdfjs.getDocument({
        data: new Uint8Array(buffer),
        useSystemFonts: true,
      });

      const pdfDoc = await loadingTask.promise;
      const totalPages = pdfDoc.numPages;

      if (totalPages <= 0) {
        throw new Error(copy.noPagesError);
      }

      if (totalPages > PDF_LIMITS.maxPages) {
        throw new Error(
          copy.maxPagesError
            .replace("{total}", String(totalPages))
            .replace("{max}", String(PDF_LIMITS.maxPages))
        );
      }

      const baseName = sanitizeBaseFilename(pdfFile.name);
      const scaleFactor = getScaleFactor(currentOptions.scale);
      const renderedList: RenderedPage[] = [];

      setProgress({
        current: 0,
        total: totalPages,
        status: "rendering",
        message: copy.renderingFirst.replace("{total}", String(totalPages)),
      });

      for (let pageNum = 1; pageNum <= totalPages; pageNum++) {
        if (abortController.signal.aborted) break;

        setProgress({
          current: pageNum,
          total: totalPages,
          status: "rendering",
          message: copy.renderingPage
            .replace("{page}", String(pageNum))
            .replace("{total}", String(totalPages)),
        });

        const page = await pdfDoc.getPage(pageNum);
        const viewport = page.getViewport({ scale: scaleFactor });

        const canvas = document.createElement("canvas");
        const canvasWidth = Math.floor(viewport.width);
        const canvasHeight = Math.floor(viewport.height);
        canvas.width = canvasWidth;
        canvas.height = canvasHeight;

        const context = canvas.getContext("2d", { willReadFrequently: false });
        if (!context) {
          throw new Error(copy.canvasError);
        }

        context.fillStyle = BRAND_COLORS.surface;
        context.fillRect(0, 0, canvasWidth, canvasHeight);

        const renderTask = page.render({
          canvasContext: context,
          viewport,
          canvas,
        });

        await renderTask.promise;

        if (abortController.signal.aborted) break;

        const blob = await canvasToBlob(
          canvas,
          currentOptions.format,
          currentOptions.quality
        );

        const previewUrl = URL.createObjectURL(blob);
        activeUrls.current.add(previewUrl);

        const filename = generatePageFilename(
          baseName,
          pageNum,
          totalPages,
          currentOptions.format
        );

        const pageResult: RenderedPage = {
          pageIndex: pageNum - 1,
          pageNumber: pageNum,
          width: canvasWidth,
          height: canvasHeight,
          blob,
          previewUrl,
          filename,
          size: blob.size,
        };

        renderedList.push(pageResult);
        setPages([...renderedList]);
      }

      if (!abortController.signal.aborted) {
        setProgress({
          current: totalPages,
          total: totalPages,
          status: "done",
          message: copy.finishedRendering.replace("{total}", String(totalPages)),
        });
        trackToolUsed("pdf-to-image");
        const doneMsg = copy.convertedNotice
          .replace("{total}", String(totalPages))
          .replace("{format}", currentOptions.format.toUpperCase());
        setNotice(doneMsg);
        showSnackbar(doneMsg, "success");
      }
    } catch (cause) {
      if (!abortController.signal.aborted) {
        const errorMsg = cause instanceof Error ? cause.message : copy.convertFailed;
        setError(errorMsg);
        showSnackbar(errorMsg, "error");
        setProgress((prev) => ({
          ...prev,
          status: "error",
          message: errorMsg,
        }));
      }
    } finally {
      setIsRendering(false);
    }
  }

  function handleFiles(files: File[]) {
    if (!files.length) return;
    const selectedFile = files[0];
    const validation = validatePdfFile(selectedFile);
    if (!validation.valid) {
      const errMsg = validation.error ?? copy.invalidPdf;
      setError(errMsg);
      showSnackbar(errMsg, "error");
      return;
    }
    setFile(selectedFile);
    void startConversion(selectedFile, options);
  }

  useToolFile("pdf-to-image", (source) => handleFiles([source]));

  function handleFormatChange(val: string) {
    const newFormat = val as ImageFormat;
    const nextOptions = { ...options, format: newFormat };
    setOptions(nextOptions);
    if (file && !isRendering) {
      void startConversion(file, nextOptions);
    }
  }

  function handleScaleChange(val: string) {
    const newScale = val as ScaleOption;
    const nextOptions = { ...options, scale: newScale };
    setOptions(nextOptions);
    if (file && !isRendering) {
      void startConversion(file, nextOptions);
    }
  }

  function handleDownloadPage(page: RenderedPage) {
    downloadBlob(page.blob, page.filename);
    showSnackbar(copy.downloadStartedMsg.replace("{name}", page.filename), "success");
  }

  function handleCopiedPage(page: RenderedPage) {
    showSnackbar(copy.copiedPageMsg.replace("{n}", String(page.pageNumber)), "success");
  }

  async function handleDownloadAllZip() {
    if (!pages.length || !file) return;

    setIsZipping(true);
    setError("");
    try {
      const zipBytes = await packagePagesAsZip(pages);
      const baseName = sanitizeBaseFilename(file.name);
      const zipFilename = generateZipFilename(baseName);
      const zipBlob = new Blob([zipBytes], { type: "application/zip" });
      downloadBlob(zipBlob, zipFilename);
      const zipMsg = copy.downloadedZip
        .replace("{total}", String(pages.length))
        .replace("{filename}", zipFilename);
      setNotice(zipMsg);
      showSnackbar(zipMsg, "success");
    } catch (cause) {
      const errMsg = cause instanceof Error ? cause.message : copy.zipFailed;
      setError(errMsg);
      showSnackbar(errMsg, "error");
    } finally {
      setIsZipping(false);
    }
  }

  const totalRenderedSize = useMemo(
    () => pages.reduce((acc, p) => acc + p.size, 0),
    [pages]
  );

  const progressPercentage =
    progress.total > 0
      ? Math.min(100, Math.round((progress.current / progress.total) * 100))
      : 0;

  return (
    <div className={`workspace-page page-width ${local.scope}`}>
      <ToolHeader toolSlug="pdf-to-image" title={copy.title} icon={<Images size={24} />} />

      {!file ? (
        <div className="drop-stage">
          <DropArea
            variant="stacked"
            iconTone="orange"
            fileKind="pdf"
            label={copy.dropLabel}
            title={copy.dropTitle}
            description={copy.dropDesc}
            hint={copy.dropHint}
            accept="application/pdf,.pdf"
            multiple={false}
            buttonLabel={copy.selectPdf}
            buttonIcon={<Upload size={15} />}
            privacyLabel={copy.privacyNote}
            loading={isRendering}
            disabled={isRendering}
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
                  {formatFileSize(file.size)}
                  {pages.length > 0 && (
                    <>
                      {" · "}
                      {pages.length}{" "}
                      {pages.length === 1 ? copy.pageSingular : copy.pagePlural}
                    </>
                  )}
                </div>
              </div>
            </div>

            <div className={local.actionsGroup}>
              <input
                ref={replaceInputRef}
                type="file"
                accept="application/pdf,.pdf"
                style={{ display: "none" }}
                onChange={(e) => {
                  const list = e.target.files ? Array.from(e.target.files) : [];
                  if (list.length > 0) handleFiles(list);
                  e.target.value = "";
                }}
              />
              <ActionButton
                variant="secondary"
                size="sm"
                onClick={() => replaceInputRef.current?.click()}
                disabled={isRendering}
              >
                <RefreshCw size={14} />
                {copy.replacePdf}
              </ActionButton>
              <ActionButton
                variant="secondary"
                size="sm"
                onClick={handleReset}
                disabled={isRendering}
                dangerHover
              >
                <Trash2 size={14} />
                {copy.reset}
              </ActionButton>
            </div>
          </div>

          <div className={local.splitLayout}>
            {/* Left: Export Settings & Actions */}
            <aside className={`${local.panel} ${local.configPanel}`} aria-label={copy.configHeading}>
              <div className={local.panelHeader}>
                <h2 className={local.panelTitle}>
                  <span className={`${local.geoAccent} ${local.accentOrange}`} />
                  <FileSliders size={16} />
                  {copy.configHeading}
                </h2>
              </div>

              <div className={local.optionItem}>
                <span className={local.optionLabel}>{copy.outputFormat}</span>
                <CustomSelect
                  variant="basic"
                  value={options.format}
                  onChange={handleFormatChange}
                  options={FORMAT_OPTIONS}
                  disabled={isRendering}
                  ariaLabel={copy.outputFormatAria}
                />
              </div>

              <div className={local.optionItem}>
                <span className={local.optionLabel}>{copy.resolutionScale}</span>
                <CustomSelect
                  variant="basic"
                  value={options.scale}
                  onChange={handleScaleChange}
                  options={SCALE_OPTIONS}
                  disabled={isRendering}
                  ariaLabel={copy.resolutionScaleAria}
                />
              </div>

              {isRendering && (
                <div className={local.progressCard} role="status" aria-live="polite">
                  <div className={local.progressTop}>
                    <span className={local.progressMessage}>{progress.message}</span>
                    <span className={local.progressPercent}>{progressPercentage}%</span>
                  </div>
                  <div className={local.progressBar} aria-hidden="true">
                    <div
                      className={local.progressFill}
                      style={{ width: `${progressPercentage}%` }}
                    />
                  </div>
                </div>
              )}

              <div className={local.configActions}>
                <ActionButton
                  variant="secondary"
                  onClick={() => startConversion(file, options)}
                  disabled={isRendering}
                >
                  <RefreshCw size={15} />
                  {copy.rerender}
                </ActionButton>

                {pages.length > 0 && (
                  <ActionButton
                    variant="primary"
                    onClick={handleDownloadAllZip}
                    disabled={isRendering || isZipping}
                    loading={isZipping}
                  >
                    <Archive size={15} />
                    {copy.downloadAllCount.replace("{n}", String(pages.length))}
                  </ActionButton>
                )}
              </div>
            </aside>

            {/* Right: Rendered Pages Gallery */}
            <section className={local.panel} aria-label={copy.renderedPages}>
              <div className={local.panelHeader}>
                <h2 className={local.panelTitle}>
                  <span className={`${local.geoAccent} ${local.accentGreen}`} />
                  <Images size={16} />
                  {copy.renderedPages}
                  {pages.length > 0 && (
                    <span className={local.resultsCount}>
                      {pages.length}{" "}
                      {pages.length === 1 ? copy.pageSingular : copy.pagePlural}
                    </span>
                  )}
                </h2>

                {pages.length > 0 && (
                  <ActionButton
                    variant="primary"
                    size="sm"
                    onClick={handleDownloadAllZip}
                    disabled={isRendering || isZipping}
                    loading={isZipping}
                  >
                    <Archive size={14} />
                    {copy.downloadAllZip}
                  </ActionButton>
                )}
              </div>

              {pages.length > 0 && (
                <div className={local.statsGrid}>
                  <StatTile
                    label={copy.renderedPages}
                    value={pages.length}
                    tone="mint"
                  />
                  <StatTile
                    label={copy.formatStat}
                    value={options.format.toUpperCase()}
                    tone="lime"
                  />
                  <StatTile
                    label={copy.totalSizeStat}
                    value={formatFileSize(totalRenderedSize)}
                  />
                </div>
              )}

              <div className={local.previewGrid}>
                {pages.map((page) => (
                  <PagePreviewCard
                    key={page.pageIndex}
                    page={page}
                    onDownload={handleDownloadPage}
                    onCopied={handleCopiedPage}
                  />
                ))}
              </div>
            </section>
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
