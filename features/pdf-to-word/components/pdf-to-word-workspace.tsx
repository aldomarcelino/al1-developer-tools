"use client";

import { trackToolUsed } from "@/lib/browser/analytics";

import { useState } from "react";
import { FileType, Upload, Download, X, AlertCircle, CheckCircle2 } from "lucide-react";
import { Checkbox } from "@/components/ui/checkbox";
import { DropArea } from "@/components/ui/drop-area";
import { ToolHeader } from "@/components/cummon/tool-header";
import { ActionButton } from "@/components/ui/action-button";
import { CustomSelect } from "@/components/ui/custom-select";
import { Snackbar } from "@/components/ui/snackbar";
import { useSnackbar } from "@/hooks/use-snackbar";
import { useI18n } from "@/lib/i18n/context";
import { downloadBlob } from "@/lib/browser/download";
import {
  type WordOutputFormat,
  type LayoutMode,
  type PdfToWordOptions,
  type PdfExtractionResult,
  type ConversionProgress,
  PDF_WORD_LIMITS,
  FORMAT_OPTIONS,
  LAYOUT_OPTIONS,
  validatePdfFile,
  formatFileSize,
  sanitizeWordFilename,
  generateDocxBlob,
  generateDocBlob,
  getPdfJs,
  extractTextFromPdf,
} from "../lib/pdf-to-word";
import styles from "@/styles/shared/toolkit.module.css";
import local from "../pdf-to-word.module.css";

const copyByLocale = {
  en: {
    readingPdf: "Reading PDF document...",
    extractedMsg: (pages: number, words: number) =>
      `Successfully extracted ${pages} page(s) and ${words} words.`,
    parseError: "Failed to parse PDF document.",
    invalidPdf: "Invalid PDF file.",
    readError: "Failed to read the selected file.",
    notReadyError: "Document extraction is not ready yet.",
    generatingMsg: (fmt: string) => `Generating .${fmt.toUpperCase()} file...`,
    downloadedProgress: (fmt: string) =>
      `Word (.${fmt.toUpperCase()}) downloaded successfully!`,
    downloadedNotice: (name: string) => `Downloaded "${name}" successfully.`,
    genError: "Failed to generate Word document.",
    dropLabel: "Upload PDF document",
    dropTitle: "Convert PDF to Word (.DOCX, .DOC)",
    dropDesc:
      "Drop your PDF here. Extracts text, headings, and formatting directly into an editable Microsoft Word document in your browser.",
    dropHint: "Supports PDF files up to 50 MB and 100 pages.",
    selectPdf: "Select PDF File",
    pagesUnit: (n: number) => `${n} page(s)`,
    wordsUnit: (n: number) => `${n} words`,
    imagesUnit: (n: number) => `${n} image(s)`,
    anotherPdf: "Convert Another PDF",
    outputFormat: "Output Format",
    selectFormatAria: "Select Word output format",
    layoutMode: "Layout Mode",
    selectLayoutAria: "Select layout reconstruction mode",
    preserveImages: "Preserve Embedded Images, Photos & Scans",
    convertDownload: (fmt: string) => `Convert & Download Word (.${fmt.toUpperCase()})`,
    reset: "Reset",
    previewTitle: "Extracted Content Preview",
    pagesStat: (n: number) => `${n} pages`,
    parasStat: (n: number) => `${n} paragraphs`,
    imagesStat: (n: number) => `${n} images`,
    charsStat: (n: number) => `${n} chars`,
    pageBadge: (p: number, total: number) => `Page ${p} of ${total}`,
    pageEmpty: "No text or images found on this page.",
    extractedImgAlt: (p: number) => `Extracted graphic page ${p}`,
    imageLabel: "Image",
  },
  id: {
    readingPdf: "Membaca dokumen PDF...",
    extractedMsg: (pages: number, words: number) =>
      `Berhasil mengekstrak ${pages} halaman dan ${words} kata.`,
    parseError: "Gagal membaca dokumen PDF.",
    invalidPdf: "File PDF tidak valid.",
    readError: "Gagal membaca file yang dipilih.",
    notReadyError: "Ekstraksi dokumen belum selesai.",
    generatingMsg: (fmt: string) => `Menyiapkan file .${fmt.toUpperCase()}...`,
    downloadedProgress: (fmt: string) =>
      `File Word (.${fmt.toUpperCase()}) berhasil diunduh!`,
    downloadedNotice: (name: string) => `"${name}" berhasil diunduh.`,
    genError: "Gagal membuat dokumen Word.",
    dropLabel: "Unggah dokumen PDF",
    dropTitle: "Ubah PDF ke Word (.DOCX, .DOC)",
    dropDesc:
      "Taruh file PDF di sini. Teks, judul, dan format langsung diekstrak menjadi dokumen Word yang bisa diedit di browser Anda.",
    dropHint: "Mendukung file PDF hingga 50 MB dan 100 halaman.",
    selectPdf: "Pilih File PDF",
    pagesUnit: (n: number) => `${n} halaman`,
    wordsUnit: (n: number) => `${n} kata`,
    imagesUnit: (n: number) => `${n} gambar`,
    anotherPdf: "Pilih PDF Lain",
    outputFormat: "Format Hasil",
    selectFormatAria: "Pilih format output Word",
    layoutMode: "Mode Tata Letak",
    selectLayoutAria: "Pilih mode tata letak dokumen",
    preserveImages: "Sertakan Gambar, Foto & Hasil Scan",
    convertDownload: (fmt: string) => `Konversi & Unduh Word (.${fmt.toUpperCase()})`,
    reset: "Reset",
    previewTitle: "Pratinjau Konten Hasil Ekstrak",
    pagesStat: (n: number) => `${n} halaman`,
    parasStat: (n: number) => `${n} paragraf`,
    imagesStat: (n: number) => `${n} gambar`,
    charsStat: (n: number) => `${n} karakter`,
    pageBadge: (p: number, total: number) => `Halaman ${p} dari ${total}`,
    pageEmpty: "Tidak ada teks atau gambar yang terbaca di halaman ini.",
    extractedImgAlt: (p: number) => `Gambar dari halaman ${p}`,
    imageLabel: "Gambar",
  },
} as const;

