"use client";

import { trackToolUsed } from "@/lib/browser/analytics";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  Check,
  ChevronDown,
  ChevronUp,
  CodeXml,
  Copy,
  Download,
  Info,
  Maximize2,
  Minimize2,
  Play,
  RotateCcw,
  Terminal,
  Trash2,
  WrapText,
  Zap,
} from "lucide-react";
import { ActionButton } from "@/components/ui/action-button";
import { ToolHeader } from "@/components/cummon/tool-header";
import { downloadBlob } from "@/lib/browser/download";
import { useDebouncedValue } from "@/hooks/use-debounced-value";
import { tokenizeCode } from "@/features/code-to-image/lib/code-highlighter";
import type { SupportedLanguage } from "@/features/code-to-image/lib/code-to-image-types";
import { parseStringifiedHtml } from "../lib/parse-stringified-html";
import styles from "../styles.module.css";

const sampleHtml = `<div class="card">
  <h1>Hello, Playground! 👋</h1>
  <p>Edit the HTML, CSS, and JS tabs to see live changes.</p>
  <button id="counter-btn">Clicked: 0</button>
</div>`;

const sampleCss = `.card {
  max-width: 420px;
  margin: 40px auto;
  padding: 32px;
  border-radius: 16px;
  background: linear-gradient(135deg, #667eea 0%, #764ba2 100%);
  color: #fff;
  font-family: system-ui, -apple-system, sans-serif;
  text-align: center;
  box-shadow: 0 20px 60px rgba(0, 0, 0, 0.3);
}

h1 { margin: 0 0 8px; font-size: 28px; }
p  { margin: 0 0 20px; opacity: 0.9; }

button {
  padding: 10px 24px;
  border: 2px solid #fff;
  border-radius: 999px;
  background: transparent;
  color: #fff;
  font-size: 15px;
  font-weight: 600;
  cursor: pointer;
  transition: all 0.2s;
}
button:hover {
  background: #fff;
  color: #764ba2;
}`;

const sampleJs = `let count = 0;
const btn = document.getElementById('counter-btn');
btn.addEventListener('click', () => {
  count++;
  btn.textContent = 'Clicked: ' + count;
  console.log('Button clicked', count, 'times');
});
console.log('🚀 Playground loaded');`;

type EditorTab = "html" | "css" | "js";
type ConsoleEntry = { type: "log" | "warn" | "error" | "info"; args: string };

const EDITOR_TABS: readonly {
  id: EditorTab;
  filename: string;
  badge: string;
  language: SupportedLanguage;
}[] = [
  { id: "html", filename: "index.html", badge: "HTML", language: "html" },
  { id: "css", filename: "styles.css", badge: "CSS", language: "css" },
  { id: "js", filename: "script.js", badge: "JS", language: "javascript" },
];

function buildSrcdoc(html: string, css: string, js: string): string {
  // Inject a script that overrides console methods, listens for re-renders, and posts messages to the parent.
  const consoleHook = `<script>
(function(){
  window.addEventListener("message", function (e) {
    if (e.data && typeof e.data.__playground_render === "string") {
      document.open();
      document.write(e.data.__playground_render);
      document.close();
    }
  });
  var _post = function(type, args){
    try { parent.postMessage({__playground_console:true,type:type,args:Array.prototype.slice.call(args).map(function(a){try{return typeof a==='object'?JSON.stringify(a,null,2):String(a)}catch(e){return String(a)}}).join(' ')},'*'); } catch(e){}
  };
  ['log','warn','error','info'].forEach(function(m){
    var orig=console[m];
    console[m]=function(){orig.apply(console,arguments);_post(m,arguments)};
  });
  window.onerror=function(msg,src,line,col,err){
    console.error(msg+(line?' (line '+line+')':''));
  };
})();
<\/script>`;

  return `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width, initial-scale=1.0">
<style>${css}</style>
</head>
<body>
${html}
${consoleHook}
<script>${js}<\/script>
</body>
</html>`;
}

