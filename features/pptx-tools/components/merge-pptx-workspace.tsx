"use client";

import { BRAND_COLORS } from "../../../lib/brand-colors.ts";
import React, { useMemo, useRef, useState } from "react";
import Link from "next/link";
import {
  ArrowDown,
  ArrowUp,
  CheckCircle2,
  ChevronDown,
  ChevronRight,
  CopyPlus,
  Download,
  Layers,
  Lock,
  Plus,
  Presentation,
  RotateCcw,
  Trash2,
  X,
} from "lucide-react";
import type {
  MergeMode,
  MergeResult,
  MergeSlideSelection,
  PptxLoadedSource,
  PptxProcessingStage,
} from "@/lib/pptx-engine/types";
import { checkMergeCompatibility } from "@/lib/pptx-engine/validation/compatibility-checker";
import { validatePptxFileMeta } from "@/lib/pptx-engine/validation/input-validator";
import {
  inspectPptxInWorker,
  mergePptxInWorker,
} from "@/lib/pptx-engine/workers/client";
import { ToolHeader } from "@/components/cummon/tool-header";
import { ActionButton } from "@/components/ui/action-button";
import { DropArea } from "@/components/ui/drop-area";
import { SegmentedTabs } from "@/components/ui/segmented-tabs";
import { Snackbar } from "@/components/ui/snackbar";
import { useSnackbar } from "@/hooks/use-snackbar";
import { trackToolUsed } from "@/lib/browser/analytics";
import { downloadBlob } from "@/lib/browser/download";
import { useI18n } from "@/lib/i18n/context";
import styles from "../styles.module.css";

const SOURCE_ACCENTS = [
  BRAND_COLORS.orange,
  BRAND_COLORS.green,
  BRAND_COLORS.lilac,
  BRAND_COLORS.orange,
  BRAND_COLORS.lilac,
  BRAND_COLORS.green,
];

function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

