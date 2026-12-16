"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import {
  ArrowLeft,
  Copy,
  Download,
  FileDown,
  MoreHorizontal,
  Plus,
  RotateCcw,
  Share2,
  Trash2,
  Upload,
  X,
} from "lucide-react";
import { useI18n } from "@/lib/i18n/context";
import { downloadBlob } from "@/lib/browser/download";
import { trackToolUsed } from "@/lib/browser/analytics";
import { useSnackbar } from "@/hooks/use-snackbar";
import { ActionButton } from "@/components/ui/action-button";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { CustomSelect } from "@/components/ui/custom-select";
import { SegmentedTabs } from "@/components/ui/segmented-tabs";
import { Snackbar } from "@/components/ui/snackbar";
import { CURRENCIES } from "../lib/currency";
import { exportRealCostCsv, exportRealCostPdfBlob } from "../lib/export";
import {
  createDefaultScenario,
  createScenarioId,
  ILLUSTRATIVE_EXAMPLES,
} from "../lib/presets";
import {
  clearRealCostStore,
  loadRealCostStore,
  parseRealCostBackupJson,
  saveRealCostStore,
  type RealCostStore,
} from "../lib/storage";
import { calculateRealCost, generateCalculationInsights } from "../lib/tco-engine";
import type { CostScenario, CurrencyCode } from "../lib/types";
import { ComparisonStudio } from "./comparison-studio";
import { ItemCostEditor } from "./item-cost-editor";
import {
  RealCostLanding,
  type AlternativeSubTabId,
  type EditorViewId,
} from "./real-cost-landing";
import { PaymentAlternativesView } from "./secondary-modes";
import { ShareCardModal } from "./share-card-modal";
import styles from "../styles.module.css";

const VALID_EDITOR_VIEWS = new Set<EditorViewId>([
  "inspector",
  "compare",
  "alternatives",
]);
const VALID_ALT_TABS = new Set<AlternativeSubTabId>([
  "installment",
  "buy-rent-sub",
  "subscription",
]);

