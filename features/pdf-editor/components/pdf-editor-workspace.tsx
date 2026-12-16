"use client";

import { useShortcutModifier } from "@/hooks/use-shortcut-modifier";
import { formatMessage } from "@/lib/i18n/format-message";
import { TextField, TextAreaField } from "@/components/ui/text-field";
import { BRAND_COLORS } from "../../../lib/brand-colors.ts";
import { useToolFile } from "@/hooks/use-tool-file";

import { trackToolUsed } from "@/lib/browser/analytics";

import React, {
  useState,
  useRef,
  useEffect,
  useCallback,
  useSyncExternalStore,
} from "react";
import {
  FilePenLine,
  FileText,
  Scaling,
  MoreHorizontal,
  SlidersHorizontal,
  Check,
  Pencil,
  Hand,
  Maximize2,
  Minimize2,
  ScanLine,
  MousePointer,
  Type,
  Square,
  Highlighter,
  Circle,
  PenTool,
  Image as ImageIcon,
  RotateCw,
  Trash2,
  ZoomIn,
  ZoomOut,
  Undo2,
  Redo2,
  Download,
  RotateCcw,
  ChevronLeft,
  ChevronRight,
  Eraser,
  EyeOff,
  ArrowUpRight,
  Minus,
  X,
} from "lucide-react";
import type { PDFDocumentProxy, RenderTask } from "pdfjs-dist";
import { Checkbox } from "@/components/ui/checkbox";
import { DropArea } from "@/components/ui/drop-area";
import { CustomSelect } from "@/components/ui/custom-select";
import { ActionButton } from "@/components/ui/action-button";
import { ToolHeader } from "@/components/cummon/tool-header";
import { Snackbar } from "@/components/ui/snackbar";
import { useSnackbar } from "@/hooks/use-snackbar";
import { useI18n } from "@/lib/i18n/context";
import { validatePdfFile } from "@/lib/pdf/validate-file";
import { downloadBlob } from "@/lib/browser/download";
import { SignatureModal } from "./signature-modal";
import { AnnotationResizeHandles } from "./annotation-resize-handles";
import {
  getPdfJs,
  exportEditedPdf,
  sanitizeBaseFilename,
  formatFileSize,
  screenToPercent,
  FONT_OPTIONS,
  textFontStyle,
  type PdfFontFamily,
  HIGHLIGHT_COLORS,
  TEXT_COLORS,
  type PdfAnnotation,
  type EditorToolMode,
} from "../lib/pdf-editor";
import styles from "../styles.module.css";

const FONT_SIZES = [
  6, 7, 8, 9, 10, 11, 12, 14, 16, 18, 20, 24, 28, 32, 36, 48, 60, 72, 96, 120, 144,
];
const annotationTools = [
  { value: "hand", icon: Hand, labelKey: "hand", hintKey: "handHint" },
  { value: "select", icon: MousePointer, labelKey: "select", hintKey: "selectHint" },
  { value: "text", icon: Type, labelKey: "text", hintKey: "textHint" },
  { value: "whiteout", icon: Eraser, labelKey: "whiteout", hintKey: "whiteoutHint" },
  { value: "redact", icon: EyeOff, labelKey: "redact", hintKey: "redactHint" },
  {
    value: "highlight",
    icon: Highlighter,
    labelKey: "highlight",
    hintKey: "highlightHint",
  },
  { value: "rectangle", icon: Square, labelKey: "rectangle", hintKey: "rectangleHint" },
  { value: "circle", icon: Circle, labelKey: "circle", hintKey: "circleHint" },
  { value: "arrow", icon: ArrowUpRight, labelKey: "arrow", hintKey: "arrowHint" },
  { value: "line", icon: Minus, labelKey: "line", hintKey: "lineHint" },
] as const;

const MOBILE_QUERY = "(max-width: 960px)";
const subscribeMobile = (notify: () => void) => {
  const media = window.matchMedia(MOBILE_QUERY);
  media.addEventListener("change", notify);
  return () => media.removeEventListener("change", notify);
};
const getMobileSnapshot = () => window.matchMedia(MOBILE_QUERY).matches;
const getServerMobileSnapshot = () => false;

