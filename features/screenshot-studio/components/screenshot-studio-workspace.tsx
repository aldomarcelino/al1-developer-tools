"use client";

import { formatMessage } from "@/lib/i18n/format-message";
import { type ReactNode, useCallback, useEffect, useRef, useState } from "react";
import {
  ArrowLeft,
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
import { Alert } from "@/components/ui/alert";
import { DropArea } from "@/components/ui/drop-area";
import { SegmentedTabs } from "@/components/ui/segmented-tabs";
import { Snackbar } from "@/components/ui/snackbar";
import { useShortcutModifier } from "@/hooks/use-shortcut-modifier";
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

type LoadedSource = {
  name: string;
  url: string;
  image: HTMLImageElement;
  width: number;
  height: number;
};

interface ScreenshotStudioWorkspaceProps {
  toolContext?: ReactNode;
}

export function ScreenshotStudioWorkspace({
  toolContext,
}: ScreenshotStudioWorkspaceProps) {
  const { t } = useI18n();
  const copy = t.screenshotStudio;
  const modifier = useShortcutModifier();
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
      showSnackbar(formatMessage(copy.clipboardDeniedError, { modifier }), "error");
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
      showSnackbar(formatMessage(copy.clipboardDeniedError, { modifier }), "error");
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
  const activeStrokeValue = String(
    selectedAnnotation && selectedAnnotation.type !== "censor"
      ? selectedAnnotation.strokeWidth
      : strokeWidth
  );

  return (
    <>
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
        <>
          <div className={`workspace-page page-width ${styles.shell}`}>
            <ToolHeader
              toolSlug="screenshot-studio"
              title={copy.title}
              icon={<Camera size={22} />}
            />

            {error && (
              <Alert variant="error" onDismiss={() => setError("")}>
                {error}
              </Alert>
            )}

            <div className={`drop-stage ${styles.emptyStage}`}>
              <DropArea
                variant="stacked"
                iconTone="lime"
                showBackgroundShapes
                fileKind="image"
                title={formatMessage(copy.dropTitle, { modifier })}
                description={copy.dropDescription}
                hint={
                  <span className={styles.shortcutPill}>
                    <ClipboardPaste
                      size={13}
                      className={styles.shortcutIcon}
                      aria-hidden="true"
                    />
                    <span>{copy.dropHint}</span>
                    <span className={styles.shortcutKeys}>
                      <kbd className={styles.shortcutKbd}>{modifier}</kbd>
                      <span className={styles.shortcutPlus} aria-hidden="true">
                        +
                      </span>
                      <kbd className={styles.shortcutKbd}>V</kbd>
                    </span>
                  </span>
                }
                icon={<Camera size={24} />}
                accept=".png,.jpg,.jpeg,.webp,image/png,image/jpeg,image/webp"
                buttonLabel={copy.chooseImage}
                buttonVariant="primary"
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
            </div>
          </div>
          {toolContext}
        </>
      ) : (
        <div
          className={styles.editorStage}
          onDragOver={(e) => e.preventDefault()}
          onDrop={(e) => {
            e.preventDefault();
            handleFiles(Array.from(e.dataTransfer.files));
          }}
        >
          {/* Canva-style Studio Header */}
          <header className={styles.editorTopBar}>
            <div className={styles.editorTopLeft}>
              <ActionButton
                variant="ghost"
                size="sm"
                iconOnly
                onClick={handleClear}
                title={copy.clearSession}
                aria-label={copy.clearSession}
              >
                <ArrowLeft size={15} />
              </ActionButton>
              <span className={styles.editorBrandBadge}>
                <Camera size={15} aria-hidden="true" />
                <span className={styles.hideOnMobile}>{copy.title}</span>
              </span>
              <span className={styles.toolbarDivider} aria-hidden="true" />
              <span className={styles.activeFileName} title={source.name}>
                {source.name}
              </span>
            </div>

            <div className={styles.editorTopCenter}>
              <SegmentedTabs
                size="sm"
                value={toolMode}
                ariaLabel={copy.toolsLabel}
                onChange={(mode) => setToolMode(mode as StudioToolMode)}
                options={[
                  {
                    value: "select",
                    label: (
                      <span className={styles.tabLabel}>
                        <MousePointer2 size={14} aria-hidden="true" />
                        <span className={styles.hideOnNarrow}>{copy.toolSelect}</span>
                      </span>
                    ),
                    title: copy.toolSelect,
                  },
                  {
                    value: "arrow",
                    label: (
                      <span className={styles.tabLabel}>
                        <ArrowUpRight size={14} aria-hidden="true" />
                        <span className={styles.hideOnNarrow}>{copy.toolArrow}</span>
                      </span>
                    ),
                    title: copy.toolArrow,
                  },
                  {
                    value: "highlight",
                    label: (
                      <span className={styles.tabLabel}>
                        <Highlighter size={14} aria-hidden="true" />
                        <span className={styles.hideOnNarrow}>{copy.toolHighlight}</span>
                      </span>
                    ),
                    title: copy.toolHighlight,
                  },
                  {
                    value: "censor",
                    label: (
                      <span className={styles.tabLabel}>
                        <EyeOff size={14} aria-hidden="true" />
                        <span className={styles.hideOnNarrow}>{copy.toolCensor}</span>
                      </span>
                    ),
                    title: copy.toolCensor,
                  },
                ]}
              />

              <span className={styles.toolbarDivider} aria-hidden="true" />

              <div
                role="group"
                aria-label={copy.historyAria}
                className={styles.toolGroup}
              >
                <ActionButton
                  variant="ghost"
                  size="sm"
                  iconOnly
                  aria-label={copy.undo}
                  title={`${copy.undo} (${modifier}+Z)`}
                  disabled={!canUndo(history)}
                  onClick={handleUndo}
                >
                  <Undo2 size={14} />
                </ActionButton>
                <ActionButton
                  variant="ghost"
                  size="sm"
                  iconOnly
                  aria-label={copy.redo}
                  title={`${copy.redo} (${modifier === "⌘" ? "⌘+Shift+Z" : "Ctrl+Y"})`}
                  disabled={!canRedo(history)}
                  onClick={handleRedo}
                >
                  <Redo2 size={14} />
                </ActionButton>
                <ActionButton
                  variant="ghost"
                  size="sm"
                  iconOnly
                  dangerHover
                  aria-label={copy.deleteSelected}
                  title={`${copy.deleteSelected} (Del)`}
                  disabled={!selectedId}
                  onClick={handleDeleteSelected}
                >
                  <Trash2 size={14} />
                </ActionButton>
              </div>
            </div>

            <div className={styles.editorTopRight}>
              <ActionButton
                variant="secondary"
                size="sm"
                onClick={() => replaceInputRef.current?.click()}
              >
                <Upload size={14} />
                <span className={styles.hideOnNarrow}>{copy.replaceImage}</span>
              </ActionButton>
              <ActionButton
                variant="primary"
                size="sm"
                loading={exporting}
                onClick={handleExport}
              >
                <Download size={14} />
                {exporting ? copy.exporting : copy.exportPng}
              </ActionButton>
            </div>
          </header>

          {error && (
            <div className={styles.editorStatusBar}>
              <Alert variant="error" onDismiss={() => setError("")}>
                {error}
              </Alert>
            </div>
          )}

          {/* Focused 2-Column Studio Body */}
          <div className={styles.editorBody}>
            <div className={styles.previewWorkspace}>
              {/* Contextual Style Sub-bar (aligned 52px with right sidebar header) */}
              <div className={styles.canvasToolbar}>
                <div className={styles.toolGroup}>
                  <span className={styles.styleLabel}>{copy.colorLabel}</span>
                  <div
                    className={styles.colorRow}
                    role="group"
                    aria-label={copy.colorLabel}
                  >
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
                      <span className={styles.toolbarDivider} aria-hidden="true" />
                      <span className={styles.styleLabel}>{copy.strokeLabel}</span>
                      <SegmentedTabs
                        size="xs"
                        value={activeStrokeValue}
                        ariaLabel={copy.strokeLabel}
                        onChange={(val) => {
                          const w = Number(val);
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
                        options={[
                          { value: "2", label: "2px" },
                          { value: "4", label: "4px" },
                          { value: "6", label: "6px" },
                          { value: "8", label: "8px" },
                        ]}
                      />
                    </>
                  )}
                </div>

                {layout && (
                  <div className={styles.metaChips}>
                    <span>
                      {source.width}×{source.height}
                    </span>
                    <span aria-hidden="true">→</span>
                    <span>
                      {layout.totalWidth}×{layout.totalHeight}
                    </span>
                  </div>
                )}
              </div>

              {/* Calm Canva-style Studio Canvas Stage */}
              <section
                className={styles.canvasStageWrapper}
                aria-label={copy.previewAria}
              >
                <div className={styles.canvasStageInner}>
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
                </div>
                <p className={styles.stageHint}>{copy.privacyNote}</p>
              </section>
            </div>

            <StudioControls copy={copy} settings={settings} onChange={setSettings} />
          </div>
        </div>
      )}

      <Snackbar snackbar={snackbar} onDismiss={dismissSnackbar} />
    </>
  );
}
