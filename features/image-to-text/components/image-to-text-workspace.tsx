"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import type { PercentCrop } from "react-image-crop";
import {
  ChevronDown,
  Copy,
  Crop,
  Download,
  FileText,
  ImagePlus,
  Layers,
  RefreshCw,
  ScanText,
  SlidersHorizontal,
  Sparkles,
  Trash2,
  Upload,
  X,
} from "lucide-react";
import { ToolHeader } from "@/components/cummon/tool-header";
import { ActionButton } from "@/components/ui/action-button";
import { Alert } from "@/components/ui/alert";
import { Checkbox } from "@/components/ui/checkbox";
import { CustomSelect } from "@/components/ui/custom-select";
import { DropArea } from "@/components/ui/drop-area";
import { SegmentedTabs } from "@/components/ui/segmented-tabs";
import { Snackbar } from "@/components/ui/snackbar";
import { StatTile } from "@/components/ui/stat-tile";
import { useSnackbar } from "@/hooks/use-snackbar";
import { useToolFile } from "@/hooks/use-tool-file";
import { trackToolUsed } from "@/lib/browser/analytics";
import { downloadBlob } from "@/lib/browser/download";
import { formatBytes } from "@/lib/format/file-size";
import { useI18n } from "@/lib/i18n/context";
import type { OcrLanguage } from "@/lib/ocr/tesseract-ocr";
import {
  buildCombinedText,
  createDocxBlob,
  createTxtBlob,
  sanitizeExportFilename,
} from "../lib/export-text";
import {
  createRotatedImageBlob,
  DEFAULT_PREPROCESS_OPTIONS,
  type OcrPreprocessOptions,
} from "../lib/image-preprocess";
import {
  makePastedImageName,
  normalizeRotation,
  OCR_IMAGE_LIMITS,
  validateOcrImageFile,
} from "../lib/image-validation";
import {
  countTextStats,
  disposeSharedOcrSession,
  runImageOcr,
  type OcrStage,
} from "../lib/ocr-engine";
import { ImageCropPreview } from "./image-crop-preview";
import { OcrMascotStrip, type OcrMascotMood } from "./ocr-mascot-strip";
import styles from "../styles.module.css";

type ItemStatus = "idle" | "processing" | "done" | "empty" | "error";

interface OcrImageItem {
  id: string;
  file: File;
  name: string;
  size: number;
  previewUrl: string;
  rotatedUrl: string | null;
  width: number;
  height: number;
  displayWidth: number;
  displayHeight: number;
  rotation: 0 | 90 | 180 | 270;
  cropMode: boolean;
  crop: PercentCrop | null;
  status: ItemStatus;
  text: string;
  confidence: number | null;
  lowConfidence: boolean;
  errorMessage: string;
  lastLanguage: OcrLanguage | null;
  lastWasCropped: boolean;
}

interface ProcessingState {
  itemId: string;
  itemName: string;
  currentIndex: number;
  totalCount: number;
  stage: OcrStage;
  percent: number;
}

type ResultTab = "current" | "combined";
type MobilePane = "preview" | "text";

function revokeItemUrls(item: Pick<OcrImageItem, "previewUrl" | "rotatedUrl">) {
  URL.revokeObjectURL(item.previewUrl);
  if (item.rotatedUrl) URL.revokeObjectURL(item.rotatedUrl);
}