export function PdfToWordWorkspace() {
  const { locale } = useI18n();
  const c = copyByLocale[locale];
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

  const { snackbar, showSnackbar, dismissSnackbar } = useSnackbar();

  function handleReset() {
    setFile(null);
    setArrayBuffer(null);
    setExtractionResult(null);
    setError("");
    setNotice("");
    setProgress({
      status: "idle",
      message: "",
      percent: 0,
      current: 0,
      total: 0,
    });
    setIsProcessing(false);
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

      const successMsg = c.extractedMsg(extraction.totalPages, extraction.totalWords);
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

  async function handleConvertAndDownload() {
    if (!file || !extractionResult) {
      setError(c.notReadyError);
      return;
    }

    setIsProcessing(true);
    setError("");
    setProgress({
      status: "converting",
      message: c.generatingMsg(options.format),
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
        message: c.downloadedProgress(options.format),
        percent: 100,
        current: extractionResult.totalPages,
        total: extractionResult.totalPages,
      });

      const downloadedMsg = c.downloadedNotice(outputFilename);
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

  return (
    <div className={`workspace-page page-width ${styles.toolkit}`}>
      <ToolHeader toolSlug="pdf-to-word" title="PDF to Word" icon={<FileType size={24} />} />

      <div className={local.workspace}>
        {/* Upload drop area */}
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

        {/* File summary and options */}
        {file && (
          <>
            <div className={local.fileSummary}>
              <div className={local.fileInfo}>
                <div className={local.fileIcon}>
                  <FileType size={22} />
                </div>
                <div className={local.fileDetails}>
                  <div className={local.fileName} title={file.name}>
                    {file.name}
                  </div>
                  <div className={local.fileMeta}>
                    <span>{formatFileSize(file.size)}</span>
                    {extractionResult && (
                      <>
                        <span>·</span>
                        <span>{c.pagesUnit(extractionResult.totalPages)}</span>
                        <span>·</span>
                        <span>{c.wordsUnit(extractionResult.totalWords)}</span>
                        {(extractionResult.totalImages ?? 0) > 0 && (
                          <>
                            <span>·</span>
                            <span>{c.imagesUnit(extractionResult.totalImages ?? 0)}</span>
                          </>
                        )}
                      </>
                    )}
                  </div>
                </div>
              </div>

              <div className={local.actionsGroup}>
                <ActionButton
                  variant="secondary"
                  size="sm"
                  onClick={handleReset}
                  disabled={isProcessing}
                  dangerHover
                >
                  <X size={14} />
                  {c.anotherPdf}
                </ActionButton>
              </div>
            </div>

            {/* Options card */}
            <div className={local.optionsCard}>
              <div className={local.optionsGrid}>
                <div className={local.optionItem}>
                  <span className={local.optionLabel}>{c.outputFormat}</span>
                  <CustomSelect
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
                    value={options.layout}
                    onChange={handleLayoutChange}
                    options={LAYOUT_OPTIONS}
                    disabled={isProcessing}
                    ariaLabel={c.selectLayoutAria}
                  />
                </div>
              </div>

              <label className={local.optionToggle}>
                <Checkbox
                  checked={options.includeImages !== false}
                  onChange={handleToggleIncludeImages}
                  disabled={isProcessing}
                />
                <span>{c.preserveImages}</span>
              </label>

              <div className={local.actionsRow}>
                <div className={local.actionsGroup}>
                  <ActionButton
                    variant="primary"
                    onClick={handleConvertAndDownload}
                    disabled={isProcessing || !extractionResult}
                    loading={isProcessing}
                  >
                    <Download size={15} />
                    {c.convertDownload(options.format)}
                  </ActionButton>

                  <ActionButton
                    variant="secondary"
                    onClick={handleReset}
                    disabled={isProcessing}
                    dangerHover
                  >
                    <X size={14} />
                    {c.reset}
                  </ActionButton>
                </div>
              </div>
            </div>
          </>
        )}

        {/* Real-time progress bar */}
        {isProcessing && (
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

        {/* Extracted Content Preview */}
        {extractionResult && (
          <div className={local.previewCard}>
            <div className={local.previewHeader}>
              <h3 className={local.previewTitle}>{c.previewTitle}</h3>
              <div className={local.previewStats}>
                <span>{c.pagesStat(extractionResult.totalPages)}</span>
                <span>·</span>
                <span>{c.parasStat(extractionResult.totalParagraphs)}</span>
                {(extractionResult.totalImages ?? 0) > 0 && (
                  <>
                    <span>·</span>
                    <span>{c.imagesStat(extractionResult.totalImages ?? 0)}</span>
                  </>
                )}
                <span>·</span>
                <span>{c.charsStat(extractionResult.totalCharacters)}</span>
              </div>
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
                      {c.pageBadge(page.pageNumber, extractionResult.totalPages)}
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
                                  alt={c.extractedImgAlt(page.pageNumber)}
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
          </div>
        )}
      </div>

      <Snackbar snackbar={snackbar} onDismiss={dismissSnackbar} />
    </div>
  );
}
