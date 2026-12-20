"use client";

import { useToolFile } from "@/hooks/use-tool-file";
import { BRAND_COLORS } from "../../../lib/brand-colors.ts";
import React, { useMemo, useRef, useState } from "react";
import Link from "next/link";
import {
  ArrowDown,
  ArrowRight,
  ArrowUp,
  ChevronDown,
  ChevronRight,
  CopyPlus,
  Download,
  Layers,
  Plus,
  Presentation,
  RotateCcw,
  Trash2,
  Upload,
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
import { inspectPptxInWorker, mergePptxInWorker } from "@/lib/pptx-engine/workers/client";
import { ToolHeader } from "@/components/cummon/tool-header";
import { ActionButton } from "@/components/ui/action-button";
import { Alert } from "@/components/ui/alert";
import { DropArea } from "@/components/ui/drop-area";
import { SegmentedTabs } from "@/components/ui/segmented-tabs";
import { Snackbar } from "@/components/ui/snackbar";
import { StatTile } from "@/components/ui/stat-tile";
import { TextField } from "@/components/ui/text-field";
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
      setErrorMsg(metaErr);
      showSnackbar(metaErr, "error");
      return;
    }

    if (
      !allowDuplicate &&
      sources.some((s) => s.fileName === file.name && s.fileSize === file.size)
    ) {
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

      showSnackbar(
        copy.merge.fileLoadedMsg
          .replace("{name}", file.name)
          .replace("{count}", String(inspection.slideCount)),
        "success"
      );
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

  const removeSource = (sourceId: string, sourceName: string) => {
    setSources((prev) => prev.filter((s) => s.id !== sourceId));
    setCustomSelections((prev) => prev.filter((item) => item.sourceId !== sourceId));
    setResult(null);
    showSnackbar(copy.merge.sourceRemovedMsg.replace("{name}", sourceName), "info");
  };

  const handleClearAll = () => {
    abortRef.current?.abort();
    setSources([]);
    setCustomSelections([]);
    setDuplicatePromptFile(null);
    setResult(null);
    setErrorMsg(null);
    showSnackbar(copy.merge.clearedAllMsg, "info");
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

  const handleDownload = (blob: Blob, name: string) => {
    downloadBlob(blob, name);
    showSnackbar(copy.merge.downloadStartedMsg.replace("{name}", name), "success");
  };

  const handleMerge = async () => {
    if (
      sources.length === 0 ||
      effectiveSelections.length === 0 ||
      !compatibility.compatible
    ) {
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

  const progressPct = stage ? STAGE_PROGRESS[stage] : 0;

  useToolFile("merge-pptx", (file) => void handleFiles([file]));

  return (
    <div className={`workspace-page page-width ${styles.scope}`}>
      <ToolHeader
        title={copy.merge.title}
        toolSlug="merge-pptx"
        icon={<Layers size={24} />}
      />

      {sources.length === 0 ? (
        <div className="drop-stage">
          <DropArea
            variant="stacked"
            iconTone="orange"
            accept=".pptx"
            fileKind="doc"
            multiple
            title={copy.merge.dropTitle}
            description={copy.merge.subtitle}
            hint={copy.merge.dropHint}
            buttonLabel={copy.merge.browseLabel}
            buttonIcon={<Upload size={15} />}
            privacyLabel={copy.privacyNote}
            loading={loadingFiles}
            onFiles={handleFiles}
          />
          {errorMsg && (
            <div className={styles.dropAlerts}>
              <Alert variant="error" onDismiss={() => setErrorMsg(null)}>
                {errorMsg}
              </Alert>
            </div>
          )}
        </div>
      ) : (
        <div className={styles.workspaceBody}>
          <div className={styles.toolbar}>
            <SegmentedTabs
              size="sm"
              mobileSize="xs"
              ariaLabel={copy.merge.title}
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
              <ActionButton size="sm" dangerHover onClick={handleClearAll}>
                <Trash2 size={15} /> {copy.merge.clearAll}
              </ActionButton>
            </div>
          </div>

          <div className={styles.mergeLayout}>
            {/* Left: Source Presentations */}
            <section className={styles.panel} aria-label={copy.merge.sourcesHeading}>
              <div className={styles.panelHeader}>
                <h2 className={styles.panelTitle}>
                  <span className={`${styles.geoAccent} ${styles.accentOrange}`} />
                  {copy.merge.sourcesHeading} ({sources.length})
                </h2>
              </div>

              <div className={styles.sourceList}>
                {sources.map((src, idx) => {
                  const isExpanded = Boolean(expandedSourceIds[src.id]);
                  return (
                    <article key={src.id} className={styles.sourceDeckCard}>
                      <div
                        className={[
                          styles.sourceDeckTop,
                          mode === "custom" && isExpanded
                            ? styles.sourceDeckTopExpanded
                            : "",
                        ]
                          .filter(Boolean)
                          .join(" ")}
                      >
                        <div className={styles.sourceInfo}>
                          <span
                            className={styles.geoAccent}
                            style={{ background: src.accentColor }}
                          />
                          <div className={styles.sourceText}>
                            <div className={styles.sourceName}>{src.fileName}</div>
                            <div className={styles.sourceMeta}>
                              {src.inspection.slideCount} {copy.slidesUnit} ·{" "}
                              {formatBytes(src.fileSize)} ·{" "}
                              {src.inspection.dimensions.aspectLabel}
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
                                aria-label={copy.merge.toggleSlidesAria.replace(
                                  "{name}",
                                  src.fileName
                                )}
                                onClick={() =>
                                  setExpandedSourceIds((prev) => ({
                                    ...prev,
                                    [src.id]: !isExpanded,
                                  }))
                                }
                              >
                                {isExpanded ? (
                                  <ChevronDown size={15} />
                                ) : (
                                  <ChevronRight size={15} />
                                )}
                              </ActionButton>
                            </>
                          )}
                          <ActionButton
                            size="sm"
                            iconOnly
                            dangerHover
                            aria-label={copy.merge.removeSlide}
                            onClick={() => removeSource(src.id, src.fileName)}
                          >
                            <Trash2 size={14} />
                          </ActionButton>
                        </div>
                      </div>

                      {mode === "custom" && isExpanded && (
                        <div className={styles.sourceSlidesList}>
                          {src.inspection.slides.map((s) => (
                            <div key={s.index} className={styles.sourceSlideItem}>
                              <span className={styles.sourceSlideTitle}>
                                #{s.index}: {s.title}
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
              </div>
            </section>

            {/* Right: Final Presentation & Export */}
            <section className={styles.panel} aria-label={copy.merge.finalHeading}>
              <div className={styles.panelHeader}>
                <h2 className={styles.panelTitle}>
                  <span className={`${styles.geoAccent} ${styles.accentGreen}`} />
                  {copy.merge.finalHeading} ({effectiveSelections.length}{" "}
                  {copy.slidesUnit})
                </h2>
                {mode === "custom" && (
                  <ActionButton
                    size="sm"
                    variant="secondary"
                    onClick={() => {
                      setCustomSelections(
                        sources.flatMap((src) =>
                          src.inspection.slides.map((s) => ({
                            uid: `${src.id}-s${s.index}-${Math.random().toString(36).slice(2, 6)}`,
                            sourceId: src.id,
                            slideIndex: s.index,
                          }))
                        )
                      );
                      setResult(null);
                      showSnackbar(copy.merge.orderResetMsg, "info");
                    }}
                  >
                    <RotateCcw size={14} /> {copy.merge.resetOrder}
                  </ActionButton>
                )}
              </div>

              {mode === "custom" && (
                <div className={styles.sequenceList}>
                  {customSelections.length === 0 ? (
                    <Alert variant="info">{copy.merge.emptyFinal}</Alert>
                  ) : (
                    customSelections.map((item, idx) => {
                      const src = sources.find((s) => s.id === item.sourceId);
                      const slide = src?.inspection.slides[item.slideIndex - 1];
                      if (!src || !slide) return null;
                      return (
                        <div key={item.uid} className={styles.outputSlideRow}>
                          <div className={styles.outputSlideMeta}>
                            <span className={styles.slideNumberPill}>
                              <span
                                className={styles.accentDot}
                                style={{ background: src.accentColor }}
                              />
                              #{idx + 1}
                            </span>
                            <div className={styles.outputSlideText}>
                              <div className={styles.outputSlideTitle}>{slide.title}</div>
                              <div className={styles.outputSlideSub}>
                                {copy.merge.slideNumberMeta
                                  .replace("{file}", src.fileName)
                                  .replace("{index}", String(slide.index))}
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
                                setCustomSelections((prev) =>
                                  prev.filter((x) => x.uid !== item.uid)
                                )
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
                <div className={styles.sequenceList}>
                  {sources.map((src, idx) => (
                    <div key={src.id} className={styles.outputSlideRow}>
                      <div className={styles.outputSlideMeta}>
                        <span className={styles.slideNumberPill}>
                          <span
                            className={styles.accentDot}
                            style={{ background: src.accentColor }}
                          />
                          #{idx + 1}
                        </span>
                        <span className={styles.outputSlideTitle}>{src.fileName}</span>
                      </div>
                      <span className={styles.deckSlideCount}>
                        {src.inspection.slideCount} {copy.slidesUnit}
                      </span>
                    </div>
                  ))}
                </div>
              )}

              <TextField
                variant="basic"
                mono
                label={copy.merge.outputNameLabel}
                placeholder={copy.merge.outputNamePlaceholder}
                value={outputName}
                onChange={(e) => setOutputName(e.target.value)}
              />

              <div className={styles.preserveNote}>
                <Presentation
                  size={15}
                  className={styles.preserveIcon}
                  aria-hidden="true"
                />
                <span>{copy.merge.preserveNote}</span>
              </div>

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
                <div className={styles.resultSection}>
                  <Alert variant="success" title={copy.merge.resultTitle}>
                    {result.fileName}
                  </Alert>

                  <div className={styles.statsGrid}>
                    <StatTile
                      label={copy.merge.totalSlides}
                      value={result.totalSlides}
                      tone="mint"
                    />
                    <StatTile label={copy.merge.sourceDecks} value={result.sourceCount} />
                    <StatTile
                      label={copy.merge.outputSize}
                      value={formatBytes(result.size)}
                      tone="lime"
                    />
                  </div>

                  <ActionButton
                    variant="primary"
                    onClick={() => handleDownload(result.blob, result.fileName)}
                  >
                    <Download size={16} /> {copy.download} ({result.fileName})
                  </ActionButton>

                  <div className={styles.resultFooter}>
                    <ActionButton size="sm" variant="secondary" onClick={handleClearAll}>
                      {copy.startOver}
                    </ActionButton>
                    <Link href="/tools/split-pptx" className={styles.crossLink}>
                      {copy.merge.crossLinkLabel} <ArrowRight size={14} />
                    </Link>
                  </div>
                </div>
              )}
            </section>
          </div>

          {/* Inline status/validation alerts placed below the two-column workspace */}
          {(errorMsg ||
            duplicatePromptFile ||
            (!compatibility.compatible && compatibility.blockingReason)) && (
            <div className={styles.alertsStack}>
              {errorMsg && (
                <Alert variant="error" onDismiss={() => setErrorMsg(null)}>
                  {errorMsg}
                </Alert>
              )}

              {!compatibility.compatible && compatibility.blockingReason && (
                <Alert variant="error">{compatibility.blockingReason}</Alert>
              )}

              {duplicatePromptFile && (
                <Alert
                  variant="warning"
                  action={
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
                  }
                >
                  {copy.merge.duplicateWarning.replace(
                    "{name}",
                    duplicatePromptFile.name
                  )}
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
