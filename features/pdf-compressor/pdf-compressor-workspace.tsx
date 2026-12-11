"use client";

import { useRef, useState } from "react";
import {
  CheckCircle2,
  FileArchive,
  FileDown,
  FileText,
  FolderOpen,
  RotateCcw,
  Upload,
} from "lucide-react";

import { ToolHeader } from "@/components/cummon/tool-header";
import { ActionButton } from "@/components/ui/action-button";
import { Alert } from "@/components/ui/alert";
import { DropArea } from "@/components/ui/drop-area";
import { SegmentedTabs, type TabOption } from "@/components/ui/segmented-tabs";
import { Snackbar } from "@/components/ui/snackbar";
import { StatTile } from "@/components/ui/stat-tile";
import { TextField } from "@/components/ui/text-field";
import { useSnackbar } from "@/hooks/use-snackbar";
import { useToolFile } from "@/hooks/use-tool-file";
import { trackToolUsed } from "@/lib/browser/analytics";
import { downloadBlob } from "@/lib/browser/download";
import { formatBytes } from "@/lib/format/file-size";
import { useI18n } from "@/lib/i18n/context";
import { validatePdfFile } from "@/lib/pdf/validate-file";

import { compressPdf, type Preset } from "./compress-pdf";
import styles from "./styles.module.css";

const levels = ["light", "balanced", "strong"] as const satisfies readonly Preset[];

