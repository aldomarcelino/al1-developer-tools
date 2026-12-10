"use client";

import { BRAND_COLORS } from "../../../lib/brand-colors.ts";
import { useEffect, useState } from "react";
import {
  ArrowLeftRight,
  ChevronLeft,
  ChevronRight,
  Download,
  GitCompareArrows,
  Maximize2,
  Minimize2,
  RotateCcw,
  Settings,
  ZoomIn,
  ZoomOut,
} from "lucide-react";
import { ToolHeader } from "@/components/cummon/tool-header";
import { Checkbox } from "@/components/ui/checkbox";
import { ActionButton } from "@/components/ui/action-button";
import { Snackbar } from "@/components/ui/snackbar";
import { useSnackbar } from "@/hooks/use-snackbar";
import { trackToolUsed } from "@/lib/browser/analytics";
import { downloadBlob } from "@/lib/browser/download";
import { useI18n } from "@/lib/i18n/context";
import { usePdfCompare } from "../hooks/use-pdf-compare";
import { createSampleComparisonPdfs } from "../lib/sample-pdfs";
import type { CompareMode, DetectedChange } from "../types";
import { ChangeListPanel } from "./change-list";
import { ComparisonSummaryStrip } from "./comparison-summary";
import { ComparisonModeView } from "./mode-views";
import { PageNavigator, type PageFilter } from "./page-navigator";
import { ComparisonSettingsDialog, ExportDialog } from "./settings-export-dialogs";
import { UploadWorkspace } from "./upload-workspace";
import styles from "../styles.module.css";
import ui from "@/styles/shared/toolkit.module.css";

const ALL_MODES: CompareMode[] = [
  "side-by-side",
  "overlay",
  "swipe",
  "blink",
  "visual-diff",
  "text-diff",
];

