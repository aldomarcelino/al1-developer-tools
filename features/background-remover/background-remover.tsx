"use client";

import { useEffect, useId, useRef, useState, type CSSProperties } from "react";
import {
  Download,
  Eraser,
  ImageUp,
  LoaderCircle,
  Maximize,
  Minimize,
  Minus,
  Paintbrush,
  Plus,
  Undo2,
} from "lucide-react";
import { ToolHeader } from "@/components/cummon/tool-header";
import { ActionButton } from "@/components/ui/action-button";
import { Alert } from "@/components/ui/alert";
import { BackgroundPicker, type BackgroundMode } from "@/components/ui/background-picker";
import { SegmentedTabs } from "@/components/ui/segmented-tabs";
import { RangeInput } from "@/components/ui/range-input";
import { usePreviewZoom } from "./use-preview-zoom";
import { useCutoutBrush } from "./use-cutout-brush";
import { DropArea } from "@/components/ui/drop-area";
import { useToolFile } from "@/hooks/use-tool-file";
import { IMAGE_BACKGROUND_COLORS } from "@/lib/brand-colors";
import { trackToolUsed } from "@/lib/browser/analytics";
import { downloadBlob } from "@/lib/browser/download";
import {
  encodeCanvas,
  imageFilename,
  loadImage,
  validateDimensions,
  validateRasterFile,
} from "@/lib/browser/image-codec";
import { useI18n } from "@/lib/i18n/context";
import styles from "./styles.module.css";

const slug = "background-remover";
const accept = ".jpg,.jpeg,.png,.webp,image/jpeg,image/png,image/webp";
type Preview = "original" | "result";
type Cutout = { url: string; blob: Blob };
type Source = { url: string; name: string; width: number; height: number };
type Segmentation = { blob: Blob } | { error: "subject" | "processing" };

function segment(worker: Worker, bitmap: ImageBitmap, signal: AbortSignal) {
  return new Promise<Segmentation>((resolve) => {
    const finish = (result: Segmentation) => {
      clearTimeout(deadline);
      signal.removeEventListener("abort", cancel);
      worker.onmessage = null;
      worker.onerror = null;
      worker.onmessageerror = null;
      resolve(result);
    };
    const cancel = () => finish({ error: "processing" });
    const deadline = window.setTimeout(cancel, 90_000);
    signal.addEventListener("abort", cancel, { once: true });
    worker.onmessage = (event: MessageEvent<Segmentation>) => finish(event.data);
    worker.onerror = cancel;
    worker.onmessageerror = cancel;
    try {
      worker.postMessage(bitmap, [bitmap]);
    } catch {
      cancel();
    }
  });
}

