"use client";

import { useRef, useState } from "react";
import {
  Check,
  FileArchive,
  FileDown,
  FileText,
  FolderOpen,
  RotateCcw,
  ScanLine,
  Upload,
} from "lucide-react";

import { ToolHeader } from "@/components/cummon/tool-header";
import { ActionButton } from "@/components/ui/action-button";
import { Alert } from "@/components/ui/alert";
import { DropArea } from "@/components/ui/drop-area";
import { Snackbar } from "@/components/ui/snackbar";
import { TextField } from "@/components/ui/text-field";
import { useSnackbar } from "@/hooks/use-snackbar";
import { useToolFile } from "@/hooks/use-tool-file";
import { trackToolUsed } from "@/lib/browser/analytics";
import { downloadBlob } from "@/lib/browser/download";
import { useI18n } from "@/lib/i18n/context";
import { MAX_PDF_FILE_SIZE, validatePdfFile } from "@/lib/pdf/validate-file";

import { compressPdf, type CompressionProgress, type Preset } from "./compress-pdf";
import styles from "./styles.module.css";

const levels = ["light", "balanced", "strong"] as const satisfies readonly Preset[];
const bytesPerMB = 1_000_000;

function parseLimit(value: string) {
  if (!/^\d*(?:[.,]\d{0,6})?$/.test(value)) return null;
  const mb = Number(value.replace(",", "."));
  const bytes = Math.round(mb * bytesPerMB);
  return bytes > 0 && Number.isSafeInteger(bytes) ? bytes : null;
}

