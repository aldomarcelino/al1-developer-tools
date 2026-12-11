"use client";

import { useEffect, useRef, useState } from "react";
import {
  BriefcaseBusiness,
  Copy,
  Download,
  FilePlus2,
  FolderOpen,
  LayoutTemplate,
  Mail,
  Palette,
  PanelRightClose,
  PanelRightOpen,
  Printer,
  Redo2,
  RefreshCw,
  Save,
  Sparkles,
  Trash2,
  Undo2,
  Upload,
  User,
  Wand2,
} from "lucide-react";
import { ToolHeader } from "@/components/cummon/tool-header";
import { ActionButton } from "@/components/ui/action-button";
import { Snackbar } from "@/components/ui/snackbar";
import { useSnackbar } from "@/hooks/use-snackbar";
import { trackToolUsed } from "@/lib/browser/analytics";
import { useI18n } from "@/lib/i18n/context";
import { findPreviousCompanyReferences, reviewCoverLetter } from "../lib/analyzer";
import {
  buildExportFilename,
  exportToDocxBlob,
  exportToPdfBytes,
  exportToPlainText,
  validateImportedCoverLetterJson,
} from "../lib/export";
import {
  CONTENT_TEMPLATE_IDS,
  createBlankCoverLetter,
  createExampleCoverLetter,
  DEFAULT_STYLING,
  VISUAL_TEMPLATES,
} from "../lib/presets";
import { parseResumeTextForImport, type ParsedResumeCandidate } from "../lib/resume-import";
import {
  clearAllCoverLetterStorage,
  loadApplicantProfile,
  loadSavedCoverLetters,
  persistApplicantProfile,
  persistCoverLetters,
} from "../lib/storage";
import type {
  CareerSituation,
  ContentTemplateId,
  CoverLetterDocument,
  DocumentLanguage,
  DocumentSectionId,
  LengthOption,
  ToneOption,
} from "../lib/types";
import {
  buildGreeting,
  buildSignOff,
  generateCoverLetterSections,
  generateSectionBody,
} from "../lib/writing-engine";
import { ContextualPanel } from "./contextual-panel";
import { DocumentPreview } from "./document-preview";
import local from "../styles.module.css";

type SidebarTab = "guided" | "personal" | "job" | "templates" | "design";