export function BackgroundRemover() {
  const { t } = useI18n();
  const c = t.backgroundRemover;
  const [source, setSource] = useState<Source | null>(null);
  const [cutout, setCutout] = useState<Cutout | null>(null);
  const [background, setBackground] = useState<BackgroundMode>("transparent");
  const [customColor, setCustomColor] = useState<string>(
    IMAGE_BACKGROUND_COLORS.cutoutDefault
  );
  const [processing, setProcessing] = useState<"validating" | "removing" | null>(null);
  const [exporting, setExporting] = useState(false);
  const [error, setError] = useState("");
  const [preview, setPreview] = useState<Preview>("result");
  const tabId = useId();
  const fileInput = useRef<HTMLInputElement>(null);
  const editor = useRef<HTMLElement>(null);
  const operation = useRef<AbortController | null>(null);
  const worker = useRef<Worker | null>(null);
  const working = processing !== null;
  const { zoom, changeZoom, minimum, maximum } = usePreviewZoom(
    editor,
    working || Boolean(source)
  );
  const [fullscreen, setFullscreen] = useState(false);
  const [expanded, setExpanded] = useState(false);

  useEffect(() => {
    const update = () => setFullscreen(document.fullscreenElement === editor.current);
    document.addEventListener("fullscreenchange", update);
    return () => document.removeEventListener("fullscreenchange", update);
  }, []);

  useEffect(() => {
    if (!expanded) return;
    const close = (event: KeyboardEvent) => {
      if (event.key === "Escape") setExpanded(false);
    };
    document.addEventListener("keydown", close);
    return () => document.removeEventListener("keydown", close);
  }, [expanded]);

  async function toggleFullscreen() {
    if (fullscreen) {
      await document.exitFullscreen();
    } else if (expanded) {
      setExpanded(false);
    } else {
      try {
        if (!editor.current?.requestFullscreen) {
          setExpanded(true);
          return;
        }
        await editor.current.requestFullscreen();
      } catch {
        setExpanded(true);
      }
    }
  }

  const {
    canvasRef,
    ready: brushReady,
    count: brushCount,
    mode: brushMode,
    setMode: setBrushMode,
    size: brushSize,
    setSize: setBrushSize,
    pointerDown: startStroke,
    pointerMove: moveStroke,
    end: endStroke,
    undo: undoStroke,
  } = useCutoutBrush(source?.url, cutout?.url);
  const zoomStyle =
    source &&
    ({
      "--preview-zoom": zoom,
      "--preview-ratio": source.width / source.height,
      "--brush-size": `${brushSize}px`,
    } as CSSProperties);

  useEffect(
    () => () => {
      operation.current?.abort();
      worker.current?.terminate();
      worker.current = null;
    },
    []
  );
  useEffect(
    () => () => {
      if (source) URL.revokeObjectURL(source.url);
    },
    [source]
  );
  useEffect(
    () => () => {
      if (cutout) URL.revokeObjectURL(cutout.url);
    },
    [cutout]
  );

  useEffect(() => {
    if (working) editor.current?.focus({ preventScroll: true });
  }, [working]);

  const backgroundColor = background === "custom" ? customColor : background;

  async function processFiles(files: File[]) {
    if (operation.current || exporting || files.length === 0) return;
    if (files.length !== 1) {
      setError(c.invalid);
      return;
    }
    const [file] = files;
    const controller = new AbortController();
    operation.current = controller;
    setProcessing("validating");
    setError("");
    let sourceUrl: string | undefined;
    let bitmap: ImageBitmap | undefined;
    let failure = c.invalid;

    try {
      await validateRasterFile(file);
      bitmap = await createImageBitmap(file);
      failure = c.dimensions;
      validateDimensions(bitmap.width, bitmap.height);
      sourceUrl = URL.createObjectURL(file);
      if (controller.signal.aborted) return;
      changeZoom(1);
      setSource({
        url: sourceUrl,
        name: file.name,
        width: bitmap.width,
        height: bitmap.height,
      });
      sourceUrl = undefined;
      setCutout(null);
      setBackground("transparent");
      setPreview("result");
      setProcessing("removing");

      failure = c.failed;
      worker.current ??= new Worker("/vendor/background-remover-1/segment.mjs", {
        type: "module",
      });
      const outcome = await segment(worker.current, bitmap, controller.signal);
      if (controller.signal.aborted) return;
      if ("error" in outcome) {
        if (outcome.error === "subject") {
          setError(c.noSubject);
        } else {
          worker.current.terminate();
          worker.current = null;
          setError(c.failed);
        }
        return;
      }

      setCutout({ url: URL.createObjectURL(outcome.blob), blob: outcome.blob });
      trackToolUsed(slug);
    } catch {
      if (!controller.signal.aborted) setError(failure);
    } finally {
      if (sourceUrl) URL.revokeObjectURL(sourceUrl);
      bitmap?.close();
      if (!controller.signal.aborted) {
        operation.current = null;
        setProcessing(null);
      }
    }
  }

  useToolFile(slug, (file) => void processFiles([file]));

  async function download() {
    if (!source || !cutout) return;
    const name = imageFilename(source.name, "image/png").replace(
      /\.png$/,
      "-no-background-ramupod.png"
    );
    setError("");
    if (background === "transparent" && !brushCount) {
      downloadBlob(cutout.blob, name);
      return;
    }

    setExporting(true);
    const canvas = document.createElement("canvas");
    try {
      const image =
        brushCount && canvasRef.current ? canvasRef.current : await loadImage(cutout.url);
      canvas.width = image.width;
      canvas.height = image.height;
      const context = canvas.getContext("2d");
      if (!context) throw new Error("Canvas unavailable");
      if (background !== "transparent") {
        context.fillStyle = backgroundColor;
        context.fillRect(0, 0, canvas.width, canvas.height);
      }
      context.drawImage(image, 0, 0);
      downloadBlob(await encodeCanvas(canvas, "image/png", 100), name);
    } catch {
      setError(c.exportFailed);
    } finally {
      canvas.width = 0;
      canvas.height = 0;
      setExporting(false);
    }
  }

  return (
    <div className="workspace-page page-width">
      <ToolHeader title={c.title} toolSlug={slug} icon={<Eraser size={22} />} />
      <div className="drop-stage">
        <div className={styles.frame}>
          <div className={styles.intake} inert={working || Boolean(source)}>
            <DropArea
              className={styles.dropArea}
              title={c.dropTitle}
              description={c.dropDescription}
              hint={c.limits}
              variant="stacked"
              accept={accept}
              buttonLabel={c.choose}
              privacyLabel={c.privacy}
              onFiles={(files) => void processFiles(files)}
            />
          </div>
          {(working || source) && (
            <section
              ref={editor}
              tabIndex={-1}
              aria-label={c.preview}
              className={styles.editor}
              data-processing={working || undefined}
              data-expanded={expanded || undefined}
              style={zoomStyle || undefined}
            >
              <DropArea
                hidden
                title={c.replace}
                accept={accept}
                buttonLabel={c.replace}
                inputRef={fileInput}
                onFiles={(files) => void processFiles(files)}
                disabled={working || exporting}
              />
              <div className={styles.toolbar} inert={working}>
                {(working || cutout) && (
                  <SegmentedTabs<Preview>
                    idPrefix={tabId}
                    ariaLabel={c.preview}
                    size="sm"
                    mobileSize="xs"
                    value={preview}
                    options={[
                      { value: "original", label: c.original },
                      { value: "result", label: c.result },
                    ]}
                    onChange={setPreview}
                  />
                )}
                <div className={styles.previewTools}>
                  <div className={styles.zoom} role="group" aria-label={c.zoom}>
                    <ActionButton
                      size="sm"
                      variant="ghost"
                      iconOnly
                      aria-label={c.zoomOut}
                      disabled={zoom <= minimum}
                      onClick={() => changeZoom(zoom / 1.25)}
                    >
                      <Minus size={16} aria-hidden="true" />
                    </ActionButton>
                    <ActionButton
                      size="sm"
                      variant="ghost"
                      aria-label={c.fit}
                      onClick={() => changeZoom(1)}
                    >
                      {Math.round(zoom * 100)}%
                    </ActionButton>
                    <ActionButton
                      size="sm"
                      variant="ghost"
                      iconOnly
                      aria-label={c.zoomIn}
                      disabled={zoom >= maximum}
                      onClick={() => changeZoom(zoom * 1.25)}
                    >
                      <Plus size={16} aria-hidden="true" />
                    </ActionButton>
                  </div>
                  <ActionButton
                    size="sm"
                    iconOnly
                    aria-label={fullscreen || expanded ? c.exitFullscreen : c.fullscreen}
                    onClick={() => void toggleFullscreen()}
                  >
                    {fullscreen || expanded ? (
                      <Minimize size={16} aria-hidden="true" />
                    ) : (
                      <Maximize size={16} aria-hidden="true" />
                    )}
                  </ActionButton>
                </div>
                <ActionButton
                  size="sm"
                  iconOnly
                  aria-label={c.replace}
                  className={styles.replace}
                  disabled={exporting}
                  onClick={() => fileInput.current?.click()}
                >
                  <ImageUp size={16} aria-hidden="true" />
                </ActionButton>
              </div>

              {working ? (
                <div className={styles.stage} data-loading="true">
                  {processing === "removing" && source && (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img src={source.url} alt={source.name} />
                  )}
                  <div className={styles.status} role="status" aria-label={c.processing}>
                    <LoaderCircle size={28} aria-hidden="true" />
                  </div>
                </div>
              ) : (
                source && (
                  <>
                    <div
                      id={cutout ? tabId + "-panel-original" : undefined}
                      role={cutout ? "tabpanel" : undefined}
                      aria-labelledby={cutout ? tabId + "-tab-original" : undefined}
                      tabIndex={cutout ? 0 : undefined}
                      className={styles.stage}
                      hidden={Boolean(cutout) && preview !== "original"}
                    >
                      <div className={styles.viewport} data-zoom-viewport>
                        <div className={styles.viewportContent}>
                          <div className={styles.zoomImage} data-zoom-image>
                            {/* eslint-disable-next-line @next/next/no-img-element */}
                            <img src={source.url} alt={source.name} />
                          </div>
                        </div>
                      </div>
                    </div>
                  </>
                )
              )}

              {cutout && (
                <div
                  id={tabId + "-panel-result"}
                  role="tabpanel"
                  aria-labelledby={tabId + "-tab-result"}
                  tabIndex={0}
                  className={styles.stage}
                  hidden={working || preview !== "result"}
                  data-checkerboard={background === "transparent"}
                >
                  <div className={styles.viewport} data-zoom-viewport>
                    <div className={styles.viewportContent}>
                      <div className={styles.zoomImage} data-zoom-image>
                        <canvas
                          ref={canvasRef}
                          role="img"
                          aria-label={c.result}
                          hidden={!brushReady}
                          className={styles.brushCanvas}
                          data-brushing={Boolean(brushMode && !exporting)}
                          style={{ backgroundColor }}
                          onPointerDown={exporting ? undefined : startStroke}
                          onPointerMove={(event) => {
                            moveStroke(event);
                            const image = event.currentTarget.parentElement;
                            if (!image || !brushMode || event.pointerType === "touch")
                              return;
                            const box = image.getBoundingClientRect();
                            image.style.setProperty(
                              "--cursor-x",
                              `${event.clientX - box.left}px`
                            );
                            image.style.setProperty(
                              "--cursor-y",
                              `${event.clientY - box.top}px`
                            );
                            image.dataset.cursor = "true";
                          }}
                          onPointerLeave={(event) => {
                            event.currentTarget.parentElement?.removeAttribute(
                              "data-cursor"
                            );
                          }}
                          onPointerUp={endStroke}
                          onPointerCancel={endStroke}
                          onLostPointerCapture={endStroke}
                        />
                        {!brushReady && (
                          // eslint-disable-next-line @next/next/no-img-element
                          <img
                            src={cutout.url}
                            alt={c.result}
                            style={{ backgroundColor }}
                          />
                        )}
                        <span className={styles.brushCursor} aria-hidden="true" />
                      </div>
                    </div>
                  </div>
                </div>
              )}

              {(working || cutout) && (
                <div className={styles.actions} inert={working}>
                  <div className={styles.brushControls} role="group" aria-label={c.brush}>
                    <ActionButton
                      size="sm"
                      aria-pressed={brushMode === "erase"}
                      disabled={!brushReady || exporting}
                      onClick={() => {
                        setBrushMode(brushMode === "erase" ? null : "erase");
                        setPreview("result");
                      }}
                    >
                      <Eraser size={15} aria-hidden="true" /> {c.erase}
                    </ActionButton>
                    <ActionButton
                      size="sm"
                      aria-pressed={brushMode === "restore"}
                      disabled={!brushReady || exporting}
                      onClick={() => {
                        setBrushMode(brushMode === "restore" ? null : "restore");
                        setPreview("result");
                      }}
                    >
                      <Paintbrush size={15} aria-hidden="true" /> {c.restore}
                    </ActionButton>
                    <label className={styles.brushSize}>
                      <span>{c.brushSize}</span>
                      <RangeInput
                        min={8}
                        max={120}
                        value={brushSize}
                        disabled={!brushMode || exporting}
                        onChange={(event) =>
                          setBrushSize(event.currentTarget.valueAsNumber)
                        }
                      />
                    </label>
                    <ActionButton
                      size="sm"
                      variant="ghost"
                      iconOnly
                      aria-label={c.undoBrush}
                      disabled={!brushCount || exporting}
                      onClick={() => {
                        undoStroke();
                        setPreview("result");
                      }}
                    >
                      <Undo2 size={16} aria-hidden="true" />
                    </ActionButton>
                  </div>
                  <BackgroundPicker
                    compact
                    value={background}
                    color={customColor}
                    labels={c}
                    disabled={exporting}
                    onChange={(mode) => {
                      setBackground(mode);
                      setPreview("result");
                    }}
                    onColorChange={(color) => {
                      setCustomColor(color);
                      setPreview("result");
                    }}
                  />
                  <ActionButton
                    size="sm"
                    variant="primary"
                    className={styles.download}
                    aria-label={c.download}
                    loading={exporting}
                    onClick={() => void download()}
                  >
                    <Download size={16} aria-hidden="true" />
                    <span>{c.download}</span>
                  </ActionButton>
                </div>
              )}
            </section>
          )}
        </div>
        {error && <Alert variant="error">{error}</Alert>}
      </div>
    </div>
  );
}
