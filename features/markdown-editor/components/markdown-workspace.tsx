"use client";

import { useToolFile } from "@/hooks/use-tool-file";
import { trackToolUsed } from "@/lib/browser/analytics";

import { MarkdownFormatToolbar } from "./markdown-format-toolbar";
import styles from "../styles.module.css";

import { ActionButton } from "@/components/ui/action-button";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { SegmentedTabs } from "@/components/ui/segmented-tabs";
import { Snackbar } from "@/components/ui/snackbar";
import { TextField } from "@/components/ui/text-field";
import { useSnackbar } from "@/hooks/use-snackbar";
import { downloadBlob } from "@/lib/browser/download";
import { EXPORT_COLORS } from "@/lib/brand-colors";
import { exportMarkdownToPdf } from "@/features/markdown-editor/lib/markdown-pdf";

import { useEffect, useMemo, useRef, useState } from "react";
import {
  ArrowUpDown,
  BookOpen,
  Check,
  ChevronDown,
  Clock,
  Copy,
  Download,
  File,
  NotebookPen,
  FileDown,
  FileText,
  Maximize2,
  Minimize2,
  ShieldCheck,
  WrapText,
} from "lucide-react";
import {
  calculateMarkdownStats,
  renderMarkdownToHtml,
  sampleMarkdown,
  sanitizeMarkdownFilename,
} from "@/features/markdown-editor/lib/markdown";
import { ToolHeader } from "@/components/cummon/tool-header";
import { useI18n } from "@/lib/i18n/context";

