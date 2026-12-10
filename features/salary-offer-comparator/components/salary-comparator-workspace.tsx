"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import {
  BriefcaseBusiness,
  Copy,
  Download,
  FolderOpen,
  Plus,
  RotateCcw,
  Save,
  Scale,
  Shield,
  Sparkles,
  Trash2,
  Upload,
} from "lucide-react";
import { ToolHeader } from "@/components/cummon/tool-header";
import { ActionButton } from "@/components/ui/action-button";
import { Snackbar } from "@/components/ui/snackbar";
import { CURRENCIES, type CurrencyCode } from "@/lib/format/currency";
import { useSnackbar } from "@/hooks/use-snackbar";
import { trackToolUsed } from "@/lib/browser/analytics";
import { useI18n } from "@/lib/i18n/context";
import { calculateAllOffers } from "../lib/calculator";
import {
  generateComparisonCsv,
  generateTextSummary,
  renderComparisonPdfBytes,
  renderSummaryPngBlob,
  validateImportedSessionJson,
} from "../lib/export";
import { generateSmartInsights } from "../lib/insights";
import {
  createBlankOffer,
  createDefaultPriorities,
  createIndonesianExampleOffers,
} from "../lib/presets";
import {
  clearAllSavedSessions,
  loadSavedSessions,
  persistSavedSessions,
} from "../lib/storage";
import type {
  ComparisonMode,
  ExchangeRatesConfig,
  InputDepthMode,
  JobOffer,
  PriorityCategory,
  SavedComparisonSession,
} from "../lib/types";
import { BenefitsPrioritiesSection } from "./benefits-priorities-section";
import { ComparisonDashboard } from "./comparison-dashboard";
import { InsightsNegotiationSection } from "./insights-negotiation-section";
import { OfferEditorCard } from "./offer-editor-card";
import local from "../styles.module.css";

