"use client";

import { useToolFile } from "@/hooks/use-tool-file";

import { trackToolUsed } from "@/lib/browser/analytics";

import { ActionButton } from "@/components/ui/action-button";
import { useShortcutModifier } from "@/hooks/use-shortcut-modifier";
import { useEffect, useRef, useState } from "react";
import {
  AlertCircle,
  Download,
  Check,
  Copy,
  FileJson,
  Info,
  Loader2,
  Code2,
  Maximize2,
  Minimize2,
  Play,
  ShieldCheck,
  Wrench,
  Trash2,
  Upload,
  WrapText,
} from "lucide-react";
import {
  JsonErrorInfo,
  canRepairJson,
  formatTolerantJson,
  parseJsonError,
  repairJson,
  sampleJson,
  transformJson,
  unwrapStringifiedJson,
} from "@/features/json-formatter/lib/json";
import { CustomSelect } from "@/components/ui/custom-select";
import { ToolHeader } from "@/components/cummon/tool-header";
import { useI18n } from "@/lib/i18n/context";
import styles from "@/features/json-formatter/styles.module.css";
import { collectJsonErrors } from "@/features/json-formatter/lib/json-diagnostics";

const copyByLocale = {
  en: {
    indentOptions: [
      { value: "2", label: "2 spaces" },
      { value: "4", label: "4 spaces" },
      { value: "tab", label: "Tabs" },
    ],
    clipboardError: "Clipboard unavailable. Select the output and copy it manually.",
    fileTooLarge: "Please choose a JSON file smaller than 2 MB.",
    fileReadError: "Could not read this file. Please try again.",
    formatJson: "Format JSON",
    minify: "Minify",
    indent: "Indent",
    chooseIndent: "Choose indentation format",
    fullEditor: "Full editor",
    exitFullEditor: "Exit full editor (Esc)",
    inputTab: "Input",
    outputTab: "Output",
    errorsCount: (n: number) => `${n} errors`,
    goToFirstError: (n: number, line: number) => `${n} errors. Go to first error at line ${line}`,
    goToError: (line: number, col?: number | null) => `Go to error at line ${line}${col ? `, column ${col}` : ""}`,
    lnCol: (line: number, col?: number | null) => `Ln ${line}${col ? `, Col ${col}` : ""}`,
    unescapeAria: "Unescape stringified JSON",
    unescapeTitle: "Unescape stringified JSON into editor",
    unescape: "Unescape",
    uploadJson: "Upload JSON file",
    clearJson: "Clear JSON",
    errorOnLine: (line: number) => `Error on line ${line}`,
    jsonInputAria: "JSON input",
    linesLabel: (n: number) => `${n} lines`,
    bytesLabel: (b: string) => `${b} bytes`,
    validJson: "Valid JSON",
    syntaxWarning: "Syntax warning",
    toggleWrapAria: "Toggle output line wrapping",
    wrapLines: "Wrap lines",
    downloadJson: "Download JSON",
    copyOutput: "Copy output",
    formattedOutputAria: "Formatted JSON output",
    emptyErrorTitle: "Let’s fix that JSON.",
    emptyIdleTitle: "A little structure goes a long way.",
    emptyErrorDesc: "Check the error below and try again.",
    emptyIdleDesc: "Your formatted JSON will appear here.",
    waitingInput: "Waiting for input",
    syntaxErrorSingle: "1 syntax error",
    syntaxErrorsPlural: (n: number) => `${n} syntax errors`,
    syntaxErrorsAria: "JSON syntax errors",
    autoFixAria: "Auto-fix JSON errors",
    autoFixTitle: "Automatically fix common JSON formatting errors",
    fixJson: "Fix JSON",
    docsTitle: "Readable JSON. In seconds.",
    docsDesc:
      "Paste your JSON or upload a file, choose your indentation, and hit Format. Minify removes whitespace; Validate checks the syntax.",
    privacyTitle: "Stays on your device",
    privacyDesc: "Your JSON is processed in this browser and is never sent to a server.",
    numbersTitle: "A note on numbers",
    numbersDesc:
      "Uses native JavaScript JSON parsing. Very large integers may lose precision; encode them as strings to preserve exact values.",
    shortcutTitle: "Keep your hands on the keyboard",
    shortcutDesc: (mod: string) => `Use ${mod} + Enter to format from anywhere on this page.`,
  },
  id: {
    indentOptions: [
      { value: "2", label: "2 spasi" },
      { value: "4", label: "4 spasi" },
      { value: "tab", label: "Tab" },
    ],
    clipboardError: "Clipboard tidak tersedia. Pilih hasil output dan salin secara manual.",
    fileTooLarge: "Pilih file JSON yang lebih kecil dari 2 MB.",
    fileReadError: "Tidak dapat membaca file ini. Silakan coba lagi.",
    formatJson: "Rapikan JSON",
    minify: "Perkecil",
    indent: "Indentasi",
    chooseIndent: "Pilih format indentasi",
    fullEditor: "Editor penuh",
    exitFullEditor: "Keluar dari editor penuh (Esc)",
    inputTab: "Input",
    outputTab: "Output",
    errorsCount: (n: number) => `${n} error`,
    goToFirstError: (n: number, line: number) => `${n} error. Lompat ke error pertama di baris ${line}`,
    goToError: (line: number, col?: number | null) => `Lompat ke error di baris ${line}${col ? `, kolom ${col}` : ""}`,
    lnCol: (line: number, col?: number | null) => `Brs ${line}${col ? `, Kol ${col}` : ""}`,
    unescapeAria: "Unescape JSON dalam string",
    unescapeTitle: "Ubah string JSON menjadi objek JSON di editor",
    unescape: "Unescape",
    uploadJson: "Unggah file JSON",
    clearJson: "Bersihkan JSON",
    errorOnLine: (line: number) => `Error di baris ${line}`,
    jsonInputAria: "Input JSON",
    linesLabel: (n: number) => `${n} baris`,
    bytesLabel: (b: string) => `${b} byte`,
    validJson: "JSON Valid",
    syntaxWarning: "Peringatan sintaks",
    toggleWrapAria: "Alihkan pembungkusan baris output",
    wrapLines: "Bungkus baris",
    downloadJson: "Unduh JSON",
    copyOutput: "Salin output",
    formattedOutputAria: "Output JSON yang dirapikan",
    emptyErrorTitle: "Mari perbaiki JSON ini.",
    emptyIdleTitle: "Struktur rapi dalam sekejap.",
    emptyErrorDesc: "Periksa error di bawah lalu coba lagi.",
    emptyIdleDesc: "Hasil JSON yang dirapikan akan muncul di sini.",
    waitingInput: "Menunggu input",
    syntaxErrorSingle: "1 error sintaks",
    syntaxErrorsPlural: (n: number) => `${n} error sintaks`,
    syntaxErrorsAria: "Daftar error sintaks JSON",
    autoFixAria: "Perbaiki error JSON otomatis",
    autoFixTitle: "Perbaiki otomatis kesalahan format JSON yang umum",
    fixJson: "Perbaiki JSON",
    docsTitle: "JSON Rapi dalam Hitungan Detik.",
    docsDesc:
      "Tempel JSON atau unggah file, pilih indentasi, lalu klik Rapikan JSON. Perkecil menghapus spasi; validasi memeriksa sintaks.",
    privacyTitle: "Tetap di perangkat Anda",
    privacyDesc: "JSON Anda diproses di browser ini dan tidak pernah dikirim ke server.",
    numbersTitle: "Catatan tentang angka",
    numbersDesc:
      "Menggunakan parser JSON bawaan JavaScript. Bilangan bulat yang sangat besar dapat kehilangan presisi; simpan sebagai string untuk nilai persis.",
    shortcutTitle: "Tetap cepat dengan keyboard",
    shortcutDesc: (mod: string) => `Gunakan ${mod} + Enter untuk merapikan dari mana saja di halaman ini.`,
  },
} as const;