export function ImageToTextWorkspace() {
  const { t } = useI18n();
  const c = t.imageToText;
  const { snackbar, showSnackbar, dismissSnackbar } = useSnackbar();

  const [items, setItems] = useState<OcrImageItem[]>([]);
  const [activeId, setActiveId] = useState<string | null>(null);
  const [language, setLanguage] = useState<OcrLanguage>("ind+eng");
  const [preprocess, setPreprocess] = useState<OcrPreprocessOptions>(
    DEFAULT_PREPROCESS_OPTIONS
  );
  const [zoom, setZoom] = useState(100);
  const [resultTab, setResultTab] = useState<ResultTab>("current");
  const [mobilePane, setMobilePane] = useState<MobilePane>("preview");
  const [combinedOverride, setCombinedOverride] = useState<string | null>(null);
  const [processing, setProcessing] = useState<ProcessingState | null>(null);
  const [intakeError, setIntakeError] = useState("");
  const [exportingDocx, setExportingDocx] = useState(false);

  const itemsRef = useRef<OcrImageItem[]>([]);
  const pasteCounterRef = useRef(1);
  const addMoreInputRef = useRef<HTMLInputElement>(null);
  const abortControllerRef = useRef<AbortController | null>(null);
  const runningRef = useRef(false);

  useEffect(() => {
    itemsRef.current = items;
  }, [items]);

  // Clean up object URLs, active jobs, and OCR worker on unmount.
  useEffect(() => {
    return () => {
      abortControllerRef.current?.abort();
      for (const item of itemsRef.current) {
        revokeItemUrls(item);
      }
      void disposeSharedOcrSession();
    };
  }, []);

  const activeItem = useMemo(
    () => items.find((item) => item.id === activeId) ?? items[0] ?? null,
    [items, activeId]
  );

  // Sync activeId if active item was removed.
  useEffect(() => {
    if (items.length === 0) {
      setActiveId(null);
      setResultTab("current");
      setCombinedOverride(null);
    } else if (!items.some((item) => item.id === activeId)) {
      setActiveId(items[0].id);
    }
  }, [items, activeId]);

  const autoCombinedText = useMemo(
    () =>
      buildCombinedText(
        items.map((item) => ({
          name: item.name,
          text: item.text,
        }))
      ),
    [items]
  );

  const combinedText = combinedOverride ?? autoCombinedText;
  const displayedText =
    items.length > 1 && resultTab === "combined"
      ? combinedText
      : (activeItem?.text ?? "");

  const displayedStats = useMemo(() => countTextStats(displayedText), [displayedText]);
  const completedCount = useMemo(
    () => items.filter((item) => item.status === "done").length,
    [items]
  );
  const busy = processing !== null;

  const languageOptions = useMemo(
    () => [
      { value: "ind+eng", label: c.langIndEng },
      { value: "ind", label: c.langInd },
      { value: "eng", label: c.langEng },
    ],
    [c.langEng, c.langInd, c.langIndEng]
  );

  const handleFiles = useCallback(
    async (rawFiles: File[]) => {
      if (!rawFiles.length) return;
      setIntakeError("");

      const currentCount = itemsRef.current.length;
      const availableSlots = OCR_IMAGE_LIMITS.maxFiles - currentCount;
      if (availableSlots <= 0) {
        setIntakeError(
          c.errors.tooManyFiles.replace("{max}", String(OCR_IMAGE_LIMITS.maxFiles))
        );
        return;
      }

      const slice = rawFiles.slice(0, availableSlots);
      const skippedOverflow = rawFiles.length > availableSlots;

      const added: OcrImageItem[] = [];
      const errors: string[] = [];

      for (const rawFile of slice) {
        const result = await validateOcrImageFile(rawFile);
        if (!result.ok) {
          errors.push(`${rawFile.name}: ${c.errors[result.code]}`);
          continue;
        }
        const displayName = makePastedImageName(rawFile, pasteCounterRef.current++);
        const previewUrl = URL.createObjectURL(rawFile);
        added.push({
          id: crypto.randomUUID(),
          file: rawFile,
          name: displayName,
          size: rawFile.size,
          previewUrl,
          rotatedUrl: null,
          width: result.info.width,
          height: result.info.height,
          displayWidth: result.info.width,
          displayHeight: result.info.height,
          rotation: 0,
          cropMode: false,
          crop: null,
          status: "idle",
          text: "",
          confidence: null,
          lowConfidence: false,
          errorMessage: "",
          lastLanguage: null,
          lastWasCropped: false,
        });
      }

      if (added.length > 0) {
        setItems((prev) => [...prev, ...added]);
        if (currentCount === 0) {
          setActiveId(added[0].id);
          setZoom(100);
          setMobilePane("preview");
        }
        setCombinedOverride(null);
        dismissSnackbar();
      }

      if (errors.length > 0) {
        setIntakeError(errors[0]);
      } else if (skippedOverflow) {
        setIntakeError(
          c.errors.tooManyFiles.replace("{max}", String(OCR_IMAGE_LIMITS.maxFiles))
        );
      }
    },
    [c.errors, dismissSnackbar]
  );

  // Global Ctrl/Cmd+V paste listener so screenshots can be pasted directly anywhere on the tool.
  useEffect(() => {
    function handleWindowPaste(event: ClipboardEvent) {
      if (runningRef.current) return;
      const target = event.target as HTMLElement | null;
      if (
        target &&
        (target.tagName === "TEXTAREA" ||
          target.tagName === "INPUT" ||
          target.isContentEditable)
      ) {
        // Only intercept paste inside inputs/textareas if clipboard actually contains image files and no plain text.
        const hasText = Boolean(event.clipboardData?.getData("text/plain"));
        if (hasText) return;
      }
      const files = Array.from(event.clipboardData?.files ?? []).filter((f) =>
        f.type.startsWith("image/")
      );
      if (files.length === 0) return;
      event.preventDefault();
      void handleFiles(files);
    }
    window.addEventListener("paste", handleWindowPaste);
    return () => window.removeEventListener("paste", handleWindowPaste);
  }, [handleFiles]);

  useToolFile("image-to-text", (file) => void handleFiles([file]));

  const updateItem = useCallback(
    (id: string, updater: (item: OcrImageItem) => OcrImageItem) => {
      setItems((prev) => prev.map((item) => (item.id === id ? updater(item) : item)));
    },
    []
  );

  const handleRotate = useCallback(
    async (delta: -90 | 90) => {
      if (!activeItem || runningRef.current) return;
      const nextRotation = normalizeRotation(activeItem.rotation + delta);
      const itemId = activeItem.id;
      const sourceFile = activeItem.file;

      try {
        const rotated = await createRotatedImageBlob(sourceFile, nextRotation);
        const nextUrl = rotated ? URL.createObjectURL(rotated.blob) : null;
        setItems((prev) =>
          prev.map((item) => {
            if (item.id !== itemId) return item;
            if (item.rotatedUrl) URL.revokeObjectURL(item.rotatedUrl);
            return {
              ...item,
              rotation: nextRotation,
              rotatedUrl: nextUrl,
              displayWidth: rotated ? rotated.width : item.width,
              displayHeight: rotated ? rotated.height : item.height,
              crop: null,
              cropMode: false,
            };
          })
        );
      } catch {
        showSnackbar(c.errors.rotateFailed, "error");
      }
    },
    [activeItem, c.errors.rotateFailed, showSnackbar]
  );

  const removeItem = useCallback((id: string) => {
    if (runningRef.current) return;
    setItems((prev) => {
      const target = prev.find((item) => item.id === id);
      if (target) revokeItemUrls(target);
      return prev.filter((item) => item.id !== id);
    });
    setCombinedOverride(null);
  }, []);

  const handleClearAll = useCallback(() => {
    if (runningRef.current) return;
    for (const item of itemsRef.current) {
      revokeItemUrls(item);
    }
    setItems([]);
    setActiveId(null);
    setIntakeError("");
    setCombinedOverride(null);
    setZoom(100);
    setResultTab("current");
    setMobilePane("preview");
    setPreprocess(DEFAULT_PREPROCESS_OPTIONS);
    dismissSnackbar();
    void disposeSharedOcrSession();
  }, [dismissSnackbar]);

  const extractItems = useCallback(
    async (
      targets: OcrImageItem[],
      optionsOverride?: {
        preprocess?: OcrPreprocessOptions;
        useActiveCropOnly?: boolean;
      }
    ) => {
      if (!targets.length || runningRef.current) return;
      runningRef.current = true;
      const controller = new AbortController();
      abortControllerRef.current = controller;
      const activePreprocess = optionsOverride?.preprocess ?? preprocess;
      if (optionsOverride?.preprocess) {
        setPreprocess(optionsOverride.preprocess);
      }

      setIntakeError("");
      let succeeded = 0;
      let emptyCount = 0;
      let failedCount = 0;

      try {
        for (let i = 0; i < targets.length; i++) {
          const target = targets[i];
          const latest = itemsRef.current.find((item) => item.id === target.id) ?? target;
          const applyCrop =
            latest.cropMode &&
            Boolean(latest.crop && latest.crop.width > 0.5 && latest.crop.height > 0.5);

          controller.signal.throwIfAborted();
          updateItem(latest.id, (prev) => ({
            ...prev,
            status: "processing",
            errorMessage: "",
          }));
          setProcessing({
            itemId: latest.id,
            itemName: latest.name,
            currentIndex: i + 1,
            totalCount: targets.length,
            stage: "loadingCore",
            percent: 4,
          });

          try {
            const extraction = await runImageOcr({
              file: latest.file,
              language,
              rotation: latest.rotation,
              crop: applyCrop ? latest.crop : null,
              preprocess: activePreprocess,
              signal: controller.signal,
              onProgress: (update) => {
                setProcessing({
                  itemId: latest.id,
                  itemName: latest.name,
                  currentIndex: i + 1,
                  totalCount: targets.length,
                  stage: update.stage,
                  percent: update.progress,
                });
              },
            });
            controller.signal.throwIfAborted();

            if (extraction.isEmpty) {
              emptyCount++;
              updateItem(latest.id, (prev) => ({
                ...prev,
                status: "empty",
                text: "",
                confidence: null,
                lowConfidence: false,
                errorMessage: "",
                lastLanguage: language,
                lastWasCropped: applyCrop,
              }));
            } else {
              succeeded++;
              updateItem(latest.id, (prev) => ({
                ...prev,
                status: "done",
                text: extraction.text,
                confidence: extraction.confidence,
                lowConfidence: extraction.lowConfidence,
                errorMessage: "",
                lastLanguage: language,
                lastWasCropped: applyCrop,
              }));
            }
            setCombinedOverride(null);
          } catch (cause) {
            if (controller.signal.aborted) {
              updateItem(latest.id, (prev) => ({
                ...prev,
                status: prev.text ? "done" : "idle",
              }));
              throw cause;
            }
            failedCount++;
            updateItem(latest.id, (prev) => ({
              ...prev,
              status: "error",
              errorMessage: c.errors.extractionFailed,
            }));
          }
        }

        if (succeeded > 0) {
          trackToolUsed("image-to-text");
          setMobilePane("text");
          if (targets.length > 1) {
            setResultTab("combined");
          } else {
            setResultTab("current");
          }
          showSnackbar(
            targets.length === 1
              ? c.extractedSingleToast
              : c.extractedBatchToast.replace("{n}", String(succeeded)),
            "success"
          );
        } else if (emptyCount > 0 && failedCount === 0) {
          setMobilePane("text");
          showSnackbar(c.noTextToast, "info");
        }
      } catch {
        if (controller.signal.aborted) {
          showSnackbar(c.cancelledToast, "info");
        }
      } finally {
        abortControllerRef.current = null;
        runningRef.current = false;
        setProcessing(null);
      }
    },
    [
      c.cancelledToast,
      c.errors.extractionFailed,
      c.extractedBatchToast,
      c.extractedSingleToast,
      c.noTextToast,
      language,
      preprocess,
      showSnackbar,
      updateItem,
    ]
  );

  function handleCancel() {
    abortControllerRef.current?.abort();
  }

  function handleEnhanceAndRetry() {
    if (!activeItem || busy) return;
    void extractItems([activeItem], {
      preprocess: { grayscale: true, contrast: true, denoise: true },
    });
  }

  function handleTextChange(nextValue: string) {
    if (items.length > 1 && resultTab === "combined") {
      setCombinedOverride(nextValue);
      return;
    }
    if (!activeItem) return;
    updateItem(activeItem.id, (prev) => ({
      ...prev,
      text: nextValue,
      status: nextValue.trim() ? "done" : "empty",
    }));
    setCombinedOverride(null);
  }

  async function handleCopy() {
    if (!displayedText) return;
    try {
      await navigator.clipboard.writeText(displayedText);
      showSnackbar(c.copiedToast, "success");
    } catch {
      showSnackbar(c.errors.copyFailed, "error");
    }
  }

  function handleDownloadTxt() {
    if (!displayedText) return;
    const isCombined = items.length > 1 && resultTab === "combined";
    const filename = sanitizeExportFilename(
      isCombined ? "combined-ocr-text" : (activeItem?.name ?? "extracted-text"),
      "txt"
    );
    downloadBlob(createTxtBlob(displayedText), filename);
    showSnackbar(c.downloadedToast.replace("{name}", filename), "success");
    trackToolUsed("image-to-text");
  }

  async function handleDownloadDocx() {
    if (!displayedText || exportingDocx) return;
    setExportingDocx(true);
    try {
      const isCombined = items.length > 1 && resultTab === "combined";
      const entries = isCombined
        ? combinedOverride !== null
          ? [{ name: "", text: combinedOverride }]
          : items
              .filter((item) => item.text.trim().length > 0)
              .map((item) => ({ name: item.name, text: item.text }))
        : [{ name: activeItem?.name ?? "", text: activeItem?.text ?? "" }];

      const blob = await createDocxBlob(
        entries,
        isCombined && combinedOverride === null && entries.length > 1
      );
      const filename = sanitizeExportFilename(
        isCombined ? "combined-ocr-text" : (activeItem?.name ?? "extracted-text"),
        "docx"
      );
      downloadBlob(blob, filename);
      showSnackbar(c.downloadedToast.replace("{name}", filename), "success");
      trackToolUsed("image-to-text");
    } catch {
      showSnackbar(c.errors.exportFailed, "error");
    } finally {
      setExportingDocx(false);
    }
  }

  const stageLabelMap: Record<OcrStage, string> = {
    loadingCore: c.stageLoadingCore,
    loadingLanguage: c.stageLoadingLanguage,
    initializing: c.stageInitializing,
    recognizing: c.stageRecognizing,
  };

  const progressMessage = processing
    ? processing.totalCount > 1
      ? c.progressBatch
          .replace("{stage}", stageLabelMap[processing.stage])
          .replace("{current}", String(processing.currentIndex))
          .replace("{total}", String(processing.totalCount))
      : stageLabelMap[processing.stage]
    : "";

  const mascotState = useMemo((): { mood: OcrMascotMood; message: string } => {
    if (processing) {
      return {
        mood: processing.stage === "recognizing" ? "processing" : "scanning",
        message: progressMessage,
      };
    }
    if (!activeItem) {
      return { mood: "idle", message: c.mascotIdle };
    }
    if (activeItem.status === "error") {
      return { mood: "error", message: c.mascotError };
    }
    if (activeItem.status === "empty") {
      return { mood: "empty", message: c.mascotEmpty };
    }
    if (activeItem.status === "done" && activeItem.lowConfidence) {
      return { mood: "warning", message: c.mascotLowConfidence };
    }
    if (activeItem.status === "done") {
      return { mood: "success", message: c.mascotSuccess };
    }
    return { mood: "idle", message: c.mascotReady };
  }, [activeItem, c, processing, progressMessage]);

  const activeConfidence =
    items.length > 1 && resultTab === "combined"
      ? (() => {
          const scores = items
            .map((item) => item.confidence)
            .filter((score): score is number => score !== null);
          if (!scores.length) return null;
          return Math.round(scores.reduce((sum, s) => sum + s, 0) / scores.length);
        })()
      : (activeItem?.confidence ?? null);

  const activeHasCrop = Boolean(
    activeItem?.cropMode &&
    activeItem.crop &&
    activeItem.crop.width > 0.5 &&
    activeItem.crop.height > 0.5
  );

  const activeFilterCount =
    Number(preprocess.grayscale) +
    Number(preprocess.contrast) +
    Number(preprocess.denoise);

  return (
    <div
      className={`workspace-page page-width ${styles.scope}`}
      onDragOver={(event) => {
        if (!event.dataTransfer.types.includes("Files")) return;
        event.preventDefault();
        event.dataTransfer.dropEffect = busy ? "none" : "copy";
      }}
      onDrop={(event) => {
        if (!event.dataTransfer.types.includes("Files")) return;
        event.preventDefault();
        if (!busy) void handleFiles(Array.from(event.dataTransfer.files));
      }}
    >
      <ToolHeader
        toolSlug="image-to-text"
        title="Image to Text (OCR)"
        icon={<ScanText size={24} />}
      />

      {items.length === 0 ? (
        <div className="drop-stage">
          <DropArea
            variant="stacked"
            iconTone="lime"
            fileKind="image"
            accept={OCR_IMAGE_LIMITS.acceptAttribute}
            formatBadges={["JPG", "PNG", "WEBP"]}
            multiple
            enablePaste
            label={c.dropLabel}
            title={c.dropTitle}
            description={c.dropDesc}
            hint={c.dropHint}
            buttonLabel={c.selectImages}
            buttonIcon={<Upload size={15} />}
            privacyLabel={c.privacyNote}
            onFiles={(files) => void handleFiles(files)}
          />
          {intakeError && (
            <div className={styles.intakeErrorWrap}>
              <Alert variant="error" onDismiss={() => setIntakeError("")}>
                {intakeError}
              </Alert>
            </div>
          )}
        </div>
      ) : (
        <div className={styles.workspaceBody}>
          {/* Top action bar */}
          <div className={styles.topBar}>
            <div className={styles.topBarGroup}>
              <CustomSelect
                variant="basic"
                label={c.languageLabel}
                layout="side"
                value={language}
                onChange={(val) => setLanguage(val as OcrLanguage)}
                options={languageOptions}
                disabled={busy}
              />
            </div>

            <div className={styles.topBarGroup}>
              <DropArea
                hidden
                multiple
                accept={OCR_IMAGE_LIMITS.acceptAttribute}
                title={c.addMore}
                inputRef={addMoreInputRef}
                disabled={busy}
                onFiles={(files) => void handleFiles(files)}
              />
              <ActionButton
                size="sm"
                variant="secondary"
                onClick={() => addMoreInputRef.current?.click()}
                disabled={busy || items.length >= OCR_IMAGE_LIMITS.maxFiles}
              >
                <ImagePlus size={14} aria-hidden="true" />
                <span>{c.addMore}</span>
              </ActionButton>
              {activeItem && (
                <ActionButton
                  size="sm"
                  variant="primary"
                  onClick={() => void extractItems([activeItem])}
                  disabled={busy}
                >
                  {activeHasCrop ? (
                    <Crop size={14} aria-hidden="true" />
                  ) : (
                    <ScanText size={14} aria-hidden="true" />
                  )}
                  <span>
                    {activeHasCrop
                      ? c.extractSelectedArea
                      : activeItem.status === "done" ||
                          activeItem.status === "empty" ||
                          activeItem.status === "error"
                        ? c.reExtractCurrent
                        : c.extractText}
                  </span>
                </ActionButton>
              )}
              {items.length > 1 && (
                <ActionButton
                  size="sm"
                  variant="secondary"
                  onClick={() => void extractItems(items)}
                  disabled={busy}
                >
                  <Layers size={14} aria-hidden="true" />
                  <span>{c.extractAll.replace("{n}", String(items.length))}</span>
                </ActionButton>
              )}
              <ActionButton
                size="sm"
                variant="ghost"
                onClick={handleClearAll}
                disabled={busy}
              >
                <Trash2 size={14} aria-hidden="true" />
                <span>{c.clearAll}</span>
              </ActionButton>
            </div>
          </div>

          {intakeError && (
            <Alert variant="error" onDismiss={() => setIntakeError("")}>
              {intakeError}
            </Alert>
          )}

          {/* Unified contextual mascot + progress bar */}
          <OcrMascotStrip
            mood={mascotState.mood}
            message={mascotState.message}
            progress={
              processing
                ? {
                    label: `${processing.itemName} · ${processing.percent}%`,
                    percent: processing.percent,
                    ariaLabel: progressMessage,
                    cancelLabel: c.cancel,
                    onCancel: handleCancel,
                  }
                : undefined
            }
          />

          {/* Multi-image queue strip */}
          {items.length > 1 && (
            <div className={styles.queueStrip} role="list" aria-label={c.queueAria}>
              {items.map((item) => {
                const isSelected = activeItem?.id === item.id;
                return (
                  <div
                    key={item.id}
                    role="listitem"
                    className={`${styles.queueItem} ${isSelected ? styles.queueItemActive : ""}`}
                  >
                    <button
                      type="button"
                      className={styles.queueSelectBtn}
                      onClick={() => {
                        setActiveId(item.id);
                        setZoom(100);
                        setResultTab("current");
                      }}
                      aria-current={isSelected ? "true" : undefined}
                    >
                      {/* Local object URL thumbnail */}
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img
                        src={item.rotatedUrl ?? item.previewUrl}
                        alt=""
                        className={styles.queueThumb}
                      />
                      <div className={styles.queueMeta}>
                        <span className={styles.queueName} title={item.name}>
                          {item.name}
                        </span>
                        <span className={styles.queueSub} data-status={item.status}>
                          {c.statusLabels[item.status]}
                          {item.confidence !== null ? ` · ${item.confidence}%` : ""}
                        </span>
                      </div>
                    </button>
                    <button
                      type="button"
                      className={styles.queueRemoveBtn}
                      onClick={() => removeItem(item.id)}
                      disabled={busy}
                      aria-label={c.removeImage.replace("{name}", item.name)}
                    >
                      <X size={13} aria-hidden="true" />
                    </button>
                  </div>
                );
              })}
            </div>
          )}

          {/* Mobile view tabs */}
          <div className={styles.mobileTabs}>
            <SegmentedTabs<MobilePane>
              ariaLabel={c.mobileTabsAria}
              size="sm"
              value={mobilePane}
              onChange={setMobilePane}
              idPrefix="ocr-mobile"
              options={[
                { value: "preview", label: c.tabPreview },
                {
                  value: "text",
                  label: c.tabText,
                  badge:
                    displayedStats.wordCount > 0 ? displayedStats.wordCount : undefined,
                },
              ]}
            />
          </div>

          {/* Side-by-side desktop workspace */}
          <div className={styles.splitGrid}>
            {/* Left: Image preview + crop + preprocessing */}
            <section
              id="ocr-mobile-panel-preview"
              className={`${styles.panel} ${mobilePane !== "preview" ? styles.hiddenOnMobile : ""}`}
              aria-labelledby="ocr-preview-heading"
            >
              <div className={styles.panelHeader}>
                <div className={styles.panelTitleGroup}>
                  <span
                    className={`${styles.partDot} ${styles.dotPreview}`}
                    aria-hidden="true"
                  />
                  <h2 id="ocr-preview-heading" className={styles.panelTitle}>
                    {c.previewHeading}
                  </h2>
                </div>
                {activeItem && (
                  <span className={styles.fileChip} title={activeItem.name}>
                    {formatBytes(activeItem.size)}
                  </span>
                )}
              </div>

              <div className={styles.panelBody}>
                {activeItem && (
                  <>
                    <ImageCropPreview
                      url={activeItem.rotatedUrl ?? activeItem.previewUrl}
                      name={activeItem.name}
                      width={activeItem.displayWidth}
                      height={activeItem.displayHeight}
                      rotation={activeItem.rotation}
                      cropMode={activeItem.cropMode}
                      crop={activeItem.crop}
                      zoom={zoom}
                      preprocess={preprocess}
                      disabled={busy}
                      onZoomChange={setZoom}
                      onRotate={(delta) => void handleRotate(delta)}
                      onCropModeChange={(enabled) =>
                        updateItem(activeItem.id, (prev) => ({
                          ...prev,
                          cropMode: enabled,
                        }))
                      }
                      onCropChange={(nextCrop) =>
                        updateItem(activeItem.id, (prev) => ({
                          ...prev,
                          crop: nextCrop,
                        }))
                      }
                    />

                    {/* Optional image preprocessing controls */}
                    <details className={styles.preprocessDetails}>
                      <summary className={styles.preprocessSummary}>
                        <SlidersHorizontal size={15} aria-hidden="true" />
                        <span>{c.preprocessTitle}</span>
                        {activeFilterCount > 0 && (
                          <span className={styles.filterCountBadge}>
                            {activeFilterCount}
                          </span>
                        )}
                        <ChevronDown
                          size={15}
                          className={styles.summaryChevron}
                          aria-hidden="true"
                        />
                      </summary>
                      <div className={styles.preprocessBody}>
                        <p className={styles.hint}>{c.preprocessHint}</p>
                        <div className={styles.checkboxGrid}>
                          <label className={styles.checkRow}>
                            <Checkbox
                              checked={preprocess.grayscale}
                              onChange={(event) =>
                                setPreprocess((prev) => ({
                                  ...prev,
                                  grayscale: event.target.checked,
                                }))
                              }
                              disabled={busy}
                            />
                            <span>{c.filterGrayscale}</span>
                          </label>
                          <label className={styles.checkRow}>
                            <Checkbox
                              checked={preprocess.contrast}
                              onChange={(event) =>
                                setPreprocess((prev) => ({
                                  ...prev,
                                  contrast: event.target.checked,
                                }))
                              }
                              disabled={busy}
                            />
                            <span>{c.filterContrast}</span>
                          </label>
                          <label className={styles.checkRow}>
                            <Checkbox
                              checked={preprocess.denoise}
                              onChange={(event) =>
                                setPreprocess((prev) => ({
                                  ...prev,
                                  denoise: event.target.checked,
                                }))
                              }
                              disabled={busy}
                            />
                            <span>{c.filterDenoise}</span>
                          </label>
                        </div>
                        {activeFilterCount > 0 && (
                          <div className={styles.preprocessActions}>
                            <ActionButton
                              size="sm"
                              variant="ghost"
                              disabled={busy}
                              onClick={() => setPreprocess(DEFAULT_PREPROCESS_OPTIONS)}
                            >
                              {c.resetFilters}
                            </ActionButton>
                          </div>
                        )}
                      </div>
                    </details>
                  </>
                )}
              </div>
            </section>

            {/* Right: Editable extracted text + confidence + exports */}
            <section
              id="ocr-mobile-panel-text"
              className={`${styles.panel} ${mobilePane !== "text" ? styles.hiddenOnMobile : ""}`}
              aria-labelledby="ocr-result-heading"
            >
              <div className={styles.panelHeader}>
                <div className={styles.panelTitleGroup}>
                  <span
                    className={`${styles.partDot} ${styles.dotResult}`}
                    aria-hidden="true"
                  />
                  <h2 id="ocr-result-heading" className={styles.panelTitle}>
                    {c.resultHeading}
                  </h2>
                </div>
                {items.length > 1 && (
                  <SegmentedTabs<ResultTab>
                    ariaLabel={c.resultViewAria}
                    size="xs"
                    value={resultTab}
                    onChange={setResultTab}
                    options={[
                      { value: "current", label: c.viewCurrent },
                      {
                        value: "combined",
                        label: c.viewCombined,
                        badge: completedCount > 0 ? completedCount : undefined,
                      },
                    ]}
                  />
                )}
              </div>

              <div className={styles.panelBody}>
                {/* Contextual alerts */}
                {activeItem?.status === "error" && resultTab === "current" && (
                  <Alert
                    variant="error"
                    size="sm"
                    action={
                      <ActionButton
                        size="sm"
                        onClick={() => void extractItems([activeItem])}
                        disabled={busy}
                      >
                        <RefreshCw size={13} aria-hidden="true" />
                        {c.retry}
                      </ActionButton>
                    }
                  >
                    {activeItem.errorMessage || c.errors.extractionFailed}
                  </Alert>
                )}

                {activeItem?.status === "empty" && resultTab === "current" && (
                  <Alert
                    variant="warning"
                    size="sm"
                    action={
                      <ActionButton
                        size="sm"
                        onClick={handleEnhanceAndRetry}
                        disabled={busy}
                      >
                        <Sparkles size={13} aria-hidden="true" />
                        {c.enhanceRetry}
                      </ActionButton>
                    }
                  >
                    {c.emptyResultMessage}
                  </Alert>
                )}

                {activeItem?.status === "done" &&
                  activeItem.lowConfidence &&
                  resultTab === "current" && (
                    <Alert
                      variant="warning"
                      size="sm"
                      action={
                        <ActionButton
                          size="sm"
                          onClick={handleEnhanceAndRetry}
                          disabled={busy}
                        >
                          <Sparkles size={13} aria-hidden="true" />
                          {c.enhanceRetry}
                        </ActionButton>
                      }
                    >
                      {c.lowConfidenceMessage}
                    </Alert>
                  )}

                {items.length > 1 &&
                  resultTab === "combined" &&
                  combinedOverride !== null && (
                    <Alert
                      variant="info"
                      size="sm"
                      action={
                        <ActionButton
                          size="sm"
                          variant="ghost"
                          onClick={() => setCombinedOverride(null)}
                        >
                          {c.resetCombined}
                        </ActionButton>
                      }
                    >
                      {c.combinedEditedNote}
                    </Alert>
                  )}

                {/* Metrics row */}
                <div className={styles.metricsRow}>
                  <StatTile
                    label={c.confidenceLabel}
                    value={activeConfidence !== null ? `${activeConfidence}%` : "—"}
                    tone={
                      activeConfidence === null
                        ? "default"
                        : activeConfidence >= 80
                          ? "mint"
                          : activeConfidence >= 62
                            ? "lime"
                            : "orange"
                    }
                  />
                  <StatTile
                    label={c.wordsLabel}
                    value={displayedStats.wordCount.toLocaleString()}
                  />
                  <StatTile
                    label={c.charsLabel}
                    value={displayedStats.charCount.toLocaleString()}
                  />
                </div>

                {/* Editable text area or empty prompt */}
                {activeItem?.status === "idle" &&
                !displayedText &&
                resultTab === "current" &&
                !busy ? (
                  <div className={styles.emptyResultBox}>
                    <FileText size={28} aria-hidden="true" />
                    <p>{c.readyPrompt}</p>
                    <ActionButton
                      variant="primary"
                      onClick={() => void extractItems([activeItem])}
                      disabled={busy}
                    >
                      <ScanText size={15} aria-hidden="true" />
                      <span>{activeHasCrop ? c.extractSelectedArea : c.extractText}</span>
                    </ActionButton>
                  </div>
                ) : (
                  <div className={styles.editorWrap}>
                    <label htmlFor="ocr-extracted-text" className={styles.srOnly}>
                      {c.textareaLabel}
                    </label>
                    <textarea
                      id="ocr-extracted-text"
                      className={styles.textOutput}
                      value={displayedText}
                      onChange={(event) => handleTextChange(event.target.value)}
                      placeholder={busy ? c.extractingPlaceholder : c.emptyPlaceholder}
                      spellCheck={false}
                      readOnly={busy && processing?.itemId === activeItem?.id}
                    />
                  </div>
                )}

                {/* Export actions */}
                <div className={styles.exportRow}>
                  <ActionButton
                    variant="primary"
                    size="sm"
                    onClick={() => void handleCopy()}
                    disabled={!displayedText}
                  >
                    <Copy size={14} aria-hidden="true" />
                    <span>{c.copyText}</span>
                  </ActionButton>
                  <ActionButton
                    variant="secondary"
                    size="sm"
                    onClick={handleDownloadTxt}
                    disabled={!displayedText}
                  >
                    <Download size={14} aria-hidden="true" />
                    <span>{c.downloadTxt}</span>
                  </ActionButton>
                  <ActionButton
                    variant="secondary"
                    size="sm"
                    onClick={() => void handleDownloadDocx()}
                    disabled={!displayedText || exportingDocx}
                    loading={exportingDocx}
                  >
                    {!exportingDocx && <Download size={14} aria-hidden="true" />}
                    <span>{c.downloadDocx}</span>
                  </ActionButton>
                  {activeItem &&
                    activeItem.status !== "idle" &&
                    resultTab === "current" && (
                      <ActionButton
                        variant="ghost"
                        size="sm"
                        onClick={() => void extractItems([activeItem])}
                        disabled={busy}
                      >
                        <RefreshCw size={14} aria-hidden="true" />
                        <span>{c.retry}</span>
                      </ActionButton>
                    )}
                </div>

                <p className={styles.privacyHint}>{c.privacyInline}</p>
              </div>
            </section>
          </div>
        </div>
      )}

      <Snackbar snackbar={snackbar} onDismiss={dismissSnackbar} />
    </div>
  );
}