export function PdfCompressorWorkspace() {
  const { locale, t } = useI18n();
  const copy = t.pdfCompressor;
  const fileInputRef = useRef<HTMLInputElement>(null);
  const resultHeadingRef = useRef<HTMLHeadingElement>(null);
  const running = useRef(false);
  const { snackbar, showSnackbar, dismissSnackbar } = useSnackbar();

  const [file, setFile] = useState<File | null>(null);
  const [preset, setPreset] = useState<Preset>("balanced");
  const [target, setTarget] = useState("");
  const [result, setResult] = useState<{ blob: Blob | null; preset: Preset } | null>(
    null
  );
  const [error, setError] = useState("");
  const [progress, setProgress] = useState<CompressionProgress | null>(null);
  const busy = progress !== null;

  const knownErrors: Record<string, string> = {
    "Please choose a valid PDF file (.pdf extension).": copy.invalid,
    "Selected PDF file is empty (0 bytes).": copy.empty,
    "Password-protected or encrypted PDFs are unsupported.": copy.encrypted,
    "Could not read this PDF. Choose a valid PDF file.": copy.unreadable,
    "This PDF is digitally signed. Compress an unsigned copy instead.": copy.signed,
  };

  function formatSize(bytes: number) {
    const [value, unit] =
      bytes >= bytesPerMB
        ? ([bytes / bytesPerMB, "megabyte"] as const)
        : bytes >= 1_000
          ? ([bytes / 1_000, "kilobyte"] as const)
          : ([bytes, "byte"] as const);
    return new Intl.NumberFormat(locale, {
      style: "unit",
      unit,
      maximumFractionDigits: unit === "megabyte" ? 3 : 1,
    }).format(value);
  }

  function selectFiles(files: File[]) {
    if (running.current || files.length === 0) return;
    if (files.length !== 1) {
      setError(copy.oneFile);
      return;
    }

    const source = files[0];
    const validation = validatePdfFile(source);
    if (!validation.valid) {
      setError(
        source.size > MAX_PDF_FILE_SIZE
          ? copy.tooLarge.replace("{size}", formatSize(source.size))
          : (knownErrors[validation.error ?? ""] ?? copy.error)
      );
      return;
    }

    setFile(source);
    setResult(null);
    setError("");
  }

  async function compress(source: File, level: Preset) {
    if (running.current) return;
    running.current = true;
    setPreset(level);
    setError("");
    setProgress({ phase: "reading" });
    try {
      const blob = await compressPdf(source, level, setProgress);
      setResult({ blob, preset: level });
      const heading = resultHeadingRef.current;
      if (heading && heading.getBoundingClientRect().bottom > window.innerHeight) {
        heading.scrollIntoView({ block: "start" });
      }
      trackToolUsed("pdf-compressor");
    } catch (cause) {
      const message = cause instanceof Error ? cause.message : "";
      setError(knownErrors[message] ?? copy.error);
    } finally {
      running.current = false;
      setProgress(null);
    }
  }

  function handleReset() {
    if (running.current) return;
    setFile(null);
    setPreset("balanced");
    setTarget("");
    setResult(null);
    setError("");
    dismissSnackbar();
  }

  useToolFile("pdf-compressor", (source) => selectFiles([source]));

  const targetBytes = parseLimit(target.trim());
  const savedBytes = file && result?.blob ? file.size - result.blob.size : 0;
  const outputSize = file ? (result?.blob?.size ?? file.size) : 0;
  const savings = file ? savedBytes / file.size : 0;
  const percent = new Intl.NumberFormat(locale, {
    style: "percent",
    maximumFractionDigits: 1,
  });
  const savingsPercent =
    savings > 0 && savings < 0.001
      ? `<${percent.format(0.001)}`
      : percent.format(savings);
  const overLimit = targetBytes !== null && outputSize > targetBytes;
  const tryStrong = result && result.preset !== "strong" && (!result.blob || overLimit);
  const progressLabel =
    progress?.phase === "images"
      ? copy.processingImages
          .replace("{current}", String(progress.completed + 1))
          .replace("{total}", String(progress.total))
      : progress?.phase === "saving"
        ? copy.saving
        : copy.reading;
  const errorAlert = error ? (
    <Alert variant="error" className={styles.error} onDismiss={() => setError("")}>
      {error}
    </Alert>
  ) : null;

  return (
    <div
      className={`workspace-page page-width ${styles.scope}`}
      onDragOver={(event) => {
        if (!event.dataTransfer.types.includes("Files")) return;
        event.preventDefault();
        event.dataTransfer.dropEffect = running.current ? "none" : "copy";
      }}
      onDrop={(event) => {
        if (!event.dataTransfer.types.includes("Files")) return;
        event.preventDefault();
        selectFiles(Array.from(event.dataTransfer.files));
      }}
    >
      <ToolHeader
        toolSlug="pdf-compressor"
        title={copy.title}
        icon={<FileArchive size={24} />}
      />

      {!file ? (
        <>
          {errorAlert}
          <div className={`drop-stage ${styles.dropStage}`}>
            <DropArea
              accept=".pdf,application/pdf"
              fileKind="pdf"
              variant="stacked"
              iconTone="lime"
              label={copy.dropLabel}
              title={copy.add}
              description={copy.drop}
              hint={copy.limit}
              formatBadges={false}
              icon={<Upload size={26} />}
              buttonLabel={copy.choose}
              buttonIcon={<FolderOpen size={15} />}
              buttonVariant="primary"
              onFiles={selectFiles}
            />
          </div>
        </>
      ) : (
        <>
          <DropArea
            hidden
            accept=".pdf,application/pdf"
            inputRef={fileInputRef}
            title={copy.add}
            disabled={busy}
            onFiles={selectFiles}
          />

          <div className={styles.fileBar}>
            <div className={styles.fileDetails}>
              <div className={styles.fileIcon}>
                <FileText size={20} aria-hidden="true" />
              </div>
              <div className={styles.fileText}>
                <p title={file.name}>{file.name}</p>
                <span>{formatSize(file.size)}</span>
              </div>
            </div>
            <div className={styles.actions}>
              <ActionButton
                size="sm"
                disabled={busy}
                onClick={() => fileInputRef.current?.click()}
              >
                <FolderOpen size={15} aria-hidden="true" />
                {copy.replace}
              </ActionButton>
              <ActionButton
                size="sm"
                variant="ghost"
                disabled={busy}
                onClick={handleReset}
              >
                <RotateCcw size={15} aria-hidden="true" />
                {copy.reset}
              </ActionButton>
            </div>
          </div>
          {errorAlert}

          <div className={styles.grid}>
            <form
              className={styles.panel}
              onSubmit={(event) => {
                event.preventDefault();
                void compress(file, preset);
              }}
            >
              <fieldset className={styles.levels} disabled={busy}>
                <legend>{copy.level}</legend>
                {levels.map((level) => (
                  <label key={level} className={styles.level}>
                    <input
                      type="radio"
                      name="compression-level"
                      value={level}
                      checked={preset === level}
                      onChange={() => setPreset(level)}
                      aria-labelledby={`pdf-level-${level}`}
                      aria-describedby={`pdf-compression-${level}`}
                    />
                    <span>
                      <strong id={`pdf-level-${level}`}>
                        {copy.levels[level].label}
                      </strong>
                      <span id={`pdf-compression-${level}`}>
                        {copy.levels[level].description}
                      </span>
                    </span>
                  </label>
                ))}
              </fieldset>

              <TextField
                variant="basic"
                type="text"
                inputMode="decimal"
                name="upload-limit"
                label={copy.maximum}
                hint={copy.uploadHint}
                error={
                  target.trim() && targetBytes === null ? copy.invalidLimit : undefined
                }
                value={target}
                disabled={busy}
                onChange={(event) => setTarget(event.target.value)}
              />

              <ActionButton
                className={styles.compressButton}
                type="submit"
                variant="primary"
                loading={busy}
              >
                {busy ? null : <FileArchive size={17} aria-hidden="true" />}
                {busy ? copy.busy : copy.compress}
              </ActionButton>
            </form>

            <section className={styles.panel} aria-labelledby="pdf-result-heading">
              <h2 id="pdf-result-heading" ref={resultHeadingRef}>
                {copy.result}
              </h2>
              {progress ? (
                <div className={styles.emptyResult}>
                  <div className={styles.resultIcon}>
                    <FileArchive size={22} aria-hidden="true" />
                  </div>
                  <p role="status">{progressLabel}</p>
                  <progress
                    className={styles.progress}
                    aria-label={copy.busy}
                    value={progress.phase === "images" ? progress.completed : undefined}
                    max={progress.phase === "images" ? progress.total : undefined}
                  />
                </div>
              ) : result ? (
                <>
                  <div className={styles.resultSummary} role="status">
                    {result.blob && <Check size={22} aria-hidden="true" />}
                    <div>
                      <strong>
                        {result.blob
                          ? copy.smaller.replace("{percent}", savingsPercent)
                          : copy.unchanged}
                      </strong>
                      <p>
                        {result.blob
                          ? copy.saved.replace("{size}", formatSize(savedBytes))
                          : copy.optimized}{" "}
                        <span className={styles.resultLevel}>
                          {copy.resultLevel.replace(
                            "{level}",
                            copy.levels[result.preset].label
                          )}
                        </span>
                      </p>
                    </div>
                  </div>

                  <dl className={styles.comparison}>
                    <div>
                      <dt>{copy.original}</dt>
                      <dd>{formatSize(file.size)}</dd>
                      <dd className={styles.sizeTrack} aria-hidden="true">
                        <span />
                      </dd>
                    </div>
                    <div>
                      <dt>{result.blob ? copy.compressed : copy.retained}</dt>
                      <dd>{formatSize(outputSize)}</dd>
                      <dd className={styles.sizeTrack} aria-hidden="true">
                        <span
                          data-output={Boolean(result.blob)}
                          style={{ width: `${(1 - savings) * 100}%` }}
                        />
                      </dd>
                    </div>
                  </dl>

                  {targetBytes !== null && (
                    <Alert
                      variant={overLimit ? "warning" : "success"}
                      size="sm"
                      role="status"
                    >
                      {overLimit
                        ? copy.exceeds.replace(
                            "{size}",
                            formatSize(outputSize - targetBytes)
                          )
                        : copy.fits.replace("{limit}", formatSize(targetBytes))}
                    </Alert>
                  )}

                  <div className={styles.actions}>
                    <ActionButton
                      variant="primary"
                      onClick={() => {
                        const filename = result.blob
                          ? `${file.name.replace(/\.pdf$/i, "")}-compressed.pdf`
                          : file.name;
                        downloadBlob(result.blob ?? file, filename);
                        showSnackbar(copy.downloaded, "success");
                      }}
                    >
                      <FileDown size={16} aria-hidden="true" />
                      {result.blob ? copy.download : copy.downloadOriginal}
                    </ActionButton>
                    {tryStrong && (
                      <ActionButton onClick={() => void compress(file, "strong")}>
                        {copy.tryStrong}
                      </ActionButton>
                    )}
                  </div>
                </>
              ) : (
                <div className={styles.emptyResult}>
                  <div className={styles.resultIcon}>
                    <ScanLine size={23} aria-hidden="true" />
                  </div>
                  <p>{copy.readyHint}</p>
                </div>
              )}
            </section>
          </div>
        </>
      )}

      <Snackbar snackbar={snackbar} onDismiss={dismissSnackbar} />
    </div>
  );
}
