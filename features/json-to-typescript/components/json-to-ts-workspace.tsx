"use client";

import { useToolFile } from "@/hooks/use-tool-file";

import { trackToolUsed } from "@/lib/browser/analytics";

import styles from "../styles.module.css";

import { useNotice } from "@/hooks/use-notice";
import { Checkbox } from "@/components/ui/checkbox";
import { ActionButton } from "@/components/ui/action-button";

import { useMemo, useRef, useState } from "react";
import {
  AlertCircle,
  Check,
  Copy,
  Download,
  Braces,
  Info,
  ShieldCheck,
  Sparkles,
  Trash2,
  Upload,
} from "lucide-react";
import {
  jsonToTypeScript,
  sampleJsonForTs,
} from "@/features/json-to-typescript/lib/json-to-ts";
import { ToolHeader } from "@/components/cummon/tool-header";
import { SegmentedTabs } from "@/components/ui/segmented-tabs";
import { useI18n } from "@/lib/i18n/context";

const copyByLocale = {
  en: {
    initialNotice: "JSON to TypeScript converter ready.",
    copiedNotice: "Copied TypeScript definitions to clipboard.",
    copyFailed: "Failed to copy code.",
    downloaded: (file: string) => `Downloaded "${file}".`,
    fileTooLarge: "Please choose a file smaller than 2 MB.",
    loadedFile: (name: string) => `Loaded "${name}".`,
    readError: "Could not read uploaded file.",
    rootNameLabel: "Root name",
    rootPlaceholder: "e.g. UserProfile",
    rootAria: "Root Type Name",
    genInterfaces: "Generate interfaces",
    genTypes: "Generate type aliases",
    clearedInput: "Cleared input.",
    clearTitle: "Clear JSON input",
    clearBtn: "Clear",
    downloadTitle: "Download as .ts file",
    downloadBtn: "Download .ts",
    exportDefs: (
      <>
        Export definitions (<code>export</code>)
      </>
    ),
    readonlyProps: (
      <>
        Readonly properties (<code>readonly</code>)
      </>
    ),
    optionalProps: (
      <>
        Optional properties (<code>?:</code>)
      </>
    ),
    jsonInputTab: (n: number) => `JSON Input (${n} lines)`,
    tsOutputTab: (n: number) => `TypeScript (${n} types)`,
    jsonInputHeader: "JSON Input",
    uploadTitle: "Upload JSON file",
    clearShortTitle: "Clear input",
    jsonPlaceholder: "Paste or type JSON object/array here...",
    jsonAria: "JSON input content",
    inputStats: (chars: number, lines: number) => `${chars} chars · ${lines} lines`,
    tsHeader: "TypeScript Definitions",
    copiedTs: "Copied TypeScript",
    copyTs: "Copy TypeScript",
    tsPlaceholder: "TypeScript definitions will appear here...",
    tsAria: "Generated TypeScript code",
    invalidJson: "Invalid JSON Input",
    outputStats: (types: number, lines: number) =>
      `${types} ${types === 1 ? "type" : "types"} · ${lines} lines`,
    docsTitle: "Idiomatic TypeScript Schema Generation",
    docsDesc:
      "Turns arbitrary JSON payloads, API responses, and database schemas into structured, strongly-typed TypeScript interfaces and type aliases.",
    extractTitle: "Deep Object & Array Extraction",
    extractDesc:
      "Automatically analyzes nested objects and arrays, creating clean, reusable sub-interfaces with merged properties.",
    privacyTitle: "100% Client-Side Privacy",
    privacyDesc:
      "Your sensitive production JSON data is parsed and converted entirely inside your browser with zero network calls.",
  },
  id: {
    initialNotice: "Konverter JSON ke TypeScript siap digunakan.",
    copiedNotice: "Definisi TypeScript berhasil disalin ke clipboard.",
    copyFailed: "Gagal menyalin kode.",
    downloaded: (file: string) => `Berhasil mengunduh "${file}".`,
    fileTooLarge: "Pilih file dengan ukuran di bawah 2 MB.",
    loadedFile: (name: string) => `Berhasil memuat "${name}".`,
    readError: "File yang diunggah tidak dapat dibaca.",
    rootNameLabel: "Nama root",
    rootPlaceholder: "mis. UserProfile",
    rootAria: "Nama Tipe Root",
    genInterfaces: "Buat interface",
    genTypes: "Buat type alias",
    clearedInput: "Input dibersihkan.",
    clearTitle: "Bersihkan input JSON",
    clearBtn: "Bersihkan",
    downloadTitle: "Unduh sebagai file .ts",
    downloadBtn: "Unduh .ts",
    exportDefs: (
      <>
        Ekspor definisi (<code>export</code>)
      </>
    ),
    readonlyProps: (
      <>
        Properti readonly (<code>readonly</code>)
      </>
    ),
    optionalProps: (
      <>
        Properti opsional (<code>?:</code>)
      </>
    ),
    jsonInputTab: (n: number) => `Input JSON (${n} baris)`,
    tsOutputTab: (n: number) => `TypeScript (${n} tipe)`,
    jsonInputHeader: "Input JSON",
    uploadTitle: "Unggah file JSON",
    clearShortTitle: "Bersihkan input",
    jsonPlaceholder: "Tempel atau ketik objek/array JSON di sini...",
    jsonAria: "Konten input JSON",
    inputStats: (chars: number, lines: number) => `${chars} karakter · ${lines} baris`,
    tsHeader: "Definisi TypeScript",
    copiedTs: "TypeScript tersalin",
    copyTs: "Salin TypeScript",
    tsPlaceholder: "Definisi TypeScript akan muncul di sini...",
    tsAria: "Kode TypeScript hasil konversi",
    invalidJson: "Input JSON Tidak Valid",
    outputStats: (types: number, lines: number) => `${types} tipe · ${lines} baris`,
    docsTitle: "Pembuatan Skema TypeScript yang Rapi & Idiomatis",
    docsDesc:
      "Ubah payload JSON, respons API, atau skema data apa pun menjadi interface dan type alias TypeScript yang terstruktur dan bertipe kuat.",
    extractTitle: "Ekstraksi Objek & Array Bersarang",
    extractDesc:
      "Menganalisis objek dan array bersarang secara otomatis untuk menghasilkan sub-interface yang bersih dan mudah dipakai ulang.",
    privacyTitle: "100% Privasi di Browser",
    privacyDesc:
      "Data JSON produksi Anda diproses sepenuhnya di dalam browser tanpa mengirim data ke server.",
  },
} as const;

