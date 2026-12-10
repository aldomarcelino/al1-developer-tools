"use client";

import { trackToolUsed } from "@/lib/browser/analytics";

import styles from "../styles.module.css";

import { useNotice } from "@/hooks/use-notice";
import { Checkbox } from "@/components/ui/checkbox";
import { ActionButton } from "@/components/ui/action-button";

import { useMemo, useRef, useState } from "react";
import {
  AlertTriangle,
  ArrowLeftRight,
  Binary,
  Check,
  Copy,
  Download,
  Info,
  ShieldCheck,
  Sparkles,
  Trash2,
  Upload,
} from "lucide-react";
import {
  EncodingDirection,
  EncodingMode,
  processEncoding,
  sampleBase64Plain,
} from "@/features/base64-url/lib/base64-url";
import { CustomSelect } from "@/components/ui/custom-select";
import { ToolHeader } from "@/components/cummon/tool-header";
import { SegmentedTabs } from "@/components/ui/segmented-tabs";
import { useI18n } from "@/lib/i18n/context";

const copyByLocale = {
  en: {
    initialNotice: "Base64 encoder ready.",
    swappedNotice: "Swapped input with output and toggled direction.",
    cannotSwapNotice: "Cannot swap: output is empty or has error.",
    copiedNotice: "Copied output to clipboard.",
    copyErrorNotice: "Failed to copy output.",
    downloadedNotice: "Downloaded output file.",
    fileTooLarge: "Please choose a file smaller than 2 MB.",
    loadedFile: (name: string) => `Loaded "${name}".`,
    readError: "Could not read uploaded file.",
    switchedMode: (dir: EncodingDirection) =>
      `Switched to ${dir === "encode" ? "Encode" : "Decode"} mode.`,
    encodeLabel: "Encode",
    encodeTitle: "Encode plaintext to encoded format",
    decodeLabel: "Decode",
    decodeTitle: "Decode encoded format back to plaintext",
    formatLabel: "Format",
    formatChanged: (val: string) => `Format set to ${val.toUpperCase()}.`,
    formatOptions: [
      { value: "base64", label: "Base64 Standard" },
      { value: "base64url", label: "Base64URL (URL-Safe)" },
      { value: "url", label: "URL Percent-Encoding" },
      { value: "hex", label: "Hexadecimal (Hex)" },
    ],
    swapTitle: "Swap input and output values",
    swap: "Swap",
    copyTitle: "Copy output to clipboard",
    copied: "Copied!",
    copy: "Copy",
    downloadTitle: "Download result as text file",
    download: "Download",
    lineByLine: "Process line-by-line",
    stripPadding: "Strip padding (=)",
    encodeAllChars: "Encode all special characters (Component mode)",
    inputTab: (lines: number) => `Input (${lines} lines)`,
    outputTab: (lines: number) => `Output (${lines} lines)`,
    inputHeader: "Input",
    plainText: "PLAIN TEXT",
    uploadTitle: "Upload file into input",
    clearTitle: "Clear input",
    encodePlaceholder: "Type or paste text to encode...",
    decodePlaceholder: (mode: string) => `Paste ${mode.toUpperCase()} encoded string to decode...`,
    inputAria: "Input content",
    statsLine: (bytes: number, chars: number, lines: number) =>
      `${bytes} bytes · ${chars} chars · ${lines} lines`,
    outputHeader: "Output",
    decodedText: "DECODED TEXT",
    copiedOutput: "Copied output",
    copyOutput: "Copy output",
    outputPlaceholder: "Encoded or decoded output will appear here...",
    outputAria: "Output content",
    decodingError: "Decoding Error",
    docsTitle: "Safe, Fast & UTF-8 Compliant Encoding",
    docsDesc:
      "Standard browser encoding tools often fail on non-ASCII characters or corrupt emojis. This workspace implements full UTF-8 byte streams, ensuring your accents, symbols, and multilingual payloads stay intact.",
    base64UrlTitle: "Base64URL Safe (RFC 4648 §5)",
    base64UrlDesc:
      "Converts standard Base64 characters into URL and filename safe representations by substituting + with - and / with _, preventing accidental URL parsing breaks.",
    privacyTitle: "100% Client-Side Privacy",
    privacyDesc:
      "None of your sensitive payloads or API keys are transmitted across the network. All conversions occur locally in your browser memory.",
  },
  id: {
    initialNotice: "Encoder Base64 siap digunakan.",
    swappedNotice: "Input dan output ditukar serta arah konversi dibalik.",
    cannotSwapNotice: "Tidak dapat menukar: output kosong atau terdapat error.",
    copiedNotice: "Output berhasil disalin ke clipboard.",
    copyErrorNotice: "Gagal menyalin output.",
    downloadedNotice: "File output berhasil diunduh.",
    fileTooLarge: "Pilih file yang lebih kecil dari 2 MB.",
    loadedFile: (name: string) => `Berhasil memuat "${name}".`,
    readError: "Tidak dapat membaca file yang diunggah.",
    switchedMode: (dir: EncodingDirection) =>
      `Beralih ke mode ${dir === "encode" ? "Encode" : "Decode"}.`,
    encodeLabel: "Encode",
    encodeTitle: "Ubah teks biasa ke format terenkode",
    decodeLabel: "Decode",
    decodeTitle: "Kembalikan format terenkode ke teks biasa",
    formatLabel: "Format",
    formatChanged: (val: string) => `Format diatur ke ${val.toUpperCase()}.`,
    formatOptions: [
      { value: "base64", label: "Base64 Standar" },
      { value: "base64url", label: "Base64URL (Aman untuk URL)" },
      { value: "url", label: "URL Percent-Encoding" },
      { value: "hex", label: "Heksadesimal (Hex)" },
    ],
    swapTitle: "Tukar nilai input dan output",
    swap: "Tukar",
    copyTitle: "Salin output ke clipboard",
    copied: "Tersalin!",
    copy: "Salin",
    downloadTitle: "Unduh hasil sebagai file teks",
    download: "Unduh",
    lineByLine: "Proses baris demi baris",
    stripPadding: "Hapus padding (=)",
    encodeAllChars: "Encode semua karakter khusus (Mode komponen)",
    inputTab: (lines: number) => `Input (${lines} baris)`,
    outputTab: (lines: number) => `Output (${lines} baris)`,
    inputHeader: "Input",
    plainText: "TEKS BIASA",
    uploadTitle: "Unggah file ke input",
    clearTitle: "Bersihkan input",
    encodePlaceholder: "Ketik atau tempel teks untuk di-encode...",
    decodePlaceholder: (mode: string) => `Tempel string ${mode.toUpperCase()} untuk di-decode...`,
    inputAria: "Konten input",
    statsLine: (bytes: number, chars: number, lines: number) =>
      `${bytes} byte · ${chars} karakter · ${lines} baris`,
    outputHeader: "Output",
    decodedText: "TEKS HASIL DECODE",
    copiedOutput: "Output tersalin",
    copyOutput: "Salin output",
    outputPlaceholder: "Hasil encode atau decode akan muncul di sini...",
    outputAria: "Konten output",
    decodingError: "Error Decode",
    docsTitle: "Encoding Aman, Cepat & Mendukung Penuh UTF-8",
    docsDesc:
      "Alat encoding browser standar sering gagal menangani karakter non-ASCII atau merusak emoji. Workspace ini memakai aliran byte UTF-8 penuh agar aksen, simbol, dan teks multibahasa tetap utuh.",
    base64UrlTitle: "Base64URL Aman (RFC 4648 §5)",
    base64UrlDesc:
      "Mengubah karakter Base64 standar menjadi format aman untuk URL dan nama file dengan mengganti + menjadi - dan / menjadi _.",
    privacyTitle: "100% Privasi di Sisi Klien",
    privacyDesc:
      "Tidak ada payload sensitif atau API key Anda yang dikirim melalui jaringan. Semua konversi berjalan lokal di memori browser.",
  },
} as const;