export function HtmlPlaygroundWorkspace() {
  const [htmlCode, setHtmlCode] = useState(sampleHtml);
  const [cssCode, setCssCode] = useState(sampleCss);
  const [jsCode, setJsCode] = useState(sampleJs);
  const [activeTab, setActiveTab] = useState<EditorTab>("html");
  const [mobilePane, setMobilePane] = useState<"editor" | "preview">("editor");
  const [autoRun, setAutoRun] = useState(true);
  const [consoleOpen, setConsoleOpen] = useState(false);
  const [consoleLogs, setConsoleLogs] = useState<ConsoleEntry[]>([]);
  const [copiedHtml, setCopiedHtml] = useState(false);
  const [notice, setNotice] = useState("");
  const [wrap, setWrap] = useState(true);
  const [previewFull, setPreviewFull] = useState(false);
  const [runKey, setRunKey] = useState(0);

  const iframeRef = useRef<HTMLIFrameElement>(null);
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const highlightPreRef = useRef<HTMLPreElement>(null);
  const lineNumbersRef = useRef<HTMLDivElement>(null);

  const debouncedHtml = useDebouncedValue(htmlCode, 600);
  const debouncedCss = useDebouncedValue(cssCode, 600);
  const debouncedJs = useDebouncedValue(jsCode, 600);

  // Build the HTML document for the preview iframe
  const srcdoc = useMemo(
    () => (autoRun ? buildSrcdoc(debouncedHtml, debouncedCss, debouncedJs) : ""),
    [autoRun, debouncedHtml, debouncedCss, debouncedJs]
  );

  const activeDocRef = useRef(buildSrcdoc(sampleHtml, sampleCss, sampleJs));
  const renderedKeyRef = useRef(-1);

  const postToSandbox = useCallback((doc: string, key: number) => {
    if (renderedKeyRef.current === key) return;
    renderedKeyRef.current = key;
    iframeRef.current?.contentWindow?.postMessage({ __playground_render: doc }, "*");
  }, []);

  // Listen for sandbox ready and console messages from the iframe
  useEffect(() => {
    const handler = (e: MessageEvent) => {
      if (e.data?.__playground_ready) {
        if (activeDocRef.current) {
          postToSandbox(activeDocRef.current, runKey);
        }
      } else if (e.data?.__playground_console) {
        setConsoleLogs((prev) => [
          ...prev.slice(-199), // keep max 200 entries
          { type: e.data.type, args: e.data.args },
        ]);
      }
    };
    window.addEventListener("message", handler);
    return () => window.removeEventListener("message", handler);
  }, [postToSandbox, runKey]);

  // Remount the sandboxed iframe whenever auto-run produces a new document so
  // each execution gets a clean JS global lexical scope (no redeclared let/const).
  const isFirstAutoRun = useRef(true);
  useEffect(() => {
    if (!srcdoc) return;
    activeDocRef.current = srcdoc;
    if (isFirstAutoRun.current) {
      isFirstAutoRun.current = false;
      return;
    }
    setConsoleLogs([]);
    setRunKey((k) => k + 1);
  }, [srcdoc]);

  const setNoticeWithTimeout = (msg: string) => {
    setNotice(msg);
    setTimeout(() => setNotice(""), 3500);
  };

  const handleRun = useCallback(() => {
    setConsoleLogs([]);
    activeDocRef.current = buildSrcdoc(htmlCode, cssCode, jsCode);
    setRunKey((k) => k + 1);
  }, [htmlCode, cssCode, jsCode]);

  const handleReset = () => {
    setHtmlCode(sampleHtml);
    setCssCode(sampleCss);
    setJsCode(sampleJs);
    setConsoleLogs([]);
    setNoticeWithTimeout("Reset to sample code.");
  };

  const handleClearConsole = () => setConsoleLogs([]);

  const handleCopyAll = async () => {
    const full = buildSrcdoc(htmlCode, cssCode, jsCode);
    try {
      await navigator.clipboard.writeText(full);
      setCopiedHtml(true);
      setNoticeWithTimeout("Full HTML copied to clipboard.");
      setTimeout(() => setCopiedHtml(false), 2000);
    } catch {
      setNoticeWithTimeout("Failed to copy.");
    }
  };

  const handleDownload = () => {
    const full = buildSrcdoc(htmlCode, cssCode, jsCode);
    const blob = new Blob([full], { type: "text/html;charset=utf-8" });
    downloadBlob(blob, "playground.html");
    trackToolUsed("html-playground");
    setNoticeWithTimeout("Downloaded playground.html");
  };

  const currentTabMeta = EDITOR_TABS.find((t) => t.id === activeTab)!;
  const activeCode =
    activeTab === "html" ? htmlCode : activeTab === "css" ? cssCode : jsCode;

  const setActiveCode = (value: string) => {
    if (value) trackToolUsed("html-playground");
    if (activeTab === "html") setHtmlCode(value);
    else if (activeTab === "css") setCssCode(value);
    else setJsCode(value);
  };

  const tokenLines = useMemo(() => {
    const rawLines = tokenizeCode(activeCode, currentTabMeta.language);
    // Merge adjacent tokens of the same type so multi-unit characters (e.g. emoji surrogate pairs) stay intact.
    return rawLines.map((lineTokens) => {
      const merged: typeof lineTokens = [];
      for (const tok of lineTokens) {
        const last = merged[merged.length - 1];
        if (last && last.type === tok.type) {
          last.value += tok.value;
        } else {
          merged.push({ ...tok });
        }
      }
      return merged;
    });
  }, [activeCode, currentTabMeta.language]);

  const lineCount = tokenLines.length;

  const handleEditorScroll = (e: React.UIEvent<HTMLTextAreaElement>) => {
    const { scrollTop, scrollLeft } = e.currentTarget;
    if (lineNumbersRef.current) {
      lineNumbersRef.current.scrollTop = scrollTop;
    }
    if (highlightPreRef.current) {
      highlightPreRef.current.scrollTop = scrollTop;
      highlightPreRef.current.scrollLeft = scrollLeft;
    }
  };

  const handleEditorKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === "Tab") {
      e.preventDefault();
      const el = e.currentTarget;
      const start = el.selectionStart;
      const end = el.selectionEnd;
      const updated = activeCode.slice(0, start) + "  " + activeCode.slice(end);
      setActiveCode(updated);
      requestAnimationFrame(() => {
        el.selectionStart = el.selectionEnd = start + 2;
      });
    }
  };

  const handleEditorPaste = (e: React.ClipboardEvent<HTMLTextAreaElement>) => {
    if (activeTab !== "html") return;
    const pasted = e.clipboardData.getData("text");
    const parsed = parseStringifiedHtml(pasted);
    if (parsed === null) return;

    e.preventDefault();
    const el = e.currentTarget;
    const start = el.selectionStart;
    const end = el.selectionEnd;
    const updated = activeCode.slice(0, start) + parsed + activeCode.slice(end);
    setHtmlCode(updated);
    setNoticeWithTimeout("Parsed stringified HTML on paste.");
    requestAnimationFrame(() => {
      const nextPos = start + parsed.length;
      el.selectionStart = el.selectionEnd = nextPos;
    });
  };

  const handleSelectTab = (tabId: EditorTab) => {
    setActiveTab(tabId);
    setMobilePane("editor");
    requestAnimationFrame(() => {
      if (textareaRef.current) {
        textareaRef.current.scrollTop = 0;
        textareaRef.current.scrollLeft = 0;
      }
      if (highlightPreRef.current) {
        highlightPreRef.current.scrollTop = 0;
        highlightPreRef.current.scrollLeft = 0;
      }
      if (lineNumbersRef.current) {
        lineNumbersRef.current.scrollTop = 0;
      }
    });
  };

  return (
    <div className={`workspace-page page-width ${styles.scope}`}>
      <ToolHeader toolSlug="html-playground" title="HTML Playground" icon={<CodeXml size={24} />} />

      {/* Toolbar */}
      <div className="workspace-toolbar">
        <div className="toolbar-group">
          <ActionButton
            variant="primary"
            className="playground-run-btn"
            onClick={handleRun}
            title="Run code (manual)"
          >
            <Play size={14} /> Run
          </ActionButton>
          <ActionButton
            variant="ghost"
            size="sm"
            className="playground-toolbar-btn"
            active={autoRun}
            aria-pressed={autoRun}
            onClick={() => setAutoRun(!autoRun)}
            title={autoRun ? "Auto-run is on" : "Auto-run is off"}
          >
            <Zap size={14} fill={autoRun ? "currentColor" : "none"} />
            <span>Auto</span>
          </ActionButton>
          <ActionButton variant="ghost" size="sm" onClick={handleReset} title="Reset to sample">
            <RotateCcw size={14} />
          </ActionButton>
        </div>

        <div className="toolbar-group">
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
            success={copiedHtml}
            onClick={handleCopyAll}
            title="Copy full HTML"
            aria-label="Copy full HTML"
          >
            {copiedHtml ? <Check size={14} /> : <Copy size={14} />}
          </ActionButton>
          <ActionButton
            variant="ghost"
            size="sm"
            iconOnly
            onClick={handleDownload}
            title="Download playground.html"
            aria-label="Download HTML file"
          >
            <Download size={14} />
          </ActionButton>
        </div>
      </div>

      {/* Mobile Tab Switcher */}
      <div className="mobile-editor-tabs">
        {EDITOR_TABS.map((t) => (
          <button
            key={t.id}
            aria-pressed={mobilePane === "editor" && activeTab === t.id}
            onClick={() => handleSelectTab(t.id)}
          >
            {t.badge}
          </button>
        ))}
        <button
          aria-pressed={mobilePane === "preview"}
          onClick={() => setMobilePane("preview")}
        >
          Preview
        </button>
      </div>

      {/* Main Layout */}
      <div className={`playground-layout ${previewFull ? "preview-full" : ""}`}>
        {/* Single Tabbed VS Code-Style Editor Pane */}
        <section
          className={`editor-pane playground-editor-pane ${
            mobilePane === "editor" ? "mobile-active" : ""
          }`}
        >
          <div className="vscode-tabbar" role="tablist" aria-label="Code files">
            <div className="vscode-tabs">
              {EDITOR_TABS.map((t) => {
                const isActive = activeTab === t.id;
                return (
                  <button
                    key={t.id}
                    type="button"
                    role="tab"
                    aria-selected={isActive}
                    className={`vscode-tab ${isActive ? "active" : ""}`}
                    onClick={() => handleSelectTab(t.id)}
                  >
                    <span className={`vscode-tab-badge badge-${t.id}`}>{t.badge}</span>
                    <span className="vscode-tab-name">{t.filename}</span>
                  </button>
                );
              })}
            </div>
            <div className="vscode-tabbar-meta">
              <small>{lineCount} lines</small>
            </div>
          </div>

          <div className="editor-body playground-code-body">
            <div className="line-numbers" ref={lineNumbersRef} aria-hidden="true">
              {Array.from({ length: lineCount }).map((_, i) => (
                <span key={i}>{i + 1}</span>
              ))}
            </div>
            <div className="code-overlay-wrap">
              <pre
                ref={highlightPreRef}
                aria-hidden="true"
                className={`code-highlight-layer ${wrap ? "wrap" : ""}`}
              >
                <code>
                  {tokenLines.map((lineTokens, lineIdx) => (
                    <span key={lineIdx} className="hl-line">
                      {lineTokens.map((tok, tokIdx) => (
                        <span key={tokIdx} className={`tok-${tok.type}`}>
                          {tok.value}
                        </span>
                      ))}
                      {lineIdx < tokenLines.length - 1 ? "\n" : ""}
                    </span>
                  ))}
                  {activeCode.endsWith("\n") ? "\n" : ""}
                </code>
              </pre>
              <textarea
                ref={textareaRef}
                value={activeCode}
                onChange={(e) => setActiveCode(e.target.value)}
                onScroll={handleEditorScroll}
                onKeyDown={handleEditorKeyDown}
                onPaste={handleEditorPaste}
                placeholder={`Write your ${currentTabMeta.badge} here...`}
                spellCheck={false}
                autoCapitalize="off"
                autoComplete="off"
                autoCorrect="off"
                className={`code-input-layer ${wrap ? "wrap" : ""}`}
                aria-label={`${currentTabMeta.badge} code editor`}
              />
            </div>
          </div>

          <div className="editor-footer">
            <span>
              {currentTabMeta.filename} <i></i> {lineCount} lines <i></i>{" "}
              {activeCode.length} chars
            </span>
            <span>Tab = 2 spaces</span>
          </div>
        </section>

        {/* Preview Column */}
        <div
          className={`playground-preview-col ${
            mobilePane === "preview" ? "mobile-active" : ""
          }`}
        >
          <section className="editor-pane playground-preview-pane">
            <div className="editor-header">
              <span>
                <span className="pane-dot green" />
                Preview <span className="valid-tag">Live</span>
              </span>
              <div className="editor-actions">
                <ActionButton
                  variant="ghost"
                  size="sm"
                  iconOnly
                  active={previewFull}
                  aria-pressed={previewFull}
                  onClick={() => setPreviewFull(!previewFull)}
                  title={previewFull ? "Split view" : "Full preview"}
                  aria-label="Toggle full preview"
                >
                  {previewFull ? <Minimize2 size={14} /> : <Maximize2 size={14} />}
                </ActionButton>
              </div>
            </div>
            <div className="playground-iframe-wrap">
              <iframe
                key={runKey}
                ref={iframeRef}
                src="/playground-sandbox.html"
                title="HTML Playground Preview"
                sandbox="allow-scripts"
                className="playground-iframe"
                onLoad={() => {
                  if (activeDocRef.current) {
                    postToSandbox(activeDocRef.current, runKey);
                  }
                }}
              />
            </div>

            {/* Console */}
            <div className="playground-console">
              <button
                className="console-toggle"
                onClick={() => setConsoleOpen(!consoleOpen)}
                aria-expanded={consoleOpen}
              >
                <Terminal size={13} />
                <span>Console</span>
                {consoleLogs.length > 0 && (
                  <span className="console-badge">{consoleLogs.length}</span>
                )}
                {consoleOpen ? <ChevronDown size={13} /> : <ChevronUp size={13} />}
              </button>
              {consoleOpen && (
                <div className="console-body">
                  <div className="console-actions">
                    <ActionButton
                      variant="ghost"
                      size="sm"
                      iconOnly
                      onClick={handleClearConsole}
                      title="Clear console"
                      aria-label="Clear console"
                    >
                      <Trash2 size={13} />
                    </ActionButton>
                  </div>
                  <div className="console-entries">
                    {consoleLogs.length === 0 ? (
                      <div className="console-empty">No console output yet.</div>
                    ) : (
                      consoleLogs.map((entry, i) => (
                        <div key={i} className={`console-entry console-${entry.type}`}>
                          <span className="console-type">{entry.type}</span>
                          <span className="console-text">{entry.args}</span>
                        </div>
                      ))
                    )}
                  </div>
                </div>
              )}
            </div>
          </section>
        </div>
      </div>

      {/* Feedback banner */}
      {notice && (
        <div className="feedback success">
          <Info size={15} />
          <span>{notice}</span>
        </div>
      )}

      {/* Documentation */}
      <section className="workspace-docs">
        <div>
          <h2>Your Browser Is the Runtime</h2>
          <p>
            Write HTML, CSS, and JavaScript in a clean tabbed editor and see the
            result live. Everything runs inside a sandboxed iframe on your
            device — no server round-trips, no accounts, no data leaves your
            browser.
          </p>
        </div>
        <div className="docs-details">
          <p>
            <Play size={18} />
            <span>
              <strong>Live Preview</strong>
              The preview updates automatically as you type. Toggle auto-run
              off to trigger updates manually with the Run button.
            </span>
          </p>
          <p>
            <Terminal size={18} />
            <span>
              <strong>Built-in Console</strong>
              Console.log, warn, error, and info calls from your JavaScript
              are captured and displayed in the collapsible console panel.
            </span>
          </p>
          <p>
            <Download size={18} />
            <span>
              <strong>Export &amp; Share</strong>
              Copy the full self-contained HTML to your clipboard or download
              it as a single <code>.html</code> file ready to open anywhere.
            </span>
          </p>
        </div>
      </section>
    </div>
  );
}
