"use client";

import { useToolText } from "@/hooks/use-tool-file";
import { TextAreaField } from "@/components/ui/text-field";
import { useMemo, useState } from "react";
import {
  ArrowLeftRight,
  BrushCleaning,
  Check,
  ClipboardPaste,
  Copy,
  Download,
  RotateCcw,
  FileText,
  Trash2,
} from "lucide-react";
import { useI18n } from "@/lib/i18n/context";
import { trackToolUsed } from "@/lib/browser/analytics";
import { downloadBlob } from "@/lib/browser/download";
import { useSnackbar } from "@/hooks/use-snackbar";
import {
  cleanText,
  defaultCleanOptions,
  type CaseStyle,
} from "@/features/text-cleaner/lib/text-cleaner";
import { ToolHeader } from "@/components/cummon/tool-header";
import { ActionButton } from "@/components/ui/action-button";
import { Alert } from "@/components/ui/alert";
import { CustomSelect } from "@/components/ui/custom-select";
import { SegmentedTabs } from "@/components/ui/segmented-tabs";
import { Snackbar } from "@/components/ui/snackbar";
import styles from "../styles.module.css";

export function TextCleanerWorkspace() {
  const { locale, t } = useI18n();
  const copy = t.textCleaner;
  const format = new Intl.NumberFormat(locale === "id" ? "id-ID" : "en-US").format;
  const [text, setText] = useState("");
  const [options, setOptions] = useState(defaultCleanOptions);
  const [copied, setCopied] = useState(false);
  const { snackbar, showSnackbar, dismissSnackbar } = useSnackbar();

  const output = useMemo(() => cleanText(text, options), [text, options]);

  const handleCopy = async () => {
    if (!output) return;
    try {
      await navigator.clipboard.writeText(output);
      trackToolUsed("text-cleaner");
      setCopied(true);
      showSnackbar(copy.copied, "success");
    } catch {
      showSnackbar(copy.copyFailed, "error");
    }
  };

  const handlePaste = async () => {
    try {
      const clipText = await navigator.clipboard.readText();
      if (clipText) {
        setText(clipText);
        setCopied(false);
        showSnackbar(copy.pasted, "success");
      }
    } catch {
      showSnackbar(copy.pasteFailed, "error");
    }
  };

  const handleClear = () => {
    setText("");
    setCopied(false);
    showSnackbar(copy.cleared, "info");
  };

  const handleReset = () => {
    setText("");
    setOptions(defaultCleanOptions);
    setCopied(false);
    showSnackbar(copy.cleared, "info");
  };

  const handleUseAsInput = () => {
    if (!output) return;
    setText(output);
    setCopied(false);
    trackToolUsed("text-cleaner");
    showSnackbar(copy.moved, "success");
  };

  const handleDownload = () => {
    if (!output) return;
    downloadBlob(
      new Blob([output], { type: "text/plain;charset=utf-8" }),
      "cleaned-text.txt"
    );
    showSnackbar(copy.downloaded, "success");
  };

  const inputLines = text ? text.split("\n").length : 0;
  const outputLines = output ? output.split("\n").length : 0;
  const charDiff = text.length - output.length;
  const diffLabel =
    charDiff > 0
      ? copy.removed.replace("{count}", format(charDiff))
      : charDiff < 0
        ? copy.added.replace("{count}", format(Math.abs(charDiff)))
        : copy.same;

  useToolText("text-cleaner", setText);

  return (
    <div className={`workspace-page page-width utility-tool ${styles.scope}`}>
      <ToolHeader
        toolSlug="text-cleaner"
        title="Text Cleaner & Case Converter"
        icon={<BrushCleaning size={22} />}
      />

      <div className="workspace-toolbar cleaner-toolbar">
        <div className="toolbar-group">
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

          <SegmentedTabs
            size="sm"
            ariaLabel={copy.sort}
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
        </div>

        <div className="toolbar-group">
          <ActionButton
            type="button"
            variant="secondary"
            size="sm"
            onClick={() => {
              setText(
                "  helloWorld  \n\n  HTTPResponse  \n  helloWorld  \n  a little   clarity  "
              );
              setCopied(false);
              showSnackbar(copy.exampleLoaded, "success");
            }}
          >
            <FileText size={14} strokeWidth={1.8} />
            {copy.example}
          </ActionButton>
          <ActionButton
            type="button"
            variant="ghost"
            size="sm"
            onClick={handleReset}
            aria-label={copy.clearInput}
            title={copy.clearInput}
          >
            <RotateCcw size={14} strokeWidth={1.8} />
          </ActionButton>
        </div>
      </div>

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
              aria-pressed={active}
              onClick={() => setOptions({ ...options, [key]: !active })}
            >
              <span className="cleaner-pill-check" aria-hidden="true">
                {active ? <Check size={11} strokeWidth={2.5} /> : null}
              </span>
              <span>{label}</span>
            </button>
          );
        })}
      </div>

      <div className="cleaner-grid">
        <section className="cleaner-panel" aria-label={copy.original}>
          <div className="cleaner-panel-header">
            <div className="cleaner-panel-title">
              <span className="cleaner-section-pill">{copy.original}</span>
              <span className="cleaner-badge">
                {copy.counts
                  .replace("{chars}", format(text.length))
                  .replace("{lines}", format(inputLines))}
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
                variant="ghost"
                dangerHover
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

          <TextAreaField
            id="cleaner-input"
            className="cleaner-textarea"
            value={text}
            maxLength={200000}
            onChange={(e) => {
              setText(e.target.value);
              if (e.target.value) trackToolUsed("text-cleaner");
              setCopied(false);
            }}
            placeholder={copy.inputPlaceholder}
            spellCheck={false}
            standalone
          />

          <div className="cleaner-footer">
            <span>
              {format(text.length)} / {format(200_000)} {copy.utf16}
            </span>
            <span>{copy.input}</span>
          </div>
        </section>

        <section className="cleaner-panel" aria-label={copy.cleaned}>
          <div className="cleaner-panel-header">
            <div className="cleaner-panel-title">
              <span className="cleaner-section-pill cleaner-section-pill-green">
                {copy.cleaned}
              </span>
              <span className="cleaner-badge">
                {copy.counts
                  .replace("{chars}", format(output.length))
                  .replace("{lines}", format(outputLines))}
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
                success={copied && !!snackbar}
                disabled={!output}
                onClick={handleCopy}
                title={copy.copy}
                iconOnly
              >
                {copied && snackbar ? (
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

          <TextAreaField
            id="cleaner-output"
            className="cleaner-textarea"
            value={output}
            readOnly
            placeholder={copy.outputPlaceholder}
            spellCheck={false}
            standalone
          />

          <div className="cleaner-footer">
            <span>{diffLabel}</span>
            <span>{copy.result}</span>
          </div>
        </section>
      </div>

      {text && (
        <Alert
          variant={charDiff > 0 ? "success" : "info"}
          className={styles.statusAlert}
        >
          {diffLabel}
        </Alert>
      )}

      <Snackbar snackbar={snackbar} onDismiss={dismissSnackbar} />
    </div>
  );
}
