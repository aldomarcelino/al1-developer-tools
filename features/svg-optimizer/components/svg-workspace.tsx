"use client";

import { useToolFile } from "@/hooks/use-tool-file";
import { trackToolUsed } from "@/lib/browser/analytics";
import { useMemo, useRef, useState, type ReactNode } from "react";
import {
  VectorSquare,
  Upload,
  Shapes,
  Copy,
  Check,
  Download,
  Trash2,
  RotateCcw,
  ClipboardPaste,
  FileCode2,
} from "lucide-react";
import { Checkbox } from "@/components/ui/checkbox";
import { RangeInput } from "@/components/ui/range-input";
import { DropArea } from "@/components/ui/drop-area";
import { ToolHeader } from "@/components/cummon/tool-header";
import { ActionButton } from "@/components/ui/action-button";
import { Alert } from "@/components/ui/alert";
import { SegmentedTabs } from "@/components/ui/segmented-tabs";
import { Snackbar } from "@/components/ui/snackbar";
import { TextAreaField, TextField } from "@/components/ui/text-field";
import { useSnackbar } from "@/hooks/use-snackbar";
import { downloadBlob } from "@/lib/browser/download";
import { formatBytes } from "@/lib/format/file-size";
import { useI18n } from "@/lib/i18n/context";
import {
  defaultOptions,
  isComponentName,
  optionLabels,
  svgLimits,
  exportFormats,
  sampleSvg,
  type ExportFormat,
} from "../lib/options";
import { useSvgOptimizer } from "../hooks/use-svg-optimizer";
import { SvgPreview } from "./svg-preview";
import styles from "../styles.module.css";

const STARTER_SVG = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none">\n  \n</svg>`;

function highlightSvgCode(code: string): ReactNode[] {
  const nodes: ReactNode[] = [];
  const regex =
    /(<!--[\s\S]*?-->)|(<!DOCTYPE[^>]*>|<\?[\s\S]*?\?>)|(<\/?[A-Za-z_][\w:.-]*)|(\/?>)|([A-Za-z_][\w:.-]*(?=\s*=))|("[^"]*"|'[^']*')/g;
  let last = 0;
  let key = 0;
  let match: RegExpExecArray | null;
  while ((match = regex.exec(code)) !== null) {
    if (match.index > last) {
      nodes.push(code.slice(last, match.index));
    }
    if (match[1] || match[2]) {
      nodes.push(
        <span key={key++} className={styles.tokComment}>
          {match[1] ?? match[2]}
        </span>
      );
    } else if (match[3]) {
      const prefix = match[3].startsWith("</") ? "</" : "<";
      nodes.push(
        <span key={key++} className={styles.tokPunct}>
          {prefix}
        </span>
      );
      nodes.push(
        <span key={key++} className={styles.tokTag}>
          {match[3].slice(prefix.length)}
        </span>
      );
    } else if (match[4]) {
      nodes.push(
        <span key={key++} className={styles.tokPunct}>
          {match[4]}
        </span>
      );
    } else if (match[5]) {
      nodes.push(
        <span key={key++} className={styles.tokAttr}>
          {match[5]}
        </span>
      );
    } else if (match[6]) {
      nodes.push(
        <span key={key++} className={styles.tokVal}>
          {match[6]}
        </span>
      );
    }
    last = regex.lastIndex;
  }
  if (last < code.length) {
    nodes.push(code.slice(last));
  }
  return nodes;
}

