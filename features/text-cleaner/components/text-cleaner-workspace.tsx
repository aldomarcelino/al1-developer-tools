"use client";

import { useI18n } from "@/lib/i18n/context";

import { trackToolUsed } from "@/lib/browser/analytics";

import styles from "../styles.module.css";

import { ActionButton } from "@/components/ui/action-button";

import { useMemo, useState } from "react";
import {
  BrushCleaning,
  Check,
  ClipboardPaste,
  Copy,
  Download,
  ArrowLeftRight,
  Trash2,
  Sparkles,
} from "lucide-react";
import {
  cleanText,
  defaultCleanOptions,
  type CaseStyle,
} from "@/features/text-cleaner/lib/text-cleaner";
import { downloadBlob } from "@/lib/browser/download";
import { CustomSelect } from "@/components/ui/custom-select";
import { ToolHeader } from "@/components/cummon/tool-header";

export function TextCleanerWorkspace() {
  const { locale, t } = useI18n();
  const copy = t.textCleaner;
  const format = new Intl.NumberFormat(locale === "id" ? "id-ID" : "en-US").format;
  const [text, setText] = useState("");
  const [options, setOptions] = useState(defaultCleanOptions);
  const [notice, setNotice] = useState("");
  const [copied, setCopied] = useState(false);

  const output = useMemo(() => cleanText(text, options), [text, options]);

  const setNoticeWithTimeout = (msg: string) => {
    setNotice(msg);
    setTimeout(() => setNotice(""), 3500);
  };

  const handleCopy = async () => {
    if (!output) return;
    try {
      await navigator.clipboard.writeText(output);
      trackToolUsed("text-cleaner");
      setCopied(true);
      setNoticeWithTimeout(copy.copied);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      setNoticeWithTimeout(copy.copyFailed);
    }
  };

  const handlePaste = async () => {
    try {
      const clipText = await navigator.clipboard.readText();
      if (clipText) {
        setText(clipText);
        setNoticeWithTimeout(copy.pasted);
      }
    } catch {
      setNoticeWithTimeout(copy.pasteFailed);
    }
  };

  const handleClear = () => {
    setText("");
    setNoticeWithTimeout(copy.cleared);
  };

  const handleUseAsInput = () => {
    if (!output) return;
    setText(output);
    trackToolUsed("text-cleaner");
    setNoticeWithTimeout(copy.moved);
  };

  const handleDownload = () => {
    if (!output) return;
    downloadBlob(
      new Blob([output], { type: "text/plain;charset=utf-8" }),
      "cleaned-text.txt"
    );
    setNoticeWithTimeout(copy.downloaded);
  };

  const inputLines = text ? text.split("\n").length : 0;
  const outputLines = output ? output.split("\n").length : 0;
  const charDiff = text.length - output.length;

  return (
    <div className={`workspace-page page-width utility-tool ${styles.scope}`}>
      <ToolHeader
        toolSlug="text-cleaner"
        title="Text Cleaner & Case Converter"
        icon={<BrushCleaning size={24} />}
      />

      {/* Primary Toolbar with side-by-side labels */}
      <div className="cleaner-toolbar">
        <CustomSelect
          labelPosition="side"
          label={copy.caseStyle}
          value={options.caseStyle}
          onChange={(value) => setOptions({ ...options, caseStyle: value as CaseStyle })}
          options={[
            { value: "original", label: copy.keepOriginal },
            { value: "lower", label: copy.lower },
            { value: "upper", label: copy.upper },
            { value: "title", label: copy.titleCase },
            { value: "camel", label: "camelCase" },
            { value: "snake", label: "snake_case" },
            { value: "kebab", label: "kebab-case" },
          ]}
        />

        <CustomSelect
          labelPosition="side"
          label={copy.sort}
          value={options.sort}
          onChange={(value) =>
            setOptions({ ...options, sort: value as typeof options.sort })
          }
          options={[
            { value: "none", label: copy.keepOrder },
            { value: "asc", label: copy.ascending },
            { value: "desc", label: copy.descending },
          ]}
        />

        <ActionButton
          type="button"
          variant="secondary"
          size="sm"

          onClick={() => {
            setText(
              "  helloWorld  \n\n  HTTPResponse  \n  helloWorld  \n  a little   clarity  "
            );
            setNoticeWithTimeout(copy.exampleLoaded);
          }}
        >
          <Sparkles size={14} strokeWidth={1.8} />
          {copy.example}
        </ActionButton>
      </div>

      {/* Cleaning Options Toggle Pills */}
      <div className="cleaner-pills-bar">
        {(
          [
            ["trim", copy.trim],
            ["collapse", copy.collapse],
            ["empty", copy.removeEmpty],
            ["unique", copy.removeDupes],
          ] as const
        ).map(([key, label]) => {
          const active = options[key];
          return (
            <button
              key={key}
              type="button"
              className={`cleaner-pill-btn ${active ? "active" : ""}`}
              onClick={() => setOptions({ ...options, [key]: !active })}
            >
              <span className="cleaner-pill-check">
                {active ? <Check size={11} strokeWidth={2.5} /> : null}
              </span>
              <span>{label}</span>
            </button>
          );
        })}
      </div>

      {/* Main Dual Editor Layout */}
      <div className="cleaner-grid">
        {/* Original Text Pane */}
        <section className="cleaner-panel">
          <div className="cleaner-panel-header">
            <div className="cleaner-panel-title">
              <span className="pane-dot" />
              <span>{copy.original}</span>
              <span className="cleaner-badge">
                {copy.counts.replace("{chars}", format(text.length)).replace("{lines}", format(inputLines))}
              </span>
            </div>

            <div className="cleaner-actions">
              <ActionButton
                type="button"
                variant="ghost"
                size="sm"
                onClick={handlePaste}
                title={copy.paste}
                iconOnly
              >
                <ClipboardPaste size={14} strokeWidth={1.8} />
              </ActionButton>
              <ActionButton
                type="button"
                variant="danger"
                size="sm"
                disabled={!text}
                onClick={handleClear}
                title={copy.clearInput}
                iconOnly
              >
                <Trash2 size={14} strokeWidth={1.8} />
              </ActionButton>
            </div>
          </div>

          <textarea
            id="cleaner-input"
            className="cleaner-textarea"
            value={text}
            maxLength={200000}
            onChange={(e) => {
              setText(e.target.value);
              if (e.target.value) trackToolUsed("text-cleaner");
              setNotice("");
            }}
            placeholder={copy.inputPlaceholder}
            spellCheck={false}
          />

          <div className="cleaner-footer">
            <span>{format(text.length)} / {format(200_000)} {copy.utf16}</span>
            <span>{copy.input}</span>
          </div>
        </section>

        {/* Cleaned Result Pane */}
        <section className="cleaner-panel">
          <div className="cleaner-panel-header">
            <div className="cleaner-panel-title">
              <span className="pane-dot green" />
              <span>{copy.cleaned}</span>
              <span className="cleaner-badge">
                {copy.counts.replace("{chars}", format(output.length)).replace("{lines}", format(outputLines))}
              </span>
            </div>

            <div className="cleaner-actions">
              <ActionButton
                type="button"
                variant="ghost"
                size="sm"
                disabled={!output}
                onClick={handleUseAsInput}
                title={copy.move}
                iconOnly
              >
                <ArrowLeftRight size={14} strokeWidth={1.8} />
              </ActionButton>
              <ActionButton
                type="button"
                variant="ghost"
                size="sm"
                success={copied}
                disabled={!output}
                onClick={handleCopy}
                title={copy.copy}
                iconOnly
              >
                {copied ? (
                  <Check size={14} strokeWidth={2.2} />
                ) : (
                  <Copy size={14} strokeWidth={1.8} />
                )}
              </ActionButton>
              <ActionButton
                type="button"
                variant="ghost"
                size="sm"
                disabled={!output}
                onClick={handleDownload}
                title={copy.download}
                iconOnly
              >
                <Download size={14} strokeWidth={1.8} />
              </ActionButton>
            </div>
          </div>

          <textarea
            id="cleaner-output"
            className="cleaner-textarea"
            value={output}
            readOnly
            placeholder={copy.outputPlaceholder}
            spellCheck={false}
          />

          <div className="cleaner-footer">
            <span>
              {charDiff > 0
                ? copy.removed.replace("{count}", format(charDiff))
                : charDiff < 0
                  ? copy.added.replace("{count}", format(Math.abs(charDiff)))
                  : copy.same}
            </span>
            <span>{copy.result}</span>
          </div>
        </section>
      </div>

      {notice && (
        <p className="utility-notice" role="status" style={{ marginTop: "16px" }}>
          {notice}
        </p>
      )}
    </div>
  );
}
