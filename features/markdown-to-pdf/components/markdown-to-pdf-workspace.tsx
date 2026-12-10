"use client";

import { trackToolUsed } from "@/lib/browser/analytics";

import { useDeferredValue, useEffect, useMemo, useRef, useState } from "react";
import {
  Download,
  FileText,
  FileOutput,
  Printer,
  RotateCcw,
  Upload,
  Code2,
  Eye,
  ShieldCheck,
  X,
} from "lucide-react";
import { Checkbox } from "@/components/ui/checkbox";
import { DropArea } from "@/components/ui/drop-area";
import { ActionButton } from "@/components/ui/action-button";
import { CustomSelect } from "@/components/ui/custom-select";
import { ToolHeader } from "@/components/cummon/tool-header";
import { useSnackbar } from "@/hooks/use-snackbar";
import { Snackbar } from "@/components/ui/snackbar";
import { useI18n } from "@/lib/i18n/context";
import {
  type DocumentSettings,
  type ConversionProgress,
  DEFAULT_SETTINGS,
  PAGE_SIZE_OPTIONS,
  ORIENTATION_OPTIONS,
  MARGIN_OPTIONS,
  THEME_OPTIONS,
  FONT_SIZE_OPTIONS,
  TEMPLATES,
} from "../lib/md-to-pdf-types";
import {
  calculateMarkdownStats,
  renderMarkdownToHtml,
  getMarginPadding,
  getPageDimensions,
  validateMarkdownFile,
  sanitizePdfFilename,
  formatFileSize,
} from "../lib/md-to-pdf-compiler";
import {
  downloadPdfBuffer,
  exportMarkdownToPdf,
  printMarkdownDocument,
} from "../lib/md-to-pdf-export";
import styles from "./markdown-to-pdf.module.css";

