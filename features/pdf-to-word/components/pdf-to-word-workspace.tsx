"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import {
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Copy,
  Download,
  FileText,
  FileType,
  FolderOpen,
  ScanText,
  SlidersHorizontal,
  Trash2,
  Upload,
} from "lucide-react";
import { ToolHeader } from "@/components/cummon/tool-header";
import { ActionButton } from "@/components/ui/action-button";
import { Alert } from "@/components/ui/alert";
import { Checkbox } from "@/components/ui/checkbox";
import { CustomSelect } from "@/components/ui/custom-select";
import { DropArea } from "@/components/ui/drop-area";
import { Snackbar } from "@/components/ui/snackbar";
import { useSnackbar } from "@/hooks/use-snackbar";
import { useToolFile } from "@/hooks/use-tool-file";
import { trackToolUsed } from "@/lib/browser/analytics";
import { downloadBlob } from "@/lib/browser/download";
import { useI18n } from "@/lib/i18n/context";
import type { OcrLanguage } from "../lib/pdf-word-ocr";
import {
  type ConversionProgress,
  type ExtractedPage,
  type LayoutMode,
  type PdfExtractionResult,
  type PdfToWordOptions,
  type WordOutputFormat,
  PDF_WORD_LIMITS,
  PdfToWordError,
  formatFileSize,
  generateDocxBlob,
  generateRtfBlob,
  readPdfForWord,
  sanitizeWordFilename,
  validatePdfFile,
} from "../lib/pdf-to-word";
import local from "../pdf-to-word.module.css";

const defaultOptions: PdfToWordOptions = {
  layout: PDF_WORD_LIMITS.defaultLayout,
  format: PDF_WORD_LIMITS.defaultFormat,
  includeImages: PDF_WORD_LIMITS.defaultIncludeImages,
};

