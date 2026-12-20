"use client";

import { useToolFile } from "@/hooks/use-tool-file";
import { trackToolUsed } from "@/lib/browser/analytics";

import { useDeferredValue, useEffect, useMemo, useRef, useState } from "react";
import {
  Download,
  FileText,
  FileOutput,
  Maximize2,
  Minimize2,
  Printer,
  RotateCcw,
  SlidersHorizontal,
  Upload,
  Code2,
  Eye,
  ShieldCheck,
  X,
} from "lucide-react";
import { Checkbox } from "@/components/ui/checkbox";
import { DropArea } from "@/components/ui/drop-area";
import { ActionButton } from "@/components/ui/action-button";
import { Alert } from "@/components/ui/alert";
import { CustomSelect } from "@/components/ui/custom-select";
import { SegmentedTabs } from "@/components/ui/segmented-tabs";
import { TextField } from "@/components/ui/text-field";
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
  const { t } = useI18n();
  const c = t.markdownToPdf;
  const [documentOpen, setDocumentOpen] = useState(false);
  const [sourceName, setSourceName] = useState("Untitled.md");
  const [outputName, setOutputName] = useState("document");
  const [markdown, setMarkdown] = useState("");
  const [template, setTemplate] = useState<keyof typeof TEMPLATES>("documentation");
  const [activePane, setActivePane] = useState<"source" | "preview">("source");
  const [showSource, setShowSource] = useState(false);
  const [showSettings, setShowSettings] = useState(false);
  const [isFullscreen, setIsFullscreen] = useState(false);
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
    if (!isFullscreen) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") setIsFullscreen(false);
    };
    window.addEventListener("keydown", onKeyDown);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener("keydown", onKeyDown);
    };
  }, [isFullscreen]);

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
      showSnackbar(c.loadedFile.replace("{name}", selected.name));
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
    setIsFullscreen(false);
    setZoom("fit");
    setSettings(DEFAULT_SETTINGS);
    setProgress({ status: "idle", message: "", percent: 0 });
    showSnackbar(c.resetNotice, "info");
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
          message: c.downloadedFile.replace("{name}", outputPdfName),
          percent: 100,
        });
        showSnackbar(c.downloadedSnack.replace("{name}", outputPdfName));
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
  useToolFile("markdown-to-pdf", (file) => void handleFiles([file]));

  return (
    <div
      className={`workspace-page page-width ${styles.workspace}`}
      onDragOver={(event) => {
        if (documentOpen) event.preventDefault();
      }}
      onDrop={(event) => {
        if (documentOpen) {
          event.preventDefault();
          void handleFiles(Array.from(event.dataTransfer.files));
        }
      }}
    >
      <ToolHeader
        toolSlug="markdown-to-pdf"
        title="Markdown to PDF"
        icon={<FileOutput size={24} />}
      />
      {!documentOpen ? (
        <div className={styles.intake}>
          <div className={`drop-stage ${styles.dropStage}`}>
            <DropArea
              variant="stacked"
              fileKind="doc"
              iconTone="lime"
              inputRef={uploadRef}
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
          </div>
          <div className={styles.sampleRow}>
            <div>
              <FileText size={17} />
              <span>{c.justExploring}</span>
            </div>
            <div className={styles.actionsGroup}>
              <CustomSelect
                variant="basic"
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
        <div
          className={`${styles.studioShell} ${isFullscreen ? styles.isFullscreen : ""}`}
        >
          <DropArea
            hidden
            inputRef={uploadRef}
            accept=".md,.markdown,.txt,text/markdown,text/plain"
            title={c.dropTitle}
            onFiles={handleFiles}
          />
          <div className={styles.fileSummary}>
            <div className={styles.fileBadge} title={sourceName}>
              <FileText size={15} className={styles.fileBadgeIcon} aria-hidden="true" />
              <span className={styles.fileName}>{sourceName}</span>
              <span className={styles.fileMeta}>
                {c.statsSummary
                  .replace("{words}", stats.words.toLocaleString())
                  .replace("{lines}", stats.lines.toLocaleString())
                  .replace("{size}", formatFileSize(new Blob([markdown]).size))}
              </span>
            </div>
            <div className={styles.actionsGroup}>
              <ActionButton
                variant="secondary"
                size="sm"
                active={showSettings}
                aria-expanded={showSettings}
                onClick={() => setShowSettings((prev) => !prev)}
              >
                <SlidersHorizontal size={14} aria-hidden="true" />
                {c.settingsBtn}
              </ActionButton>
              <ActionButton
                variant="secondary"
                size="sm"
                iconOnly
                active={isFullscreen}
                onClick={() => setIsFullscreen((prev) => !prev)}
                title={isFullscreen ? c.exitFullscreen : c.enterFullscreen}
                aria-label={isFullscreen ? c.exitFullscreen : c.enterFullscreen}
              >
                {isFullscreen ? (
                  <Minimize2 size={14} aria-hidden="true" />
                ) : (
                  <Maximize2 size={14} aria-hidden="true" />
                )}
              </ActionButton>
              <ActionButton
                variant="secondary"
                size="sm"
                onClick={() => uploadRef.current?.click()}
                disabled={isConverting}
              >
                <Upload size={14} aria-hidden="true" />
                {c.openFile}
              </ActionButton>
              <ActionButton
                variant="secondary"
                size="sm"
                dangerHover
                onClick={reset}
                disabled={isConverting}
                aria-label={c.newDocAria}
              >
                <RotateCcw size={14} aria-hidden="true" />
                {c.newDoc}
              </ActionButton>
              <ActionButton
                variant="secondary"
                size="sm"
                onClick={() => exportDocument("print")}
                disabled={exportDisabled}
              >
                <Printer size={14} aria-hidden="true" />
                {c.printBtn}
              </ActionButton>
              <ActionButton
                variant="primary"
                size="sm"
                onClick={() => exportDocument("download")}
                disabled={exportDisabled}
                loading={isConverting}
              >
                <Download size={14} aria-hidden="true" />
                {c.downloadPdf}
              </ActionButton>
            </div>
          </div>
          {showSettings ? (
            <section className={styles.optionsCard} aria-label={c.pdfSettingsAria}>
              <div className={styles.documentRow}>
                <div className={styles.documentFields}>
                  <TextField
                    variant="compact"
                    label={c.docTitleLabel}
                    value={settings.title}
                    onChange={(event) => updateSettings("title", event.target.value)}
                    disabled={isConverting}
                    placeholder={c.untitledDoc}
                  />
                  <TextField
                    variant="compact"
                    label={c.pdfFilenameLabel}
                    value={outputName}
                    aria-label={c.pdfFilenameLabel}
                    onChange={(event) => {
                      setOutputName(event.target.value);
                      setProgress({ status: "idle", message: "", percent: 0 });
                    }}
                    disabled={isConverting}
                    placeholder="document"
                  />
                </div>
                <div className={styles.optionsToggles}>
                  <label className={styles.checkboxLabel}>
                    <Checkbox
                      checked={settings.showHeader}
                      disabled={isConverting}
                      onChange={(event) =>
                        updateSettings("showHeader", event.target.checked)
                      }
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
                    <ShieldCheck size={14} aria-hidden="true" />
                    {c.processedLocally}
                  </span>
                </div>
              </div>
              <div className={styles.optionsGrid}>
                <CustomSelect
                  variant="basic"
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
                  variant="basic"
                  layout="stacked"
                  label={c.orientationLabel}
                  value={settings.orientation}
                  onChange={(value) =>
                    updateSettings(
                      "orientation",
                      value as DocumentSettings["orientation"]
                    )
                  }
                  options={ORIENTATION_OPTIONS}
                  disabled={isConverting}
                  ariaLabel={c.orientationAria}
                />
                <CustomSelect
                  variant="basic"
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
                  variant="basic"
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
                  variant="basic"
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
            </section>
          ) : null}
          {isConverting && (
            <div className={styles.exportStatus} role="status" aria-live="polite">
              <span>{progress.message}</span>
              <div
                className={styles.progressTrack}
                role="progressbar"
                aria-label={c.exportProgressAria}
                aria-valuenow={progress.percent}
                aria-valuemin={0}
                aria-valuemax={100}
              >
                <div
                  className={styles.progressFill}
                  style={{ width: `${Math.max(4, Math.min(100, progress.percent))}%` }}
                />
              </div>
            </div>
          )}
          <div className={styles.mobileTabs}>
            <SegmentedTabs
              value={activePane}
              onChange={setActivePane}
              size="sm"
              ariaLabel={c.workspaceViewAria}
              className={styles.mobileTabsGroup}
              options={[
                { value: "source", label: "Markdown" },
                { value: "preview", label: c.previewLabel },
              ]}
            />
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
                {c.charsCount.replace("{n}", stats.characters.toLocaleString())}
                <span>Markdown</span>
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
                    variant="basic"
                    value={zoom}
                    onChange={setZoom}
                    options={[
                      {
                        value: "fit",
                        label: c.fitLabel.replace(
                          "{pct}",
                          String(Math.round(fitScale * 100))
                        ),
                      },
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
          {progress.status === "error" || progress.status === "done" ? (
            <Alert variant={progress.status === "error" ? "error" : "success"}>
              {progress.message}
            </Alert>
          ) : null}
          {!isFullscreen ? <Alert variant="info">{c.exportNote}</Alert> : null}
        </div>
      )}
      <Snackbar snackbar={snackbar} onDismiss={dismissSnackbar} />
    </div>
  );
}
