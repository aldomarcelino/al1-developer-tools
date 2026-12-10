"use client";

import { trackToolUsed } from "@/lib/browser/analytics";

import { ActionButton } from "@/components/ui/action-button";

import { useEffect, useMemo, useRef, useState } from "react";
import {
  AlertCircle,
  AlertTriangle,
  Download,
  Check,
  Code2,
  Copy,
  Info,
  ShieldCheck,
  Sparkles,
  Terminal,
  Trash2,
  Upload,
  WrapText,
} from "lucide-react";
import {
  CodeTarget,
  convertCurl,
  sampleCurlCommands,
  TARGET_OPTIONS,
} from "@/features/curl-to-code/lib/curl";
import { CustomSelect, SelectOption } from "@/components/ui/custom-select";
import { ToolHeader } from "@/components/cummon/tool-header";
import { SegmentedTabs } from "@/components/ui/segmented-tabs";
import { useI18n } from "@/lib/i18n/context";

const copyByLocale = {
  en: {
    initialNotice: "Sample cURL command converted.",
    copiedCode: (label: string) => `Copied ${label} code!`,
    copyFailed: "Failed to copy code to clipboard.",
    cleared: "Editor cleared.",
    downloaded: (file: string) => `Downloaded "${file}".`,
    fileTooLarge: "Please choose a file smaller than 2 MB.",
    loadedFile: (name: string) => `Loaded "${name}".`,
    readError: "Could not read uploaded file.",
    langLabel: "Language",
    langAria: "Target Programming Language",
    switchedTarget: (label: string) => `Switched target to ${label}.`,
    downloadTitle: (ext: string) => `Download ${ext} file`,
    downloadBtn: (ext: string) => `Download ${ext}`,
    presetsLabel: "Presets:",
    loadedPreset: (name: string) => `Loaded ${name} command.`,
    curlTab: (n: number) => `cURL Command (${n} lines)`,
    targetTab: (label: string, n: number) => `${label} (${n} lines)`,
    curlHeader: "cURL Command",
    uploadCurlTitle: "Upload cURL command from file",
    uploadCurlAria: "Upload cURL file",
    clearTitle: "Clear input",
    curlPlaceholder:
      "Paste cURL command here (e.g. curl -X POST https://api.com -H '...' -d '...')...",
    curlAria: "cURL command input",
    statsLine: (chars: number) => `${chars} chars`,
    linesText: (lines: number) => `${lines} lines`,
    shellScript: "Shell Script",
    wrapTitle: "Toggle line wrapping",
    downloadAria: "Download code file",
    copyCodeTitle: "Copy generated code",
    outputAria: "Generated code output",
    emptyTitle: "Ready to Convert",
    emptyDesc: "Paste a cURL command on the left to generate equivalent code.",
    methodRequest: (m: string) => `${m} request`,
    idle: "Idle",
    clientSide: "100% Client-Side",
    notePrefix: "Note: ",
    parseNotice: "cURL Parse Notice",
    docsTitle: "Production-Ready API Code Generation",
    docsDesc:
      "Transform command-line cURL requests into clean, idiomatic HTTP client code across modern web, backend, and script languages without ever executing the network call.",
    runtimesTitle: "6 Native Target Runtimes",
    runtimesDesc:
      "Generates idiomatic async/await syntax for JavaScript Fetch, Axios, TypeScript, Python Requests, Go net/http, and PHP cURL.",
    semanticsTitle: "Preserved Request Semantics",
    semanticsDesc:
      "Accurately maps request headers, query parameters, URL-encoded forms, raw JSON payloads, and basic authentication credentials.",
    securityTitle: "Zero-Execution Air-Gapped Security",
    securityDesc:
      "Your private endpoints, secret API keys, and authorization tokens remain strictly offline. Parsing happens entirely in your local browser sandbox.",
  },
  id: {
    initialNotice: "Contoh perintah cURL sudah dikonversi.",
    copiedCode: (label: string) => `Kode ${label} berhasil disalin!`,
    copyFailed: "Gagal menyalin kode ke clipboard.",
    cleared: "Editor dibersihkan.",
    downloaded: (file: string) => `Berhasil mengunduh "${file}".`,
    fileTooLarge: "Pilih file dengan ukuran di bawah 2 MB.",
    loadedFile: (name: string) => `Berhasil memuat "${name}".`,
    readError: "File yang diunggah tidak dapat dibaca.",
    langLabel: "Bahasa",
    langAria: "Bahasa Pemrograman Target",
    switchedTarget: (label: string) => `Target diubah ke ${label}.`,
    downloadTitle: (ext: string) => `Unduh file ${ext}`,
    downloadBtn: (ext: string) => `Unduh ${ext}`,
    presetsLabel: "Contoh:",
    loadedPreset: (name: string) => `Contoh ${name} dimuat.`,
    curlTab: (n: number) => `Perintah cURL (${n} baris)`,
    targetTab: (label: string, n: number) => `${label} (${n} baris)`,
    curlHeader: "Perintah cURL",
    uploadCurlTitle: "Unggah perintah cURL dari file",
    uploadCurlAria: "Unggah file cURL",
    clearTitle: "Bersihkan input",
    curlPlaceholder:
      "Tempel perintah cURL di sini (mis. curl -X POST https://api.com -H '...' -d '...')...",
    curlAria: "Input perintah cURL",
    statsLine: (chars: number) => `${chars} karakter`,
    linesText: (lines: number) => `${lines} baris`,
    shellScript: "Skrip Shell",
    wrapTitle: "Alihkan pembungkusan baris",
    downloadAria: "Unduh file kode",
    copyCodeTitle: "Salin kode hasil konversi",
    outputAria: "Output kode hasil konversi",
    emptyTitle: "Siap Dikonversi",
    emptyDesc: "Tempel perintah cURL di sisi kiri untuk menghasilkan kode klien HTTP.",
    methodRequest: (m: string) => `Request ${m}`,
    idle: "Siaga",
    clientSide: "100% di Browser",
    notePrefix: "Catatan: ",
    parseNotice: "Catatan Parsing cURL",
    docsTitle: "Konversi cURL ke Kode API Siap Pakai",
    docsDesc:
      "Ubah perintah cURL terminal menjadi kode klien HTTP yang rapi dan idiomatis untuk berbagai bahasa web, backend, maupun skrip tanpa menjalankan panggilan jaringan.",
    runtimesTitle: "6 Runtime Target Populer",
    runtimesDesc:
      "Menghasilkan sintaks modern untuk JavaScript Fetch, Axios, TypeScript, Python Requests, Go net/http, dan PHP cURL.",
    semanticsTitle: "Struktur Request Tetap Utuh",
    semanticsDesc:
      "Memetakan header, query parameter, form URL-encoded, payload JSON mentah, serta autentikasi Basic Auth secara akurat.",
    securityTitle: "Aman Tanpa Eksekusi Jaringan",
    securityDesc:
      "Endpoint internal, API key rahasia, dan token otorisasi Anda tetap offline. Semua parsing berlangsung lokal di browser.",
  },
} as const;

