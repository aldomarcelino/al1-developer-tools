"use client";

import { useToolFile } from "@/hooks/use-tool-file";
import React, { useMemo, useRef, useState, type DragEvent } from "react";
import {
  Code2,
  Copy,
  Check,
  Download,
  Upload,
  FileCode,
  Trash2,
  AlignLeft,
} from "lucide-react";
import { ToolHeader } from "@/components/cummon/tool-header";
import { ActionButton } from "@/components/ui/action-button";
import { Alert } from "@/components/ui/alert";
import { CodePreview } from "@/components/ui/code-preview";
import { SegmentedTabs } from "@/components/ui/segmented-tabs";
import { Snackbar } from "@/components/ui/snackbar";
import { useSnackbar } from "@/hooks/use-snackbar";
import { downloadBlob } from "@/lib/browser/download";
import { trackToolUsed } from "@/lib/browser/analytics";
import { useI18n } from "@/lib/i18n/context";
import { formatXml, minifyXml, validateXml } from "../lib/xml";
import shared from "@/styles/shared/toolkit.module.css";
import s from "../styles.module.css";

type XmlMode = "2" | "4" | "minify";

const SAMPLE_XML = `<?xml version="1.0" encoding="UTF-8"?>
<catalog><book id="bk101"><author>Gambardella, Matthew</author><title>XML Developer's Guide</title><price>44.95</price></book></catalog>`;

function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  return `${(bytes / 1024).toFixed(1)} KB`;
}

