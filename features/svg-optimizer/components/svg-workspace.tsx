"use client";

import { trackToolUsed } from "@/lib/browser/analytics";
import { useRef, useState } from "react";
import {
  VectorSquare,
  Upload,
  Sparkles,
  Copy,
  Download,
  Trash2,
  ArrowRight,
} from "lucide-react";
import { Checkbox } from "@/components/ui/checkbox";
import { RangeInput } from "@/components/ui/range-input";
import { DropArea } from "@/components/ui/drop-area";
import { ToolHeader } from "@/components/cummon/tool-header";
import { ActionButton } from "@/components/ui/action-button";
import { SegmentedTabs } from "@/components/ui/segmented-tabs";
import { Snackbar } from "@/components/ui/snackbar";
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

const copyByLocale = {
  en: {
    chooseSvgErr: "Choose a .svg file.",
    sizeLimitErr: "Keep SVG files within 512 KB.",
    readErr: "Could not read this SVG file.",
    dropLabel: "Upload SVG",
    dropTitle: "Give your SVG a lighter footprint",
    dropDesc: "Drop a .svg file or paste code below · Up to 512 KB · Processed on your device",
    chooseSvgAria: "Choose SVG file",
    oneAtATimeErr: "Choose one SVG at a time.",
    loadSample: "Load Sample SVG",
    original: "Original",
    optimized: "Optimized",
    sizeIncrease: "Size increase",
    saved: "Saved",
    svgInputAria: "SVG input",
    sourceSvg: "Source SVG",
    clearSource: "Clear SVG source",
    svgSourceAria: "SVG source code",
    optimizing: "Optimizing locally…",
    svgReady: "SVG ready. Preview and exports update automatically.",
    svgIdle: "Upload an SVG, paste code, or load the sample.",
    optSettingsAria: "Optimization settings",
    optTitle: "Optimization",
    resetSettings: "Reset settings",
    precisionLabel: "Decimal precision",
    precisionHint: "1 smaller · 5 more precise",
    exportAria: "SVG exports",
    exportTitle: "Export",
    copyCodeTitle: "Copy output code",
    copiedMsg: (lbl: string) => `${lbl} copied.`,
    copyErr: "Could not copy. Select the output to copy manually.",
    download: "Download",
    outputFmtAria: "SVG output format",
    reactNameLabel: "React component name",
    reactNameErr: "Use an uppercase letter followed by letters or digits; avoid React and SVGProps.",
    outputCodeAria: (lbl: string) => `${lbl} output code`,
  },
  id: {
    chooseSvgErr: "Pilih file berformat .svg.",
    sizeLimitErr: "Ukuran file SVG maksimal 512 KB.",
    readErr: "File SVG ini tidak dapat dibaca.",
    dropLabel: "Unggah SVG",
    dropTitle: "Ringankan ukuran file SVG Anda",
    dropDesc: "Taruh file .svg atau tempel kodenya di bawah · Maks. 512 KB · Diproses di perangkat Anda",
    chooseSvgAria: "Pilih file SVG",
    oneAtATimeErr: "Unggah satu file SVG dalam satu waktu.",
    loadSample: "Muat Contoh SVG",
    original: "Asli",
    optimized: "Dioptimalkan",
    sizeIncrease: "Ukuran bertambah",
    saved: "Hemat",
    svgInputAria: "Input SVG",
    sourceSvg: "Kode Sumber SVG",
    clearSource: "Bersihkan kode SVG",
    svgSourceAria: "Kode sumber SVG",
    optimizing: "Mengoptimalkan secara lokal…",
    svgReady: "SVG siap. Pratinjau dan kode ekspor otomatis diperbarui.",
    svgIdle: "Unggah file SVG, tempel kode, atau muat contoh yang tersedia.",
    optSettingsAria: "Pengaturan optimasi",
    optTitle: "Optimasi",
    resetSettings: "Reset pengaturan",
    precisionLabel: "Presisi desimal",
    precisionHint: "1 lebih ringkas · 5 lebih presisi",
    exportAria: "Ekspor SVG",
    exportTitle: "Ekspor",
    copyCodeTitle: "Salin kode output",
    copiedMsg: (lbl: string) => `${lbl} berhasil disalin.`,
    copyErr: "Gagal menyalin. Pilih teks output secara manual.",
    download: "Unduh",
    outputFmtAria: "Format output SVG",
    reactNameLabel: "Nama komponen React",
    reactNameErr: "Awali dengan huruf kapital diikuti huruf atau angka; hindari nama React dan SVGProps.",
    outputCodeAria: (lbl: string) => `Kode output ${lbl}`,
  },
} as const;

