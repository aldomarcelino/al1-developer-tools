"use client";

import { useToolFile } from "@/hooks/use-tool-file";
import { trackToolUsed } from "@/lib/browser/analytics";

import { SqlOptions } from "./sql-options";
import { SqlHighlight } from "./sql-highlight";
import { ActionButton } from "@/components/ui/action-button";
import { useShortcutModifier } from "@/hooks/use-shortcut-modifier";

import { useEffect, useMemo, useRef, useState } from "react";
import {
  AlertCircle,
  Download,
  Check,
  Code2,
  Copy,
  Database,
  FileCode2,
  Info,
  Minimize2,
  Play,
  ShieldCheck,
  Trash2,
  Upload,
  WrapText,
} from "lucide-react";
import {
  formatSql,
  minifySql,
  sampleSqlQueries,
  SqlDialect,
  KeywordCase,
  IndentSize,
} from "@/features/sql-formatter/lib/sql";

import { ToolHeader } from "@/components/cummon/tool-header";
import { useI18n } from "@/lib/i18n/context";

export function SqlWorkspace() {
  const { t } = useI18n();
  const c = t.sqlFormatter.workspace;
  const modifier = useShortcutModifier();
  const [sqlInput, setSqlInput] = useState(sampleSqlQueries.analytics);
  const [dialect, setDialect] = useState<SqlDialect>("postgresql");
  const [keywordCase, setKeywordCase] = useState<KeywordCase>("upper");
  const [indent, setIndent] = useState<string>("2");
  const [notice, setNotice] = useState<string>(c.initialNotice);
  const [copied, setCopied] = useState(false);
  const [activeTab, setActiveTab] = useState<"input" | "output">("input");
  const [wrap, setWrap] = useState(true);
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    setMounted(true);
  }, []);

  const fileInputRef = useRef<HTMLInputElement>(null);
  const inputTextareaRef = useRef<HTMLTextAreaElement>(null);
  const inputLineNumbersRef = useRef<HTMLDivElement>(null);
  const outputPreRef = useRef<HTMLPreElement>(null);
  const outputLineNumbersRef = useRef<HTMLDivElement>(null);
  const noticeTimerRef = useRef<NodeJS.Timeout | null>(null);

  const setNoticeWithTimeout = (msg: string) => {
    if (noticeTimerRef.current) clearTimeout(noticeTimerRef.current);
    setNotice(msg);
    noticeTimerRef.current = setTimeout(() => {
      setNotice("");
    }, 3500);
  };

  const parsedIndent: IndentSize =
    indent === "tab" ? "tab" : Number(indent) === 4 ? 4 : 2;

  // Real-time formatting
  const result = useMemo(() => {
    return formatSql(sqlInput, {
      dialect,
      keywordCase,
      indent: parsedIndent,
    });
  }, [sqlInput, dialect, keywordCase, parsedIndent]);

  // Synchronize scroll on input textarea
  const handleInputScroll = (e: React.UIEvent<HTMLTextAreaElement>) => {
    if (inputLineNumbersRef.current) {
      inputLineNumbersRef.current.scrollTop = e.currentTarget.scrollTop;
    }
  };

  // Synchronize scroll on output pre
  const handleOutputScroll = (e: React.UIEvent<HTMLPreElement>) => {
    if (outputLineNumbersRef.current) {
      outputLineNumbersRef.current.scrollTop = e.currentTarget.scrollTop;
    }
  };

  // Keyboard shortcut ⌘Enter / CtrlEnter
  useEffect(() => {
    const handler = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key === "Enter") {
        e.preventDefault();
        setNoticeWithTimeout(c.formattedNotice);
        trackToolUsed("sql-formatter");
        setActiveTab("output");
      }
    };
    window.addEventListener("keydown", handler);
    return () => window.removeEventListener("keydown", handler);
  }, [c.formattedNotice]);

  const handleMinify = () => {
    const min = minifySql(sqlInput);
    if (min.success) {
      setSqlInput(min.code);
      trackToolUsed("sql-formatter");
      setNoticeWithTimeout(c.minifiedNotice);
    }
  };

  const handleCopy = async () => {
    const textToCopy = result.code || sqlInput;
    if (!textToCopy) return;
    try {
      await navigator.clipboard.writeText(textToCopy);
      trackToolUsed("sql-formatter");
      setCopied(true);
      setNoticeWithTimeout(c.copiedNotice);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      setNoticeWithTimeout(c.copyError);
    }
  };

  const handleClear = () => {
    setSqlInput("");
    setNoticeWithTimeout(c.clearedNotice);
    if (inputTextareaRef.current) {
      inputTextareaRef.current.focus();
    }
  };

  const handleDownload = () => {
    const content = result.code || sqlInput;
    if (!content) return;
    const blob = new Blob([content], { type: "application/sql;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `query-${Date.now()}.sql`;
    a.click();
    URL.revokeObjectURL(url);
    setNoticeWithTimeout(c.downloadedNotice.replace("{name}", a.download));
  };

  const loadFile = async (file: File) => {
    if (file.size > 2 * 1024 * 1024) {
      setNoticeWithTimeout(c.fileTooLarge);
      return;
    }
    try {
      const text = await file.text();
      setSqlInput(text);
      setNoticeWithTimeout(c.loadedFile.replace("{name}", file.name));
    } catch {
      setNoticeWithTimeout(c.readError);
    }
  };
  useToolFile("sql-formatter", (file) => void loadFile(file));

  function handleFileUpload(event: React.ChangeEvent<HTMLInputElement>) {
    const file = event.currentTarget.files?.[0];
    event.currentTarget.value = "";
    if (file) void loadFile(file);
  }

  const inputLineCount = sqlInput ? sqlInput.split("\n").length : 0;
  const outputLineCount = result.code ? result.code.split("\n").length : 0;

  return (
    <div className="workspace-page page-width">
      <input
        ref={fileInputRef}
        type="file"
        accept=".sql,.txt"
        style={{ display: "none" }}
        onChange={handleFileUpload}
      />

      {/* Tool Header */}
      <ToolHeader toolSlug="sql-formatter" title="SQL Formatter" icon={<Database size={24} />} />

      {/* Workspace Toolbar */}
      <div className="workspace-toolbar">
        <div className="toolbar-group">
          <ActionButton
            type="button"
            variant="primary"
            onClick={() => {
              setNoticeWithTimeout(c.formattedNotice);
              trackToolUsed("sql-formatter");
              setActiveTab("output");
            }}
            title={c.formatTitle}
          >
            <Play size={14} />
            <span>{c.formatBtn}</span>
            <kbd>{modifier} ↵</kbd>
          </ActionButton>

          <ActionButton
            type="button"
            variant="secondary"
            onClick={handleMinify}
            title={c.minifyTitle}
          >
            <Minimize2 size={14} />
            <span>{c.minifyBtn}</span>
          </ActionButton>
        </div>

        <SqlOptions
          dialect={dialect}
          keywordCase={keywordCase}
          indent={indent}
          setDialect={setDialect}
          setKeywordCase={setKeywordCase}
          setIndent={setIndent}
        />
      </div>

      {/* Quick Sample Queries Bar */}
      <div className="sample-bar">
        <span className="sample-bar-label">
          <FileCode2 size={13} />
          {c.presetsLabel}
        </span>
        <button
          type="button"
          className="sample-pill"
          onClick={() => {
            setSqlInput(sampleSqlQueries.analytics);
            setNoticeWithTimeout(c.loadedCte);
          }}
        >
          {c.ctePreset}
        </button>
        <button
          type="button"
          className="sample-pill"
          onClick={() => {
            setSqlInput(sampleSqlQueries.schema);
            setNoticeWithTimeout(c.loadedSchema);
          }}
        >
          {c.schemaPreset}
        </button>
        <button
          type="button"
          className="sample-pill"
          onClick={() => {
            setSqlInput(sampleSqlQueries.crud);
            setNoticeWithTimeout(c.loadedCrud);
          }}
        >
          {c.crudPreset}
        </button>
      </div>

      {/* Mobile Workspace Tabs (Desktop hides via CSS) */}
      <div className="mobile-editor-tabs">
        <button
          type="button"
          aria-pressed={activeTab === "input"}
          onClick={() => setActiveTab("input")}
        >
          {c.rawTab.replace("{n}", String(inputLineCount))}
        </button>
        <button
          type="button"
          aria-pressed={activeTab === "output"}
          onClick={() => setActiveTab("output")}
        >
          {c.formattedTab.replace("{n}", String(outputLineCount))}
        </button>
      </div>

      {/* Dual Editor Panes */}
      <div className="editor-layout" style={{ minHeight: "560px", height: "640px" }}>
        {/* Left Pane: SQL Input */}
        <section
          className={`editor-pane ${activeTab === "input" ? "mobile-active" : ""}`}
        >
          <div className="editor-header">
            <span>
              <span className="pane-dot" />
              {c.rawHeader}
            </span>
            <div>
              <ActionButton
                type="button"
                variant="ghost"
                size="sm"
                iconOnly
                onClick={() => fileInputRef.current?.click()}
                title={c.uploadTitle}
                aria-label={c.uploadTitle}
              >
                <Upload size={16} />
              </ActionButton>
              <ActionButton
                type="button"
                variant="danger"
                size="sm"
                iconOnly
                onClick={handleClear}
                title={c.clearTitle}
                aria-label={c.clearTitle}
              >
                <Trash2 size={16} />
              </ActionButton>
            </div>
          </div>

          <div className="editor-body" style={{ height: "100%", flex: 1 }}>
            <div
              className="line-numbers"
              ref={inputLineNumbersRef}
              aria-hidden="true"
              onWheel={(e) => {
                if (inputTextareaRef.current) {
                  inputTextareaRef.current.scrollTop += e.deltaY;
                }
              }}
            >
              {Array.from({ length: Math.max(1, inputLineCount) }).map((_, i) => (
                <span key={i}>{i + 1}</span>
              ))}
            </div>
            <textarea
              ref={inputTextareaRef}
              onScroll={handleInputScroll}
              value={sqlInput}
              onChange={(event) => {
                setSqlInput(event.target.value);
                if (event.target.value) trackToolUsed("sql-formatter");
              }}
              placeholder={c.sqlPlaceholder}
              spellCheck={false}
              autoComplete="off"
              aria-label={c.sqlAria}
            />
          </div>

          <div className="editor-footer">
            <span>
              {c.charsCount.replace("{n}", String(sqlInput.length))} <i />{" "}
              {c.linesCount.replace("{n}", String(inputLineCount))}
            </span>
            <span>UTF-8 · SQL</span>
          </div>
        </section>

        {/* Right Pane: Formatted SQL Output */}
        <section
          className={`editor-pane output-pane ${activeTab === "output" ? "mobile-active" : ""}`}
        >
          <div className="editor-header">
            <span>
              <span className={`pane-dot ${result.code ? "green" : ""}`} />
              {c.formattedHeader}{" "}
              {result.code && (
                <small className="valid-tag">{dialect.toUpperCase()}</small>
              )}
            </span>
            <div>
              <ActionButton
                type="button"
                variant="ghost"
                size="sm"
                iconOnly
                onClick={() => setWrap(!wrap)}
                title={c.wrapTitle}
                aria-label={c.wrapTitle}
                aria-pressed={wrap}
              >
                <WrapText size={16} />
              </ActionButton>
              <ActionButton
                type="button"
                variant="ghost"
                size="sm"
                iconOnly
                onClick={handleDownload}
                disabled={!result.code}
                title={c.downloadTitle}
                aria-label={c.downloadAria}
              >
                <Download size={16} />
              </ActionButton>
              <ActionButton
                type="button"
                variant="ghost"
                size="sm"
                success={copied}
                onClick={handleCopy}
                disabled={!result.code}
                title={c.copyTitle}
                iconOnly
              >
                {copied ? <Check size={14} /> : <Copy size={14} />}
              </ActionButton>
            </div>
          </div>

          <div className="editor-body" style={{ height: "100%", flex: 1 }}>
            {result.code ? (
              <>
                <div
                  className="line-numbers"
                  ref={outputLineNumbersRef}
                  aria-hidden="true"
                  onWheel={(e) => {
                    if (outputPreRef.current) {
                      outputPreRef.current.scrollTop += e.deltaY;
                    }
                  }}
                >
                  {Array.from({ length: Math.max(1, outputLineCount) }).map((_, i) => (
                    <span key={i}>{i + 1}</span>
                  ))}
                </div>
                <pre
                  ref={outputPreRef}
                  onScroll={handleOutputScroll}
                  className={wrap ? "wrap" : ""}
                  tabIndex={0}
                  aria-label={c.outputAria}
                >
                  <SqlHighlight sql={result.code} />
                </pre>
              </>
            ) : (
              <div className="output-empty">
                <Database size={32} />
                <h3>{c.emptyTitle}</h3>
                <p>{c.emptyDesc}</p>
              </div>
            )}
          </div>

          <div className="editor-footer">
            <span>
              {c.charsCount.replace("{n}", String(result.code.length))} <i />{" "}
              {c.linesCount.replace("{n}", String(outputLineCount))}{" "}
              <i />{" "}
              {(result.queryCount === 1
                ? c.queriesStatSingular
                : c.queriesStatPlural
              ).replace("{n}", String(result.queryCount))}
            </span>
            <span suppressHydrationWarning>
              {mounted ? `${result.executionTimeMs}ms` : "< 1ms"} <i /> {c.clientSide}
            </span>
          </div>
        </section>
      </div>

      {/* Notice Feedback Banner */}
      {notice && (
        <div className="feedback success">
          <Info size={15} />
          <span>{notice}</span>
        </div>
      )}

      {/* Error Alert */}
      {!result.success && result.error && (
        <div className="feedback-card error" role="alert">
          <div className="error-banner-main">
            <span className="error-icon-chip">
              <AlertCircle size={16} />
            </span>
            <div className="error-banner-text">
              <div className="error-banner-header">
                <strong>{c.syntaxNotice}</strong>
              </div>
              <p className="error-tip-text">{result.error}</p>
            </div>
          </div>
        </div>
      )}

      {/* Structured Documentation Section */}
      <section className="workspace-docs">
        <div>
          <h2>{c.docsTitle}</h2>
          <p>{c.docsDesc}</p>
        </div>

        <div className="docs-details">
          <p>
            <Database size={18} />
            <span>
              <strong>{c.dialectTitle}</strong>
              {c.dialectDesc}
            </span>
          </p>
          <p>
            <Code2 size={18} />
            <span>
              <strong>{c.cteTitle}</strong>
              {c.cteDesc}
            </span>
          </p>
          <p>
            <ShieldCheck size={18} />
            <span>
              <strong>{c.privacyTitle}</strong>
              {c.privacyDesc}
            </span>
          </p>
        </div>
      </section>
    </div>
  );
}