export function PdfCompressorWorkspace() {
  const { locale, t } = useI18n();
  const copy = t.pdfCompressor;
  const numberLocale = locale === "id" ? "id-ID" : "en-US";
  const fileInputRef = useRef<HTMLInputElement>(null);
  const { snackbar, showSnackbar, dismissSnackbar } = useSnackbar();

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

  const levelOptions: TabOption<Preset>[] = levels.map((value) => ({
    value,
    label: copy.levels[value].label,
    badge: value === "balanced" ? copy.recommended : undefined,
  }));

  function selectFiles(files: File[]) {
    if (files.length !== 1) {
      setError(copy.oneFile);
      showSnackbar(copy.oneFile, "error");
      return;
    }
    const validation = validatePdfFile(files[0]);
    if (!validation.valid) {
      const message =
        locale === "en"
          ? validation.error ?? copy.error
          : knownErrors[validation.error ?? ""] ??
            copy.tooLarge.replace("{size}", formatBytes(files[0].size));
      setError(message);
      showSnackbar(message, "error");
      return;
    }
    setError("");
    setFile(files[0]);
    setResult(undefined);
    showSnackbar(copy.fileLoaded.replace("{name}", files[0].name), "info");
  }

  async function compress(source: File) {
    setBusy(true);
    setError("");
    try {
      const compressed = await compressPdf(source, preset);
      setResult(compressed);
      trackToolUsed("pdf-compressor");
      if (compressed) {
        const pct = ((1 - compressed.size / source.size) * 100).toLocaleString(
          numberLocale,
          { minimumFractionDigits: 1, maximumFractionDigits: 1 }
        );
        showSnackbar(copy.compressSuccess.replace("{percent}", pct), "success");
      } else {
        showSnackbar(copy.compressUnchanged, "info");
      }
    } catch (cause) {
      const message = cause instanceof Error ? cause.message : "";
      const localized =
        locale === "en" ? message || copy.error : knownErrors[message] ?? copy.error;
      setError(localized);
      showSnackbar(localized, "error");
    } finally {
      setBusy(false);
    }
  }

  function handleReset() {
    setFile(null);
    setResult(undefined);
    setError("");
    setTarget("");
    showSnackbar(copy.resetNotice, "info");
  }

  useToolFile("pdf-compressor", (source) => selectFiles([source]));

  const resultSize = result?.size ?? file?.size ?? 0;
  const targetNum = Number(target);
  const targetBytes = Number.isFinite(targetNum) && targetNum > 0 ? targetNum * 1_000_000 : 0;
  const savingsPercent =
    file && result
      ? ((1 - result.size / file.size) * 100).toLocaleString(numberLocale, {
          minimumFractionDigits: 1,
          maximumFractionDigits: 1,
        })
      : null;
  const ratioPercent =
    file && result ? Math.max(4, Math.min(100, (result.size / file.size) * 100)) : 100;

  const statusTone = busy
    ? "busy"
    : result === undefined
      ? "ready"
      : result
        ? "done"
        : "unchanged";
  const statusLabel = busy
    ? copy.statusBusy
    : result === undefined
      ? copy.statusReady
      : result
        ? copy.statusDone
        : copy.statusUnchanged;

  return (
    <div
      className={`workspace-page page-width ${styles.scope}`}
      onDragOver={(event) => {
        if (file) event.preventDefault();
      }}
      onDrop={(event) => {
        if (file) {
          event.preventDefault();
          selectFiles(Array.from(event.dataTransfer.files));
        }
      }}
    >
      <ToolHeader
        toolSlug="pdf-compressor"
        title={copy.title}
        icon={<FileArchive size={24} />}
      />

      {!file ? (
        <div className={`drop-stage ${styles.dropStage}`}>
          <DropArea
            accept=".pdf,application/pdf"
            fileKind="pdf"
            variant="stacked"
            iconTone="lime"
            label={copy.dropLabel}
            inputRef={fileInputRef}
            title={copy.add}
            description={copy.drop}
            hint={copy.limit}
            icon={<Upload size={26} />}
            buttonLabel={copy.choose}
            buttonIcon={<FolderOpen size={14} />}
            buttonVariant="primary"
            disabled={busy}
            onFiles={selectFiles}
          />
        </div>
      ) : (
        <>
          <DropArea
            hidden
            accept=".pdf,application/pdf"
            inputRef={fileInputRef}
            title={copy.add}
            onFiles={selectFiles}
          />

          <div className={styles.toolbar}>
            <div className={styles.toolbarGroup}>
              <div className={styles.fileBadge} title={file.name}>
                <FileText size={15} aria-hidden="true" />
                <span className={styles.fileName}>{file.name}</span>
                <span className={styles.fileSize}>{formatBytes(file.size)}</span>
              </div>
              <span className={styles.statusBadge} data-tone={statusTone}>
                {statusLabel}
              </span>
            </div>

            <div className={styles.toolbarGroup}>
              <ActionButton
                size="sm"
                variant="secondary"
                disabled={busy}
                onClick={() => fileInputRef.current?.click()}
              >
                <FolderOpen size={14} aria-hidden="true" />
                {copy.replace}
              </ActionButton>
              <ActionButton
                size="sm"
                variant="secondary"
                dangerHover
                disabled={busy}
                onClick={handleReset}
              >
                <RotateCcw size={14} aria-hidden="true" />
                {copy.reset}
              </ActionButton>
            </div>
          </div>

          <div className={styles.editorGrid}>
            <form
              className={styles.panel}
              onSubmit={(event) => {
                event.preventDefault();
                if (!busy) void compress(file);
              }}
            >
              <div className={styles.section}>
                <div className={styles.sectionHeader}>
                  <h2 className={styles.sectionTitle}>{copy.level}</h2>
                </div>
                <SegmentedTabs
                  value={preset}
                  onChange={(next) => {
                    setPreset(next);
                  }}
                  options={levelOptions}
                  size="sm"
                  ariaLabel={copy.level}
                  className={styles.levelTabs}
                />
                <p className={styles.levelDescription}>{copy.levels[preset].description}</p>
              </div>

              <div className={styles.section}>
                <div className={styles.sectionHeader}>
                  <span className={styles.sectionTitle}>{copy.uploadLimit}</span>
                  <span className={styles.optionalTag}>{copy.optional}</span>
                </div>
                <TextField
                  variant="basic"
                  mono
                  type="number"
                  name="upload-limit"
                  inputMode="decimal"
                  min={0.01}
                  max={50}
                  step="any"
                  label={copy.maximum}
                  hint={copy.uploadHint}
                  placeholder={copy.limitPlaceholder}
                  value={target}
                  disabled={busy}
                  fieldClassName={styles.limitField}
                  onChange={(event) => setTarget(event.target.value)}
                />
              </div>

              <div className={styles.panelFooter}>
                {busy ? (
                  <div
                    className={styles.progressTrack}
                    role="progressbar"
                    aria-label={copy.busy}
                    aria-busy="true"
                  >
                    <div className={styles.progressFillIndeterminate} />
                  </div>
                ) : null}
                <div className={styles.actionsRow}>
                  <ActionButton type="submit" variant="primary" loading={busy}>
                    {busy ? null : <FileArchive size={16} aria-hidden="true" />}
                    {busy
                      ? copy.busy
                      : result !== undefined
                        ? copy.recompress
                        : copy.compress}
                  </ActionButton>
                </div>
              </div>
            </form>

            <section
              className={styles.panel}
              aria-labelledby="pdf-result-heading"
              aria-live="polite"
            >
              {result === undefined ? (
                <div className={styles.readyCard}>
                  <div className={styles.readyIcon}>
                    <FileArchive size={22} aria-hidden="true" />
                  </div>
                  <h2 id="pdf-result-heading">{copy.readyTitle}</h2>
                  <p>{copy.readyHint}</p>
                </div>
              ) : (
                <>
                  <div className={styles.resultHeader}>
                    <div className={styles.resultTitleGroup}>
                      {result ? (
                        <CheckCircle2
                          size={20}
                          className={styles.resultIcon}
                          aria-hidden="true"
                        />
                      ) : null}
                      <h2 id="pdf-result-heading">
                        {result ? copy.done : copy.unchanged}
                      </h2>
                    </div>
                    {savingsPercent ? (
                      <span className={styles.statusBadge} data-tone="done">
                        {copy.smaller.replace("{percent}", savingsPercent)}
                      </span>
                    ) : null}
                  </div>

                  <div className={styles.statsGrid}>
                    <StatTile label={copy.original} value={formatBytes(file.size)} />
                    <StatTile
                      label={copy.compressed}
                      value={formatBytes(resultSize)}
                      tone={result ? "mint" : "default"}
                    />
                    <StatTile
                      label={copy.savings}
                      value={savingsPercent ? `-${savingsPercent}%` : copy.noSavings}
                      tone={result ? "lime" : "default"}
                    />
                  </div>

                  {result ? (
                    <div className={styles.comparisonBlock}>
                      <div className={styles.comparisonHeader}>
                        <span>{copy.comparisonTitle}</span>
                        <span className={styles.comparisonValue}>
                          {formatBytes(result.size)} / {formatBytes(file.size)}
                        </span>
                      </div>
                      <div className={styles.progressTrack} aria-hidden="true">
                        <div
                          className={styles.ratioFill}
                          style={{ width: `${ratioPercent}%` }}
                        />
                      </div>
                    </div>
                  ) : (
                    <p className={styles.unchangedNote}>
                      {copy.originalSize.replace("{size}", formatBytes(file.size))}{" "}
                      {preset === "strong" ? copy.optimized : copy.tryStrong}
                    </p>
                  )}

                  <div className={styles.panelFooter}>
                    <div className={styles.actionsRow}>
                      {result ? (
                        <ActionButton
                          variant="primary"
                          onClick={() => {
                            downloadBlob(
                              result,
                              `${file.name.replace(/\.pdf$/i, "")}-compressed.pdf`
                            );
                            showSnackbar(copy.downloaded, "success");
                          }}
                        >
                          <FileDown size={16} aria-hidden="true" />
                          {copy.download}
                        </ActionButton>
                      ) : null}
                      <ActionButton
                        variant="secondary"
                        disabled={busy}
                        onClick={() => setResult(undefined)}
                      >
                        {copy.tryOther}
                      </ActionButton>
                    </div>
                  </div>
                </>
              )}
            </section>
          </div>
        </>
      )}

      {error ? (
        <Alert variant="error" className={styles.statusAlert}>
          {error}
        </Alert>
      ) : null}

      {!error && file && result !== undefined && targetBytes > 0 ? (
        <Alert
          variant={resultSize <= targetBytes ? "success" : "warning"}
          className={styles.statusAlert}
        >
          {resultSize <= targetBytes
            ? copy.fits.replace("{limit}", target)
            : copy.exceeds.replace("{limit}", target)}
        </Alert>
      ) : null}

      <Snackbar snackbar={snackbar} onDismiss={dismissSnackbar} />
    </div>
  );
}
