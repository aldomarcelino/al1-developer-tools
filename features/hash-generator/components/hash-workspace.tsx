"use client";

import { useI18n } from "@/lib/i18n/context";

import { useToolFile } from "@/hooks/use-tool-file";

import { trackToolUsed } from "@/lib/browser/analytics";

import { useEffect, useRef, useState } from "react";
import { Hash, Copy, LoaderCircle } from "lucide-react";
import {
  hashAlgorithms,
  hashBuffer,
  compareChecksum,
  type HashAlgorithm,
} from "@/features/hash-generator/lib/hash";
import { formatBytes } from "@/lib/format/file-size";
import { CustomSelect } from "@/components/ui/custom-select";
import { ToolHeader } from "@/components/cummon/tool-header";
export function HashWorkspace() {
  const { locale, t } = useI18n();
  const copy = t.hashGenerator;
  const [mode, setMode] = useState("text");
  const [algorithm, setAlgorithm] = useState<HashAlgorithm>("SHA-256");
  const [text, setText] = useState("");
  const [file, setFile] = useState<File | null>(null);
  const [hash, setHash] = useState("");
  const [expected, setExpected] = useState("");
  const [notice, setNotice] = useState("");
  const [busy, setBusy] = useState(false);
  const job = useRef(0);
  useEffect(
    () => () => {
      job.current++;
    },
    []
  );
  function invalidate() {
    job.current++;
    setHash("");
    setNotice("");
    setBusy(false);
  }
  function selectFile(source: File | null) {
    invalidate();
    if (source && source.size > 50 * 1024 ** 2) {
      setFile(null);
      setNotice(copy.fileLimit);
      return;
    }
    setFile(source);
  }
  useToolFile("hash-generator", (source) => {
    setMode("file");
    selectFile(source);
  });

  async function generate() {
    const id = ++job.current;
    setHash("");
    setNotice("");
    setBusy(true);
    try {
      if (!crypto.subtle) {
        setNotice(copy.secure);
        return;
      }
      if (mode === "file" && !file) {
        setNotice(copy.noFile);
        return;
      }
      const bytes =
        mode === "file" && file
          ? await file.arrayBuffer()
          : new TextEncoder().encode(text).buffer;
      const output = await hashBuffer(bytes, algorithm);
      if (id === job.current) {
        setHash(output);
        trackToolUsed("hash-generator");
        setNotice(copy.generated);
      }
    } catch (error) {
      if (id === job.current)
        setNotice(
          locale === "en" && error instanceof Error ? error.message : copy.failed
        );
    } finally {
      if (id === job.current) setBusy(false);
    }
  }
  const comparison = hash ? compareChecksum(hash, expected) : "empty";
  const compareMessage = {
    empty: copy.compare,
    invalid: copy.invalidChecksum.replace("{count}", String(hash.length)),
    match: copy.match,
    different: copy.different,
  }[comparison];
  return (
    <div className="workspace-page page-width utility-tool">
      <ToolHeader toolSlug="hash-generator" title="Hash & Checksum Generator" icon={<Hash size={24} />} />
      <div className="utility-grid">
        <section className="utility-panel utility-form" aria-label={copy.settings}>
          <div className="utility-columns">
            <CustomSelect
              layout="stacked"
              label={copy.input}
              value={mode}
              onChange={(value) => {
                invalidate();
                setMode(value);
                setFile(null);
              }}
              options={[
                { value: "text", label: copy.text },
                { value: "file", label: copy.file },
              ]}
            />
            <CustomSelect
              layout="stacked"
              label={copy.algorithm}
              value={algorithm}
              onChange={(value) => {
                invalidate();
                setAlgorithm(value as HashAlgorithm);
              }}
              options={hashAlgorithms.map((value) => ({ value, label: value }))}
            />
          </div>
          {mode === "text" ? (
            <label className="utility-field">
              {copy.inputLabel}
              <textarea
                value={text}
                maxLength={200000}
                onChange={(e) => {
                  invalidate();
                  setText(e.target.value);
                }}
                placeholder={copy.placeholder}
                spellCheck={false}
              />
              <span className="utility-hint">
                UTF-8 encoding ·{" "}
                {new TextEncoder().encode(text).byteLength.toLocaleString(locale === "id" ? "id-ID" : "en-US")} {copy.bytes} ·
                {copy.spacing}
              </span>
            </label>
          ) : (
            <label className="utility-field">
              {copy.fileLabel}
              <input
                type="file"
                onChange={(event) => {
                  const selected = event.target.files?.[0] ?? null;
                  selectFile(selected);
                  if (selected && selected.size > 50 * 1024 ** 2) event.target.value = "";
                }}
              />
              <span className="utility-hint">
                {file
                  ? `${file.name} · ${formatBytes(file.size)}`
                  : copy.fileHint}
              </span>
            </label>
          )}
          <button
            className="button primary"
            disabled={busy || (mode === "file" && !file)}
            onClick={generate}
          >
            {busy ? (
              <LoaderCircle size={15} className="counter-spinner" />
            ) : (
              <Hash size={15} />
            )}
            {busy ? copy.generating : copy.generate}
          </button>
        </section>
        <section className="utility-panel utility-form" aria-label={copy.result}>
          <label className="utility-field">
            {copy.outputLabel.replace("{algorithm}", algorithm)}
            <textarea
              readOnly
              value={hash}
              placeholder={copy.resultPlaceholder}
              spellCheck={false}
            />
          </label>
          <button
            className="button"
            disabled={!hash}
            onClick={async () => {
              try {
                await navigator.clipboard.writeText(hash);
                setNotice(copy.copied);
              } catch {
                setNotice(copy.copyFailed);
              }
            }}
          >
            <Copy size={14} />
            {copy.copyChecksum}
          </button>
          <label className="utility-field">
            {copy.expected}
            <input
              type="text"
              value={expected}
              maxLength={256}
              onChange={(e) => setExpected(e.target.value)}
              placeholder={copy.verifyPlaceholder}
              spellCheck={false}
              autoComplete="off"
            />
          </label>
          <p className={`utility-hint checksum-${comparison}`} role="status">
            {hash ? compareMessage : copy.emptyResult}
          </p>
        </section>
      </div>
      <p className="utility-notice" role="status">
        {notice}
      </p>
    </div>
  );
}