export function JsonWorkspace() {
  const { locale } = useI18n();
  const c = copyByLocale[locale];
  const modifier = useShortcutModifier();
  const [input, setInput] = useState(sampleJson);
  const [output, setOutput] = useState(() => transformJson(sampleJson));
  const [indent, setIndent] = useState("2");
  const [error, setError] = useState("");
  const [errors, setErrors] = useState<JsonErrorInfo[]>([]);
  const errorInfo = errors[0] ?? null;
  const errorLines = new Set(errors.flatMap((item) => (item.line ? [item.line] : [])));
  const [valid, setValid] = useState(true);
  const [busy, setBusy] = useState(false);
  const [copied, setCopied] = useState(false);
  const [tab, setTab] = useState("input");
  const [wrap, setWrap] = useState(true);
  const [expanded, setExpanded] = useState(false);

  const upload = useRef<HTMLInputElement>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const formatRef = useRef<() => void>(() => {});
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const lineNumbersRef = useRef<HTMLDivElement>(null);

  const jumpToLine = (lineNumber: number, columnNumber = 1) => {
    setTab("input");
    requestAnimationFrame(() => {
      const textarea = textareaRef.current;
      if (!textarea) return;
      const lines = input.split("\n");
      const lineStart = lines
        .slice(0, lineNumber - 1)
        .reduce((n, line) => n + line.length + 1, 0);
      const column = Math.min(columnNumber - 1, lines[lineNumber - 1]?.length ?? 0);
      textarea.focus({ preventScroll: true });
      textarea.setSelectionRange(lineStart + column, lineStart + column);
      const lineHeight = parseFloat(getComputedStyle(textarea).lineHeight);
      textarea.scrollTop = Math.max(0, (lineNumber - 3) * lineHeight);
      if (lineNumbersRef.current) lineNumbersRef.current.scrollTop = textarea.scrollTop;
      textarea.scrollIntoView({ block: "nearest" });
    });
  };

  const handleScroll = (e: React.UIEvent<HTMLTextAreaElement>) => {
    const st = e.currentTarget.scrollTop;
    if (lineNumbersRef.current) {
      lineNumbersRef.current.scrollTop = st;
    }
  };

  useEffect(
    () => () => {
      if (timer.current) clearTimeout(timer.current);
    },
    []
  );
  function handleAutoFix() {
    try {
      const repaired = repairJson(input);
      setInput(repaired);
      const indentVal = indent === "tab" ? "\t" : Number(indent);
      const result = transformJson(repaired, indentVal);
      setOutput(result);
      setValid(true);
      setErrors([]);
      setError("");
      setTab("output");
    } catch {
      const indentVal = indent === "tab" ? "\t" : Number(indent);
      setOutput(formatTolerantJson(input, indentVal));
    }
  }

  function handleUnescapeInput() {
    const unwrapped = unwrapStringifiedJson(input);
    if (unwrapped) {
      setInput(unwrapped);
      const indentVal = indent === "tab" ? "\t" : Number(indent);
      try {
        const result = transformJson(unwrapped, indentVal);
        setOutput(result);
        setValid(true);
        trackToolUsed("json-formatter");
        setErrors([]);
        setError("");
      } catch (failure) {
        const diagnostics = collectJsonErrors(unwrapped);
        setErrors(
          diagnostics.length ? diagnostics : [parseJsonError(unwrapped, failure)]
        );
        setValid(false);
        setError("");
        const formatted = formatTolerantJson(unwrapped, indentVal);
        setOutput(formatted);
      }
    }
  }

  function run(mode: "format" | "minify" | "validate") {
    setBusy(true);
    setError("");
    setErrors([]);
    window.setTimeout(() => {
      const indentVal = mode === "minify" ? 0 : indent === "tab" ? "\t" : Number(indent);
      try {
        const result = transformJson(input, indentVal);
        setOutput(result);
        setValid(true);
        trackToolUsed("json-formatter");
        setErrors([]);
        if (mode !== "validate") setTab("output");
      } catch (e) {
        setValid(false);
        const source = unwrapStringifiedJson(input) ?? input;
        if (source !== input) setInput(source);
        const diagnostics = collectJsonErrors(source);
        const parsed = diagnostics[0] ?? parseJsonError(source, e);
        setErrors(diagnostics.length ? diagnostics : [parsed]);
        setError(parsed.message);

        if (mode === "validate") {
          setOutput("");
        } else {
          const formatted = formatTolerantJson(input, indentVal);
          setOutput(formatted);
          setTab("output");
        }

        if (parsed.line && textareaRef.current) {
          const lineHeight = parseFloat(getComputedStyle(textareaRef.current).lineHeight);
          const lineY = Math.max(0, (parsed.line - 3) * lineHeight);
          textareaRef.current.scrollTo({ top: lineY, behavior: "smooth" });
        }
      } finally {
        setBusy(false);
      }
    }, 60);
  }

  useEffect(() => {
    formatRef.current = () => run("format");
  });

  useEffect(() => {
    const handler = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key === "Enter") {
        e.preventDefault();
        formatRef.current();
      }
    };
    window.addEventListener("keydown", handler);
    return () => window.removeEventListener("keydown", handler);
  }, []);
  async function copy() {
    try {
      await navigator.clipboard.writeText(output);
      setError((current) => (current === c.clipboardError ? "" : current));
      setCopied(true);
      if (timer.current) clearTimeout(timer.current);
      timer.current = setTimeout(() => setCopied(false), 2000);
    } catch {
      setError(c.clipboardError);
    }
  }
  function download() {
    const url = URL.createObjectURL(new Blob([output], { type: "application/json" }));
    const a = document.createElement("a");
    a.href = url;
    a.download = "formatted.json";
    a.click();
    URL.revokeObjectURL(url);
  }
  async function readFile(file?: File) {
    if (!file) return;
    if (file.size > 2 * 1024 * 1024) {
      setError(c.fileTooLarge);
      setErrors([]);
      return;
    }
    try {
      setInput(await file.text());
      setOutput("");
      setValid(false);
      setError("");
      setErrors([]);
      setTab("input");
    } catch {
      setError(c.fileReadError);
      setErrors([]);
    } finally {
      if (upload.current) upload.current.value = "";
    }
  }
  useToolFile("json-formatter", (source) => void readFile(source));

  const bytes = new TextEncoder().encode(input).length;
  const canRepair = Boolean(errorInfo && input && canRepairJson(input));
  const isStringified = Boolean(input && unwrapStringifiedJson(input));
  return (
    <div
      className={`workspace-page page-width json-formatter ${styles.workspace}${expanded ? ` ${styles.expanded}` : ""}`}
      onKeyDown={(event) => {
        if (
          expanded &&
          event.key === "Escape" &&
          !event.defaultPrevented &&
          !event.nativeEvent.isComposing
        ) {
          event.preventDefault();
          setExpanded(false);
        }
      }}
    >
      <ToolHeader toolSlug="json-formatter" title="JSON Formatter" icon={<FileJson size={24} />} />
      <div className="workspace-toolbar">
        <div className="toolbar-group">
          <ActionButton variant="primary" onClick={() => run("format")} disabled={busy}>
            {busy ? <Loader2 className="spin" size={15} /> : <Play size={14} />}
            {c.formatJson} <kbd>{modifier} ↵</kbd>
          </ActionButton>
          <ActionButton variant="secondary" onClick={() => run("minify")} disabled={busy}>
            <Minimize2 size={14} />
            {c.minify}
          </ActionButton>
        </div>
        <div className={`toolbar-group ${styles.editorActions}`}>
          <CustomSelect
            label={c.indent}
            value={indent}
            onChange={setIndent}
            options={c.indentOptions}
            ariaLabel={c.chooseIndent}
          />
          <ActionButton
            iconOnly
            active={expanded}
            aria-label={c.fullEditor}
            aria-pressed={expanded}
            onClick={() => setExpanded((current) => !current)}
            title={expanded ? c.exitFullEditor : c.fullEditor}
          >
            {expanded ? (
              <Minimize2 size={16} aria-hidden="true" />
            ) : (
              <Maximize2 size={16} aria-hidden="true" />
            )}
          </ActionButton>
        </div>
      </div>
      <div className="mobile-editor-tabs" data-size="sm">
        <button aria-pressed={tab === "input"} onClick={() => setTab("input")}>
          {c.inputTab}
        </button>
        <button aria-pressed={tab === "output"} onClick={() => setTab("output")}>
          {c.outputTab}
        </button>
      </div>
      <div className="editor-layout">
        <section
          className={`editor-pane ${tab === "input" ? "mobile-active" : ""} ${errorInfo?.line ? "has-error" : ""}`}
        >
          <div className="editor-header">
            <span>
              <span className={`pane-dot ${errorInfo?.line ? "error-dot" : ""}`} />
              {c.inputTab} <small>JSON</small>
              {errorInfo?.line && (
                <button
                  type="button"
                  className={styles.errorLocation}
                  onClick={() => jumpToLine(errorInfo.line!, errorInfo.column ?? 1)}
                  aria-label={
                    errors.length > 1
                      ? c.goToFirstError(errors.length, errorInfo.line)
                      : c.goToError(errorInfo.line, errorInfo.column)
                  }
                >
                  {errors.length > 1
                    ? c.errorsCount(errors.length)
                    : c.lnCol(errorInfo.line, errorInfo.column)}
                </button>
              )}
            </span>
            <div>
              {isStringified && (
                <ActionButton
                  variant="secondary"
                  size="sm"
                  onClick={handleUnescapeInput}
                  aria-label={c.unescapeAria}
                  title={c.unescapeTitle}
                >
                  <Code2 size={14} />
                  <span>{c.unescape}</span>
                </ActionButton>
              )}
              <ActionButton
                variant="ghost"
                size="sm"
                iconOnly
                onClick={() => upload.current?.click()}
                aria-label={c.uploadJson}
                title={c.uploadJson}
              >
                <Upload size={16} />
              </ActionButton>
              <input
                ref={upload}
                type="file"
                accept=".json,application/json,text/plain"
                hidden
                onChange={(e) => readFile(e.target.files?.[0])}
              />
              <ActionButton
                variant="danger"
                size="sm"
                iconOnly
                aria-label={c.clearJson}
                title={c.clearJson}
                onClick={() => {
                  setInput("");
                  setOutput("");
                  setError("");
                  setErrors([]);
                  setValid(false);
                }}
              >
                <Trash2 size={16} />
              </ActionButton>
            </div>
          </div>
          <div className="editor-body">
            <div className="line-numbers" ref={lineNumbersRef} aria-hidden="true">
              {input.split("\n").map((_, i) => {
                const isError = errorLines.has(i + 1);
                return (
                  <span
                    key={i}
                    className={isError ? "line-error" : ""}
                    title={isError ? c.errorOnLine(i + 1) : undefined}
                  >
                    {i + 1}
                  </span>
                );
              })}
            </div>
            <textarea
              ref={textareaRef}
              aria-label={c.jsonInputAria}
              aria-invalid={Boolean(errorInfo)}
              aria-describedby={errorInfo ? "json-error-summary" : undefined}
              spellCheck={false}
              value={input}
              placeholder={'{\n  "hello": "world"\n}'}
              onScroll={handleScroll}
              onChange={(e) => {
                setInput(e.target.value);
                setError("");
                setErrors([]);
                setValid(false);
                setOutput("");
              }}
            />
          </div>
          <div className="editor-footer">
            <span>
              {c.linesLabel(input.split("\n").length)} <i />{" "}
              {c.bytesLabel(bytes.toLocaleString())}
            </span>
            <span>UTF-8</span>
          </div>
        </section>
        <section
          className={`editor-pane output-pane ${tab === "output" ? "mobile-active" : ""}`}
        >
          <div className="editor-header">
            <span>
              <span
                className={`pane-dot ${output ? (valid ? "green" : "error-dot") : ""}`}
              />
              {c.outputTab}{" "}
              {output &&
                (valid ? (
                  <small className="valid-tag">{c.validJson}</small>
                ) : (
                  <small className={styles.outputWarning}>{c.syntaxWarning}</small>
                ))}
            </span>
            <div>
              <ActionButton
                variant="ghost"
                size="sm"
                iconOnly
                aria-label={c.toggleWrapAria}
                aria-pressed={wrap}
                onClick={() => setWrap(!wrap)}
                title={c.wrapLines}
              >
                <WrapText size={16} />
              </ActionButton>
              <ActionButton
                variant="ghost"
                size="sm"
                iconOnly
                disabled={!output}
                onClick={download}
                aria-label={c.downloadJson}
                title={c.downloadJson}
              >
                <Download size={16} />
              </ActionButton>
              <ActionButton
                variant="ghost"
                size="sm"
                success={copied}
                title={c.copyOutput}
                disabled={!output}
                onClick={copy}
                iconOnly
              >
                {copied ? <Check size={14} /> : <Copy size={14} />}
              </ActionButton>
            </div>
          </div>
          <div className="editor-body">
            {output ? (
              <>
                <div className="line-numbers" aria-hidden="true">
                  {output.split("\n").map((_, i) => (
                    <span key={i}>{i + 1}</span>
                  ))}
                </div>
                <pre
                  className={wrap ? "wrap" : ""}
                  tabIndex={0}
                  aria-label={c.formattedOutputAria}
                >
                  {output
                    .split(
                      /("(?:\\.|[^"\\])*"\s*:|'(?:\\.|[^'\\])*'\s*:|[a-zA-Z_$][a-zA-Z0-9_$]*\s*:|"(?:\\.|[^"\\])*"|'(?:\\.|[^'\\])*'|\/\/[^\n]*|\/\*[\s\S]*?\*\/|\b(?:true|false|null|undefined|True|False|None|NaN|Infinity)\b|-?\b\d+(?:\.\d+)?(?:[eE][+-]?\d+)?\b)/g
                    )
                    .map((part, i) => {
                      let syntaxClass = "";
                      if (
                        part.startsWith('"') ||
                        part.startsWith("'") ||
                        /^[a-zA-Z_$][a-zA-Z0-9_$]*\s*:/.test(part)
                      ) {
                        syntaxClass = part.trimEnd().endsWith(":")
                          ? "syntax-key"
                          : "syntax-string";
                      } else if (
                        /^(true|false|null|undefined|True|False|None|NaN|Infinity)$/.test(
                          part
                        )
                      ) {
                        syntaxClass = "syntax-bool";
                      } else if (/^-?\d/.test(part)) {
                        syntaxClass = "syntax-number";
                      } else if (part.startsWith("//") || part.startsWith("/*")) {
                        syntaxClass = "syntax-comment";
                      }
                      return (
                        <span key={i} className={syntaxClass}>
                          {part}
                        </span>
                      );
                    })}
                </pre>
              </>
            ) : (
              <div className="output-empty">
                <FileJson size={32} />
                <h3>{error ? c.emptyErrorTitle : c.emptyIdleTitle}</h3>
                <p>{error ? c.emptyErrorDesc : c.emptyIdleDesc}</p>
              </div>
            )}
          </div>
          <div className="editor-footer">
            <span>
              {output ? c.linesLabel(output.split("\n").length) : c.waitingInput}
            </span>
            <span>JSON</span>
          </div>
        </section>
      </div>
      {errorInfo ? (
        <div className={styles.errorSummary} id="json-error-summary" role="alert">
          <AlertCircle className={styles.errorIcon} size={17} aria-hidden="true" />
          <div className={styles.errorDetails}>
            <span className={styles.errorLabel}>
              {errors.length === 1 ? c.syntaxErrorSingle : c.syntaxErrorsPlural(errors.length)}
            </span>
            <ul className={styles.errorList} aria-label={c.syntaxErrorsAria}>
              {errors.map((item, index) => (
                <li key={`${item.line}:${item.column}:${index}`}>
                  {item.line ? (
                    <button
                      type="button"
                      className={styles.diagnosticLocation}
                      onClick={() => jumpToLine(item.line!, item.column ?? 1)}
                      aria-label={`${c.goToError(item.line, item.column ?? 1)}: ${item.message}`}
                    >
                      {c.lnCol(item.line, item.column ?? 1)}
                    </button>
                  ) : null}
                  <span>{item.message}</span>
                </li>
              ))}
            </ul>
          </div>
          <div className={styles.errorActions}>
            {canRepair && (
              <button
                type="button"
                className={styles.repairButton}
                onClick={handleAutoFix}
                aria-label={c.autoFixAria}
                title={c.autoFixTitle}
              >
                <Wrench size={14} />
                <span>{c.fixJson}</span>
              </button>
            )}
          </div>
        </div>
      ) : error ? (
        <div className="feedback" role="alert">
          <AlertCircle size={16} aria-hidden="true" />
          <span>{error}</span>
        </div>
      ) : null}
      <section className="workspace-docs">
        <div>
          <h2>{c.docsTitle}</h2>
          <p>{c.docsDesc}</p>
        </div>
        <div className="docs-details">
          <p>
            <ShieldCheck size={18} />
            <span>
              <strong>{c.privacyTitle}</strong>
              {c.privacyDesc}
            </span>
          </p>
          <p>
            <Info size={18} />
            <span>
              <strong>{c.numbersTitle}</strong>
              {c.numbersDesc}
            </span>
          </p>
          <p>
            <span className="shortcut-key">{modifier} ↵</span>
            <span>
              <strong>{c.shortcutTitle}</strong>
              {c.shortcutDesc(modifier)}
            </span>
          </p>
        </div>
      </section>
    </div>
  );
}
