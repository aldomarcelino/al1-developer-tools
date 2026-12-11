"use client";

import { useEffect, useRef, useState } from "react";
import { Check, Copy, Hash, Sparkles, Trash2 } from "lucide-react";
import { useI18n } from "@/lib/i18n/context";
import { useToolFile } from "@/hooks/use-tool-file";
import { useSnackbar } from "@/hooks/use-snackbar";
import { trackToolUsed } from "@/lib/browser/analytics";
import {
  hashAlgorithms,
  hashBuffer,
  compareChecksum,
  type HashAlgorithm,
} from "@/features/hash-generator/lib/hash";
import { formatBytes } from "@/lib/format/file-size";
import { ToolHeader } from "@/components/cummon/tool-header";
import { ActionButton } from "@/components/ui/action-button";
import { Alert, type AlertVariant } from "@/components/ui/alert";
import { DropArea } from "@/components/ui/drop-area";
import { SegmentedTabs } from "@/components/ui/segmented-tabs";
import { Snackbar } from "@/components/ui/snackbar";
import { TextAreaField, TextField } from "@/components/ui/text-field";
import shared from "@/styles/shared/toolkit.module.css";
import s from "../styles.module.css";

const SAMPLE_TEXT = "ramupod-dev-tools";

export function HashWorkspace() {
  const { locale, t } = useI18n();
  const copy = t.hashGenerator;
  const [mode, setMode] = useState<"text" | "file">("text");
  const [algorithm, setAlgorithm] = useState<HashAlgorithm>("SHA-256");
  const [text, setText] = useState("");
  const [file, setFile] = useState<File | null>(null);
  const [hash, setHash] = useState("");
  const [expected, setExpected] = useState("");
  const [copied, setCopied] = useState(false);
  const [busy, setBusy] = useState(false);
  const { snackbar, showSnackbar, dismissSnackbar } = useSnackbar();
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
    setCopied(false);
    setBusy(false);
  }

  function selectFile(source: File | null) {
    invalidate();
    if (source && source.size > 50 * 1024 ** 2) {
      setFile(null);
      showSnackbar(copy.fileLimit, "error");
      return;
    }
    setFile(source);
  }

  useToolFile("hash-generator", (source) => {
    setMode("file");
    selectFile(source);
  });

  async function generate(overrideText?: string) {
    const id = ++job.current;
    setHash("");
    setCopied(false);
    setBusy(true);
    try {
      if (!crypto.subtle) {
        showSnackbar(copy.secure, "error");
        return;
      }
      if (mode === "file" && !file) {
        showSnackbar(copy.noFile, "info");
        return;
      }
      const sourceText = overrideText ?? text;
      const bytes =
        mode === "file" && file
          ? await file.arrayBuffer()
          : new TextEncoder().encode(sourceText).buffer;
      const output = await hashBuffer(bytes, algorithm);
      if (id === job.current) {
        setHash(output);
        trackToolUsed("hash-generator");
        showSnackbar(copy.generated, "success");
      }
    } catch (error) {
      if (id === job.current) {
        showSnackbar(
          locale === "en" && error instanceof Error ? error.message : copy.failed,
          "error"
        );
      }
    } finally {
      if (id === job.current) setBusy(false);
    }
  }

  const handleCopy = async () => {
    if (!hash) return;
    try {
      await navigator.clipboard.writeText(hash);
      setCopied(true);
      showSnackbar(copy.copied, "success");
    } catch {
      showSnackbar(copy.copyFailed, "error");
    }
  };

  const byteCount = new TextEncoder().encode(text).byteLength;
  const comparison = hash ? compareChecksum(hash, expected) : "empty";
  const compareMessage = {
    empty: copy.compare,
    invalid: copy.invalidChecksum.replace("{count}", String(hash.length)),
    match: copy.match,
    different: copy.different,
  }[comparison];

  const compareVariant: AlertVariant = !hash
    ? "info"
    : comparison === "match"
      ? "success"
      : comparison === "different"
        ? "error"
        : comparison === "invalid"
          ? "warning"
          : "info";

  return (
    <div className={`workspace-page page-width ${shared.toolkit} ${s.shell}`}>
      <ToolHeader
        toolSlug="hash-generator"
        title={copy.toolTitle}
        icon={<Hash size={22} />}
      />

      <div className="workspace-toolbar">
        <div className="toolbar-group">
          <SegmentedTabs
            size="sm"
            value={mode}
            ariaLabel={copy.input}
            options={[
              { value: "text", label: copy.text },
              { value: "file", label: copy.file },
            ]}
            onChange={(value) => {
              invalidate();
              setMode(value);
              setFile(null);
            }}
          />
          <SegmentedTabs
            size="sm"
            value={algorithm}
            ariaLabel={copy.algorithm}
            options={hashAlgorithms.map((value) => ({ value, label: value }))}
            onChange={(value) => {
              invalidate();
              setAlgorithm(value as HashAlgorithm);
            }}
          />
        </div>

        <div className="toolbar-group">
          {mode === "text" ? (
            <ActionButton
              onClick={() => {
                setText(SAMPLE_TEXT);
                void generate(SAMPLE_TEXT);
              }}
            >
              <Sparkles size={15} aria-hidden="true" /> {copy.tryExample}
            </ActionButton>
          ) : null}
          <ActionButton
            variant="danger"
            disabled={!text && !file && !hash && !expected}
            onClick={() => {
              invalidate();
              setText("");
              setFile(null);
              setExpected("");
            }}
          >
            <Trash2 size={15} aria-hidden="true" /> {copy.clear}
          </ActionButton>
        </div>
      </div>

      <div className={s.grid2}>
        <section className={s.panel} aria-label={copy.settings}>
          <div className={s.panelHeader}>
            <span className={s.sectionPill}>
              {mode === "text" ? copy.text : copy.file}
            </span>
            <span className={s.metaPill}>
              {mode === "text"
                ? `${byteCount.toLocaleString(locale === "id" ? "id-ID" : "en-US")} ${copy.bytes}`
                : file
                  ? formatBytes(file.size)
                  : "≤ 50 MB"}
            </span>
          </div>

          {mode === "text" ? (
            <TextAreaField
              variant="basic"
              label={copy.inputLabel}
              mono
              className={s.textAreaControl}
              value={text}
              maxLength={200000}
              onChange={(e) => {
                invalidate();
                setText(e.target.value);
              }}
              placeholder={copy.placeholder}
              spellCheck={false}
              hint={`${copy.utf8} ${byteCount.toLocaleString(locale === "id" ? "id-ID" : "en-US")} ${copy.bytes} · ${copy.spacing}`}
            />
          ) : (
            <DropArea
              variant="compact"
              accept="*"
              iconTone="lime"
              title={file ? file.name : copy.fileLabel}
              description={file ? formatBytes(file.size) : copy.fileHint}
              onFiles={(files) => selectFile(files[0] ?? null)}
            />
          )}

          <div className={s.panelActions}>
            <ActionButton
              variant="primary"
              loading={busy}
              disabled={busy || (mode === "file" && !file)}
              onClick={() => void generate()}
            >
              <Hash size={15} aria-hidden="true" />
              {busy ? copy.generating : copy.generate}
            </ActionButton>
          </div>
        </section>

        <section className={s.panel} aria-label={copy.result}>
          <div className={s.panelHeader}>
            <span className={[s.sectionPill, s.sectionPillOutput].join(" ")}>
              {copy.outputLabel.replace("{algorithm}", algorithm)}
            </span>
            <ActionButton
              variant="secondary"
              size="sm"
              disabled={!hash}
              success={copied}
              onClick={() => void handleCopy()}
            >
              {copied ? (
                <Check size={14} aria-hidden="true" />
              ) : (
                <Copy size={14} aria-hidden="true" />
              )}
              {copy.copyChecksum}
            </ActionButton>
          </div>

          <TextAreaField
            variant="basic"
            mono
            readOnly
            className={s.textAreaControl}
            value={hash}
            placeholder={copy.resultPlaceholder}
            spellCheck={false}
            aria-label={copy.outputLabel.replace("{algorithm}", algorithm)}
          />

          <TextField
            variant="basic"
            label={copy.expected}
            mono
            value={expected}
            maxLength={256}
            onChange={(e) => setExpected(e.target.value)}
            placeholder={copy.verifyPlaceholder}
            spellCheck={false}
          />

          <Alert variant={compareVariant} role="status">
            {hash ? compareMessage : copy.emptyResult}
          </Alert>
        </section>
      </div>

      <Snackbar snackbar={snackbar} onDismiss={dismissSnackbar} />
    </div>
  );
}
