"use client";

import { BRAND_COLORS } from "../../../lib/brand-colors.ts";
import { useEffect, useRef, useState } from "react";
import {
  AlertTriangle,
  Camera,
  FileLock2,
  Sparkles,
} from "lucide-react";
import { ToolHeader } from "@/components/cummon/tool-header";
import { ActionButton } from "@/components/ui/action-button";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { DropArea } from "@/components/ui/drop-area";
import { Snackbar } from "@/components/ui/snackbar";
import { useSnackbar } from "@/hooks/use-snackbar";
import { trackToolUsed } from "@/lib/browser/analytics";
import { downloadBlob } from "@/lib/browser/download";
import { useI18n } from "@/lib/i18n/context";
import {
  DocumentLoadError,
  createSampleKtpDocument,
  disposeDocumentResources,
  loadDocumentFromFile,
} from "../lib/document-loader";
import {
  exportAllDocumentsAsZip,
  exportDocumentAsFlattenedPdf,
  exportPageAsImageBlob,
} from "../lib/exporter";
import {
  createDefaultWatermarkConfig,
  resolveWatermarkLines,
  sanitizeExportFilename,
} from "../lib/watermark-text";
import {
  type DocumentCategory,
  type ExportFormat,
  type LoadedDocument,
  type RedactionBox,
  type WatermarkConfig,
} from "../types";
import { ConfigPanel } from "./config-panel";
import { PreviewExportPanel } from "./preview-export-panel";
import styles from "../watermark.module.css";