export function SvgWorkspace() {
  const { locale } = useI18n();
  const c = copyByLocale[locale];
  const [source, setSource] = useState("");
  const [options, setOptions] = useState(defaultOptions);
  const [componentName, setComponentName] = useState("SvgIcon");
  const [format, setFormat] = useState<ExportFormat>("svg");
  const [filename, setFilename] = useState("optimized");
  const revision = useRef(0);
  const { snackbar, showSnackbar, dismissSnackbar } = useSnackbar();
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
    dismissSnackbar();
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
      dismissSnackbar();
    } catch {
      showSnackbar(c.readErr, "error");
    }
  }
  return (
    <div className={`workspace-page page-width ${styles.scope}`}>
      <ToolHeader
        toolSlug="svg-optimizer"
        title="SVG Optimizer, Viewer & JSX Converter"
        icon={<VectorSquare size={24} />}
      />
      <DropArea
        variant="compact"
        label={c.dropLabel}
        title={c.dropTitle}
        description={c.dropDesc}
        accept=".svg,image/svg+xml"
        buttonLabel={c.dropLabel}
        buttonIcon={<Upload size={15} />}
        inputLabel={c.chooseSvgAria}
        onFiles={(files) => {
          if (files.length > 1) {
            showSnackbar(c.oneAtATimeErr, "error");
            return;
          }
          void loadFile(files[0]);
        }}
        actions={
          <ActionButton
            onClick={() => {
              edit(sampleSvg);
              setFilename("sample");
            }}
          >
            <Sparkles size={15} aria-hidden="true" /> {c.loadSample}
          </ActionButton>
        }
      />
      <div className={styles.stats} aria-live="polite">
        <div>
          <span>{c.original}</span>
          <strong>{result ? formatBytes(result.originalBytes) : "—"}</strong>
        </div>
        <ArrowRight size={18} aria-hidden="true" />
        <div>
          <span>{c.optimized}</span>
          <strong>{result ? formatBytes(result.optimizedBytes) : "—"}</strong>
        </div>
        <div className={styles.saving} data-increased={saved < 0}>
          <span>{saved < 0 ? c.sizeIncrease : c.saved}</span>
          <strong>{result ? `${Math.abs(saved).toFixed(1)}%` : "—"}</strong>
        </div>
      </div>
      {error ? (
        <p role="alert" className={styles.error}>
          {error}
        </p>
      ) : null}
      <div className={styles.workspaces}>
        <section className={styles.panel} aria-label={c.svgInputAria}>
          <div className={styles.sectionHeading}>
            <h2>{c.sourceSvg}</h2>
            <ActionButton
              size="sm"
              iconOnly
              title={c.clearSource}
              disabled={!source}
              onClick={() => edit("")}
            >
              <Trash2 size={15} aria-hidden="true" />
            </ActionButton>
          </div>
          <textarea
            className={`${styles.editor} ${styles.sourceEditor}`}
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
          />
          <p className={styles.hint} role="status">
            {pending ? c.optimizing : result ? c.svgReady : c.svgIdle}
          </p>
        </section>
        <SvgPreview result={result} pending={pending} />
      </div>
      <section className={styles.panel} aria-label={c.optSettingsAria}>
        <div className={styles.sectionHeading}>
          <h2>{c.optTitle}</h2>
          <ActionButton size="sm" onClick={() => setOptions(defaultOptions)}>
            {c.resetSettings}
          </ActionButton>
        </div>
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
              {item.label}
            </label>
          ))}
        </div>
        <label className={styles.precision}>
          {c.precisionLabel} <strong>{options.precision}</strong>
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
        {result?.warnings.length ? (
          <ul className={styles.warnings}>
            {result.warnings.map((warning) => (
              <li key={warning}>{warning}</li>
            ))}
          </ul>
        ) : null}
      </section>
      <section className={styles.panel} aria-label={c.exportAria}>
        <div className={styles.sectionHeading}>
          <h2>{c.exportTitle}</h2>
          <div className="flex items-center gap-2">
            <ActionButton
              size="sm"
              iconOnly
              title={c.copyCodeTitle}
              aria-label={c.copyCodeTitle}
              disabled={!output || pending}
              onClick={async () => {
                try {
                  await navigator.clipboard.writeText(output);
                  trackToolUsed("svg-optimizer");
                  showSnackbar(c.copiedMsg(selectedFormat.label));
                } catch {
                  showSnackbar(c.copyErr, "error");
                }
              }}
            >
              <Copy size={16} aria-hidden="true" />
            </ActionButton>
            <ActionButton
              size="sm"
              disabled={!output || pending}
              onClick={() =>
                downloadBlob(
                  new Blob([output], { type: selectedFormat.mime }),
                  `${format === "jsx" || format === "tsx" ? componentName : filename}.${selectedFormat.extension}`
                )
              }
            >
              <Download size={15} aria-hidden="true" /> {c.download}
            </ActionButton>
          </div>
        </div>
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
          <label className={styles.componentName}>
            {c.reactNameLabel}
            <input
              value={componentName}
              maxLength={60}
              onChange={(event) => setComponentName(event.target.value)}
              spellCheck={false}
              aria-label={c.reactNameLabel}
              aria-invalid={!validName}
              aria-describedby={!validName ? "svg-name-error" : undefined}
            />
            {!validName ? (
              <span id="svg-name-error" role="alert" className={styles.hint}>
                {c.reactNameErr}
              </span>
            ) : null}
          </label>
        ) : null}
        <textarea
          className={styles.editor}
          readOnly
          value={output}
          aria-label={c.outputCodeAria(selectedFormat.label)}
          spellCheck={false}
          wrap="off"
          placeholder={
            pending ? "Generating output…" : "Your optimized code will appear here."
          }
        />
        <p className={styles.hint}>
          React uses the modern JSX runtime. Vue includes v-pre to keep SVG text literal.
          Paste Data URIs into an img src or CSS url("…").
        </p>
      </section>
      <Snackbar snackbar={snackbar} onDismiss={dismissSnackbar} />
    </div>
  );
}
