"use client";

import { trackToolUsed } from "@/lib/browser/analytics";

import { MarkdownFormatToolbar } from "./markdown-format-toolbar";
import styles from "../styles.module.css";

import { ActionButton } from "@/components/ui/action-button";
import { downloadBlob } from "@/lib/browser/download";
import { exportMarkdownToPdf } from "@/features/markdown-editor/lib/markdown-pdf";

import { useEffect, useMemo, useRef, useState } from "react";
import {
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
  Info,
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

const copyByLocale = {
  en: {
    toolTitle: "Markdown Editor & Preview",
    words: "words",
    chars: "chars",
    minRead: "min read",
    filenamePlaceholder: "document",
    filenameTitle: "Custom file name",
    filenameAria: "Export file name",
    download: "Download",
    downloadTitle: "Download Markdown, HTML, or PDF",
    downloadMd: "Download Markdown (.md)",
    downloadHtml: "Download HTML (.html)",
    downloadPdf: "Download PDF (.pdf)",
    tabEditor: "Editor",
    tabPreview: "Preview",
    sourceHeading: "Markdown Source",
    disableWrap: "Disable text wrap",
    enableWrap: "Enable text wrap",
    toggleWrapAria: "Toggle text wrap",
    copyMarkdown: "Copy Markdown",
    exitFullEditor: "Exit full editor (Split view)",
    fullEditorMode: "Full editor mode",
    toggleFullEditorAria: "Toggle full editor mode",
    editorPlaceholder: "Type or paste markdown content here...",
    editorAria: "Markdown input code",
    linesLabel: "lines",
    gfmSyntax: "GFM Syntax",
    previewHeading: "Live HTML Preview",
    renderedTag: "Rendered",
    copyHtml: "Copy rendered HTML",
    exitFullPreview: "Exit full preview (Split view)",
    fullPreviewMode: "Full preview mode",
    toggleFullPreviewAria: "Toggle full preview mode",
    readingTime: (mins: number) => `Estimated reading time: ~${mins} min`,
    html5Compat: "HTML5 Compatible",
    notices: {
      copiedMd: "Markdown source copied to clipboard.",
      copyMdFailed: "Failed to copy markdown.",
      copiedHtml: "Rendered HTML copied to clipboard.",
      copyHtmlFailed: "Failed to copy HTML.",
      downloadedFile: (name: string) => `Downloaded ${name}`,
      generatingPdf: "Generating PDF document...",
      pdfFailed: "Failed to generate PDF. Please try again.",
      fileTooLarge: "Please choose a file smaller than 2 MB.",
      loadedFile: (name: string, bytes: number) => `Loaded "${name}" (${bytes} bytes).`,
      readFailed: "Failed to read file.",
      cleared: "Editor cleared.",
    },
    docsTitle: "Master Markdown in Minutes",
    docsIntro:
      "Markdown is a lightweight markup language that lets you format plain text into structured HTML documents. Everything is processed entirely inside your browser with zero latency.",
    cheatsheetAria: "Markdown syntax cheatsheet",
    thElement: "Element",
    thSyntax: "Syntax",
    thResult: "Result",
    rowHeading: "Heading",
    rowHeadingResult: "Large document title",
    rowBoldItalic: "Bold & Italic",
    rowBoldSyntax: "**bold** & *italic*",
    rowBoldWord: "bold",
    rowItalicWord: "italic",
    rowChecklist: "Checklist",
    rowChecklistSyntax: "- [x] done - [ ] todo",
    rowChecklistResult: "Interactive task boxes",
    rowCodeBlock: "Code Block",
    rowCodeBlockResult: "Syntax highlighted block",
    rowCallout: "Callout Alert",
    rowCalloutResult: "Colored highlight box",
    rowTable: "Table",
    rowTableSyntax: "| Col 1 | Col 2 |",
    rowTableResult: "Structured data grid",
    detailGfmTitle: "GitHub Flavored Markdown (GFM)",
    detailGfmBefore: "Supports tables with column alignment (",
    detailGfmMid: "), task lists, strikethrough (",
    detailGfmAfter: "), and auto-slug heading IDs.",
    detailPrivateTitle: "100% Private & Client-Side",
    detailPrivateBody:
      "Your articles, notes, and documentation never leave your browser. Perfect for private internal documentation, credentials notes, and offline drafting.",
    detailExportTitle: "One-Click Exporting",
    detailExportBefore: "Download clean ",
    detailExportMid: " files for your repositories or fully self-contained ",
    detailExportAfter: " files ready for publishing or emailing.",
  },
  id: {
    toolTitle: "Editor & Pratinjau Markdown",
    words: "kata",
    chars: "karakter",
    minRead: "menit baca",
    filenamePlaceholder: "dokumen",
    filenameTitle: "Nama file kustom",
    filenameAria: "Nama file ekspor",
    download: "Unduh",
    downloadTitle: "Unduh Markdown, HTML, atau PDF",
    downloadMd: "Unduh Markdown (.md)",
    downloadHtml: "Unduh HTML (.html)",
    downloadPdf: "Unduh PDF (.pdf)",
    tabEditor: "Editor",
    tabPreview: "Pratinjau",
    sourceHeading: "Sumber Markdown",
    disableWrap: "Matikan bungkus teks",
    enableWrap: "Aktifkan bungkus teks",
    toggleWrapAria: "Alihkan bungkus teks",
    copyMarkdown: "Salin Markdown",
    exitFullEditor: "Keluar dari editor penuh (Tampilan belah)",
    fullEditorMode: "Mode editor penuh",
    toggleFullEditorAria: "Alihkan mode editor penuh",
    editorPlaceholder: "Ketik atau tempel konten Markdown di sini...",
    editorAria: "Kode input Markdown",
    linesLabel: "baris",
    gfmSyntax: "Sintaks GFM",
    previewHeading: "Pratinjau HTML Langsung",
    renderedTag: "Terender",
    copyHtml: "Salin HTML terender",
    exitFullPreview: "Keluar dari pratinjau penuh (Tampilan belah)",
    fullPreviewMode: "Mode pratinjau penuh",
    toggleFullPreviewAria: "Alihkan mode pratinjau penuh",
    readingTime: (mins: number) => `Estimasi waktu baca: ~${mins} menit`,
    html5Compat: "Kompatibel HTML5",
    notices: {
      copiedMd: "Sumber Markdown disalin ke clipboard.",
      copyMdFailed: "Gagal menyalin Markdown.",
      copiedHtml: "HTML hasil render disalin ke clipboard.",
      copyHtmlFailed: "Gagal menyalin HTML.",
      downloadedFile: (name: string) => `Berhasil mengunduh ${name}`,
      generatingPdf: "Membuat dokumen PDF...",
      pdfFailed: "Gagal membuat PDF. Silakan coba lagi.",
      fileTooLarge: "Pilih file yang lebih kecil dari 2 MB.",
      loadedFile: (name: string, bytes: number) => `Berhasil memuat "${name}" (${bytes} byte).`,
      readFailed: "Gagal membaca file.",
      cleared: "Editor dikosongkan.",
    },
    docsTitle: "Kuasai Markdown dalam Hitungan Menit",
    docsIntro:
      "Markdown adalah bahasa markup ringan yang memudahkan Anda memformat teks biasa menjadi dokumen HTML terstruktur. Semuanya diproses langsung di browser tanpa jeda.",
    cheatsheetAria: "Contekan sintaks Markdown",
    thElement: "Elemen",
    thSyntax: "Sintaks",
    thResult: "Hasil",
    rowHeading: "Judul",
    rowHeadingResult: "Judul dokumen besar",
    rowBoldItalic: "Tebal & Miring",
    rowBoldSyntax: "**tebal** & *miring*",
    rowBoldWord: "tebal",
    rowItalicWord: "miring",
    rowChecklist: "Daftar Tugas",
    rowChecklistSyntax: "- [x] selesai - [ ] belum",
    rowChecklistResult: "Kotak tugas interaktif",
    rowCodeBlock: "Blok Kode",
    rowCodeBlockResult: "Blok dengan pewarnaan sintaks",
    rowCallout: "Kotak Sorotan",
    rowCalloutResult: "Kotak informasi berwarna",
    rowTable: "Tabel",
    rowTableSyntax: "| Kolom 1 | Kolom 2 |",
    rowTableResult: "Kisi data terstruktur",
    detailGfmTitle: "GitHub Flavored Markdown (GFM)",
    detailGfmBefore: "Mendukung tabel dengan perataan kolom (",
    detailGfmMid: "), daftar tugas, teks dicoret (",
    detailGfmAfter: "), dan ID slug otomatis untuk judul.",
    detailPrivateTitle: "100% Privat & Sisi Klien",
    detailPrivateBody:
      "Artikel, catatan, dan dokumentasi Anda tidak pernah keluar dari browser. Cocok untuk dokumentasi internal, catatan kredensial, dan draf offline.",
    detailExportTitle: "Ekspor Sekali Klik",
    detailExportBefore: "Unduh file ",
    detailExportMid: " bersih untuk repositori Anda atau file ",
    detailExportAfter: " mandiri yang siap dipublikasikan maupun dikirim lewat email.",
  },
} as const;

export function MarkdownWorkspace() {
  const { locale } = useI18n();
  const c = copyByLocale[locale];
  const [input, setInput] = useState(sampleMarkdown);
  const [filename, setFilename] = useState("document");
  const [isExportingPdf, setIsExportingPdf] = useState(false);
  const [tab, setTab] = useState<"editor" | "preview">("editor");
  const [wrap, setWrap] = useState(true);
  const [viewMode, setViewMode] = useState<"split" | "editor" | "preview">("split");
  const [copiedMd, setCopiedMd] = useState(false);
  const [copiedHtml, setCopiedHtml] = useState(false);
  const [downloadMenuOpen, setDownloadMenuOpen] = useState(false);
  const [notice, setNotice] = useState("");

  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const lineNumbersRef = useRef<HTMLDivElement>(null);
  const uploadInputRef = useRef<HTMLInputElement>(null);
  const downloadMenuRef = useRef<HTMLDivElement>(null);

  // Close menus on outside click or Escape
  useEffect(() => {
    if (!downloadMenuOpen) return;
    const handleClick = (e: MouseEvent) => {
      if (downloadMenuOpen && !downloadMenuRef.current?.contains(e.target as Node)) {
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

  // Memoize rendered HTML and text stats
  const html = useMemo(() => renderMarkdownToHtml(input), [input]);
  const stats = useMemo(() => calculateMarkdownStats(input), [input]);

  const setNoticeWithTimeout = (msg: string) => {
    setNotice(msg);
    setTimeout(() => {
      setNotice("");
    }, 3500);
  };

  const handleScroll = (e: React.UIEvent<HTMLTextAreaElement>) => {
    if (lineNumbersRef.current) {
      lineNumbersRef.current.scrollTop = e.currentTarget.scrollTop;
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

    // Restore focus and selection
    setTimeout(() => {
      el.focus();
      const cursorStart = start + prefix.length;
      const cursorEnd = cursorStart + content.length;
      el.setSelectionRange(cursorStart, cursorEnd);
    }, 10);
  };

  const handleCopyMarkdown = async () => {
    try {
      await navigator.clipboard.writeText(input);
      trackToolUsed("markdown-editor");
      setCopiedMd(true);
      setNoticeWithTimeout(c.notices.copiedMd);
      setTimeout(() => setCopiedMd(false), 2000);
    } catch {
      setNoticeWithTimeout(c.notices.copyMdFailed);
    }
  };

  const handleCopyHtml = async () => {
    try {
      await navigator.clipboard.writeText(html);
      trackToolUsed("markdown-editor");
      setCopiedHtml(true);
      setNoticeWithTimeout(c.notices.copiedHtml);
      setTimeout(() => setCopiedHtml(false), 2000);
    } catch {
      setNoticeWithTimeout(c.notices.copyHtmlFailed);
    }
  };

  const handleDownloadMd = () => {
    const cleanName = sanitizeMarkdownFilename(filename);
    const blob = new Blob([input], { type: "text/markdown;charset=utf-8" });
    downloadBlob(blob, `${cleanName}.md`);
    setNoticeWithTimeout(c.notices.downloadedFile(`${cleanName}.md`));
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
    body { font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif; line-height: 1.7; max-width: 800px; margin: 40px auto; padding: 0 20px; color: #191a15; background: #ffffff; }
    h1, h2, h3 { border-bottom: 1px solid #bcbcbc; padding-bottom: 6px; }
    pre { background: #eea6f2; padding: 16px; border-radius: 8px; border: 1px solid #bcbcbc; overflow-x: auto; }
    code { font-family: ui-monospace, monospace; font-size: 13px; }
    blockquote { border-left: 3px solid #191a15; margin: 16px 0; padding: 8px 16px; background: #26d88d; }
    table { width: 100%; border-collapse: collapse; margin: 16px 0; }
    th, td { border: 1px solid #bcbcbc; padding: 8px 12px; text-align: left; }
    th { background: #26d88d; }
  </style>
</head>
<body>
${html}
</body>
</html>`;
    const blob = new Blob([fullHtml], { type: "text/html;charset=utf-8" });
    downloadBlob(blob, `${cleanName}.html`);
    setNoticeWithTimeout(c.notices.downloadedFile(`${cleanName}.html`));
  };

  const handleDownloadPdf = async () => {
    try {
      setIsExportingPdf(true);
      setNoticeWithTimeout(c.notices.generatingPdf);
      await exportMarkdownToPdf(html, filename);
      const cleanName = sanitizeMarkdownFilename(filename);
      setNoticeWithTimeout(c.notices.downloadedFile(`${cleanName}.pdf`));
    } catch (err) {
      console.error("PDF generation failed:", err);
      setNoticeWithTimeout(c.notices.pdfFailed);
    } finally {
      setIsExportingPdf(false);
    }
  };

  const handleUploadFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 2 * 1024 * 1024) {
      setNoticeWithTimeout(c.notices.fileTooLarge);
      if (uploadInputRef.current) uploadInputRef.current.value = "";
      return;
    }
    try {
      const text = await file.text();
      setInput(text);
      const baseName = file.name.replace(/\.[^/.]+$/, "");
      if (baseName) {
        setFilename(baseName);
      }
      setNoticeWithTimeout(c.notices.loadedFile(file.name, file.size));
    } catch {
      setNoticeWithTimeout(c.notices.readFailed);
    } finally {
      if (uploadInputRef.current) uploadInputRef.current.value = "";
    }
  };

  const handleClear = () => {
    setInput("");
    setNoticeWithTimeout(c.notices.cleared);
    textareaRef.current?.focus();
  };

  const lineCount = input.split("\n").length;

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
      <ToolHeader toolSlug="markdown-editor" title={c.toolTitle} icon={<NotebookPen size={24} />} />

      {/* Top Action Toolbar */}
      <div className="workspace-toolbar">
        {/* Stats bar on the left */}
        <div className="markdown-stats-bar">
          <span className="stat-item">
            <strong>{stats.words.toLocaleString()}</strong> {c.words}
          </span>
          <span className="stat-item">
            <strong>{stats.characters.toLocaleString()}</strong> {c.chars}
          </span>
          <span className="stat-item">
            <Clock size={13} />
            <strong>~{stats.readingTimeMinutes}</strong> {c.minRead}
          </span>
        </div>

        {/* Filename input & Download dropdown on the right */}
        <div className="toolbar-group markdown-export-group">
          <div className="markdown-filename-wrapper">
            <input
              type="text"
              className="markdown-filename-input"
              value={filename}
              onChange={(e) => setFilename(e.target.value)}
              placeholder={c.filenamePlaceholder}
              title={c.filenameTitle}
              aria-label={c.filenameAria}
              spellCheck={false}
            />
          </div>

          <div className="action-dropdown-wrapper" ref={downloadMenuRef}>
            <ActionButton
              variant="primary"
              onClick={() => {
                setDownloadMenuOpen(!downloadMenuOpen);
              }}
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
                  className="action-dropdown-item"
                  onClick={() => {
                    handleDownloadPdf();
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
        </div>
      </div>

      <MarkdownFormatToolbar
        insertSnippet={insertSnippet}
        onUpload={() => uploadInputRef.current?.click()}
        onClear={handleClear}
      />

      {/* Mobile Tab Switcher */}
      <div className="mobile-editor-tabs">
        <button aria-pressed={tab === "editor"} onClick={() => setTab("editor")}>
          {c.tabEditor}
        </button>
        <button aria-pressed={tab === "preview"} onClick={() => setTab("preview")}>
          {c.tabPreview}
        </button>
      </div>

      {/* Split View Editor & Preview */}
      <div className={`editor-layout markdown-editor-layout view-${viewMode}`}>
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
                title={
                  viewMode === "editor" ? c.exitFullEditor : c.fullEditorMode
                }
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
                onClick={() => setViewMode(viewMode === "preview" ? "split" : "preview")}
                title={
                  viewMode === "preview" ? c.exitFullPreview : c.fullPreviewMode
                }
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

          <div className="markdown-preview" dangerouslySetInnerHTML={{ __html: html }} />

          <div className="editor-footer">
            <span>{c.readingTime(stats.readingTimeMinutes)}</span>
            <span>{c.html5Compat}</span>
          </div>
        </section>
      </div>

      {/* Feedback banner */}
      {notice && (
        <div className="feedback success">
          <Info size={15} />
          <span>{notice}</span>
        </div>
      )}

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
    </div>
  );
}
