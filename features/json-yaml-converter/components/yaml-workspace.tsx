"use client";

import { useToolFile } from "@/hooks/use-tool-file";

import { trackToolUsed } from "@/lib/browser/analytics";

import { useRef, useState } from "react";
import {
  ArrowLeftRight,
  FileCode2,
  FileOutput,
  Upload,
  Trash2,
  Sparkles,
} from "lucide-react";
import { ConverterEditor } from "./converter-editor";
import { ActionButton } from "@/components/ui/action-button";
import { CustomSelect } from "@/components/ui/custom-select";
import { ToolHeader } from "@/components/cummon/tool-header";
import { downloadBlob } from "@/lib/browser/download";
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
  const [from, setFrom] = useState<ConfigFormat>("json");
  const [to, setTo] = useState<ConfigFormat>("yaml");
  const [input, setInput] = useState("");
  const [result, setResult] = useState<Conversion | null>(null);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [loading, setLoading] = useState(false);
  const [copied, setCopied] = useState<"input" | "output" | null>(null);
  const fileInput = useRef<HTMLInputElement>(null);
  const revision = useRef(0);

  function invalidate() {
    revision.current++;
    setResult(null);
    setError("");
    setNotice("");
    setCopied(null);
  }
  async function convert() {
    invalidate();
    const id = revision.current;
    setLoading(true);
    try {
      const { convertConfig } = await import("../lib/config-format");
      const converted = convertConfig(input, from, to);
      if (id === revision.current) {
        setResult(converted);
        trackToolUsed("json-yaml-converter");
        setNotice(from === to ? "Formatted successfully." : "Converted successfully.");
      }
    } catch (cause) {
      if (id === revision.current)
        setError(cause instanceof Error ? cause.message : "Conversion failed.");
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
      if (file.size > 512 * 1024) throw new Error("Choose a UTF-8 file up to 512 KB.");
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
        setNotice("File opened. Choose the output format, then run the conversion.");
      }
    } catch (cause) {
      if (id === revision.current)
        setError(cause instanceof Error ? cause.message : "Could not read this file.");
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
      setNotice(`${editor === "input" ? "Input" : "Result"} copied.`);
    } catch {
      setNotice("Could not copy. Select the text and copy manually.");
    }
  }
  function download(value: string, format: ConfigFormat, name: string) {
    downloadBlob(
      new Blob([value], { type: formatInfo[format].mime + ";charset=utf-8" }),
      name + "." + format
    );
  }
  return (
    <div className={`workspace-page page-width ${shared.toolkit}`}>
      <ToolHeader toolSlug="json-yaml-converter" title="JSON, YAML & .env Converter" icon={<FileCode2 size={24} />} />
      <div className="workspace-toolbar">
        <div className="toolbar-group">
          <ActionButton
            variant="primary"
            loading={loading}
            disabled={!input.trim()}
            onClick={convert}
          >
            <FileOutput size={15} aria-hidden="true" />{" "}
            {from === to ? "Format" : "Convert"}
          </ActionButton>
          <CustomSelect
            layout="side"
            label="From"
            value={from}
            disabled={loading}
            options={formats}
            onChange={(value) => {
              invalidate();
              setFrom(value as ConfigFormat);
            }}
          />
          <CustomSelect
            layout="side"
            label="To"
            value={to}
            disabled={loading}
            options={formats}
            onChange={(value) => {
              invalidate();
              setTo(value as ConfigFormat);
            }}
          />
          <ActionButton
            disabled={!result || loading || from === to}
            onClick={() => {
              if (!result) return;
              const value = result.output;
              invalidate();
              setInput(value);
              setFrom(to);
              setTo(from);
            }}
            title="Use output as input and reverse conversion"
          >
            <ArrowLeftRight size={15} /> Reverse
          </ActionButton>
        </div>
        <div className="toolbar-group">
          <ActionButton disabled={loading} onClick={() => fileInput.current?.click()}>
            <Upload size={15} /> Open file
          </ActionButton>
          <ActionButton
            disabled={loading}
            onClick={() => {
              invalidate();
              setInput(samples[from]);
            }}
          >
            <Sparkles size={15} /> Try example
          </ActionButton>
          <ActionButton
            variant="danger"
            onClick={() => {
              invalidate();
              setInput("");
            }}
          >
            <Trash2 size={15} /> Clear
          </ActionButton>
          <input
            ref={fileInput}
            hidden
            type="file"
            onChange={(e) => {
              void load(e.target.files?.[0]);
              e.target.value = "";
            }}
          />
        </div>
      </div>
      <div className={`${shared.layout} ${styles.editorGrid}`}>
        <ConverterEditor
          label={formatInfo[from].label + " input"}
          value={input}
          placeholder={formatInfo[from].placeholder}
          copied={copied === "input"}
          onChange={(value) => {
            invalidate();
            setInput(value);
          }}
          onCopy={() => void copy(input, "input")}
          onDownload={() => download(input, from, "input")}
        />
        <ConverterEditor
          label={formatInfo[to].label + " output"}
          value={result?.output ?? ""}
          placeholder="Your converted result appears here…"
          readOnly
          copied={copied === "output"}
          onCopy={() => result && void copy(result.output, "output")}
          onDownload={() => result && download(result.output, to, "converted")}
        />
      </div>
      <div className={styles.editorNotes}>
        <p className={shared.hint}>
          Paste text or open a UTF-8 file up to 512 KB. Conversion runs on your device.
          .env uses flat key-value pairs and keeps variable references literal.
        </p>
        {result?.warnings.map((warning) => (
          <p key={warning} className={shared.hint}>
            {warning}
          </p>
        ))}
      </div>
      {error && (
        <p className={`${shared.notice} ${shared.error}`} role="alert">
          {error}
        </p>
      )}
      <p className={shared.notice} role="status">
        {notice}
      </p>
    </div>
  );
}
