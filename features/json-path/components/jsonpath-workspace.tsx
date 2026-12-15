"use client";

import { useToolFile } from "@/hooks/use-tool-file";
import React, { useMemo, useRef, useState, type DragEvent } from "react";
import {
  SearchCode,
  Copy,
  Check,
  Download,
  Upload,
  FileJson,
  Trash2,
  AlignLeft,
} from "lucide-react";
import { ToolHeader } from "@/components/cummon/tool-header";
import { ActionButton } from "@/components/ui/action-button";
import { Alert } from "@/components/ui/alert";
import { SegmentedTabs } from "@/components/ui/segmented-tabs";
import { TextField } from "@/components/ui/text-field";
import { Snackbar } from "@/components/ui/snackbar";
import { useSnackbar } from "@/hooks/use-snackbar";
import { downloadBlob } from "@/lib/browser/download";
import { trackToolUsed } from "@/lib/browser/analytics";
import { useI18n } from "@/lib/i18n/context";
import { evaluateJsonPath, inferJsonSchema } from "../lib/jsonpath";
import shared from "@/styles/shared/toolkit.module.css";
import s from "../styles.module.css";

const SAMPLE_JSON = `{
  "store": {
    "book": [
      { "title": "Sayings of the Century", "price": 8.95 },
      { "title": "Sword of Honour", "price": 12.99 }
    ],
    "bicycle": { "color": "red", "price": 19.95 }
  }
}`;

const QUICK_PATHS = [
  "$.store.book[*].title",
  "$..price",
  "$.store.book[0]",
  "$.store.*",
] as const;