export function PdfEditorWorkspace() {
  const { locale, t } = useI18n();
  const copy = t.pdfEditor;
  const modifier = useShortcutModifier();
  const localizedTools = annotationTools.map(({ value, icon, labelKey, hintKey }) => ({
    value,
    icon,
    label: copy[labelKey],
    hint: copy[hintKey],
  }));
  const annotationNames: Record<string, string> = copy.annotationNames;
  const colors: Record<string, string> = copy.colors;
  const { snackbar, showSnackbar, dismissSnackbar } = useSnackbar();
  const isMobile = useSyncExternalStore(
    subscribeMobile,
    getMobileSnapshot,
    getServerMobileSnapshot
  );
  const [mobilePanel, setMobilePanel] = useState<"tools" | "settings" | "view" | null>(
    null
  );
  const editorRef = useRef<HTMLDivElement>(null);
  const panelTriggerRef = useRef<HTMLButtonElement>(null);
  const [mobileTextDraft, setMobileTextDraft] = useState("");

  // Document state
  const [file, setFile] = useState<File | null>(null);
  const [pdfBytes, setPdfBytes] = useState<Uint8Array | null>(null);
  const [pdfDocProxy, setPdfDocProxy] = useState<PDFDocumentProxy | null>(null);
  const [numPages, setNumPages] = useState<number>(0);
  const [currentPage, setCurrentPage] = useState<number>(0);
  const [scale, setScale] = useState<number>(1);
  const [fitMode, setFitMode] = useState<"page" | "width" | "manual">("width");
  const [expanded, setExpanded] = useState(false);
  const viewportRef = useRef<HTMLDivElement>(null);
  const expandButtonRef = useRef<HTMLButtonElement>(null);
  const [viewportSize, setViewportSize] = useState({ width: 0, height: 0 });
  const panStart = useRef<{ x: number; y: number; left: number; top: number } | null>(
    null
  );
  const [pageRotations, setPageRotations] = useState<Record<number, number>>({});
  const [deletedPages, setDeletedPages] = useState<number[]>([]);

  // Canvas render references
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const overlayRef = useRef<HTMLDivElement | null>(null);
  const renderTaskRef = useRef<RenderTask | null>(null);
  const [stageDimensions, setStageDimensions] = useState<{
    width: number;
    height: number;
  }>({
    width: 0,
    height: 0,
  });

  // Annotations & History
  const [annotations, setAnnotations] = useState<PdfAnnotation[]>([]);
  const [history, setHistory] = useState<PdfAnnotation[][]>([[]]);
  const [historyIndex, setHistoryIndex] = useState<number>(0);

  // Active Tool & Properties
  const [activeTool, setActiveTool] = useState<EditorToolMode>("select");
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [editingTextId, setEditingTextId] = useState<string | null>(null);
  const [textColor, setTextColor] = useState<string>(BRAND_COLORS.ink);
  const [fontSize, setFontSize] = useState<number>(12);
  const [fontFamily, setFontFamily] = useState<PdfFontFamily>("Helvetica");
  const [highlightColor, setHighlightColor] = useState<string>(BRAND_COLORS.lime);
  const [strokeColor, setStrokeColor] = useState<string>(BRAND_COLORS.lilac);
  const [strokeWidth, setStrokeWidth] = useState<number>(2);
  const [watermarkText, setWatermarkText] = useState<string>("");
  const [addPageNumbers, setAddPageNumbers] = useState<boolean>(false);

  // Dragging / Drawing state
  const isDraggingAnnotation = useRef<boolean>(false);
  const dragStartPos = useRef<{ x: number; y: number; annX: number; annY: number }>({
    x: 0,
    y: 0,
    annX: 0,
    annY: 0,
  });

  const isDrawingBox = useRef<boolean>(false);
  const drawStartCoords = useRef<{ x: number; y: number }>({ x: 0, y: 0 });
  const [tempBox, setTempBox] = useState<{
    xPct: number;
    yPct: number;
    widthPct: number;
    heightPct: number;
  } | null>(null);

  // Modal & File Inputs
  const [isSignatureModalOpen, setIsSignatureModalOpen] = useState<boolean>(false);
  const [isExporting, setIsExporting] = useState<boolean>(false);
  const textMeasureRef = useRef<CanvasRenderingContext2D | null>(null);
  const imageInputRef = useRef<HTMLInputElement | null>(null);

  // Push new state to undo/redo history
  const pushToHistory = useCallback(
    (newAnnotations: PdfAnnotation[]) => {
      setAnnotations(newAnnotations);
      setHistory((prev) => {
        const sliced = prev.slice(0, historyIndex + 1);
        return [...sliced, newAnnotations];
      });
      setHistoryIndex((prev) => prev + 1);
    },
    [historyIndex]
  );

  const handleUndo = useCallback(() => {
    if (historyIndex > 0) {
      const nextIdx = historyIndex - 1;
      setHistoryIndex(nextIdx);
      setAnnotations(history[nextIdx]);
      setSelectedId(null);
    }
  }, [historyIndex, history]);

  const handleRedo = useCallback(() => {
    if (historyIndex < history.length - 1) {
      const nextIdx = historyIndex + 1;
      setHistoryIndex(nextIdx);
      setAnnotations(history[nextIdx]);
      setSelectedId(null);
    }
  }, [historyIndex, history]);

  // Load PDF file
  const handleFiles = async (files: File[]) => {
    if (!files.length) return;
    const selectedFile = files[0];
    const validation = validatePdfFile(selectedFile);
    if (!validation.valid) {
      showSnackbar((locale === "en" && validation.error) || copy.invalid, "error");
      return;
    }

    try {
      const buffer = await selectedFile.arrayBuffer();
      const bytes = new Uint8Array(buffer);
      const pdfjs = await getPdfJs();
      const loadingTask = pdfjs.getDocument({ data: bytes.slice() });
      const doc = await loadingTask.promise;

      setFile(selectedFile);
      setPdfBytes(bytes);
      setPdfDocProxy(doc);
      setNumPages(doc.numPages);
      setCurrentPage(0);
      setFitMode(window.matchMedia(MOBILE_QUERY).matches ? "width" : "page");
      setPageRotations({});
      setDeletedPages([]);
      setAnnotations([]);
      setHistory([[]]);
      setHistoryIndex(0);
      setSelectedId(null);
      setMobilePanel(null);
      setExpanded(true);
      setActiveTool(window.matchMedia(MOBILE_QUERY).matches ? "hand" : "select");
      showSnackbar(
        copy.loaded
          .replace("{count}", String(doc.numPages))
          .replace("{name}", () => selectedFile.name),
        "success"
      );
    } catch {
      showSnackbar(copy.openFailed, "error");
    }
  };

  useEffect(() => {
    const viewport = viewportRef.current;
    if (!viewport) return;
    viewport.focus({ preventScroll: true });
    const observer = new ResizeObserver(() => {
      const { clientWidth: width, clientHeight: height } = viewport;
      setViewportSize((current) =>
        current.width === width && current.height === height ? current : { width, height }
      );
    });
    observer.observe(viewport);
    return () => observer.disconnect();
  }, [file]);

  useEffect(() => {
    if (!expanded) return;
    const workspace = editorRef.current?.parentElement;
    const main = workspace?.closest("main");
    const background = [
      ...Array.from(workspace?.children ?? []).filter((element) =>
        element.matches(".workspace-heading")
      ),
      ...Array.from(main?.children ?? []).filter((element) => element !== workspace),
      ...Array.from(main?.parentElement?.children ?? []).filter((element) =>
        element.matches("header, footer, nav, a[href='#main']")
      ),
    ].filter(
      (element): element is HTMLElement =>
        element instanceof HTMLElement && !element.inert
    );
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    for (const element of background) element.inert = true;
    return () => {
      document.body.style.overflow = previousOverflow;
      for (const element of background) element.inert = false;
    };
  }, [expanded]);

  useEffect(() => {
    if (!expanded) return;
    const exit = (event: KeyboardEvent) => {
      if (event.key === "Escape" && !event.defaultPrevented) {
        if (isSignatureModalOpen) return;
        if (mobilePanel) {
          setMobilePanel(null);
          panelTriggerRef.current?.focus();
          return;
        }
        if (editingTextId) {
          if (isMobile) pushToHistory(annotations);
          setEditingTextId(null);
          return;
        }
        setExpanded(false);
        expandButtonRef.current?.focus();
      }
    };
    window.addEventListener("keydown", exit);
    return () => {
      window.removeEventListener("keydown", exit);
    };
  }, [
    expanded,
    mobilePanel,
    editingTextId,
    isSignatureModalOpen,
    isMobile,
    pushToHistory,
    annotations,
  ]);

  useEffect(() => {
    if (!expanded || !isMobile) return;
    const visualViewport = window.visualViewport;
    const editor = editorRef.current;
    if (!visualViewport || !editor) return;
    const update = () => {
      editor.style.setProperty("--editor-height", `${visualViewport.height}px`);
      editor.style.setProperty("--editor-top", `${visualViewport.offsetTop}px`);
    };
    update();
    visualViewport.addEventListener("resize", update);
    visualViewport.addEventListener("scroll", update);
    return () => {
      visualViewport.removeEventListener("resize", update);
      visualViewport.removeEventListener("scroll", update);
      editor.style.removeProperty("--editor-height");
      editor.style.removeProperty("--editor-top");
    };
  }, [expanded, isMobile]);

  useEffect(() => {
    if (!isMobile || mobilePanel !== "settings" || !selectedId) return;
    const viewport = viewportRef.current;
    const editor = editorRef.current;
    const panel = document.getElementById("pdf-editor-settings");
    const element = overlayRef.current?.querySelector<HTMLElement>(
      '[data-annotation-selected="true"]'
    );
    if (!viewport || !editor || !panel || !element) return;
    const viewportRect = viewport.getBoundingClientRect();
    const visibleBottom = Math.min(
      viewportRect.bottom,
      panel.getBoundingClientRect().top - 12
    );
    const overlap = Math.max(0, viewportRect.bottom - visibleBottom);
    editor.style.setProperty("--mobile-panel-overlap", `${overlap}px`);
    const elementRect = element.getBoundingClientRect();
    if (elementRect.bottom > visibleBottom || elementRect.top < viewportRect.top) {
      viewport.scrollTop +=
        elementRect.top -
        viewportRect.top -
        Math.max(12, (visibleBottom - viewportRect.top - elementRect.height) / 2);
    }
    return () => {
      editor.style.removeProperty("--mobile-panel-overlap");
    };
  }, [isMobile, mobilePanel, selectedId]);

  useEffect(() => {
    if (!isMobile || mobilePanel !== "view") return;
    const outside = (event: Event) => {
      if (
        !(event.target instanceof Element) ||
        event.target.closest("[data-pdf-view-control]")
      )
        return;
      setMobilePanel(null);
    };
    const onKey = (event: KeyboardEvent) => {
      if (event.key !== "Escape") return;
      event.preventDefault();
      event.stopPropagation();
      setMobilePanel(null);
      panelTriggerRef.current?.focus();
    };
    document.addEventListener("pointerdown", outside);
    document.addEventListener("focusin", outside);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("pointerdown", outside);
      document.removeEventListener("focusin", outside);
      document.removeEventListener("keydown", onKey);
    };
  }, [isMobile, mobilePanel]);

  const fittingWidth = viewportSize.width;
  const fittingHeight = expanded && fitMode === "page" ? viewportSize.height : 0;
  const manualScale = fitMode === "manual" ? scale : undefined;

  useEffect(() => {
    let cancelled = false;
    let task: RenderTask | null = null;
    async function renderPage() {
      if (!pdfDocProxy || !canvasRef.current || !fittingWidth) return;
      try {
        const page = await pdfDocProxy.getPage(currentPage + 1);
        if (cancelled) return;
        const rotation = (page.rotate + (pageRotations[currentPage] || 0)) % 360;
        const base = page.getViewport({ scale: 1, rotation });
        const widthScale = (fittingWidth - 32) / base.width;
        const fitScale = fittingHeight
          ? Math.min(widthScale, (fittingHeight - 32) / base.height)
          : widthScale;
        const nextScale = manualScale ?? Math.min(2.5, Math.max(0.1, fitScale));
        const viewport = page.getViewport({ scale: nextScale, rotation });
        if (manualScale === undefined) setScale(nextScale);
        await renderTaskRef.current?.promise.catch(() => {});
        if (cancelled) return;
        const canvas = canvasRef.current;
        if (!canvas) return;
        const context = canvas.getContext("2d");
        if (!context) return;
        const dpr = Math.min(window.devicePixelRatio || 1, 2);
        canvas.width = Math.floor(viewport.width * dpr);
        canvas.height = Math.floor(viewport.height * dpr);
        canvas.style.width = `${Math.floor(viewport.width)}px`;
        canvas.style.height = `${Math.floor(viewport.height)}px`;
        setStageDimensions({
          width: Math.floor(viewport.width),
          height: Math.floor(viewport.height),
        });
        task = page.render({
          canvas,
          canvasContext: context,
          viewport,
          transform: [dpr, 0, 0, dpr, 0, 0],
        });
        renderTaskRef.current = task;
        await task.promise;
      } catch (error) {
        if (
          !cancelled &&
          !(error instanceof Error && error.name === "RenderingCancelledException")
        ) {
          showSnackbar(copy.renderFailed, "error");
        }
      }
    }
    void renderPage();
    return () => {
      cancelled = true;
      task?.cancel();
    };
  }, [
    pdfDocProxy,
    currentPage,
    manualScale,
    fittingWidth,
    fittingHeight,
    pageRotations,
    copy.renderFailed,
    showSnackbar,
  ]);

  // Keyboard shortcuts (Undo, Redo, Delete)
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      // Don't intercept when user is typing in an active text area or input
      const target = e.target as HTMLElement;
      if (
        target.tagName === "INPUT" ||
        target.tagName === "TEXTAREA" ||
        target.isContentEditable
      ) {
        return;
      }

      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "z") {
        e.preventDefault();
        if (e.shiftKey) {
          handleRedo();
        } else {
          handleUndo();
        }
      } else if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "y") {
        e.preventDefault();
        handleRedo();
      } else if ((e.key === "Delete" || e.key === "Backspace") && selectedId) {
        e.preventDefault();
        const updated = annotations.filter((a) => a.id !== selectedId);
        pushToHistory(updated);
        setSelectedId(null);
      }
    };

    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [handleUndo, handleRedo, selectedId, annotations, pushToHistory]);

  // Handle page rotation (+90 degrees clockwise)
  const handleRotatePage = () => {
    setPageRotations((prev) => ({
      ...prev,
      [currentPage]: ((prev[currentPage] || 0) + 90) % 360,
    }));
    showSnackbar(copy.rotated.replace("{page}", String(currentPage + 1)), "info");
  };

  // Handle page deletion
  const handleDeletePage = () => {
    const undeleted = Array.from({ length: numPages }, (_, i) => i).filter(
      (idx) => !deletedPages.includes(idx)
    );

    if (undeleted.length <= 1) {
      showSnackbar(copy.keepPage, "error");
      return;
    }

    const nextDeleted = [...deletedPages, currentPage];
    setDeletedPages(nextDeleted);

    // Filter annotations on deleted page
    const nextAnns = annotations.filter((ann) => ann.pageIndex !== currentPage);
    pushToHistory(nextAnns);

    // Move to next available page
    const remaining = undeleted.filter((idx) => idx !== currentPage);
    const nextCurrent =
      remaining.find((idx) => idx > currentPage) ?? remaining[remaining.length - 1];
    setCurrentPage(nextCurrent);
    showSnackbar(copy.deleted.replace("{page}", String(currentPage + 1)), "info");
  };

  // Annotation deletion
  const handleDeleteAnnotation = (id: string, e?: React.MouseEvent) => {
    e?.stopPropagation();
    const updated = annotations.filter((a) => a.id !== id);
    pushToHistory(updated);
    if (selectedId === id) setSelectedId(null);
    if (editingTextId === id) setEditingTextId(null);
  };

  // Add signature
  const handleSaveSignature = (dataUrl: string) => {
    const newAnn: PdfAnnotation = {
      id: `ann-${Date.now()}`,
      pageIndex: currentPage,
      type: "draw",
      xPct: 35,
      yPct: 70,
      widthPct: 30,
      heightPct: 15,
      imageDataUrl: dataUrl,
    };
    pushToHistory([...annotations, newAnn]);
    setSelectedId(newAnn.id);
    setActiveTool("select");
    showSnackbar(copy.signatureAdded, "success");
  };

  // Add image stamp
  const handleImageUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = () => {
      const dataUrl = reader.result as string;
      const newAnn: PdfAnnotation = {
        id: `ann-${Date.now()}`,
        pageIndex: currentPage,
        type: "image",
        xPct: 35,
        yPct: 40,
        widthPct: 30,
        heightPct: 20,
        imageDataUrl: dataUrl,
      };
      pushToHistory([...annotations, newAnn]);
      setSelectedId(newAnn.id);
      setActiveTool("select");
      showSnackbar(copy.imageAdded, "success");
    };
    reader.readAsDataURL(file);
    e.target.value = "";
  };

  function fitTextBox(annotation: PdfAnnotation): PdfAnnotation {
    if (annotation.type !== "text" || !stageDimensions.width || !stageDimensions.height)
      return annotation;
    const context =
      textMeasureRef.current ?? document.createElement("canvas").getContext("2d");
    if (!context) return annotation;
    textMeasureRef.current = context;
    const size = annotation.fontSize || 12;
    const font = textFontStyle(annotation.fontFamily);
    context.font = `${font.fontStyle} ${font.fontWeight} ${size}px ${font.fontFamily}`;
    const lines = (annotation.text || copy.clickEdit).split("\n");
    const width =
      lines.reduce(
        (longest, line) => Math.max(longest, context.measureText(line).width),
        64
      ) + 4;
    const xPct = Math.min(
      annotation.xPct,
      Math.max(0, 100 - ((68 * scale) / stageDimensions.width) * 100)
    );
    const yPct = Math.min(
      annotation.yPct,
      Math.max(0, 100 - (((size * 1.25 + 4) * scale) / stageDimensions.height) * 100)
    );
    const height = lines.length * size * 1.25 + 4;
    return {
      ...annotation,
      xPct,
      yPct,
      widthPct: Math.min(100 - xPct, ((width * scale) / stageDimensions.width) * 100),
      heightPct: Math.min(100 - yPct, ((height * scale) / stageDimensions.height) * 100),
    };
  }

  // Overlay pointer events for creating or dragging annotations
  const handleOverlayPointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!overlayRef.current) return;
    const rect = overlayRef.current.getBoundingClientRect();
    const x = e.clientX - rect.left;
    const y = e.clientY - rect.top;

    if (activeTool === "hand") return;

    if (activeTool === "select") {
      // Clicked blank space deselects
      if (isMobile && editingTextId) pushToHistory(annotations);
      setMobilePanel(null);
      setSelectedId(null);
      setEditingTextId(null);
      return;
    }

    if (activeTool === "text") {
      e.preventDefault();
      const pct = screenToPercent(
        x,
        y,
        180,
        40,
        stageDimensions.width,
        stageDimensions.height
      );
      const newAnn = fitTextBox({
        id: `ann-${Date.now()}`,
        pageIndex: currentPage,
        type: "text",
        xPct: pct.xPct,
        yPct: pct.yPct,
        widthPct: pct.widthPct,
        heightPct: pct.heightPct,
        text: "",
        fontSize,
        fontFamily,
        color: textColor,
      });
      pushToHistory([...annotations, newAnn]);
      setSelectedId(newAnn.id);
      setEditingTextId(newAnn.id);
      setMobileTextDraft("");
      setMobilePanel(null);
      setActiveTool("select");
      return;
    }

    // Shapes & boxes (whiteout, highlight, rectangle, circle)
    isDrawingBox.current = true;
    drawStartCoords.current = { x, y };
    const pct = screenToPercent(
      x,
      y,
      0,
      0,
      stageDimensions.width,
      stageDimensions.height
    );
    setTempBox(pct);
    overlayRef.current.setPointerCapture(e.pointerId);
  };

  const handleOverlayPointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!isDrawingBox.current || !overlayRef.current) return;
    const rect = overlayRef.current.getBoundingClientRect();
    const currentX = e.clientX - rect.left;
    const currentY = e.clientY - rect.top;

    const startX = drawStartCoords.current.x;
    const startY = drawStartCoords.current.y;

    const boxX = Math.min(startX, currentX);
    const boxY = Math.min(startY, currentY);
    const boxW = Math.max(15, Math.abs(currentX - startX));
    const boxH = Math.max(10, Math.abs(currentY - startY));

    const pct = screenToPercent(
      boxX,
      boxY,
      boxW,
      boxH,
      stageDimensions.width,
      stageDimensions.height
    );
    setTempBox(pct);
  };

  const handleOverlayPointerUp = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!isDrawingBox.current) return;
    isDrawingBox.current = false;
    if (overlayRef.current && overlayRef.current.hasPointerCapture(e.pointerId)) {
      overlayRef.current.releasePointerCapture(e.pointerId);
    }

    if (tempBox && tempBox.widthPct > 1 && tempBox.heightPct > 1) {
      let newAnn: PdfAnnotation | null = null;
      const baseId = `ann-${Date.now()}`;

      switch (activeTool) {
        case "whiteout":
          newAnn = {
            id: baseId,
            pageIndex: currentPage,
            type: "whiteout",
            ...tempBox,
          };
          break;
        case "redact":
          newAnn = {
            id: baseId,
            pageIndex: currentPage,
            type: "redact",
            ...tempBox,
          };
          break;
        case "arrow":
          newAnn = {
            id: baseId,
            pageIndex: currentPage,
            type: "arrow",
            strokeColor,
            strokeWidth,
            ...tempBox,
          };
          break;
        case "line":
          newAnn = {
            id: baseId,
            pageIndex: currentPage,
            type: "line",
            strokeColor,
            strokeWidth,
            ...tempBox,
          };
          break;
        case "highlight":
          newAnn = {
            id: baseId,
            pageIndex: currentPage,
            type: "highlight",
            color: highlightColor,
            opacity: 0.35,
            ...tempBox,
          };
          break;
        case "rectangle":
          newAnn = {
            id: baseId,
            pageIndex: currentPage,
            type: "rectangle",
            strokeColor,
            strokeWidth,
            fillColor: "transparent",
            ...tempBox,
          };
          break;
        case "circle":
          newAnn = {
            id: baseId,
            pageIndex: currentPage,
            type: "circle",
            strokeColor,
            strokeWidth,
            fillColor: "transparent",
            ...tempBox,
          };
          break;
      }

      if (newAnn) {
        pushToHistory([...annotations, newAnn]);
        setSelectedId(newAnn.id);
        setActiveTool("select");
      }
    }
    setTempBox(null);
  };

  // Dragging existing annotation
  const startDragAnnotation = (e: React.PointerEvent, ann: PdfAnnotation) => {
    e.stopPropagation();
    setMobilePanel(null);
    setSelectedId(ann.id);
    if (activeTool !== "select") return;

    isDraggingAnnotation.current = true;
    dragStartPos.current = {
      x: e.clientX,
      y: e.clientY,
      annX: ann.xPct,
      annY: ann.yPct,
    };
    (e.target as HTMLElement).setPointerCapture(e.pointerId);
  };

  const dragAnnotation = (e: React.PointerEvent, ann: PdfAnnotation) => {
    if (!isDraggingAnnotation.current || selectedId !== ann.id) return;
    e.stopPropagation();

    const dxPx = e.clientX - dragStartPos.current.x;
    const dyPx = e.clientY - dragStartPos.current.y;

    const dxPct = (dxPx / stageDimensions.width) * 100;
    const dyPct = (dyPx / stageDimensions.height) * 100;

    const newX = Math.max(
      0,
      Math.min(100 - ann.widthPct, dragStartPos.current.annX + dxPct)
    );
    const newY = Math.max(
      0,
      Math.min(100 - ann.heightPct, dragStartPos.current.annY + dyPct)
    );

    setAnnotations((prev) =>
      prev.map((a) => (a.id === ann.id ? { ...a, xPct: newX, yPct: newY } : a))
    );
  };

  const stopDragAnnotation = (e: React.PointerEvent) => {
    if (!isDraggingAnnotation.current) return;
    isDraggingAnnotation.current = false;
    try {
      (e.target as HTMLElement).releasePointerCapture(e.pointerId);
    } catch {
      // Ignored
    }
    // Record moved state in history
    setHistory((prev) => [...prev.slice(0, historyIndex + 1), annotations]);
    setHistoryIndex((prev) => prev + 1);
  };

  // Export PDF
  const handleExport = async () => {
    if (!pdfBytes || !file) return;
    setIsExporting(true);

    try {
      const exportedBytes = await exportEditedPdf(pdfBytes, {
        annotations,
        pageRotations,
        deletedPages,
        watermarkText,
        addPageNumbers,
      });

      const baseName = sanitizeBaseFilename(file.name);
      const filename = `${baseName}-edited.pdf`;
      const blob = new Blob([new Uint8Array(exportedBytes)], { type: "application/pdf" });

      downloadBlob(blob, filename);
      trackToolUsed("pdf-editor");
      showSnackbar(
        copy.saved
          .replace("{size}", formatFileSize(exportedBytes.length))
          .replace("{name}", () => filename),
        "success"
      );
    } catch {
      showSnackbar(copy.exportFailed, "error");
    } finally {
      setIsExporting(false);
    }
  };

  // Reset document
  const handleReset = () => {
    setExpanded(false);
    setFitMode("width");
    setMobilePanel(null);
    setFile(null);
    setPdfBytes(null);
    setPdfDocProxy(null);
    setNumPages(0);
    setCurrentPage(0);
    setAnnotations([]);
    setHistory([[]]);
    setHistoryIndex(0);
    setSelectedId(null);
    setEditingTextId(null);
  };

  // Selected annotation helper
  const selectedAnnotation = annotations.find((a) => a.id === selectedId);

  // Update selected annotation properties
  const updateSelectedProperty = (patch: Partial<PdfAnnotation>) => {
    if (!selectedId) return;
    const updated = annotations.map((a) =>
      a.id === selectedId ? fitTextBox({ ...a, ...patch }) : a
    );
    pushToHistory(updated);
  };

  const hasToolSettings = ["text", "highlight", "rectangle", "circle"].includes(
    selectedAnnotation?.type || activeTool
  );
  const editingAnnotation = annotations.find((ann) => ann.id === editingTextId);
  const chooseTool = (value: EditorToolMode) => {
    setActiveTool(value);
    setSelectedId(null);
    setEditingTextId(null);
    setMobilePanel(null);
  };
  const finishMobileText = () => {
    pushToHistory(annotations);
    setEditingTextId(null);
  };
  useToolFile("pdf-editor", (source) => void handleFiles([source]));

  const availablePages = Array.from({ length: numPages }, (_, index) => index).filter(
    (index) => !deletedPages.includes(index)
  );
  const visiblePageIndex = availablePages.indexOf(currentPage);
  const visiblePagesCount = availablePages.length;

  return (
    <div
      className={`workspace-page page-width ${styles.toolkit}`}
      data-empty={!file || undefined}
    >
      <Snackbar
        snackbar={snackbar}
        onDismiss={dismissSnackbar}
        className={isMobile && expanded ? styles.mobileSnackbar : undefined}
      />
      <ToolHeader
        toolSlug="pdf-editor"
        title="PDF Editor"
        icon={<FilePenLine size={24} />}
      />

      {!file ? (
        <div className={styles.dropStage}>
          <DropArea
            variant="stacked"
            iconTone="orange"
            className={styles.geoDropArea}
            accept=".pdf,application/pdf"
            label={copy.addFile}
            title={copy.dropTitle}
            description={copy.dropDescription}
            hint={copy.dropLimit}
            buttonLabel={copy.choose}
            onFiles={handleFiles}
          />
        </div>
      ) : (
        <div
          ref={editorRef}
          data-editing-text={(isMobile && !!editingAnnotation) || undefined}
          className={`${styles.editorLayout} ${expanded ? styles.expanded : ""}`}
          aria-label={copy.editor}
        >
          <div className={styles.canvasHeader}>
            <div className={styles.fileMeta}>
              <span className={styles.fileName} title={file.name}>
                {file.name}
              </span>
              <span className={styles.fileBadge}>{formatFileSize(file.size)}</span>
              <span className={styles.fileBadge}>
                {copy.pageIndicator
                  .replace("{page}", String(visiblePageIndex + 1))
                  .replace("{total}", String(visiblePagesCount))}
              </span>
            </div>

            <div className={styles.mobileHeaderActions} data-pdf-view-control>
              <ActionButton
                iconOnly
                variant="ghost"
                aria-label={copy.undoLabel}
                disabled={historyIndex <= 0}
                onClick={handleUndo}
              >
                <Undo2 size={18} />
              </ActionButton>
              <ActionButton
                iconOnly
                variant="ghost"
                aria-label={copy.viewHistoryLabel}
                aria-expanded={mobilePanel === "view"}
                aria-controls="pdf-editor-view"
                active={mobilePanel === "view"}
                onClick={(event) => {
                  panelTriggerRef.current = event.currentTarget;
                  setMobilePanel((panel) => (panel === "view" ? null : "view"));
                }}
              >
                <SlidersHorizontal size={18} />
              </ActionButton>
            </div>
            <div
              id="pdf-editor-view"
              className={styles.canvasActions}
              data-open={mobilePanel === "view" || undefined}
              data-pdf-view-control
            >
              <div className={styles.mobileViewHeader}>
                <span>{copy.viewHistory}</span>
                <ActionButton
                  iconOnly
                  size="sm"
                  variant="ghost"
                  aria-label={copy.closeView}
                  onClick={() => {
                    setMobilePanel(null);
                    panelTriggerRef.current?.focus();
                  }}
                >
                  <X size={18} />
                </ActionButton>
              </div>
              <div className={styles.historyGroup}>
                <button
                  type="button"
                  className={styles.iconBtn}
                  onClick={handleUndo}
                  disabled={historyIndex <= 0}
                  title={formatMessage(copy.undoShortcut, { shortcut: `${modifier}+Z` })}
                  aria-label={copy.undoLabel}
                >
                  <Undo2 size={15} />
                </button>
                <button
                  type="button"
                  className={styles.iconBtn}
                  onClick={handleRedo}
                  disabled={historyIndex >= history.length - 1}
                  title={formatMessage(copy.redoShortcut, {
                    shortcut: modifier === "⌘" ? "⌘+Shift+Z" : "Ctrl+Y",
                  })}
                  aria-label={copy.redoLabel}
                >
                  <Redo2 size={15} />
                  <span className={styles.mobileControlLabel}>{copy.redo}</span>
                </button>
              </div>

              <div className={styles.zoomGroup}>
                <button
                  type="button"
                  className={styles.iconBtn}
                  onClick={() => {
                    setFitMode("manual");
                    setScale((s) => Math.max(0.25, s - 0.25));
                  }}
                  title={copy.zoomOut}
                  aria-label={copy.zoomOutLabel}
                >
                  <ZoomOut size={15} />
                </button>
                <span className={styles.zoomIndicator}>{Math.round(scale * 100)}%</span>
                <button
                  type="button"
                  className={styles.iconBtn}
                  onClick={() => {
                    setFitMode("manual");
                    setScale((s) => Math.min(2.5, s + 0.25));
                  }}
                  title={copy.zoomIn}
                  aria-label={copy.zoomInLabel}
                >
                  <ZoomIn size={15} />
                </button>
              </div>

              <ActionButton
                size="sm"
                className={styles.fitWidthAction}
                aria-label={copy.fitWidth}
                onClick={() => setFitMode("width")}
                active={fitMode === "width"}
              >
                <ScanLine size={15} aria-hidden="true" />
                <span className={styles.fitWidthLabel}>{copy.fitWidth}</span>
              </ActionButton>
              {expanded && (
                <ActionButton
                  size="sm"
                  iconOnly={isMobile}
                  aria-label={copy.fitPage}
                  active={fitMode === "page"}
                  onClick={() => setFitMode("page")}
                >
                  <Scaling size={15} aria-hidden="true" />
                  {!isMobile && copy.fitPage}
                </ActionButton>
              )}
              <button
                ref={expandButtonRef}
                type="button"
                className={styles.iconBtn}
                aria-label={expanded ? copy.collapse : copy.expand}
                title={expanded ? copy.collapseShortcut : copy.expand}
                aria-pressed={expanded}
                onClick={() => {
                  setMobilePanel(null);
                  setExpanded((value) => !value);
                }}
              >
                {expanded ? <Minimize2 size={16} /> : <Maximize2 size={16} />}
                <span className={styles.mobileControlLabel}>
                  {expanded ? copy.exitFull : copy.full}
                </span>
              </button>
            </div>
            {/* Mobile Export button (visible only on <= 960px) */}
            <div className={styles.headerExport}>
              <ActionButton
                variant="primary"
                loading={isExporting}
                onClick={handleExport}
              >
                <Download size={14} />
                {copy.export}
              </ActionButton>
            </div>
          </div>

          {expanded && !isMobile && (
            <nav className={styles.pagesPanel} aria-label={copy.pagesPanel}>
              <h2>{copy.pagesPanel}</h2>
              <ol className={styles.pageList}>
                {availablePages.map((page, index) => (
                  <li key={page}>
                    <button
                      type="button"
                      aria-label={copy.jumpToPage.replace("{page}", String(index + 1))}
                      aria-current={page === currentPage ? "page" : undefined}
                      onClick={() => {
                        setCurrentPage(page);
                        setSelectedId(null);
                        setEditingTextId(null);
                        viewportRef.current?.scrollTo(0, 0);
                      }}
                    >
                      <FileText size={17} aria-hidden="true" />
                      <span>{index + 1}</span>
                    </button>
                  </li>
                ))}
              </ol>
            </nav>
          )}

          <div className={styles.canvasColumn}>
            {/* Interactive Viewport */}
            <div
              ref={viewportRef}
              className={`${styles.viewport} ${activeTool === "hand" ? styles.panViewport : ""}`}
              tabIndex={0}
              role="region"
              aria-label={copy.canvas}
              onPointerDownCapture={(event) => {
                if (mobilePanel === "view") setMobilePanel(null);
                if (activeTool !== "hand" || event.button !== 0) return;
                event.preventDefault();
                event.stopPropagation();
                const viewport = event.currentTarget;
                panStart.current = {
                  x: event.clientX,
                  y: event.clientY,
                  left: viewport.scrollLeft,
                  top: viewport.scrollTop,
                };
                viewport.setPointerCapture(event.pointerId);
              }}
              onPointerMove={(event) => {
                const start = panStart.current;
                if (!start) return;
                event.currentTarget.scrollLeft = start.left - (event.clientX - start.x);
                event.currentTarget.scrollTop = start.top - (event.clientY - start.y);
              }}
              onPointerUp={(event) => {
                panStart.current = null;
                if (event.currentTarget.hasPointerCapture(event.pointerId))
                  event.currentTarget.releasePointerCapture(event.pointerId);
              }}
              onPointerCancel={() => {
                panStart.current = null;
              }}
            >
              <div
                className={styles.pageStage}
                style={{
                  width: stageDimensions.width ? `${stageDimensions.width}px` : "auto",
                  height: stageDimensions.height ? `${stageDimensions.height}px` : "auto",
                }}
              >
                {/* PDF.js canvas */}
                <canvas ref={canvasRef} className={styles.pdfCanvas} />

                {/* Interactive Annotations Overlay */}
                <div
                  ref={overlayRef}
                  className={styles.annotationOverlay}
                  style={{
                    touchAction: [
                      "whiteout",
                      "highlight",
                      "rectangle",
                      "circle",
                    ].includes(activeTool)
                      ? "none"
                      : undefined,
                    cursor:
                      activeTool === "hand"
                        ? "grab"
                        : activeTool === "select"
                          ? "default"
                          : activeTool === "text"
                            ? "text"
                            : "crosshair",
                  }}
                  onPointerDown={handleOverlayPointerDown}
                  onPointerMove={handleOverlayPointerMove}
                  onPointerUp={handleOverlayPointerUp}
                  onPointerCancel={() => {
                    isDrawingBox.current = false;
                    setTempBox(null);
                  }}
                >
                  {/* Temporary preview box while dragging */}
                  {tempBox && (
                    <div
                      className={styles.annotationBox}
                      style={{
                        left: `${tempBox.xPct}%`,
                        top: `${tempBox.yPct}%`,
                        width: `${tempBox.widthPct}%`,
                        height: `${tempBox.heightPct}%`,
                        border: `2px dashed ${BRAND_COLORS.lilac}`,
                        backgroundColor:
                          activeTool === "whiteout"
                            ? BRAND_COLORS.surface
                            : activeTool === "highlight"
                              ? `${highlightColor}55`
                              : "transparent",
                      }}
                    />
                  )}

                  {/* Rendered Annotations for current page */}
                  {annotations
                    .filter((ann) => ann.pageIndex === currentPage)
                    .map((ann) => {
                      const isSelected = selectedId === ann.id;
                      const isEditing = editingTextId === ann.id;

                      return (
                        <div
                          key={ann.id}
                          data-annotation-selected={isSelected || undefined}
                          className={`${styles.annotationBox} ${isSelected ? styles.annotationBoxSelected : ""}`}
                          style={{
                            touchAction: "none",
                            left: `${ann.xPct}%`,
                            top: `${ann.yPct}%`,
                            width: `${ann.widthPct}%`,
                            height: `${ann.heightPct}%`,
                          }}
                          onPointerDown={(e) => startDragAnnotation(e, ann)}
                          onPointerMove={(e) => dragAnnotation(e, ann)}
                          onPointerUp={(e) => stopDragAnnotation(e)}
                          onPointerCancel={(e) => stopDragAnnotation(e)}
                        >
                          {isSelected && (
                            <button
                              type="button"
                              className={styles.deleteBadge}
                              onPointerDown={(e) => e.stopPropagation()}
                              onClick={(e) => handleDeleteAnnotation(ann.id, e)}
                              title={copy.deleteAnnot}
                              aria-label={copy.deleteAnnotLabel}
                            >
                              <X size={12} strokeWidth={3} />
                            </button>
                          )}

                          {isSelected && (
                            <AnnotationResizeHandles
                              annotation={ann}
                              dimensions={stageDimensions}
                              onStart={() => setEditingTextId(null)}
                              onPreview={(resized) =>
                                setAnnotations((prev) =>
                                  prev.map((item) =>
                                    item.id === ann.id ? resized : item
                                  )
                                )
                              }
                              onCommit={(resized) =>
                                pushToHistory(
                                  annotations.map((item) =>
                                    item.id === ann.id ? resized : item
                                  )
                                )
                              }
                            />
                          )}

                          {ann.type === "whiteout" && (
                            <div className={styles.whiteoutAnnotation} />
                          )}

                          {ann.type === "redact" && (
                            <div className={styles.redactAnnotation} />
                          )}

                          {(ann.type === "arrow" || ann.type === "line") && (
                            <svg
                              viewBox="0 0 100 100"
                              preserveAspectRatio="none"
                              style={{ width: "100%", height: "100%", display: "block" }}
                            >
                              <line
                                x1="0"
                                y1="0"
                                x2="100"
                                y2="100"
                                stroke={ann.strokeColor || BRAND_COLORS.lilac}
                                strokeWidth={(ann.strokeWidth || 2) * 1.5}
                                vectorEffect="non-scaling-stroke"
                                strokeLinecap="round"
                              />
                              {ann.type === "arrow" && (
                                <polygon
                                  points="100,100 84,96 96,84"
                                  fill={ann.strokeColor || BRAND_COLORS.lilac}
                                />
                              )}
                            </svg>
                          )}

                          {ann.type === "highlight" && (
                            <div
                              className={styles.highlightAnnotation}
                              style={{
                                backgroundColor: ann.color || BRAND_COLORS.lime,
                                opacity: ann.opacity ?? 0.35,
                              }}
                            />
                          )}

                          {ann.type === "text" && (
                            <>
                              {isEditing && !isMobile ? (
                                <textarea
                                  autoFocus
                                  className={styles.textInputInline}
                                  aria-label={copy.annotationText}
                                  placeholder={copy.clickEdit}
                                  rows={1}
                                  wrap="off"
                                  value={ann.text || ""}
                                  style={{
                                    fontSize: `${(ann.fontSize || 12) * scale}px`,
                                    ...textFontStyle(ann.fontFamily),
                                    color: ann.color || BRAND_COLORS.ink,
                                  }}
                                  onChange={(e) => {
                                    const textVal = e.target.value;
                                    const resized = fitTextBox({ ...ann, text: textVal });
                                    setAnnotations((prev) =>
                                      prev.map((a) => (a.id === ann.id ? resized : a))
                                    );
                                  }}
                                  onBlur={() => {
                                    setEditingTextId(null);
                                    pushToHistory(annotations);
                                  }}
                                  onPointerDown={(e) => e.stopPropagation()}
                                />
                              ) : (
                                <div
                                  className={styles.textAnnotation}
                                  style={{
                                    fontSize: `${(ann.fontSize || 12) * scale}px`,
                                    ...textFontStyle(ann.fontFamily),
                                    color: ann.color || BRAND_COLORS.ink,
                                  }}
                                  onDoubleClick={() => {
                                    setMobileTextDraft(ann.text || "");
                                    setEditingTextId(ann.id);
                                    setMobilePanel(null);
                                  }}
                                >
                                  {ann.text || copy.clickEdit}
                                </div>
                              )}
                            </>
                          )}

                          {ann.type === "rectangle" && (
                            <div
                              className={styles.shapeAnnotation}
                              style={{
                                border: `${ann.strokeWidth || 2}px solid ${ann.strokeColor || BRAND_COLORS.lilac}`,
                                backgroundColor:
                                  ann.fillColor && ann.fillColor !== "transparent"
                                    ? ann.fillColor
                                    : "transparent",
                              }}
                            />
                          )}

                          {ann.type === "circle" && (
                            <div
                              className={styles.shapeAnnotation}
                              style={{
                                borderRadius: "50%",
                                border: `${ann.strokeWidth || 2}px solid ${ann.strokeColor || BRAND_COLORS.lilac}`,
                                backgroundColor:
                                  ann.fillColor && ann.fillColor !== "transparent"
                                    ? ann.fillColor
                                    : "transparent",
                              }}
                            />
                          )}

                          {(ann.type === "draw" || ann.type === "image") &&
                            ann.imageDataUrl && (
                              // eslint-disable-next-line @next/next/no-img-element
                              <img
                                src={ann.imageDataUrl}
                                alt="PDF Annotation"
                                className={styles.imageAnnotation}
                              />
                            )}
                        </div>
                      );
                    })}
                </div>
              </div>
            </div>

            {/* Canvas Footer: Page Navigator, Rotate, Delete Page */}
            <div className={styles.canvasFooter}>
              <div className={styles.pageNavControls}>
                <button
                  type="button"
                  className={styles.iconBtn}
                  onClick={() => {
                    setCurrentPage(availablePages[visiblePageIndex - 1]);
                    setSelectedId(null);
                    setMobilePanel(null);
                  }}
                  disabled={visiblePageIndex <= 0}
                  title={copy.prev}
                  aria-label={copy.prevLabel}
                >
                  <ChevronLeft size={16} />
                </button>
                <span className={styles.pageIndicator}>
                  {copy.pageIndicator
                    .replace("{page}", String(visiblePageIndex + 1))
                    .replace("{total}", String(visiblePagesCount))}
                </span>
                <button
                  type="button"
                  className={styles.iconBtn}
                  onClick={() => {
                    setCurrentPage(availablePages[visiblePageIndex + 1]);
                    setSelectedId(null);
                    setMobilePanel(null);
                  }}
                  disabled={visiblePageIndex >= visiblePagesCount - 1}
                  title={copy.next}
                  aria-label={copy.nextLabel}
                >
                  <ChevronRight size={16} />
                </button>
              </div>

              <div className={styles.pageActionControls}>
                <button
                  type="button"
                  className={styles.actionTextBtn}
                  onClick={handleRotatePage}
                  title={copy.rotateLabel}
                >
                  <RotateCw size={14} />
                  <span>{copy.rotate90}</span>
                </button>
                <button
                  type="button"
                  className={`${styles.actionTextBtn} ${styles.actionTextBtnDanger}`}
                  onClick={handleDeletePage}
                  title={copy.deleteCurrentPage}
                >
                  <Trash2 size={14} />
                  <span>{copy.deletePage}</span>
                </button>
              </div>
            </div>
          </div>

          {/* =============================================================== */}
          {/* RIGHT COLUMN: Sidebar Controls (Desktop) / Action Panel (Mobile) */}
          {/* =============================================================== */}
          <aside className={styles.controlsSidebar} aria-label={copy.controls}>
            {/* Desktop Action Buttons: Export & Reset */}
            <div className={`${styles.sidebarCard} ${styles.sidebarDesktopActions}`}>
              <ActionButton
                variant="primary"
                loading={isExporting}
                onClick={handleExport}
                className={styles.fullWidthAction}
              >
                <Download size={16} />
                {copy.exportPdf}
              </ActionButton>
              <ActionButton
                variant="secondary"
                onClick={handleReset}
                className={styles.fullWidthAction}
              >
                <RotateCcw size={15} />
                {copy.changeFile}
              </ActionButton>
            </div>

            {/* Reuse the desktop tools as the mobile overflow panel. */}
            <div
              id="pdf-editor-tools"
              className={`${styles.sidebarCard} ${styles.mobileToolPanel}`}
              data-open={mobilePanel === "tools" || undefined}
            >
              <div className={styles.mobilePanelHeader}>
                <h3>{copy.allTools}</h3>
                <ActionButton
                  iconOnly
                  size="sm"
                  aria-label={copy.closeTools}
                  onClick={() => {
                    setMobilePanel(null);
                    panelTriggerRef.current?.focus();
                  }}
                >
                  <X size={18} />
                </ActionButton>
              </div>
              <div className={styles.cardHeader}>
                <h3 className={styles.sectionTitle}>{copy.annotationTools}</h3>
              </div>

              <div
                className={styles.toolGrid}
                role="group"
                aria-label={copy.annotationToolsLabel}
              >
                {localizedTools.map(({ value, label, icon: Icon, hint }) => (
                  <ActionButton
                    key={value}
                    size="sm"
                    iconOnly
                    aria-label={label}
                    tooltip={`${label} - ${hint}`}
                    active={activeTool === value}
                    aria-pressed={activeTool === value}
                    className={styles.toolAction}
                    onClick={() => chooseTool(value)}
                  >
                    <Icon size={18} aria-hidden="true" />
                    <span className={styles.mobileToolLabel}>{label}</span>
                  </ActionButton>
                ))}
                <ActionButton
                  size="sm"
                  iconOnly
                  aria-label={copy.sign}
                  tooltip={copy.drawSign}
                  className={styles.toolAction}
                  onClick={() => {
                    setMobilePanel(null);
                    setIsSignatureModalOpen(true);
                  }}
                >
                  <PenTool size={18} aria-hidden="true" />
                  <span className={styles.mobileToolLabel}>{copy.sign}</span>
                </ActionButton>
                <ActionButton
                  size="sm"
                  iconOnly
                  aria-label={copy.image}
                  tooltip={copy.insertImage}
                  className={styles.toolAction}
                  onClick={() => {
                    setMobilePanel(null);
                    imageInputRef.current?.click();
                  }}
                >
                  <ImageIcon size={18} aria-hidden="true" />
                  <span className={styles.mobileToolLabel}>{copy.image}</span>
                </ActionButton>
              </div>
              <p className={styles.toolHint}>
                {localizedTools.find((tool) => tool.value === activeTool)?.hint}
              </p>

              <div className={styles.mobileDocumentActions}>
                <ActionButton
                  onClick={() => {
                    handleRotatePage();
                    setMobilePanel(null);
                  }}
                >
                  <RotateCw size={16} /> {copy.rotatePage}
                </ActionButton>
                <ActionButton
                  variant="danger"
                  onClick={() => {
                    handleDeletePage();
                    setMobilePanel(null);
                  }}
                >
                  <Trash2 size={16} /> {copy.deletePageAction}
                </ActionButton>
                <ActionButton onClick={handleReset}>
                  <RotateCcw size={16} /> {copy.changeFileAction}
                </ActionButton>
              </div>
              <div className={styles.propertyRow}>
                <TextField
                  id="pdf-watermark-input"
                  value={watermarkText}
                  onChange={(e) => setWatermarkText(e.target.value)}
                  placeholder={copy.watermarkExample}
                  className={styles.watermarkInput}
                  label={copy.watermark}
                />
              </div>

              <label className={styles.pageNumCheckbox}>
                <Checkbox
                  checked={addPageNumbers}
                  onChange={(e) => setAddPageNumbers(e.target.checked)}
                />
                <span>{copy.numberPages}</span>
              </label>

              <input
                ref={imageInputRef}
                type="file"
                accept="image/png,image/jpeg,image/webp"
                hidden
                onChange={handleImageUpload}
              />
            </div>

            {/* Contextual Properties (Text, Highlight, Shapes, or Selected Element) */}
            {(activeTool === "text" ||
              activeTool === "highlight" ||
              activeTool === "rectangle" ||
              activeTool === "circle" ||
              activeTool === "arrow" ||
              activeTool === "line" ||
              selectedAnnotation) && (
              <div
                id="pdf-editor-settings"
                className={`${styles.sidebarCard} ${styles.mobileSettingsPanel}`}
                data-open={mobilePanel === "settings" || undefined}
              >
                <div className={styles.mobilePanelHeader}>
                  <h3>
                    {selectedAnnotation
                      ? copy.typeSettings.replace(
                          "{type}",
                          annotationNames[selectedAnnotation.type] ??
                            selectedAnnotation.type
                        )
                      : copy.settingsLabel}
                  </h3>
                  <ActionButton
                    iconOnly
                    size="sm"
                    aria-label={copy.closeSettings}
                    onClick={() => {
                      setMobilePanel(null);
                      panelTriggerRef.current?.focus();
                    }}
                  >
                    <X size={18} />
                  </ActionButton>
                </div>
                {selectedAnnotation ? (
                  <div className={styles.selectedElementBanner}>
                    <span className={styles.selectedElementTitle}>
                      {copy.selected}{" "}
                      {annotationNames[selectedAnnotation.type] ??
                        selectedAnnotation.type}
                    </span>
                    <ActionButton
                      size="sm"
                      variant="danger"
                      onClick={() => handleDeleteAnnotation(selectedAnnotation.id)}
                    >
                      <Trash2 size={12} />
                      {copy.delete}
                    </ActionButton>
                  </div>
                ) : (
                  <div className={styles.cardHeader}>
                    <h3 className={styles.sectionTitle}>{copy.settings}</h3>
                  </div>
                )}

                {/* Text Tool Settings */}
                {(activeTool === "text" || selectedAnnotation?.type === "text") && (
                  <>
                    <div className={styles.propertyRow}>
                      <CustomSelect
                        label={copy.fontFamily}
                        layout="stacked"
                        value={selectedAnnotation?.fontFamily || fontFamily}
                        options={FONT_OPTIONS}
                        onChange={(value) => {
                          const family = value as NonNullable<
                            PdfAnnotation["fontFamily"]
                          >;
                          setFontFamily(family);
                          if (selectedAnnotation)
                            updateSelectedProperty({ fontFamily: family });
                        }}
                      />
                    </div>

                    <div className={styles.propertyRow}>
                      <CustomSelect
                        label={copy.fontSize}
                        layout="stacked"
                        value={String(selectedAnnotation?.fontSize || fontSize)}
                        options={[
                          ...new Set([
                            ...FONT_SIZES,
                            selectedAnnotation?.fontSize || fontSize,
                          ]),
                        ]
                          .sort((a, b) => a - b)
                          .map((size) => ({
                            value: String(size),
                            label: `${Number(size.toFixed(1))} pt`,
                          }))}
                        onChange={(value) => {
                          const size = Number(value);
                          setFontSize(size);
                          if (selectedAnnotation)
                            updateSelectedProperty({ fontSize: size });
                        }}
                      />
                    </div>

                    <div className={styles.propertyRow}>
                      <label className={styles.propertyLabel}>{copy.textColor}</label>
                      <div className={styles.colorPickerGroup}>
                        {TEXT_COLORS.map((c) => (
                          <button
                            key={c.value}
                            type="button"
                            className={`${styles.colorSwatch} ${(selectedAnnotation?.color || textColor) === c.value ? styles.colorSwatchSelected : ""}`}
                            style={{ backgroundColor: c.value }}
                            onClick={() => {
                              setTextColor(c.value);
                              if (selectedAnnotation)
                                updateSelectedProperty({ color: c.value });
                            }}
                            title={colors[c.label]}
                            aria-label={copy.selectTextColor.replace(
                              "{color}",
                              colors[c.label]
                            )}
                          />
                        ))}
                      </div>
                    </div>
                  </>
                )}

                {/* Highlight Tool Settings */}
                {(activeTool === "highlight" ||
                  selectedAnnotation?.type === "highlight") && (
                  <div className={styles.propertyRow}>
                    <label className={styles.propertyLabel}>{copy.highlightColor}</label>
                    <div className={styles.colorPickerGroup}>
                      {HIGHLIGHT_COLORS.map((c) => (
                        <button
                          key={c.value}
                          type="button"
                          className={`${styles.colorSwatch} ${(selectedAnnotation?.color || highlightColor) === c.value ? styles.colorSwatchSelected : ""}`}
                          style={{ backgroundColor: c.value }}
                          onClick={() => {
                            setHighlightColor(c.value);
                            if (selectedAnnotation)
                              updateSelectedProperty({ color: c.value });
                          }}
                          title={colors[c.label]}
                          aria-label={copy.selectHighlight.replace(
                            "{color}",
                            colors[c.label]
                          )}
                        />
                      ))}
                    </div>
                  </div>
                )}

                {/* Shape Tool Settings (Rectangle / Circle / Arrow / Line) */}
                {(activeTool === "rectangle" ||
                  activeTool === "circle" ||
                  activeTool === "arrow" ||
                  activeTool === "line" ||
                  selectedAnnotation?.type === "rectangle" ||
                  selectedAnnotation?.type === "circle" ||
                  selectedAnnotation?.type === "arrow" ||
                  selectedAnnotation?.type === "line") && (
                  <>
                    <div className={styles.propertyRow}>
                      <label className={styles.propertyLabel}>{copy.borderColor}</label>
                      <div className={styles.colorPickerGroup}>
                        {TEXT_COLORS.map((c) => (
                          <button
                            key={c.value}
                            type="button"
                            className={`${styles.colorSwatch} ${(selectedAnnotation?.strokeColor || strokeColor) === c.value ? styles.colorSwatchSelected : ""}`}
                            style={{ backgroundColor: c.value }}
                            onClick={() => {
                              setStrokeColor(c.value);
                              if (selectedAnnotation)
                                updateSelectedProperty({ strokeColor: c.value });
                            }}
                            title={colors[c.label]}
                            aria-label={copy.selectBorderColor.replace(
                              "{color}",
                              colors[c.label]
                            )}
                          />
                        ))}
                      </div>
                    </div>

                    <div className={styles.propertyRow}>
                      <CustomSelect
                        label={copy.thickness}
                        layout="stacked"
                        value={String(selectedAnnotation?.strokeWidth || strokeWidth)}
                        options={[1, 2, 4, 6].map((width) => ({
                          value: String(width),
                          label: `${width} px`,
                        }))}
                        onChange={(value) => {
                          const width = Number(value);
                          setStrokeWidth(width);
                          if (selectedAnnotation)
                            updateSelectedProperty({ strokeWidth: width });
                        }}
                      />
                    </div>
                  </>
                )}
              </div>
            )}

            {isMobile && editingAnnotation?.type === "text" ? (
              <div className={styles.mobileTextEditor}>
                <div className={styles.mobileTextHeader}>
                  <label htmlFor="mobile-annotation-text">{copy.editText}</label>
                  <ActionButton size="sm" variant="primary" onClick={finishMobileText}>
                    <Check size={16} /> {copy.done}
                  </ActionButton>
                </div>
                <TextAreaField
                  id="mobile-annotation-text"
                  aria-label={copy.annotationText}
                  autoFocus
                  rows={2}
                  value={mobileTextDraft}
                  onChange={(event) => {
                    setMobileTextDraft(event.target.value);
                    const updated = fitTextBox({
                      ...editingAnnotation,
                      text: event.target.value,
                    });
                    setAnnotations((prev) =>
                      prev.map((ann) => (ann.id === updated.id ? updated : ann))
                    );
                  }}
                  placeholder={copy.textPlaceholder}
                  standalone
                />
              </div>
            ) : (
              <div className={styles.mobileDock}>
                {(hasToolSettings || selectedAnnotation) && (
                  <div className={styles.mobileContextBar}>
                    <span>
                      {selectedAnnotation
                        ? `${copy.selected} ${annotationNames[selectedAnnotation.type] ?? selectedAnnotation.type}`
                        : copy.activeTool.replace(
                            "{type}",
                            annotationNames[activeTool] ?? activeTool
                          )}
                    </span>
                    {selectedAnnotation?.type === "text" && (
                      <ActionButton
                        size="sm"
                        iconOnly
                        aria-label={copy.editSelected}
                        onClick={() => {
                          setMobileTextDraft(selectedAnnotation.text || "");
                          setEditingTextId(selectedAnnotation.id);
                          setMobilePanel(null);
                        }}
                      >
                        <Pencil size={17} />
                      </ActionButton>
                    )}
                    {hasToolSettings && (
                      <ActionButton
                        size="sm"
                        aria-label={copy.elementSettings}
                        active={mobilePanel === "settings"}
                        aria-expanded={mobilePanel === "settings"}
                        aria-controls="pdf-editor-settings"
                        onClick={(event) => {
                          panelTriggerRef.current = event.currentTarget;
                          setMobilePanel((panel) =>
                            panel === "settings" ? null : "settings"
                          );
                        }}
                      >
                        <SlidersHorizontal size={16} /> {copy.style}
                      </ActionButton>
                    )}
                    {selectedAnnotation && (
                      <ActionButton
                        size="sm"
                        iconOnly
                        variant="danger"
                        aria-label={copy.deleteSelected}
                        onClick={() => {
                          handleDeleteAnnotation(selectedAnnotation.id);
                          setMobilePanel(null);
                        }}
                      >
                        <Trash2 size={17} />
                      </ActionButton>
                    )}
                  </div>
                )}
                <div
                  className={styles.mobilePrimaryTools}
                  role="group"
                  aria-label={copy.quickTools}
                >
                  {localizedTools
                    .filter((tool) => ["hand", "select", "text"].includes(tool.value))
                    .map(({ value, label, icon: Icon }) => (
                      <ActionButton
                        key={value}
                        iconOnly
                        tooltip={false}
                        aria-label={label}
                        active={activeTool === value}
                        aria-pressed={activeTool === value}
                        onClick={() => chooseTool(value)}
                      >
                        <Icon size={21} />
                        <span>{label === copy.hand ? "Move" : label}</span>
                      </ActionButton>
                    ))}
                  <ActionButton
                    iconOnly
                    tooltip={false}
                    aria-label={copy.sign}
                    onClick={() => {
                      setMobilePanel(null);
                      setIsSignatureModalOpen(true);
                    }}
                  >
                    <PenTool size={21} />
                    <span>{copy.sign}</span>
                  </ActionButton>
                  <ActionButton
                    iconOnly
                    tooltip={false}
                    aria-label={copy.moreTools}
                    aria-expanded={mobilePanel === "tools"}
                    aria-controls="pdf-editor-tools"
                    active={mobilePanel === "tools"}
                    onClick={(event) => {
                      panelTriggerRef.current = event.currentTarget;
                      setMobilePanel((panel) => (panel === "tools" ? null : "tools"));
                    }}
                  >
                    <MoreHorizontal size={21} />
                    <span>{copy.more}</span>
                  </ActionButton>
                </div>
                <p className={styles.mobileHint}>
                  {selectedAnnotation
                    ? copy.moveHint
                    : activeTool === "hand"
                      ? copy.panHint
                      : activeTool === "text"
                        ? copy.typeHint
                        : activeTool === "select"
                          ? copy.editHint
                          : copy.drawHint}
                </p>
              </div>
            )}
          </aside>
        </div>
      )}

      {/* Signature Modal */}
      <SignatureModal
        isOpen={isSignatureModalOpen}
        onClose={() => setIsSignatureModalOpen(false)}
        onSave={handleSaveSignature}
      />
    </div>
  );
}