export function RealCostWorkspace({ children }: { children?: React.ReactNode }) {
  const { t } = useI18n();
  const w = t.realCostCalculator.workspace;
  const l = t.realCostCalculator.landing;
  const top = t.realCostCalculator.topbar;

  const [store, setStore] = useState<RealCostStore>(() => {
    const def = createDefaultScenario();
    return { version: 1, activeId: def.id, scenarios: [def] };
  });
  const [hydrated, setHydrated] = useState(false);
  const [stage, setStage] = useState<"landing" | "editor">("landing");
  const [editorView, setEditorView] = useState<EditorViewId>("inspector");
  const [altSubTab, setAltSubTab] = useState<AlternativeSubTabId>("installment");
  const [shareModalOpen, setShareModalOpen] = useState(false);
  const [clearConfirmOpen, setClearConfirmOpen] = useState(false);

  const importInputRef = useRef<HTMLInputElement>(null);
  const { snackbar, showSnackbar, dismissSnackbar } = useSnackbar();

  useEffect(() => {
    const loaded = loadRealCostStore();
    setStore(loaded);

    const params = new URLSearchParams(window.location.search);
    const urlMode = params.get("mode");
    const urlTab = params.get("tab") as EditorViewId | null;
    const urlSub = params.get("sub") as AlternativeSubTabId | null;

    if (urlMode === "edit" || (urlTab && VALID_EDITOR_VIEWS.has(urlTab))) {
      setStage("editor");
      if (urlTab && VALID_EDITOR_VIEWS.has(urlTab)) {
        setEditorView(urlTab);
      }
      if (urlSub && VALID_ALT_TABS.has(urlSub)) {
        setAltSubTab(urlSub);
      }
    }

    setHydrated(true);
  }, []);

  useEffect(() => {
    if (!hydrated) return;
    setStore((prev) => {
      const needsLocalize = prev.scenarios.some(
        (s) =>
          s.name === "My Purchase" && s.purchasePrice === 0 && s.costItems.length === 0
      );
      if (!needsLocalize) return prev;
      return {
        ...prev,
        scenarios: prev.scenarios.map((s) =>
          s.name === "My Purchase" && s.purchasePrice === 0 && s.costItems.length === 0
            ? { ...s, name: w.defaultBlankScenarioName }
            : s
        ),
      };
    });
  }, [hydrated, w.defaultBlankScenarioName]);

  useEffect(() => {
    if (!hydrated) return;
    saveRealCostStore(store);
  }, [store, hydrated]);

  useEffect(() => {
    if (!hydrated) return;
    const url = new URL(window.location.href);
    if (stage === "editor") {
      url.searchParams.set("mode", "edit");
      url.searchParams.set("tab", editorView);
      if (editorView === "alternatives") {
        url.searchParams.set("sub", altSubTab);
      } else {
        url.searchParams.delete("sub");
      }
    } else {
      url.searchParams.delete("mode");
      url.searchParams.delete("tab");
      url.searchParams.delete("sub");
    }
    if (url.href !== window.location.href) {
      window.history.replaceState(null, "", url);
    }
  }, [hydrated, stage, editorView, altSubTab]);

  const activeScenario = useMemo(
    () => store.scenarios.find((s) => s.id === store.activeId) ?? store.scenarios[0],
    [store]
  );

  const result = useMemo(
    () => calculateRealCost(activeScenario, w.savingsWarningInsufficient),
    [activeScenario, w.savingsWarningInsufficient]
  );
  const insights = useMemo(
    () =>
      generateCalculationInsights(activeScenario, result, t.realCostCalculator.insights),
    [activeScenario, result, t.realCostCalculator.insights]
  );

  const updateScenario = (updater: (prev: CostScenario) => CostScenario) => {
    setStore((prev) => ({
      ...prev,
      scenarios: prev.scenarios.map((s) =>
        s.id === activeScenario.id ? { ...updater(s), updatedAt: Date.now() } : s
      ),
    }));
  };

  const handleStartCustom = (initialName?: string) => {
    const trimmed = initialName?.trim();
    const isCurrentBlank =
      activeScenario.purchasePrice === 0 && activeScenario.costItems.length === 0;
    if (isCurrentBlank) {
      if (trimmed) {
        updateScenario((prev) => ({ ...prev, name: trimmed }));
      }
      setEditorView("inspector");
      setStage("editor");
      return;
    }
    const fresh = createDefaultScenario(trimmed || w.defaultBlankScenarioName);
    setStore((prev) => ({
      ...prev,
      activeId: fresh.id,
      scenarios: [fresh, ...prev.scenarios.slice(0, 4)],
    }));
    setEditorView("inspector");
    setStage("editor");
    trackToolUsed("real-cost-calculator");
  };

  const handleSelectExample = (exId: string) => {
    const ex = ILLUSTRATIVE_EXAMPLES.find((e) => e.id === exId);
    if (!ex) return;
    const built = ex.build();
    const localizedName = (w.exampleLabels as Record<string, string>)[ex.id];
    if (localizedName) {
      built.name = localizedName;
    }
    setStore((prev) => {
      const nonBlank = prev.scenarios.filter(
        (s) => s.purchasePrice > 0 || s.costItems.length > 0
      );
      return {
        ...prev,
        activeId: built.id,
        scenarios: [built, ...nonBlank.slice(0, 4)],
      };
    });
    setEditorView("inspector");
    setStage("editor");
    trackToolUsed("real-cost-calculator");
    const localizedNote = (l.exampleNotes as Record<string, string>)[ex.id] ?? ex.note;
    showSnackbar(localizedNote, "info");
  };

  const handleResumeScenario = (scenarioId: string) => {
    setStore((prev) => ({ ...prev, activeId: scenarioId }));
    setEditorView("inspector");
    setStage("editor");
  };

  const handleQuickJump = (view: EditorViewId, nextAltTab?: AlternativeSubTabId) => {
    setEditorView(view);
    if (nextAltTab) setAltSubTab(nextAltTab);
    setStage("editor");
    trackToolUsed("real-cost-calculator");
  };

  const handleDuplicateScenario = () => {
    const copyScenario: CostScenario = {
      ...activeScenario,
      id: createScenarioId("rc"),
      name: `${activeScenario.name} ${w.optionBSuffix}`,
      updatedAt: Date.now(),
    };
    setStore((prev) => ({
      ...prev,
      activeId: copyScenario.id,
      scenarios: [...prev.scenarios.slice(0, 4), copyScenario],
    }));
    showSnackbar(w.duplicatedToast, "success");
  };

  const handleAddBlankScenario = () => {
    const fresh = createDefaultScenario(w.defaultBlankScenarioName);
    setStore((prev) => ({
      ...prev,
      activeId: fresh.id,
      scenarios: [...prev.scenarios.slice(0, 4), fresh],
    }));
    setEditorView("inspector");
  };

  const handleRemoveScenario = (scenarioId: string) => {
    setStore((prev) => {
      if (prev.scenarios.length <= 1) return prev;
      const nextList = prev.scenarios.filter((s) => s.id !== scenarioId);
      const nextActive = prev.activeId === scenarioId ? nextList[0].id : prev.activeId;
      return { ...prev, activeId: nextActive, scenarios: nextList };
    });
  };

  const handleResetActiveScenario = () => {
    const fresh = createDefaultScenario(w.defaultBlankScenarioName);
    fresh.currency = activeScenario.currency;
    setStore((prev) => ({
      ...prev,
      activeId: fresh.id,
      scenarios: prev.scenarios.map((s) => (s.id === activeScenario.id ? fresh : s)),
    }));
    showSnackbar(w.resetToast, "info");
  };

  const handleConfirmClearAll = () => {
    clearRealCostStore();
    const def = createDefaultScenario(w.defaultBlankScenarioName);
    setStore({ version: 1, activeId: def.id, scenarios: [def] });
    setClearConfirmOpen(false);
    setStage("landing");
    showSnackbar(w.clearedToast, "info");
  };

  const handleTriggerImport = () => {
    importInputRef.current?.click();
  };

  const handleImportFile = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file) return;

    const text = await file.text();
    const parsed = parseRealCostBackupJson(text);
    if (parsed.error || parsed.scenarios.length === 0) {
      showSnackbar(parsed.error ?? "Invalid JSON backup file.", "error");
      return;
    }

    setStore((prev) => {
      const merged = [...parsed.scenarios, ...prev.scenarios].slice(0, 6);
      return {
        version: 1,
        activeId: parsed.scenarios[0].id,
        scenarios: merged,
      };
    });
    setEditorView("inspector");
    setStage("editor");
    showSnackbar(
      l.importSuccess.replace("{count}", String(parsed.scenarios.length)),
      "success"
    );
  };

  const cur = activeScenario.currency;

  return (
    <main className={`workspace-page page-width ${styles.workspace}`}>
      <input
        ref={importInputRef}
        type="file"
        accept=".json,application/json"
        className={styles.srOnlyInput}
        onChange={handleImportFile}
        aria-hidden="true"
        tabIndex={-1}
      />

      {stage === "landing" ? (
        <>
          <RealCostLanding
            scenarios={store.scenarios}
            activeScenario={activeScenario}
            onStartCustom={handleStartCustom}
            onSelectExample={handleSelectExample}
            onResumeScenario={handleResumeScenario}
            onQuickJump={handleQuickJump}
            onTriggerImportJson={handleTriggerImport}
          />
          {children}
        </>
      ) : (
        <div className={styles.editorShell}>
          {/* Compact Editor Topbar */}
          <header className={styles.editorTopbar}>
            <div className={styles.editorTopbarRow}>
              <div className={styles.topbarLeft}>
                <ActionButton
                  variant="ghost"
                  size="sm"
                  iconOnly
                  title={top.backToScenarios}
                  aria-label={top.backToScenarios}
                  onClick={() => setStage("landing")}
                >
                  <ArrowLeft size={15} />
                </ActionButton>
                <SegmentedTabs<EditorViewId>
                  size="sm"
                  ariaLabel={top.viewsAria}
                  value={editorView}
                  onChange={setEditorView}
                  options={[
                    { value: "inspector", label: top.views.inspector },
                    {
                      value: "compare",
                      label: top.views.compare,
                      badge: store.scenarios.length,
                    },
                    { value: "alternatives", label: top.views.alternatives },
                  ]}
                />
              </div>

              <div className={styles.topbarRight}>
                <CustomSelect
                  ariaLabel={w.currencyAria}
                  value={cur}
                  onChange={(v) =>
                    updateScenario((s) => ({ ...s, currency: v as CurrencyCode }))
                  }
                  options={Object.values(CURRENCIES).map((curr) => ({
                    value: curr.code,
                    label: `${curr.code} (${curr.symbol})`,
                  }))}
                />

                <ActionButton
                  size="sm"
                  variant="primary"
                  onClick={() => setShareModalOpen(true)}
                >
                  <Share2 size={14} />
                  {top.shareCardBtn}
                </ActionButton>

                <details className={styles.moreMenu}>
                  <summary className={styles.moreMenuTrigger} aria-label={w.jsonBtn}>
                    <MoreHorizontal size={16} aria-hidden="true" />
                  </summary>
                  <div className={styles.moreMenuDropdown}>
                    <button
                      type="button"
                      className={styles.moreMenuItem}
                      onClick={async (ev) => {
                        ev.currentTarget.closest("details")?.removeAttribute("open");
                        const blob = await exportRealCostPdfBlob(
                          activeScenario,
                          result,
                          insights
                        );
                        downloadBlob(blob, `${activeScenario.name || "real-cost"}.pdf`);
                        showSnackbar(w.pdfToast, "success");
                      }}
                    >
                      <FileDown size={14} aria-hidden="true" />
                      <span>{w.pdfBtn}</span>
                    </button>
                    <button
                      type="button"
                      className={styles.moreMenuItem}
                      onClick={(ev) => {
                        ev.currentTarget.closest("details")?.removeAttribute("open");
                        const csv = exportRealCostCsv(activeScenario, result);
                        downloadBlob(
                          new Blob([csv], { type: "text/csv" }),
                          `${activeScenario.name || "real-cost"}.csv`
                        );
                      }}
                    >
                      <Download size={14} aria-hidden="true" />
                      <span>{w.csvBtn}</span>
                    </button>
                    <button
                      type="button"
                      className={styles.moreMenuItem}
                      onClick={(ev) => {
                        ev.currentTarget.closest("details")?.removeAttribute("open");
                        const json = JSON.stringify(store.scenarios, null, 2);
                        downloadBlob(
                          new Blob([json], { type: "application/json" }),
                          "ramupod-real-cost-backup.json"
                        );
                      }}
                    >
                      <Download size={14} aria-hidden="true" />
                      <span>{w.jsonBtn}</span>
                    </button>
                    <button
                      type="button"
                      className={styles.moreMenuItem}
                      onClick={(ev) => {
                        ev.currentTarget.closest("details")?.removeAttribute("open");
                        handleTriggerImport();
                      }}
                    >
                      <Upload size={14} aria-hidden="true" />
                      <span>{top.importBtn}</span>
                    </button>
                    <div className={styles.moreMenuDivider} />
                    <button
                      type="button"
                      className={styles.moreMenuItem}
                      onClick={(ev) => {
                        ev.currentTarget.closest("details")?.removeAttribute("open");
                        handleResetActiveScenario();
                      }}
                    >
                      <RotateCcw size={14} aria-hidden="true" />
                      <span>{top.resetScenarioBtn}</span>
                    </button>
                    <button
                      type="button"
                      className={`${styles.moreMenuItem} ${styles.moreMenuItemDanger}`}
                      onClick={(ev) => {
                        ev.currentTarget.closest("details")?.removeAttribute("open");
                        setClearConfirmOpen(true);
                      }}
                    >
                      <Trash2 size={14} aria-hidden="true" />
                      <span>{top.clearAllBtn}</span>
                    </button>
                  </div>
                </details>
              </div>
            </div>

            {/* Scenario Switcher Strip */}
            <div
              className={styles.scenarioBar}
              role="region"
              aria-label={top.scenarioListAria}
            >
              <div className={styles.scenarioPillList}>
                {store.scenarios.map((sc) => {
                  const isActive = sc.id === activeScenario.id;
                  return (
                    <div
                      key={sc.id}
                      className={[
                        styles.scenarioPillWrap,
                        isActive && styles.scenarioPillActive,
                      ]
                        .filter(Boolean)
                        .join(" ")}
                    >
                      <button
                        type="button"
                        className={styles.scenarioPillBtn}
                        onClick={() => setStore((prev) => ({ ...prev, activeId: sc.id }))}
                      >
                        {sc.name || w.defaultItemName}
                      </button>
                      {store.scenarios.length > 1 ? (
                        <button
                          type="button"
                          className={styles.scenarioPillRemove}
                          aria-label={top.removeScenarioTitle}
                          title={top.removeScenarioTitle}
                          onClick={() => handleRemoveScenario(sc.id)}
                        >
                          <X size={12} aria-hidden="true" />
                        </button>
                      ) : null}
                    </div>
                  );
                })}
              </div>

              <div className={styles.scenarioBarActions}>
                <ActionButton
                  size="sm"
                  variant="ghost"
                  onClick={handleDuplicateScenario}
                  disabled={store.scenarios.length >= 5}
                >
                  <Copy size={13} /> {top.duplicateBtn}
                </ActionButton>
                <ActionButton
                  size="sm"
                  variant="ghost"
                  onClick={handleAddBlankScenario}
                  disabled={store.scenarios.length >= 5}
                >
                  <Plus size={13} /> {top.newScenarioBtn}
                </ActionButton>
              </div>
            </div>
          </header>

          {/* Active Stage B Workspace View */}
          {editorView === "inspector" ? (
            <ItemCostEditor
              scenario={activeScenario}
              result={result}
              onUpdateScenario={updateScenario}
            />
          ) : editorView === "compare" ? (
            <ComparisonStudio
              scenarios={store.scenarios}
              activeScenario={activeScenario}
              activeResult={result}
              onSelectScenarioForEdit={(id) => {
                setStore((prev) => ({ ...prev, activeId: id }));
                setEditorView("inspector");
              }}
              onDuplicateScenario={handleDuplicateScenario}
              onAddBlankScenario={handleAddBlankScenario}
              onNotify={showSnackbar}
            />
          ) : (
            <PaymentAlternativesView
              subTab={altSubTab}
              onSubTabChange={setAltSubTab}
              currency={cur}
              defaultPrice={activeScenario.purchasePrice}
              defaultDurationMonths={activeScenario.durationMonths}
            />
          )}
        </div>
      )}

      <ShareCardModal
        open={shareModalOpen}
        onClose={() => setShareModalOpen(false)}
        scenario={activeScenario}
        result={result}
        onNotify={showSnackbar}
      />

      <ConfirmDialog
        open={clearConfirmOpen}
        onClose={() => setClearConfirmOpen(false)}
        onConfirm={handleConfirmClearAll}
        tone="danger"
        eyebrow={top.confirmClearEyebrow}
        title={top.confirmClearTitle}
        description={top.confirmClearDesc}
        confirmLabel={top.confirmClearAction}
      />

      <Snackbar snackbar={snackbar} onDismiss={dismissSnackbar} />
    </main>
  );
}