const copyByLocale = {
  en: {
    templateOptions: [
      { value: "documentation", label: "Documentation" },
      { value: "resume", label: "Resume" },
      { value: "report", label: "Report" },
      { value: "meeting", label: "Meeting notes" },
    ],
    emptyFileError: "This file is empty. Choose another file or start writing.",
    loadedFile: (name: string) => `Loaded ${name}.`,
    readError: "Could not read this file. Please try another file.",
    preparingDoc: "Preparing document…",
    downloadedFile: (name: string) => `${name} downloaded.`,
    downloadedSnack: (name: string) => `Downloaded ${name}.`,
    exportError: "Could not export the document. Please try again.",
    dropTitle: "Start with your Markdown",
    dropDesc: "Drop a document here, or write and paste your text.",
    dropHint: ".md, .markdown, or .txt · Up to 10 MB · No document uploads",
    chooseFile: "Choose file",
    writeOrPaste: "Write or paste",
    justExploring: "Just exploring?",
    chooseSampleAria: "Choose sample document",
    trySample: "Try sample",
    statsSummary: (words: string, lines: string, size: string) =>
      `${words} words · ${lines} lines · ${size}`,
    openFile: "Open file",
    newDocAria: "Start a new document",
    newDoc: "New",
    printBtn: "Print",
    downloadPdf: "Download PDF",
    pdfSettingsAria: "PDF settings",
    docTitleLabel: "Document title",
    untitledDoc: "Untitled document",
    pdfFilenameLabel: "PDF filename",
    paperLabel: "Paper",
    paperAria: "Select paper size",
    orientationLabel: "Orientation",
    orientationAria: "Select page orientation",
    themeLabel: "Theme",
    themeAria: "Select document theme",
    marginsLabel: "Margins",
    marginsAria: "Select margin size",
    fontLabel: "Font",
    fontAria: "Select font size",
    docHeader: "Document header",
    pdfPageNumbers: "PDF page numbers",
    processedLocally: "Processed on your device",
    exportProgressAria: "PDF export progress",
    workspaceViewAria: "Workspace view",
    previewLabel: "Preview",
    mdEditorAria: "Markdown editor",
    hideMdEditorAria: "Hide Markdown editor",
    mdSourceAria: "Markdown source",
    mdPlaceholder: "# Your document\n\nWrite or paste Markdown here…",
    charsCount: (n: string) => `${n} characters`,
    docPreviewAria: "Document preview",
    hideEditor: "Hide editor",
    editMarkdown: "Edit Markdown",
    fitLabel: (pct: number) => `Fit · ${pct}%`,
    previewZoomAria: "Preview zoom",
    updating: "Updating…",
    continuousPreview: "Continuous preview",
    pagesSplitNote: "Pages split on export",
    exportNote:
      "Download PDF saves rendered pages. Use Print for selectable text. Remote images may need an internet connection.",
  },
  id: {
    templateOptions: [
      { value: "documentation", label: "Dokumentasi" },
      { value: "resume", label: "CV / Resume" },
      { value: "report", label: "Laporan" },
      { value: "meeting", label: "Catatan Rapat" },
    ],
    emptyFileError: "File ini kosong. Pilih file lain atau mulai menulis.",
    loadedFile: (name: string) => `Berhasil memuat ${name}.`,
    readError: "File tidak dapat dibaca. Silakan coba file lain.",
    preparingDoc: "Menyiapkan dokumen…",
    downloadedFile: (name: string) => `${name} berhasil diunduh.`,
    downloadedSnack: (name: string) => `Berhasil mengunduh ${name}.`,
    exportError: "Gagal mengekspor dokumen. Silakan coba lagi.",
    dropTitle: "Mulai dari dokumen Markdown Anda",
    dropDesc: "Taruh file di sini, atau langsung tulis dan tempel teks Anda.",
    dropHint: ".md, .markdown, atau .txt · Maks. 10 MB · Tanpa unggah ke server",
    chooseFile: "Pilih file",
    writeOrPaste: "Tulis atau tempel",
    justExploring: "Ingin coba dulu?",
    chooseSampleAria: "Pilih contoh dokumen",
    trySample: "Coba contoh",
    statsSummary: (words: string, lines: string, size: string) =>
      `${words} kata · ${lines} baris · ${size}`,
    openFile: "Buka file",
    newDocAria: "Buat dokumen baru",
    newDoc: "Baru",
    printBtn: "Cetak",
    downloadPdf: "Unduh PDF",
    pdfSettingsAria: "Pengaturan PDF",
    docTitleLabel: "Judul dokumen",
    untitledDoc: "Dokumen tanpa judul",
    pdfFilenameLabel: "Nama file PDF",
    paperLabel: "Kertas",
    paperAria: "Pilih ukuran kertas",
    orientationLabel: "Orientasi",
    orientationAria: "Pilih orientasi halaman",
    themeLabel: "Tema",
    themeAria: "Pilih tema dokumen",
    marginsLabel: "Margin",
    marginsAria: "Pilih ukuran margin",
    fontLabel: "Font",
    fontAria: "Pilih ukuran font",
    docHeader: "Header dokumen",
    pdfPageNumbers: "Nomor halaman PDF",
    processedLocally: "Diproses di perangkat Anda",
    exportProgressAria: "Progres ekspor PDF",
    workspaceViewAria: "Tampilan area kerja",
    previewLabel: "Pratinjau",
    mdEditorAria: "Editor Markdown",
    hideMdEditorAria: "Sembunyikan editor Markdown",
    mdSourceAria: "Sumber Markdown",
    mdPlaceholder: "# Judul dokumen\n\nTulis atau tempel Markdown di sini…",
    charsCount: (n: string) => `${n} karakter`,
    docPreviewAria: "Pratinjau dokumen",
    hideEditor: "Tutup editor",
    editMarkdown: "Edit Markdown",
    fitLabel: (pct: number) => `Pas · ${pct}%`,
    previewZoomAria: "Zoom pratinjau",
    updating: "Memperbarui…",
    continuousPreview: "Pratinjau berkelanjutan",
    pagesSplitNote: "Halaman otomatis dipisah saat ekspor",
    exportNote:
      "Unduh PDF menyimpan halaman sebagai PDF. Gunakan Cetak jika butuh teks yang dapat diseleksi. Gambar eksternal memerlukan koneksi internet.",
  },
} as const;

const themes = {
  modern: styles.themeModern,
  github: styles.themeGithub,
  academic: styles.themeAcademic,
  minimal: styles.themeMinimal,
};
const fonts = {
  small: styles.fontSmall,
  medium: styles.fontMedium,
  large: styles.fontLarge,
};