export function PdfToWordWorkspace() {
  const { t } = useI18n();
  const c = t.pdfToWord;
  const [file, setFile] = useState<File | null>(null);
  const [options, setOptions] = useState(defaultOptions);
  const [ocrLanguage, setOcrLanguage] = useState<OcrLanguage>("ind+eng");
  const [result, setResult] = useState<PdfExtractionResult | null>(null);
  const [previewPage, setPreviewPage] = useState(0);
  const [progress, setProgress] = useState<ConversionProgress | null>(null);
  const [error, setError] = useState("");
  const running = useRef(false);
  const readController = useRef<AbortController | null>(null);
  const replaceInputRef = useRef<HTMLInputElement>(null);
  const { snackbar, showSnackbar, dismissSnackbar } = useSnackbar();
  const busy = progress !== null;

  useEffect(() => () => readController.current?.abort(), []);

  const plainText = useMemo(
    () =>
      result?.pages
        .map((page) => page.text)
        .filter(Boolean)
        .join("\n\n---\n\n") ?? "",
    [result]
  );
  const page = result?.pages[previewPage];
  const hasContent = Boolean(result && (result.totalWords || result.totalImages));
  const hasScannedPages = result?.pages.some((item) => item.paragraphs.length === 0);
  const ocrResult = result?.ocr;
  const showOcr =
    options.layout !== "visual" && (hasScannedPages || Boolean(options.ocr));
  const needsOcr = showOcr && hasScannedPages && !options.ocr;

  async function read(source: File, settings: PdfToWordOptions) {
    if (running.current) return;
    running.current = true;
    const controller = new AbortController();
    readController.current = controller;
    setError("");
    setResult(null);
    setProgress({ status: "parsing", message: "", percent: 0, current: 0, total: 0 });

    try {
      // PDF.js transfers ownership of this buffer to its worker.
      const buffer = await source.arrayBuffer();
      const extraction = await readPdfForWord(
        buffer,
        settings,
        setProgress,
        controller.signal
      );
      controller.signal.throwIfAborted();
      setResult(extraction);
    } catch (cause) {
      setError(
        controller.signal.aborted
          ? c.readCancelled
          : cause instanceof PdfToWordError
            ? c[cause.code]
            : c.readError
      );
    } finally {
      readController.current = null;
      running.current = false;
      setProgress(null);
    }
  }

  function selectFiles(files: File[]) {
    if (!files.length || running.current) return;
    if (files.length !== 1) {
      setError(c.oneFile);
      return;
    }
    const [source] = files;
    const invalid = validatePdfFile(source);
    if (invalid) {
      setError(c[invalid]);
      return;
    }

    setFile(source);
    setPreviewPage(0);
    dismissSnackbar();
    void read(source, options);
  }

  function handleReset() {
    if (running.current) return;
    setFile(null);
    setResult(null);
    setOptions(defaultOptions);
    setOcrLanguage("ind+eng");
    setPreviewPage(0);
    setError("");
    dismissSnackbar();
  }

  function updateExtraction(settings: PdfToWordOptions) {
    if (!file || running.current) return;
    if (settings.layout === "visual") {
      settings = { ...settings, includeImages: true, ocr: undefined };
    }
    if (settings.layout === "positioned" && settings.ocr) {
      settings =
        options.layout === "positioned"
          ? { ...settings, layout: "flow" }
          : { ...settings, ocr: undefined };
    }
    setOptions(settings);
    void read(file, settings);
  }

  async function copyText() {
    if (!plainText) return;
    try {
      await navigator.clipboard.writeText(plainText);
      showSnackbar(c.copiedMsg, "success");
    } catch {
      showSnackbar(c.copyFailed, "error");
    }
  }

  async function saveWord() {
    if (!file || !result || !hasContent || running.current) return;
    running.current = true;
    setError("");
    setProgress({
      status: "converting",
      message: "",
      percent: 0,
      current: 0,
      total: 0,
    });

    try {
      const blob =
        options.format === "docx"
          ? await generateDocxBlob(result, options)
          : generateRtfBlob(result, options);
      const filename = sanitizeWordFilename(file.name, options.format);
      downloadBlob(blob, filename);
      showSnackbar(c.downloadedNotice.replace("{name}", filename), "success");
      trackToolUsed("pdf-to-word");
    } catch {
      setError(c.genError);
    } finally {
      running.current = false;
      setProgress(null);
    }
  }

  useToolFile("pdf-to-word", (source) => selectFiles([source]));

  const progressMessage =
    progress?.status === "converting"
      ? c.generatingMsg.replace("{fmt}", options.format.toUpperCase())
      : progress?.total
        ? (progress.status === "ocr" ? c.ocrPage : c.readingPage)
            .replace("{page}", String(progress.current))
            .replace("{total}", String(progress.total))
        : c.readingPdf;

  const retryReading = file && (
    <ActionButton size="sm" onClick={() => void read(file, options)} disabled={busy}>
      {c.retryReading}
    </ActionButton>
  );
  const errorAlert = error && (
    <Alert
      variant={error === c.readCancelled ? "info" : "error"}
      action={error === c.readCancelled ? retryReading : undefined}
      onDismiss={() => setError("")}
    >
      {error}
    </Alert>
  );

  return (
    <div
      className={`workspace-page page-width ${local.scope}`}
      onDragOver={(event) => {
        if (!event.dataTransfer.types.includes("Files")) return;
        event.preventDefault();
        event.dataTransfer.dropEffect = running.current ? "none" : "copy";
      }}
      onDrop={(event) => {
        if (!event.dataTransfer.types.includes("Files")) return;
        event.preventDefault();
        selectFiles(Array.from(event.dataTransfer.files));
      }}
    >
      <ToolHeader
        toolSlug="pdf-to-word"
        title="PDF to Word"
        icon={<FileType size={24} />}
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
            buttonLabel={c.selectPdf}
            buttonIcon={<Upload size={15} />}
            privacyLabel={c.privacyNote}
            formatBadges={false}
            onFiles={selectFiles}
          />
          {errorAlert && <div className={local.dropErrorWrap}>{errorAlert}</div>}
        </div>
      ) : (
        <div className={local.workspaceBody}>
          <div className={local.fileBar}>
            <div className={local.fileInfo}>
              <div className={local.fileIcon} aria-hidden="true">
                <FileType size={20} />
              </div>
              <div className={local.fileDetails}>
                <div className={local.fileName} title={file.name}>
                  {file.name}
                </div>
                <div className={local.fileMeta}>
                  <span>{formatFileSize(file.size)}</span>
                  {result && (
                    <span>
                      {c.documentPages.replace("{n}", String(result.totalPages))}
                    </span>
                  )}
                </div>
              </div>
            </div>
            <div className={local.actionsGroup}>
              <DropArea
                hidden
                accept="application/pdf,.pdf"
                title={c.dropTitle}
                inputRef={replaceInputRef}
                disabled={busy}
                onFiles={selectFiles}
              />
              <ActionButton
                size="sm"
                onClick={() => replaceInputRef.current?.click()}
                disabled={busy}
              >
                <FolderOpen size={15} aria-hidden="true" />
                {c.replacePdf}
              </ActionButton>
              <ActionButton
                size="sm"
                variant="ghost"
                onClick={handleReset}
                disabled={busy}
              >
                <Trash2 size={15} aria-hidden="true" />
                {c.reset}
              </ActionButton>
            </div>
          </div>
          {errorAlert}

          <div className={local.splitLayout}>
            <aside
              className={`${local.panel} ${local.configPanel}`}
              aria-labelledby="pdf-word-settings"
            >
              <h2 className={local.panelTitle} id="pdf-word-settings">
                {c.configHeading}
              </h2>

              {showOcr && (
                <div className={local.ocrCard}>
                  <div className={local.ocrHeader}>
                    <ScanText size={20} aria-hidden="true" />
                    <div>
                      <h3>{options.ocr ? c.ocrLabel : c.scanDetected}</h3>
                      {!options.ocr && <p className={local.hint}>{c.scanNote}</p>}
                    </div>
                  </div>
                  <CustomSelect
                    variant="basic"
                    label={c.ocrLanguage}
                    layout="stacked"
                    value={ocrLanguage}
                    onChange={(value) => setOcrLanguage(value as OcrLanguage)}
                    options={c.ocrOptions}
                    disabled={busy}
                  />
                  <div className={local.actionsGroup}>
                    <ActionButton
                      size="sm"
                      variant={needsOcr ? "primary" : "secondary"}
                      onClick={() => updateExtraction({ ...options, ocr: ocrLanguage })}
                      disabled={
                        busy ||
                        (options.ocr === ocrLanguage &&
                          Boolean(result) &&
                          !ocrResult?.failed)
                      }
                    >
                      {c.enableOcr}
                    </ActionButton>
                    {options.ocr && (
                      <ActionButton
                        size="sm"
                        variant="ghost"
                        disabled={busy}
                        onClick={() => updateExtraction({ ...options, ocr: undefined })}
                      >
                        {c.disableOcr}
                      </ActionButton>
                    )}
                  </div>
                </div>
              )}

              {progress && (
                <div className={local.progressCard}>
                  <span className={local.progressMessage} role="status">
                    {progressMessage}
                  </span>
                  <progress
                    className={local.progressBar}
                    aria-label={progressMessage}
                    value={progress.total > 0 ? progress.percent : undefined}
                    max={100}
                  />
                  {progress.status !== "converting" && (
                    <ActionButton
                      size="sm"
                      variant="ghost"
                      onClick={() => readController.current?.abort()}
                    >
                      {c.cancelReading}
                    </ActionButton>
                  )}
                </div>
              )}

              <ActionButton
                variant={needsOcr ? "secondary" : "primary"}
                onClick={saveWord}
                disabled={busy || !hasContent}
                loading={progress?.status === "converting"}
              >
                {progress?.status !== "converting" && (
                  <Download size={16} aria-hidden="true" />
                )}
                {c.convertDownload.replace("{fmt}", options.format.toUpperCase())}
              </ActionButton>
              <details className={local.advanced}>
                <summary>
                  <SlidersHorizontal size={16} aria-hidden="true" />
                  <span>{c.advancedSettings}</span>
                  <ChevronDown size={16} aria-hidden="true" />
                </summary>
                <div className={local.advancedFields}>
                  <div className={local.optionItem}>
                    <CustomSelect
                      variant="basic"
                      label={c.outputFormat}
                      layout="stacked"
                      value={options.format}
                      onChange={(value) =>
                        (options.layout === "visual" ||
                          options.layout === "positioned") &&
                        value === "rtf"
                          ? updateExtraction({
                              ...options,
                              layout: "exact",
                              format: "rtf",
                            })
                          : setOptions({ ...options, format: value as WordOutputFormat })
                      }
                      options={c.formatOptions}
                      disabled={busy}
                    />
                  </div>
                  <div className={local.optionItem}>
                    <CustomSelect
                      variant="basic"
                      label={c.layoutMode}
                      layout="stacked"
                      value={options.layout}
                      onChange={(value) =>
                        updateExtraction({ ...options, layout: value as LayoutMode })
                      }
                      options={c.layoutOptions.filter(
                        (item) =>
                          options.format === "docx" ||
                          (item.value !== "visual" && item.value !== "positioned")
                      )}
                      disabled={busy}
                    />
                    <p className={local.hint}>{c.layoutHint[options.layout]}</p>
                  </div>

                  <label className={local.optionToggle}>
                    <Checkbox
                      checked={options.includeImages !== false}
                      onChange={(event) =>
                        updateExtraction({
                          ...options,
                          includeImages: event.target.checked,
                        })
                      }
                      disabled={busy || options.layout === "visual"}
                    />
                    <span>{c.preserveImages}</span>
                  </label>
                </div>
              </details>
            </aside>

            <section
              className={`${local.panel} ${local.previewPanel}`}
              aria-labelledby="pdf-word-preview"
            >
              <div className={local.panelHeader}>
                <h2 className={local.panelTitle} id="pdf-word-preview">
                  <FileText size={17} aria-hidden="true" />
                  {c.previewTitle}
                </h2>
                {plainText && (
                  <ActionButton size="sm" onClick={copyText} disabled={busy}>
                    <Copy size={14} aria-hidden="true" />
                    {c.copyText}
                  </ActionButton>
                )}
              </div>

              {result && page ? (
                <>
                  {!hasContent && (
                    <Alert variant="warning" size="sm">
                      {c.noContent}
                    </Alert>
                  )}
                  {ocrResult && ocrResult.recognized > 0 && (
                    <Alert variant="success" size="sm">
                      {c.ocrRecognized.replace("{n}", String(ocrResult.recognized))}
                    </Alert>
                  )}
                  {ocrResult && ocrResult.empty > 0 && (
                    <Alert variant="warning" size="sm">
                      {c.ocrEmpty.replace("{n}", String(ocrResult.empty))}
                    </Alert>
                  )}
                  {ocrResult && ocrResult.failed > 0 && (
                    <Alert variant="warning" size="sm" action={retryReading}>
                      {c.ocrFailed.replace("{n}", String(ocrResult.failed))}
                    </Alert>
                  )}
                  <nav className={local.pageNav} aria-label={c.previewTitle}>
                    <span className={local.pageBadge} aria-live="polite">
                      {c.pageBadge
                        .replace("{p}", String(page.pageNumber))
                        .replace("{total}", String(result.totalPages))}
                    </span>
                    {result.totalPages > 1 && (
                      <div className={local.actionsGroup}>
                        <ActionButton
                          iconOnly
                          size="sm"
                          aria-label={c.previousPage}
                          onClick={() => setPreviewPage(previewPage - 1)}
                          disabled={previewPage === 0}
                        >
                          <ChevronLeft size={16} aria-hidden="true" />
                        </ActionButton>
                        <ActionButton
                          iconOnly
                          size="sm"
                          aria-label={c.nextPage}
                          onClick={() => setPreviewPage(previewPage + 1)}
                          disabled={previewPage >= result.totalPages - 1}
                        >
                          <ChevronRight size={16} aria-hidden="true" />
                        </ActionButton>
                      </div>
                    )}
                  </nav>
                  <div className={local.previewBody} key={page.pageNumber}>
                    <div className={local.previewPaper}>
                      <PreviewPage page={page} />
                    </div>
                  </div>
                </>
              ) : (
                <div className={local.emptyPreview}>
                  <FileText size={25} aria-hidden="true" />
                  <p>{busy ? c.previewLoading : c.previewUnavailable}</p>
                </div>
              )}
            </section>
          </div>
        </div>
      )}

      <Snackbar snackbar={snackbar} onDismiss={dismissSnackbar} />
    </div>
  );
}