export function MergePptxWorkspace() {
  const { t } = useI18n();
  const copy = t.pptxTools;
  const { snackbar, showSnackbar, dismissSnackbar } = useSnackbar();

  const [sources, setSources] = useState<PptxLoadedSource[]>([]);
  const [expandedSourceIds, setExpandedSourceIds] = useState<Record<string, boolean>>({});
  const [duplicatePromptFile, setDuplicatePromptFile] = useState<File | null>(null);
  const [loadingFiles, setLoadingFiles] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const [mode, setMode] = useState<MergeMode>("whole");
  const [customSelections, setCustomSelections] = useState<
    Array<MergeSlideSelection & { uid: string }>
  >([]);
  const [outputName, setOutputName] = useState("merged-presentation");

  const [processing, setProcessing] = useState(false);
  const [stage, setStage] = useState<PptxProcessingStage | null>(null);
  const [stageDetail, setStageDetail] = useState<string | undefined>();
  const [result, setResult] = useState<MergeResult | null>(null);
  const abortRef = useRef<AbortController | null>(null);
  const addMoreRef = useRef<HTMLInputElement | null>(null);

  const ingestFile = async (file: File, allowDuplicate: boolean) => {
    const metaErr = validatePptxFileMeta(file.name, file.size);
    if (metaErr) {
      showSnackbar(metaErr, "error");
      return;
    }

    if (!allowDuplicate && sources.some((s) => s.fileName === file.name && s.fileSize === file.size)) {
      setDuplicatePromptFile(file);
      return;
    }

    setLoadingFiles(true);
    setErrorMsg(null);
    setResult(null);

    try {
      const ab = await file.arrayBuffer();
      const inspection = await inspectPptxInWorker(file.name, file.size, ab);
      const id = `src-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;

      setSources((prev) => {
        const accentColor = SOURCE_ACCENTS[prev.length % SOURCE_ACCENTS.length];
        const next: PptxLoadedSource = {
          id,
          fileName: file.name,
          fileSize: file.size,
          buffer: ab,
          inspection,
          accentColor,
        };
        return [...prev, next];
      });

      setCustomSelections((prev) => [
        ...prev,
        ...inspection.slides.map((s) => ({
          uid: `${id}-s${s.index}-${Math.random().toString(36).slice(2, 6)}`,
          sourceId: id,
          slideIndex: s.index,
        })),
      ]);
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Failed to load presentation.";
      setErrorMsg(msg);
      showSnackbar(msg, "error");
    } finally {
      setLoadingFiles(false);
    }
  };

  const handleFiles = async (files: File[]) => {
    for (const file of files) {
      await ingestFile(file, false);
    }
  };

  const compatibility = useMemo(
    () => checkMergeCompatibility(sources.map((s) => s.inspection)),
    [sources]
  );

  const effectiveSelections = useMemo<MergeSlideSelection[]>(() => {
    if (mode === "whole") {
      return sources.flatMap((src) =>
        src.inspection.slides.map((s) => ({
          sourceId: src.id,
          slideIndex: s.index,
        }))
      );
    }
    return customSelections.map(({ sourceId, slideIndex }) => ({
      sourceId,
      slideIndex,
    }));
  }, [mode, sources, customSelections]);

  const moveSource = (idx: number, delta: -1 | 1) => {
    const target = idx + delta;
    if (target < 0 || target >= sources.length) return;
    setSources((prev) => {
      const next = [...prev];
      const [item] = next.splice(idx, 1);
      next.splice(target, 0, item);
      return next;
    });
    setResult(null);
  };

  const removeSource = (sourceId: string) => {
    setSources((prev) => prev.filter((s) => s.id !== sourceId));
    setCustomSelections((prev) => prev.filter((item) => item.sourceId !== sourceId));
    setResult(null);
  };

  const moveCustomSlide = (idx: number, delta: -1 | 1) => {
    const target = idx + delta;
    if (target < 0 || target >= customSelections.length) return;
    setCustomSelections((prev) => {
      const next = [...prev];
      const [item] = next.splice(idx, 1);
      next.splice(target, 0, item);
      return next;
    });
    setResult(null);
  };

  const handleMerge = async () => {
    if (sources.length === 0 || effectiveSelections.length === 0 || !compatibility.compatible) {
      return;
    }

    abortRef.current?.abort();
    const controller = new AbortController();
    abortRef.current = controller;

    setProcessing(true);
    setErrorMsg(null);
    setResult(null);
    setStage("reading");

    try {
      const merged = await mergePptxInWorker(
        sources,
        effectiveSelections,
        outputName,
        (s, d) => {
          setStage(s);
          setStageDetail(d);
        },
        controller.signal
      );

      setResult(merged);
      trackToolUsed("merge-pptx");
      showSnackbar(copy.merge.resultTitle, "success");
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Failed to merge presentations.";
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
      <ToolHeader title={copy.merge.title} toolSlug="merge-pptx" />

      <div className={styles.privacyBanner}>
        <Lock size={14} />
        <span>{copy.privacyNote}</span>
      </div>

      {errorMsg && (
        <div className={`${styles.alertBox} ${styles.alertError}`} role="alert">
          <strong>{errorMsg}</strong>
        </div>
      )}

      {duplicatePromptFile && (
        <div className={`${styles.alertBox} ${styles.alertWarn}`}>
          <div>{copy.merge.duplicateWarning.replace("{name}", duplicatePromptFile.name)}</div>
          <div className={styles.toolbarGroup}>
            <ActionButton
              size="sm"
              variant="primary"
              onClick={async () => {
                const file = duplicatePromptFile;
                setDuplicatePromptFile(null);
                await ingestFile(file, true);
              }}
            >
              {copy.merge.keepDuplicate}
            </ActionButton>
            <ActionButton
              size="sm"
              variant="secondary"
              onClick={() => setDuplicatePromptFile(null)}
            >
              {copy.cancel}
            </ActionButton>
          </div>
        </div>
      )}

      {sources.length === 0 ? (
        <DropArea
          variant="centered"
          accept=".pptx"
          fileKind="doc"
          multiple
          title={copy.merge.dropTitle}
          hint={copy.merge.dropHint}
          buttonLabel={copy.merge.browseLabel}
          privacyLabel={copy.privacyNote}
          loading={loadingFiles}
          onFiles={handleFiles}
        />
      ) : (
        <>
          <div className={styles.toolbar}>
            <SegmentedTabs
              value={mode}
              onChange={(val) => {
                setMode(val as MergeMode);
                setResult(null);
              }}
              options={[
                { value: "whole", label: copy.merge.modes.whole },
                { value: "custom", label: copy.merge.modes.custom },
              ]}
            />

            <div className={styles.toolbarGroup}>
              <input
                ref={addMoreRef}
                type="file"
                accept=".pptx"
                multiple
                style={{ display: "none" }}
                onChange={(e) => {
                  const list = e.target.files ? Array.from(e.target.files) : [];
                  if (list.length > 0) handleFiles(list);
                  e.target.value = "";
                }}
              />
              <ActionButton
                size="sm"
                variant="secondary"
                loading={loadingFiles}
                onClick={() => addMoreRef.current?.click()}
              >
                <Plus size={15} /> {copy.merge.addMore}
              </ActionButton>
              <ActionButton
                size="sm"
                dangerHover
                onClick={() => {
                  abortRef.current?.abort();
                  setSources([]);
                  setCustomSelections([]);
                  setResult(null);
                  setErrorMsg(null);
                }}
              >
                <Trash2 size={15} /> {copy.merge.clearAll}
              </ActionButton>
            </div>
          </div>

          {!compatibility.compatible && compatibility.blockingReason && (
            <div className={`${styles.alertBox} ${styles.alertError}`} role="alert">
              <strong>{compatibility.blockingReason}</strong>
            </div>
          )}

          <div className={styles.mergeLayout}>
            {/* Left: Source Presentations */}
            <section className={styles.panel} aria-label={copy.merge.sourcesHeading}>
              <div className={styles.panelHeader}>
                <h2 className={styles.panelTitle}>
                  <span className={styles.geoAccent} style={{ background: "var(--palette-orange)" }} />
                  {copy.merge.sourcesHeading} ({sources.length})
                </h2>
              </div>

              {sources.map((src, idx) => {
                const isExpanded = Boolean(expandedSourceIds[src.id]);
                return (
                  <article key={src.id} className={styles.sourceDeckCard}>
                    <div
                      className={styles.sourceDeckTop}
                      style={{
                        borderBottom: isExpanded ? "1.5px solid var(--outline)" : "none",
                      }}
                    >
                      <div style={{ display: "flex", alignItems: "center", gap: "10px", minWidth: 0 }}>
                        <span
                          className={styles.geoAccent}
                          style={{ background: src.accentColor }}
                        />
                        <div style={{ minWidth: 0 }}>
                          <div style={{ fontWeight: 800, fontSize: "0.92rem" }}>
                            {src.fileName}
                          </div>
                          <div style={{ fontSize: "0.78rem", color: "var(--muted)" }}>
                            {src.inspection.slideCount} {copy.slidesUnit} ·{" "}
                            {formatBytes(src.fileSize)} · {src.inspection.dimensions.aspectLabel}
                          </div>
                        </div>
                      </div>

                      <div className={styles.toolbarGroup}>
                        {mode === "whole" ? (
                          <>
                            <ActionButton
                              size="sm"
                              iconOnly
                              disabled={idx === 0}
                              aria-label={copy.merge.moveUp}
                              onClick={() => moveSource(idx, -1)}
                            >
                              <ArrowUp size={14} />
                            </ActionButton>
                            <ActionButton
                              size="sm"
                              iconOnly
                              disabled={idx === sources.length - 1}
                              aria-label={copy.merge.moveDown}
                              onClick={() => moveSource(idx, 1)}
                            >
                              <ArrowDown size={14} />
                            </ActionButton>
                          </>
                        ) : (
                          <>
                            <ActionButton
                              size="sm"
                              variant="secondary"
                              onClick={() =>
                                setCustomSelections((prev) => [
                                  ...prev,
                                  ...src.inspection.slides.map((s) => ({
                                    uid: `${src.id}-s${s.index}-${Math.random().toString(36).slice(2, 6)}`,
                                    sourceId: src.id,
                                    slideIndex: s.index,
                                  })),
                                ])
                              }
                            >
                              {copy.merge.selectAllFromSource}
                            </ActionButton>
                            <ActionButton
                              size="sm"
                              iconOnly
                              aria-label="Toggle slides"
                              onClick={() =>
                                setExpandedSourceIds((prev) => ({
                                  ...prev,
                                  [src.id]: !isExpanded,
                                }))
                              }
                            >
                              {isExpanded ? <ChevronDown size={15} /> : <ChevronRight size={15} />}
                            </ActionButton>
                          </>
                        )}
                        <ActionButton
                          size="sm"
                          iconOnly
                          dangerHover
                          aria-label={copy.merge.removeSlide}
                          onClick={() => removeSource(src.id)}
                        >
                          <Trash2 size={14} />
                        </ActionButton>
                      </div>
                    </div>

                    {mode === "custom" && isExpanded && (
                      <div style={{ padding: "12px", display: "flex", flexDirection: "column", gap: "6px" }}>
                        {src.inspection.slides.map((s) => (
                          <div
                            key={s.index}
                            style={{
                              display: "flex",
                              justifyContent: "space-between",
                              alignItems: "center",
                              gap: "8px",
                              padding: "6px 10px",
                              borderRadius: "8px",
                              border: "1px solid var(--outline)",
                              background: "var(--surface)",
                              fontSize: "0.82rem",
                            }}
                          >
                            <span style={{ fontWeight: 650 }}>
                              #{s.index} — {s.title}
                            </span>
                            <ActionButton
                              size="sm"
                              variant="secondary"
                              onClick={() =>
                                setCustomSelections((prev) => [
                                  ...prev,
                                  {
                                    uid: `${src.id}-s${s.index}-${Math.random().toString(36).slice(2, 6)}`,
                                    sourceId: src.id,
                                    slideIndex: s.index,
                                  },
                                ])
                              }
                            >
                              <Plus size={13} /> {copy.merge.addSlide}
                            </ActionButton>
                          </div>
                        ))}
                      </div>
                    )}
                  </article>
                );
              })}
            </section>

            {/* Right: Final Presentation & Export */}
            <section className={styles.panel} aria-label={copy.merge.finalHeading}>
              <div className={styles.panelHeader}>
                <h2 className={styles.panelTitle}>
                  <span className={styles.geoAccent} style={{ background: "var(--palette-green)" }} />
                  {copy.merge.finalHeading} ({effectiveSelections.length} {copy.slidesUnit})
                </h2>
                {mode === "custom" && (
                  <ActionButton
                    size="sm"
                    variant="secondary"
                    onClick={() =>
                      setCustomSelections(
                        sources.flatMap((src) =>
                          src.inspection.slides.map((s) => ({
                            uid: `${src.id}-s${s.index}-${Math.random().toString(36).slice(2, 6)}`,
                            sourceId: src.id,
                            slideIndex: s.index,
                          }))
                        )
                      )
                    }
                  >
                    <RotateCcw size={14} /> {copy.merge.resetOrder}
                  </ActionButton>
                )}
              </div>

              {mode === "custom" && (
                <div style={{ display: "flex", flexDirection: "column", gap: "6px", maxHeight: "360px", overflowY: "auto" }}>
                  {customSelections.length === 0 ? (
                    <div className={styles.alertBox}>{copy.merge.emptyFinal}</div>
                  ) : (
                    customSelections.map((item, idx) => {
                      const src = sources.find((s) => s.id === item.sourceId);
                      const slide = src?.inspection.slides[item.slideIndex - 1];
                      if (!src || !slide) return null;
                      return (
                        <div key={item.uid} className={styles.outputSlideRow}>
                          <div style={{ display: "flex", alignItems: "center", gap: "8px", minWidth: 0 }}>
                            <span className={styles.slideNumberPill}>
                              <span
                                style={{
                                  width: "8px",
                                  height: "8px",
                                  borderRadius: "999px",
                                  background: src.accentColor,
                                }}
                              />
                              #{idx + 1}
                            </span>
                            <div style={{ minWidth: 0 }}>
                              <div style={{ fontWeight: 750, fontSize: "0.85rem", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
                                {slide.title}
                              </div>
                              <div style={{ fontSize: "0.74rem", color: "var(--muted)" }}>
                                {src.fileName} (Slide {slide.index})
                              </div>
                            </div>
                          </div>

                          <div className={styles.toolbarGroup}>
                            <ActionButton
                              size="sm"
                              iconOnly
                              disabled={idx === 0}
                              aria-label={copy.merge.moveUp}
                              onClick={() => moveCustomSlide(idx, -1)}
                            >
                              <ArrowUp size={13} />
                            </ActionButton>
                            <ActionButton
                              size="sm"
                              iconOnly
                              disabled={idx === customSelections.length - 1}
                              aria-label={copy.merge.moveDown}
                              onClick={() => moveCustomSlide(idx, 1)}
                            >
                              <ArrowDown size={13} />
                            </ActionButton>
                            <ActionButton
                              size="sm"
                              iconOnly
                              aria-label={copy.merge.duplicateSlide}
                              onClick={() =>
                                setCustomSelections((prev) => {
                                  const next = [...prev];
                                  next.splice(idx + 1, 0, {
                                    ...item,
                                    uid: `${item.sourceId}-dup-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
                                  });
                                  return next;
                                })
                              }
                            >
                              <CopyPlus size={13} />
                            </ActionButton>
                            <ActionButton
                              size="sm"
                              iconOnly
                              dangerHover
                              aria-label={copy.merge.removeSlide}
                              onClick={() =>
                                setCustomSelections((prev) => prev.filter((x) => x.uid !== item.uid))
                              }
                            >
                              <Trash2 size={13} />
                            </ActionButton>
                          </div>
                        </div>
                      );
                    })
                  )}
                </div>
              )}

              {mode === "whole" && (
                <div style={{ display: "flex", flexDirection: "column", gap: "6px" }}>
                  {sources.map((src, idx) => (
                    <div key={src.id} className={styles.outputSlideRow}>
                      <div style={{ display: "flex", alignItems: "center", gap: "8px" }}>
                        <span className={styles.slideNumberPill}>
                          <span
                            style={{
                              width: "8px",
                              height: "8px",
                              borderRadius: "999px",
                              background: src.accentColor,
                            }}
                          />
                          #{idx + 1}
                        </span>
                        <span style={{ fontWeight: 750, fontSize: "0.86rem" }}>
                          {src.fileName}
                        </span>
                      </div>
                      <span style={{ fontSize: "0.8rem", color: "var(--muted)", fontWeight: 700 }}>
                        {src.inspection.slideCount} {copy.slidesUnit}
                      </span>
                    </div>
                  ))}
                </div>
              )}

              <div className={styles.field}>
                <label className={styles.label}>{copy.merge.outputNameLabel}</label>
                <input
                  className={styles.input}
                  value={outputName}
                  onChange={(e) => setOutputName(e.target.value)}
                />
              </div>

              <div style={{ fontSize: "0.82rem", color: "var(--muted)" }}>
                <Presentation size={14} style={{ verticalAlign: "text-bottom", marginRight: "6px" }} />
                {copy.merge.preserveNote}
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
                  disabled={
                    sources.length === 0 ||
                    effectiveSelections.length === 0 ||
                    !compatibility.compatible
                  }
                  onClick={handleMerge}
                >
                  <Layers size={16} /> {copy.merge.processBtn}
                </ActionButton>
              )}

              {result && (
                <div className={`${styles.alertBox} ${styles.alertSuccess}`}>
                  <div style={{ display: "flex", alignItems: "center", gap: "8px", fontWeight: 800 }}>
                    <CheckCircle2 size={18} />
                    <span>{copy.merge.resultTitle}</span>
                  </div>

                  <div className={styles.statsGrid}>
                    <div className={styles.statCard}>
                      <span className={styles.statLabel}>{copy.merge.totalSlides}</span>
                      <span className={styles.statValue}>{result.totalSlides}</span>
                    </div>
                    <div className={styles.statCard}>
                      <span className={styles.statLabel}>{copy.merge.sourceDecks}</span>
                      <span className={styles.statValue}>{result.sourceCount}</span>
                    </div>
                    <div className={styles.statCard}>
                      <span className={styles.statLabel}>{copy.merge.outputSize}</span>
                      <span className={styles.statValue}>{formatBytes(result.size)}</span>
                    </div>
                  </div>

                  <ActionButton
                    variant="primary"
                    onClick={() => downloadBlob(result.blob, result.fileName)}
                  >
                    <Download size={16} /> {copy.download} ({result.fileName})
                  </ActionButton>

                  <div style={{ display: "flex", justifyContent: "space-between", flexWrap: "wrap", gap: "8px" }}>
                    <ActionButton
                      size="sm"
                      variant="secondary"
                      onClick={() => {
                        setSources([]);
                        setCustomSelections([]);
                        setResult(null);
                      }}
                    >
                      {copy.startOver}
                    </ActionButton>
                    <Link href="/tools/split-pptx" style={{ fontSize: "0.82rem", fontWeight: 700 }}>
                      {copy.merge.crossLinkLabel} →
                    </Link>
                  </div>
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
