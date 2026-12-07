"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import {
  ArrowUpRight,
  Camera,
  ClipboardPaste,
  Download,
  EyeOff,
  Highlighter,
  MousePointer2,
  Redo2,
  Trash2,
  Undo2,
  Upload,
} from "lucide-react";
import { ToolHeader } from "@/components/cummon/tool-header";
import { ActionButton } from "@/components/ui/action-button";
import { DropArea } from "@/components/ui/drop-area";
import { Snackbar } from "@/components/ui/snackbar";
import { useSnackbar } from "@/hooks/use-snackbar";
import { useToolFile } from "@/hooks/use-tool-file";
import { trackToolUsed } from "@/lib/browser/analytics";
import { downloadBlob } from "@/lib/browser/download";
import {
  imageFilename,
  loadImage,
  MAX_IMAGE_BYTES,
  validateRasterFile,
} from "@/lib/browser/image-codec";
import { useI18n } from "@/lib/i18n/context";
import { exportStudioPng } from "../lib/export-png";
import { computeStudioLayout } from "../lib/geometry";
import {
  canRedo,
  canUndo,
  createHistory,
  pushHistory,
  redoHistory,
  undoHistory,
} from "../lib/history";
import { getStudioCopy } from "../lib/i18n";
import {
  ANNOTATION_COLORS,
  CENSOR_COLORS,
  DEFAULT_QA_SETTINGS,
  type Annotation,
  type StudioSettings,
  type StudioToolMode,
} from "../lib/types";
import { AnnotationCanvas } from "./annotation-canvas";
import { StudioControls } from "./studio-controls";
import styles from "../screenshot-studio.module.css";
import ui from "@/styles/shared/toolkit.module.css";

type LoadedSource = {
  name: string;
  url: string;
  image: HTMLImageElement;
  width: number;
  height: number;
};