export function JsonPathWorkspace() {
  const { t } = useI18n();
  const copy = t.jsonPath;
  const [mode, setMode] = useState<"jsonpath" | "schema">("jsonpath");
  const [jsonInput, setJsonInput] = useState(SAMPLE_JSON);
  const [pathExpr, setPathExpr] = useState("$.store.book[*].title");
  const [copiedSide, setCopiedSide] = useState<"input" | "output" | null>(null);
  const [dragging, setDragging] = useState(false);
  const fileInput = useRef<HTMLInputElement>(null);
  const { snackbar, showSnackbar, dismissSnackbar } = useSnackbar();

  const output = useMemo(() => {
    if (!jsonInput.trim()) {
      return { text: "", matchCount: 0, error: null as string | null };
    }
    try {
      const data = JSON.parse(jsonInput);
      if (mode === "schema") {
        return {
          text: JSON.stringify(inferJsonSchema(data), null, 2),
          matchCount: 0,
          error: null,
        };
      }
      const matches = evaluateJsonPath(data, pathExpr);
      return {
        text: JSON.stringify(matches, null, 2),
        matchCount: matches.length,
        error: null,
      };
    } catch (err) {
      return {
        text: "",
        matchCount: 0,
        error: err instanceof Error ? err.message : copy.invalidInput,
      };
    }
  }, [jsonInput, mode, pathExpr, copy.invalidInput]);

  const handleCopy = async (text: string, side: "input" | "output") => {
    if (!text) return;
    try {
      await navigator.clipboard.writeText(text);
      setCopiedSide(side);
      trackToolUsed("json-path");
      showSnackbar(copy.outputCopied, "success");
    } catch {
      // Ignore clipboard failures in restricted environments
    }
  };

  const handleDownload = (text: string, filename: string) => {
    if (!text) return;
    downloadBlob(new Blob([text], { type: "application/json;charset=utf-8" }), filename);
  };

  const handleFormatJson = () => {
    try {
      const parsed = JSON.parse(jsonInput);
      setJsonInput(JSON.stringify(parsed, null, 2));
      setCopiedSide(null);
      trackToolUsed("json-path");
    } catch {
      // Invalid JSON is already surfaced in Alert
    }
  };

  const loadFile = async (file?: File) => {
    if (!file) return;
    if (file.size > 512 * 1024) {
      showSnackbar(copy.fileLimitErr, "error");
      return;
    }
    const text = await file.text();
    setJsonInput(text);
    setCopiedSide(null);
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

  const modeOptions = [
    { value: "jsonpath" as const, label: copy.jsonpathQuery },
    { value: "schema" as const, label: copy.inferSchema },
  ];

  const inputLines = jsonInput ? jsonInput.split(/\r\n|\r|\n/).length : 0;
  const outputLines = output.text ? output.text.split(/\r\n|\r|\n/).length : 0;

  useToolFile("json-path", (file) => void loadFile(file));

  return (
    <div className={`workspace-page page-width ${shared.toolkit}`}>
      <ToolHeader
        title={copy.title}
        toolSlug="json-path"
        icon={<SearchCode size={22} />}
      />

      <div className="workspace-toolbar">
        <div className="toolbar-group">
          <SegmentedTabs
            size="sm"
            value={mode}
            options={modeOptions}
            ariaLabel={copy.title}
            onChange={(nextMode) => {
              setMode(nextMode);
              setCopiedSide(null);
            }}
          />
        </div>
        <div className="toolbar-group">
          <ActionButton onClick={() => fileInput.current?.click()}>
            <Upload size={15} aria-hidden="true" /> {copy.openFile}
          </ActionButton>
          <ActionButton disabled={!jsonInput.trim()} onClick={handleFormatJson}>
            <AlignLeft size={15} aria-hidden="true" /> {copy.formatJson}
          </ActionButton>
          <ActionButton
            onClick={() => {
              setJsonInput(SAMPLE_JSON);
              setPathExpr("$.store.book[*].title");
              setCopiedSide(null);
            }}
          >
            <FileJson size={15} aria-hidden="true" /> {copy.tryExample}
          </ActionButton>
          <ActionButton
            variant="danger"
            disabled={!jsonInput}
            onClick={() => {
              setJsonInput("");
              setCopiedSide(null);
            }}
          >
            <Trash2 size={15} aria-hidden="true" /> {copy.clear}
          </ActionButton>
          <input
            ref={fileInput}
            hidden
            type="file"
            accept=".json,.txt"
            onChange={(e) => {
              void loadFile(e.target.files?.[0]);
              e.target.value = "";
            }}
          />
        </div>
      </div>

      {mode === "jsonpath" ? (
        <section className={s.queryCard}>
          <TextField
            variant="basic"
            label={copy.pathLabel}
            mono
            value={pathExpr}
            onChange={(e) => {
              setPathExpr(e.target.value);
              setCopiedSide(null);
              trackToolUsed("json-path");
            }}
            placeholder="$.store.book[*].title"
            aria-label={copy.pathAria}
            hint={copy.pathHint}
          />
          <div className={s.presetRow}>
            <span className={s.presetLabel}>{copy.quickPaths}:</span>
            {QUICK_PATHS.map((preset) => {
              const active = pathExpr === preset;
              return (
                <button
                  key={preset}
                  type="button"
                  aria-pressed={active}
                  className={[s.presetChip, active && s.presetChipActive]
                    .filter(Boolean)
                    .join(" ")}
                  onClick={() => {
                    setPathExpr(preset);
                    setCopiedSide(null);
                    trackToolUsed("json-path");
                  }}
                >
                  {preset}
                </button>
              );
            })}
          </div>
        </section>
      ) : null}

      <div className={s.editorGrid}>
        <section
          className={[s.editorPanel, dragging && s.editorPanelDrag]
            .filter(Boolean)
            .join(" ")}
          aria-label={copy.jsonInputAria}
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
                disabled={!jsonInput}
                success={copiedSide === "input"}
                title={copy.copyOutput}
                aria-label={`Copy ${copy.inputLabel}`}
                onClick={() => void handleCopy(jsonInput, "input")}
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
                disabled={!jsonInput}
                title={copy.download}
                aria-label={`${copy.download} ${copy.inputLabel}`}
                onClick={() => handleDownload(jsonInput, "input.json")}
              >
                <Download size={15} aria-hidden="true" />
              </ActionButton>
            </div>
          </div>
          <textarea
            className={s.textarea}
            value={jsonInput}
            spellCheck={false}
            onChange={(e) => {
              setJsonInput(e.target.value);
              setCopiedSide(null);
            }}
            aria-label={copy.jsonInputAria}
          />
          <div className={s.editorFooter}>
            <span>
              {inputLines.toLocaleString()} {copy.linesLabel} ·{" "}
              {jsonInput.length.toLocaleString()} {copy.charsLabel}
            </span>
            <span>{copy.editable}</span>
          </div>
        </section>

        <section className={s.editorPanel} aria-label={copy.outputAria}>
          <div className={s.editorHeader}>
            <span className={[s.sectionPill, s.sectionPillOutput].join(" ")}>
              {mode === "schema" ? copy.outputSchemaLabel : copy.outputQueryLabel}
            </span>
            <div className={s.editorActions}>
              <ActionButton
                variant="ghost"
                size="sm"
                iconOnly
                disabled={!output.text}
                success={copiedSide === "output"}
                title={copy.copyOutput}
                aria-label={copy.copyOutput}
                onClick={() => void handleCopy(output.text, "output")}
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
                disabled={!output.text}
                title={copy.download}
                aria-label={`${copy.download} ${
                  mode === "schema" ? copy.outputSchemaLabel : copy.outputQueryLabel
                }`}
                onClick={() =>
                  handleDownload(
                    output.text,
                    mode === "schema" ? "schema.json" : "matches.json"
                  )
                }
              >
                <Download size={15} aria-hidden="true" />
              </ActionButton>
            </div>
          </div>
          <textarea
            className={s.textarea}
            readOnly
            value={output.text}
            spellCheck={false}
            aria-label={copy.outputAria}
          />
          <div className={s.editorFooter}>
            <span>
              {outputLines.toLocaleString()} {copy.linesLabel} ·{" "}
              {output.text.length.toLocaleString()} {copy.charsLabel}
            </span>
            <span>{copy.readOnly}</span>
          </div>
        </section>
      </div>

      {output.error ? (
        <Alert variant="error" className={s.statusAlert}>
          {output.error}
        </Alert>
      ) : jsonInput.trim() ? (
        <Alert
          variant="success"
          className={s.statusAlert}
          action={
            mode === "jsonpath" ? (
              <span className={s.matchPill}>{output.matchCount}</span>
            ) : undefined
          }
        >
          {mode === "jsonpath"
            ? copy.matchesFound.replace("{count}", String(output.matchCount))
            : copy.schemaReady}
        </Alert>
      ) : null}

      <Snackbar snackbar={snackbar} onDismiss={dismissSnackbar} />
    </div>
  );
}