function triggerDownload(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export function CoverLetterWorkspace() {
  const { locale, t } = useI18n();
  const copy = t.coverLetterBuilder;
  const { snackbar, showSnackbar, dismissSnackbar } = useSnackbar();
  const importJsonRef = useRef<HTMLInputElement | null>(null);
  const importResumeTxtRef = useRef<HTMLInputElement | null>(null);

  const [hasStarted, setHasStarted] = useState(false);
  const [savedDocs, setSavedDocs] = useState<CoverLetterDocument[]>([]);
  const [doc, setDoc] = useState<CoverLetterDocument>(() =>
    createBlankCoverLetter(`doc-${Date.now()}`, locale === "id" ? "id" : "en")
  );
  const [history, setHistory] = useState<{ past: CoverLetterDocument[]; future: CoverLetterDocument[] }>({
    past: [],
    future: [],
  });

  const [sidebarTab, setSidebarTab] = useState<SidebarTab>("guided");
  const [guidedStep, setGuidedStep] = useState(1);
  const [showRightPanel, setShowRightPanel] = useState(true);
  const [mobileView, setMobileView] = useState<"edit" | "preview" | "review">("edit");
  const [showSavedDrawer, setShowSavedDrawer] = useState(false);
  const [docSearch, setDocSearch] = useState("");

  // Resume text import confirmation state
  const [resumePasteText, setResumePasteText] = useState("");
  const [parsedCandidate, setParsedCandidate] = useState<ParsedResumeCandidate | null>(null);

  // Tailor for another job modal state
  const [tailorOpen, setTailorOpen] = useState(false);
  const [tailorCompany, setTailorCompany] = useState("");
  const [tailorRole, setTailorRole] = useState("");
  const [tailorJd, setTailorJd] = useState("");

  useEffect(() => {
    setSavedDocs(loadSavedCoverLetters());
  }, []);

  const updateDoc = (
    updater: (prev: CoverLetterDocument) => CoverLetterDocument,
    recordHistory = true
  ) => {
    setDoc((prev) => {
      const next = { ...updater(prev), updatedAt: new Date().toISOString() };
      if (recordHistory) {
        setHistory((h) => ({ past: [...h.past.slice(-20), prev], future: [] }));
      }
      return next;
    });
  };

  const handleSaveCurrent = () => {
    const nextList = [doc, ...savedDocs.filter((d) => d.id !== doc.id)];
    setSavedDocs(nextList);
    persistCoverLetters(nextList);
    showSnackbar(copy.savedDocMsg);
  };

  const handleSaveProfile = () => {
    persistApplicantProfile({
      schemaVersion: 1,
      updatedAt: new Date().toISOString(),
      applicant: doc.applicant,
      background: doc.background,
    });
    showSnackbar(copy.savedProfileMsg);
  };

  const handleLoadProfile = () => {
    const prof = loadApplicantProfile();
    if (!prof) {
      showSnackbar(copy.noProfileMsg, "info");
      return;
    }
    updateDoc((prev) => ({
      ...prev,
      applicant: prof.applicant,
      background: prof.background,
    }));
    showSnackbar(copy.loadedProfileMsg);
  };

  const startGuided = () => {
    const fresh = createBlankCoverLetter(`doc-${Date.now()}`, locale === "id" ? "id" : "en");
    const prof = loadApplicantProfile();
    if (prof) {
      fresh.applicant = prof.applicant;
      fresh.background = prof.background;
    }
    setDoc(fresh);
    setSidebarTab("guided");
    setGuidedStep(1);
    setHasStarted(true);
    trackToolUsed("cover-letter-builder");
  };

  const startFromTemplate = (templateId = doc.styling.visualTemplate) => {
    const fresh = createBlankCoverLetter(`doc-${Date.now()}`, locale === "id" ? "id" : "en");
    fresh.styling.visualTemplate = templateId;
    fresh.sections = generateCoverLetterSections(fresh, true);
    setDoc(fresh);
    setSidebarTab("templates");
    setHasStarted(true);
    trackToolUsed("cover-letter-builder");
  };

  const startFromScratch = () => {
    const fresh = createBlankCoverLetter(`doc-${Date.now()}`, locale === "id" ? "id" : "en");
    setDoc(fresh);
    setSidebarTab("personal");
    setHasStarted(true);
    trackToolUsed("cover-letter-builder");
  };

  const startExample = () => {
    const ex = createExampleCoverLetter(locale === "id" ? "id" : "en");
    ex.greeting = buildGreeting(ex);
    ex.signOff = buildSignOff(ex);
    ex.sections = generateCoverLetterSections(ex, true);
    setDoc(ex);
    setSidebarTab("guided");
    setGuidedStep(5);
    setHasStarted(true);
    trackToolUsed("cover-letter-builder");
  };

  const handleGenerateDraft = (force = false) => {
    updateDoc((prev) => {
      const updated = {
        ...prev,
        greeting: buildGreeting(prev),
        signOff: buildSignOff(prev),
      };
      updated.sections = generateCoverLetterSections(updated, force);
      return updated;
    });
    showSnackbar(copy.generatedDraftMsg);
  };

  const handleExportCheck = (): boolean => {
    const rev = reviewCoverLetter(doc);
    if (rev.unresolvedPlaceholders.length > 0) {
      return window.confirm(
        copy.unresolvedWarningConfirm.replace(
          "{items}",
          rev.unresolvedPlaceholders.join(", ")
        )
      );
    }
    return true;
  };

  const handleExportPdf = async () => {
    if (!handleExportCheck()) return;
    const bytes = await exportToPdfBytes(doc);
    triggerDownload(
      new Blob([new Uint8Array(bytes)], { type: "application/pdf" }),
      buildExportFilename(doc, "pdf")
    );
    showSnackbar(copy.exportedPdfMsg);
  };

  const handleExportDocx = async () => {
    if (!handleExportCheck()) return;
    const blob = await exportToDocxBlob(doc);
    triggerDownload(blob, buildExportFilename(doc, "docx"));
    showSnackbar(copy.exportedDocxMsg);
  };

  const handleExportTxt = () => {
    const txt = exportToPlainText(doc);
    triggerDownload(
      new Blob([txt], { type: "text/plain;charset=utf-8" }),
      buildExportFilename(doc, "txt")
    );
    showSnackbar(copy.exportedTxtMsg);
  };

  const handleCopyPlain = async () => {
    try {
      await navigator.clipboard.writeText(exportToPlainText(doc));
      showSnackbar(copy.copiedMsg);
    } catch {
      showSnackbar(copy.copyFailedMsg, "error");
    }
  };

  const handleTailorApply = () => {
    const oldCompany = doc.job.companyName;
    const oldRole = doc.job.targetJobTitle;
    const prevRefs = findPreviousCompanyReferences(doc, oldCompany, oldRole);

    const duplicated: CoverLetterDocument = {
      ...doc,
      id: `doc-${Date.now()}`,
      title: `${tailorRole || doc.job.targetJobTitle} - ${tailorCompany || copy.newCompanyLabel}`,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
      job: {
        ...doc.job,
        companyName: tailorCompany.trim() || doc.job.companyName,
        targetJobTitle: tailorRole.trim() || doc.job.targetJobTitle,
        jobDescription: tailorJd.trim() || doc.job.jobDescription,
        hiringManagerName: "",
      },
    };
    duplicated.greeting = buildGreeting(duplicated);
    duplicated.sections = generateCoverLetterSections(duplicated, false);

    // Save original first if not yet saved
    const withOrig = [doc, ...savedDocs.filter((d) => d.id !== doc.id)];
    setSavedDocs(withOrig);
    persistCoverLetters(withOrig);

    setDoc(duplicated);
    setTailorOpen(false);
    setTailorCompany("");
    setTailorRole("");
    setTailorJd("");

    if (prevRefs.length > 0) {
      showSnackbar(
        copy.tailorPrevRefsNotice.replace("{count}", String(prevRefs.length)),
        "info"
      );
    } else {
      showSnackbar(copy.tailoredSuccessMsg);
    }
  };

  const filteredSavedDocs = savedDocs.filter((d) => {
    const q = docSearch.trim().toLowerCase();
    if (!q) return true;
    return (
      d.title.toLowerCase().includes(q) ||
      d.job.companyName.toLowerCase().includes(q) ||
      d.job.targetJobTitle.toLowerCase().includes(q)
    );
  });

  return (
    <div className="workspace-page page-width">
      <ToolHeader
        toolSlug="cover-letter-builder"
        title={copy.title}
        icon={<Mail size={24} />}
      />

      {!hasStarted ? (
        <div className={local.emptyState}>
          <div className={local.emptyGeo} aria-hidden="true">
            <div className={local.geoSheet}>
              <div className={local.geoLine} style={{ width: "60%" }} />
              <div className={local.geoLineMuted} style={{ width: "90%" }} />
              <div className={local.geoLineMuted} style={{ width: "80%" }} />
              <div className={local.geoLineMuted} style={{ width: "70%" }} />
            </div>
            <div className={local.geoSheet} style={{ background: "var(--palette-lilac)", transform: "rotate(4deg)" }}>
              <div className={local.geoLine} style={{ width: "50%" }} />
              <div className={local.geoLineMuted} style={{ width: "85%" }} />
              <div className={local.geoLineMuted} style={{ width: "75%" }} />
            </div>
          </div>

          <h2 className={local.emptyTitle}>{copy.emptyHeadline}</h2>
          <p className={local.emptyDesc}>{copy.emptyDescription}</p>

          <div className={local.emptyActions}>
            <ActionButton type="button" variant="primary" onClick={startGuided}>
              <Wand2 size={16} />
              {copy.btnBuildGuided}
            </ActionButton>
            <ActionButton type="button" variant="secondary" onClick={() => startFromTemplate()}>
              <LayoutTemplate size={16} />
              {copy.btnBrowseTemplates}
            </ActionButton>
            <ActionButton type="button" variant="secondary" onClick={startFromScratch}>
              <FilePlus2 size={16} />
              {copy.btnStartScratch}
            </ActionButton>
            <ActionButton type="button" variant="secondary" onClick={startExample}>
              <Sparkles size={16} />
              {copy.btnTryExample}
            </ActionButton>
          </div>

          {/* Interactive Template Thumbnails */}
          <div className={local.templateStrip}>
            {VISUAL_TEMPLATES.map((tpl) => (
              <button
                key={tpl.id}
                type="button"
                className={local.templateThumb}
                onClick={() => startFromTemplate(tpl.id)}
              >
                <strong style={{ fontSize: "13px" }}>
                  {locale === "id" ? tpl.nameId : tpl.nameEn}
                </strong>
                <span style={{ fontSize: "11px", color: "var(--muted)" }}>
                  {locale === "id" ? tpl.descId : tpl.descEn}
                </span>
              </button>
            ))}
          </div>

          {savedDocs.length > 0 && (
            <div style={{ display: "grid", gap: "8px", width: "100%", maxWidth: "540px", marginTop: "8px" }}>
              <strong style={{ fontSize: "13px" }}>{copy.savedDocsTitle}</strong>
              {savedDocs.slice(0, 4).map((d) => (
                <div
                  key={d.id}
                  style={{ display: "flex", alignItems: "center", justifyContent: "space-between", padding: "8px 12px", borderRadius: "10px", border: "1px solid var(--border)", background: "var(--surface-inset)" }}
                >
                  <span style={{ fontSize: "13px", fontWeight: 600 }}>{d.title}</span>
                  <button
                    type="button"
                    className={local.btnSmall}
                    onClick={() => {
                      setDoc(d);
                      setHasStarted(true);
                    }}
                  >
                    <FolderOpen size={13} />
                    {copy.openDocLabel}
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>
      ) : (
        <div className={local.workspace}>
          {/* Top Toolbar */}
          <div className={`${local.topBar} ${local.noPrint}`}>
            <div className={local.row}>
              <input
                className={local.input}
                style={{ width: "220px" }}
                value={doc.title}
                onChange={(e) => updateDoc((p) => ({ ...p, title: e.target.value }), false)}
                aria-label={copy.docTitleLabel}
              />
              <button
                type="button"
                className={local.btnSmall}
                disabled={history.past.length === 0}
                onClick={() => {
                  const prev = history.past[history.past.length - 1];
                  if (!prev) return;
                  setHistory((h) => ({ past: h.past.slice(0, -1), future: [doc, ...h.future] }));
                  setDoc(prev);
                }}
                aria-label={copy.undoLabel}
              >
                <Undo2 size={14} />
              </button>
              <button
                type="button"
                className={local.btnSmall}
                disabled={history.future.length === 0}
                onClick={() => {
                  const next = history.future[0];
                  if (!next) return;
                  setHistory((h) => ({ past: [...h.past, doc], future: h.future.slice(1) }));
                  setDoc(next);
                }}
                aria-label={copy.redoLabel}
              >
                <Redo2 size={14} />
              </button>
              <button type="button" className={local.btnSmall} onClick={handleSaveCurrent}>
                <Save size={13} />
                {copy.saveDocBtn}
              </button>
              <button
                type="button"
                className={local.btnSmall}
                onClick={() => setShowSavedDrawer((p) => !p)}
              >
                <FolderOpen size={13} />
                {copy.savedDocsBtn} ({savedDocs.length})
              </button>
              <button
                type="button"
                className={local.btnSmall}
                onClick={() => setTailorOpen((p) => !p)}
              >
                <Copy size={13} />
                {copy.tailorBtn}
              </button>
            </div>

            <div className={local.row}>
              <ActionButton type="button" variant="primary" onClick={handleExportPdf}>
                <Download size={14} />
                PDF
              </ActionButton>
              <ActionButton type="button" variant="secondary" onClick={handleExportDocx}>
                <Download size={14} />
                DOCX
              </ActionButton>
              <button type="button" className={local.btnSmall} onClick={handleExportTxt}>
                TXT
              </button>
              <button type="button" className={local.btnSmall} onClick={handleCopyPlain}>
                <Copy size={13} />
                {copy.copyTextBtn}
              </button>
              <button
                type="button"
                className={local.btnSmall}
                onClick={() => window.print()}
                aria-label={copy.printBtn}
              >
                <Printer size={13} />
              </button>
              <button
                type="button"
                className={local.btnSmall}
                onClick={() => setShowRightPanel((p) => !p)}
                aria-label={copy.toggleContextPanel}
              >
                {showRightPanel ? <PanelRightClose size={14} /> : <PanelRightOpen size={14} />}
              </button>
            </div>
          </div>

          {/* Tailor for Another Job Drawer */}
          {tailorOpen && (
            <section className={`${local.panel} ${local.noPrint}`}>
              <h3 className={local.panelTitle}>{copy.tailorTitle}</h3>
              <p className={local.disclaimer}>{copy.tailorDesc}</p>
              <div className={local.fieldGrid}>
                <label className={local.field}>
                  <span>{copy.newCompanyLabel}</span>
                  <input
                    className={local.input}
                    value={tailorCompany}
                    onChange={(e) => setTailorCompany(e.target.value)}
                  />
                </label>
                <label className={local.field}>
                  <span>{copy.newRoleLabel}</span>
                  <input
                    className={local.input}
                    value={tailorRole}
                    onChange={(e) => setTailorRole(e.target.value)}
                  />
                </label>
              </div>
              <label className={local.field}>
                <span>{copy.newJdLabel}</span>
                <textarea
                  className={local.textarea}
                  value={tailorJd}
                  onChange={(e) => setTailorJd(e.target.value)}
                />
              </label>
              <div className={local.row}>
                <ActionButton type="button" variant="primary" onClick={handleTailorApply}>
                  {copy.tailorConfirmBtn}
                </ActionButton>
                <button type="button" className={local.btnSmall} onClick={() => setTailorOpen(false)}>
                  {copy.cancelBtn}
                </button>
              </div>
            </section>
          )}

          {/* Saved Documents Drawer */}
          {showSavedDrawer && (
            <section className={`${local.panel} ${local.noPrint}`}>
              <div className={local.row} style={{ justifyContent: "space-between" }}>
                <strong style={{ fontSize: "14px" }}>{copy.savedDocsTitle}</strong>
                <div className={local.row}>
                  <input
                    className={local.input}
                    style={{ width: "180px" }}
                    placeholder={copy.searchDocsPh}
                    value={docSearch}
                    onChange={(e) => setDocSearch(e.target.value)}
                  />
                  <button
                    type="button"
                    className={local.btnSmall}
                    onClick={() => {
                      const json = JSON.stringify(doc, null, 2);
                      triggerDownload(
                        new Blob([json], { type: "application/json" }),
                        buildExportFilename(doc, "json")
                      );
                    }}
                  >
                    <Download size={13} />
                    JSON
                  </button>
                  <input
                    ref={importJsonRef}
                    type="file"
                    accept="application/json,.json"
                    hidden
                    onChange={async (e) => {
                      const f = e.target.files?.[0];
                      e.target.value = "";
                      if (!f) return;
                      try {
                        const imported = validateImportedCoverLetterJson(await f.text());
                        setDoc(imported);
                        showSnackbar(copy.importedJsonMsg);
                      } catch {
                        showSnackbar(copy.importErrorMsg, "error");
                      }
                    }}
                  />
                  <button
                    type="button"
                    className={local.btnSmall}
                    onClick={() => importJsonRef.current?.click()}
                  >
                    <Upload size={13} />
                    {copy.importJsonBtn}
                  </button>
                  <button
                    type="button"
                    className={local.btnSmall}
                    onClick={() => {
                      clearAllCoverLetterStorage();
                      setSavedDocs([]);
                      showSnackbar(copy.clearedStorageMsg);
                    }}
                  >
                    <Trash2 size={13} />
                    {copy.clearAllStorageBtn}
                  </button>
                </div>
              </div>
              {filteredSavedDocs.map((d) => (
                <div
                  key={d.id}
                  style={{ display: "flex", alignItems: "center", justifyContent: "space-between", padding: "8px 12px", borderRadius: "10px", border: "1px solid var(--border)", background: "var(--surface-inset)" }}
                >
                  <div>
                    <strong style={{ fontSize: "13px" }}>{d.title}</strong>
                    <div style={{ fontSize: "11px", color: "var(--muted)" }}>
                      {d.job.companyName || "-"} • {d.language.toUpperCase()} • {d.updatedAt.slice(0, 10)}
                    </div>
                  </div>
                  <div className={local.row}>
                    <button
                      type="button"
                      className={local.btnSmall}
                      onClick={() => {
                        setDoc(d);
                        setShowSavedDrawer(false);
                      }}
                    >
                      {copy.openDocLabel}
                    </button>
                    <button
                      type="button"
                      className={local.btnSmall}
                      onClick={() => {
                        const next = savedDocs.filter((x) => x.id !== d.id);
                        setSavedDocs(next);
                        persistCoverLetters(next);
                      }}
                      aria-label={copy.deleteDocLabel}
                    >
                      <Trash2 size={13} />
                    </button>
                  </div>
                </div>
              ))}
              <p className={local.disclaimer}>{copy.privacyNotice}</p>
            </section>
          )}

          {/* Mobile Mode Switcher */}
          <div className={`${local.row} ${local.noPrint}`}>
            {(
              [
                ["edit", copy.mobileEdit],
                ["preview", copy.mobilePreview],
                ["review", copy.mobileReview],
              ] as const
            ).map(([m, label]) => (
              <button
                key={m}
                type="button"
                className={`${local.btnSmall} ${mobileView === m ? local.btnActive : ""}`}
                onClick={() => setMobileView(m)}
              >
                {label}
              </button>
            ))}
          </div>

          {/* 3-Column Studio Grid */}
          <div
            className={`${local.studioGrid} ${!showRightPanel ? local.studioGridNoRight : ""}`}
          >
            {/* Left Sidebar + Active Form */}
            <div style={{ display: "grid", gap: "14px" }} className={local.noPrint}>
              <nav className={local.sidebar} aria-label={copy.sidebarAria}>
                {(
                  [
                    ["guided", copy.navGuided, Wand2],
                    ["personal", copy.navPersonal, User],
                    ["job", copy.navJob, BriefcaseBusiness],
                    ["templates", copy.navTemplates, LayoutTemplate],
                    ["design", copy.navDesign, Palette],
                  ] as const
                ).map(([id, label, Icon]) => (
                  <button
                    key={id}
                    type="button"
                    className={`${local.navBtn} ${sidebarTab === id ? local.navBtnActive : ""}`}
                    onClick={() => setSidebarTab(id)}
                  >
                    <Icon size={15} />
                    {label}
                  </button>
                ))}
              </nav>

              {/* Active Left Form Panel */}
              <section className={local.panel}>
                {sidebarTab === "guided" && (
                  <div style={{ display: "grid", gap: "12px" }}>
                    <div className={local.row} style={{ justifyContent: "space-between" }}>
                      <strong style={{ fontSize: "13px" }}>
                        {copy.stepLabel} {guidedStep} / 5
                      </strong>
                      <div className={local.row}>
                        <button
                          type="button"
                          className={local.btnSmall}
                          disabled={guidedStep <= 1}
                          onClick={() => setGuidedStep((s) => Math.max(1, s - 1))}
                        >
                          {copy.prevStep}
                        </button>
                        <button
                          type="button"
                          className={local.btnSmall}
                          disabled={guidedStep >= 5}
                          onClick={() => setGuidedStep((s) => Math.min(5, s + 1))}
                        >
                          {copy.nextStep}
                        </button>
                      </div>
                    </div>

                    {guidedStep === 1 && (
                      <>
                        <label className={local.field}>
                          <span>{copy.fullNameLabel}</span>
                          <input
                            className={local.input}
                            value={doc.applicant.fullName}
                            onChange={(e) =>
                              updateDoc((p) => ({
                                ...p,
                                applicant: { ...p.applicant, fullName: e.target.value },
                              }))
                            }
                          />
                        </label>
                        <label className={local.field}>
                          <span>{copy.profTitleLabel}</span>
                          <input
                            className={local.input}
                            value={doc.applicant.professionalTitle}
                            onChange={(e) =>
                              updateDoc((p) => ({
                                ...p,
                                applicant: { ...p.applicant, professionalTitle: e.target.value },
                              }))
                            }
                          />
                        </label>
                        <label className={local.field}>
                          <span>{copy.emailLabel}</span>
                          <input
                            className={local.input}
                            value={doc.applicant.email}
                            onChange={(e) =>
                              updateDoc((p) => ({
                                ...p,
                                applicant: { ...p.applicant, email: e.target.value },
                              }))
                            }
                          />
                        </label>
                      </>
                    )}

                    {guidedStep === 2 && (
                      <>
                        <label className={local.field}>
                          <span>{copy.companyNameLabel}</span>
                          <input
                            className={local.input}
                            value={doc.job.companyName}
                            onChange={(e) =>
                              updateDoc((p) => ({
                                ...p,
                                job: { ...p.job, companyName: e.target.value },
                              }))
                            }
                          />
                        </label>
                        <label className={local.field}>
                          <span>{copy.targetRoleLabel}</span>
                          <input
                            className={local.input}
                            value={doc.job.targetJobTitle}
                            onChange={(e) =>
                              updateDoc((p) => ({
                                ...p,
                                job: { ...p.job, targetJobTitle: e.target.value },
                              }))
                            }
                          />
                        </label>
                        <label className={local.field}>
                          <span>{copy.hiringManagerLabel}</span>
                          <input
                            className={local.input}
                            value={doc.job.hiringManagerName}
                            onChange={(e) =>
                              updateDoc((p) => ({
                                ...p,
                                job: { ...p.job, hiringManagerName: e.target.value },
                              }))
                            }
                          />
                        </label>
                        <label className={local.field}>
                          <span>{copy.jobDescriptionLabel}</span>
                          <textarea
                            className={local.textarea}
                            value={doc.job.jobDescription}
                            onChange={(e) =>
                              updateDoc((p) => ({
                                ...p,
                                job: { ...p.job, jobDescription: e.target.value },
                              }))
                            }
                          />
                        </label>
                      </>
                    )}

                    {guidedStep === 3 && (
                      <>
                        <label className={local.field}>
                          <span>{copy.educationLabel}</span>
                          <input
                            className={local.input}
                            value={doc.background.education}
                            onChange={(e) =>
                              updateDoc((p) => ({
                                ...p,
                                background: { ...p.background, education: e.target.value },
                              }))
                            }
                          />
                        </label>
                        <label className={local.field}>
                          <span>{copy.techSkillsLabel}</span>
                          <input
                            className={local.input}
                            placeholder="HTML, CSS, JavaScript"
                            value={doc.background.technicalSkills.join(", ")}
                            onChange={(e) =>
                              updateDoc((p) => ({
                                ...p,
                                background: {
                                  ...p.background,
                                  technicalSkills: e.target.value
                                    .split(",")
                                    .map((s) => s.trim())
                                    .filter(Boolean),
                                },
                              }))
                            }
                          />
                        </label>
                        <label className={local.field}>
                          <span>{copy.softSkillsLabel}</span>
                          <input
                            className={local.input}
                            value={doc.background.softSkills.join(", ")}
                            onChange={(e) =>
                              updateDoc((p) => ({
                                ...p,
                                background: {
                                  ...p.background,
                                  softSkills: e.target.value
                                    .split(",")
                                    .map((s) => s.trim())
                                    .filter(Boolean),
                                },
                              }))
                            }
                          />
                        </label>
                      </>
                    )}

                    {guidedStep === 4 && (
                      <>
                        <label className={local.field}>
                          <span>{copy.whyRoleLabel}</span>
                          <textarea
                            className={local.textarea}
                            value={doc.motivation.whyRole}
                            onChange={(e) =>
                              updateDoc((p) => ({
                                ...p,
                                motivation: { ...p.motivation, whyRole: e.target.value },
                              }))
                            }
                          />
                        </label>
                        <label className={local.field}>
                          <span>{copy.whyCompanyLabel}</span>
                          <textarea
                            className={local.textarea}
                            value={doc.motivation.whyCompany}
                            onChange={(e) =>
                              updateDoc((p) => ({
                                ...p,
                                motivation: { ...p.motivation, whyCompany: e.target.value },
                              }))
                            }
                          />
                        </label>
                      </>
                    )}

                    {guidedStep === 5 && (
                      <>
                        <label className={local.field}>
                          <span>{copy.docLanguageLabel}</span>
                          <select
                            className={local.select}
                            value={doc.language}
                            onChange={(e) =>
                              updateDoc((p) => ({
                                ...p,
                                language: e.target.value as DocumentLanguage,
                              }))
                            }
                          >
                            <option value="en">English</option>
                            <option value="id">Bahasa Indonesia</option>
                          </select>
                        </label>
                        <label className={local.field}>
                          <span>{copy.toneLabel}</span>
                          <select
                            className={local.select}
                            value={doc.tone}
                            onChange={(e) =>
                              updateDoc((p) => ({ ...p, tone: e.target.value as ToneOption }))
                            }
                          >
                            <option value="professional">{copy.toneProfessional}</option>
                            <option value="formal">{copy.toneFormal}</option>
                            <option value="confident">{copy.toneConfident}</option>
                            <option value="friendly">{copy.toneFriendly}</option>
                            <option value="concise">{copy.toneConcise}</option>
                            <option value="enthusiastic">{copy.toneEnthusiastic}</option>
                          </select>
                        </label>
                        <label className={local.field}>
                          <span>{copy.lengthLabel}</span>
                          <select
                            className={local.select}
                            value={doc.length}
                            onChange={(e) =>
                              updateDoc((p) => ({ ...p, length: e.target.value as LengthOption }))
                            }
                          >
                            <option value="short">{copy.lengthShort}</option>
                            <option value="standard">{copy.lengthStandard}</option>
                            <option value="detailed">{copy.lengthDetailed}</option>
                          </select>
                        </label>
                        <label className={local.field}>
                          <span>{copy.situationLabel}</span>
                          <select
                            className={local.select}
                            value={doc.careerSituation}
                            onChange={(e) =>
                              updateDoc((p) => ({
                                ...p,
                                careerSituation: e.target.value as CareerSituation,
                              }))
                            }
                          >
                            <option value="fresh-graduate">{copy.sitFreshGrad}</option>
                            <option value="internship">{copy.sitInternship}</option>
                            <option value="experienced">{copy.sitExperienced}</option>
                            <option value="career-switcher">{copy.sitSwitcher}</option>
                            <option value="returning">{copy.sitReturning}</option>
                            <option value="leadership">{copy.sitLeadership}</option>
                          </select>
                        </label>
                        <ActionButton
                          type="button"
                          variant="primary"
                          onClick={() => handleGenerateDraft(false)}
                        >
                          <RefreshCw size={14} />
                          {copy.generateDraftBtn}
                        </ActionButton>
                      </>
                    )}
                  </div>
                )}

                {sidebarTab === "personal" && (
                  <div style={{ display: "grid", gap: "10px" }}>
                    <div className={local.row}>
                      <button type="button" className={local.btnSmall} onClick={handleSaveProfile}>
                        {copy.saveProfileBtn}
                      </button>
                      <button type="button" className={local.btnSmall} onClick={handleLoadProfile}>
                        {copy.loadProfileBtn}
                      </button>
                    </div>
                    <label className={local.field}>
                      <span>{copy.fullNameLabel}</span>
                      <input
                        className={local.input}
                        value={doc.applicant.fullName}
                        onChange={(e) =>
                          updateDoc((p) => ({
                            ...p,
                            applicant: { ...p.applicant, fullName: e.target.value },
                          }))
                        }
                      />
                    </label>
                    <label className={local.field}>
                      <span>{copy.phoneLabel}</span>
                      <input
                        className={local.input}
                        value={doc.applicant.phone}
                        onChange={(e) =>
                          updateDoc((p) => ({
                            ...p,
                            applicant: { ...p.applicant, phone: e.target.value },
                          }))
                        }
                      />
                    </label>
                    <label className={local.field}>
                      <span>{copy.locationLabel}</span>
                      <input
                        className={local.input}
                        value={doc.applicant.location}
                        onChange={(e) =>
                          updateDoc((p) => ({
                            ...p,
                            applicant: { ...p.applicant, location: e.target.value },
                          }))
                        }
                      />
                    </label>
                    <label className={local.field}>
                      <span>LinkedIn</span>
                      <input
                        className={local.input}
                        value={doc.applicant.linkedin}
                        onChange={(e) =>
                          updateDoc((p) => ({
                            ...p,
                            applicant: { ...p.applicant, linkedin: e.target.value },
                          }))
                        }
                      />
                    </label>

                    {/* Resume Paste / TXT Import */}
                    <div style={{ paddingTop: "8px", borderTop: "1px solid var(--border)", display: "grid", gap: "8px" }}>
                      <strong style={{ fontSize: "12px" }}>{copy.resumeImportTitle}</strong>
                      <textarea
                        className={local.textarea}
                        placeholder={copy.resumePastePh}
                        value={resumePasteText}
                        onChange={(e) => setResumePasteText(e.target.value)}
                      />
                      <div className={local.row}>
                        <button
                          type="button"
                          className={local.btnSmall}
                          disabled={!resumePasteText.trim()}
                          onClick={() =>
                            setParsedCandidate(parseResumeTextForImport(resumePasteText))
                          }
                        >
                          {copy.parseResumeBtn}
                        </button>
                        <input
                          ref={importResumeTxtRef}
                          type="file"
                          accept=".txt,text/plain"
                          hidden
                          onChange={async (e) => {
                            const f = e.target.files?.[0];
                            e.target.value = "";
                            if (!f) return;
                            const txt = await f.text();
                            setResumePasteText(txt);
                            setParsedCandidate(parseResumeTextForImport(txt));
                          }}
                        />
                        <button
                          type="button"
                          className={local.btnSmall}
                          onClick={() => importResumeTxtRef.current?.click()}
                        >
                          {copy.uploadTxtBtn}
                        </button>
                      </div>
                      {parsedCandidate && (
                        <div className={local.guidanceBox}>
                          <div>
                            <strong>{parsedCandidate.fullName || "-"}</strong> ({parsedCandidate.email || "-"})
                          </div>
                          <div>Skills: {parsedCandidate.skills.join(", ") || "-"}</div>
                          <button
                            type="button"
                            className={local.btnSmall}
                            style={{ marginTop: "6px" }}
                            onClick={() => {
                              updateDoc((p) => ({
                                ...p,
                                applicant: {
                                  ...p.applicant,
                                  fullName: parsedCandidate.fullName || p.applicant.fullName,
                                  email: parsedCandidate.email || p.applicant.email,
                                  phone: parsedCandidate.phone || p.applicant.phone,
                                  linkedin: parsedCandidate.linkedin || p.applicant.linkedin,
                                },
                                background: {
                                  ...p.background,
                                  education: parsedCandidate.education || p.background.education,
                                  technicalSkills: Array.from(
                                    new Set([...p.background.technicalSkills, ...parsedCandidate.skills])
                                  ),
                                },
                              }));
                              setParsedCandidate(null);
                              showSnackbar(copy.appliedImportMsg);
                            }}
                          >
                            {copy.confirmApplyImport}
                          </button>
                        </div>
                      )}
                    </div>
                  </div>
                )}

                {sidebarTab === "job" && (
                  <div style={{ display: "grid", gap: "10px" }}>
                    <label className={local.field}>
                      <span>{copy.companyNameLabel}</span>
                      <input
                        className={local.input}
                        value={doc.job.companyName}
                        onChange={(e) =>
                          updateDoc((p) => ({ ...p, job: { ...p.job, companyName: e.target.value } }))
                        }
                      />
                    </label>
                    <label className={local.field}>
                      <span>{copy.targetRoleLabel}</span>
                      <input
                        className={local.input}
                        value={doc.job.targetJobTitle}
                        onChange={(e) =>
                          updateDoc((p) => ({ ...p, job: { ...p.job, targetJobTitle: e.target.value } }))
                        }
                      />
                    </label>
                    <label className={local.field}>
                      <span>{copy.jobDescriptionLabel}</span>
                      <textarea
                        className={local.textarea}
                        style={{ minHeight: "160px" }}
                        value={doc.job.jobDescription}
                        onChange={(e) =>
                          updateDoc((p) => ({ ...p, job: { ...p.job, jobDescription: e.target.value } }))
                        }
                      />
                    </label>
                  </div>
                )}

                {sidebarTab === "templates" && (
                  <div style={{ display: "grid", gap: "10px" }}>
                    <strong style={{ fontSize: "12px" }}>{copy.visualTemplatesLabel}</strong>
                    {VISUAL_TEMPLATES.map((tpl) => (
                      <button
                        key={tpl.id}
                        type="button"
                        className={`${local.templateThumb} ${
                          doc.styling.visualTemplate === tpl.id ? local.templateThumbActive : ""
                        }`}
                        onClick={() =>
                          updateDoc((p) => ({
                            ...p,
                            styling: {
                              ...p.styling,
                              visualTemplate: tpl.id,
                              fontFamily: tpl.defaultFont,
                              headerAlign: tpl.defaultHeaderAlign,
                            },
                          }))
                        }
                      >
                        <strong style={{ fontSize: "12px" }}>
                          {locale === "id" ? tpl.nameId : tpl.nameEn}
                        </strong>
                        <span style={{ fontSize: "11px" }}>
                          {locale === "id" ? tpl.descId : tpl.descEn}
                        </span>
                      </button>
                    ))}
                    <label className={local.field}>
                      <span>{copy.contentStructureLabel}</span>
                      <select
                        className={local.select}
                        value={doc.contentTemplate}
                        onChange={(e) =>
                          updateDoc((p) => ({
                            ...p,
                            contentTemplate: e.target.value as ContentTemplateId,
                          }))
                        }
                      >
                        {CONTENT_TEMPLATE_IDS.map((cid) => (
                          <option key={cid} value={cid}>
                            {cid}
                          </option>
                        ))}
                      </select>
                    </label>
                  </div>
                )}

                {sidebarTab === "design" && (
                  <div style={{ display: "grid", gap: "10px" }}>
                    <label className={local.field}>
                      <span>{copy.fontFamilyLabel}</span>
                      <select
                        className={local.select}
                        value={doc.styling.fontFamily}
                        onChange={(e) =>
                          updateDoc((p) => ({
                            ...p,
                            styling: {
                              ...p.styling,
                              fontFamily: e.target.value as "sans" | "serif" | "mono",
                            },
                          }))
                        }
                      >
                        <option value="sans">Sans-serif (Manrope / Helvetica)</option>
                        <option value="serif">Serif (Times / Georgia)</option>
                        <option value="mono">Monospace</option>
                      </select>
                    </label>
                    <label className={local.field}>
                      <span>{copy.paperSizeLabel}</span>
                      <select
                        className={local.select}
                        value={doc.styling.paperSize}
                        onChange={(e) =>
                          updateDoc((p) => ({
                            ...p,
                            styling: { ...p.styling, paperSize: e.target.value as "a4" | "letter" },
                          }))
                        }
                      >
                        <option value="a4">A4</option>
                        <option value="letter">US Letter</option>
                      </select>
                    </label>
                    <label className={local.field}>
                      <span>{copy.accentColorLabel}</span>
                      <select
                        className={local.select}
                        value={doc.styling.accentToken}
                        onChange={(e) =>
                          updateDoc((p) => ({
                            ...p,
                            styling: {
                              ...p.styling,
                              accentToken: e.target.value as "ink" | "orange" | "green" | "lilac",
                            },
                          }))
                        }
                      >
                        <option value="ink">Ink</option>
                        <option value="orange">Orange</option>
                        <option value="green">Green</option>
                        <option value="lilac">Lilac</option>
                      </select>
                    </label>
                    <label className={local.field}>
                      <span>{copy.fontSizeLabel} ({doc.styling.fontSizePt}pt)</span>
                      <input
                        type="range"
                        min={9}
                        max={13}
                        step={0.5}
                        value={doc.styling.fontSizePt}
                        onChange={(e) =>
                          updateDoc((p) => ({
                            ...p,
                            styling: { ...p.styling, fontSizePt: Number(e.target.value) },
                          }))
                        }
                      />
                    </label>
                    <button
                      type="button"
                      className={local.btnSmall}
                      onClick={() => updateDoc((p) => ({ ...p, styling: DEFAULT_STYLING }))}
                    >
                      {copy.resetStylingBtn}
                    </button>
                  </div>
                )}
              </section>
            </div>

            {/* Center Live Document Preview */}
            <div style={{ display: mobileView === "review" ? "none" : "block" }}>
              <DocumentPreview
                doc={doc}
                onEditSection={(id, body) =>
                  updateDoc((p) => ({
                    ...p,
                    sections: p.sections.map((s) =>
                      s.id === id ? { ...s, body, manuallyEdited: true } : s
                    ),
                  }))
                }
                onRegenerateSection={(id: DocumentSectionId) =>
                  updateDoc((p) => ({
                    ...p,
                    sections: p.sections.map((s) =>
                      s.id === id
                        ? { ...s, body: generateSectionBody(p, id), manuallyEdited: false }
                        : s
                    ),
                  }))
                }
                onEditGreeting={(greeting) => updateDoc((p) => ({ ...p, greeting }))}
                onEditSignOff={(signOff) => updateDoc((p) => ({ ...p, signOff }))}
              />
            </div>

            {/* Right Contextual Panel */}
            {showRightPanel && (
              <div className={local.noPrint}>
                <ContextualPanel
                  doc={doc}
                  onUpdateDoc={(fn) => updateDoc(fn)}
                  onInsertParagraph={(sectionId, text) =>
                    updateDoc((p) => ({
                      ...p,
                      sections: p.sections.map((s) =>
                        s.id === sectionId ? { ...s, body: text, manuallyEdited: true } : s
                      ),
                    }))
                  }
                  onCopyText={async (text, label) => {
                    try {
                      await navigator.clipboard.writeText(text);
                      showSnackbar(`${copy.copiedLabel}: ${label}`);
                    } catch {
                      showSnackbar(copy.copyFailedMsg, "error");
                    }
                  }}
                />
              </div>
            )}
          </div>
        </div>
      )}

      <Snackbar snackbar={snackbar} onDismiss={dismissSnackbar} />
    </div>
  );
}
