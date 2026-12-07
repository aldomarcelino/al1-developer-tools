"use client";

import { useI18n } from "@/lib/i18n/context";
import { useToolFile } from "@/hooks/use-tool-file";

import { trackToolUsed } from "@/lib/browser/analytics";

import { ArrowRight, CheckCircle2, FileArchive, FileDown, FileText } from "lucide-react";
import { useState } from "react";
import { ActionButton } from "@/components/ui/action-button";
import { Accordion } from "@/components/ui/accordion";
import { DropArea } from "@/components/ui/drop-area";
import { NumberInput } from "@/components/ui/number-input";
import { validatePdfFile } from "@/lib/pdf/validate-file";
import { downloadBlob } from "@/lib/browser/download";
import { formatBytes } from "@/lib/format/file-size";
import { compressPdf, type Preset } from "./compress-pdf";
import styles from "./styles.module.css";

const levels = ["light", "balanced", "strong"] as const satisfies readonly Preset[];

export function PdfCompressorWorkspace() {
  const { locale, t } = useI18n();
  const copy = t.pdfCompressor;
  const numberLocale = locale === "id" ? "id-ID" : "en-US";
  const knownErrors: Record<string, string> = {
    "Please choose a valid PDF file (.pdf extension).": copy.invalid,
    "Selected PDF file is empty (0 bytes).": copy.empty,
    "Password-protected or encrypted PDFs are unsupported.": copy.encrypted,
    "Could not read this PDF. Choose a valid PDF file.": copy.unreadable,
    "This PDF is digitally signed. Compress an unsigned copy instead.": copy.signed,
  };

  const [file, setFile] = useState<File | null>(null);
  const [preset, setPreset] = useState<Preset>("balanced");
  const [target, setTarget] = useState("");
  const [result, setResult] = useState<Blob | null | undefined>();
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  function selectFiles(files: File[]) {
    if (files.length !== 1) {
      setError(copy.oneFile);
      return;
    }
    const validation = validatePdfFile(files[0]);
    setError(
      validation.valid
        ? ""
        : locale === "en"
          ? validation.error ?? copy.error
          : knownErrors[validation.error ?? ""] ?? copy.tooLarge.replace("{size}", formatBytes(files[0].size))
    );
    if (validation.valid) {
      setFile(files[0]);
      setResult(undefined);
    }
  }

  async function compress(source: File) {
    setBusy(true);
    setError("");
    try {
      setResult(await compressPdf(source, preset));
      trackToolUsed("pdf-compressor");
    } catch (cause) {
      const message = cause instanceof Error ? cause.message : "";
      setError(locale === "en" ? message || copy.error : knownErrors[message] ?? copy.error);
    } finally {
      setBusy(false);
    }
  }

  useToolFile("pdf-compressor", (source) => selectFiles([source]));

  const resultSize = result?.size ?? file?.size ?? 0;
  const targetBytes = Number(target) * 1_000_000;

  return (
    <div className={`${styles.workspace} ${!file ? "drop-stage" : ""}`}>
      <DropArea
        accept=".pdf,application/pdf"
        variant={file ? "compact" : "stacked"}
        iconTone="lime"
        title={file?.name ?? copy.add}
        description={
          file
            ? formatBytes(file.size)
            : copy.drop
        }
        hint={file ? undefined : copy.limit}
        icon={<FileText size={24} />}
        buttonLabel={file ? copy.replace : copy.choose}
        buttonVariant={file ? "secondary" : "primary"}
        disabled={busy}
        onFiles={selectFiles}
      />
      <div role="status">{error ? <p className={styles.error}>{error}</p> : null}</div>

      {file && result === undefined ? (
        <form
          className="utility-panel utility-form"
          onSubmit={(event) => {
            event.preventDefault();
            if (!busy) void compress(file);
          }}
        >
          <fieldset className={styles.levels} disabled={busy}>
            <legend>{copy.level}</legend>
            <div className={styles.options}>
              {levels.map((value) => (
                <label className={styles.option} key={value}>
                  <input
                    type="radio"
                    name="compression-level"
                    checked={preset === value}
                    onChange={() => setPreset(value)}
                  />
                  <span>
                    <strong>{copy.levels[value].label}</strong>
                    {value === "balanced" ? (
                      <span className={styles.badge}>{copy.recommended}</span>
                    ) : null}
                    <span className={styles.description}>{copy.levels[value].description}</span>
                  </span>
                </label>
              ))}
            </div>
          </fieldset>
          <Accordion
            title={copy.uploadLimit}
            description={copy.optional}
            variant="inline"
            className={styles.limit}
          >
            <label className="utility-field">
              {copy.maximum}
              <NumberInput
                name="upload-limit"
                autoComplete="off"
                inputMode="decimal"
                min={0.01}
                step="any"
                max={50}
                value={target}
                onChange={(event) => setTarget(event.target.value)}
                onInvalid={(event) => {
                  const details = event.currentTarget.closest("details");
                  if (details) details.open = true;
                }}
                aria-describedby="pdf-limit-description"
              />
            </label>
            <p className="utility-hint" id="pdf-limit-description">
              {copy.uploadHint}
            </p>
          </Accordion>
          <div>
            <ActionButton type="submit" variant="primary" loading={busy}>
              {busy ? null : <FileArchive size={16} aria-hidden="true" />}
              {busy ? copy.busy : copy.compress}
            </ActionButton>
          </div>
        </form>
      ) : null}

      <div role="status">
        {file && result !== undefined ? (
          <section
            className="utility-panel utility-form"
            aria-labelledby="pdf-result-heading"
          >
            <div className={styles.resultHeading}>
              {result ? <CheckCircle2 size={22} aria-hidden="true" /> : null}
              <h2 id="pdf-result-heading">
                {result ? copy.done : copy.unchanged}
              </h2>
            </div>
            {result ? (
              <div className={styles.comparison}>
                <div>
                  <span>{copy.original}</span>
                  <strong>{formatBytes(file.size)}</strong>
                </div>
                <ArrowRight size={18} aria-hidden="true" />
                <div>
                  <span>{copy.compressed}</span>
                  <strong>{formatBytes(result.size)}</strong>
                </div>
                <span className={styles.badge}>
                  {copy.smaller.replace("{percent}", ((1 - result.size / file.size) * 100).toLocaleString(numberLocale, { minimumFractionDigits: 1, maximumFractionDigits: 1 }))}
                </span>
              </div>
            ) : (
              <p className="utility-hint">
                {copy.originalSize.replace("{size}", formatBytes(file.size))}{" "}
                {preset === "strong"
                  ? copy.optimized
                  : copy.tryStrong}
              </p>
            )}
            {targetBytes > 0 ? (
              <p className="utility-hint">
                {resultSize <= targetBytes
                  ? copy.fits.replace("{limit}", target)
                  : copy.exceeds.replace("{limit}", target)}
              </p>
            ) : null}
            <div className={styles.actions}>
              {result ? (
                <ActionButton
                  variant="primary"
                  onClick={() =>
                    downloadBlob(result, `${file.name.slice(0, -4)}-compressed.pdf`)
                  }
                >
                  <FileDown size={16} aria-hidden="true" /> {copy.download}
                </ActionButton>
              ) : null}
              <ActionButton onClick={() => setResult(undefined)}>
                {copy.tryOther}
              </ActionButton>
            </div>
          </section>
        ) : null}
      </div>
    </div>
  );
}