export function PdfCompareWorkspace() {
  const { t } = useI18n();
  const copy = t.pdfCompare;
  const { snackbar, showSnackbar, dismissSnackbar } = useSnackbar();

  const {
    metaA,
    metaB,
    settings,
    progress,
    error,
    passwordNeeded,
    pairs,
    changes,
    summary,
    setDocument,
    removeDocument,
    swapDocuments,
    updateSettings,
    cancelComparison,
    resetAll,
    getCachedPageCanvas,
    clearPasswordPrompt,
  } = usePdfCompare();

  const [mode, setMode] = useState<CompareMode>("side-by-side");
  const [activePairId, setActivePairId] = useState<string>("");
  const [activeChangeId, setActiveChangeId] = useState<string | null>(null);
  const [pageFilter, setPageFilter] = useState<PageFilter>("all");
  const [leftCollapsed, setLeftCollapsed] = useState(false);
  const [rightCollapsed, setRightCollapsed] = useState(false);
  const [focusMode, setFocusMode] = useState(false);
  const [zoom, setZoom] = useState(1);
  const [syncScroll, setSyncScroll] = useState(true);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [exportOpen, setExportOpen] = useState(false);
  const [passwordInput, setPasswordInput] = useState("");

  useEffect(() => {
    if (pairs.length && !pairs.some((p) => p.pairId === activePairId)) {
      setActivePairId(pairs[0].pairId);
    }
  }, [pairs, activePairId]);

  useEffect(() => {
    if (summary) {
      trackToolUsed("pdf-compare");
    }
  }, [summary]);

  const activeIndex = Math.max(
    0,
    pairs.findIndex((p) => p.pairId === activePairId)
  );
  const activePair = pairs[activeIndex] ?? null;

  const navigateChange = (dir: -1 | 1) => {
    if (!changes.length) return;
    const idx = changes.findIndex((c) => c.id === activeChangeId);
    const nextIdx =
      idx === -1
        ? 0
        : (idx + dir + changes.length) % changes.length;
    const next = changes[nextIdx];
    setActiveChangeId(next.id);
    setActivePairId(next.pairId);
  };

  useEffect(() => {
    if (!summary) return;
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (
        target?.tagName === "INPUT" ||
        target?.tagName === "TEXTAREA" ||
        target?.isContentEditable
      ) {
        return;
      }
      if (e.key === "ArrowRight") {
        if (activeIndex < pairs.length - 1) {
          setActivePairId(pairs[activeIndex + 1].pairId);
        }
      } else if (e.key === "ArrowLeft") {
        if (activeIndex > 0) {
          setActivePairId(pairs[activeIndex - 1].pairId);
        }
      } else if (e.key.toLowerCase() === "n") {
        navigateChange(1);
      } else if (e.key.toLowerCase() === "p") {
        navigateChange(-1);
      } else if (e.key === "+" || e.key === "=") {
        setZoom((z) => Math.min(2, Math.round((z + 0.2) * 10) / 10));
      } else if (e.key === "-") {
        setZoom((z) => Math.max(0.6, Math.round((z - 0.2) * 10) / 10));
      } else if (e.key === "Escape" && focusMode) {
        setFocusMode(false);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  });

  const handleLoadSamples = async () => {
    const { originalFile, revisedFile } = await createSampleComparisonPdfs();
    await setDocument("A", originalFile);
    await setDocument("B", revisedFile);
  };

  const handleExportCurrentPng = async () => {
    if (!activePair) return;
    const cA = activePair.originalPage
      ? await getCachedPageCanvas("A", activePair.originalPage, 1.4)
      : null;
    const cB = activePair.revisedPage
      ? await getCachedPageCanvas("B", activePair.revisedPage, 1.4)
      : null;
    if (!cA && !cB) return;

    const out = document.createElement("canvas");
    const gap = 16;
    const wA = cA?.width ?? 0;
    const wB = cB?.width ?? 0;
    out.width = wA + wB + (cA && cB ? gap : 0);
    out.height = Math.max(cA?.height ?? 0, cB?.height ?? 0);
    const ctx = out.getContext("2d");
    if (!ctx) return;
    ctx.fillStyle = BRAND_COLORS.lilac;
    ctx.fillRect(0, 0, out.width, out.height);
    if (cA) ctx.drawImage(cA, 0, 0);
    if (cB) ctx.drawImage(cB, cA ? wA + gap : 0, 0);

    const blob = await new Promise<Blob | null>((resolve) =>
      out.toBlob(resolve, "image/png")
    );
    if (blob) {
      downloadBlob(blob, `pdf-compare-p${activePair.originalPage ?? activePair.revisedPage}.png`);
      showSnackbar("PNG snapshot downloaded.", "success");
    }
  };

  const isBusy =
    progress.stage === "reading" ||
    progress.stage === "extracting" ||
    progress.stage === "matching" ||
    progress.stage === "diffing-text" ||
    progress.stage === "diffing-visual" ||
    progress.stage === "preparing";

  return (
    <div className={`workspace-page page-width ${ui.toolkit} ${styles.workspacePage}`}>
      <ToolHeader title={copy.title} icon={<GitCompareArrows size={22} />} />

      {!summary ? (
        <div className={styles.root}>
          <UploadWorkspace
            copy={copy}
            metaA={metaA}
            metaB={metaB}
            busy={isBusy}
            onSelectFile={(side, file) => void setDocument(side, file)}
            onSelectBoth={(fA, fB) => {
              void setDocument("A", fA).then((ok) => {
                if (ok) void setDocument("B", fB);
              });
            }}
            onRemoveFile={removeDocument}
            onSwap={swapDocuments}
            onLoadSample={() => void handleLoadSamples()}
          />

          {isBusy && (
            <div className={styles.progressBox} role="status" aria-live="polite">
              <div className={styles.progressHeader}>
                <span>{copy.stages[progress.stage]}</span>
                <ActionButton variant="ghost" onClick={cancelComparison}>
                  {copy.cancel}
                </ActionButton>
              </div>
              <progress
                className={styles.progressBar}
                value={progress.indeterminate ? undefined : progress.current}
                max={progress.indeterminate ? undefined : Math.max(1, progress.total)}
              />
            </div>
          )}
        </div>
      ) : (
        <div className={styles.workspaceShell} data-focus={focusMode}>
          <div className={styles.toolbar}>
            <div className={styles.modeTabs} role="group" aria-label="Comparison modes">
              {ALL_MODES.map((m) => (
                <button
                  key={m}
                  type="button"
                  className={styles.modeBtn}
                  aria-pressed={mode === m}
                  onClick={() => setMode(m)}
                >
                  {copy.modes[m]}
                </button>
              ))}
            </div>

            <div className={styles.toolbarRight}>
              <ActionButton variant="secondary" onClick={swapDocuments}>
                <ArrowLeftRight size={14} />
                {copy.swapDocs}
              </ActionButton>
              <ActionButton
                variant="secondary"
                onClick={() => setSettingsOpen(true)}
              >
                <Settings size={14} />
                {copy.settings}
              </ActionButton>
              <ActionButton
                variant="secondary"
                onClick={() => setFocusMode((f) => !f)}
              >
                {focusMode ? <Minimize2 size={14} /> : <Maximize2 size={14} />}
                {focusMode ? copy.exitFocus : copy.focusMode}
              </ActionButton>
              <ActionButton variant="primary" onClick={() => setExportOpen(true)}>
                <Download size={14} />
                {copy.exportBtn}
              </ActionButton>
              <ActionButton variant="ghost" onClick={resetAll}>
                <RotateCcw size={14} />
                {copy.startOver}
              </ActionButton>
            </div>
          </div>

          <ComparisonSummaryStrip
            copy={copy}
            summary={summary}
            onFilterPages={(f) => {
              setPageFilter(f);
              setLeftCollapsed(false);
            }}
          />

          <div
            className={styles.mainGrid}
            data-left-collapsed={leftCollapsed}
            data-right-collapsed={rightCollapsed}
          >
            <PageNavigator
              copy={copy}
              pairs={pairs}
              activePairId={activePairId}
              filter={pageFilter}
              collapsed={leftCollapsed}
              onToggleCollapse={() => setLeftCollapsed((c) => !c)}
              onChangeFilter={setPageFilter}
              onSelectPair={setActivePairId}
            />

            <section className={styles.viewerCard} aria-label="Document viewer">
              <div className={styles.viewerSubbar}>
                <span>
                  {metaA?.name} vs {metaB?.name}
                </span>
                <label className={styles.footerGroup}>
                  <Checkbox
                    checked={syncScroll}
                    onChange={(e) => setSyncScroll(e.target.checked)}
                  />
                  <span>{copy.syncScroll}</span>
                </label>
              </div>

              <div className={styles.viewerStage}>
                {activePair && (
                  <ComparisonModeView
                    copy={copy}
                    mode={mode}
                    pair={activePair}
                    zoom={zoom}
                    syncScroll={syncScroll}
                    settings={settings}
                    onUpdateSettings={updateSettings}
                    getCachedPageCanvas={getCachedPageCanvas}
                  />
                )}
              </div>

              <div className={styles.viewerFooter}>
                <div className={styles.footerGroup}>
                  <ActionButton
                    variant="secondary"
                    disabled={activeIndex <= 0}
                    onClick={() => setActivePairId(pairs[activeIndex - 1].pairId)}
                  >
                    <ChevronLeft size={14} />
                    {copy.prevPage}
                  </ActionButton>
                  <input
                    type="number"
                    min={1}
                    max={pairs.length}
                    value={activeIndex + 1}
                    aria-label="Page pair number"
                    className={styles.pageInput}
                    onChange={(e) => {
                      const n = Number(e.target.value);
                      if (n >= 1 && n <= pairs.length) {
                        setActivePairId(pairs[n - 1].pairId);
                      }
                    }}
                  />
                  <span className={styles.fileMeta}>/ {pairs.length}</span>
                  <ActionButton
                    variant="secondary"
                    disabled={activeIndex >= pairs.length - 1}
                    onClick={() => setActivePairId(pairs[activeIndex + 1].pairId)}
                  >
                    {copy.nextPage}
                    <ChevronRight size={14} />
                  </ActionButton>
                </div>

                <div className={styles.footerGroup}>
                  <ActionButton
                    iconOnly
                    aria-label="Zoom out"
                    onClick={() =>
                      setZoom((z) => Math.max(0.6, Math.round((z - 0.2) * 10) / 10))
                    }
                  >
                    <ZoomOut size={14} />
                  </ActionButton>
                  <span className={styles.fileMeta}>{Math.round(zoom * 100)}%</span>
                  <ActionButton
                    iconOnly
                    aria-label="Zoom in"
                    onClick={() =>
                      setZoom((z) => Math.min(2.0, Math.round((z + 0.2) * 10) / 10))
                    }
                  >
                    <ZoomIn size={14} />
                  </ActionButton>
                  <ActionButton variant="ghost" onClick={() => setZoom(1)}>
                    Reset
                  </ActionButton>
                </div>
              </div>
            </section>

            <ChangeListPanel
              copy={copy}
              changes={changes}
              activeChangeId={activeChangeId}
              collapsed={rightCollapsed}
              onToggleCollapse={() => setRightCollapsed((c) => !c)}
              onSelectChange={(chg: DetectedChange) => {
                setActiveChangeId(chg.id);
                setActivePairId(chg.pairId);
              }}
              onPrevChange={() => navigateChange(-1)}
              onNextChange={() => navigateChange(1)}
              onCopyChange={(chg) => {
                const text = `[Orig ${chg.originalPage ?? "-"} -> Rev ${chg.revisedPage ?? "-"}] ${chg.beforeText} -> ${chg.afterText}`;
                void navigator.clipboard.writeText(text);
                showSnackbar(copy.copied, "success");
              }}
            />
          </div>
        </div>
      )}

      {error && (
        <p className={`${ui.notice} ${ui.error}`} role="alert">
          {error}
        </p>
      )}

      {passwordNeeded && (
        <dialog open className={styles.dialog} aria-label={copy.passwordTitle}>
          <div className={styles.dialogHeader}>
            <h2>{copy.passwordTitle}</h2>
          </div>
          <div className={styles.dialogBody}>
            <input
              type="password"
              value={passwordInput}
              placeholder={copy.passwordPlaceholder}
              className={styles.colFilterInput}
              onChange={(e) => setPasswordInput(e.target.value)}
            />
            <div className={styles.cardActions}>
              <ActionButton
                variant="primary"
                onClick={() => {
                  const pw = passwordInput;
                  setPasswordInput("");
                  void setDocument(passwordNeeded.side, passwordNeeded.file, pw);
                }}
              >
                {copy.passwordSubmit}
              </ActionButton>
              <ActionButton
                variant="ghost"
                onClick={() => {
                  setPasswordInput("");
                  clearPasswordPrompt();
                }}
              >
                {copy.cancel}
              </ActionButton>
            </div>
          </div>
        </dialog>
      )}

      <ComparisonSettingsDialog
        open={settingsOpen}
        copy={copy}
        settings={settings}
        onClose={() => setSettingsOpen(false)}
        onApply={updateSettings}
      />

      {summary && metaA && metaB && (
        <ExportDialog
          open={exportOpen}
          copy={copy}
          nameA={metaA.name}
          nameB={metaB.name}
          summary={summary}
          pairs={pairs}
          changes={changes}
          settings={settings}
          onClose={() => setExportOpen(false)}
          onExportCurrentPng={handleExportCurrentPng}
        />
      )}

      <Snackbar snackbar={snackbar} onDismiss={dismissSnackbar} />
    </div>
  );
}
