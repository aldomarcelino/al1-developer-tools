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

export function MarkdownWorkspace() {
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
      setNoticeWithTimeout("Markdown source copied to clipboard.");
      setTimeout(() => setCopiedMd(false), 2000);
    } catch {
      setNoticeWithTimeout("Failed to copy markdown.");
    }
  };

  const handleCopyHtml = async () => {
    try {
      await navigator.clipboard.writeText(html);
      trackToolUsed("markdown-editor");
      setCopiedHtml(true);
      setNoticeWithTimeout("Rendered HTML copied to clipboard.");
      setTimeout(() => setCopiedHtml(false), 2000);
    } catch {
      setNoticeWithTimeout("Failed to copy HTML.");
    }
  };

  const handleDownloadMd = () => {
    const cleanName = sanitizeMarkdownFilename(filename);
    const blob = new Blob([input], { type: "text/markdown;charset=utf-8" });
    downloadBlob(blob, `${cleanName}.md`);
    setNoticeWithTimeout(`Downloaded ${cleanName}.md`);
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
    body { font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif; line-height: 1.7; max-width: 800px; margin: 40px auto; padding: 0 20px; color: #232527; background: #fff; }
    h1, h2, h3 { border-bottom: 1px solid #e5e8e9; padding-bottom: 6px; }
    pre { background: #f7f8fa; padding: 16px; border-radius: 8px; border: 1px solid #e5e8e9; overflow-x: auto; }
    code { font-family: ui-monospace, monospace; font-size: 13px; }
    blockquote { border-left: 3px solid #0e363c; margin: 16px 0; padding: 8px 16px; background: #eef3f2; }
    table { width: 100%; border-collapse: collapse; margin: 16px 0; }
    th, td { border: 1px solid #e5e8e9; padding: 8px 12px; text-align: left; }
    th { background: #eef3f2; }
  </style>
</head>
<body>
${html}
</body>
</html>`;
    const blob = new Blob([fullHtml], { type: "text/html;charset=utf-8" });
    downloadBlob(blob, `${cleanName}.html`);
    setNoticeWithTimeout(`Downloaded ${cleanName}.html`);
  };

  const handleDownloadPdf = async () => {
    try {
      setIsExportingPdf(true);
      setNoticeWithTimeout("Generating PDF document...");
      await exportMarkdownToPdf(html, filename);
      const cleanName = sanitizeMarkdownFilename(filename);
      setNoticeWithTimeout(`Downloaded ${cleanName}.pdf`);
    } catch (err) {
      console.error("PDF generation failed:", err);
      setNoticeWithTimeout("Failed to generate PDF. Please try again.");
    } finally {
      setIsExportingPdf(false);
    }
  };

  const handleUploadFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 2 * 1024 * 1024) {
      setNoticeWithTimeout("Please choose a file smaller than 2 MB.");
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
      setNoticeWithTimeout(`Loaded "${file.name}" (${file.size} bytes).`);
    } catch {
      setNoticeWithTimeout("Failed to read file.");
    } finally {
      if (uploadInputRef.current) uploadInputRef.current.value = "";
    }
  };

  const handleClear = () => {
    setInput("");
    setNoticeWithTimeout("Editor cleared.");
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
      <ToolHeader toolSlug="markdown-editor" title="Markdown Editor & Preview" icon={<NotebookPen size={24} />} />

      {/* Top Action Toolbar */}
      <div className="workspace-toolbar">
        {/* Stats bar on the left */}
        <div className="markdown-stats-bar">
          <span className="stat-item">
            <strong>{stats.words.toLocaleString()}</strong> words
          </span>
          <span className="stat-item">
            <strong>{stats.characters.toLocaleString()}</strong> chars
          </span>
          <span className="stat-item">
            <Clock size={13} />
            <strong>~{stats.readingTimeMinutes}</strong> min read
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
              placeholder="document"
              title="Custom file name"
              aria-label="Export file name"
              spellCheck={false}
            />
          </div>

          <div className="action-dropdown-wrapper" ref={downloadMenuRef}>
            <ActionButton
              variant="primary"
              onClick={() => {
                setDownloadMenuOpen(!downloadMenuOpen);
              }}
              title="Download Markdown, HTML, or PDF"
              aria-expanded={downloadMenuOpen}
              aria-haspopup="menu"
              loading={isExportingPdf}
            >
              <Download size={14} />
              Download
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
                  <span>Download Markdown (.md)</span>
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
                  <span>Download HTML (.html)</span>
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
                  <span>Download PDF (.pdf)</span>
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
          Editor
        </button>
        <button aria-pressed={tab === "preview"} onClick={() => setTab("preview")}>
          Preview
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
              Markdown Source <small>.md</small>
            </span>
            <div className="editor-actions">
              <ActionButton
                variant="ghost"
                size="sm"
                iconOnly
                active={wrap}
                aria-pressed={wrap}
                onClick={() => setWrap(!wrap)}
                title={wrap ? "Disable text wrap" : "Enable text wrap"}
                aria-label="Toggle text wrap"
              >
                <WrapText size={14} />
              </ActionButton>
              <ActionButton
                variant="ghost"
                size="sm"
                iconOnly
                success={copiedMd}
                onClick={handleCopyMarkdown}
                title="Copy Markdown"
                aria-label="Copy Markdown"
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
                  viewMode === "editor"
                    ? "Exit full editor (Split view)"
                    : "Full editor mode"
                }
                aria-label="Toggle full editor mode"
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
              placeholder="Type or paste markdown content here..."
              spellCheck={false}
              style={{ whiteSpace: wrap ? "pre-wrap" : "pre" }}
              aria-label="Markdown input code"
            />
          </div>

          <div className="editor-footer">
            <span>
              {stats.lines} lines <i></i> {stats.words} words <i></i> {stats.characters}{" "}
              chars
            </span>
            <span>GFM Syntax</span>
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
              Live HTML Preview <span className="valid-tag">Rendered</span>
            </span>
            <div className="editor-actions">
              <ActionButton
                variant="ghost"
                size="sm"
                iconOnly
                success={copiedHtml}
                onClick={handleCopyHtml}
                title="Copy rendered HTML"
                aria-label="Copy rendered HTML"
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
                  viewMode === "preview"
                    ? "Exit full preview (Split view)"
                    : "Full preview mode"
                }
                aria-label="Toggle full preview mode"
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
            <span>Estimated reading time: ~{stats.readingTimeMinutes} min</span>
            <span>HTML5 Compatible</span>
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
          <h2>Master Markdown in Minutes</h2>
          <p>
            Markdown is a lightweight markup language that lets you format plain text into
            structured HTML documents. Everything is processed entirely inside your
            browser with zero latency.
          </p>

          <div
            tabIndex={0}
            role="region"
            aria-label="Markdown syntax cheatsheet"
            style={{ overflowX: "auto", maxWidth: "100%" }}
          >
            <table className="cheatsheet-table">
              <thead>
                <tr>
                  <th>Element</th>
                  <th>Syntax</th>
                  <th>Result</th>
                </tr>
              </thead>
              <tbody>
                <tr>
                  <td>Heading</td>
                  <td>
                    <code># Heading 1</code>
                  </td>
                  <td>Large document title</td>
                </tr>
                <tr>
                  <td>Bold & Italic</td>
                  <td>
                    <code>**bold** & *italic*</code>
                  </td>
                  <td>
                    <strong>bold</strong> & <em>italic</em>
                  </td>
                </tr>
                <tr>
                  <td>Checklist</td>
                  <td>
                    <code>- [x] done - [ ] todo</code>
                  </td>
                  <td>Interactive task boxes</td>
                </tr>
                <tr>
                  <td>Code Block</td>
                  <td>
                    <code>```ts ... ```</code>
                  </td>
                  <td>Syntax highlighted block</td>
                </tr>
                <tr>
                  <td>Callout Alert</td>
                  <td>
                    <code>&gt; [!TIP] ...</code>
                  </td>
                  <td>Colored highlight box</td>
                </tr>
                <tr>
                  <td>Table</td>
                  <td>
                    <code>| Col 1 | Col 2 |</code>
                  </td>
                  <td>Structured data grid</td>
                </tr>
              </tbody>
            </table>
          </div>
        </div>

        <div className="docs-details">
          <p>
            <BookOpen size={18} />
            <span>
              <strong>GitHub Flavored Markdown (GFM)</strong>
              Supports tables with column alignment (<code>:---</code>, <code>:---:</code>
              , <code>---:</code>), task lists, strikethrough (<code>~~text~~</code>), and
              auto-slug heading IDs.
            </span>
          </p>
          <p>
            <ShieldCheck size={18} />
            <span>
              <strong>100% Private & Client-Side</strong>
              Your articles, notes, and documentation never leave your browser. Perfect
              for private internal documentation, credentials notes, and offline drafting.
            </span>
          </p>
          <p>
            <FileDown size={18} />
            <span>
              <strong>One-Click Exporting</strong>
              Download clean <code>.md</code> files for your repositories or fully
              self-contained <code>.html</code> files ready for publishing or emailing.
            </span>
          </p>
        </div>
      </section>
    </div>
  );
}