const targetSelectOptions: SelectOption[] = TARGET_OPTIONS.map((opt) => ({
  value: opt.value,
  label: opt.label,
}));

const quickTargets: { value: CodeTarget; label: string }[] = [
  { value: "js-fetch", label: "Fetch" },
  { value: "js-axios", label: "Axios" },
  { value: "ts-fetch", label: "TypeScript" },
  { value: "python-requests", label: "Python" },
  { value: "go-http", label: "Go" },
  { value: "php-curl", label: "PHP" },
];

function highlightCode(code: string) {
  const tokenRegex =
    /("(?:\\.|[^"\\])*"|'(?:\\.|[^'\\])*'|`(?:\\.|[^`\\])*`|\/\/[^\n]*|#[^\n]*|\/\*[\s\S]*?\*\/|\b\d+\b|\b(?:import|export|from|const|let|var|function|async|await|return|if|else|try|catch|finally|throw|new|type|interface|class|def|for|in|package|func|err|http|echo|header|print|require|open|with|as)\b|\b(?:true|false|null|undefined|None|True|False|nil)\b|\b(?:GET|POST|PUT|DELETE|PATCH|HEAD)\b)/g;

  const parts = code.split(tokenRegex);
  return parts.map((part, i) => {
    if (!part) return null;
    if (part.startsWith("//") || part.startsWith("#") || part.startsWith("/*")) {
      return (
        <span key={i} className="syntax-comment">
          {part}
        </span>
      );
    }
    if (part.startsWith('"') || part.startsWith("'") || part.startsWith("`")) {
      return (
        <span key={i} className="syntax-string">
          {part}
        </span>
      );
    }
    if (/^\d+$/.test(part)) {
      return (
        <span key={i} className="syntax-number">
          {part}
        </span>
      );
    }
    if (/^(true|false|null|undefined|None|True|False|nil)$/.test(part)) {
      return (
        <span key={i} className="syntax-bool">
          {part}
        </span>
      );
    }
    if (/^(GET|POST|PUT|DELETE|PATCH|HEAD)$/.test(part)) {
      return (
        <span key={i} className="syntax-fn">
          {part}
        </span>
      );
    }
    if (
      /^(import|export|from|const|let|var|function|async|await|return|if|else|try|catch|finally|throw|new|type|interface|class|def|for|in|package|func|err|http|echo|header|print|require|open|with|as)$/.test(
        part
      )
    ) {
      return (
        <span key={i} className="syntax-keyword">
          {part}
        </span>
      );
    }
    return <span key={i}>{part}</span>;
  });
}

