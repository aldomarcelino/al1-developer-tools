"use client";

import { useRef, useState } from "react";
import {
  ArrowLeftRight,
  FileCode2,
  FileOutput,
  Upload,
  Trash2,
  Sparkles,
} from "lucide-react";
import { useToolFile } from "@/hooks/use-tool-file";
import { useSnackbar } from "@/hooks/use-snackbar";
import { trackToolUsed } from "@/lib/browser/analytics";
import { ConverterEditor } from "./converter-editor";
import { ActionButton } from "@/components/ui/action-button";
import { Alert } from "@/components/ui/alert";
import { Snackbar } from "@/components/ui/snackbar";
import { ToolHeader } from "@/components/cummon/tool-header";
import { downloadBlob } from "@/lib/browser/download";
import { useI18n } from "@/lib/i18n/context";
import type { Conversion } from "../lib/yaml";
import type { ConfigFormat } from "../lib/config-format";
import shared from "@/styles/shared/toolkit.module.css";
import styles from "../styles.module.css";

const formats = [
  { value: "json", label: "JSON" },
  { value: "yaml", label: "YAML" },
  { value: "env", label: ".env" },
] as const;

const formatInfo = {
  json: { label: "JSON", placeholder: '{"NAME":"Ramu"}', mime: "application/json" },
  yaml: { label: "YAML", placeholder: "NAME: Ramu", mime: "application/yaml" },
  env: { label: ".env", placeholder: "NAME=Ramu", mime: "text/plain" },
};

const samples = {
  json: '{\n  "APP_NAME": "Ramupod",\n  "PORT": 3000,\n  "DEBUG": false\n}',
  yaml: "# App settings\nAPP_NAME: Ramupod\nPORT: 3000\nDEBUG: false\n",
  env: "# App settings\nAPP_NAME=Ramupod\nPORT=3000\nDEBUG=false\n",
};

function detectFormat(filename: string): ConfigFormat | undefined {
  if (/(^\.env(?:\.|$)|\.env$)/i.test(filename)) return "env";
  if (/\.(?:yaml|yml)$/i.test(filename)) return "yaml";
  if (/\.json$/i.test(filename)) return "json";
}