export function SvgWorkspace() {
  const { t } = useI18n();
  const c = t.svgOptimizer.workspace;
  const [source, setSource] = useState("");
  const [options, setOptions] = useState(defaultOptions);
  const [componentName, setComponentName] = useState("SvgIcon");
  const [format, setFormat] = useState<ExportFormat>("svg");
  const [filename, setFilename] = useState("optimized");
  const [copiedSource, setCopiedSource] = useState(false);
  const [copiedOutput, setCopiedOutput] = useState(false);
  const revision = useRef(0);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const backdropRef = useRef<HTMLDivElement | null>(null);
  const { snackbar, showSnackbar, dismissSnackbar } = useSnackbar();

  const highlightedSource = useMemo(() => highlightSvgCode(source), [source]);

  const hasSource = source.length > 0;
  const validName = isComponentName(componentName);
  const reactFormat = format === "jsx" || format === "tsx";
  const { result, error, pending } = useSvgOptimizer(
    source,
    options,
    validName ? componentName : "SvgIcon"
  );
  const output = reactFormat && !validName ? "" : (result?.exports[format] ?? "");
  const selectedFormat = exportFormats.find((item) => item.value === format)!;
  const saved = result ? (1 - result.optimizedBytes / result.originalBytes) * 100 : 0;

  function edit(value: string) {
    revision.current++;
    setSource(value);
  }

  async function loadFile(file?: File) {
    if (!file) return;
    const version = ++revision.current;
    if (!/\.svg$/i.test(file.name)) {
      showSnackbar(c.chooseSvgErr, "error");
      return;
    }
    if (file.size > svgLimits.inputBytes) {
      showSnackbar(c.sizeLimitErr, "error");
      return;
    }
    try {
      const text = await file.text();
      if (version !== revision.current) return;
      setFilename(
        file.name
          .replace(/\.svg$/i, "")
          .replace(/[^a-zA-Z0-9_-]/g, "-")
          .slice(0, 60) || "optimized"
      );
      setSource(text);
      showSnackbar(c.loadedFile.replace("{name}", file.name), "success");
    } catch {
      showSnackbar(c.readErr, "error");
    }
  }

  async function handlePasteStart() {
    try {
      const clip = await navigator.clipboard.readText();
      if (clip && clip.trim().includes("<svg")) {
        edit(clip);
        setFilename("pasted");
        return;
      }
    } catch {
      // Clipboard permission may be denied; fall back to starter template.
    }
    edit(STARTER_SVG);
    setFilename("custom");
  }

  useToolFile("svg-optimizer", (file) => void loadFile(file));

  return (
    <div className={`workspace-page page-width ${styles.scope}`}>
      <ToolHeader
        toolSlug="svg-optimizer"
        title="SVG Optimizer, Viewer & JSX Converter"
        icon={<VectorSquare size={24} />}
      />

      {!hasSource ? (
        <div className="drop-stage">
          <DropArea
            variant="stacked"
            iconTone="lime"
            fileKind="image"
            label={c.dropLabel}
            title={c.dropTitle}
            description={c.dropDesc}
            accept=".svg,image/svg+xml"
            buttonLabel={c.dropLabel}
            buttonIcon={<Upload size={15} />}
            inputLabel={c.chooseSvgAria}
            inputRef={fileInputRef}
            onFiles={(files) => {
              if (files.length > 1) {
                showSnackbar(c.oneAtATimeErr, "error");
                return;
              }
              void loadFile(files[0]);
            }}
            actions={
              <>
                <ActionButton
                  variant="secondary"
                  onClick={() => {
                    edit(sampleSvg);
                    setFilename("sample");
                    showSnackbar(c.sampleLoaded, "success");
                  }}
                >
                  <Shapes size={15} aria-hidden="true" /> {c.loadSample}
                </ActionButton>
                <ActionButton variant="ghost" onClick={() => void handlePasteStart()}>
                  <ClipboardPaste size={15} aria-hidden="true" /> {c.pasteSvg}
                </ActionButton>
              </>
            }
          />
        </div>
      ) : (
        <>
          {/* Hidden file input for swapping SVG from the optimize workspace */}
          <DropArea
            hidden
            accept=".svg,image/svg+xml"
            title={c.dropTitle}
            inputLabel={c.chooseSvgAria}
            inputRef={fileInputRef}
            onFiles={(files) => {
              if (files.length > 1) {
                showSnackbar(c.oneAtATimeErr, "error");
                return;
              }
              void loadFile(files[0]);
            }}
          />

          <div className={styles.optimizeSection}>
            <div className={styles.topBar}>
              <div className={styles.topBarGroup}>
                <span className={styles.fileBadge}>
                  <FileCode2 size={14} aria-hidden="true" />
                  {filename}.svg
                </span>
                <ActionButton
                  variant="secondary"
                  size="sm"
                  onClick={() => fileInputRef.current?.click()}
                >
                  <Upload size={14} aria-hidden="true" /> {c.dropLabel}
                </ActionButton>
                <ActionButton
                  variant="secondary"
                  size="sm"
                  onClick={() => {
                    edit(sampleSvg);
                    setFilename("sample");
                    showSnackbar(c.sampleLoaded, "success");
                  }}
                >
                  <Shapes size={14} aria-hidden="true" /> {c.loadSample}
                </ActionButton>
              </div>
              <ActionButton
                variant="danger"
                size="sm"
                onClick={() => {
                  edit("");
                  showSnackbar(c.clearedMsg, "info");
                }}
              >
                <Trash2 size={14} aria-hidden="true" /> {c.clearSource}
              </ActionButton>
            </div>

            <div className={styles.stats} aria-live="polite">
              <div className={styles.statCard}>
                <span className={styles.statLabel}>{c.original}</span>
                <strong className={styles.statValue}>
                  {result ? formatBytes(result.originalBytes) : "-"}
                </strong>
              </div>
              <div className={styles.statCard}>
                <span className={styles.statLabel}>{c.optimized}</span>
                <strong className={styles.statValue}>
                  {result ? formatBytes(result.optimizedBytes) : "-"}
                </strong>
              </div>
              <div
                className={`${styles.statCard} ${styles.saving}`}
                data-increased={saved < 0}
              >
                <span className={styles.statLabel}>
                  {saved < 0 ? c.sizeIncrease : c.saved}
                </span>
                <strong className={styles.statValue}>
                  {result ? `${Math.abs(saved).toFixed(1)}%` : "-"}
                </strong>
              </div>
            </div>

            <div className={styles.workspaces}>
              <section className={styles.panel} aria-label={c.svgInputAria}>
                <div className={styles.cardHeader}>
                  <span className={styles.cardTitleGroup}>
                    <span
                      className={`${styles.partDot} ${styles.partDotSource}`}
                      aria-hidden="true"
                    />
                    <h2>{c.sourceSvg}</h2>
                  </span>
                  <div className={styles.cardActions}>
                    <ActionButton
                      variant="ghost"
                      size="sm"
                      iconOnly
                      success={copiedSource}
                      title={c.copySourceTitle}
                      aria-label={c.copySourceTitle}
                      disabled={!source}
                      onClick={async () => {
                        try {
                          await navigator.clipboard.writeText(source);
                          setCopiedSource(true);
                          setTimeout(() => setCopiedSource(false), 1800);
                          showSnackbar(c.sourceCopied, "success");
                        } catch {
                          showSnackbar(c.copyErr, "error");
                        }
                      }}
                    >
                      {copiedSource ? <Check size={14} /> : <Copy size={14} />}
                    </ActionButton>
                    <ActionButton
                      variant="danger"
                      size="sm"
                      iconOnly
                      title={c.clearSource}
                      aria-label={c.clearSource}
                      disabled={!source}
                      onClick={() => {
                        edit("");
                        showSnackbar(c.clearedMsg, "info");
                      }}
                    >
                      <Trash2 size={14} aria-hidden="true" />
                    </ActionButton>
                  </div>
                </div>

                <div className={styles.cardBody}>
                  <div className={styles.sourceEditorWrap} data-invalid={!!error}>
                    <div
                      ref={backdropRef}
                      className={styles.sourceBackdrop}
                      aria-hidden="true"
                    >
                      {highlightedSource}
                      {"\n"}
                    </div>
                    <textarea
                      className={styles.sourceInput}
                      value={source}
                      aria-label={c.svgSourceAria}
                      aria-invalid={!!error}
                      spellCheck={false}
                      autoCapitalize="off"
                      autoCorrect="off"
                      wrap="off"
                      placeholder={
                        '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24">\n  <!-- Paste your SVG here -->\n</svg>'
                      }
                      onChange={(event) => edit(event.target.value)}
                      onScroll={(event) => {
                        if (backdropRef.current) {
                          backdropRef.current.scrollTop = event.currentTarget.scrollTop;
                          backdropRef.current.scrollLeft = event.currentTarget.scrollLeft;
                        }
                      }}
                    />
                  </div>
                </div>
              </section>

              <SvgPreview result={result} pending={pending} />
            </div>

            {/* Inline status / validation alert below the two-column editor area */}
            {error ? (
              <Alert variant="error">{error}</Alert>
            ) : result?.warnings.length ? (
              <Alert variant="warning">{result.warnings.join(" • ")}</Alert>
            ) : result ? (
              <Alert variant="success">{c.svgReady}</Alert>
            ) : (
              <Alert variant="info">{pending ? c.optimizing : c.svgIdle}</Alert>
            )}

            <div className={styles.bottomGrid}>
              <section className={styles.panel} aria-label={c.optSettingsAria}>
                <div className={styles.cardHeader}>
                  <span className={styles.cardTitleGroup}>
                    <span
                      className={`${styles.partDot} ${styles.partDotSettings}`}
                      aria-hidden="true"
                    />
                    <h2>{c.optTitle}</h2>
                  </span>
                  <ActionButton
                    variant="secondary"
                    size="sm"
                    onClick={() => {
                      setOptions(defaultOptions);
                      showSnackbar(c.resetSettingsMsg, "info");
                    }}
                  >
                    <RotateCcw size={13} aria-hidden="true" />
                    {c.resetSettings}
                  </ActionButton>
                </div>

                <div className={styles.cardBody}>
                  <div className={styles.options}>
                    {optionLabels.map((item) => (
                      <label className={styles.check} key={item.key}>
                        <Checkbox
                          checked={options[item.key]}
                          onChange={(event) =>
                            setOptions((previous) => ({
                              ...previous,
                              [item.key]: event.target.checked,
                            }))
                          }
                        />
                        <span>{c.options[item.key]}</span>
                      </label>
                    ))}
                  </div>

                  <label className={styles.precision}>
                    <span>{c.precisionLabel}</span>
                    <strong>{options.precision}</strong>
                    <RangeInput
                      min={1}
                      max={5}
                      step={1}
                      disabled={!options.numbers}
                      value={options.precision}
                      onChange={(event) =>
                        setOptions((previous) => ({
                          ...previous,
                          precision: Number(event.target.value),
                        }))
                      }
                    />
                    <span className={styles.hint}>{c.precisionHint}</span>
                  </label>
                </div>
              </section>

              <section className={styles.panel} aria-label={c.exportAria}>
                <div className={styles.cardHeader}>
                  <span className={styles.cardTitleGroup}>
                    <span
                      className={`${styles.partDot} ${styles.partDotExport}`}
                      aria-hidden="true"
                    />
                    <h2>{c.exportTitle}</h2>
                  </span>
                  <div className={styles.cardActions}>
                    <ActionButton
                      variant="primary"
                      size="sm"
                      success={copiedOutput}
                      title={c.copyCodeTitle}
                      aria-label={c.copyCodeTitle}
                      disabled={!output || pending}
                      onClick={async () => {
                        try {
                          await navigator.clipboard.writeText(output);
                          trackToolUsed("svg-optimizer");
                          setCopiedOutput(true);
                          setTimeout(() => setCopiedOutput(false), 1800);
                          showSnackbar(
                            c.copiedMsg.replace("{lbl}", selectedFormat.label),
                            "success"
                          );
                        } catch {
                          showSnackbar(c.copyErr, "error");
                        }
                      }}
                    >
                      {copiedOutput ? <Check size={14} /> : <Copy size={14} />}
                      {c.copy}
                    </ActionButton>
                    <ActionButton
                      variant="secondary"
                      size="sm"
                      disabled={!output || pending}
                      onClick={() => {
                        const targetName = `${
                          format === "jsx" || format === "tsx" ? componentName : filename
                        }.${selectedFormat.extension}`;
                        downloadBlob(
                          new Blob([output], { type: selectedFormat.mime }),
                          targetName
                        );
                        showSnackbar(
                          c.downloadedMsg.replace("{name}", targetName),
                          "success"
                        );
                      }}
                    >
                      <Download size={14} aria-hidden="true" /> {c.download}
                    </ActionButton>
                  </div>
                </div>

                <div className={styles.cardBody}>
                  <div className={styles.tabs}>
                    <SegmentedTabs
                      value={format}
                      onChange={setFormat}
                      options={exportFormats}
                      ariaLabel={c.outputFmtAria}
                      size="sm"
                    />
                  </div>

                  {reactFormat ? (
                    <TextField
                      variant="basic"
                      mono
                      label={c.reactNameLabel}
                      fieldClassName={styles.componentNameField}
                      value={componentName}
                      maxLength={60}
                      onChange={(event) => setComponentName(event.target.value)}
                      spellCheck={false}
                      error={!validName ? c.reactNameErr : null}
                    />
                  ) : null}

                  <TextAreaField
                    variant="basic"
                    mono
                    readOnly
                    fieldClassName={styles.editorField}
                    className={styles.outputEditor}
                    value={output}
                    aria-label={c.outputCodeAria.replace("{lbl}", selectedFormat.label)}
                    spellCheck={false}
                    wrap="off"
                    placeholder={pending ? c.generatingOutput : c.outputPlaceholder}
                  />

                  <p className={styles.hint}>{c.exportHint}</p>
                </div>
              </section>
            </div>
          </div>
        </>
      )}

      <Snackbar snackbar={snackbar} onDismiss={dismissSnackbar} />
    </div>
  );
}