export function JsonToTsWorkspace() {
  const { locale } = useI18n();
  const c = copyByLocale[locale];
  const [jsonInput, setJsonInput] = useState(sampleJsonForTs);
  const [rootName, setRootName] = useState("Root");
  const [useInterface, setUseInterface] = useState(true);
  const [exportTypes, setExportTypes] = useState(true);
  const [readonlyProps, setReadonlyProps] = useState(false);
  const [optionalProps, setOptionalProps] = useState(false);
  const [copied, setCopied] = useState(false);
  const [mobileTab, setMobileTab] = useState<"input" | "output">("input");
  const [notice, setNoticeWithTimeout] = useNotice(c.initialNotice);

  const fileInputRef = useRef<HTMLInputElement>(null);

  const result = useMemo(
    () =>
      jsonToTypeScript(jsonInput, {
        rootName,
        useInterface,
        exportTypes,
        readonlyProps,
        optionalProps,
      }),
    [jsonInput, rootName, useInterface, exportTypes, readonlyProps, optionalProps]
  );

  const handleCopy = async () => {
    if (!result.code) return;
    try {
      await navigator.clipboard.writeText(result.code);
      trackToolUsed("json-to-typescript");
      setCopied(true);
      setNoticeWithTimeout(c.copiedNotice);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      setNoticeWithTimeout(c.copyFailed);
    }
  };

  const handleDownload = () => {
    if (!result.code) return;
    const blob = new Blob([result.code], { type: "text/typescript;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `${rootName.toLowerCase() || "types"}.ts`;
    a.click();
    URL.revokeObjectURL(url);
    setNoticeWithTimeout(c.downloaded(a.download));
  };

  async function loadFile(file?: File) {
    if (!file) return;
    if (file.size > 2 * 1024 * 1024) {
      setNoticeWithTimeout(c.fileTooLarge);
      if (fileInputRef.current) fileInputRef.current.value = "";
      return;
    }
    try {
      const text = await file.text();
      setJsonInput(text);
      setNoticeWithTimeout(c.loadedFile(file.name));
    } catch {
      setNoticeWithTimeout(c.readError);
    } finally {
      if (fileInputRef.current) fileInputRef.current.value = "";
    }
  }

  useToolFile("json-to-typescript", (source) => void loadFile(source));

  const inputCharCount = jsonInput.length;
  const inputLineCount = jsonInput ? jsonInput.split("\n").length : 0;
  const outputLineCount = result.code ? result.code.split("\n").length : 0;

  return (
    <div className={`workspace-page page-width ${styles.scope}`}>
      <input
        ref={fileInputRef}
        type="file"
        accept=".json,.txt"
        style={{ display: "none" }}
        onChange={(event) => void loadFile(event.target.files?.[0])}
      />

      {/* Reusable Tool Header (Breadcrumb & Heading) */}
      <ToolHeader toolSlug="json-to-typescript" title="JSON to TypeScript" icon={<Braces size={24} />} />

      {/* Workspace Toolbar */}
      <div className="workspace-toolbar">
        <div className="toolbar-group">
          {/* Root Interface Name */}
          <div className="jsonts-root-control">
            <label htmlFor="jsonts-root-name">{c.rootNameLabel}</label>
            <input
              type="text"
              id="jsonts-root-name"
              className="jsonts-root-input"
              value={rootName}
              onChange={(e) => {
                // Sanitize input to only valid identifier characters (alphanumeric, _, $) and cap length
                const sanitized = e.target.value
                  .replace(/[^a-zA-Z0-9_$]/g, "")
                  .slice(0, 48);
                setRootName(sanitized);
              }}
              placeholder={c.rootPlaceholder}
              maxLength={48}
              spellCheck={false}
              autoComplete="off"
              autoCapitalize="off"
              autoCorrect="off"
              aria-label={c.rootAria}
            />
          </div>

          {/* Interface vs Type toggle */}
          <SegmentedTabs<"interface" | "type">
            value={useInterface ? "interface" : "type"}
            onChange={(val) => setUseInterface(val === "interface")}
            options={[
              { value: "interface", label: "interface", title: c.genInterfaces },
              { value: "type", label: "type", title: c.genTypes },
            ]}
          />

          <ActionButton
            type="button"
            variant="danger"
            onClick={() => {
              setJsonInput("");
              setNoticeWithTimeout(c.clearedInput);
            }}
            title={c.clearTitle}
          >
            <Trash2 size={14} />
            {c.clearBtn}
          </ActionButton>
        </div>

        {/* Toolbar Right: Copy & Download Output */}
        <div className="toolbar-group">
          <ActionButton
            type="button"
            variant="primary"
            onClick={handleDownload}
            disabled={!result.code || !result.success}
            title={c.downloadTitle}
          >
            <Download size={14} />
            {c.downloadBtn}
          </ActionButton>
        </div>
      </div>

      {/* Options Bar */}
      <div className="markdown-format-toolbar">
        <div className="jsonts-options-group">
          <label>
            <Checkbox
              checked={exportTypes}
              onChange={(e) => setExportTypes(e.target.checked)}
            />
            <span>{c.exportDefs}</span>
          </label>

          <label>
            <Checkbox
              checked={readonlyProps}
              onChange={(e) => setReadonlyProps(e.target.checked)}
            />
            <span>{c.readonlyProps}</span>
          </label>

          <label>
            <Checkbox
              checked={optionalProps}
              onChange={(e) => setOptionalProps(e.target.checked)}
            />
            <span>{c.optionalProps}</span>
          </label>
        </div>
      </div>

      {/* Mobile Tab Switcher */}
      <div className="mobile-editor-tabs">
        <button
          aria-pressed={mobileTab === "input"}
          onClick={() => setMobileTab("input")}
        >
          {c.jsonInputTab(inputLineCount)}
        </button>
        <button
          aria-pressed={mobileTab === "output"}
          onClick={() => setMobileTab("output")}
        >
          {c.tsOutputTab(result.typeCount)}
        </button>
      </div>

      {/* Dual Editor Panes */}
      <div className="editor-layout" style={{ minHeight: "480px", height: "560px" }}>
        {/* Left Pane: JSON Input */}
        <section
          className={`editor-pane ${mobileTab === "input" ? "mobile-active" : ""}`}
        >
          <div className="editor-header">
            <span>
              <span className="pane-dot" />
              {c.jsonInputHeader}
            </span>
            <div className="editor-actions">
              <ActionButton
                variant="ghost"
                size="sm"
                iconOnly
                onClick={() => fileInputRef.current?.click()}
                title={c.uploadTitle}
              >
                <Upload size={14} />
              </ActionButton>
              <ActionButton
                variant="danger"
                size="sm"
                iconOnly
                onClick={() => setJsonInput("")}
                title={c.clearShortTitle}
              >
                <Trash2 size={14} />
              </ActionButton>
            </div>
          </div>
          <div className="editor-body" style={{ height: "100%", flex: 1 }}>
            <textarea
              value={jsonInput}
              onChange={(event) => {
                setJsonInput(event.target.value);
                if (event.target.value) trackToolUsed("json-to-typescript");
              }}
              placeholder={c.jsonPlaceholder}
              spellCheck={false}
              aria-label={c.jsonAria}
            />
          </div>
          <div className="editor-footer">
            <span>{c.inputStats(inputCharCount, inputLineCount)}</span>
            <span>JSON</span>
          </div>
        </section>

        {/* Right Pane: TypeScript Output */}
        <section
          className={`editor-pane ${mobileTab === "output" ? "mobile-active" : ""}`}
        >
          <div className="editor-header">
            <span>
              <span className="pane-dot green" />
              {c.tsHeader}
            </span>
            <div className="editor-actions">
              <ActionButton
                variant="ghost"
                size="sm"
                iconOnly
                success={copied}
                onClick={handleCopy}
                disabled={!result.code}
                title={copied ? c.copiedTs : c.copyTs}
                aria-label={copied ? c.copiedTs : c.copyTs}
              >
                {copied ? <Check size={14} /> : <Copy size={14} />}
              </ActionButton>
            </div>
          </div>

          <div
            className="editor-body"
            style={{
              height: "100%",
              flex: 1,
              display: "flex",
              flexDirection: "column",
            }}
          >
            {result.success ? (
              <textarea
                value={result.code}
                readOnly
                placeholder={c.tsPlaceholder}
                spellCheck={false}
                aria-label={c.tsAria}
              />
            ) : (
              <div className="jsonts-error-card">
                <AlertCircle size={18} style={{ flexShrink: 0 }} />
                <div>
                  <strong>{c.invalidJson}</strong>
                  <div style={{ marginTop: "4px" }}>{result.error}</div>
                </div>
              </div>
            )}
          </div>

          <div className="editor-footer">
            <span>{c.outputStats(result.typeCount, outputLineCount)}</span>
            <span>TypeScript</span>
          </div>
        </section>
      </div>

      {/* Feedback banner */}
      {notice && (
        <div role="status" className="feedback success">
          <Info size={15} />
          <span>{notice}</span>
        </div>
      )}

      {/* Documentation Section (without eyebrow) */}
      <section className="workspace-docs">
        <div>
          <h2>{c.docsTitle}</h2>
          <p>{c.docsDesc}</p>
        </div>

        <div className="docs-details">
          <p>
            <Sparkles size={18} />
            <span>
              <strong>{c.extractTitle}</strong>
              {c.extractDesc}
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