export function XmlWorkspace() {
  const { t } = useI18n();
  const copy = t.xmlFormatter;
  const [mode, setMode] = useState<XmlMode>("2");
  const [input, setInput] = useState(SAMPLE_XML);
  const [output, setOutput] = useState(() => formatXml(SAMPLE_XML, 2));
  const [copiedSide, setCopiedSide] = useState<"input" | "output" | null>(null);
  const [dragging, setDragging] = useState(false);
  const fileInput = useRef<HTMLInputElement>(null);
  const { snackbar, showSnackbar, dismissSnackbar } = useSnackbar();

  const validation = useMemo(() => validateXml(input), [input]);

  const applyTransform = (source: string, targetMode: XmlMode, silent = false) => {
    try {
      const next =
        targetMode === "minify"
          ? minifyXml(source)
          : formatXml(source, Number(targetMode));
      setOutput(next);
      trackToolUsed("xml-formatter");
      if (!silent) {
        showSnackbar(
          targetMode === "minify" ? copy.minifiedNotice : copy.formattedNotice,
          "success"
        );
      }
    } catch (err) {
      if (!silent) {
        showSnackbar(err instanceof Error ? err.message : copy.invalidXml, "error");
      }
    }
  };

  const handleCopy = async (text: string, side: "input" | "output") => {
    if (!text) return;
    try {
      await navigator.clipboard.writeText(text);
      setCopiedSide(side);
      showSnackbar(copy.xmlCopied, "success");
    } catch {
      // Ignore clipboard failures in restricted environments
    }
  };

  const handleDownload = (text: string, filename: string) => {
    if (!text) return;
    downloadBlob(new Blob([text], { type: "application/xml;charset=utf-8" }), filename);
  };

  const loadFile = async (file?: File) => {
    if (!file) return;
    if (file.size > 512 * 1024) {
      showSnackbar(copy.fileLimitErr, "error");
      return;
    }
    const text = await file.text();
    setInput(text);
    setCopiedSide(null);
    if (validateXml(text).valid) {
      applyTransform(text, mode, true);
    } else {
      setOutput("");
    }
    showSnackbar(copy.fileOpened, "info");
  };

  const handleDragOver = (event: DragEvent<HTMLElement>) => {
    event.preventDefault();
    setDragging(true);
  };

  const handleDragLeave = (event: DragEvent<HTMLElement>) => {
    if (!event.currentTarget.contains(event.relatedTarget as Node | null)) {
      setDragging(false);
    }
  };

  const handleDrop = (event: DragEvent<HTMLElement>) => {
    event.preventDefault();
    setDragging(false);
    const file = event.dataTransfer.files?.[0];
    if (file) void loadFile(file);
  };

  const inputLines = input ? input.split(/\r\n|\r|\n/).length : 0;
  const outputLines = output ? output.split(/\r\n|\r|\n/).length : 0;
  const inputBytes = new Blob([input]).size;
  const outputBytes = new Blob([output]).size;

  const modeOptions = [
    { value: "2" as const, label: copy.spaces2 },
    { value: "4" as const, label: copy.spaces4 },
    { value: "minify" as const, label: copy.minify },
  ];

  useToolFile("xml-formatter", (file) => void loadFile(file));

  return (
    <div className={`workspace-page page-width ${shared.toolkit}`}>
      <ToolHeader
        title={copy.title}
        toolSlug="xml-formatter"
        icon={<Code2 size={22} />}
      />

      <div className="workspace-toolbar">
        <div className="toolbar-group">
          <ActionButton
            variant="primary"
            disabled={!input.trim()}
            onClick={() => applyTransform(input, mode)}
          >
            <AlignLeft size={15} aria-hidden="true" />{" "}
            {mode === "minify" ? copy.minify : copy.formatSpaces.replace("{n}", mode)}
          </ActionButton>
          <SegmentedTabs
            size="sm"
            value={mode}
            options={modeOptions}
            ariaLabel={copy.title}
            onChange={(nextMode) => {
              setMode(nextMode);
              if (input.trim() && validation.valid) {
                applyTransform(input, nextMode, true);
              }
            }}
          />
        </div>

        <div className="toolbar-group">
          <ActionButton onClick={() => fileInput.current?.click()}>
            <Upload size={15} aria-hidden="true" /> {copy.openFile}
          </ActionButton>
          <ActionButton
            onClick={() => {
              setInput(SAMPLE_XML);
              setCopiedSide(null);
              applyTransform(SAMPLE_XML, mode, true);
            }}
          >
            <FileCode size={15} aria-hidden="true" /> {copy.tryExample}
          </ActionButton>
          <ActionButton
            variant="danger"
            disabled={!input && !output}
            onClick={() => {
              setInput("");
              setOutput("");
              setCopiedSide(null);
            }}
          >
            <Trash2 size={15} aria-hidden="true" /> {copy.clear}
          </ActionButton>
          <input
            ref={fileInput}
            hidden
            type="file"
            accept=".xml,.svg,.xhtml,.plist,.txt"
            onChange={(e) => {
              void loadFile(e.target.files?.[0]);
              e.target.value = "";
            }}
          />
        </div>
      </div>

      <div className={s.editorGrid}>
        <section
          className={[s.editorPanel, dragging && s.editorPanelDrag]
            .filter(Boolean)
            .join(" ")}
          aria-label={copy.xmlInputAria}
          onDragOver={handleDragOver}
          onDragLeave={handleDragLeave}
          onDrop={handleDrop}
        >
          {dragging ? <div className={s.dropOverlay}>{copy.dropHint}</div> : null}
          <div className={s.editorHeader}>
            <span className={s.sectionPill}>{copy.inputLabel}</span>
            <div className={s.editorActions}>
              <ActionButton
                variant="ghost"
                size="sm"
                iconOnly
                disabled={!input}
                success={copiedSide === "input"}
                title={copy.copyOutput}
                aria-label={`Copy ${copy.inputLabel}`}
                onClick={() => void handleCopy(input, "input")}
              >
                {copiedSide === "input" ? (
                  <Check size={15} aria-hidden="true" />
                ) : (
                  <Copy size={15} aria-hidden="true" />
                )}
              </ActionButton>
              <ActionButton
                variant="ghost"
                size="sm"
                iconOnly
                disabled={!input}
                title={copy.download}
                aria-label={`${copy.download} ${copy.inputLabel}`}
                onClick={() => handleDownload(input, "input.xml")}
              >
                <Download size={15} aria-hidden="true" />
              </ActionButton>
            </div>
          </div>
          <textarea
            className={s.textarea}
            value={input}
            spellCheck={false}
            onChange={(e) => {
              setInput(e.target.value);
              setCopiedSide(null);
            }}
            aria-label={copy.xmlInputAria}
          />
          <div className={s.editorFooter}>
            <span>
              {inputLines.toLocaleString()} {copy.linesLabel} ·{" "}
              {input.length.toLocaleString()} {copy.charsLabel}
            </span>
            <span>{copy.editable}</span>
          </div>
        </section>

        <section className={s.editorPanel} aria-label={copy.xmlOutputAria}>
          <div className={s.editorHeader}>
            <span className={[s.sectionPill, s.sectionPillOutput].join(" ")}>
              {copy.outputLabel}
            </span>
            <div className={s.editorActions}>
              <ActionButton
                variant="ghost"
                size="sm"
                iconOnly
                disabled={!output}
                success={copiedSide === "output"}
                title={copy.copyOutput}
                aria-label={copy.copyOutput}
                onClick={() => void handleCopy(output, "output")}
              >
                {copiedSide === "output" ? (
                  <Check size={15} aria-hidden="true" />
                ) : (
                  <Copy size={15} aria-hidden="true" />
                )}
              </ActionButton>
              <ActionButton
                variant="ghost"
                size="sm"
                iconOnly
                disabled={!output}
                title={copy.download}
                aria-label={`${copy.download} ${copy.outputLabel}`}
                onClick={() => handleDownload(output, "formatted.xml")}
              >
                <Download size={15} aria-hidden="true" />
              </ActionButton>
            </div>
          </div>
          <CodePreview
            language="xml"
            value={output}
            ariaLabel={copy.xmlOutputAria}
            className={s.outputPreview}
          />
          <div className={s.editorFooter}>
            <span>
              {outputLines.toLocaleString()} {copy.linesLabel} ·{" "}
              {output.length.toLocaleString()} {copy.charsLabel}
            </span>
            <span>{copy.readOnly}</span>
          </div>
        </section>
      </div>

      <Alert
        variant={validation.valid ? "success" : "error"}
        role="status"
        className={s.statusAlert}
        action={
          output ? (
            <span className={s.sizePill}>
              {formatBytes(inputBytes)} → {formatBytes(outputBytes)}
            </span>
          ) : undefined
        }
      >
        {validation.valid ? (
          copy.wellFormed
        ) : (
          <>
            {validation.line
              ? copy.lineCol
                  .replace("{line}", String(validation.line))
                  .replace("{col}", String(validation.col ?? 0))
              : ""}
            {validation.errorMessage}
          </>
        )}
      </Alert>

      <Snackbar snackbar={snackbar} onDismiss={dismissSnackbar} />
    </div>
  );
}
