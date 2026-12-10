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

const copyByLocale = {
  en: {
    formattedOk: "Formatted successfully.",
    convertedOk: "Converted successfully.",
    conversionFailed: "Conversion failed.",
    fileLimitErr: "Choose a UTF-8 file up to 512 KB.",
    fileOpened: "File opened. Choose the output format, then run the conversion.",
    readErr: "Could not read this file.",
    copiedInput: "Input copied.",
    copiedResult: "Result copied.",
    copyErr: "Could not copy. Select the text and copy manually.",
    formatBtn: "Format",
    convertBtn: "Convert",
    fromLabel: "From",
    toLabel: "To",
    reverseTitle: "Use output as input and reverse conversion",
    reverseBtn: "Reverse",
    openFile: "Open file",
    tryExample: "Try example",
    clearBtn: "Clear",
    inputSuffix: "input",
    outputSuffix: "output",
    outputPlaceholder: "Your converted result appears here…",
    noteText:
      "Paste text or open a UTF-8 file up to 512 KB. Conversion runs on your device. .env uses flat key-value pairs and keeps variable references literal.",
  },
  id: {
    formattedOk: "Berhasil dirapikan.",
    convertedOk: "Berhasil dikonversi.",
    conversionFailed: "Konversi gagal.",
    fileLimitErr: "Pilih file UTF-8 dengan ukuran maksimal 512 KB.",
    fileOpened: "File berhasil dibuka. Pilih format tujuan lalu jalankan konversi.",
    readErr: "File ini tidak dapat dibaca.",
    copiedInput: "Input berhasil disalin.",
    copiedResult: "Hasil berhasil disalin.",
    copyErr: "Gagal menyalin. Pilih teks lalu salin secara manual.",
    formatBtn: "Rapikan",
    convertBtn: "Konversi",
    fromLabel: "Dari",
    toLabel: "Ke",
    reverseTitle: "Jadikan hasil sebagai input dan balik arah konversi",
    reverseBtn: "Balik",
    openFile: "Buka file",
    tryExample: "Coba contoh",
    clearBtn: "Bersihkan",
    inputSuffix: "input",
    outputSuffix: "output",
    outputPlaceholder: "Hasil konversi akan muncul di sini…",
    noteText:
      "Tempel teks atau buka file UTF-8 maksimal 512 KB. Semua proses berjalan di perangkat Anda. Format .env memakai pasangan key-value datar dan menjaga referensi variabel tetap apa adanya.",
  },
} as const;

export function YamlWorkspace() {
  const { locale } = useI18n();
  const c = copyByLocale[locale];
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
        setNotice(from === to ? c.formattedOk : c.convertedOk);
      }
    } catch (cause) {
      if (id === revision.current)
        setError(cause instanceof Error ? cause.message : c.conversionFailed);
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
        setNotice(c.fileOpened);
      }
    } catch (cause) {
      if (id === revision.current)
        setError(cause instanceof Error ? cause.message : c.readErr);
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
      setNotice(editor === "input" ? c.copiedInput : c.copiedResult);
    } catch {
      setNotice(c.copyErr);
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
            {from === to ? c.formatBtn : c.convertBtn}
          </ActionButton>
          <CustomSelect
            layout="side"
            label={c.fromLabel}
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
            label={c.toLabel}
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
            title={c.reverseTitle}
          >
            <ArrowLeftRight size={15} /> {c.reverseBtn}
          </ActionButton>
        </div>
        <div className="toolbar-group">
          <ActionButton disabled={loading} onClick={() => fileInput.current?.click()}>
            <Upload size={15} /> {c.openFile}
          </ActionButton>
          <ActionButton
            disabled={loading}
            onClick={() => {
              invalidate();
              setInput(samples[from]);
            }}
          >
            <Sparkles size={15} /> {c.tryExample}
          </ActionButton>
          <ActionButton
            variant="danger"
            onClick={() => {
              invalidate();
              setInput("");
            }}
          >
            <Trash2 size={15} /> {c.clearBtn}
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
          label={`${formatInfo[from].label} ${c.inputSuffix}`}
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
          label={`${formatInfo[to].label} ${c.outputSuffix}`}
          value={result?.output ?? ""}
          placeholder={c.outputPlaceholder}
          readOnly
          copied={copied === "output"}
          onCopy={() => result && void copy(result.output, "output")}
          onDownload={() => result && download(result.output, to, "converted")}
        />
      </div>
      <div className={styles.editorNotes}>
        <p className={shared.hint}>{c.noteText}</p>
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