function triggerDownload(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export function SalaryComparatorWorkspace() {
  const { locale, t } = useI18n();
  const copy = t.salaryComparator;
  const { snackbar, showSnackbar, dismissSnackbar } = useSnackbar();
  const importInputRef = useRef<HTMLInputElement | null>(null);

  const defaultCurrency: CurrencyCode = locale === "id" ? "IDR" : "USD";

  const [hasStarted, setHasStarted] = useState(false);
  const [mode, setMode] = useState<ComparisonMode>("multi-offer");
  const [inputDepth, setInputDepth] = useState<InputDepthMode>("quick");
  const [comparisonCurrency, setComparisonCurrency] =
    useState<CurrencyCode>(defaultCurrency);
  const [exchangeRates, setExchangeRates] = useState<ExchangeRatesConfig>({
    baseCurrency: "IDR",
    ratesToBase: { IDR: 1 },
    rateDate: new Date().toISOString().slice(0, 10),
  });
  const [includeCommuteInHourly, setIncludeCommuteInHourly] = useState(true);
  const [offers, setOffers] = useState<JobOffer[]>([]);
  const [baselineOfferId, setBaselineOfferId] = useState("");
  const [priorities, setPriorities] = useState<PriorityCategory[]>(() =>
    createDefaultPriorities()
  );

  // Saved sessions & privacy
  const [sessions, setSessions] = useState<SavedComparisonSession[]>([]);
  const [sessionName, setSessionName] = useState("");
  const [hideSensitiveExport, setHideSensitiveExport] = useState(false);
  const [mobileView, setMobileView] = useState<"edit" | "results">("edit");

  useEffect(() => {
    setSessions(loadSavedSessions());
  }, []);

  const calcOptions = useMemo(
    () => ({
      comparisonCurrency,
      exchangeRates,
      includeCommuteInHourly,
    }),
    [comparisonCurrency, exchangeRates, includeCommuteInHourly]
  );

  const metrics = useMemo(
    () =>
      offers.length > 0
        ? calculateAllOffers(offers, priorities, baselineOfferId, calcOptions)
        : [],
    [offers, priorities, baselineOfferId, calcOptions]
  );

  const insights = useMemo(
    () =>
      offers.length >= 2
        ? generateSmartInsights(offers, metrics, comparisonCurrency, locale)
        : [],
    [offers, metrics, comparisonCurrency, locale]
  );

  const hasMultiCurrency = useMemo(
    () => offers.some((o) => o.currency !== comparisonCurrency),
    [offers, comparisonCurrency]
  );

  const startCurrentVsNew = () => {
    const cur = createBlankOffer("offer-current", copy.currentJobDefault, defaultCurrency);
    const next = createBlankOffer("offer-new", copy.newOfferDefault, defaultCurrency);
    setMode("current-vs-new");
    setComparisonCurrency(defaultCurrency);
    setOffers([cur, next]);
    setBaselineOfferId(cur.id);
    setHasStarted(true);
    trackToolUsed("salary-offer-comparator");
  };

  const startMultiOffer = () => {
    const a = createBlankOffer("offer-1", `${copy.offerLabel} A`, defaultCurrency);
    const b = createBlankOffer("offer-2", `${copy.offerLabel} B`, defaultCurrency);
    setMode("multi-offer");
    setComparisonCurrency(defaultCurrency);
    setOffers([a, b]);
    setBaselineOfferId(a.id);
    setHasStarted(true);
    trackToolUsed("salary-offer-comparator");
  };

  const startExample = () => {
    const example = createIndonesianExampleOffers();
    setMode("multi-offer");
    setComparisonCurrency("IDR");
    setOffers(example);
    setBaselineOfferId(example[0].id);
    setHasStarted(true);
    trackToolUsed("salary-offer-comparator");
  };

  const handleSaveSession = () => {
    const name = sessionName.trim() || `Comparison ${new Date().toLocaleDateString()}`;
    const nextSession: SavedComparisonSession = {
      id: `sess-${Date.now()}`,
      name,
      updatedAt: new Date().toISOString(),
      mode,
      comparisonCurrency,
      exchangeRates,
      baselineOfferId,
      includeCommuteInHourly,
      offers,
      priorities,
    };
    const next = [nextSession, ...sessions].slice(0, 20);
    setSessions(next);
    persistSavedSessions(next);
    setSessionName("");
    showSnackbar(copy.savedSessionMsg);
  };

  const handleLoadSession = (sess: SavedComparisonSession) => {
    setMode(sess.mode);
    setComparisonCurrency(sess.comparisonCurrency);
    setExchangeRates(sess.exchangeRates);
    setBaselineOfferId(sess.baselineOfferId);
    setIncludeCommuteInHourly(sess.includeCommuteInHourly);
    setOffers(sess.offers);
    setPriorities(sess.priorities);
    setHasStarted(true);
    showSnackbar(copy.loadedSessionMsg);
  };

  const handleDeleteSession = (id: string) => {
    const next = sessions.filter((s) => s.id !== id);
    setSessions(next);
    persistSavedSessions(next);
  };

  const handleClearAllSaved = () => {
    setSessions([]);
    clearAllSavedSessions();
    showSnackbar(copy.clearedSavedMsg);
  };

  const privacyOpts = { hideSensitiveDetails: hideSensitiveExport };

  const handleExportCsv = () => {
    const csv = generateComparisonCsv(offers, metrics, comparisonCurrency, privacyOpts);
    triggerDownload(new Blob([csv], { type: "text/csv" }), "salary-offer-comparison.csv");
    showSnackbar(copy.exportedMsg);
  };

  const handleExportJson = () => {
    const payload = JSON.stringify(
      { comparisonCurrency, offers, priorities, exportedAt: new Date().toISOString() },
      null,
      2
    );
    triggerDownload(
      new Blob([payload], { type: "application/json" }),
      "salary-offer-comparison.json"
    );
    showSnackbar(copy.exportedMsg);
  };

  const handleExportPng = async () => {
    const blob = await renderSummaryPngBlob(
      offers,
      metrics,
      comparisonCurrency,
      privacyOpts
    );
    triggerDownload(blob, "salary-offer-comparison.png");
    showSnackbar(copy.exportedMsg);
  };

  const handleExportPdf = async () => {
    const bytes = await renderComparisonPdfBytes(
      offers,
      metrics,
      insights,
      comparisonCurrency,
      privacyOpts
    );
    triggerDownload(
      new Blob([new Uint8Array(bytes)], { type: "application/pdf" }),
      "salary-offer-comparison.pdf"
    );
    showSnackbar(copy.exportedMsg);
  };

  const handleCopySummary = async () => {
    const text = generateTextSummary(
      offers,
      metrics,
      insights,
      comparisonCurrency,
      privacyOpts
    );
    try {
      await navigator.clipboard.writeText(text);
      showSnackbar(copy.copiedSummaryMsg);
    } catch {
      showSnackbar(copy.copyFailedMsg, "error");
    }
  };

  return (
    <div className="workspace-page page-width">
      <ToolHeader
        toolSlug="salary-offer-comparator"
        title={copy.title}
        icon={<Scale size={24} />}
      />

      {!hasStarted ? (
        <div className={local.emptyState}>
          <div className={local.emptyGeo} aria-hidden="true">
            <div className={local.emptyCardA}>A</div>
            <Scale size={28} />
            <div className={local.emptyCardB}>B</div>
          </div>

          <h2 className={local.emptyTitle}>{copy.emptyHeadline}</h2>
          <p className={local.emptyDesc}>{copy.emptyDescription}</p>

          <div className={local.emptyActions}>
            <ActionButton type="button" variant="primary" onClick={startCurrentVsNew}>
              <BriefcaseBusiness size={16} />
              {copy.btnCurrentVsNew}
            </ActionButton>
            <ActionButton type="button" variant="secondary" onClick={startMultiOffer}>
              <Scale size={16} />
              {copy.btnCompareOffers}
            </ActionButton>
            <ActionButton type="button" variant="secondary" onClick={startExample}>
              <Sparkles size={16} />
              {copy.btnTryExample}
            </ActionButton>
          </div>

          {sessions.length > 0 && (
            <div style={{ marginTop: "12px", display: "grid", gap: "8px", width: "100%", maxWidth: "520px" }}>
              <strong style={{ fontSize: "13px" }}>{copy.savedComparisonsTitle}</strong>
              {sessions.slice(0, 4).map((sess) => (
                <div
                  key={sess.id}
                  style={{ display: "flex", alignItems: "center", justifyContent: "space-between", padding: "8px 12px", borderRadius: "10px", border: "1px solid var(--border)", background: "var(--surface-inset)" }}
                >
                  <span style={{ fontSize: "13px", fontWeight: 600 }}>{sess.name}</span>
                  <div style={{ display: "flex", gap: "6px" }}>
                    <button type="button" className={local.btnSmall} onClick={() => handleLoadSession(sess)}>
                      <FolderOpen size={13} />
                      {copy.loadLabel}
                    </button>
                    <button type="button" className={local.btnSmall} onClick={() => handleDeleteSession(sess.id)} aria-label={copy.deleteLabel}>
                      <Trash2 size={13} />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      ) : (
        <div className={local.workspace}>
          {/* Top Bar */}
          <div className={local.topBar}>
            <div className={local.controlRow}>
              <button
                type="button"
                className={`${local.btnSmall} ${mode === "current-vs-new" ? local.btnActive : ""}`}
                onClick={() => setMode("current-vs-new")}
              >
                {copy.modeCurrentVsNew}
              </button>
              <button
                type="button"
                className={`${local.btnSmall} ${mode === "multi-offer" ? local.btnActive : ""}`}
                onClick={() => setMode("multi-offer")}
              >
                {copy.modeMultiOffer}
              </button>
              <button
                type="button"
                className={`${local.btnSmall} ${inputDepth === "quick" ? local.btnActive : ""}`}
                onClick={() => setInputDepth("quick")}
              >
                {copy.quickModeLabel}
              </button>
              <button
                type="button"
                className={`${local.btnSmall} ${inputDepth === "advanced" ? local.btnActive : ""}`}
                onClick={() => setInputDepth("advanced")}
              >
                {copy.advancedModeLabel}
              </button>
            </div>

            <div className={local.controlRow}>
              <label style={{ display: "inline-flex", alignItems: "center", gap: "6px", fontSize: "12px", fontWeight: 700 }}>
                <span>{copy.compareInLabel}:</span>
                <select
                  className={local.select}
                  style={{ width: "auto" }}
                  value={comparisonCurrency}
                  onChange={(e) => setComparisonCurrency(e.target.value as CurrencyCode)}
                >
                  {Object.keys(CURRENCIES).map((c) => (
                    <option key={c} value={c}>
                      {c}
                    </option>
                  ))}
                </select>
              </label>

              <button type="button" className={local.btnSmall} onClick={startExample}>
                <Sparkles size={13} />
                {copy.btnTryExample}
              </button>
              <button
                type="button"
                className={local.btnSmall}
                onClick={() => setHasStarted(false)}
              >
                <RotateCcw size={13} />
                {copy.resetLabel}
              </button>
            </div>
          </div>

          {/* Exchange Rate Inputs for Multi-Currency Offers */}
          {hasMultiCurrency && (
            <section className={local.card} aria-label={copy.exchangeRatesTitle}>
              <div className={local.cardHeader}>
                <strong style={{ fontSize: "13px" }}>{copy.exchangeRatesTitle}</strong>
                <span style={{ fontSize: "12px", color: "var(--muted)" }}>
                  {copy.exchangeRateDate}: {exchangeRates.rateDate}
                </span>
              </div>
              <div className={local.controlRow}>
                {Array.from(new Set(offers.map((o) => o.currency)))
                  .filter((cur) => cur !== comparisonCurrency)
                  .map((cur) => (
                    <label key={cur} className={local.field} style={{ minWidth: "180px" }}>
                      <span>1 {cur} = ? {comparisonCurrency}</span>
                      <input
                        type="number"
                        min={0}
                        step="any"
                        className={`${local.input} ${local.inputMono}`}
                        value={exchangeRates.ratesToBase[cur] ?? ""}
                        onChange={(e) =>
                          setExchangeRates((prev) => ({
                            ...prev,
                            baseCurrency: comparisonCurrency,
                            ratesToBase: {
                              ...prev.ratesToBase,
                              [comparisonCurrency]: 1,
                              [cur]: Number(e.target.value) || 0,
                            },
                          }))
                        }
                      />
                    </label>
                  ))}
              </div>
              <p className={local.disclaimer}>{copy.exchangeRateDisclaimer}</p>
            </section>
          )}

          {/* Mobile View Switcher */}
          <div className={local.controlRow}>
            <button
              type="button"
              className={`${local.btnSmall} ${mobileView === "edit" ? local.btnActive : ""}`}
              onClick={() => setMobileView("edit")}
            >
              {copy.tabEditOffers} ({offers.length})
            </button>
            <button
              type="button"
              className={`${local.btnSmall} ${mobileView === "results" ? local.btnActive : ""}`}
              onClick={() => setMobileView("results")}
            >
              {copy.tabViewResults}
            </button>
          </div>

          {/* Offer Editor Cards */}
          <div style={{ display: mobileView === "edit" ? "grid" : "none", gap: "14px" }}>
            <div className={local.offersGrid}>
              {offers.map((offer, idx) => (
                <OfferEditorCard
                  key={offer.id}
                  offer={offer}
                  index={idx}
                  totalOffers={offers.length}
                  isBaseline={offer.id === baselineOfferId}
                  baselineLabel={
                    mode === "current-vs-new" && idx === 0
                      ? copy.currentJobBadge
                      : copy.baselineBadge
                  }
                  inputDepth={inputDepth}
                  onChange={(updated) =>
                    setOffers((prev) => prev.map((o) => (o.id === updated.id ? updated : o)))
                  }
                  onSetBaseline={() => setBaselineOfferId(offer.id)}
                  onDuplicate={() => {
                    if (offers.length >= 5) return;
                    const clone: JobOffer = {
                      ...offer,
                      id: `offer-${Date.now()}`,
                      companyName: `${offer.companyName} (Copy)`,
                    };
                    setOffers((prev) => [...prev, clone]);
                  }}
                  onMove={(dir) => {
                    const target = idx + dir;
                    if (target < 0 || target >= offers.length) return;
                    const copyList = [...offers];
                    const [moved] = copyList.splice(idx, 1);
                    copyList.splice(target, 0, moved);
                    setOffers(copyList);
                  }}
                  onRemove={() => {
                    if (offers.length <= 2) return;
                    const next = offers.filter((o) => o.id !== offer.id);
                    setOffers(next);
                    if (baselineOfferId === offer.id && next[0]) {
                      setBaselineOfferId(next[0].id);
                    }
                  }}
                />
              ))}
            </div>

            {offers.length < 5 && (
              <div>
                <ActionButton
                  type="button"
                  variant="secondary"
                  onClick={() => {
                    const letter = String.fromCharCode(65 + offers.length);
                    setOffers((prev) => [
                      ...prev,
                      createBlankOffer(`offer-${Date.now()}`, `${copy.offerLabel} ${letter}`, comparisonCurrency),
                    ]);
                  }}
                >
                  <Plus size={15} />
                  {copy.addOffer}
                </ActionButton>
              </div>
            )}
          </div>

          {/* Results Dashboard, Benefits, Priorities, Insights, Negotiation, Simulator */}
          <ComparisonDashboard
            offers={offers}
            metrics={metrics}
            baselineOfferId={baselineOfferId}
            comparisonCurrency={comparisonCurrency}
            includeCommuteInHourly={includeCommuteInHourly}
            onToggleIncludeCommute={setIncludeCommuteInHourly}
          />

          <BenefitsPrioritiesSection
            offers={offers}
            metrics={metrics}
            priorities={priorities}
            onUpdateOffer={(updated) =>
              setOffers((prev) => prev.map((o) => (o.id === updated.id ? updated : o)))
            }
            onUpdatePriorities={setPriorities}
          />

          <InsightsNegotiationSection
            offers={offers}
            metrics={metrics}
            insights={insights}
            comparisonCurrency={comparisonCurrency}
            calcOptions={calcOptions}
            onUpdateOffer={(updated) =>
              setOffers((prev) => prev.map((o) => (o.id === updated.id ? updated : o)))
            }
          />

          {/* Save & Export Section */}
          <section className={local.card} aria-label={copy.saveAndExportTitle}>
            <div className={local.cardHeader}>
              <h2 className={local.cardTitle}>
                <Save size={18} />
                {copy.saveAndExportTitle}
              </h2>
              <label style={{ display: "inline-flex", alignItems: "center", gap: "6px", fontSize: "12px", fontWeight: 600, cursor: "pointer" }}>
                <Shield size={14} />
                <input
                  type="checkbox"
                  checked={hideSensitiveExport}
                  onChange={(e) => setHideSensitiveExport(e.target.checked)}
                />
                <span>{copy.privacyMaskLabel}</span>
              </label>
            </div>

            {/* Export Actions */}
            <div className={local.controlRow}>
              <ActionButton type="button" variant="primary" onClick={handleExportPdf}>
                <Download size={14} />
                {copy.exportPdf}
              </ActionButton>
              <ActionButton type="button" variant="secondary" onClick={handleExportPng}>
                <Download size={14} />
                {copy.exportPng}
              </ActionButton>
              <ActionButton type="button" variant="secondary" onClick={handleExportCsv}>
                <Download size={14} />
                CSV
              </ActionButton>
              <ActionButton type="button" variant="secondary" onClick={handleExportJson}>
                <Download size={14} />
                JSON
              </ActionButton>
              <ActionButton type="button" variant="secondary" onClick={handleCopySummary}>
                <Copy size={14} />
                {copy.copySummary}
              </ActionButton>
              <input
                ref={importInputRef}
                type="file"
                accept="application/json,.json"
                hidden
                onChange={async (e) => {
                  const file = e.target.files?.[0];
                  e.target.value = "";
                  if (!file) return;
                  try {
                    const text = await file.text();
                    const imported = validateImportedSessionJson(text);
                    setOffers(imported.offers);
                    if (imported.comparisonCurrency) {
                      setComparisonCurrency(imported.comparisonCurrency);
                    }
                    setBaselineOfferId(imported.offers[0].id);
                    showSnackbar(copy.importedMsg);
                  } catch {
                    showSnackbar(copy.importErrorMsg, "error");
                  }
                }}
              />
              <ActionButton
                type="button"
                variant="secondary"
                onClick={() => importInputRef.current?.click()}
              >
                <Upload size={14} />
                {copy.importJson}
              </ActionButton>
            </div>

            {/* Local Session Save */}
            <div className={local.controlRow}>
              <input
                className={local.input}
                style={{ maxWidth: "260px" }}
                placeholder={copy.sessionNamePlaceholder}
                value={sessionName}
                onChange={(e) => setSessionName(e.target.value)}
              />
              <button type="button" className={local.btnSmall} onClick={handleSaveSession}>
                <Save size={13} />
                {copy.saveLocalBtn}
              </button>
              {sessions.length > 0 && (
                <button type="button" className={local.btnSmall} onClick={handleClearAllSaved}>
                  <Trash2 size={13} />
                  {copy.clearSavedBtn}
                </button>
              )}
            </div>

            <p className={local.disclaimer}>{copy.privacyNote}</p>
          </section>
        </div>
      )}

      <Snackbar snackbar={snackbar} onDismiss={dismissSnackbar} />
    </div>
  );
}