export function WatermarkWorkspace() {
  const { t } = useI18n();
  const copy = t.watermarkKtp;
  const [documents, setDocuments] = useState<LoadedDocument[]>([]);
  const [activeDocId, setActiveDocId] = useState<string | null>(null);
  const [activePageIndex, setActivePageIndex] = useState(0);
  const [uploadCategory] = useState<DocumentCategory>("ktp");
  const [config, setConfig] = useState<WatermarkConfig>(() =>
    createDefaultWatermarkConfig()
  );
  const [redactionMode, setRedactionMode] = useState(false);
  const [redactionColor, setRedactionColor] = useState(BRAND_COLORS.ink);
  const [exportFormat, setExportFormat] = useState<ExportFormat>("jpg");
  const [jpegQuality, setJpegQuality] = useState(0.88);
  const [exportFilename, setExportFilename] = useState("ktp-watermarked");
  const [applyToAllPdfPages, setApplyToAllPdfPages] = useState(true);
  const [selectedPdfPages, setSelectedPdfPages] = useState<number[]>([]);
  const [loadingProgress, setLoadingProgress] = useState<{
    done: number;
    total: number;
  } | null>(null);
  const [isExporting, setIsExporting] = useState(false);
  const [exportProgress, setExportProgress] = useState<{
    done: number;
    total: number;
  } | null>(null);
  const [errorBanner, setErrorBanner] = useState("");
  const [confirmClearAll, setConfirmClearAll] = useState(false);

  const fileInputRef = useRef<HTMLInputElement>(null);
  const replaceInputRef = useRef<HTMLInputElement>(null);
  const cameraInputRef = useRef<HTMLInputElement>(null);
  const loadAbortRef = useRef<AbortController | null>(null);
  const exportAbortRef = useRef<AbortController | null>(null);
  const trackedRef = useRef(false);
  const docsRef = useRef<LoadedDocument[]>([]);
  const { snackbar, showSnackbar, dismissSnackbar } = useSnackbar();

  useEffect(() => {
    docsRef.current = documents;
  }, [documents]);

  // Clean up all in-memory canvases when leaving the page
  useEffect(() => {
    return () => {
      loadAbortRef.current?.abort();
      exportAbortRef.current?.abort();
      for (const doc of docsRef.current) {
        disposeDocumentResources(doc);
      }
    };
  }, []);

  const markUsed = () => {
    if (!trackedRef.current) {
      trackedRef.current = true;
      trackToolUsed("watermark-ktp-kk");
    }
  };

  const activeDocIndex = Math.max(
    0,
    documents.findIndex((d) => d.id === activeDocId)
  );
  const activeDoc = documents[activeDocIndex] ?? null;
  const effectiveConfig =
    activeDoc?.useCustomConfig && activeDoc.customConfig
      ? activeDoc.customConfig
      : config;

  const handleLoadFiles = async (files: File[], replaceActive = false) => {
    if (files.length === 0) return;
    setErrorBanner("");
    loadAbortRef.current?.abort();
    const controller = new AbortController();
    loadAbortRef.current = controller;

    const loaded: LoadedDocument[] = [];
    try {
      for (let i = 0; i < files.length; i += 1) {
        if (controller.signal.aborted) break;
        const file = files[i];
        setLoadingProgress({ done: i, total: files.length });
        const doc = await loadDocumentFromFile(file, uploadCategory, {
          signal: controller.signal,
          onProgress: (done, total) => setLoadingProgress({ done, total }),
        });
        loaded.push(doc);
      }

      if (loaded.length === 0) return;
      markUsed();

      if (replaceActive && activeDoc) {
        disposeDocumentResources(activeDoc);
        const replacement = loaded[0];
        setDocuments((prev) => [
          ...prev.map((d) => (d.id === activeDoc.id ? replacement : d)),
          ...loaded.slice(1),
        ]);
        setActiveDocId(replacement.id);
        setActivePageIndex(0);
      } else {
        setDocuments((prev) => [...prev, ...loaded]);
        if (!activeDocId) {
          setActiveDocId(loaded[0].id);
          setActivePageIndex(0);
        }
      }
    } catch (err) {
      for (const d of loaded) disposeDocumentResources(d);
      if (err instanceof DocumentLoadError) {
        setErrorBanner(copy.errors[err.code]);
      } else {
        setErrorBanner(copy.errors.CORRUPT_IMAGE);
      }
    } finally {
      setLoadingProgress(null);
    }
  };

  const loadFilesRef = useRef(handleLoadFiles);

  useEffect(() => {
    loadFilesRef.current = handleLoadFiles;
  });

  useEffect(() => {
    const handlePaste = (event: ClipboardEvent) => {
      const files = Array.from(event.clipboardData?.files ?? []).filter((f) =>
        f.type.startsWith("image/")
      );
      if (files.length > 0) {
        event.preventDefault();
        void loadFilesRef.current(files, false);
      }
    };
    window.addEventListener("paste", handlePaste);
    return () => window.removeEventListener("paste", handlePaste);
  }, []);

  const handleTrySample = () => {
    setErrorBanner("");
    markUsed();
    const sample = createSampleKtpDocument();
    setDocuments((prev) => [...prev, sample]);
    setActiveDocId(sample.id);
    setActivePageIndex(0);
  };

  const handleRemoveDoc = (id: string) => {
    const target = documents.find((d) => d.id === id);
    if (target) disposeDocumentResources(target);
    const remaining = documents.filter((d) => d.id !== id);
    setDocuments(remaining);
    if (activeDocId === id) {
      setActiveDocId(remaining[0]?.id ?? null);
      setActivePageIndex(0);
    }
  };

  const handleClearAll = () => {
    for (const d of documents) disposeDocumentResources(d);
    setDocuments([]);
    setActiveDocId(null);
    setActivePageIndex(0);
    setRedactionMode(false);
    setConfirmClearAll(false);
  };

  const updateActiveConfig = (patch: Partial<WatermarkConfig>) => {
    if (activeDoc?.useCustomConfig) {
      setDocuments((prev) =>
        prev.map((d) =>
          d.id === activeDoc.id
            ? {
                ...d,
                customConfig: { ...(d.customConfig ?? config), ...patch },
              }
            : d
        )
      );
      return;
    }

    // Preserve text when switching between Quick and Custom mode
    setConfig((prev) => {
      const next = { ...prev, ...patch };
      if (patch.mode === "custom" && !prev.customText.trim()) {
        next.customText = resolveWatermarkLines(prev).join("\n");
      }
      return next;
    });
  };

  const mutateActivePage = (
    updater: (page: LoadedDocument["pages"][number]) => LoadedDocument["pages"][number]
  ) => {
    if (!activeDoc) return;
    setDocuments((prev) =>
      prev.map((d) => {
        if (d.id !== activeDoc.id) return d;
        return {
          ...d,
          pages: d.pages.map((p, idx) => (idx === activePageIndex ? updater(p) : p)),
        };
      })
    );
  };

  const handleAddRedactionBox = (box: RedactionBox) => {
    mutateActivePage((p) => ({
      ...p,
      redactionHistory: [...p.redactionHistory, p.redactions],
      redactionFuture: [],
      redactions: [...p.redactions, box],
    }));
  };

  const handleUndoRedaction = () => {
    mutateActivePage((p) => {
      if (p.redactionHistory.length === 0) return p;
      const previous = p.redactionHistory[p.redactionHistory.length - 1];
      return {
        ...p,
        redactionHistory: p.redactionHistory.slice(0, -1),
        redactionFuture: [p.redactions, ...p.redactionFuture],
        redactions: previous,
      };
    });
  };

  const handleRedoRedaction = () => {
    mutateActivePage((p) => {
      if (p.redactionFuture.length === 0) return p;
      const next = p.redactionFuture[0];
      return {
        ...p,
        redactionHistory: [...p.redactionHistory, p.redactions],
        redactionFuture: p.redactionFuture.slice(1),
        redactions: next,
      };
    });
  };

  const handleClearPageRedactions = () => {
    mutateActivePage((p) => ({
      ...p,
      redactionHistory: [...p.redactionHistory, p.redactions],
      redactionFuture: [],
      redactions: [],
    }));
  };

  const handleDownloadOne = async () => {
    if (!activeDoc) return;
    setErrorBanner("");
    setIsExporting(true);
    exportAbortRef.current?.abort();
    const controller = new AbortController();
    exportAbortRef.current = controller;

    try {
      if (exportFormat === "pdf") {
        const pagesToExport =
          activeDoc.kind === "pdf" && !applyToAllPdfPages && selectedPdfPages.length > 0
            ? selectedPdfPages
            : undefined;
        const pdfBytes = await exportDocumentAsFlattenedPdf(
          activeDoc,
          config,
          pagesToExport,
          jpegQuality,
          (done, total) => setExportProgress({ done, total }),
          controller.signal
        );
        const filename = sanitizeExportFilename(exportFilename, "ktp-watermarked", "pdf");
        downloadBlob(
          new Blob([new Uint8Array(pdfBytes)], { type: "application/pdf" }),
          filename
        );
      } else {
        setExportProgress({ done: 1, total: 1 });
        const blob = await exportPageAsImageBlob(
          activeDoc,
          activePageIndex,
          config,
          exportFormat,
          jpegQuality
        );
        const filename = sanitizeExportFilename(
          exportFilename,
          "ktp-watermarked",
          exportFormat
        );
        downloadBlob(blob, filename);
      }
      showSnackbar(copy.exportPanel.successDownload);
    } catch (err) {
      if (!(err instanceof Error && err.message === "CANCELLED")) {
        setErrorBanner(copy.errors.EXPORT_FAILED);
      }
    } finally {
      setIsExporting(false);
      setExportProgress(null);
    }
  };

  const handleDownloadZip = async () => {
    if (documents.length <= 1) return;
    setErrorBanner("");
    setIsExporting(true);
    exportAbortRef.current?.abort();
    const controller = new AbortController();
    exportAbortRef.current = controller;

    try {
      const zipBytes = await exportAllDocumentsAsZip(
        documents,
        config,
        exportFormat,
        jpegQuality,
        (done, total) => setExportProgress({ done, total }),
        controller.signal
      );
      downloadBlob(
        new Blob([new Uint8Array(zipBytes)], { type: "application/zip" }),
        "dokumen-watermarked.zip"
      );
      showSnackbar(copy.exportPanel.successDownload);
    } catch (err) {
      if (!(err instanceof Error && err.message === "CANCELLED")) {
        setErrorBanner(copy.errors.EXPORT_FAILED);
      }
    } finally {
      setIsExporting(false);
      setExportProgress(null);
    }
  };

  const handleShareOne = async () => {
    if (!activeDoc || typeof navigator.share !== "function") return;
    setIsExporting(true);
    try {
      const fmt = exportFormat === "pdf" ? "jpg" : exportFormat;
      const blob = await exportPageAsImageBlob(
        activeDoc,
        activePageIndex,
        config,
        fmt,
        jpegQuality
      );
      const filename = sanitizeExportFilename(exportFilename, "ktp-watermarked", fmt);
      const file = new File([blob], filename, { type: blob.type });
      if (navigator.canShare && !navigator.canShare({ files: [file] })) {
        downloadBlob(blob, filename);
        return;
      }
      await navigator.share({
        files: [file],
        title: copy.title,
      });
    } catch {
      // User cancelled share sheet or unsupported
    } finally {
      setIsExporting(false);
    }
  };

  return (
    <div
      className={`workspace-page page-width ${styles.shell}`}
      onDragOver={(e) => {
        if (documents.length > 0) e.preventDefault();
      }}
      onDrop={(e) => {
        if (documents.length > 0) {
          e.preventDefault();
          void handleLoadFiles(Array.from(e.dataTransfer.files), false);
        }
      }}
    >
      <ToolHeader
        toolSlug="watermark-ktp-kk"
        title={copy.title}
        icon={<FileLock2 size={22} />}
      />

      {/* Hidden inputs for Add More, Replace, and Mobile Camera */}
      <input
        ref={replaceInputRef}
        type="file"
        accept=".jpg,.jpeg,.png,.webp,.pdf,image/jpeg,image/png,image/webp,application/pdf"
        hidden
        onChange={(e) => {
          const files = Array.from(e.target.files ?? []);
          void handleLoadFiles(files, true);
          e.target.value = "";
        }}
      />
      <input
        ref={cameraInputRef}
        type="file"
        accept="image/*"
        capture="environment"
        hidden
        onChange={(e) => {
          const files = Array.from(e.target.files ?? []);
          void handleLoadFiles(files, false);
          e.target.value = "";
        }}
      />

      {errorBanner && (
        <div className={styles.warningBox} role="alert">
          <AlertTriangle size={16} style={{ flex: "none", marginTop: 1 }} />
          <span>{errorBanner}</span>
        </div>
      )}

      {loadingProgress && (
        <div className={`${styles.warningBox} ${styles.infoBox}`} role="status">
          <span style={{ flex: 1 }}>
            {copy.upload.progressLabel
              .replace("{done}", String(loadingProgress.done))
              .replace("{total}", String(loadingProgress.total))}
          </span>
          <button
            type="button"
            className={styles.miniBtn}
            onClick={() => loadAbortRef.current?.abort()}
          >
            {copy.upload.cancelLoad}
          </button>
        </div>
      )}

      {/* Upload Area matching pdf-compressor (stacked + lime + drop-stage) */}
      {documents.length === 0 ? (
        <div className={`drop-stage ${styles.emptyStage}`}>
          <DropArea
            variant="stacked"
            iconTone="lime"
            icon={<FileLock2 size={24} />}
            title={copy.upload.title}
            description={copy.upload.description}
            hint={copy.upload.hint}
            accept=".jpg,.jpeg,.png,.webp,.pdf,image/jpeg,image/png,image/webp,application/pdf"
            fileKind="image"
            multiple
            inputRef={fileInputRef}
            buttonLabel={copy.upload.browse}
            buttonVariant="primary"
            onFiles={(files) => void handleLoadFiles(files, false)}
            actions={
              <>
                <ActionButton
                  variant="secondary"
                  onClick={() => cameraInputRef.current?.click()}
                >
                  <Camera size={15} />
                  {copy.upload.camera}
                </ActionButton>
                <ActionButton variant="secondary" onClick={handleTrySample}>
                  <Sparkles size={15} />
                  {copy.upload.trySample}
                </ActionButton>
              </>
            }
          />
        </div>
      ) : (
        <>
          <input
            ref={fileInputRef}
            type="file"
            multiple
            accept=".jpg,.jpeg,.png,.webp,.pdf,image/jpeg,image/png,image/webp,application/pdf"
            hidden
            onChange={(e) => {
              const files = Array.from(e.target.files ?? []);
              void handleLoadFiles(files, false);
              e.target.value = "";
            }}
          />

          {activeDoc && (
            <div className={styles.workspaceGrid}>
              <ConfigPanel
                documents={documents}
                activeDoc={activeDoc}
                activePageIndex={activePageIndex}
                config={effectiveConfig}
                redactionMode={redactionMode}
                redactionColor={redactionColor}
                onSelectDoc={(id) => {
                  setActiveDocId(id);
                  setActivePageIndex(0);
                }}
                onRemoveDoc={handleRemoveDoc}
                onAddMoreClick={() => fileInputRef.current?.click()}
                onReplaceDocClick={() => replaceInputRef.current?.click()}
                onClearAllClick={() => setConfirmClearAll(true)}
                onChangeDocCategory={(cat) =>
                  setDocuments((prev) =>
                    prev.map((d) => (d.id === activeDoc.id ? { ...d, category: cat } : d))
                  )
                }
                onTogglePerDocCustom={(enabled) =>
                  setDocuments((prev) =>
                    prev.map((d) =>
                      d.id === activeDoc.id
                        ? {
                            ...d,
                            useCustomConfig: enabled,
                            customConfig: enabled ? { ...config } : undefined,
                          }
                        : d
                    )
                  )
                }
                onUpdateConfig={updateActiveConfig}
                onResetDefaults={() => setConfig(createDefaultWatermarkConfig())}
                onToggleRedactionMode={() => setRedactionMode((r) => !r)}
                onChangeRedactionColor={setRedactionColor}
                onUndoRedaction={handleUndoRedaction}
                onRedoRedaction={handleRedoRedaction}
                onClearPageRedactions={handleClearPageRedactions}
              />

              <PreviewExportPanel
                documents={documents}
                activeDoc={activeDoc}
                activeDocIndex={activeDocIndex}
                activePageIndex={activePageIndex}
                config={effectiveConfig}
                redactionMode={redactionMode}
                redactionColor={redactionColor}
                exportFormat={exportFormat}
                jpegQuality={jpegQuality}
                exportFilename={exportFilename}
                isExporting={isExporting}
                exportProgress={exportProgress}
                selectedPdfPages={selectedPdfPages}
                applyToAllPdfPages={applyToAllPdfPages}
                onSelectDocIndex={(idx) => {
                  const target = documents[idx];
                  if (target) {
                    setActiveDocId(target.id);
                    setActivePageIndex(0);
                  }
                }}
                onSelectPageIndex={setActivePageIndex}
                onRotateDoc={() =>
                  setDocuments((prev) =>
                    prev.map((d) =>
                      d.id === activeDoc.id
                        ? { ...d, rotation: (d.rotation + 90) % 360 }
                        : d
                    )
                  )
                }
                onMoveWatermarkPosition={(pos) => updateActiveConfig({ position: pos })}
                onAddRedactionBox={handleAddRedactionBox}
                onChangeExportFormat={setExportFormat}
                onChangeJpegQuality={setJpegQuality}
                onChangeFilename={setExportFilename}
                onToggleApplyAllPdfPages={setApplyToAllPdfPages}
                onTogglePdfPageSelection={(pageIdx) =>
                  setSelectedPdfPages((prev) =>
                    prev.includes(pageIdx)
                      ? prev.filter((p) => p !== pageIdx)
                      : [...prev, pageIdx].sort((a, b) => a - b)
                  )
                }
                onDownloadOne={() => void handleDownloadOne()}
                onDownloadZip={() => void handleDownloadZip()}
                onShareOne={() => void handleShareOne()}
                onCancelExport={() => exportAbortRef.current?.abort()}
              />
            </div>
          )}
        </>
      )}

      {/* Concise Educational FAQ */}
      <section className={styles.faqSection} aria-label={copy.faqTitle}>
        <h2 style={{ margin: 0, fontSize: 18, fontWeight: 800 }}>{copy.faqTitle}</h2>
        <div className={styles.faqGrid}>
          {copy.faqs.map((item) => (
            <article key={item.q} className={styles.faqCard}>
              <h3 className={styles.faqQuestion}>{item.q}</h3>
              <p className={styles.faqAnswer}>{item.a}</p>
            </article>
          ))}
        </div>
      </section>

      <ConfirmDialog
        open={confirmClearAll}
        onClose={() => setConfirmClearAll(false)}
        onConfirm={handleClearAll}
        title={copy.upload.clearConfirmTitle}
        description={copy.upload.clearConfirmDesc}
        confirmLabel={copy.upload.clearConfirmBtn}
        tone="danger"
      />

      <Snackbar snackbar={snackbar} onDismiss={dismissSnackbar} />
    </div>
  );
}