export function MarkdownToPdfWorkspace() {
  const { locale } = useI18n();
  const c = copyByLocale[locale];
  const [documentOpen, setDocumentOpen] = useState(false);
  const [sourceName, setSourceName] = useState("Untitled.md");
  const [outputName, setOutputName] = useState("document");
  const [markdown, setMarkdown] = useState("");
  const [template, setTemplate] = useState<keyof typeof TEMPLATES>("documentation");
  const [activePane, setActivePane] = useState<"source" | "preview">("source");
  const [showSource, setShowSource] = useState(false);
  const [settings, setSettings] = useState<DocumentSettings>(DEFAULT_SETTINGS);
  const [isConverting, setIsConverting] = useState(false);
  const [progress, setProgress] = useState<ConversionProgress>({
    status: "idle",
    message: "",
    percent: 0,
  });
  const [fitScale, setFitScale] = useState(1);
  const [zoom, setZoom] = useState("fit");
  const previewScale = zoom === "fit" ? fitScale : Number(zoom) / 100;
  const [sheetHeight, setSheetHeight] = useState(0);
  const deferredMarkdown = useDeferredValue(markdown);
  const previewUpdating = deferredMarkdown !== markdown;
  const stats = useMemo(() => calculateMarkdownStats(markdown), [markdown]);
  const compiledHtml = useMemo(
    () => renderMarkdownToHtml(deferredMarkdown),
    [deferredMarkdown]
  );
  const outputPdfName = sanitizePdfFilename(outputName);
  const paper = getPageDimensions(settings.pageSize, settings.orientation);
  const paperWidth = (paper.width * 4) / 3;
  const paperHeight = (paper.height * 4) / 3;
  const paperRef = useRef<HTMLDivElement>(null);
  const viewportRef = useRef<HTMLDivElement>(null);
  const sourceRef = useRef<HTMLTextAreaElement>(null);
  const uploadRef = useRef<HTMLInputElement>(null);
  const loadId = useRef(0);
  const busyRef = useRef(false);
  const { snackbar, showSnackbar, dismissSnackbar } = useSnackbar();

  useEffect(() => {
    if (!documentOpen || !paperRef.current || !viewportRef.current) return;
    const resize = () => {
      const available = (viewportRef.current?.clientWidth ?? paperWidth) - 40;
      setFitScale(Math.max(0.1, Math.min(1, available / paperWidth)));
      setSheetHeight(paperRef.current?.offsetHeight ?? paperHeight);
    };
    const observer = new ResizeObserver(resize);
    observer.observe(viewportRef.current);
    observer.observe(paperRef.current);
    resize();
    return () => observer.disconnect();
  }, [documentOpen, paperWidth, paperHeight, activePane]);

  const updateSettings = <K extends keyof DocumentSettings>(
    key: K,
    value: DocumentSettings[K]
  ) => {
    setSettings((previous) => ({ ...previous, [key]: value }));
    setProgress({ status: "idle", message: "", percent: 0 });
  };

  const openDocument = (content: string, name: string) => {
    setMarkdown(content);
    setSourceName(name);
    const title = name.replace(/\.[^/.]+$/, "").replace(/[_-]/g, " ");
    setOutputName(name.replace(/\.[^/.]+$/, ""));
    setSettings((previous) => ({ ...previous, title }));
    setDocumentOpen(true);
    setActivePane("preview");
    setShowSource(false);
    setProgress({ status: "idle", message: "", percent: 0 });
  };

  const handleFiles = async (files: File[]) => {
    if (!files.length || busyRef.current) return;
    const selected = files[0];
    const validation = validateMarkdownFile(selected);
    if (!validation.valid) {
      showSnackbar(validation.error!, "error");
      return;
    }
    const request = ++loadId.current;
    try {
      const content = await selected.text();
      if (request !== loadId.current) return;
      if (!content.trim()) {
        showSnackbar(c.emptyFileError, "error");
        return;
      }
      openDocument(content, selected.name);
      showSnackbar(c.loadedFile(selected.name));
    } catch {
      showSnackbar(c.readError, "error");
    } finally {
      if (uploadRef.current) uploadRef.current.value = "";
    }
  };

  const loadSample = () => {
    ++loadId.current;
    openDocument(
      TEMPLATES[template],
      `${c.templateOptions.find((option) => option.value === template)!.label}.md`
    );
  };

  const startWriting = () => {
    ++loadId.current;
    openDocument("", "Untitled.md");
    setActivePane("source");
    setShowSource(true);
    requestAnimationFrame(() => sourceRef.current?.focus());
  };

  const reset = () => {
    ++loadId.current;
    setMarkdown("");
    setDocumentOpen(false);
    setZoom("fit");
    setSettings(DEFAULT_SETTINGS);
    setProgress({ status: "idle", message: "", percent: 0 });
  };

  const exportDocument = async (mode: "download" | "print") => {
    if (!paperRef.current || !markdown.trim() || previewUpdating || busyRef.current)
      return;
    busyRef.current = true;
    setIsConverting(true);
    setProgress({ status: "compiling", message: c.preparingDoc, percent: 5 });
    try {
      if (mode === "print") {
        await printMarkdownDocument(paperRef.current, settings);
        trackToolUsed("markdown-to-pdf");
        setProgress({ status: "idle", message: "", percent: 0 });
      } else {
        const bytes = await exportMarkdownToPdf(
          paperRef.current,
          settings,
          (message, percent) => setProgress({ status: "compiling", message, percent })
        );
        downloadPdfBuffer(bytes, outputPdfName);
        trackToolUsed("markdown-to-pdf");
        setProgress({
          status: "done",
          message: c.downloadedFile(outputPdfName),
          percent: 100,
        });
        showSnackbar(c.downloadedSnack(outputPdfName));
      }
    } catch (error) {
      const message = error instanceof Error ? error.message : c.exportError;
      setProgress({ status: "error", message, percent: 0 });
      showSnackbar(message, "error");
    } finally {
      busyRef.current = false;
      setIsConverting(false);
    }
  };

  const exportDisabled = !markdown.trim() || previewUpdating || isConverting;
  return (
    <div className={`workspace-page page-width utility-tool ${styles.workspace}`}>
      <ToolHeader toolSlug="markdown-to-pdf" title="Markdown to PDF" icon={<FileOutput size={24} />} />
      {!documentOpen ? (
        <div className={styles.intake}>
          <DropArea
            variant="stacked"
            title={c.dropTitle}
            description={c.dropDesc}
            hint={c.dropHint}
            accept=".md,.markdown,.txt,text/markdown,text/plain"
            multiple={false}
            buttonLabel={c.chooseFile}
            onFiles={handleFiles}
            actions={
              <ActionButton variant="secondary" onClick={startWriting}>
                <Code2 size={15} />
                {c.writeOrPaste}
              </ActionButton>
            }
          />
          <div className={styles.sampleRow}>
            <div>
              <FileText size={17} />
              <span>{c.justExploring}</span>
            </div>
            <div className={styles.actionsGroup}>
              <CustomSelect
                value={template}
                onChange={(value) => setTemplate(value as keyof typeof TEMPLATES)}
                options={[...c.templateOptions]}
                ariaLabel={c.chooseSampleAria}
              />
              <ActionButton variant="secondary" size="sm" onClick={loadSample}>
                {c.trySample}
              </ActionButton>
            </div>
          </div>
        </div>
      ) : (
        <>
          <div className={styles.fileSummary}>
            <div className={styles.fileInfo}>
              <div className={styles.fileIcon}>
                <FileText size={21} />
              </div>
              <div className={styles.fileDetails}>
                <div className={styles.fileName} title={sourceName}>
                  {sourceName}
                </div>
                <div className={styles.fileMeta}>
                  {c.statsSummary(
                    stats.words.toLocaleString(),
                    stats.lines.toLocaleString(),
                    formatFileSize(new Blob([markdown]).size)
                  )}
                </div>
              </div>
            </div>
            <div className={styles.actionsGroup}>
              <ActionButton
                variant="ghost"
                size="sm"
                onClick={() => uploadRef.current?.click()}
                disabled={isConverting}
              >
                <Upload size={14} />
                {c.openFile}
              </ActionButton>
              <ActionButton
                variant="ghost"
                size="sm"
                onClick={reset}
                disabled={isConverting}
                aria-label={c.newDocAria}
              >
                <RotateCcw size={14} />
                {c.newDoc}
              </ActionButton>
              <ActionButton
                variant="secondary"
                size="sm"
                onClick={() => exportDocument("print")}
                disabled={exportDisabled}
              >
                <Printer size={14} />
                {c.printBtn}
              </ActionButton>
              <ActionButton
                variant="primary"
                onClick={() => exportDocument("download")}
                disabled={exportDisabled}
                loading={isConverting}
              >
                <Download size={15} />
                {c.downloadPdf}
              </ActionButton>
            </div>
            <input
              ref={uploadRef}
              hidden
              type="file"
              accept=".md,.markdown,.txt,text/markdown,text/plain"
              onChange={(event) => handleFiles(Array.from(event.target.files ?? []))}
            />
          </div>
          <section className={styles.optionsCard} aria-label={c.pdfSettingsAria}>
            <div className={styles.documentFields}>
              <label className={styles.optionItem}>
                <span className={styles.optionLabel}>{c.docTitleLabel}</span>
                <input
                  className={styles.textInput}
                  value={settings.title}
                  onChange={(event) => updateSettings("title", event.target.value)}
                  disabled={isConverting}
                  placeholder={c.untitledDoc}
                />
              </label>
              <label className={styles.optionItem}>
                <span className={styles.optionLabel}>{c.pdfFilenameLabel}</span>
                <input
                  className={styles.textInput}
                  value={outputName}
                  aria-label={c.pdfFilenameLabel}
                  onChange={(event) => {
                    setOutputName(event.target.value);
                    setProgress({ status: "idle", message: "", percent: 0 });
                  }}
                  disabled={isConverting}
                  placeholder="document"
                />
                <span className={styles.fieldHint}>{outputPdfName}</span>
              </label>
            </div>
            <div className={styles.optionsGrid}>
              <CustomSelect
                layout="stacked"
                label={c.paperLabel}
                value={settings.pageSize}
                onChange={(value) =>
                  updateSettings("pageSize", value as DocumentSettings["pageSize"])
                }
                options={PAGE_SIZE_OPTIONS}
                disabled={isConverting}
                ariaLabel={c.paperAria}
              />
              <CustomSelect
                layout="stacked"
                label={c.orientationLabel}
                value={settings.orientation}
                onChange={(value) =>
                  updateSettings("orientation", value as DocumentSettings["orientation"])
                }
                options={ORIENTATION_OPTIONS}
                disabled={isConverting}
                ariaLabel={c.orientationAria}
              />
              <CustomSelect
                layout="stacked"
                label={c.themeLabel}
                value={settings.theme}
                onChange={(value) =>
                  updateSettings("theme", value as DocumentSettings["theme"])
                }
                options={THEME_OPTIONS}
                disabled={isConverting}
                ariaLabel={c.themeAria}
              />
              <CustomSelect
                layout="stacked"
                label={c.marginsLabel}
                value={settings.margin}
                onChange={(value) =>
                  updateSettings("margin", value as DocumentSettings["margin"])
                }
                options={MARGIN_OPTIONS}
                disabled={isConverting}
                ariaLabel={c.marginsAria}
              />
              <CustomSelect
                layout="stacked"
                label={c.fontLabel}
                value={settings.fontSize}
                onChange={(value) =>
                  updateSettings("fontSize", value as DocumentSettings["fontSize"])
                }
                options={FONT_SIZE_OPTIONS}
                disabled={isConverting}
                ariaLabel={c.fontAria}
              />
            </div>
            <div className={styles.optionsToggles}>
              <label className={styles.checkboxLabel}>
                <Checkbox
                  checked={settings.showHeader}
                  disabled={isConverting}
                  onChange={(event) => updateSettings("showHeader", event.target.checked)}
                />
                {c.docHeader}
              </label>
              <label className={styles.checkboxLabel}>
                <Checkbox
                  checked={settings.showPageNumbers}
                  disabled={isConverting}
                  onChange={(event) =>
                    updateSettings("showPageNumbers", event.target.checked)
                  }
                />
                {c.pdfPageNumbers}
              </label>
              <span className={styles.privacyNote}>
                <ShieldCheck size={14} />
                {c.processedLocally}
              </span>
            </div>
          </section>
          {progress.status !== "idle" && (
            <div
              className={styles.exportStatus}
              role={progress.status === "error" ? "alert" : "status"}
              aria-live="polite"
              data-error={progress.status === "error" || undefined}
            >
              <span>{progress.message}</span>
              {isConverting && (
                <progress
                  value={progress.percent}
                  max={100}
                  aria-label={c.exportProgressAria}
                />
              )}
            </div>
          )}
          <div className={styles.mobileTabs} aria-label={c.workspaceViewAria}>
            <button
              type="button"
              aria-pressed={activePane === "source"}
              onClick={() => setActivePane("source")}
            >
              <Code2 size={14} />
              Markdown
            </button>
            <button
              type="button"
              aria-pressed={activePane === "preview"}
              onClick={() => setActivePane("preview")}
            >
              <Eye size={14} />
              {c.previewLabel}
            </button>
          </div>
          <div
            className={`${styles.editorLayout} ${showSource ? styles.withSource : ""}`}
          >
            <section
              className={`${styles.sourcePanel} ${activePane === "source" ? styles.activePane : ""}`}
              id="markdown-pdf-source"
              aria-label={c.mdEditorAria}
            >
              <div className={styles.panelHeader}>
                <span>
                  <Code2 size={15} />
                  Markdown
                </span>
                <ActionButton
                  variant="ghost"
                  size="sm"
                  iconOnly
                  className={styles.desktopEditButton}
                  aria-label={c.hideMdEditorAria}
                  onClick={() => {
                    setShowSource(false);
                    setActivePane("preview");
                  }}
                >
                  <X size={14} />
                </ActionButton>
              </div>
              <textarea
                ref={sourceRef}
                className={styles.sourceTextarea}
                value={markdown}
                disabled={isConverting}
                spellCheck={false}
                aria-label={c.mdSourceAria}
                placeholder={c.mdPlaceholder}
                onChange={(event) => {
                  setMarkdown(event.target.value);
                  setProgress({ status: "idle", message: "", percent: 0 });
                }}
              />
              <div className={styles.panelFooter}>
                {c.charsCount(stats.characters.toLocaleString())}<span>Markdown</span>
              </div>
            </section>
            <section
              className={`${styles.previewSection} ${activePane === "preview" ? styles.activePane : ""}`}
              aria-label={c.docPreviewAria}
              aria-busy={previewUpdating}
            >
              <div className={styles.panelHeader}>
                <span>
                  <Eye size={15} />
                  {c.previewLabel}
                </span>
                <div className={styles.previewZoom}>
                  <ActionButton
                    variant="ghost"
                    size="sm"
                    className={styles.desktopEditButton}
                    aria-expanded={showSource}
                    aria-controls="markdown-pdf-source"
                    onClick={() => {
                      setShowSource(!showSource);
                      setActivePane(showSource ? "preview" : "source");
                    }}
                  >
                    <Code2 size={14} />
                    {showSource ? c.hideEditor : c.editMarkdown}
                  </ActionButton>
                  <span className={styles.quietLabel}>
                    {settings.pageSize.toUpperCase()}
                  </span>
                  <CustomSelect
                    value={zoom}
                    onChange={setZoom}
                    options={[
                      { value: "fit", label: c.fitLabel(Math.round(fitScale * 100)) },
                      { value: "50", label: "50%" },
                      { value: "75", label: "75%" },
                      { value: "100", label: "100%" },
                      { value: "125", label: "125%" },
                    ]}
                    ariaLabel={c.previewZoomAria}
                  />
                </div>
              </div>
              <div ref={viewportRef} className={styles.paperViewport}>
                <div
                  className={styles.paperFrame}
                  style={{
                    width: paperWidth * previewScale,
                    height: Math.max(paperHeight, sheetHeight) * previewScale,
                  }}
                >
                  <div
                    ref={paperRef}
                    className={`${styles.paperSheet} ${themes[settings.theme]} ${fonts[settings.fontSize]}`}
                    style={{
                      width: paperWidth,
                      minHeight: paperHeight,
                      padding: getMarginPadding(settings.margin),
                      transform: `scale(${previewScale})`,
                    }}
                  >
                    {settings.showHeader && (
                      <div className={styles.sheetHeader} data-pdf-header>
                        <span>{settings.title || c.untitledDoc}</span>
                        <span>{settings.headerText}</span>
                      </div>
                    )}
                    <div
                      className={styles.sheetBody}
                      data-pdf-body
                      dangerouslySetInnerHTML={{ __html: compiledHtml }}
                    />
                  </div>
                </div>
              </div>
              <div className={styles.panelFooter}>
                <span>{previewUpdating ? c.updating : c.continuousPreview}</span>
                <span>{c.pagesSplitNote}</span>
              </div>
            </section>
          </div>
          <p className={styles.exportNote}>{c.exportNote}</p>
        </>
      )}
      <Snackbar snackbar={snackbar} onDismiss={dismissSnackbar} />
    </div>
  );
}