export function ScreenshotStudioWorkspace() {
  const { locale } = useI18n();
  const copy = getStudioCopy(locale);
  const { snackbar, showSnackbar, dismissSnackbar } = useSnackbar();

  const [source, setSource] = useState<LoadedSource | null>(null);
  const [loading, setLoading] = useState(false);
  const [exporting, setExporting] = useState(false);
  const [error, setError] = useState("");
  const [toolMode, setToolMode] = useState<StudioToolMode>("arrow");
  const [activeColor, setActiveColor] = useState<string>(ANNOTATION_COLORS[0]);
  const [censorColor, setCensorColor] = useState<string>(CENSOR_COLORS[0]);
  const [strokeWidth, setStrokeWidth] = useState<number>(4);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [history, setHistory] = useState(() => createHistory<Annotation[]>([]));
  const [settings, setSettings] = useState<StudioSettings>(DEFAULT_QA_SETTINGS);

  const replaceInputRef = useRef<HTMLInputElement>(null);
  const loadVersionRef = useRef(0);

  // Revoke previous object URL when replaced or unmounted; never persist screenshot data.
  useEffect(() => {
    return () => {
      if (source) URL.revokeObjectURL(source.url);
    };
  }, [source]);

  const mapFileError = useCallback(
    (err: unknown, fileSize?: number) => {
      const msg = err instanceof Error ? err.message : "";
      if (fileSize !== undefined && fileSize > MAX_IMAGE_BYTES) return copy.tooLargeError;
      if (msg.includes("30 MB")) return copy.tooLargeError;
      if (msg.includes("40 megapixels")) return copy.pixelLimitError;
      if (msg.includes("Could not decode")) return copy.decodeError;
      if (msg.includes("valid JPG, PNG, or WebP") || msg.includes("Choose a JPG")) {
        return copy.invalidFileError;
      }
      return copy.decodeError;
    },
    [copy]
  );

  const openImageFile = useCallback(
    async (file: File, origin: "file" | "paste" | "handoff" = "file") => {
      const currentVersion = ++loadVersionRef.current;
      setLoading(true);
      setError("");

      let objectUrl = "";
      try {
        await validateRasterFile(file);
        objectUrl = URL.createObjectURL(file);
        const image = await loadImage(objectUrl);
        if (loadVersionRef.current !== currentVersion) {
          URL.revokeObjectURL(objectUrl);
          return;
        }
        setSource({
          name: file.name || "screenshot.png",
          url: objectUrl,
          image,
          width: image.naturalWidth,
          height: image.naturalHeight,
        });
        setHistory(createHistory([]));
        setSelectedId(null);
        setSettings({ ...DEFAULT_QA_SETTINGS });
        showSnackbar(
          origin === "handoff"
            ? copy.handoffToast
            : origin === "paste"
              ? copy.pastedToast
              : copy.loadedToast,
          "success"
        );
      } catch (err) {
        if (objectUrl) URL.revokeObjectURL(objectUrl);
        if (loadVersionRef.current !== currentVersion) return;
        const message = mapFileError(err, file.size);
        setError(message);
        showSnackbar(message, "error");
      } finally {
        if (loadVersionRef.current === currentVersion) {
          setLoading(false);
        }
      }
    },
    [copy.handoffToast, copy.loadedToast, copy.pastedToast, mapFileError, showSnackbar]
  );

  useToolFile("screenshot-studio", (file) => {
    void openImageFile(file, "handoff");
  });

  const handleFiles = useCallback(
    (files: File[]) => {
      if (!files.length) return;
      if (files.length > 1) {
        setError(copy.multiFileError);
        showSnackbar(copy.multiFileError, "error");
        return;
      }
      void openImageFile(files[0], "file");
    },
    [copy.multiFileError, openImageFile, showSnackbar]
  );

  // Global Ctrl/Cmd+V paste support
  useEffect(() => {
    const onPaste = (event: ClipboardEvent) => {
      const items = event.clipboardData?.items;
      if (!items?.length) return;
      const imageItem = Array.from(items).find((item) => item.type.startsWith("image/"));
      if (!imageItem) return;
      const file = imageItem.getAsFile();
      if (!file) return;
      event.preventDefault();
      const namedFile =
        file.name && /\.(png|jpe?g|webp)$/i.test(file.name)
          ? file
          : new File([file], "pasted-screenshot.png", {
              type: file.type || "image/png",
            });
      void openImageFile(namedFile, "paste");
    };
    window.addEventListener("paste", onPaste);
    return () => window.removeEventListener("paste", onPaste);
  }, [openImageFile]);

  const handlePasteButton = async () => {
    if (!navigator.clipboard?.read) {
      showSnackbar(copy.clipboardDeniedError, "error");
      return;
    }
    try {
      const items = await navigator.clipboard.read();
      for (const item of items) {
        const imageType = item.types.find((t) =>
          ["image/png", "image/jpeg", "image/webp"].includes(t)
        );
        if (imageType) {
          const blob = await item.getType(imageType);
          const ext = imageType === "image/jpeg" ? "jpg" : imageType.split("/")[1];
          const file = new File([blob], `clipboard-screenshot.${ext}`, {
            type: imageType,
          });
          await openImageFile(file, "paste");
          return;
        }
      }
      showSnackbar(copy.clipboardEmptyError, "error");
    } catch {
      showSnackbar(copy.clipboardDeniedError, "error");
    }
  };

  const annotations = history.present;
  const selectedAnnotation = annotations.find((a) => a.id === selectedId) ?? null;

  const commitAnnotations = useCallback((next: Annotation[]) => {
    setHistory((prev) => pushHistory(prev, next));
  }, []);

  const handleUndo = useCallback(() => {
    setHistory((prev) => undoHistory(prev));
    setSelectedId(null);
  }, []);

  const handleRedo = useCallback(() => {
    setHistory((prev) => redoHistory(prev));
    setSelectedId(null);
  }, []);

  const handleDeleteSelected = useCallback(() => {
    if (!selectedId) return;
    setHistory((prev) =>
      pushHistory(
        prev,
        prev.present.filter((a) => a.id !== selectedId)
      )
    );
    setSelectedId(null);
  }, [selectedId]);

  // Keyboard shortcuts for Undo, Redo, Delete, Escape
  useEffect(() => {
    if (!source) return;
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      const isInput =
        target?.tagName === "INPUT" ||
        target?.tagName === "TEXTAREA" ||
        target?.isContentEditable;
      if (isInput) return;

      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "z") {
        e.preventDefault();
        if (e.shiftKey) handleRedo();
        else handleUndo();
        return;
      }
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "y") {
        e.preventDefault();
        handleRedo();
        return;
      }
      if ((e.key === "Delete" || e.key === "Backspace") && selectedId) {
        e.preventDefault();
        handleDeleteSelected();
        return;
      }
      if (e.key === "Escape") {
        setSelectedId(null);
        setToolMode("select");
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [source, selectedId, handleUndo, handleRedo, handleDeleteSelected]);

  const handleExport = async () => {
    if (!source) return;
    setExporting(true);
    try {
      const blob = await exportStudioPng(source.image, annotations, settings);
      const outName = imageFilename(
        `${source.name.replace(/\.[^.]+$/, "")}-annotated`,
        "image/png"
      );
      downloadBlob(blob, outName);
      trackToolUsed("screenshot-studio");
      showSnackbar(copy.exportedToast, "success");
    } catch (err) {
      const message = err instanceof Error ? err.message : copy.decodeError;
      showSnackbar(message, "error");
    } finally {
      setExporting(false);
    }
  };

  const handleClear = () => {
    setSource(null);
    setHistory(createHistory([]));
    setSelectedId(null);
    setError("");
  };

  const updateSelectedColor = (color: string) => {
    if (toolMode === "censor" || selectedAnnotation?.type === "censor") {
      setCensorColor(color);
    } else {
      setActiveColor(color);
    }
    if (!selectedId) return;
    commitAnnotations(
      annotations.map((ann) => (ann.id === selectedId ? { ...ann, color } : ann))
    );
  };

  const layout = source
    ? computeStudioLayout(source.width, source.height, settings)
    : null;

  const isCensorColorContext =
    selectedAnnotation?.type === "censor" ||
    (!selectedAnnotation && toolMode === "censor");
  const palette = isCensorColorContext ? CENSOR_COLORS : ANNOTATION_COLORS;
  const currentColor = selectedAnnotation
    ? selectedAnnotation.color
    : isCensorColorContext
      ? censorColor
      : activeColor;

  return (
    <div className={`workspace-page page-width ${ui.toolkit}`}>
      <ToolHeader title={copy.title} icon={<Camera size={22} />} />

      <div className={styles.workspace}>
        <input
          ref={replaceInputRef}
          type="file"
          accept=".png,.jpg,.jpeg,.webp,image/png,image/jpeg,image/webp"
          hidden
          onChange={(e) => {
            const list = e.target.files ? Array.from(e.target.files) : [];
            e.target.value = "";
            handleFiles(list);
          }}
        />

        {!source ? (
          <DropArea
            title={copy.dropTitle}
            description={copy.dropDescription}
            hint={copy.dropHint}
            icon={<Camera size={26} />}
            accept=".png,.jpg,.jpeg,.webp,image/png,image/jpeg,image/webp"
            buttonLabel={copy.chooseImage}
            loading={loading}
            onFiles={handleFiles}
            actions={
              <ActionButton
                variant="secondary"
                disabled={loading}
                onClick={handlePasteButton}
              >
                <ClipboardPaste size={15} />
                {copy.pasteButton}
              </ActionButton>
            }
          />
        ) : (
          <>
            <div className={styles.toolbarRow}>
              <div
                role="toolbar"
                aria-label={copy.toolsLabel}
                className={styles.toolbar}
              >
                <div role="group" aria-label={copy.toolsLabel} className={styles.toolbarGroup}>
                  <button
                    type="button"
                    className={styles.toolBtn}
                    aria-pressed={toolMode === "select"}
                    onClick={() => setToolMode("select")}
                  >
                    <MousePointer2 size={15} aria-hidden="true" />
                    <span>{copy.toolSelect}</span>
                  </button>
                  <button
                    type="button"
                    className={styles.toolBtn}
                    aria-pressed={toolMode === "arrow"}
                    onClick={() => setToolMode("arrow")}
                  >
                    <ArrowUpRight size={15} aria-hidden="true" />
                    <span>{copy.toolArrow}</span>
                  </button>
                  <button
                    type="button"
                    className={styles.toolBtn}
                    aria-pressed={toolMode === "highlight"}
                    onClick={() => setToolMode("highlight")}
                  >
                    <Highlighter size={15} aria-hidden="true" />
                    <span>{copy.toolHighlight}</span>
                  </button>
                  <button
                    type="button"
                    className={styles.toolBtn}
                    aria-pressed={toolMode === "censor"}
                    onClick={() => setToolMode("censor")}
                  >
                    <EyeOff size={15} aria-hidden="true" />
                    <span>{copy.toolCensor}</span>
                  </button>
                </div>

                <span
                  role="separator"
                  aria-orientation="vertical"
                  className={styles.toolbarSeparator}
                />

                <div role="group" aria-label="History" className={styles.toolbarGroup}>
                  <button
                    type="button"
                    className={styles.toolBtn}
                    aria-label={copy.undo}
                    title={`${copy.undo} (Ctrl/Cmd+Z)`}
                    disabled={!canUndo(history)}
                    onClick={handleUndo}
                  >
                    <Undo2 size={15} aria-hidden="true" />
                  </button>
                  <button
                    type="button"
                    className={styles.toolBtn}
                    aria-label={copy.redo}
                    title={`${copy.redo} (Ctrl/Cmd+Shift+Z)`}
                    disabled={!canRedo(history)}
                    onClick={handleRedo}
                  >
                    <Redo2 size={15} aria-hidden="true" />
                  </button>
                  <button
                    type="button"
                    className={styles.toolBtn}
                    aria-label={copy.deleteSelected}
                    title={`${copy.deleteSelected} (Del)`}
                    disabled={!selectedId}
                    onClick={handleDeleteSelected}
                  >
                    <Trash2 size={15} aria-hidden="true" />
                  </button>
                </div>
              </div>

              <div className={styles.toolbarActions}>
                <ActionButton
                  variant="secondary"
                  onClick={() => replaceInputRef.current?.click()}
                >
                  <Upload size={14} />
                  {copy.replaceImage}
                </ActionButton>
                <ActionButton variant="secondary" onClick={handleClear}>
                  {copy.clearSession}
                </ActionButton>
                <ActionButton
                  variant="primary"
                  loading={exporting}
                  onClick={handleExport}
                >
                  <Download size={15} />
                  {exporting ? copy.exporting : copy.exportPng}
                </ActionButton>
              </div>
            </div>

            <div className={styles.styleStrip}>
              <span className={styles.styleLabel}>{copy.colorLabel}</span>
              <div className={styles.colorRow} role="group" aria-label={copy.colorLabel}>
                {palette.map((color) => (
                  <button
                    key={color}
                    type="button"
                    className={styles.colorSwatch}
                    style={{ background: color }}
                    aria-label={color}
                    aria-pressed={currentColor.toLowerCase() === color.toLowerCase()}
                    onClick={() => updateSelectedColor(color)}
                  />
                ))}
              </div>
              {!isCensorColorContext && (
                <>
                  <span className={styles.styleLabel}>{copy.strokeLabel}</span>
                  <div className={styles.colorRow}>
                    {[2, 4, 6, 8].map((w) => (
                      <button
                        key={w}
                        type="button"
                        className={styles.toolBtn}
                        aria-pressed={
                          (selectedAnnotation
                            ? selectedAnnotation.strokeWidth
                            : strokeWidth) === w
                        }
                        onClick={() => {
                          setStrokeWidth(w);
                          if (selectedAnnotation) {
                            commitAnnotations(
                              annotations.map((a) =>
                                a.id === selectedAnnotation.id && a.type !== "censor"
                                  ? { ...a, strokeWidth: w }
                                  : a
                              )
                            );
                          }
                        }}
                      >
                        {w}px
                      </button>
                    ))}
                  </div>
                </>
              )}
            </div>

            <div className={styles.editorGrid}>
              <section className={styles.stageCard} aria-label="Preview">
                <AnnotationCanvas
                  imageUrl={source.url}
                  imageName={source.name}
                  imageWidth={source.width}
                  imageHeight={source.height}
                  annotations={annotations}
                  selectedId={selectedId}
                  toolMode={toolMode}
                  activeColor={isCensorColorContext ? censorColor : activeColor}
                  activeStrokeWidth={strokeWidth}
                  settings={settings}
                  onSelect={setSelectedId}
                  onCommitAnnotations={commitAnnotations}
                />
                <div className={styles.stageMeta}>
                  <span>{copy.privacyNote}</span>
                  {layout && (
                    <div className={styles.metaChips}>
                      <span>
                        {copy.dimensionsLabel}: {source.width}×{source.height}
                      </span>
                      <span>
                        {copy.exportSizeLabel}: {layout.totalWidth}×{layout.totalHeight}
                      </span>
                    </div>
                  )}
                </div>
              </section>

              <StudioControls
                copy={copy}
                settings={settings}
                onChange={setSettings}
              />
            </div>
          </>
        )}

        {error && (
          <p className={`${ui.notice} ${ui.error}`} role="alert">
            {error}
          </p>
        )}
      </div>

      <Snackbar snackbar={snackbar} onDismiss={dismissSnackbar} />
    </div>
  );
}
