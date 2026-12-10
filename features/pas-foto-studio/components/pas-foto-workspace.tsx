"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { AlertTriangle, RotateCcw, UserSquare2 } from "lucide-react";
import { ToolHeader } from "@/components/cummon/tool-header";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { Snackbar } from "@/components/ui/snackbar";
import { useSnackbar } from "@/hooks/use-snackbar";
import { trackToolUsed } from "@/lib/browser/analytics";
import {
  PortraitLoadError,
  createSamplePortrait,
  disposePortraitResources,
  loadPortraitFromFile,
} from "../lib/image-loader";
import { resolveOutputDimensions } from "../lib/size-math";
import type {
  EditorTool,
  LoadedPortrait,
  PhotoSizePresetId,
  PrintSheetConfig,
  SizeUnit,
  StudioStage,
} from "../types";
import { CameraModal } from "./camera-modal";
import { ExportStage } from "./export-stage";
import { LandingStage } from "./landing-stage";
import { StudioEditor } from "./studio-editor";
import { useI18n } from "@/lib/i18n/context";
import styles from "../studio.module.css";

const copyByLocale = {
  en: {
    toolTitle: "ID Photo Studio",
    errors: {
      UNSUPPORTED_FORMAT: "Unsupported photo format. Use JPG, PNG, WebP, or HEIC.",
      EMPTY_FILE: "Photo file is empty (0 bytes). Choose another photo.",
      FILE_TOO_LARGE: "File size exceeds the 30 MB limit per photo.",
      MEMORY_ERROR: "Not enough device memory to process this photo.",
      DEFAULT: "Photo is corrupted or cannot be opened in the browser.",
      GENERIC: "Failed to load photo. Please try another file.",
    },
    resetSnack: "Studio reset. All temporary photos have been cleared.",
    stepsAria: "ID Photo Studio steps",
    steps: [
      ["upload", "1. Upload Photo"],
      ["edit", "2. Edit Photo"],
      ["export", "3. Download & Print"],
    ] as const,
    resetStudio: "Reset Studio",
    confirmTitle: "Reset ID Photo Studio?",
    confirmDesc:
      "All uploaded photos and temporary edits will be removed from browser memory.",
  },
  id: {
    toolTitle: "Pas Foto Studio",
    errors: {
      UNSUPPORTED_FORMAT: "Format foto tidak didukung. Gunakan JPG, PNG, WebP, atau HEIC.",
      EMPTY_FILE: "File foto kosong (0 byte). Pilih foto lain.",
      FILE_TOO_LARGE: "Ukuran file melebihi batas 30 MB per foto.",
      MEMORY_ERROR: "Memori perangkat tidak cukup untuk memproses foto ini.",
      DEFAULT: "Foto rusak atau tidak dapat dibuka di browser.",
      GENERIC: "Gagal memuat foto. Silakan coba file lain.",
    },
    resetSnack: "Studio berhasil direset. Semua foto sementara telah dihapus.",
    stepsAria: "Tahapan Pas Foto Studio",
    steps: [
      ["upload", "1. Upload Foto"],
      ["edit", "2. Edit Foto"],
      ["export", "3. Unduh & Cetak"],
    ] as const,
    resetStudio: "Reset Studio",
    confirmTitle: "Reset Pas Foto Studio?",
    confirmDesc:
      "Semua foto yang diunggah dan hasil edit sementara akan dihapus dari memori browser.",
  },
} as const;

const DEFAULT_PRINT_CONFIG: PrintSheetConfig = {
  paper: "4r",
  customWidthCm: 10.16,
  customHeightCm: 15.24,
  orientation: "portrait",
  marginMm: 5,
  spacingXMm: 3,
  spacingYMm: 3,
  cutGuides: true,
  cropMarks: false,
  borderMm: 0,
  allowRotatePacking: true,
  items: [
    { presetId: "3x4", quantity: 8 },
    { presetId: "2x3", quantity: 0 },
    { presetId: "4x6", quantity: 0 },
  ],
};

