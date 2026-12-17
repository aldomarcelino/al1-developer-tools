"use client";

import { useToolFile } from "@/hooks/use-tool-file";
import React, { useMemo, useRef, useState } from "react";
import Link from "next/link";
import {
  Archive,
  ArrowRight,
  Download,
  FileSliders,
  Grid2x2,
  List,
  Presentation,
  RefreshCw,
  Scissors,
  Trash2,
  Upload,
  X,
} from "lucide-react";
import type {
  PptxInspectionResult,
  PptxProcessingStage,
  SplitMode,
  SplitResult,
} from "@/lib/pptx-engine/types";
import {
  parseSlideRangeSyntax,
  sanitizeOutputFilename,
  validatePptxFileMeta,
} from "@/lib/pptx-engine/validation/input-validator";
import { inspectPptxInWorker, splitPptxInWorker } from "@/lib/pptx-engine/workers/client";
import { ToolHeader } from "@/components/cummon/tool-header";
import { ActionButton } from "@/components/ui/action-button";
import { Alert } from "@/components/ui/alert";
import { Checkbox } from "@/components/ui/checkbox";
import { DropArea } from "@/components/ui/drop-area";
import { SegmentedTabs } from "@/components/ui/segmented-tabs";
import { Snackbar } from "@/components/ui/snackbar";
import { StatTile } from "@/components/ui/stat-tile";
import { TextField } from "@/components/ui/text-field";
import { useSnackbar } from "@/hooks/use-snackbar";
import { trackToolUsed } from "@/lib/browser/analytics";
import { downloadBlob } from "@/lib/browser/download";
import { useI18n } from "@/lib/i18n/context";
import styles from "../split-pptx.module.css";

const STAGE_PROGRESS: Record<PptxProcessingStage, number> = {
  reading: 15,
  analyzing: 32,
  "resolving-dependencies": 52,
  building: 74,
  validating: 90,
  "preparing-download": 98,
};

function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