export function Base64Workspace() {
  const { locale } = useI18n();
  const c = copyByLocale[locale];
  const [mode, setMode] = useState<EncodingMode>("base64");
  const [direction, setDirection] = useState<EncodingDirection>("encode");
  const [input, setInput] = useState(sampleBase64Plain);
  const [lineByLine, setLineByLine] = useState(false);
  const [stripPadding, setStripPadding] = useState(false);
  const [encodeAllCharacters, setEncodeAllCharacters] = useState(true);
  const [copied, setCopied] = useState(false);
  const [notice, setNoticeWithTimeout] = useNotice(c.initialNotice);
  const [mobileTab, setMobileTab] = useState<"input" | "output">("input");

  const fileInputRef = useRef<HTMLInputElement>(null);

  const result = useMemo(
    () =>
      processEncoding(input, mode, direction, {
        lineByLine,
        stripPadding,
        encodeAllCharacters,
      }),
    [input, mode, direction, lineByLine, stripPadding, encodeAllCharacters]
  );

  const handleSwap = () => {
    if (result.success && result.output) {
      setInput(result.output);
      setDirection((prev) => (prev === "encode" ? "decode" : "encode"));
      setNoticeWithTimeout(c.swappedNotice);
    } else {
      setNoticeWithTimeout(c.cannotSwapNotice);
    }
  };

  const handleCopy = async () => {
    if (!result.output) return;
    try {
      await navigator.clipboard.writeText(result.output);
      trackToolUsed("base64-url");
      setCopied(true);
      setNoticeWithTimeout(c.copiedNotice);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      setNoticeWithTimeout(c.copyErrorNotice);
    }
  };

  const handleDownload = () => {
    if (!result.output) return;
    const blob = new Blob([result.output], {
      type: "text/plain;charset=utf-8",
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `${mode}-${direction}-${Date.now()}.txt`;
    a.click();
    URL.revokeObjectURL(url);
    setNoticeWithTimeout(c.downloadedNotice);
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
      setInput(text);
      setNoticeWithTimeout(c.loadedFile(file.name));
    } catch {
      setNoticeWithTimeout(c.readError);
    } finally {
      if (fileInputRef.current) fileInputRef.current.value = "";
    }
  };

  const inputCharCount = input.length;
  const inputLineCount = input ? input.split("\n").length : 0;
  const outputCharCount = result.output.length;
  const outputLineCount = result.output ? result.output.split("\n").length : 0;

  return (
    <div className={`workspace-page page-width ${styles.scope}`}>
      <input
        ref={fileInputRef}
        type="file"
        style={{ display: "none" }}
        onChange={handleFileUpload}
      />

      {/* Reusable Tool Header (Breadcrumb & Heading) */}
      <ToolHeader toolSlug="base64-url" title="Base64 & URL" icon={<Binary size={24} />} />

      {/* Workspace Toolbar */}
      <div className="workspace-toolbar">
        <div className="toolbar-group">
          {/* Direction Toggle (Encode vs Decode) */}
          <SegmentedTabs<EncodingDirection>
            value={direction}
            onChange={(val) => {
              setDirection(val);
              setNoticeWithTimeout(c.switchedMode(val));
            }}
            options={[
              {
                value: "encode",
                label: c.encodeLabel,
                title: c.encodeTitle,
              },
              {
                value: "decode",
                label: c.decodeLabel,
                title: c.decodeTitle,
              },
            ]}
          />

          {/* Mode Selector */}
          <CustomSelect
            label={c.formatLabel}
            value={mode}
            onChange={(val) => {
              setMode(val as EncodingMode);
              setNoticeWithTimeout(c.formatChanged(val));
            }}
            options={[...c.formatOptions]}
          />

          <ActionButton
            variant="secondary"
            onClick={handleSwap}
            title={c.swapTitle}
          >
            <ArrowLeftRight size={14} />
            {c.swap}
          </ActionButton>
        </div>

        {/* Toolbar Right: Copy & Download Output */}
        <div className="toolbar-group">
          <ActionButton
            variant="secondary"
            success={copied}
            onClick={handleCopy}
            disabled={!result.output || !result.success}
            title={c.copyTitle}
          >
            {copied ? <Check size={14} /> : <Copy size={14} />}
            {copied ? c.copied : c.copy}
          </ActionButton>
          <ActionButton
            variant="primary"
            onClick={handleDownload}
            disabled={!result.output || !result.success}
            title={c.downloadTitle}
          >
            <Download size={14} />
            {c.download}
          </ActionButton>
        </div>
      </div>

      {/* Options Bar */}
      <div className="markdown-format-toolbar">
        <div className="base64-toolbar-options">
          <label className="base64-checkbox-label">
            <Checkbox
              checked={lineByLine}
              onChange={(e) => setLineByLine(e.target.checked)}
            />
            <span>{c.lineByLine}</span>
          </label>

          {(mode === "base64" || mode === "base64url") && direction === "encode" && (
            <label className="base64-checkbox-label">
              <Checkbox
                checked={stripPadding}
                onChange={(e) => setStripPadding(e.target.checked)}
              />
              <span>{c.stripPadding}</span>
            </label>
          )}

          {mode === "url" && direction === "encode" && (
            <label className="base64-checkbox-label">
              <Checkbox
                checked={encodeAllCharacters}
                onChange={(e) => setEncodeAllCharacters(e.target.checked)}
              />
              <span>{c.encodeAllChars}</span>
            </label>
          )}
        </div>
      </div>

      {/* Mobile Tab Switcher */}
      <div className="mobile-editor-tabs">
        <button
          aria-pressed={mobileTab === "input"}
          onClick={() => setMobileTab("input")}
        >
          {c.inputTab(inputLineCount)}
        </button>
        <button
          aria-pressed={mobileTab === "output"}
          onClick={() => setMobileTab("output")}
        >
          {c.outputTab(outputLineCount)}
        </button>
      </div>

      {/* Dual Editor Panes */}
      <div className="editor-layout" style={{ minHeight: "480px", height: "520px" }}>
        {/* Left Pane: Input */}
        <section
          className={`editor-pane ${mobileTab === "input" ? "mobile-active" : ""}`}
        >
          <div className="editor-header">
            <span>
              <span className="pane-dot" />
              {c.inputHeader}{" "}
              <small>{direction === "encode" ? c.plainText : mode.toUpperCase()}</small>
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
                onClick={() => setInput("")}
                title={c.clearTitle}
              >
                <Trash2 size={14} />
              </ActionButton>
            </div>
          </div>
          <div className="editor-body" style={{ height: "100%", flex: 1 }}>
            <textarea
              value={input}
              onChange={(event) => {
                setInput(event.target.value);
                if (event.target.value) trackToolUsed("base64-url");
              }}
              placeholder={
                direction === "encode"
                  ? c.encodePlaceholder
                  : c.decodePlaceholder(mode)
              }
              spellCheck={false}
              aria-label={c.inputAria}
            />
          </div>
          <div className="editor-footer">
            <span>
              {c.statsLine(result.inputBytes, inputCharCount, inputLineCount)}
            </span>
            <span>{c.inputHeader}</span>
          </div>
        </section>

        {/* Right Pane: Output */}
        <section
          className={`editor-pane ${mobileTab === "output" ? "mobile-active" : ""}`}
        >
          <div className="editor-header">
            <span>
              <span className="pane-dot green" />
              {c.outputHeader}{" "}
              <small>
                {direction === "encode" ? mode.toUpperCase() : c.decodedText}
              </small>
            </span>
            <div className="editor-actions">
              <ActionButton
                variant="ghost"
                size="sm"
                iconOnly
                success={copied}
                onClick={handleCopy}
                disabled={!result.output}
                title={copied ? c.copiedOutput : c.copyOutput}
                aria-label={copied ? c.copiedOutput : c.copyOutput}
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
                value={result.output}
                readOnly
                placeholder={c.outputPlaceholder}
                spellCheck={false}
                aria-label={c.outputAria}
              />
            ) : (
              <div className="base64-error-box">
                <AlertTriangle size={18} />
                <div>
                  <strong>{c.decodingError}</strong>
                  <div style={{ marginTop: "4px" }}>{result.error}</div>
                </div>
              </div>
            )}
          </div>

          <div className="editor-footer">
            <span>
              {c.statsLine(result.outputBytes, outputCharCount, outputLineCount)}
            </span>
            <span style={{ display: "inline-flex", alignItems: "center", gap: "8px" }}>
              {result.success && result.inputBytes > 0 && (
                <span className="base64-ratio-badge">
                  {result.outputBytes >= result.inputBytes ? "+" : ""}
                  {(
                    ((result.outputBytes - result.inputBytes) / result.inputBytes) *
                    100
                  ).toFixed(0)}
                  %
                </span>
              )}
              <span>{c.outputHeader}</span>
            </span>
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
              <strong>{c.base64UrlTitle}</strong>
              {c.base64UrlDesc}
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
