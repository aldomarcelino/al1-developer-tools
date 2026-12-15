"use client";

import { useToolFile } from "@/hooks/use-tool-file";
import { TextField, TextAreaField } from "@/components/ui/text-field";
import { CustomSelect } from "@/components/ui/custom-select";
import { RangeInput } from "@/components/ui/range-input";
import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import {
  ArrowLeft,
  ClipboardCheck,
  Copy,
  Download,
  FolderOpen,
  Mail,
  Palette,
  ChevronDown,
  FileText,
  Printer,
  Redo2,
  Save,
  Trash2,
  Undo2,
  Upload,
  FilePenLine,
} from "lucide-react";
import { ActionButton } from "@/components/ui/action-button";
import { ModalDialog } from "@/components/ui/modal-dialog";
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
import {
  parseResumeTextForImport,
  type ParsedResumeCandidate,
} from "../lib/resume-import";
import {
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

type Dialog = "saved" | "export" | "design" | "review" | "tailor" | "leave";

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
  const router = useRouter();
  const copy = t.coverLetterBuilder;
  const { snackbar, showSnackbar, dismissSnackbar } = useSnackbar();
  const importJsonRef = useRef<HTMLInputElement | null>(null);
  const importResumeTxtRef = useRef<HTMLInputElement | null>(null);

  const [hasStarted, setHasStarted] = useState(false);
  const [savedDocs, setSavedDocs] = useState<CoverLetterDocument[]>([]);
  const [editor, setEditor] = useState(() => ({
    doc: createBlankCoverLetter("initial", locale),
    past: [] as CoverLetterDocument[],
    future: [] as CoverLetterDocument[],
  }));
  const { doc, past, future } = editor;
  const [baseline, setBaseline] = useState(doc);
  const [dialog, setDialog] = useState<Dialog | null>(null);
  const leaveLink = useRef<HTMLAnchorElement | null>(null);
  const [leaving, setLeaving] = useState(false);
  const hasUnsavedChanges = hasStarted && doc !== baseline;
  const [exporting, setExporting] = useState(false);
  const [isMobilePreview, setIsMobilePreview] = useState(false);
  const editorToolbar = useRef<HTMLDivElement>(null);
  const landingHeading = useRef<HTMLHeadingElement>(null);
  const [docSearch, setDocSearch] = useState("");

  // Resume text import confirmation state
  const [resumePasteText, setResumePasteText] = useState("");
  const [parsedCandidate, setParsedCandidate] = useState<ParsedResumeCandidate | null>(
    null
  );

  // Tailor for another job modal state
  const [tailorCompany, setTailorCompany] = useState("");
  const [tailorRole, setTailorRole] = useState("");
  const [tailorJd, setTailorJd] = useState("");

  useEffect(() => {
    setSavedDocs(loadSavedCoverLetters());
  }, []);

  useEffect(() => {
    if (!hasUnsavedChanges || leaving) return;

    function confirmNavigation(event: MouseEvent) {
      if (
        event.defaultPrevented ||
        event.button !== 0 ||
        event.metaKey ||
        event.ctrlKey ||
        event.shiftKey ||
        event.altKey ||
        !(event.target instanceof Element)
      )
        return;

      const link = event.target.closest<HTMLAnchorElement>("a[href]");
      if (
        !link ||
        (link.target && link.target !== "_self") ||
        link.hasAttribute("download")
      )
        return;
      const destination = new URL(link.href);
      if (
        destination.origin !== location.origin ||
        destination.pathname === location.pathname
      )
        return;

      event.preventDefault();
      leaveLink.current = link;
      setDialog("leave");
    }

    function confirmUnload(event: BeforeUnloadEvent) {
      event.preventDefault();
      event.returnValue = true;
    }

    document.addEventListener("click", confirmNavigation, true);
    window.addEventListener("beforeunload", confirmUnload);
    return () => {
      document.removeEventListener("click", confirmNavigation, true);
      window.removeEventListener("beforeunload", confirmUnload);
    };
  }, [hasUnsavedChanges, leaving]);

  useEffect(() => {
    if (!leaving) return;
    const link = leaveLink.current;
    leaveLink.current = null;
    setLeaving(false);
    if (!link) return;
    if (link.isConnected) link.click();
    else router.push(link.href);
  }, [leaving, router]);

  const updateDoc = (updater: (previous: CoverLetterDocument) => CoverLetterDocument) => {
    const updatedAt = new Date().toISOString();
    setEditor((current) => ({
      doc: { ...updater(current.doc), updatedAt },
      past: [...current.past.slice(-49), current.doc],
      future: [],
    }));
  };

  const openDocument = (next: CoverLetterDocument, saved = true) => {
    setEditor({ doc: next, past: [], future: [] });
    setBaseline(saved ? next : { ...next });
    setResumePasteText("");
    setParsedCandidate(null);
    setIsMobilePreview(false);
    setHasStarted(true);
    setDialog(null);
    requestAnimationFrame(() => editorToolbar.current?.focus());
  };

  async function importResume(f: File) {
    const txt = await f.text();
    setResumePasteText(txt);
    setParsedCandidate(parseResumeTextForImport(txt));
  }

  async function importBackup(file: File) {
    try {
      const imported = validateImportedCoverLetterJson(await file.text());
      openDocument({ ...imported, id: crypto.randomUUID() }, false);
      showSnackbar(copy.importedJsonMsg);
    } catch {
      showSnackbar(copy.importErrorMsg, "error");
    }
  }

  useToolFile("cover-letter-builder", (file, mode) => {
    if (mode === "backup") {
      void importBackup(file);
    } else {
      openDocument(createBlankCoverLetter(crypto.randomUUID(), locale), false);
      void importResume(file).catch(() => showSnackbar(copy.importErrorMsg, "error"));
    }
  });

  const goHome = () => {
    setHasStarted(false);
    setDialog(null);
    requestAnimationFrame(() => landingHeading.current?.focus());
  };

  const handleSaveCurrent = () => {
    const saved = { ...doc, title: doc.title.trim() || copy.untitled };
    const nextList = [
      saved,
      ...loadSavedCoverLetters().filter((item) => item.id !== doc.id),
    ];
    if (!persistCoverLetters(nextList)) {
      showSnackbar(copy.saveErrorMsg, "error");
      return false;
    }
    setSavedDocs(nextList);
    setEditor((current) => ({ ...current, doc: saved }));
    setBaseline(saved);
    showSnackbar(copy.savedDocMsg);
    return true;
  };

  const closeDialog = () => {
    setDialog(null);
    if (!leaving) leaveLink.current = null;
  };

  const requestReturn = () => {
    leaveLink.current = null;
    if (hasUnsavedChanges) setDialog("leave");
    else goHome();
  };

  const finishLeaving = () => {
    if (leaveLink.current) {
      setLeaving(true);
      setDialog(null);
    } else {
      goHome();
    }
  };

  const handleSaveProfile = () => {
    const saved = persistApplicantProfile({
      schemaVersion: 1,
      updatedAt: new Date().toISOString(),
      applicant: doc.applicant,
      background: doc.background,
    });
    showSnackbar(
      saved ? copy.savedProfileMsg : copy.saveErrorMsg,
      saved ? "success" : "error"
    );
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

  const startLetter = () => {
    const fresh = createBlankCoverLetter(crypto.randomUUID(), locale);
    const profile = loadApplicantProfile();
    if (profile) {
      fresh.applicant = profile.applicant;
      fresh.background = profile.background;
    }
    openDocument(fresh);
    trackToolUsed("cover-letter-builder");
  };

  const startExample = () => {
    const example = createExampleCoverLetter(locale);
    example.greeting = buildGreeting(example);
    example.signOff = buildSignOff(example);
    example.sections = generateCoverLetterSections(example);
    openDocument(example);
    setIsMobilePreview(true);
    trackToolUsed("cover-letter-builder");
  };

  const handleGenerateDraft = () => {
    updateDoc((previous) => {
      const updated = {
        ...previous,
        greeting: buildGreeting(previous),
        signOff: buildSignOff(previous),
      };
      return { ...updated, sections: generateCoverLetterSections(updated) };
    });
    setIsMobilePreview(true);
    showSnackbar(copy.generatedDraftMsg);
    requestAnimationFrame(() => document.getElementById("cover-letter-paper")?.focus());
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

  const handleExport = async (format: "pdf" | "docx" | "txt" | "json") => {
    if (exporting || (format !== "json" && !handleExportCheck())) return;
    setExporting(true);
    try {
      let blob: Blob;
      if (format === "pdf") {
        blob = new Blob([new Uint8Array(await exportToPdfBytes(doc))], {
          type: "application/pdf",
        });
      } else if (format === "docx") {
        blob = await exportToDocxBlob(doc);
      } else if (format === "txt") {
        blob = new Blob([exportToPlainText(doc)], { type: "text/plain;charset=utf-8" });
      } else {
        blob = new Blob([JSON.stringify(doc, null, 2)], { type: "application/json" });
      }
      triggerDownload(blob, buildExportFilename(doc, format));
      const messages = {
        pdf: copy.exportedPdfMsg,
        docx: copy.exportedDocxMsg,
        txt: copy.exportedTxtMsg,
        json: copy.exportedBackupMsg,
      };
      setDialog(null);
      showSnackbar(messages[format]);
    } catch {
      showSnackbar(copy.exportErrorMsg, "error");
    } finally {
      setExporting(false);
    }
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
      id: crypto.randomUUID(),
      title: `${tailorRole.trim() || doc.job.targetJobTitle} - ${tailorCompany.trim() || doc.job.companyName}`,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
      job: {
        ...doc.job,
        companyName: tailorCompany.trim() || doc.job.companyName,
        targetJobTitle: tailorRole.trim() || doc.job.targetJobTitle,
        jobDescription: tailorJd.trim(),
        hiringManagerName: "",
      },
    };
    duplicated.greeting = buildGreeting(duplicated);
    duplicated.sections = generateCoverLetterSections(duplicated, false);

    // Save original first if not yet saved
    const withOrig = [doc, ...loadSavedCoverLetters().filter((d) => d.id !== doc.id)];
    if (!persistCoverLetters(withOrig)) {
      showSnackbar(copy.saveErrorMsg, "error");
      return;
    }
    setSavedDocs(withOrig);
    openDocument(duplicated, false);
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

  const dialogs = {
    saved: copy.savedDocsTitle,
    design: copy.navDesign,
    review: copy.contextualPanelTitle,
    export: copy.downloadLetter,
    tailor: copy.tailorTitle,
    leave: copy.leaveTitle,
  };

  return (
    <div className={`workspace-page page-width${hasStarted ? "" : ` ${local.landing}`}`}>
      {!hasStarted ? (
        <div className={`${local.workspace} ${local.landingContent}`}>
          <section className={local.hero}>
            <div className={local.heroCopy}>
              <h1 tabIndex={-1} ref={landingHeading}>
                {copy.title}
              </h1>
              <p className={local.heroTagline}>{copy.emptyHeadline}</p>
              <p>{copy.emptyDescription}</p>
              <div className={local.row}>
                <ActionButton variant="primary" onClick={startLetter}>
                  <FileText size={16} />
                  {copy.btnBuildGuided}
                </ActionButton>
                <ActionButton onClick={startExample}>
                  <FileText size={16} />
                  {copy.btnTryExample}
                </ActionButton>
              </div>
            </div>
            <div className={local.heroArt} aria-hidden="true">
              <div className={local.heroPaper}>
                <Mail size={29} strokeWidth={1.4} />
                <i />
                <i />
                <i />
                <i />
                <i />
              </div>
            </div>
          </section>
          <section className={local.panel} aria-labelledby="saved-cover-letters">
            <div className={local.sectionHeader}>
              <h2 id="saved-cover-letters" className={local.panelTitle}>
                {copy.savedDocsTitle}
              </h2>
              <ActionButton size="sm" onClick={() => setDialog("saved")}>
                <FolderOpen size={15} />
                {copy.manageLetters}
              </ActionButton>
            </div>
            {savedDocs.length ? (
              <ul className={local.savedList}>
                {savedDocs.slice(0, 3).map((item) => (
                  <li key={item.id} className={local.savedItem}>
                    <span>
                      <strong>{item.title || copy.untitled}</strong>
                      {item.job.companyName && <small>{item.job.companyName}</small>}
                    </span>
                    <ActionButton size="sm" onClick={() => openDocument(item)}>
                      {copy.openDocLabel}
                    </ActionButton>
                  </li>
                ))}
              </ul>
            ) : (
              <p className={local.disclaimer}>{copy.noSavedLetters}</p>
            )}
          </section>
        </div>
      ) : (
        <div className={local.workspace}>
          <div
            className={`${local.topBar} ${local.noPrint}`}
            ref={editorToolbar}
            tabIndex={-1}
          >
            <div className={local.documentIdentity}>
              <ActionButton
                iconOnly
                aria-label={copy.backToLetters}
                onClick={requestReturn}
              >
                <ArrowLeft size={17} />
              </ActionButton>
              <TextField
                value={doc.title}
                placeholder={copy.untitled}
                onChange={(e) => {
                  const title = e.target.value;
                  updateDoc((previous) => ({ ...previous, title }));
                }}
                aria-label={copy.docTitleLabel}
                standalone
              />
            </div>
            <div className={local.row}>
              <ActionButton
                iconOnly
                aria-label={copy.undoLabel}
                disabled={!past.length}
                onClick={() =>
                  setEditor((current) => ({
                    doc: current.past.at(-1) ?? current.doc,
                    past: current.past.slice(0, -1),
                    future: [current.doc, ...current.future],
                  }))
                }
              >
                <Undo2 size={16} />
              </ActionButton>
              <ActionButton
                iconOnly
                aria-label={copy.redoLabel}
                disabled={!future.length}
                onClick={() =>
                  setEditor((current) => ({
                    doc: current.future[0] ?? current.doc,
                    past: [...current.past, current.doc],
                    future: current.future.slice(1),
                  }))
                }
              >
                <Redo2 size={16} />
              </ActionButton>
              <ActionButton onClick={handleSaveCurrent}>
                <Save size={16} />
                {copy.saveDocBtn}
              </ActionButton>
              <ActionButton variant="primary" onClick={() => setDialog("export")}>
                <Download size={16} />
                {copy.downloadLetter}
              </ActionButton>
            </div>
          </div>

          <div
            className={`${local.mobileSwitch} ${local.noPrint}`}
            role="group"
            aria-label={copy.sidebarAria}
          >
            <ActionButton
              active={!isMobilePreview}
              aria-pressed={!isMobilePreview}
              onClick={() => setIsMobilePreview(false)}
            >
              {copy.mobileEdit}
            </ActionButton>
            <ActionButton
              active={isMobilePreview}
              aria-pressed={isMobilePreview}
              onClick={() => setIsMobilePreview(true)}
            >
              {copy.mobilePreview}
            </ActionButton>
          </div>

          <div className={local.studioGrid} data-mobile-preview={isMobilePreview}>
            <section
              className={`${local.panel} ${local.editorForm} ${local.noPrint}`}
              aria-labelledby="cover-letter-details"
            >
              <h3 id="cover-letter-details" className={local.panelTitle}>
                {copy.letterDetails}
              </h3>
              <div className={local.formGroup}>
                <TextField
                  className={local.input}
                  value={doc.applicant.fullName}
                  onChange={(e) =>
                    updateDoc((p) => ({
                      ...p,
                      applicant: { ...p.applicant, fullName: e.target.value },
                    }))
                  }
                  label={copy.fullNameLabel}
                  fieldClassName={local.field}
                />
                <TextField
                  className={local.input}
                  value={doc.applicant.email}
                  onChange={(e) =>
                    updateDoc((p) => ({
                      ...p,
                      applicant: { ...p.applicant, email: e.target.value },
                    }))
                  }
                  label={copy.emailLabel}
                  fieldClassName={local.field}
                />
                <TextField
                  className={local.input}
                  value={doc.job.companyName}
                  onChange={(e) =>
                    updateDoc((p) => ({
                      ...p,
                      job: { ...p.job, companyName: e.target.value },
                    }))
                  }
                  label={copy.companyNameLabel}
                  fieldClassName={local.field}
                />
                <TextField
                  className={local.input}
                  value={doc.job.targetJobTitle}
                  onChange={(e) =>
                    updateDoc((p) => ({
                      ...p,
                      job: { ...p.job, targetJobTitle: e.target.value },
                    }))
                  }
                  label={copy.targetRoleLabel}
                  fieldClassName={local.field}
                />
              </div>
              <ActionButton variant="primary" onClick={handleGenerateDraft}>
                <FilePenLine size={16} />
                {copy.generateDraftBtn}
              </ActionButton>
              <div className={local.disclosures}>
                <details>
                  <summary>
                    {copy.writingDetails}
                    <ChevronDown size={16} />
                  </summary>
                  <div className={local.formGroup}>
                    <TextAreaField
                      className={local.textarea}
                      label={copy.relevantExperienceLabel}
                      value={doc.motivation.bestFitExperience}
                      onChange={(event) => {
                        const bestFitExperience = event.target.value;
                        updateDoc((previous) => ({
                          ...previous,
                          motivation: { ...previous.motivation, bestFitExperience },
                        }));
                      }}
                    />
                    <TextField
                      className={local.input}
                      value={doc.job.hiringManagerName}
                      onChange={(e) =>
                        updateDoc((p) => ({
                          ...p,
                          job: { ...p.job, hiringManagerName: e.target.value },
                        }))
                      }
                      label={copy.hiringManagerLabel}
                      fieldClassName={local.field}
                    />
                    <TextAreaField
                      className={local.textarea}
                      value={doc.job.jobDescription}
                      onChange={(e) =>
                        updateDoc((p) => ({
                          ...p,
                          job: { ...p.job, jobDescription: e.target.value },
                        }))
                      }
                      label={copy.jobDescriptionLabel}
                      fieldClassName={local.field}
                    />
                    <TextField
                      className={local.input}
                      value={doc.background.education}
                      onChange={(e) =>
                        updateDoc((p) => ({
                          ...p,
                          background: { ...p.background, education: e.target.value },
                        }))
                      }
                      label={copy.educationLabel}
                      fieldClassName={local.field}
                    />
                    <TextField
                      key={`technical-skills:${doc.background.technicalSkills.join(", ")}`}
                      defaultValue={doc.background.technicalSkills.join(", ")}
                      onBlur={(e) => {
                        const values = e.target.value
                          .split(",")
                          .map((value) => value.trim())
                          .filter(Boolean);
                        if (
                          values.join(", ") !== doc.background.technicalSkills.join(", ")
                        ) {
                          updateDoc((previous) => ({
                            ...previous,
                            background: {
                              ...previous.background,
                              technicalSkills: values,
                            },
                          }));
                        }
                      }}
                      label={copy.techSkillsLabel}
                    />
                    <TextField
                      key={`soft-skills:${doc.background.softSkills.join(", ")}`}
                      defaultValue={doc.background.softSkills.join(", ")}
                      onBlur={(e) => {
                        const values = e.target.value
                          .split(",")
                          .map((value) => value.trim())
                          .filter(Boolean);
                        if (values.join(", ") !== doc.background.softSkills.join(", ")) {
                          updateDoc((previous) => ({
                            ...previous,
                            background: { ...previous.background, softSkills: values },
                          }));
                        }
                      }}
                      label={copy.softSkillsLabel}
                    />
                    <TextAreaField
                      className={local.textarea}
                      value={doc.motivation.whyRole}
                      onChange={(e) =>
                        updateDoc((p) => ({
                          ...p,
                          motivation: { ...p.motivation, whyRole: e.target.value },
                        }))
                      }
                      label={copy.whyRoleLabel}
                      fieldClassName={local.field}
                    />
                    <TextAreaField
                      className={local.textarea}
                      value={doc.motivation.whyCompany}
                      onChange={(e) =>
                        updateDoc((p) => ({
                          ...p,
                          motivation: { ...p.motivation, whyCompany: e.target.value },
                        }))
                      }
                      label={copy.whyCompanyLabel}
                      fieldClassName={local.field}
                    />
                  </div>
                </details>
                <details>
                  <summary>
                    {copy.contactDetails}
                    <ChevronDown size={16} />
                  </summary>
                  <div className={local.formGroup}>
                    <TextField
                      className={local.input}
                      value={doc.applicant.professionalTitle}
                      onChange={(e) =>
                        updateDoc((p) => ({
                          ...p,
                          applicant: {
                            ...p.applicant,
                            professionalTitle: e.target.value,
                          },
                        }))
                      }
                      label={copy.profTitleLabel}
                      fieldClassName={local.field}
                    />
                    <TextField
                      className={local.input}
                      value={doc.applicant.phone}
                      onChange={(e) =>
                        updateDoc((p) => ({
                          ...p,
                          applicant: { ...p.applicant, phone: e.target.value },
                        }))
                      }
                      label={copy.phoneLabel}
                      fieldClassName={local.field}
                    />
                    <TextField
                      className={local.input}
                      value={doc.applicant.location}
                      onChange={(e) =>
                        updateDoc((p) => ({
                          ...p,
                          applicant: { ...p.applicant, location: e.target.value },
                        }))
                      }
                      label={copy.locationLabel}
                      fieldClassName={local.field}
                    />
                    <TextField
                      className={local.input}
                      value={doc.applicant.linkedin}
                      onChange={(e) =>
                        updateDoc((p) => ({
                          ...p,
                          applicant: { ...p.applicant, linkedin: e.target.value },
                        }))
                      }
                      label={"LinkedIn"}
                      fieldClassName={local.field}
                    />

                    <div className={local.row}>
                      <button
                        type="button"
                        className={local.btnSmall}
                        onClick={handleSaveProfile}
                      >
                        {copy.saveProfileBtn}
                      </button>
                      <button
                        type="button"
                        className={local.btnSmall}
                        onClick={handleLoadProfile}
                      >
                        {copy.loadProfileBtn}
                      </button>
                    </div>
                    {/* Resume Paste / TXT Import */}
                    <div
                      style={{
                        paddingTop: "8px",
                        borderTop: "1px solid var(--border)",
                        display: "grid",
                        gap: "8px",
                      }}
                    >
                      <strong style={{ fontSize: "12px" }}>
                        {copy.resumeImportTitle}
                      </strong>
                      <TextAreaField
                        className={local.textarea}
                        placeholder={copy.resumePastePh}
                        value={resumePasteText}
                        onChange={(e) => setResumePasteText(e.target.value)}
                        standalone
                        aria-label={copy.resumePastePh}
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
                          onChange={(event) => {
                            const file = event.currentTarget.files?.[0];
                            event.currentTarget.value = "";
                            if (file) void importResume(file);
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
                            <strong>{parsedCandidate.fullName || "-"}</strong> (
                            {parsedCandidate.email || "-"})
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
                                  fullName:
                                    parsedCandidate.fullName || p.applicant.fullName,
                                  email: parsedCandidate.email || p.applicant.email,
                                  phone: parsedCandidate.phone || p.applicant.phone,
                                  linkedin:
                                    parsedCandidate.linkedin || p.applicant.linkedin,
                                },
                                background: {
                                  ...p.background,
                                  education:
                                    parsedCandidate.education || p.background.education,
                                  technicalSkills: Array.from(
                                    new Set([
                                      ...p.background.technicalSkills,
                                      ...parsedCandidate.skills,
                                    ])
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
                </details>
                <details>
                  <summary>
                    {copy.draftOptions}
                    <ChevronDown size={16} />
                  </summary>
                  <div className={local.formGroup}>
                    <CustomSelect
                      label={copy.docLanguageLabel}
                      layout="stacked"
                      className={local.field}
                      value={doc.language}
                      onChange={(value) =>
                        updateDoc((p) => ({
                          ...p,
                          language: value as DocumentLanguage,
                        }))
                      }
                      options={[
                        { value: "en", label: "English" },
                        { value: "id", label: "Bahasa Indonesia" },
                      ]}
                    />
                    <CustomSelect
                      label={copy.toneLabel}
                      layout="stacked"
                      className={local.field}
                      value={doc.tone}
                      onChange={(value) =>
                        updateDoc((p) => ({ ...p, tone: value as ToneOption }))
                      }
                      options={[
                        { value: "professional", label: copy.toneProfessional },
                        { value: "formal", label: copy.toneFormal },
                        { value: "confident", label: copy.toneConfident },
                        { value: "friendly", label: copy.toneFriendly },
                        { value: "concise", label: copy.toneConcise },
                        { value: "enthusiastic", label: copy.toneEnthusiastic },
                      ]}
                    />
                    <CustomSelect
                      label={copy.lengthLabel}
                      layout="stacked"
                      className={local.field}
                      value={doc.length}
                      onChange={(value) =>
                        updateDoc((p) => ({ ...p, length: value as LengthOption }))
                      }
                      options={[
                        { value: "short", label: copy.lengthShort },
                        { value: "standard", label: copy.lengthStandard },
                        { value: "detailed", label: copy.lengthDetailed },
                      ]}
                    />
                    <CustomSelect
                      label={copy.situationLabel}
                      layout="stacked"
                      className={local.field}
                      value={doc.careerSituation}
                      onChange={(value) =>
                        updateDoc((p) => ({
                          ...p,
                          careerSituation: value as CareerSituation,
                        }))
                      }
                      options={[
                        { value: "fresh-graduate", label: copy.sitFreshGrad },
                        { value: "internship", label: copy.sitInternship },
                        { value: "experienced", label: copy.sitExperienced },
                        { value: "career-switcher", label: copy.sitSwitcher },
                        { value: "returning", label: copy.sitReturning },
                        { value: "leadership", label: copy.sitLeadership },
                      ]}
                    />
                    <CustomSelect
                      label={copy.contentStructureLabel}
                      layout="stacked"
                      className={local.field}
                      value={doc.contentTemplate}
                      onChange={(value) =>
                        updateDoc((p) => ({
                          ...p,
                          contentTemplate: value as ContentTemplateId,
                        }))
                      }
                      options={[
                        ...CONTENT_TEMPLATE_IDS.map((cid) => ({
                          value: String(cid),
                          label: cid,
                        })),
                      ]}
                    />
                  </div>
                </details>
              </div>
            </section>
            <div className={local.previewColumn}>
              <div className={`${local.previewHeader} ${local.noPrint}`}>
                <div>
                  <h3 className={local.panelTitle}>{copy.livePreviewTitle}</h3>
                  <p className={local.disclaimer}>{copy.clickToEdit}</p>
                </div>
                <div className={local.row}>
                  <ActionButton size="sm" onClick={() => setDialog("design")}>
                    <Palette size={15} />
                    {copy.navDesign}
                  </ActionButton>
                  <ActionButton size="sm" onClick={() => setDialog("review")}>
                    <ClipboardCheck size={15} />
                    {copy.tabReview}
                  </ActionButton>
                </div>
              </div>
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
                        ? {
                            ...s,
                            body: generateSectionBody(p, id),
                            manuallyEdited: false,
                          }
                        : s
                    ),
                  }))
                }
                onEditGreeting={(greeting) => updateDoc((p) => ({ ...p, greeting }))}
                onEditSignOff={(signOff) => updateDoc((p) => ({ ...p, signOff }))}
              />
              <div className={`${local.row} ${local.documentTools} ${local.noPrint}`}>
                <ActionButton
                  size="sm"
                  variant="ghost"
                  onClick={() => setDialog("tailor")}
                >
                  <Copy size={15} />
                  {copy.tailorBtn}
                </ActionButton>
              </div>
            </div>
          </div>
        </div>
      )}

      <ModalDialog
        open={dialog !== null}
        onClose={closeDialog}
        title={dialog ? dialogs[dialog] : null}
        maxWidth={dialog === "review" ? 720 : 560}
        footer={
          dialog === "leave" && (
            <>
              <ActionButton variant="ghost" onClick={closeDialog}>
                {copy.keepEditing}
              </ActionButton>
              <ActionButton dangerHover onClick={finishLeaving}>
                {copy.discardChanges}
              </ActionButton>
              <ActionButton
                variant="primary"
                onClick={() => {
                  if (handleSaveCurrent()) finishLeaving();
                }}
              >
                <Save size={16} />
                {copy.saveAndLeave}
              </ActionButton>
            </>
          )
        }
      >
        {dialog === "saved" && (
          <div className={local.formGroup}>
            <div className={local.row}>
              <ActionButton size="sm" onClick={() => importJsonRef.current?.click()}>
                <Upload size={15} />
                {copy.importJsonBtn}
              </ActionButton>
            </div>
            <input
              ref={importJsonRef}
              type="file"
              accept="application/json,.json"
              hidden
              onChange={(event) => {
                const file = event.currentTarget.files?.[0];
                event.currentTarget.value = "";
                if (file) void importBackup(file);
              }}
            />
            {savedDocs.length > 3 && (
              <TextField
                value={docSearch}
                onChange={(event) => setDocSearch(event.target.value)}
                aria-label={copy.searchDocsPh}
                placeholder={copy.searchDocsPh}
                standalone
              />
            )}
            {filteredSavedDocs.length > 0 ? (
              <ul className={local.savedList}>
                {filteredSavedDocs.map((item) => (
                  <li key={item.id} className={local.savedItem}>
                    <div>
                      <strong>{item.title || copy.untitled}</strong>
                      {item.job.companyName && <small>{item.job.companyName}</small>}
                    </div>
                    <div className={local.row}>
                      <ActionButton size="sm" onClick={() => openDocument(item)}>
                        {copy.openDocLabel}
                      </ActionButton>
                      <ActionButton
                        size="sm"
                        iconOnly
                        dangerHover
                        aria-label={`${copy.deleteDocLabel} ${item.title || copy.untitled}`}
                        onClick={() => {
                          if (
                            !window.confirm(
                              copy.deleteLetterConfirm.replace(
                                "{title}",
                                item.title || copy.untitled
                              )
                            )
                          )
                            return;
                          const next = loadSavedCoverLetters().filter(
                            (other) => other.id !== item.id
                          );
                          if (!persistCoverLetters(next)) {
                            showSnackbar(copy.saveErrorMsg, "error");
                            return;
                          }
                          setSavedDocs(next);
                          setDocSearch("");
                          showSnackbar(copy.deletedLetterMsg);
                        }}
                      >
                        <Trash2 size={15} />
                      </ActionButton>
                    </div>
                  </li>
                ))}
              </ul>
            ) : (
              <p className={local.disclaimer}>
                {savedDocs.length ? copy.noMatchingLetters : copy.noSavedLetters}
              </p>
            )}
            <p className={local.disclaimer}>{copy.privacyNotice}</p>
          </div>
        )}

        {dialog === "leave" && (
          <p className={local.disclaimer}>{copy.leaveDescription}</p>
        )}

        {dialog === "export" && (
          <div className={local.formGroup}>
            <div className={local.exportGrid}>
              {(
                [
                  ["pdf", "PDF", copy.pdfDescription],
                  ["docx", "Word (.docx)", copy.wordDescription],
                  ["txt", "TXT", copy.textDescription],
                  ["json", "JSON", copy.backupDescription],
                ] as const
              ).map(([format, label, description]) => (
                <button
                  className={local.exportOption}
                  type="button"
                  key={format}
                  disabled={exporting}
                  onClick={() => void handleExport(format)}
                >
                  <span>
                    <strong>{label}</strong>
                    <small>{description}</small>
                  </span>
                  <Download size={17} />
                </button>
              ))}
            </div>
            <div className={local.row}>
              <ActionButton size="sm" onClick={handleCopyPlain}>
                <Copy size={15} />
                {copy.copyTextBtn}
              </ActionButton>
              <ActionButton
                size="sm"
                onClick={() => {
                  setDialog(null);
                  requestAnimationFrame(() => window.print());
                }}
              >
                <Printer size={15} />
                {copy.printBtn}
              </ActionButton>
            </div>
          </div>
        )}

        {dialog === "design" && (
          <div className={local.formGroup}>
            <CustomSelect
              label={copy.visualTemplatesLabel}
              layout="stacked"
              value={doc.styling.visualTemplate}
              options={VISUAL_TEMPLATES.map((template) => ({
                value: template.id,
                label: locale === "id" ? template.nameId : template.nameEn,
              }))}
              onChange={(value) => {
                const template = VISUAL_TEMPLATES.find((item) => item.id === value);
                if (!template) return;
                updateDoc((previous) => ({
                  ...previous,
                  styling: {
                    ...previous.styling,
                    visualTemplate: template.id,
                    fontFamily: template.defaultFont,
                    headerAlign: template.defaultHeaderAlign,
                  },
                }));
              }}
            />
            <CustomSelect
              label={copy.fontFamilyLabel}
              layout="stacked"
              className={local.field}
              value={doc.styling.fontFamily}
              onChange={(value) =>
                updateDoc((p) => ({
                  ...p,
                  styling: {
                    ...p.styling,
                    fontFamily: value as "sans" | "serif" | "mono",
                  },
                }))
              }
              options={[
                { value: "sans", label: "Sans-serif (Manrope / Helvetica)" },
                { value: "serif", label: "Serif (Times / Georgia)" },
                { value: "mono", label: "Monospace" },
              ]}
            />
            <CustomSelect
              label={copy.paperSizeLabel}
              layout="stacked"
              className={local.field}
              value={doc.styling.paperSize}
              onChange={(value) =>
                updateDoc((p) => ({
                  ...p,
                  styling: { ...p.styling, paperSize: value as "a4" | "letter" },
                }))
              }
              options={[
                { value: "a4", label: "A4" },
                { value: "letter", label: "US Letter" },
              ]}
            />
            <CustomSelect
              label={copy.accentColorLabel}
              layout="stacked"
              className={local.field}
              value={doc.styling.accentToken}
              onChange={(value) =>
                updateDoc((p) => ({
                  ...p,
                  styling: {
                    ...p.styling,
                    accentToken: value as "ink" | "orange" | "green" | "lilac",
                  },
                }))
              }
              options={[
                { value: "ink", label: "Ink" },
                { value: "orange", label: "Orange" },
                { value: "green", label: "Green" },
                { value: "lilac", label: "Lilac" },
              ]}
            />
            <label className={local.field}>
              <span>
                {copy.fontSizeLabel} ({doc.styling.fontSizePt}pt)
              </span>
              <RangeInput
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
            <ActionButton variant="primary" onClick={() => setDialog(null)}>
              {copy.doneEditing}
            </ActionButton>
          </div>
        )}

        {dialog === "review" && (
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
        )}

        {dialog === "tailor" && (
          <form
            className={local.formGroup}
            onSubmit={(event) => {
              event.preventDefault();
              if (tailorCompany.trim() && tailorRole.trim()) handleTailorApply();
            }}
          >
            <p className={local.disclaimer}>{copy.tailorDesc}</p>
            <div className={local.fieldGrid}>
              <TextField
                className={local.input}
                value={tailorCompany}
                onChange={(e) => setTailorCompany(e.target.value)}
                label={copy.newCompanyLabel}
                fieldClassName={local.field}
              />
              <TextField
                className={local.input}
                value={tailorRole}
                onChange={(e) => setTailorRole(e.target.value)}
                label={copy.newRoleLabel}
                fieldClassName={local.field}
              />
            </div>
            <TextAreaField
              className={local.textarea}
              value={tailorJd}
              onChange={(e) => setTailorJd(e.target.value)}
              label={copy.newJdLabel}
              fieldClassName={local.field}
            />
            <div className={local.row}>
              <ActionButton
                type="submit"
                variant="primary"
                disabled={!tailorCompany.trim() || !tailorRole.trim()}
              >
                {copy.tailorConfirmBtn}
              </ActionButton>
              <ActionButton onClick={() => setDialog(null)}>
                {copy.cancelBtn}
              </ActionButton>
            </div>
          </form>
        )}
        <Snackbar inline snackbar={snackbar} onDismiss={dismissSnackbar} />
      </ModalDialog>

      <Snackbar snackbar={dialog ? null : snackbar} onDismiss={dismissSnackbar} />
    </div>
  );
}