export function YamlWorkspace() {
  const { t } = useI18n();
  const c = t.jsonYamlConverter;
  const [from, setFrom] = useState<ConfigFormat>("json");
  const [to, setTo] = useState<ConfigFormat>("yaml");
  const [input, setInput] = useState("");
  const [result, setResult] = useState<Conversion | null>(null);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const [copied, setCopied] = useState<"input" | "output" | null>(null);
  const fileInput = useRef<HTMLInputElement>(null);
  const revision = useRef(0);
  const { snackbar, showSnackbar, dismissSnackbar } = useSnackbar();

  function invalidate() {
    revision.current++;
    setResult(null);
    setError("");
    setCopied(null);
  }

  async function runConversion(
    sourceText: string,
    sourceFormat: ConfigFormat,
    targetFormat: ConfigFormat,
    silent = false
  ) {
    invalidate();
    if (!sourceText.trim()) return;
    const id = revision.current;
    setLoading(true);
    try {
      const { convertConfig } = await import("../lib/config-format");
      const converted = convertConfig(sourceText, sourceFormat, targetFormat);
      if (id === revision.current) {
        setResult(converted);
        trackToolUsed("json-yaml-converter");
        if (!silent) {
          showSnackbar(
            sourceFormat === targetFormat ? c.formattedOk : c.convertedOk,
            "success"
          );
        }
      }
    } catch (cause) {
      if (id === revision.current) {
        setError(cause instanceof Error ? cause.message : c.conversionFailed);
      }
    } finally {
      setLoading(false);
    }
  }

  async function load(file?: File, selection?: { from: ConfigFormat; to: ConfigFormat }) {
    if (!file) return;
    invalidate();
    const id = revision.current;
    setLoading(true);
    try {
      if (file.size > 512 * 1024) throw new Error(c.fileLimitErr);
      const value = await file.text();
      if (id === revision.current) {
        setInput(value);
        const detected = detectFormat(file.name);
        if (selection) {
          setFrom(selection.from);
          setTo(selection.to);
        } else if (detected && detected !== from) {
          setFrom(detected);
          if (detected === to) setTo(from);
        }
        showSnackbar(c.fileOpened, "info");
      }
    } catch (cause) {
      if (id === revision.current) {
        setError(cause instanceof Error ? cause.message : c.readErr);
      }
    } finally {
      setLoading(false);
    }
  }

  useToolFile("json-yaml-converter", (source, mode) => {
    const [sourceFormat, outputFormat] = (mode ?? "json-to-yaml").split("-to-") as [
      ConfigFormat,
      ConfigFormat,
    ];
    void load(source, { from: sourceFormat, to: outputFormat });
  });

  async function copy(value: string, editor: "input" | "output") {
    try {
      await navigator.clipboard.writeText(value);
      setCopied(editor);
      showSnackbar(editor === "input" ? c.copiedInput : c.copiedResult, "success");
    } catch {
      showSnackbar(c.copyErr, "error");
    }
  }

  function download(value: string, format: ConfigFormat, name: string) {
    downloadBlob(
      new Blob([value], { type: formatInfo[format].mime + ";charset=utf-8" }),
      name + "." + format
    );
  }

  function handleSwap() {
    if (from === to) return;
    const nextFrom = to;
    const nextTo = from;
    const nextInput = result ? result.output : input;
    invalidate();
    setFrom(nextFrom);
    setTo(nextTo);
    setInput(nextInput);
    if (result && nextInput.trim()) {
      void runConversion(nextInput, nextFrom, nextTo, true);
    }
  }

  return (
    <div className={`workspace-page page-width ${shared.toolkit}`}>
      <ToolHeader
        toolSlug="json-yaml-converter"
        title={c.toolTitle}
        icon={<FileCode2 size={24} />}
      />

      <div className="workspace-toolbar">
        <div className="toolbar-group">
          <ActionButton
            variant="primary"
            loading={loading}
            disabled={!input.trim()}
            onClick={() => void runConversion(input, from, to)}
          >
            <FileOutput size={15} aria-hidden="true" />{" "}
            {from === to ? c.formatBtn : c.convertBtn}
          </ActionButton>
          <ActionButton
            disabled={loading || from === to}
            onClick={handleSwap}
            title={c.reverseTitle}
          >
            <ArrowLeftRight size={15} aria-hidden="true" /> {c.reverseBtn}
          </ActionButton>
        </div>
        <div className="toolbar-group">
          <ActionButton disabled={loading} onClick={() => fileInput.current?.click()}>
            <Upload size={15} aria-hidden="true" /> {c.openFile}
          </ActionButton>
          <ActionButton
            disabled={loading}
            onClick={() => {
              const sample = samples[from];
              setInput(sample);
              void runConversion(sample, from, to, true);
            }}
          >
            <Sparkles size={15} aria-hidden="true" /> {c.tryExample}
          </ActionButton>
          <ActionButton
            variant="danger"
            disabled={!input && !result && !error}
            onClick={() => {
              invalidate();
              setInput("");
            }}
          >
            <Trash2 size={15} aria-hidden="true" /> {c.clearBtn}
          </ActionButton>
          <input
            ref={fileInput}
            hidden
            type="file"
            accept=".json,.yaml,.yml,.env,.txt"
            onChange={(e) => {
              void load(e.target.files?.[0]);
              e.target.value = "";
            }}
          />
        </div>
      </div>

      <div className={styles.editorGrid}>
        <ConverterEditor
          label={`${formatInfo[from].label} ${c.inputSuffix}`}
          format={from}
          formatOptions={formats}
          onFormatChange={(nextFrom) => {
            invalidate();
            setFrom(nextFrom);
          }}
          value={input}
          placeholder={formatInfo[from].placeholder}
          dropHint={c.dropHint}
          copied={copied === "input"}
          onChange={(value) => {
            invalidate();
            setInput(value);
          }}
          onDropFile={(file) => void load(file)}
          onCopy={() => void copy(input, "input")}
          onDownload={() => download(input, from, "input")}
        />
        <ConverterEditor
          label={`${formatInfo[to].label} ${c.outputSuffix}`}
          format={to}
          formatOptions={formats}
          onFormatChange={(nextTo) => {
            setTo(nextTo);
            if (input.trim()) {
              void runConversion(input, from, nextTo, true);
            } else {
              invalidate();
            }
          }}
          value={result?.output ?? ""}
          placeholder={c.outputPlaceholder}
          readOnly
          copied={copied === "output"}
          onCopy={() => result && void copy(result.output, "output")}
          onDownload={() => result && download(result.output, to, "converted")}
        />
      </div>

      {error ? (
        <Alert variant="error" className={styles.statusAlert}>
          {error}
        </Alert>
      ) : null}

      <div className={styles.editorNotes}>
        {result?.warnings.map((warning) => (
          <Alert key={warning} variant="warning">
            {warning}
          </Alert>
        ))}
        <p className={shared.hint}>{c.noteText}</p>
      </div>

      <Snackbar snackbar={snackbar} onDismiss={dismissSnackbar} />
    </div>
  );
}
