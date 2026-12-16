"use client";

import { TextField } from "@/components/ui/text-field";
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
  ScanSearch,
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

export function JsonToTsWorkspace() {
  const { t } = useI18n();
  const c = t.jsonToTypescript;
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
    setNoticeWithTimeout(c.downloaded.replace("{file}", a.download));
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
      setNoticeWithTimeout(c.loadedFile.replace("{name}", file.name));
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
      <ToolHeader
        toolSlug="json-to-typescript"
        title="JSON to TypeScript"
        icon={<Braces size={24} />}
      />

      {/* Workspace Toolbar */}
      <div className="workspace-toolbar">
        <div className="toolbar-group">
          {/* Root Interface Name */}
          <div className="jsonts-root-control">
            <TextField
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
              label={c.rootNameLabel}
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
            <span>
              {c.exportDefs} (<code>export</code>)
            </span>
          </label>

          <label>
            <Checkbox
              checked={readonlyProps}
              onChange={(e) => setReadonlyProps(e.target.checked)}
            />
            <span>
              {c.readonlyProps} (<code>readonly</code>)
            </span>
          </label>

          <label>
            <Checkbox
              checked={optionalProps}
              onChange={(e) => setOptionalProps(e.target.checked)}
            />
            <span>
              {c.optionalProps} (<code>?:</code>)
            </span>
          </label>
        </div>
      </div>

      {/* Mobile Tab Switcher */}
      <div className="mobile-editor-tabs">
        <button
          aria-pressed={mobileTab === "input"}
          onClick={() => setMobileTab("input")}
        >
          {c.jsonInputTab.replace("{n}", String(inputLineCount))}
        </button>
        <button
          aria-pressed={mobileTab === "output"}
          onClick={() => setMobileTab("output")}
        >
          {c.tsOutputTab.replace("{n}", String(result.typeCount))}
        </button>
      </div>

      {/* Dual Editor Panes */}
      <div className="editor-layout" data-editor-size="md">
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
            <span>
              {c.inputStats
                .replace("{chars}", String(inputCharCount))
                .replace("{lines}", String(inputLineCount))}
            </span>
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
            <span>
              {c.outputStats
                .replace("{types}", String(result.typeCount))
                .replace("{lines}", String(outputLineCount))}
            </span>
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
            <ScanSearch size={18} />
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
