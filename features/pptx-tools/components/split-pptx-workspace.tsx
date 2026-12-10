"use client";

import React, { useMemo, useRef, useState } from "react";
import Link from "next/link";
import {
  Archive,
  CheckCircle2,
  Download,
  FileSliders,
  Grid2x2,
  List,
  Lock,
  Presentation,
  RefreshCw,
  Scissors,
  Trash2,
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
import {
  inspectPptxInWorker,
  splitPptxInWorker,
} from "@/lib/pptx-engine/workers/client";
import { ToolHeader } from "@/components/cummon/tool-header";
import { ActionButton } from "@/components/ui/action-button";
import { Checkbox } from "@/components/ui/checkbox";
import { DropArea } from "@/components/ui/drop-area";
import { NumberInput } from "@/components/ui/number-input";
import { SegmentedTabs } from "@/components/ui/segmented-tabs";
import { Snackbar } from "@/components/ui/snackbar";
import { useSnackbar } from "@/hooks/use-snackbar";
import { trackToolUsed } from "@/lib/browser/analytics";
import { downloadBlob } from "@/lib/browser/download";
import { useI18n } from "@/lib/i18n/context";
import styles from "../styles.module.css";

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
  };

  const toggleSlide = (idx: number) => {
    setSelectedSlides((prev) =>
      prev.includes(idx) ? prev.filter((n) => n !== idx) : [...prev, idx].sort((a, b) => a - b)
    );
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
  }, [inspection, buffer, processing, mode, selectedSlides, parsedRange, allowOverlap, everyN]);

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

  return (
    <div className={`workspace-page page-width ${styles.workspace}`}>
      <ToolHeader title={copy.split.title} toolSlug="split-pptx" />

      <div className={styles.privacyBanner}>
        <Lock size={14} />
        <span>{copy.privacyNote}</span>
      </div>

      {errorMsg && (
        <div className={`${styles.alertBox} ${styles.alertError}`} role="alert">
          <strong>{errorMsg}</strong>
        </div>
      )}

      {/* Upload / File Summary */}
      {!inspection ? (
        <DropArea
          variant="centered"
          accept=".pptx"
          fileKind="doc"
          title={copy.split.dropTitle}
          hint={copy.split.dropHint}
          buttonLabel={copy.split.browseLabel}
          privacyLabel={copy.privacyNote}
          loading={loadingFile}
          onFiles={handleLoadFiles}
        />
      ) : (
        <>
          <div className={styles.panel}>
            <div className={styles.toolbar}>
              <div className={styles.toolbarGroup}>
                <Presentation size={20} />
                <div>
                  <div style={{ fontWeight: 800, fontSize: "0.96rem" }}>{fileName}</div>
                  <div style={{ fontSize: "0.8rem", color: "var(--muted)" }}>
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

            {inspection.warnings.length > 0 && (
              <div className={`${styles.alertBox} ${styles.alertWarn}`}>
                {inspection.warnings.map((w, i) => (
                  <div key={i}>{w}</div>
                ))}
              </div>
            )}
          </div>

          <div className={styles.splitLayout}>
            {/* Left: Slide Organizer */}
            <section className={styles.panel} aria-label="Slide Organizer">
              <div className={styles.panelHeader}>
                <h2 className={styles.panelTitle}>
                  <span className={styles.geoAccent} style={{ background: "var(--palette-orange)" }} />
                  {inspection.slideCount} {copy.slidesUnit}
                  {mode === "extract" && (
                    <span style={{ fontWeight: 600, color: "var(--muted)", fontSize: "0.85rem" }}>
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
                    onClick={() => setSelectedSlides(inspection.slides.map((s) => s.index))}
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
                  return (
                    <div
                      key={slide.index}
                      role="button"
                      tabIndex={0}
                      aria-pressed={mode === "extract" ? isSelected : undefined}
                      className={`${styles.slideCard} ${
                        mode === "extract" && isSelected ? styles.slideCardSelected : ""
                      }`}
                      onClick={() => {
                        if (mode === "extract") toggleSlide(slide.index);
                      }}
                      onKeyDown={(e) => {
                        if (mode === "extract" && (e.key === "Enter" || e.key === " ")) {
                          e.preventDefault();
                          toggleSlide(slide.index);
                        }
                      }}
                    >
                      <div className={styles.slideCardHeader}>
                        <span className={styles.slideNumberPill}>
                          <Presentation size={12} /> #{slide.index}
                        </span>
                        {mode === "extract" && (
                          <Checkbox
                            checked={isSelected}
                            onChange={() => toggleSlide(slide.index)}
                            aria-label={`Select slide ${slide.index}`}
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
            <aside className={styles.panel} aria-label="Split Configuration">
              <div className={styles.panelHeader}>
                <h2 className={styles.panelTitle}>
                  <span className={styles.geoAccent} style={{ background: "var(--palette-green)" }} />
                  <FileSliders size={16} />
                  {copy.split.title}
                </h2>
              </div>

              <SegmentedTabs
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

              {mode === "ranges" && (
                <div className={styles.field}>
                  <label className={styles.label}>{copy.split.rangeLabel}</label>
                  <input
                    className={styles.input}
                    value={rangeInput}
                    onChange={(e) => setRangeInput(e.target.value)}
                    placeholder={copy.split.rangePlaceholder}
                  />
                  {parsedRange.errors.length > 0 && (
                    <div className={`${styles.alertBox} ${styles.alertError}`}>
                      {parsedRange.errors.map((err, i) => (
                        <div key={i}>{err}</div>
                      ))}
                    </div>
                  )}
                  {parsedRange.overlaps.length > 0 && (
                    <div className={`${styles.alertBox} ${styles.alertWarn}`}>
                      <div>{parsedRange.overlaps.join("; ")}</div>
                      <label className={styles.checkboxLabel}>
                        <Checkbox
                          checked={allowOverlap}
                          onChange={(e) => setAllowOverlap(e.target.checked)}
                        />
                        {copy.split.allowOverlapLabel}
                      </label>
                    </div>
                  )}
                </div>
              )}

              {mode === "every-n" && (
                <div className={styles.field}>
                  <label className={styles.label}>{copy.split.everyNLabel}</label>
                  <NumberInput
                    value={everyN}
                    min={1}
                    max={inspection.slideCount}
                    step={1}
                    onChange={(e) => setEveryN(Math.max(1, Number(e.target.value) || 1))}
                  />
                  <div style={{ fontSize: "0.82rem", color: "var(--muted)" }}>
                    {(everyNFileCount === 1
                      ? copy.split.everyNPreviewSingular
                      : copy.split.everyNPreviewPlural
                    )
                      .replace("{files}", String(everyNFileCount))
                      .replace("{perFile}", String(everyN))}
                  </div>
                </div>
              )}

              {mode === "all" && (
                <div className={`${styles.alertBox}`}>
                  {(inspection.slideCount === 1
                    ? copy.split.allPreviewSingular
                    : copy.split.allPreviewPlural
                  ).replace("{total}", String(inspection.slideCount))}
                </div>
              )}

              <div className={styles.field}>
                <label className={styles.label}>{copy.split.outputPrefixLabel}</label>
                <input
                  className={styles.input}
                  value={outputPrefix}
                  onChange={(e) => setOutputPrefix(e.target.value)}
                />
              </div>

              {processing && stage ? (
                <div className={`${styles.alertBox} ${styles.alertWarn}`}>
                  <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                    <strong>{copy.stages[stage]}</strong>
                    <ActionButton
                      size="sm"
                      dangerHover
                      onClick={() => abortRef.current?.abort()}
                    >
                      <X size={14} /> {copy.cancel}
                    </ActionButton>
                  </div>
                  {stageDetail && <span style={{ fontSize: "0.8rem" }}>{stageDetail}</span>}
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
                <div className={`${styles.alertBox} ${styles.alertSuccess}`}>
                  <div style={{ display: "flex", alignItems: "center", gap: "8px", fontWeight: 800 }}>
                    <CheckCircle2 size={18} />
                    <span>{copy.split.resultTitle}</span>
                  </div>

                  <div className={styles.statsGrid}>
                    <div className={styles.statCard}>
                      <span className={styles.statLabel}>{copy.split.originalSlides}</span>
                      <span className={styles.statValue}>{result.originalSlideCount}</span>
                    </div>
                    <div className={styles.statCard}>
                      <span className={styles.statLabel}>{copy.split.outputSlides}</span>
                      <span className={styles.statValue}>{result.totalOutputSlides}</span>
                    </div>
                    <div className={styles.statCard}>
                      <span className={styles.statLabel}>{copy.split.generatedFiles}</span>
                      <span className={styles.statValue}>{result.artifacts.length}</span>
                    </div>
                  </div>

                  {result.zipBlob && result.zipFileName && (
                    <ActionButton
                      variant="primary"
                      onClick={() => downloadBlob(result.zipBlob!, result.zipFileName!)}
                    >
                      <Archive size={16} /> {copy.downloadZip} ({formatBytes(result.zipBlob.size)})
                    </ActionButton>
                  )}

                  <div style={{ display: "flex", flexDirection: "column", gap: "6px" }}>
                    {result.artifacts.map((art) => (
                      <div
                        key={art.fileName}
                        style={{
                          display: "flex",
                          justifyContent: "space-between",
                          alignItems: "center",
                          gap: "8px",
                          padding: "6px 8px",
                          borderRadius: "8px",
                          background: "var(--surface)",
                          border: "1px solid var(--outline)",
                          fontSize: "0.8rem",
                        }}
                      >
                        <span style={{ fontWeight: 700, overflow: "hidden", textOverflow: "ellipsis" }}>
                          {art.fileName} ({art.slideCount} {copy.slidesUnit} · {formatBytes(art.size)})
                        </span>
                        <ActionButton
                          size="sm"
                          variant="secondary"
                          onClick={() => downloadBlob(art.blob, art.fileName)}
                        >
                          <Download size={14} /> {copy.download}
                        </ActionButton>
                      </div>
                    ))}
                  </div>

                  <div style={{ display: "flex", justifyContent: "space-between", flexWrap: "wrap", gap: "8px" }}>
                    <ActionButton size="sm" variant="secondary" onClick={handleRemoveFile}>
                      {copy.startOver}
                    </ActionButton>
                    <Link href="/tools/merge-pptx" style={{ fontSize: "0.82rem", fontWeight: 700 }}>
                      {copy.split.crossLinkLabel} →
                    </Link>
                  </div>
                </div>
              )}
            </aside>
          </div>
        </>
      )}

      <Snackbar snackbar={snackbar} onDismiss={dismissSnackbar} />
    </div>
  );
}