export function SplitPptxWorkspace() {
  const { t } = useI18n();
  const copy = t.pptxTools;
  const { snackbar, showSnackbar, dismissSnackbar } = useSnackbar();

  const [fileName, setFileName] = useState("");
  const [fileSize, setFileSize] = useState(0);
  const [buffer, setBuffer] = useState<ArrayBuffer | null>(null);
  const [inspection, setInspection] = useState<PptxInspectionResult | null>(null);
  const [loadingFile, setLoadingFile] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const [mode, setMode] = useState<SplitMode>("extract");
  const [selectedSlides, setSelectedSlides] = useState<number[]>([]);
  const [viewMode, setViewMode] = useState<"grid" | "list">("grid");
  const [rangeInput, setRangeInput] = useState("1-3, 4-5");
  const [allowOverlap, setAllowOverlap] = useState(false);
  const [everyN, setEveryN] = useState(5);
  const [outputPrefix, setOutputPrefix] = useState("split-deck");

  const [processing, setProcessing] = useState(false);
  const [stage, setStage] = useState<PptxProcessingStage | null>(null);
  const [stageDetail, setStageDetail] = useState<string | undefined>();
  const [result, setResult] = useState<SplitResult | null>(null);
  const abortRef = useRef<AbortController | null>(null);
  const replaceInputRef = useRef<HTMLInputElement | null>(null);

  const handleLoadFiles = async (files: File[]) => {
    const file = files[0];
    if (!file) return;

    const metaErr = validatePptxFileMeta(file.name, file.size);
    if (metaErr) {
      setErrorMsg(metaErr);
      showSnackbar(metaErr, "error");
      return;
    }

    abortRef.current?.abort();
    const controller = new AbortController();
    abortRef.current = controller;

    setLoadingFile(true);
    setErrorMsg(null);
    setResult(null);
    setStage("reading");

    try {
      const ab = await file.arrayBuffer();
      const info = await inspectPptxInWorker(
        file.name,
        file.size,
        ab,
        (s, d) => {
          setStage(s);
          setStageDetail(d);
        },
        controller.signal
      );

      setBuffer(ab);
      setFileName(file.name);
      setFileSize(file.size);
      setInspection(info);
      setSelectedSlides(info.slides.map((s) => s.index));
      setOutputPrefix(sanitizeOutputFilename(file.name, "presentation"));
      if (info.slideCount >= 2) {
        const mid = Math.ceil(info.slideCount / 2);
        setRangeInput(`1-${mid}, ${mid + 1}-${info.slideCount}`);
      } else {
        setRangeInput("1");
      }
      setAllowOverlap(false);
      showSnackbar(
        copy.split.fileLoadedMsg
          .replace("{name}", file.name)
          .replace("{count}", String(info.slideCount)),
        "success"
      );
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Could not read presentation.";
      setErrorMsg(msg);
      showSnackbar(msg, "error");
    } finally {
      setLoadingFile(false);
      setStage(null);
      setStageDetail(undefined);
    }
  };

  const handleRemoveFile = () => {
    abortRef.current?.abort();
    setBuffer(null);
    setFileName("");
    setFileSize(0);
    setInspection(null);
    setSelectedSlides([]);
    setResult(null);
    setErrorMsg(null);
    showSnackbar(copy.split.fileRemovedMsg, "info");
  };

  const toggleSlide = (idx: number) => {
    setSelectedSlides((prev) =>
      prev.includes(idx)
        ? prev.filter((n) => n !== idx)
        : [...prev, idx].sort((a, b) => a - b)
    );
  };

  const handleDownload = (blob: Blob, name: string) => {
    downloadBlob(blob, name);
    showSnackbar(copy.split.downloadStartedMsg.replace("{name}", name), "success");
  };

  const parsedRange = useMemo(() => {
    if (!inspection) return { ranges: [], errors: [], overlaps: [] };
    return parseSlideRangeSyntax(rangeInput, inspection.slideCount);
  }, [rangeInput, inspection]);

  const everyNFileCount = useMemo(() => {
    if (!inspection) return 0;
    const n = Math.max(1, Math.floor(everyN || 1));
    return Math.ceil(inspection.slideCount / n);
  }, [inspection, everyN]);

  const canProcess = useMemo(() => {
    if (!inspection || !buffer || processing) return false;
    if (mode === "extract") return selectedSlides.length > 0;
    if (mode === "ranges") {
      if (parsedRange.errors.length > 0 || parsedRange.ranges.length === 0) return false;
      if (parsedRange.overlaps.length > 0 && !allowOverlap) return false;
      return true;
    }
    if (mode === "every-n") return everyN >= 1;
    return inspection.slideCount > 0;
  }, [
    inspection,
    buffer,
    processing,
    mode,
    selectedSlides,
    parsedRange,
    allowOverlap,
    everyN,
  ]);

  const handleProcess = async () => {
    if (!buffer || !inspection || !canProcess) return;

    abortRef.current?.abort();
    const controller = new AbortController();
    abortRef.current = controller;

    setProcessing(true);
    setErrorMsg(null);
    setResult(null);
    setStage("reading");

    try {
      const splitRes = await splitPptxInWorker(
        fileName,
        buffer,
        {
          mode,
          selectedSlides,
          ranges: parsedRange.ranges,
          everyN,
          outputPrefix,
        },
        (s, d) => {
          setStage(s);
          setStageDetail(d);
        },
        controller.signal
      );

      setResult(splitRes);
      trackToolUsed("split-pptx");
      showSnackbar(copy.split.resultTitle, "success");
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Failed to split presentation.";
      setErrorMsg(msg);
      showSnackbar(msg, msg === "Processing cancelled." ? "info" : "error");
    } finally {
      setProcessing(false);
      setStage(null);
      setStageDetail(undefined);
    }
  };

  const progressPct = stage ? STAGE_PROGRESS[stage] : 0;

  useToolFile("split-pptx", (file) => void handleLoadFiles([file]));

  return (
    <div className={`workspace-page page-width ${styles.scope}`}>
      <ToolHeader
        title={copy.split.title}
        toolSlug="split-pptx"
        icon={<Scissors size={24} />}
      />

      {!inspection ? (
        <div className="drop-stage">
          <DropArea
            variant="stacked"
            iconTone="orange"
            accept=".pptx"
            fileKind="doc"
            title={copy.split.dropTitle}
            description={copy.split.subtitle}
            hint={copy.split.dropHint}
            buttonLabel={copy.split.browseLabel}
            buttonIcon={<Upload size={15} />}
            privacyLabel={copy.privacyNote}
            loading={loadingFile}
            onFiles={handleLoadFiles}
          />
          {errorMsg && (
            <div className={styles.dropErrorWrap}>
              <Alert variant="error" onDismiss={() => setErrorMsg(null)}>
                {errorMsg}
              </Alert>
            </div>
          )}
        </div>
      ) : (
        <div className={styles.workspaceBody}>
          {/* Loaded File Summary Bar */}
          <div className={styles.fileBar}>
            <div className={styles.fileMeta}>
              <span className={styles.fileIconBadge} aria-hidden="true">
                <Presentation size={18} />
              </span>
              <div className={styles.fileText}>
                <div className={styles.fileName}>{fileName}</div>
                <div className={styles.fileSub}>
                  {formatBytes(fileSize)} · {inspection.slideCount} {copy.slidesUnit} ·{" "}
                  {inspection.dimensions.aspectLabel}
                </div>
              </div>
            </div>

            <div className={styles.toolbarGroup}>
              <input
                ref={replaceInputRef}
                type="file"
                accept=".pptx"
                style={{ display: "none" }}
                onChange={(e) => {
                  const list = e.target.files ? Array.from(e.target.files) : [];
                  if (list.length > 0) handleLoadFiles(list);
                  e.target.value = "";
                }}
              />
              <ActionButton
                size="sm"
                variant="secondary"
                onClick={() => replaceInputRef.current?.click()}
              >
                <RefreshCw size={14} /> {copy.split.replaceFile}
              </ActionButton>
              <ActionButton size="sm" dangerHover onClick={handleRemoveFile}>
                <Trash2 size={14} /> {copy.split.removeFile}
              </ActionButton>
            </div>
          </div>

          <div className={styles.splitLayout}>
            {/* Left: Slide Organizer */}
            <section className={styles.panel} aria-label={copy.split.slideOrganizerAria}>
              <div className={styles.panelHeader}>
                <h2 className={styles.panelTitle}>
                  <span className={`${styles.geoAccent} ${styles.accentOrange}`} />
                  {inspection.slideCount} {copy.slidesUnit}
                  {mode === "extract" && (
                    <span className={styles.selectedHint}>
                      ({selectedSlides.length} {copy.split.selectedCount})
                    </span>
                  )}
                </h2>

                <div className={styles.toolbarGroup}>
                  <ActionButton
                    size="sm"
                    active={viewMode === "grid"}
                    iconOnly
                    aria-label={copy.split.gridView}
                    onClick={() => setViewMode("grid")}
                  >
                    <Grid2x2 size={15} />
                  </ActionButton>
                  <ActionButton
                    size="sm"
                    active={viewMode === "list"}
                    iconOnly
                    aria-label={copy.split.listView}
                    onClick={() => setViewMode("list")}
                  >
                    <List size={15} />
                  </ActionButton>
                </div>
              </div>

              {mode === "extract" && (
                <div className={styles.toolbarGroup}>
                  <ActionButton
                    size="sm"
                    variant="secondary"
                    onClick={() =>
                      setSelectedSlides(inspection.slides.map((s) => s.index))
                    }
                  >
                    {copy.split.selectAll}
                  </ActionButton>
                  <ActionButton
                    size="sm"
                    variant="secondary"
                    onClick={() => setSelectedSlides([])}
                  >
                    {copy.split.deselectAll}
                  </ActionButton>
                  <ActionButton
                    size="sm"
                    variant="secondary"
                    onClick={() =>
                      setSelectedSlides((prev) =>
                        inspection.slides
                          .map((s) => s.index)
                          .filter((n) => !prev.includes(n))
                      )
                    }
                  >
                    {copy.split.invert}
                  </ActionButton>
                  <ActionButton
                    size="sm"
                    variant="secondary"
                    onClick={() =>
                      setSelectedSlides(
                        inspection.slides.map((s) => s.index).filter((n) => n % 2 === 1)
                      )
                    }
                  >
                    {copy.split.odd}
                  </ActionButton>
                  <ActionButton
                    size="sm"
                    variant="secondary"
                    onClick={() =>
                      setSelectedSlides(
                        inspection.slides.map((s) => s.index).filter((n) => n % 2 === 0)
                      )
                    }
                  >
                    {copy.split.even}
                  </ActionButton>
                </div>
              )}

              <div className={viewMode === "grid" ? styles.slideGrid : styles.slideList}>
                {inspection.slides.map((slide) => {
                  const isSelected = selectedSlides.includes(slide.index);
                  const isSelectable = mode === "extract";
                  return (
                    <div
                      key={slide.index}
                      role={isSelectable ? "button" : undefined}
                      tabIndex={isSelectable ? 0 : undefined}
                      aria-pressed={isSelectable ? isSelected : undefined}
                      className={[
                        styles.slideCard,
                        isSelectable ? styles.slideCardSelectable : "",
                        isSelectable && isSelected ? styles.slideCardSelected : "",
                      ]
                        .filter(Boolean)
                        .join(" ")}
                      onClick={() => {
                        if (isSelectable) toggleSlide(slide.index);
                      }}
                      onKeyDown={(e) => {
                        if (isSelectable && (e.key === "Enter" || e.key === " ")) {
                          e.preventDefault();
                          toggleSlide(slide.index);
                        }
                      }}
                    >
                      <div className={styles.slideCardHeader}>
                        <span className={styles.slideNumberPill}>
                          <Presentation size={12} /> #{slide.index}
                        </span>
                        {isSelectable && (
                          <Checkbox
                            checked={isSelected}
                            onChange={() => toggleSlide(slide.index)}
                            aria-label={copy.split.selectSlideAria.replace(
                              "{index}",
                              String(slide.index)
                            )}
                          />
                        )}
                      </div>

                      <h3 className={styles.slideTitle}>{slide.title}</h3>
                      {slide.excerpt && (
                        <p className={styles.slideExcerpt}>{slide.excerpt}</p>
                      )}

                      <div className={styles.badgeRow}>
                        {slide.hasNotes && (
                          <span className={styles.badge}>{copy.notesBadge}</span>
                        )}
                        {slide.hasCharts && (
                          <span className={styles.badge}>{copy.chartsBadge}</span>
                        )}
                        {slide.hasMedia && (
                          <span className={styles.badge}>{copy.mediaBadge}</span>
                        )}
                        {slide.hasAnimations && (
                          <span className={styles.badge}>{copy.animBadge}</span>
                        )}
                        {slide.hasHyperlinks && (
                          <span className={styles.badge}>{copy.linkBadge}</span>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            </section>

            {/* Right: Split Configuration & Output */}
            <aside
              className={`${styles.panel} ${styles.configPanel}`}
              aria-label={copy.split.configHeading}
            >
              <div className={styles.panelHeader}>
                <h2 className={styles.panelTitle}>
                  <span className={`${styles.geoAccent} ${styles.accentGreen}`} />
                  <FileSliders size={16} />
                  {copy.split.configHeading}
                </h2>
              </div>

              <div className={styles.tabsWrap}>
                <SegmentedTabs
                  size="sm"
                  mobileSize="xs"
                  ariaLabel={copy.split.configHeading}
                  value={mode}
                  onChange={(val) => {
                    setMode(val as SplitMode);
                    setResult(null);
                  }}
                  options={[
                    { value: "extract", label: copy.split.modes.extract },
                    { value: "ranges", label: copy.split.modes.ranges },
                    { value: "every-n", label: copy.split.modes.everyN },
                    { value: "all", label: copy.split.modes.all },
                  ]}
                />
              </div>

              {mode === "ranges" && (
                <div className={styles.fieldBlock}>
                  <TextField
                    variant="basic"
                    mono
                    label={copy.split.rangeLabel}
                    hint={copy.split.rangeHint}
                    value={rangeInput}
                    onChange={(e) => setRangeInput(e.target.value)}
                    placeholder={copy.split.rangePlaceholder}
                    error={
                      parsedRange.errors.length > 0 ? parsedRange.errors.join(" ") : null
                    }
                  />

                  {parsedRange.overlaps.length > 0 && (
                    <Alert variant="warning">
                      <div className={styles.fieldBlock}>
                        <span>{parsedRange.overlaps.join("; ")}</span>
                        <label className={styles.checkboxLabel}>
                          <Checkbox
                            checked={allowOverlap}
                            onChange={(e) => setAllowOverlap(e.target.checked)}
                          />
                          {copy.split.allowOverlapLabel}
                        </label>
                      </div>
                    </Alert>
                  )}
                </div>
              )}

              {mode === "every-n" && (
                <TextField
                  variant="basic"
                  mono
                  type="number"
                  className={styles.numberFieldClean}
                  label={copy.split.everyNLabel}
                  value={everyN}
                  min={1}
                  max={inspection.slideCount}
                  step={1}
                  onWheel={(e) => e.currentTarget.blur()}
                  onChange={(e) => setEveryN(Math.max(1, Number(e.target.value) || 1))}
                  hint={(everyNFileCount === 1
                    ? copy.split.everyNPreviewSingular
                    : copy.split.everyNPreviewPlural
                  )
                    .replace("{files}", String(everyNFileCount))
                    .replace("{perFile}", String(everyN))}
                />
              )}

              {mode === "all" && (
                <Alert variant="info">
                  {(inspection.slideCount === 1
                    ? copy.split.allPreviewSingular
                    : copy.split.allPreviewPlural
                  ).replace("{total}", String(inspection.slideCount))}
                </Alert>
              )}

              <TextField
                variant="basic"
                mono
                label={copy.split.outputPrefixLabel}
                value={outputPrefix}
                placeholder={copy.split.outputPrefixPlaceholder}
                onChange={(e) => setOutputPrefix(e.target.value)}
              />

              {processing && stage ? (
                <div className={styles.progressCard} role="status" aria-live="polite">
                  <div className={styles.progressHeader}>
                    <span className={styles.progressTitle}>{copy.stages[stage]}</span>
                    <ActionButton
                      size="sm"
                      dangerHover
                      onClick={() => abortRef.current?.abort()}
                    >
                      <X size={14} /> {copy.cancel}
                    </ActionButton>
                  </div>
                  <div className={styles.progressTrack} aria-hidden="true">
                    <div
                      className={styles.progressFill}
                      style={{ width: `${progressPct}%` }}
                    />
                  </div>
                  {stageDetail && (
                    <span className={styles.progressDetail}>{stageDetail}</span>
                  )}
                </div>
              ) : (
                <ActionButton
                  variant="primary"
                  disabled={!canProcess}
                  onClick={handleProcess}
                >
                  <Scissors size={16} /> {copy.split.processBtn}
                </ActionButton>
              )}

              {/* Completion Summary */}
              {result && (
                <div className={styles.resultSection}>
                  <Alert variant="success" title={copy.split.resultTitle}>
                    {result.artifacts.length} {copy.split.generatedFiles.toLowerCase()}
                  </Alert>

                  <div className={styles.statsGrid}>
                    <StatTile
                      label={copy.split.originalSlides}
                      value={result.originalSlideCount}
                    />
                    <StatTile
                      label={copy.split.outputSlides}
                      value={result.totalOutputSlides}
                      tone="mint"
                    />
                    <StatTile
                      label={copy.split.generatedFiles}
                      value={result.artifacts.length}
                      tone="lime"
                    />
                  </div>

                  {result.zipBlob && result.zipFileName && (
                    <ActionButton
                      variant="primary"
                      onClick={() => handleDownload(result.zipBlob!, result.zipFileName!)}
                    >
                      <Archive size={16} /> {copy.downloadZip} (
                      {formatBytes(result.zipBlob.size)})
                    </ActionButton>
                  )}

                  <div className={styles.artifactList}>
                    {result.artifacts.map((art) => (
                      <div key={art.fileName} className={styles.artifactRow}>
                        <div className={styles.artifactInfo}>
                          <span className={styles.artifactName}>{art.fileName}</span>
                          <span className={styles.artifactMeta}>
                            {art.slideCount} {copy.slidesUnit} · {formatBytes(art.size)}
                          </span>
                        </div>
                        <ActionButton
                          size="sm"
                          variant="secondary"
                          onClick={() => handleDownload(art.blob, art.fileName)}
                        >
                          <Download size={14} /> {copy.download}
                        </ActionButton>
                      </div>
                    ))}
                  </div>

                  <div className={styles.resultFooter}>
                    <ActionButton
                      size="sm"
                      variant="secondary"
                      onClick={handleRemoveFile}
                    >
                      {copy.startOver}
                    </ActionButton>
                    <Link href="/tools/merge-pptx" className={styles.crossLink}>
                      {copy.split.crossLinkLabel} <ArrowRight size={14} />
                    </Link>
                  </div>
                </div>
              )}
            </aside>
          </div>

          {/* Inline status/validation alerts placed below the two-column workspace */}
          {(errorMsg || inspection.warnings.length > 0) && (
            <div className={styles.alertsStack}>
              {errorMsg && (
                <Alert variant="error" onDismiss={() => setErrorMsg(null)}>
                  {errorMsg}
                </Alert>
              )}
              {inspection.warnings.length > 0 && (
                <Alert variant="warning">
                  {inspection.warnings.map((w, i) => (
                    <div key={i}>{w}</div>
                  ))}
                </Alert>
              )}
            </div>
          )}
        </div>
      )}

      <Snackbar snackbar={snackbar} onDismiss={dismissSnackbar} />
    </div>
  );
}
