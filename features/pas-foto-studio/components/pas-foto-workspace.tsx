"use client";

import { useToolFile } from "@/hooks/use-tool-file";
import { useEffect, useMemo, useRef, useState } from "react";
import { ChevronRight, RotateCcw, UserSquare2 } from "lucide-react";
import { ToolHeader } from "@/components/cummon/tool-header";
import { ActionButton } from "@/components/ui/action-button";
import { Alert } from "@/components/ui/alert";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { DropArea } from "@/components/ui/drop-area";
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
  const { t } = useI18n();
  const c = t.pasFotoStudio.workspace;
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

  const activePortrait = portraits.find((p) => p.id === activeId) ?? portraits[0] ?? null;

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

  useToolFile("pas-foto-studio", (file) => void handleFiles([file]));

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

      {portraits.length > 0 && (
        <>
          <DropArea
            hidden
            inputRef={fileInputRef}
            accept=".jpg,.jpeg,.png,.webp,.heic,.heif,image/*"
            multiple
            title={c.resetStudio}
            onFiles={(files) => void handleFiles(files)}
          />
          <div className={styles.stepper}>
            <nav className={styles.stepList} aria-label={c.stepsAria}>
              {(c.steps as [StudioStage, string][]).map(([stepKey, stepLabel], idx) => {
                const isActive = stage === stepKey;
                const isDone =
                  (stage === "edit" && stepKey === "upload") ||
                  (stage === "export" && (stepKey === "upload" || stepKey === "edit"));
                return (
                  <span
                    key={stepKey}
                    style={{ display: "inline-flex", alignItems: "center", gap: 4 }}
                  >
                    {idx > 0 && (
                      <ChevronRight
                        size={14}
                        className={styles.stepSep}
                        aria-hidden="true"
                      />
                    )}
                    <button
                      type="button"
                      aria-current={isActive ? "step" : undefined}
                      className={`${styles.stepBtn} ${
                        isActive ? styles.stepBtnActive : isDone ? styles.stepBtnDone : ""
                      }`}
                      onClick={() => setStage(stepKey)}
                    >
                      {stepLabel}
                    </button>
                  </span>
                );
              })}
            </nav>
            <ActionButton
              size="sm"
              variant="secondary"
              dangerHover
              onClick={() => setConfirmReset(true)}
            >
              <RotateCcw size={13} /> {c.resetStudio}
            </ActionButton>
          </div>
        </>
      )}

      {errorMsg && <Alert variant="error">{errorMsg}</Alert>}

      {stage === "upload" && (
        <LandingStage
          fileInputRef={fileInputRef}
          presetId={presetId}
          onChangePreset={setPresetId}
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
          onAddPhotos={() => fileInputRef.current?.click()}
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