export function PasFotoWorkspace() {
  const { locale } = useI18n();
  const c = copyByLocale[locale];
  const [stage, setStage] = useState<StudioStage>("upload");
  const [portraits, setPortraits] = useState<LoadedPortrait[]>([]);
  const [activeId, setActiveId] = useState<string | null>(null);
  const [activeTool, setActiveTool] = useState<EditorTool>("size");
  const [presetId, setPresetId] = useState<PhotoSizePresetId>("3x4");
  const [customDim, setCustomDim] = useState<{
    width: number;
    height: number;
    unit: SizeUnit;
  }>({ width: 3, height: 4, unit: "cm" });
  const [dpi, setDpi] = useState(300);
  const [printConfig, setPrintConfig] = useState<PrintSheetConfig>(DEFAULT_PRINT_CONFIG);
  const [cameraOpen, setCameraOpen] = useState(false);
  const [confirmReset, setConfirmReset] = useState(false);
  const [errorMsg, setErrorMsg] = useState("");
  const fileInputRef = useRef<HTMLInputElement>(null);
  const portraitsRef = useRef<LoadedPortrait[]>([]);
  const trackedRef = useRef(false);
  const { snackbar, showSnackbar, dismissSnackbar } = useSnackbar();

  useEffect(() => {
    portraitsRef.current = portraits;
  }, [portraits]);

  // Clean up all temporary in-memory canvases on unmount
  useEffect(() => {
    return () => {
      for (const p of portraitsRef.current) {
        disposePortraitResources(p);
      }
    };
  }, []);

  const markUsed = () => {
    if (!trackedRef.current) {
      trackedRef.current = true;
      trackToolUsed("pas-foto-studio");
    }
  };

  const activePortrait =
    portraits.find((p) => p.id === activeId) ?? portraits[0] ?? null;

  const outputDims = useMemo(
    () => resolveOutputDimensions(presetId, customDim, dpi),
    [presetId, customDim, dpi]
  );

  const handleFiles = async (files: File[]) => {
    if (files.length === 0) return;
    setErrorMsg("");
    const loaded: LoadedPortrait[] = [];
    try {
      for (const file of files) {
        loaded.push(await loadPortraitFromFile(file));
      }
      markUsed();
      setPortraits((prev) => [...prev, ...loaded]);
      setActiveId(loaded[0].id);
      setStage("edit");
    } catch (err) {
      for (const p of loaded) disposePortraitResources(p);
      if (err instanceof PortraitLoadError) {
        switch (err.code) {
          case "UNSUPPORTED_FORMAT":
            setErrorMsg(c.errors.UNSUPPORTED_FORMAT);
            break;
          case "EMPTY_FILE":
            setErrorMsg(c.errors.EMPTY_FILE);
            break;
          case "FILE_TOO_LARGE":
            setErrorMsg(c.errors.FILE_TOO_LARGE);
            break;
          case "MEMORY_ERROR":
            setErrorMsg(c.errors.MEMORY_ERROR);
            break;
          default:
            setErrorMsg(c.errors.DEFAULT);
        }
      } else {
        setErrorMsg(c.errors.GENERIC);
      }
    }
  };

  const handleTrySample = () => {
    setErrorMsg("");
    markUsed();
    const sample = createSamplePortrait();
    setPortraits((prev) => [...prev, sample]);
    setActiveId(sample.id);
    setStage("edit");
  };

  const handleResetStudio = () => {
    for (const p of portraits) disposePortraitResources(p);
    setPortraits([]);
    setActiveId(null);
    setStage("upload");
    setActiveTool("size");
    setConfirmReset(false);
    showSnackbar(c.resetSnack);
  };

  return (
    <div
      className={`workspace-page page-width ${styles.shell}`}
      onDragOver={(e) => {
        if (portraits.length > 0) e.preventDefault();
      }}
      onDrop={(e) => {
        if (portraits.length > 0) {
          e.preventDefault();
          void handleFiles(Array.from(e.dataTransfer.files));
        }
      }}
    >
      <ToolHeader
        toolSlug="pas-foto-studio"
        title={c.toolTitle}
        icon={<UserSquare2 size={22} />}
      />

      {/* Compact 3-Stage Stepper */}
      <div className={styles.stepper}>
        <nav className={styles.stepList} aria-label={c.stepsAria}>
          {c.steps.map(([key, label]) => {
            const isActive = stage === key;
            const disabled = key !== "upload" && portraits.length === 0;
            const isDone =
              (key === "upload" && portraits.length > 0 && stage !== "upload") ||
              (key === "edit" && stage === "export");
            return (
              <button
                key={key}
                type="button"
                disabled={disabled}
                className={`${styles.stepBtn} ${
                  isActive ? styles.stepBtnActive : isDone ? styles.stepBtnDone : ""
                }`}
                onClick={() => setStage(key)}
              >
                {label}
              </button>
            );
          })}
        </nav>

        {portraits.length > 0 && (
          <button
            type="button"
            className={styles.miniBtn}
            onClick={() => setConfirmReset(true)}
          >
            <RotateCcw size={13} /> {c.resetStudio}
          </button>
        )}
      </div>

      {errorMsg && (
        <div className={styles.noticeBox} role="alert">
          <AlertTriangle size={16} style={{ flex: "none", marginTop: 1 }} />
          <span>{errorMsg}</span>
        </div>
      )}

      {stage === "upload" && (
        <LandingStage
          fileInputRef={fileInputRef}
          onFiles={(files) => void handleFiles(files)}
          onOpenCamera={() => setCameraOpen(true)}
          onTrySample={handleTrySample}
        />
      )}

      {stage === "edit" && activePortrait && (
        <StudioEditor
          portraits={portraits}
          activePortrait={activePortrait}
          activeTool={activeTool}
          presetId={presetId}
          customDim={customDim}
          dpi={dpi}
          widthPx={outputDims.widthPx}
          heightPx={outputDims.heightPx}
          widthCm={outputDims.widthCm}
          heightCm={outputDims.heightCm}
          printConfig={printConfig}
          onSelectPortrait={setActiveId}
          onChangeTool={setActiveTool}
          onChangePreset={setPresetId}
          onChangeCustomDim={setCustomDim}
          onChangeDpi={setDpi}
          onUpdatePortrait={(id, updater) =>
            setPortraits((prev) => prev.map((p) => (p.id === id ? updater(p) : p)))
          }
          onUpdatePrintConfig={(patch) =>
            setPrintConfig((prev) => ({ ...prev, ...patch }))
          }
          onBackToUpload={() => setStage("upload")}
          onGoToExport={() => setStage("export")}
          onShowNotice={showSnackbar}
        />
      )}

      {stage === "export" && activePortrait && (
        <ExportStage
          portraits={portraits}
          activePortrait={activePortrait}
          widthPx={outputDims.widthPx}
          heightPx={outputDims.heightPx}
          dpi={dpi}
          printConfig={printConfig}
          onBackToEdit={() => setStage("edit")}
          onOpenPrintEditor={() => {
            setActiveTool("print");
            setStage("edit");
          }}
          onShowNotice={showSnackbar}
        />
      )}

      <CameraModal
        open={cameraOpen}
        onClose={() => setCameraOpen(false)}
        onCaptureFile={(file) => void handleFiles([file])}
      />

      <ConfirmDialog
        open={confirmReset}
        onClose={() => setConfirmReset(false)}
        onConfirm={handleResetStudio}
        title={c.confirmTitle}
        description={c.confirmDesc}
        confirmLabel={c.resetStudio}
        tone="danger"
      />

      <Snackbar snackbar={snackbar} onDismiss={dismissSnackbar} />
    </div>
  );
}
