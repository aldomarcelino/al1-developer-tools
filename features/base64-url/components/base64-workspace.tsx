"use client";

import { useToolText } from "@/hooks/use-tool-file";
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
  Link,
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

export function Base64Workspace() {
  const { t } = useI18n();
  const c = t.base64Url;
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
      setNoticeWithTimeout(c.loadedFile.replace("{name}", file.name));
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

  useToolText("base64-url", setInput);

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
              setNoticeWithTimeout(
                c.switchedMode.replace("{dir}", val === "encode" ? "Encode" : "Decode")
              );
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
              setNoticeWithTimeout(c.formatChanged.replace("{val}", val.toUpperCase()));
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
          {c.inputTab.replace("{lines}", String(inputLineCount))}
        </button>
        <button
          aria-pressed={mobileTab === "output"}
          onClick={() => setMobileTab("output")}
        >
          {c.outputTab.replace("{lines}", String(outputLineCount))}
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
              className="wrap"
              value={input}
              onChange={(event) => {
                setInput(event.target.value);
                if (event.target.value) trackToolUsed("base64-url");
              }}
              placeholder={
                direction === "encode"
                  ? c.encodePlaceholder
                  : c.decodePlaceholder.replace("{mode}", mode.toUpperCase())
              }
              spellCheck={false}
              aria-label={c.inputAria}
            />
          </div>
          <div className="editor-footer">
            <span>
              {c.statsLine
                .replace("{bytes}", String(result.inputBytes))
                .replace("{chars}", String(inputCharCount))
                .replace("{lines}", String(inputLineCount))}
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
                className="wrap"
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
              {c.statsLine
                .replace("{bytes}", String(result.outputBytes))
                .replace("{chars}", String(outputCharCount))
                .replace("{lines}", String(outputLineCount))}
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
            <Link size={18} />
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