export function MarkdownWorkspace() {
  const { t } = useI18n();
  const c = t.markdownEditor.workspace;
  const { snackbar, showSnackbar, dismissSnackbar } = useSnackbar();

  const [input, setInput] = useState(sampleMarkdown);
  const [filename, setFilename] = useState("document");
  const [isExportingPdf, setIsExportingPdf] = useState(false);
  const [tab, setTab] = useState<"editor" | "preview">("editor");
  const [wrap, setWrap] = useState(true);
  const [syncScroll, setSyncScroll] = useState(true);
  const [viewMode, setViewMode] = useState<"split" | "editor" | "preview">("split");
  const [copiedMd, setCopiedMd] = useState(false);
  const [copiedHtml, setCopiedHtml] = useState(false);
  const [downloadMenuOpen, setDownloadMenuOpen] = useState(false);
  const [confirmClearOpen, setConfirmClearOpen] = useState(false);
  const [isDraggingFile, setIsDraggingFile] = useState(false);
  const [isFullscreen, setIsFullscreen] = useState(false);

  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const lineNumbersRef = useRef<HTMLDivElement>(null);
  const previewRef = useRef<HTMLDivElement>(null);
  const uploadInputRef = useRef<HTMLInputElement>(null);
  const downloadMenuRef = useRef<HTMLDivElement>(null);

  // Close download menu on outside click or Escape
  useEffect(() => {
    if (!downloadMenuOpen) return;
    const handleClick = (e: MouseEvent) => {
      if (!downloadMenuRef.current?.contains(e.target as Node)) {
        setDownloadMenuOpen(false);
      }
    };
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setDownloadMenuOpen(false);
      }
    };
    document.addEventListener("mousedown", handleClick);
    document.addEventListener("keydown", handleKey);
    return () => {
      document.removeEventListener("mousedown", handleClick);
      document.removeEventListener("keydown", handleKey);
    };
  }, [downloadMenuOpen]);

  // Exit fullscreen on Escape (when no menu/dialog is open)
  useEffect(() => {
    if (!isFullscreen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape" && !downloadMenuOpen && !confirmClearOpen) {
        setIsFullscreen(false);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [isFullscreen, downloadMenuOpen, confirmClearOpen]);

  // Memoize rendered HTML and text stats
  const html = useMemo(() => renderMarkdownToHtml(input), [input]);
  const stats = useMemo(() => calculateMarkdownStats(input), [input]);

  const handleScroll = (e: React.UIEvent<HTMLTextAreaElement>) => {
    const el = e.currentTarget;
    if (lineNumbersRef.current) {
      lineNumbersRef.current.scrollTop = el.scrollTop;
    }
    if (syncScroll && previewRef.current) {
      const maxSourceScroll = el.scrollHeight - el.clientHeight;
      const maxPreviewScroll =
        previewRef.current.scrollHeight - previewRef.current.clientHeight;
      if (maxSourceScroll > 0 && maxPreviewScroll > 0) {
        const ratio = el.scrollTop / maxSourceScroll;
        previewRef.current.scrollTop = ratio * maxPreviewScroll;
      }
    }
  };

  const insertSnippet = (
    prefix: string,
    suffix: string = "",
    placeholder: string = ""
  ) => {
    const el = textareaRef.current;
    if (!el) return;

    const start = el.selectionStart;
    const end = el.selectionEnd;
    const selected = input.substring(start, end);
    const content = selected || placeholder;
    const replacement = prefix + content + suffix;

    const updated = input.substring(0, start) + replacement + input.substring(end);
    setInput(updated);

    setTimeout(() => {
      el.focus();
      const cursorStart = start + prefix.length;
      const cursorEnd = cursorStart + content.length;
      el.setSelectionRange(cursorStart, cursorEnd);
    }, 10);
  };

  const handleEditorKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === "Tab") {
      e.preventDefault();
      insertSnippet("  ", "", "");
      return;
    }
    if (e.metaKey || e.ctrlKey) {
      const key = e.key.toLowerCase();
      if (key === "b") {
        e.preventDefault();
        insertSnippet("**", "**", "bold text");
      } else if (key === "i") {
        e.preventDefault();
        insertSnippet("*", "*", "italic text");
      } else if (key === "k") {
        e.preventDefault();
        insertSnippet("[", "](https://example.com)", "link title");
      }
    }
  };

  const handleCopyMarkdown = async () => {
    try {
      await navigator.clipboard.writeText(input);
      trackToolUsed("markdown-editor");
      setCopiedMd(true);
      showSnackbar(c.notices.copiedMd, "success");
      setTimeout(() => setCopiedMd(false), 2000);
    } catch {
      showSnackbar(c.notices.copyMdFailed, "error");
    }
  };

  const handleCopyHtml = async () => {
    try {
      await navigator.clipboard.writeText(html);
      trackToolUsed("markdown-editor");
      setCopiedHtml(true);
      showSnackbar(c.notices.copiedHtml, "success");
      setTimeout(() => setCopiedHtml(false), 2000);
    } catch {
      showSnackbar(c.notices.copyHtmlFailed, "error");
    }
  };

  const handleDownloadMd = () => {
    const cleanName = sanitizeMarkdownFilename(filename);
    const blob = new Blob([input], { type: "text/markdown;charset=utf-8" });
    downloadBlob(blob, `${cleanName}.md`);
    showSnackbar(
      c.notices.downloadedFile.replace("{name}", `${cleanName}.md`),
      "success"
    );
  };

  const handleDownloadHtml = () => {
    const cleanName = sanitizeMarkdownFilename(filename);
    const fullHtml = `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>${cleanName} · Ramupod</title>
  <style>
    body { font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif; line-height: 1.7; max-width: 800px; margin: 40px auto; padding: 0 20px; color: ${EXPORT_COLORS.paperInk}; background: ${EXPORT_COLORS.paperBg}; }
    h1, h2, h3 { border-bottom: 1px solid ${EXPORT_COLORS.borderSoft}; padding-bottom: 6px; }
    pre { background: ${EXPORT_COLORS.surfaceSubtle}; padding: 16px; border-radius: 8px; border: 1px solid ${EXPORT_COLORS.borderSoft}; overflow-x: auto; }
    code { font-family: ui-monospace, monospace; font-size: 13px; background: ${EXPORT_COLORS.surfaceCode}; padding: 2px 5px; border-radius: 4px; }
    pre code { background: transparent; padding: 0; }
    blockquote { border-left: 3px solid ${EXPORT_COLORS.paperInk}; margin: 16px 0; padding: 8px 16px; background: ${EXPORT_COLORS.surfaceSubtle}; }
    table { width: 100%; border-collapse: collapse; margin: 16px 0; }
    th, td { border: 1px solid ${EXPORT_COLORS.borderTable}; padding: 8px 12px; text-align: left; }
    th { background: ${EXPORT_COLORS.surfaceCode}; font-weight: 600; }
  </style>
</head>
<body>
${html}
</body>
</html>`;
    const blob = new Blob([fullHtml], { type: "text/html;charset=utf-8" });
    downloadBlob(blob, `${cleanName}.html`);
    showSnackbar(
      c.notices.downloadedFile.replace("{name}", `${cleanName}.html`),
      "success"
    );
  };

  const handleDownloadPdf = async () => {
    try {
      setIsExportingPdf(true);
      showSnackbar(c.notices.generatingPdf, "info");
      await exportMarkdownToPdf(html, filename);
      const cleanName = sanitizeMarkdownFilename(filename);
      showSnackbar(
        c.notices.downloadedFile.replace("{name}", `${cleanName}.pdf`),
        "success"
      );
    } catch (err) {
      console.error("PDF generation failed:", err);
      showSnackbar(c.notices.pdfFailed, "error");
    } finally {
      setIsExportingPdf(false);
    }
  };

  const loadMarkdownFile = async (file: File) => {
    if (file.size > 2 * 1024 * 1024) {
      showSnackbar(c.notices.fileTooLarge, "error");
      return;
    }
    try {
      const text = await file.text();
      setInput(text);
      const baseName = file.name.replace(/\.[^/.]+$/, "");
      if (baseName) {
        setFilename(baseName);
      }
      showSnackbar(
        c.notices.loadedFile
          .replace("{name}", file.name)
          .replace("{bytes}", String(file.size)),
        "success"
      );
    } catch {
      showSnackbar(c.notices.readFailed, "error");
    }
  };

  const handleUploadFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    await loadMarkdownFile(file);
    if (uploadInputRef.current) uploadInputRef.current.value = "";
  };

  const handleConfirmClear = () => {
    setInput("");
    setConfirmClearOpen(false);
    showSnackbar(c.notices.cleared, "info");
    textareaRef.current?.focus();
  };

  const handleLoadSample = () => {
    setInput(sampleMarkdown);
    showSnackbar(c.sampleLoaded, "info");
    textareaRef.current?.focus();
  };

  const lineCount = input.split("\n").length;

  useToolFile("markdown-editor", (file) => void loadMarkdownFile(file));

  return (
    <div className={`workspace-page page-width ${styles.scope}`}>
      <input
        ref={uploadInputRef}
        type="file"
        accept=".md,.markdown,.txt"
        style={{ display: "none" }}
        onChange={handleUploadFile}
      />

      {/* Reusable Tool Header (Breadcrumb & Heading) */}
      <ToolHeader
        toolSlug="markdown-editor"
        title={c.toolTitle}
        icon={<NotebookPen size={24} />}
      />

      <div className={`markdown-studio-shell ${isFullscreen ? "is-fullscreen" : ""}`}>
        {/* Top Action Toolbar */}
        <div className="workspace-toolbar markdown-top-toolbar">
          {/* View mode switcher + live stats on the left */}
          <div className="markdown-toolbar-left">
            <div className="desktop-view-tabs">
              <SegmentedTabs
                size="sm"
                value={viewMode}
                ariaLabel={c.viewModeAria}
                onChange={(mode) => setViewMode(mode)}
                options={[
                  { value: "editor", label: c.tabEditor },
                  { value: "split", label: c.tabSplit },
                  { value: "preview", label: c.tabPreview },
                ]}
              />
            </div>

            <div className="markdown-stats-bar">
              <span className="stat-item">
                <strong>{stats.words.toLocaleString()}</strong> {c.words}
              </span>
              <span className="stat-item">
                <strong>{stats.characters.toLocaleString()}</strong> {c.chars}
              </span>
              <span className="stat-item">
                <Clock size={13} aria-hidden="true" />
                <strong>~{stats.readingTimeMinutes}</strong> {c.minRead}
              </span>
            </div>
          </div>

          {/* Filename input & Download dropdown on the right */}
          <div className="toolbar-group markdown-export-group">
            <TextField
              variant="basic"
              fieldClassName="markdown-filename-field"
              className="markdown-filename-input"
              value={filename}
              onChange={(e) => setFilename(e.target.value)}
              placeholder={c.filenamePlaceholder}
              title={c.filenameTitle}
              aria-label={c.filenameAria}
              spellCheck={false}
            />

            <div className="action-dropdown-wrapper" ref={downloadMenuRef}>
              <ActionButton
                variant="primary"
                size="sm"
                onClick={() => setDownloadMenuOpen(!downloadMenuOpen)}
                title={c.downloadTitle}
                aria-expanded={downloadMenuOpen}
                aria-haspopup="menu"
                loading={isExportingPdf}
              >
                <Download size={14} />
                {c.download}
                <ChevronDown size={13} style={{ opacity: 0.7 }} />
              </ActionButton>
              {downloadMenuOpen && (
                <div className="action-dropdown-menu" role="menu">
                  <button
                    type="button"
                    className="action-dropdown-item"
                    onClick={() => {
                      handleDownloadMd();
                      setDownloadMenuOpen(false);
                    }}
                    role="menuitem"
                  >
                    <FileText size={14} />
                    <span>{c.downloadMd}</span>
                  </button>
                  <button
                    type="button"
                    className="action-dropdown-item"
                    onClick={() => {
                      handleDownloadHtml();
                      setDownloadMenuOpen(false);
                    }}
                    role="menuitem"
                  >
                    <FileDown size={14} />
                    <span>{c.downloadHtml}</span>
                  </button>
                  <button
                    type="button"
                    className="action-dropdown-item"
                    onClick={() => {
                      void handleDownloadPdf();
                      setDownloadMenuOpen(false);
                    }}
                    role="menuitem"
                    disabled={isExportingPdf}
                  >
                    <File size={14} />
                    <span>{c.downloadPdf}</span>
                  </button>
                </div>
              )}
            </div>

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

        {/* Formatting Toolbar */}
        <MarkdownFormatToolbar
          insertSnippet={insertSnippet}
          onUpload={() => uploadInputRef.current?.click()}
          onLoadSample={handleLoadSample}
          onClear={() => {
            if (input.trim().length > 0) setConfirmClearOpen(true);
          }}
          hasContent={input.trim().length > 0}
        />

        {/* Mobile Tab Switcher */}
        <div className="mobile-editor-tabs-wrap">
          <SegmentedTabs
            size="sm"
            value={tab}
            ariaLabel={c.viewModeAria}
            onChange={(next) => setTab(next)}
            options={[
              { value: "editor", label: c.tabEditor },
              { value: "preview", label: c.tabPreview },
            ]}
          />
        </div>

        {/* Split View Editor & Preview */}
        <div
          className={`editor-layout markdown-editor-layout view-${viewMode} ${
            isDraggingFile ? "is-drag-over" : ""
          }`}
          onDragOver={(e) => {
            if (e.dataTransfer.types.includes("Files")) {
              e.preventDefault();
              setIsDraggingFile(true);
            }
          }}
          onDragLeave={(e) => {
            if (!e.currentTarget.contains(e.relatedTarget as Node | null)) {
              setIsDraggingFile(false);
            }
          }}
          onDrop={(e) => {
            e.preventDefault();
            setIsDraggingFile(false);
            const file = e.dataTransfer.files?.[0];
            if (file) void loadMarkdownFile(file);
          }}
        >
          {/* Left Pane: Markdown Source Editor */}
          <section
            className={`editor-pane markdown-source-pane ${tab === "editor" ? "mobile-active" : ""}`}
          >
            <div className="editor-header">
              <span>
                <span className="pane-dot green" />
                {c.sourceHeading} <small>.md</small>
              </span>
              <div className="editor-actions">
                <ActionButton
                  variant="ghost"
                  size="sm"
                  iconOnly
                  active={wrap}
                  aria-pressed={wrap}
                  onClick={() => setWrap(!wrap)}
                  title={wrap ? c.disableWrap : c.enableWrap}
                  aria-label={c.toggleWrapAria}
                >
                  <WrapText size={14} />
                </ActionButton>
                <ActionButton
                  variant="ghost"
                  size="sm"
                  iconOnly
                  active={syncScroll}
                  aria-pressed={syncScroll}
                  onClick={() => setSyncScroll(!syncScroll)}
                  title={c.syncScroll}
                  aria-label={c.syncScroll}
                >
                  <ArrowUpDown size={14} />
                </ActionButton>
                <ActionButton
                  variant="ghost"
                  size="sm"
                  iconOnly
                  success={copiedMd}
                  onClick={handleCopyMarkdown}
                  title={c.copyMarkdown}
                  aria-label={c.copyMarkdown}
                >
                  {copiedMd ? <Check size={14} /> : <Copy size={14} />}
                </ActionButton>
                <ActionButton
                  variant="ghost"
                  size="sm"
                  iconOnly
                  active={viewMode === "editor"}
                  aria-pressed={viewMode === "editor"}
                  onClick={() => setViewMode(viewMode === "editor" ? "split" : "editor")}
                  title={viewMode === "editor" ? c.exitFullEditor : c.fullEditorMode}
                  aria-label={c.toggleFullEditorAria}
                >
                  {viewMode === "editor" ? (
                    <Minimize2 size={14} />
                  ) : (
                    <Maximize2 size={14} />
                  )}
                </ActionButton>
              </div>
            </div>

            <div className="editor-body">
              <div className="line-numbers" ref={lineNumbersRef} aria-hidden="true">
                {Array.from({ length: lineCount }).map((_, i) => (
                  <span key={i}>{i + 1}</span>
                ))}
              </div>
              <textarea
                ref={textareaRef}
                value={input}
                onChange={(event) => {
                  setInput(event.target.value);
                  if (event.target.value) trackToolUsed("markdown-editor");
                }}
                onKeyDown={handleEditorKeyDown}
                onScroll={handleScroll}
                placeholder={c.editorPlaceholder}
                spellCheck={false}
                style={{ whiteSpace: wrap ? "pre-wrap" : "pre" }}
                aria-label={c.editorAria}
              />
            </div>

            <div className="editor-footer">
              <span>
                {stats.lines} {c.linesLabel} <i></i> {stats.words} {c.words} <i></i>{" "}
                {stats.characters} {c.chars}
              </span>
              <span>{c.gfmSyntax}</span>
            </div>
          </section>

          {/* Right Pane: Live HTML Rendered Preview */}
          <section
            className={`editor-pane markdown-preview-pane ${
              tab === "preview" ? "mobile-active" : ""
            }`}
          >
            <div className="editor-header">
              <span>
                <span className="pane-dot green" />
                {c.previewHeading} <span className="valid-tag">{c.renderedTag}</span>
              </span>
              <div className="editor-actions">
                <ActionButton
                  variant="ghost"
                  size="sm"
                  iconOnly
                  success={copiedHtml}
                  onClick={handleCopyHtml}
                  title={c.copyHtml}
                  aria-label={c.copyHtml}
                >
                  {copiedHtml ? <Check size={14} /> : <Copy size={14} />}
                </ActionButton>
                <ActionButton
                  variant="ghost"
                  size="sm"
                  iconOnly
                  active={viewMode === "preview"}
                  aria-pressed={viewMode === "preview"}
                  onClick={() =>
                    setViewMode(viewMode === "preview" ? "split" : "preview")
                  }
                  title={viewMode === "preview" ? c.exitFullPreview : c.fullPreviewMode}
                  aria-label={c.toggleFullPreviewAria}
                >
                  {viewMode === "preview" ? (
                    <Minimize2 size={14} />
                  ) : (
                    <Maximize2 size={14} />
                  )}
                </ActionButton>
              </div>
            </div>

            <div
              ref={previewRef}
              className="markdown-preview"
              dangerouslySetInnerHTML={{ __html: html }}
            />

            <div className="editor-footer">
              <span>
                {c.readingTime.replace("{mins}", String(stats.readingTimeMinutes))}
              </span>
              <span>{c.html5Compat}</span>
            </div>
          </section>
        </div>
      </div>

      {/* Documentation & Cheatsheet Section */}
      <section className="workspace-docs">
        <div>
          <h2>{c.docsTitle}</h2>
          <p>{c.docsIntro}</p>

          <div
            tabIndex={0}
            role="region"
            aria-label={c.cheatsheetAria}
            style={{ overflowX: "auto", maxWidth: "100%" }}
          >
            <table className="cheatsheet-table">
              <thead>
                <tr>
                  <th>{c.thElement}</th>
                  <th>{c.thSyntax}</th>
                  <th>{c.thResult}</th>
                </tr>
              </thead>
              <tbody>
                <tr>
                  <td>{c.rowHeading}</td>
                  <td>
                    <code># Heading 1</code>
                  </td>
                  <td>{c.rowHeadingResult}</td>
                </tr>
                <tr>
                  <td>{c.rowBoldItalic}</td>
                  <td>
                    <code>{c.rowBoldSyntax}</code>
                  </td>
                  <td>
                    <strong>{c.rowBoldWord}</strong> & <em>{c.rowItalicWord}</em>
                  </td>
                </tr>
                <tr>
                  <td>{c.rowChecklist}</td>
                  <td>
                    <code>{c.rowChecklistSyntax}</code>
                  </td>
                  <td>{c.rowChecklistResult}</td>
                </tr>
                <tr>
                  <td>{c.rowCodeBlock}</td>
                  <td>
                    <code>```ts ... ```</code>
                  </td>
                  <td>{c.rowCodeBlockResult}</td>
                </tr>
                <tr>
                  <td>{c.rowCallout}</td>
                  <td>
                    <code>&gt; [!TIP] ...</code>
                  </td>
                  <td>{c.rowCalloutResult}</td>
                </tr>
                <tr>
                  <td>{c.rowTable}</td>
                  <td>
                    <code>{c.rowTableSyntax}</code>
                  </td>
                  <td>{c.rowTableResult}</td>
                </tr>
              </tbody>
            </table>
          </div>
        </div>

        <div className="docs-details">
          <p>
            <BookOpen size={18} />
            <span>
              <strong>{c.detailGfmTitle}</strong>
              {c.detailGfmBefore}
              <code>:---</code>, <code>:---:</code>, <code>---:</code>
              {c.detailGfmMid}
              <code>~~text~~</code>
              {c.detailGfmAfter}
            </span>
          </p>
          <p>
            <ShieldCheck size={18} />
            <span>
              <strong>{c.detailPrivateTitle}</strong>
              {c.detailPrivateBody}
            </span>
          </p>
          <p>
            <FileDown size={18} />
            <span>
              <strong>{c.detailExportTitle}</strong>
              {c.detailExportBefore}
              <code>.md</code>
              {c.detailExportMid}
              <code>.html</code>
              {c.detailExportAfter}
            </span>
          </p>
        </div>
      </section>

      <ConfirmDialog
        open={confirmClearOpen}
        onClose={() => setConfirmClearOpen(false)}
        onConfirm={handleConfirmClear}
        title={c.clearConfirmTitle}
        description={c.clearConfirmDesc}
        confirmLabel={c.clearConfirmBtn}
        tone="danger"
      />

      <Snackbar snackbar={snackbar} onDismiss={dismissSnackbar} />
    </div>
  );
}
