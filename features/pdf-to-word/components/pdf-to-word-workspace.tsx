"use client";

import { useToolFile } from "@/hooks/use-tool-file";
import { useMemo, useRef, useState } from "react";
import {
  Check,
  Copy,
  Download,
  FileSliders,
  FileText,
  FileType,
  RefreshCw,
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
import { StatTile } from "@/components/ui/stat-tile";
import { useSnackbar } from "@/hooks/use-snackbar";
import { trackToolUsed } from "@/lib/browser/analytics";
import { downloadBlob } from "@/lib/browser/download";
import { useI18n } from "@/lib/i18n/context";
import {
  type ConversionProgress,
  type LayoutMode,
  type PdfExtractionResult,
  type PdfToWordOptions,
  type WordOutputFormat,
  FORMAT_OPTIONS,
  LAYOUT_OPTIONS,
  PDF_WORD_LIMITS,
  extractTextFromPdf,
  formatFileSize,
  generateDocBlob,
  generateDocxBlob,
  getPdfJs,
  sanitizeWordFilename,
  validatePdfFile,
} from "../lib/pdf-to-word";
import local from "../pdf-to-word.module.css";

export function PdfToWordWorkspace() {
  const { t } = useI18n();
  const c = t.pdfToWord;
  const [file, setFile] = useState<File | null>(null);
  const [arrayBuffer, setArrayBuffer] = useState<ArrayBuffer | null>(null);
  const [options, setOptions] = useState<PdfToWordOptions>({
    format: PDF_WORD_LIMITS.defaultFormat,
    layout: PDF_WORD_LIMITS.defaultLayout,
    includeImages: PDF_WORD_LIMITS.defaultIncludeImages,
  });
  const [extractionResult, setExtractionResult] = useState<PdfExtractionResult | null>(
    null
  );
  const [progress, setProgress] = useState<ConversionProgress>({
    status: "idle",
    message: "",
    percent: 0,
    current: 0,
    total: 0,
  });
  const [isProcessing, setIsProcessing] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [copied, setCopied] = useState(false);
  const replaceInputRef = useRef<HTMLInputElement | null>(null);

  const { snackbar, showSnackbar, dismissSnackbar } = useSnackbar();

  const plainExtractedText = useMemo(() => {
    if (!extractionResult) return "";
    return extractionResult.pages
      .map((page) => page.paragraphs.map((p) => p.text).join("\n\n"))
      .filter(Boolean)
      .join("\n\n---\n\n");
  }, [extractionResult]);

  function handleReset() {
    setFile(null);
    setArrayBuffer(null);
    setExtractionResult(null);
    setError("");
    setNotice("");
    setCopied(false);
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

  async function parsePdfDocument(buffer: ArrayBuffer, currentOptions: PdfToWordOptions) {
    setIsProcessing(true);
    setError("");
    setNotice("");
    setProgress({
      status: "parsing",
      message: c.readingPdf,
      percent: 10,
      current: 0,
      total: 0,
    });

    try {
      const pdfjs = await getPdfJs();
      const pdfDoc = await pdfjs.getDocument({ data: buffer }).promise;

      const extraction = await extractTextFromPdf(pdfDoc, currentOptions, (p) =>
        setProgress(p)
      );

      setExtractionResult(extraction);
      setProgress({
        status: "idle",
        message: "",
        percent: 100,
        current: extraction.totalPages,
        total: extraction.totalPages,
      });

      const successMsg = c.extractedMsg
        .replace("{pages}", String(extraction.totalPages))
        .replace("{words}", String(extraction.totalWords));
      setNotice(successMsg);
      showSnackbar(successMsg, "success");
    } catch (cause) {
      const errorMsg = cause instanceof Error ? cause.message : c.parseError;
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
    setNotice("");
    setFile(selectedFile);

    try {
      const buffer = await selectedFile.arrayBuffer();
      setArrayBuffer(buffer);
      await parsePdfDocument(buffer, options);
    } catch {
      const readError = c.readError;
      setError(readError);
      showSnackbar(readError, "error");
    }
  }

  function handleFormatChange(val: string) {
    const newFormat = val as WordOutputFormat;
    setOptions((prev) => ({ ...prev, format: newFormat }));
  }

  function handleLayoutChange(val: string) {
    const newLayout = val as LayoutMode;
    const nextOptions = { ...options, layout: newLayout };
    setOptions(nextOptions);

    if (arrayBuffer && !isProcessing) {
      void parsePdfDocument(arrayBuffer, nextOptions);
    }
  }

  function handleToggleIncludeImages() {
    const nextOptions = {
      ...options,
      includeImages: !options.includeImages,
    };
    setOptions(nextOptions);

    if (arrayBuffer && !isProcessing) {
      void parsePdfDocument(arrayBuffer, nextOptions);
    }
  }

  async function handleCopyText() {
    if (!plainExtractedText) return;
    try {
      await navigator.clipboard.writeText(plainExtractedText);
      setCopied(true);
      showSnackbar(c.copiedMsg, "success");
      setTimeout(() => setCopied(false), 1800);
    } catch {
      showSnackbar(c.parseError, "error");
    }
  }

  async function handleConvertAndDownload() {
    if (!file || !extractionResult) {
      setError(c.notReadyError);
      return;
    }

    setIsProcessing(true);
    setError("");
    setProgress({
      status: "converting",
      message: c.generatingMsg.replace("{fmt}", options.format.toUpperCase()),
      percent: 85,
      current: extractionResult.totalPages,
      total: extractionResult.totalPages,
    });

    try {
      let wordBlob: Blob;
      if (options.format === "docx") {
        wordBlob = await generateDocxBlob(extractionResult, options);
      } else {
        wordBlob = generateDocBlob(extractionResult, options);
      }

      const outputFilename = sanitizeWordFilename(file.name, options.format);
      downloadBlob(wordBlob, outputFilename);
      trackToolUsed("pdf-to-word");

      setProgress({
        status: "done",
        message: c.downloadedProgress.replace("{fmt}", options.format.toUpperCase()),
        percent: 100,
        current: extractionResult.totalPages,
        total: extractionResult.totalPages,
      });

      const downloadedMsg = c.downloadedNotice.replace("{name}", outputFilename);
      setNotice(downloadedMsg);
      showSnackbar(downloadedMsg, "success");
    } catch (cause) {
      const errorMsg = cause instanceof Error ? cause.message : c.genError;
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

  useToolFile("pdf-to-word", (file) => void handleFiles([file]));

  return (
    <div className={`workspace-page page-width ${local.scope}`}>
      <ToolHeader toolSlug="pdf-to-word" title="PDF to Word" icon={<FileType size={24} />} />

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
                <FileType size={20} />
              </div>
              <div className={local.fileDetails}>
                <div className={local.fileName} title={file.name}>
                  {file.name}
                </div>
                <div className={local.fileMeta}>
                  {formatFileSize(file.size)}
                  {extractionResult && (
                    <>
                      {" · "}
                      {c.pagesUnit.replace("{n}", String(extractionResult.totalPages))}
                      {" · "}
                      {c.wordsUnit.replace("{n}", String(extractionResult.totalWords))}
                      {(extractionResult.totalImages ?? 0) > 0 && (
                        <>
                          {" · "}
                          {c.imagesUnit.replace(
                            "{n}",
                            String(extractionResult.totalImages ?? 0)
                          )}
                        </>
                      )}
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
                  if (list.length > 0) void handleFiles(list);
                  e.target.value = "";
                }}
              />
              <ActionButton
                variant="secondary"
                size="sm"
                onClick={() => replaceInputRef.current?.click()}
                disabled={isProcessing}
              >
                <RefreshCw size={14} />
                {c.replacePdf}
              </ActionButton>
              <ActionButton
                variant="secondary"
                size="sm"
                onClick={handleReset}
                disabled={isProcessing}
                dangerHover
              >
                <Trash2 size={14} />
                {c.reset}
              </ActionButton>
            </div>
          </div>

          <div className={local.splitLayout}>
            {/* Left: Conversion Settings & Actions */}
            <aside className={`${local.panel} ${local.configPanel}`} aria-label={c.configHeading}>
              <div className={local.panelHeader}>
                <h2 className={local.panelTitle}>
                  <span className={`${local.geoAccent} ${local.accentLilac}`} />
                  <FileSliders size={16} />
                  {c.configHeading}
                </h2>
              </div>

              <div className={local.optionItem}>
                <span className={local.optionLabel}>{c.outputFormat}</span>
                <CustomSelect
                  variant="basic"
                  value={options.format}
                  onChange={handleFormatChange}
                  options={FORMAT_OPTIONS}
                  disabled={isProcessing}
                  ariaLabel={c.selectFormatAria}
                />
              </div>

              <div className={local.optionItem}>
                <span className={local.optionLabel}>{c.layoutMode}</span>
                <CustomSelect
                  variant="basic"
                  value={options.layout}
                  onChange={handleLayoutChange}
                  options={LAYOUT_OPTIONS}
                  disabled={isProcessing}
                  ariaLabel={c.selectLayoutAria}
                />
              </div>

              <label className={local.optionToggle}>
                <Checkbox
                  checked={options.includeImages !== false}
                  onChange={handleToggleIncludeImages}
                  disabled={isProcessing}
                />
                <span>{c.preserveImages}</span>
              </label>

              {isProcessing && (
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
                onClick={handleConvertAndDownload}
                disabled={isProcessing || !extractionResult}
                loading={isProcessing}
              >
                <Download size={15} />
                {c.convertDownload.replace("{fmt}", options.format.toUpperCase())}
              </ActionButton>
            </aside>

            {/* Right: Extracted Content Preview */}
            <section className={local.panel} aria-label={c.previewTitle}>
              <div className={local.panelHeader}>
                <h2 className={local.panelTitle}>
                  <span className={`${local.geoAccent} ${local.accentGreen}`} />
                  <FileText size={16} />
                  {c.previewTitle}
                </h2>

                {extractionResult && plainExtractedText && (
                  <ActionButton
                    size="sm"
                    variant="secondary"
                    success={copied}
                    onClick={handleCopyText}
                  >
                    {copied ? <Check size={14} /> : <Copy size={14} />}
                    {c.copyText}
                  </ActionButton>
                )}
              </div>

              {extractionResult && (
                <>
                  <div className={local.statsGrid}>
                    <StatTile
                      label={c.pagesStat.replace("{n}", "").trim()}
                      value={extractionResult.totalPages}
                    />
                    <StatTile
                      label={c.parasStat.replace("{n}", "").trim()}
                      value={extractionResult.totalParagraphs}
                      tone="lilac"
                    />
                    <StatTile
                      label={c.wordsStat.replace("{n}", "").trim()}
                      value={extractionResult.totalWords}
                      tone="mint"
                    />
                    <StatTile
                      label={c.charsStat.replace("{n}", "").trim()}
                      value={extractionResult.totalCharacters}
                      tone="lime"
                    />
                  </div>

                  <div className={local.previewBody}>
                    {extractionResult.pages.map((page) => {
                      const elements =
                        page.elements && page.elements.length > 0
                          ? page.elements
                          : page.paragraphs.map((p) => ({
                              type: "paragraph" as const,
                              paragraph: p,
                              y: p.y ?? 0,
                            }));

                      return (
                        <div key={page.pageNumber} className={local.pageSection}>
                          <span className={local.pageBadge}>
                            {c.pageBadge
                              .replace("{p}", String(page.pageNumber))
                              .replace("{total}", String(extractionResult.totalPages))}
                          </span>

                          {elements.length === 0 ? (
                            <p className={local.previewEmpty}>{c.pageEmpty}</p>
                          ) : (
                            elements.map((elem, eIdx) => {
                              if (elem.type === "paragraph") {
                                const para = elem.paragraph;
                                if (para.isHeading) {
                                  const headingClass =
                                    para.headingLevel === 1
                                      ? local.previewHeading1
                                      : para.headingLevel === 2
                                        ? local.previewHeading2
                                        : local.previewHeading3;

                                  return (
                                    <div key={`p-${eIdx}`} className={headingClass}>
                                      {para.text}
                                    </div>
                                  );
                                }

                                return (
                                  <p key={`p-${eIdx}`} className={local.previewParagraph}>
                                    {para.runs.map((run, rIdx) => (
                                      <span
                                        key={rIdx}
                                        style={{
                                          fontWeight: run.bold ? "bold" : "normal",
                                          fontStyle: run.italic ? "italic" : "normal",
                                        }}
                                      >
                                        {run.text}
                                      </span>
                                    ))}
                                  </p>
                                );
                              }

                              if (elem.type === "image") {
                                const img = elem.image;
                                return (
                                  <div
                                    key={`img-${eIdx}`}
                                    className={local.previewImageContainer}
                                  >
                                    {img.dataUrl && (
                                      <img
                                        src={img.dataUrl}
                                        alt={c.extractedImgAlt.replace(
                                          "{p}",
                                          String(page.pageNumber)
                                        )}
                                        className={local.previewImage}
                                      />
                                    )}
                                    <div className={local.previewImageMeta}>
                                      <span>{c.imageLabel}</span>
                                      <span>·</span>
                                      <span>
                                        {Math.round(img.width)} × {Math.round(img.height)} pt
                                      </span>
                                    </div>
                                  </div>
                                );
                              }

                              return null;
                            })
                          )}
                        </div>
                      );
                    })}
                  </div>
                </>
              )}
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