export function CurlWorkspace() {
  const { locale } = useI18n();
  const c = copyByLocale[locale];
  const [curlInput, setCurlInput] = useState(sampleCurlCommands.jsonPost);
  const [target, setTarget] = useState<CodeTarget>("js-fetch");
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

  const currentTargetMeta =
    TARGET_OPTIONS.find((t) => t.value === target) || TARGET_OPTIONS[0];

  const setNoticeWithTimeout = (msg: string) => {
    if (noticeTimerRef.current) clearTimeout(noticeTimerRef.current);
    setNotice(msg);
    noticeTimerRef.current = setTimeout(() => {
      setNotice("");
    }, 3500);
  };

  // Convert cURL command in real-time
  const result = useMemo(() => {
    return convertCurl(curlInput, target);
  }, [curlInput, target]);

  // Synchronize scroll on input
  const handleInputScroll = (e: React.UIEvent<HTMLTextAreaElement>) => {
    if (inputLineNumbersRef.current) {
      inputLineNumbersRef.current.scrollTop = e.currentTarget.scrollTop;
    }
  };

  // Synchronize scroll on output
  const handleOutputScroll = (e: React.UIEvent<HTMLPreElement>) => {
    if (outputLineNumbersRef.current) {
      outputLineNumbersRef.current.scrollTop = e.currentTarget.scrollTop;
    }
  };

  const handleCopy = async () => {
    if (!result.code) return;
    try {
      await navigator.clipboard.writeText(result.code);
      trackToolUsed("curl-to-code");
      setCopied(true);
      setNoticeWithTimeout(c.copiedCode(currentTargetMeta.label));
      setTimeout(() => setCopied(false), 2000);
    } catch {
      setNoticeWithTimeout(c.copyFailed);
    }
  };

  const handleClear = () => {
    setCurlInput("");
    setNoticeWithTimeout(c.cleared);
    if (inputTextareaRef.current) {
      inputTextareaRef.current.focus();
    }
  };

  const handleDownload = () => {
    if (!result.code) return;
    const blob = new Blob([result.code], { type: "text/plain;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `request${currentTargetMeta.extension}`;
    a.click();
    URL.revokeObjectURL(url);
    setNoticeWithTimeout(c.downloaded(a.download));
  };

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 2 * 1024 * 1024) {
      setNoticeWithTimeout(c.fileTooLarge);
      if (fileInputRef.current) fileInputRef.current.value = "";
      return;
    }
    try {
      const text = await file.text();
      setCurlInput(text);
      setNoticeWithTimeout(c.loadedFile(file.name));
    } catch {
      setNoticeWithTimeout(c.readError);
    } finally {
      if (fileInputRef.current) fileInputRef.current.value = "";
    }
  };

  const inputLineCount = curlInput ? curlInput.split("\n").length : 0;
  const outputLineCount = result.code ? result.code.split("\n").length : 0;

  return (
    <div className="workspace-page page-width">
      <input
        ref={fileInputRef}
        type="file"
        accept=".sh,.bash,.txt,.curl"
        style={{ display: "none" }}
        onChange={handleFileUpload}
      />

      {/* Tool Header */}
      <ToolHeader toolSlug="curl-to-code" title="cURL to Code" icon={<Terminal size={24} />} />

      {/* Workspace Toolbar */}
      <div className="workspace-toolbar">
        <div className="toolbar-group" style={{ alignItems: "center", flexWrap: "wrap" }}>
          {/* Quick Target Tabs */}
          <SegmentedTabs<CodeTarget>
            value={target}
            onChange={(val) => setTarget(val)}
            options={quickTargets}
          />

          {/* Full Target Dropdown */}
          <CustomSelect
            label={c.langLabel}
            value={target}
            onChange={(val) => {
              setTarget(val as CodeTarget);
              const found = TARGET_OPTIONS.find((t) => t.value === val);
              if (found) setNoticeWithTimeout(c.switchedTarget(found.label));
            }}
            options={targetSelectOptions}
            ariaLabel={c.langAria}
          />
        </div>

        <div className="toolbar-group">
          <ActionButton
            type="button"
            variant="primary"
            onClick={handleDownload}
            disabled={!result.code}
            title={c.downloadTitle(currentTargetMeta.extension)}
          >
            <Download size={14} />
            <span>{c.downloadBtn(currentTargetMeta.extension)}</span>
          </ActionButton>
        </div>
      </div>

      {/* Quick Examples Bar */}
      <div className="sample-bar">
        <span className="sample-bar-label">
          <Terminal size={13} />
          {c.presetsLabel}
        </span>
        <button
          type="button"
          className="sample-pill"
          onClick={() => {
            setCurlInput(sampleCurlCommands.jsonPost);
            setNoticeWithTimeout(c.loadedPreset("JSON POST"));
          }}
        >
          JSON POST
        </button>
        <button
          type="button"
          className="sample-pill"
          onClick={() => {
            setCurlInput(sampleCurlCommands.getWithQuery);
            setNoticeWithTimeout(c.loadedPreset("GET Query"));
          }}
        >
          GET Query
        </button>
        <button
          type="button"
          className="sample-pill"
          onClick={() => {
            setCurlInput(sampleCurlCommands.basicAuthForm);
            setNoticeWithTimeout(c.loadedPreset("Basic Auth Form"));
          }}
        >
          Basic Auth
        </button>
      </div>

      {/* Mobile Workspace Tabs */}
      <div className="mobile-editor-tabs">
        <button
          type="button"
          aria-pressed={activeTab === "input"}
          onClick={() => setActiveTab("input")}
        >
          {c.curlTab(inputLineCount)}
        </button>
        <button
          type="button"
          aria-pressed={activeTab === "output"}
          onClick={() => setActiveTab("output")}
        >
          {c.targetTab(currentTargetMeta.label, outputLineCount)}
        </button>
      </div>

      {/* Dual Editor Panes */}
      <div className="editor-layout" style={{ minHeight: "560px", height: "640px" }}>
        {/* Left Pane: cURL Input */}
        <section
          className={`editor-pane ${activeTab === "input" ? "mobile-active" : ""}`}
        >
          <div className="editor-header">
            <span>
              <span className="pane-dot" />
              {c.curlHeader}
            </span>
            <div>
              <ActionButton
                type="button"
                variant="ghost"
                size="sm"
                iconOnly
                onClick={() => fileInputRef.current?.click()}
                title={c.uploadCurlTitle}
                aria-label={c.uploadCurlAria}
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
              value={curlInput}
              onChange={(event) => {
                setCurlInput(event.target.value);
                if (event.target.value) trackToolUsed("curl-to-code");
              }}
              placeholder={c.curlPlaceholder}
              spellCheck={false}
              autoComplete="off"
              aria-label={c.curlAria}
            />
          </div>

          <div className="editor-footer">
            <span>
              {c.statsLine(curlInput.length)} <i />{" "}
              {c.linesText(inputLineCount)}
            </span>
            <span>{c.shellScript}</span>
          </div>
        </section>

        {/* Right Pane: Generated Code Output */}
        <section
          className={`editor-pane output-pane ${activeTab === "output" ? "mobile-active" : ""}`}
        >
          <div className="editor-header">
            <span>
              <span className={`pane-dot ${result.code ? "green" : ""}`} />
              {currentTargetMeta.label}
              {result.parsed && (
                <span
                  className={`method-badge ${result.parsed.method.toLowerCase()}`}
                  style={{ marginLeft: "4px" }}
                >
                  {result.parsed.method}
                </span>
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
                title={c.downloadTitle(currentTargetMeta.extension)}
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
                title={c.copyCodeTitle}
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
                  {highlightCode(result.code)}
                </pre>
              </>
            ) : (
              <div className="output-empty">
                <Terminal size={32} />
                <h3>{c.emptyTitle}</h3>
                <p>{c.emptyDesc}</p>
              </div>
            )}
          </div>

          <div className="editor-footer">
            <span>
              {c.statsLine(result.code.length)} <i />{" "}
              {c.linesText(outputLineCount)}
            </span>
            <span suppressHydrationWarning>
              {result.parsed ? c.methodRequest(result.parsed.method) : c.idle} <i />{" "}
              {mounted ? `${result.executionTimeMs}ms` : "< 1ms"} <i /> {c.clientSide}
            </span>
          </div>
        </section>
      </div>

      {/* Notice Banner */}
      {notice && (
        <div className="feedback success">
          <Info size={15} />
          <span>{notice}</span>
        </div>
      )}

      {/* Unsupported Options Warning Banner */}
      {result.warnings.length > 0 && (
        <div className="feedback warning">
          <AlertTriangle size={15} style={{ flexShrink: 0 }} />
          <span>
            <strong>{c.notePrefix}</strong>
            {result.warnings.join(". ")}.
          </span>
        </div>
      )}

      {/* Parsing Error Alert */}
      {!result.success && result.error && (
        <div className="feedback-card error" role="alert">
          <div className="error-banner-main">
            <span className="error-icon-chip">
              <AlertCircle size={16} />
            </span>
            <div className="error-banner-text">
              <div className="error-banner-header">
                <strong>{c.parseNotice}</strong>
              </div>
              <p className="error-tip-text">{result.error}</p>
            </div>
          </div>
        </div>
      )}

      {/* Documentation Section */}
      <section className="workspace-docs">
        <div>
          <h2>{c.docsTitle}</h2>
          <p>{c.docsDesc}</p>
        </div>

        <div className="docs-details">
          <p>
            <Code2 size={18} />
            <span>
              <strong>{c.runtimesTitle}</strong>
              {c.runtimesDesc}
            </span>
          </p>
          <p>
            <Sparkles size={18} />
            <span>
              <strong>{c.semanticsTitle}</strong>
              {c.semanticsDesc}
            </span>
          </p>
          <p>
            <ShieldCheck size={18} />
            <span>
              <strong>{c.securityTitle}</strong>
              {c.securityDesc}
            </span>
          </p>
        </div>
      </section>
    </div>
  );
}