function PreviewPage({ page }: { page: ExtractedPage }) {
  const { t } = useI18n();
  const c = t.pdfToWord;
  const elements = page.elements ?? [];

  if (page.layout && elements.length) {
    const { width, height, lines } = page.layout;
    const image = page.images?.[0];
    return (
      <svg
        viewBox={`0 0 ${width} ${height}`}
        width="100%"
        style={{ background: "var(--white)" }}
        aria-label={c.extractedImgAlt.replace("{p}", String(page.pageNumber))}
      >
        {image && (
          <image
            href={image.dataUrl}
            x={image.x}
            y={height - image.topY}
            width={image.width}
            height={image.height}
            preserveAspectRatio="none"
          />
        )}
        {lines.map(({ baseline, spans }, i) => (
          <g key={i}>
            {spans.map((span, j) => (
              <text
                key={j}
                x={span.x}
                y={baseline}
                fontSize={span.size}
                fontFamily={span.font}
                fontWeight={span.bold ? "bold" : "normal"}
                fontStyle={span.italic ? "italic" : "normal"}
                fill={`#${span.color}`}
                textLength={span.width || undefined}
                lengthAdjust="spacingAndGlyphs"
                xmlSpace="preserve"
              >
                {span.text}
              </text>
            ))}
          </g>
        ))}
      </svg>
    );
  }
  if (!elements.length) return <p className={local.previewEmpty}>{c.pageEmpty}</p>;

  return elements.map((element, index) => {
    if (element.type === "image") {
      if (!element.image.dataUrl) return null;
      return (
        <div key={element.image.id} className={local.previewImageContainer}>
          {/* The image is extracted locally from the PDF. */}
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={element.image.dataUrl}
            alt={c.extractedImgAlt.replace("{p}", String(page.pageNumber))}
            className={local.previewImage}
          />
        </div>
      );
    }

    const { paragraph } = element;
    if (paragraph.isHeading) {
      const className =
        paragraph.headingLevel === 1
          ? local.previewHeading1
          : paragraph.headingLevel === 2
            ? local.previewHeading2
            : local.previewHeading3;
      return (
        <div key={index} className={className}>
          {paragraph.text}
        </div>
      );
    }

    return (
      <p key={index} className={local.previewParagraph}>
        {paragraph.runs.map((run, runIndex) => (
          <span
            key={runIndex}
            style={{
              fontWeight: run.bold ? "bold" : undefined,
              fontStyle: run.italic ? "italic" : undefined,
            }}
          >
            {run.text}
          </span>
        ))}
      </p>
    );
  });
}
