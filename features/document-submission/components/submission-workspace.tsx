"use client";

import { formatMessage } from "@/lib/i18n/format-message";
import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import {
  Archive,
  ArrowRight,
  CheckCircle2,
  ClipboardPaste,
  Download,
  Eye,
  FileText,
  FolderCheck,
  Lock,
  Plus,
  Sparkles,
  Trash2,
  Upload,
  Wand2,
} from "lucide-react";
import { ToolHeader } from "@/components/cummon/tool-header";
import { ActionButton } from "@/components/ui/action-button";
import { Alert } from "@/components/ui/alert";
import { Checkbox } from "@/components/ui/checkbox";
import { CustomSelect } from "@/components/ui/custom-select";
import { DropArea } from "@/components/ui/drop-area";
import { ModalDialog } from "@/components/ui/modal-dialog";
import { Snackbar } from "@/components/ui/snackbar";
import { TextAreaField, TextField } from "@/components/ui/text-field";
import { useSnackbar } from "@/hooks/use-snackbar";
import { formatBytes } from "@/lib/format/file-size";
import { useI18n } from "@/lib/i18n/context";
import type { Dictionary } from "@/lib/i18n/dictionaries";
import { inspectUploadedFile } from "../lib/inspector";
import { resolveFilename, suggestRequirementForDocument } from "../lib/matcher";
import {
  buildSubmissionZip,
  compressPdfToTarget,
  convertImageToPdf,
  prepareImageDocument,
} from "../lib/preparer";
import { parsePastedRequirements } from "../lib/requirement-parser";
import {
  clearAllProjectConfigs,
  createProjectFromTemplate,
  loadProjectConfigs,
  saveProjectConfigs,
} from "../lib/storage";
import { makeReqId, SUBMISSION_TEMPLATES } from "../lib/templates";
import type {
  DocumentRequirement,
  FileFormat,
  PreparationActionKind,
  RequirementStatus,
  SubmissionProject,
  UploadedDocument,
} from "../lib/types";
import { validateProject } from "../lib/validators";
import styles from "../styles.module.css";

function requirementStatusLabel(
  status: RequirementStatus,
  copy: Dictionary["documentSubmission"]
): { label: string; tone: "green" | "orange" | "yellow" | "neutral" } {
  switch (status) {
    case "ready":
      return { label: copy.ready, tone: "green" };
    case "needs_attention":
      return { label: copy.needsAttention, tone: "orange" };
    case "manual_review":
      return { label: copy.manualReview, tone: "yellow" };
    case "uploaded":
      return { label: copy.uploaded, tone: "neutral" };
    case "optional_empty":
      return { label: copy.optional, tone: "neutral" };
    case "missing":
      return { label: copy.missing, tone: "orange" };
  }
}

function triggerDownload(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  a.click();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export function SubmissionWorkspace() {
  const { locale, t: dict } = useI18n();
  const copy = dict.documentSubmission;
  const { snackbar, showSnackbar, dismissSnackbar } = useSnackbar();

  const [projects, setProjects] = useState<SubmissionProject[]>(() => [
    createProjectFromTemplate("job_application"),
  ]);
  const [activeProjectId, setActiveProjectId] = useState<string>(() => projects[0]?.id ?? "");
  const [privateSession, setPrivateSession] = useState(false);

  const [filterStatus, setFilterStatus] = useState<RequirementStatus | "all" | "optional">("all");
  const [busyDocId, setBusyDocId] = useState<string | null>(null);
  const [busyZip, setBusyZip] = useState(false);
  const [statusNotice, setStatusNotice] = useState<string | null>(null);

  // Modals
  const [showTemplateModal, setShowTemplateModal] = useState(false);
  const [showPasteReqModal, setShowPasteReqModal] = useState(false);
  const [pastedReqText, setPastedReqText] = useState("");
  const [showNewReqModal, setShowNewReqModal] = useState(false);
  const [newReqName, setNewReqName] = useState("");
  const [newReqMaxMb, setNewReqMaxMb] = useState("2");
  const [newReqFormat, setNewReqFormat] = useState<FileFormat>("pdf");
  const [newReqRequired, setNewReqRequired] = useState(true);

  const [previewDoc, setPreviewDoc] = useState<UploadedDocument | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [zipName, setZipName] = useState("Submission_Package");
  const [includeFolder, setIncludeFolder] = useState(true);
  const [includeChecklist, setIncludeChecklist] = useState(false);

  useEffect(() => {
    const loaded = loadProjectConfigs();
    if (loaded) {
      setProjects(loaded.projects);
      setActiveProjectId(loaded.activeProjectId);
    }
  }, []);

  useEffect(() => {
    if (!previewDoc) {
      setPreviewUrl(null);
      return;
    }
    const source = previewDoc.preparedBlob ?? previewDoc.file;
    if (!source) return;
    const url = URL.createObjectURL(source);
    setPreviewUrl(url);
    return () => URL.revokeObjectURL(url);
  }, [previewDoc]);

  const project = projects.find((p) => p.id === activeProjectId) ?? projects[0];

  const updateProject = (updater: (prev: SubmissionProject) => SubmissionProject) => {
    setProjects((prev) => {
      const next = prev.map((p) =>
        p.id === project.id ? { ...updater(p), updatedAt: new Date().toISOString() } : p
      );
      saveProjectConfigs(next, project.id, privateSession);
      return next;
    });
  };

  const validation = useMemo(() => validateProject(project), [project]);

  const handleBulkFiles = async (files: File[]) => {
    setStatusNotice(null);
    const inspected = await Promise.all(files.map((f) => inspectUploadedFile(f)));
    updateProject((p) => {
      const nextAssignments = { ...p.assignments };
      for (const doc of inspected) {
        const suggestion = suggestRequirementForDocument(doc, p.requirements);
        if (suggestion && !nextAssignments[suggestion.requirementId]) {
          nextAssignments[suggestion.requirementId] = doc.id;
        }
      }
      return {
        ...p,
        documents: [...p.documents, ...inspected],
        assignments: nextAssignments,
      };
    });
    showSnackbar(
      copy.filesAdded.replace("{count}", () => String(inspected.length)),
      "success"
    );
  };

  const handleAssignFileForReq = async (reqId: string, files: File[]) => {
    if (!files[0]) return;
    const doc = await inspectUploadedFile(files[0]);
    updateProject((p) => ({
      ...p,
      documents: [...p.documents, doc],
      assignments: { ...p.assignments, [reqId]: doc.id },
    }));
    showSnackbar(
      copy.fileAttached.replace("{name}", () => String(doc.originalName)),
      "success"
    );
  };

  const runAction = async (
    req: DocumentRequirement,
    doc: UploadedDocument,
    action: PreparationActionKind
  ) => {
    setBusyDocId(doc.id);
    setStatusNotice(null);
    try {
      if (action === "rename_file") {
        const nextName = resolveFilename(
          req.filenamePattern,
          req,
          project.namingVars,
          doc.preparedFormat
        );
        updateProject((p) => ({
          ...p,
          documents: p.documents.map((d) =>
            d.id === doc.id ? { ...d, preparedName: nextName } : d
          ),
        }));
        showSnackbar(
          copy.fileRenamed.replace("{name}", () => String(nextName)),
          "success"
        );
      } else if (action === "compress_pdf") {
        const res = await compressPdfToTarget(doc, req.maxSizeBytes);
        updateProject((p) => ({
          ...p,
          documents: p.documents.map((d) =>
            d.id === doc.id
              ? { ...d, preparedBlob: res.blob, preparedSizeBytes: res.blob.size }
              : d
          ),
        }));
        if (!res.achievedTarget && req.maxSizeBytes) {
          const msg = formatMessage(copy.compressionAboveLimit, {
            size: formatBytes(res.blob.size),
            limit: formatBytes(req.maxSizeBytes),
          });
          setStatusNotice(msg);
          showSnackbar(msg, "info");
        } else {
          showSnackbar(
            copy.compressionResult.replace("{size}", () =>
              String(formatBytes(res.blob.size))
            ),
            "success"
          );
        }
      } else if (
        action === "compress_image" ||
        action === "convert_to_jpg" ||
        action === "resize_crop_image"
      ) {
        const res = await prepareImageDocument(doc, {
          targetFormat: req.acceptedFormats.includes("jpg") ? "jpg" : "png",
          aspectRatio: action === "resize_crop_image" ? req.aspectRatio : null,
          targetMaxBytes: req.maxSizeBytes,
        });
        const nextExt = res.format;
        const baseStem = doc.preparedName.replace(/\.[^.]+$/, "");
        updateProject((p) => ({
          ...p,
          documents: p.documents.map((d) =>
            d.id === doc.id
              ? {
                  ...d,
                  preparedBlob: res.blob,
                  preparedFormat: nextExt,
                  preparedName: `${baseStem}.${nextExt}`,
                  preparedSizeBytes: res.blob.size,
                  preparedWidth: res.width,
                  preparedHeight: res.height,
                }
              : d
          ),
        }));
        showSnackbar(copy.imagePrepared, "success");
      } else if (action === "convert_to_pdf") {
        const blob = await convertImageToPdf(doc);
        const baseStem = doc.preparedName.replace(/\.[^.]+$/, "");
        updateProject((p) => ({
          ...p,
          documents: p.documents.map((d) =>
            d.id === doc.id
              ? {
                  ...d,
                  preparedBlob: blob,
                  preparedFormat: "pdf",
                  preparedName: `${baseStem}.pdf`,
                  preparedSizeBytes: blob.size,
                  preparedPageCount: 1,
                }
              : d
          ),
        }));
        showSnackbar(copy.convertedToPdf, "success");
      }
    } catch (err) {
      const msg = err instanceof Error ? err.message : copy.preparationFailed;
      setStatusNotice(msg);
      showSnackbar(msg, "error");
    } finally {
      setBusyDocId(null);
    }
  };

  const handleBatchRename = () => {
    updateProject((p) => {
      const updates = new Map<string, string>();
      p.requirements.forEach((r, idx) => {
        const docId = p.assignments[r.id];
        const doc = p.documents.find((d) => d.id === docId);
        if (doc) {
          updates.set(
            doc.id,
            resolveFilename(r.filenamePattern, r, p.namingVars, doc.preparedFormat, idx + 1)
          );
        }
      });
      return {
        ...p,
        documents: p.documents.map((d) =>
          updates.has(d.id) ? { ...d, preparedName: updates.get(d.id)! } : d
        ),
      };
    });
    const msg = copy.renamedAssignedDocumentsUsingNaming;
    setStatusNotice(msg);
    showSnackbar(msg, "success");
  };

  const parsedPreview = useMemo(
    () => parsePastedRequirements(pastedReqText),
    [pastedReqText]
  );

  const docsById = new Map(project.documents.map((d) => [d.id, d]));
  const assignedDocIds = new Set(Object.values(project.assignments));
  const unassignedDocs = project.documents.filter((d) => !assignedDocIds.has(d.id));

  const filteredReqs = project.requirements.filter((req) => {
    const val = validation.byRequirement[req.id];
    if (filterStatus === "all") return true;
    if (filterStatus === "optional") return !req.required;
    return val?.status === filterStatus;
  });

  const actionLabel = (action: PreparationActionKind) => {
    switch (action) {
      case "compress_pdf":
        return copy.compressPdf;
      case "compress_image":
        return copy.compressImage;
      case "resize_crop_image":
        return copy.cropFixRatio;
      case "convert_to_pdf":
        return copy.convertToPdf;
      case "convert_to_jpg":
        return copy.convertToJpg;
      case "rename_file":
        return copy.autoRename;
      case "split_pdf":
        return copy.splitPdf;
      case "add_watermark":
        return copy.watermarkKtpKk;
      case "check_ats_resume":
        return copy.checkAtsCv;
    }
  };

  return (
    <div className={`workspace-page page-width ${styles.scope}`}>
      <ToolHeader
        title={copy.documentSubmissionAssistant}
        toolSlug="document-submission-assistant"
        icon={<FolderCheck size={24} />}
      />

      {/* Top Project Bar */}
      <div className={styles.topbar}>
        <div className={styles.topbarGroup}>
          <CustomSelect
            variant="basic"
            ariaLabel={copy.activeSubmissionProject}
            value={project.id}
            onChange={(val) => setActiveProjectId(val)}
            options={projects.map((p) => ({ value: p.id, label: p.title }))}
          />

          <ActionButton
            size="sm"
            variant="secondary"
            onClick={() => setShowTemplateModal(true)}
          >
            <Plus size={14} /> {copy.newFromTemplate}
          </ActionButton>

          <ActionButton
            size="sm"
            variant="secondary"
            onClick={() => setShowPasteReqModal(true)}
          >
            <ClipboardPaste size={14} /> {copy.pasteRequirements}
          </ActionButton>
        </div>

        <div className={styles.topbarGroup}>
          <label className={styles.checkboxLabel}>
            <Checkbox
              checked={privateSession}
              onChange={(e) => setPrivateSession(e.target.checked)}
            />
            {copy.privateSessionNoSave}
          </label>
          <ActionButton
            size="sm"
            variant="secondary"
            dangerHover
            onClick={() => {
              clearAllProjectConfigs();
              const fresh = createProjectFromTemplate("job_application");
              setProjects([fresh]);
              setActiveProjectId(fresh.id);
              const msg = copy.allProjectConfigsCleared;
              setStatusNotice(msg);
              showSnackbar(msg, "info");
            }}
          >
            <Trash2 size={14} /> {copy.clearData}
          </ActionButton>
        </div>
      </div>

      {/* Readiness Hero */}
      <section className={styles.readinessHero}>
        <div className={styles.readinessCol}>
          <div className={styles.eyebrow}>
            {copy.submissionReadiness} — {project.title}
          </div>
          <div className={styles.pctRow}>
            <span className={styles.giantPct}>
              {validation.readiness.readinessPercent !== null
                ? `${validation.readiness.readinessPercent}%`
                : "—"}
            </span>
            <span className={styles.pctSub}>
              {validation.readiness.totalRequired > 0
                ? formatMessage(copy.requiredDocumentsReady, {
                    ready: validation.readiness.readyRequired,
                    total: validation.readiness.totalRequired,
                  })
                : copy.addRequiredDocumentsToTrack}
            </span>
          </div>

          <div className={styles.progressTrack} aria-hidden="true">
            <div
              className={styles.progressFill}
              style={{ width: `${validation.readiness.readinessPercent ?? 0}%` }}
            />
          </div>

          <div className={styles.topbarGroup}>
            <span className={`${styles.badge} ${styles.badgeGreen}`}>
              {copy.readyCountLabel} {validation.readiness.readyRequired}
            </span>
            <span className={`${styles.badge} ${styles.badgeOrange}`}>
              {copy.needsAttentionCountLabel} {validation.readiness.needsAttentionCount}
            </span>
            <span className={`${styles.badge} ${styles.badgeYellow}`}>
              {copy.manualReviewCountLabel} {validation.readiness.manualReviewCount}
            </span>
            <span className={styles.badge}>
              {copy.missingCountLabel} {validation.readiness.missingRequired}
            </span>
          </div>
        </div>

        <div className={styles.readinessSide}>
          <div className={styles.varsGrid}>
            <TextField
              variant="basic"
              label={copy.applicantNameForFilenames}
              value={project.namingVars.fullName}
              onChange={(e) =>
                updateProject((p) => ({
                  ...p,
                  namingVars: { ...p.namingVars, fullName: e.target.value },
                }))
              }
            />
            <TextField
              variant="basic"
              type="date"
              label={copy.deadlineOptional}
              value={project.deadline}
              onChange={(e) => updateProject((p) => ({ ...p, deadline: e.target.value }))}
            />
          </div>
          <div className={styles.privacyNote}>
            <Lock size={13} aria-hidden="true" />
            <span>{copy.yourDocumentsStayOnYour}</span>
          </div>
        </div>
      </section>

      {statusNotice && (
        <Alert variant="info" onDismiss={() => setStatusNotice(null)}>
          {statusNotice}
        </Alert>
      )}

      {/* Main Workspace */}
      <div className={styles.mainGrid}>
        {/* Left: Checklist Workspace */}
        <div className={styles.checklistCol}>
          <div className={styles.checklistToolbar}>
            <div className={styles.filterBar}>
              {(
                [
                  ["all", copy.all],
                  ["missing", copy.missingFilter],
                  ["needs_attention", copy.needsAttentionFilter],
                  ["manual_review", copy.manualReviewFilter],
                  ["ready", copy.readyFilter],
                  ["optional", copy.optional],
                ] as const
              ).map(([id, lbl]) => (
                <ActionButton
                  key={id}
                  size="sm"
                  variant="secondary"
                  active={filterStatus === id}
                  onClick={() => setFilterStatus(id)}
                >
                  {lbl}
                </ActionButton>
              ))}
            </div>

            <div className={styles.topbarGroup}>
              <ActionButton size="sm" variant="secondary" onClick={handleBatchRename}>
                <Wand2 size={14} /> {copy.renameAll}
              </ActionButton>
              <ActionButton
                size="sm"
                variant="secondary"
                onClick={() => setShowNewReqModal(true)}
              >
                <Plus size={14} /> {copy.addRequirement}
              </ActionButton>
            </div>
          </div>

          {filteredReqs.map((req) => {
            const summary = validation.byRequirement[req.id];
            const docId = project.assignments[req.id];
            const doc = docId ? docsById.get(docId) : undefined;
            const badge = requirementStatusLabel(summary.status, copy);

            return (
              <article key={req.id} className={styles.reqCard}>
                <div className={styles.reqHeader}>
                  <div>
                    <div className={styles.reqTitleRow}>
                      <strong className={styles.reqName}>
                        {locale === "id" && req.nameId ? req.nameId : req.name}
                      </strong>
                      <span
                        className={`${styles.badge} ${
                          badge.tone === "green"
                            ? styles.badgeGreen
                            : badge.tone === "orange"
                              ? styles.badgeOrange
                              : badge.tone === "yellow"
                                ? styles.badgeYellow
                                : ""
                        }`}
                      >
                        {badge.label}
                      </span>
                      <span className={styles.badge}>
                        {req.required ? copy.required : copy.optional}
                      </span>
                    </div>
                    <div className={styles.reqMeta}>
                      {req.acceptedFormats.map((f) => f.toUpperCase()).join("/")}
                      {req.maxSizeBytes ? ` · <= ${formatBytes(req.maxSizeBytes)}` : ""}
                      {req.maxPages ? ` · <= ${req.maxPages}p` : ""}
                      {req.aspectRatio ? ` · ${req.aspectRatio}` : ""}
                    </div>
                  </div>

                  <div className={styles.topbarGroup}>
                    <label
                      className="action-button action-button--secondary action-button--sm"
                      style={{ cursor: "pointer" }}
                    >
                      <Upload size={13} /> {doc ? copy.replace : copy.upload}
                      <input
                        type="file"
                        hidden
                        onChange={(e) => {
                          if (e.target.files) {
                            void handleAssignFileForReq(req.id, Array.from(e.target.files));
                          }
                          e.target.value = "";
                        }}
                      />
                    </label>
                    {doc && (
                      <ActionButton
                        size="sm"
                        variant="secondary"
                        onClick={() => setPreviewDoc(doc)}
                      >
                        <Eye size={13} /> {copy.preview}
                      </ActionButton>
                    )}
                    <ActionButton
                      size="sm"
                      iconOnly
                      dangerHover
                      aria-label={copy.removeRequirement}
                      onClick={() =>
                        updateProject((p) => ({
                          ...p,
                          requirements: p.requirements.filter((r) => r.id !== req.id),
                        }))
                      }
                    >
                      <Trash2 size={13} />
                    </ActionButton>
                  </div>
                </div>

                {doc && (
                  <div className={styles.docBox}>
                    <div className={styles.docHeader}>
                      <span>
                        <FileText size={13} style={{ verticalAlign: "middle", marginRight: 4 }} />
                        <strong>{doc.preparedName}</strong> ({formatBytes(doc.preparedSizeBytes)}
                        {doc.preparedPageCount ? `, ${doc.preparedPageCount}p` : ""}
                        {doc.preparedWidth && doc.preparedHeight
                          ? `, ${doc.preparedWidth}×${doc.preparedHeight}`
                          : ""}
                        )
                      </span>
                      <ActionButton
                        size="sm"
                        variant="secondary"
                        onClick={() => {
                          triggerDownload(doc.preparedBlob ?? doc.file!, doc.preparedName);
                          showSnackbar(
                            copy.downloadingFile.replace("{name}", () =>
                              String(doc.preparedName)
                            ),
                            "success"
                          );
                        }}
                      >
                        <Download size={12} /> {copy.download}
                      </ActionButton>
                    </div>

                    {summary.checks.map((chk) => (
                      <div key={chk.ruleId} className={styles.checkRow}>
                        <span>
                          {chk.status === "passed" || chk.status === "manually_confirmed"
                            ? "✓"
                            : chk.status === "failed"
                              ? "✕"
                              : "!"}{" "}
                          {locale === "id" ? chk.explanationId : chk.explanation}
                        </span>

                        {chk.status === "not_checked" && (
                          <label className={styles.checkboxLabel}>
                            <Checkbox
                              checked={Boolean(doc.manualConfirmations[chk.evidence])}
                              onChange={(e) =>
                                updateProject((p) => ({
                                  ...p,
                                  documents: p.documents.map((d) =>
                                    d.id === doc.id
                                      ? {
                                          ...d,
                                          manualConfirmations: {
                                            ...d.manualConfirmations,
                                            [chk.evidence]: e.target.checked,
                                          },
                                        }
                                      : d
                                  ),
                                }))
                              }
                            />
                            {copy.confirm}
                          </label>
                        )}
                      </div>
                    ))}

                    {summary.recommendedActions.length > 0 && (
                      <div className={styles.topbarGroup}>
                        {summary.recommendedActions.map((act) =>
                          act === "add_watermark" ? (
                            <Link
                              key={act}
                              href="/tools/watermark-ktp-kk"
                              className="action-button action-button--secondary action-button--sm"
                              style={{ textDecoration: "none" }}
                            >
                              {actionLabel(act)} <ArrowRight size={12} />
                            </Link>
                          ) : act === "split_pdf" ? (
                            <Link
                              key={act}
                              href="/tools/pdf-merge-split"
                              className="action-button action-button--secondary action-button--sm"
                              style={{ textDecoration: "none" }}
                            >
                              {actionLabel(act)} <ArrowRight size={12} />
                            </Link>
                          ) : (
                            <ActionButton
                              key={act}
                              size="sm"
                              variant="primary"
                              disabled={busyDocId === doc.id}
                              onClick={() => runAction(req, doc, act)}
                            >
                              <Sparkles size={12} />
                              {busyDocId === doc.id ? copy.working : actionLabel(act)}
                            </ActionButton>
                          )
                        )}
                      </div>
                    )}
                  </div>
                )}
              </article>
            );
          })}
        </div>

        {/* Right: Bulk Upload & Final Package */}
        <div className={styles.sidebarCol}>
          <div className={styles.card}>
            <h3 className={styles.cardTitle}>{copy.bulkDocumentUpload}</h3>
            <DropArea
              variant="centered"
              iconTone="lime"
              title={copy.dropFilesToAutoMatch}
              description={copy.pdfDocxJpgPngWebp}
              accept=".pdf,.docx,.jpg,.jpeg,.png,.webp"
              fileKind="doc"
              multiple
              buttonLabel={copy.browseFiles}
              onFiles={handleBulkFiles}
            />

            {unassignedDocs.length > 0 && (
              <div className={styles.modalBodyStack}>
                <strong style={{ fontSize: "0.8rem" }}>
                  {copy.unassignedDocuments} ({unassignedDocs.length})
                </strong>
                {unassignedDocs.map((d) => (
                  <div key={d.id} className={styles.unassignedRow}>
                    <span className={styles.unassignedName}>{d.originalName}</span>
                    <CustomSelect
                      variant="basic"
                      className={styles.unassignedSelect}
                      ariaLabel={copy.assignToRequirement}
                      value=""
                      onChange={(val) => {
                        if (!val) return;
                        updateProject((p) => ({
                          ...p,
                          assignments: { ...p.assignments, [val]: d.id },
                        }));
                      }}
                      options={[
                        { value: "", label: copy.assignTo },
                        ...project.requirements.map((r) => ({
                          value: r.id,
                          label: locale === "id" && r.nameId ? r.nameId : r.name,
                        })),
                      ]}
                    />
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Final Submission Package */}
          <div className={styles.card}>
            <h3 className={styles.cardTitle}>
              <Archive size={16} />
              {copy.finalSubmissionPackage}
            </h3>

            {validation.readiness.readinessPercent !== 100 && (
              <Alert variant="warning">{copy.someMandatoryChecksAreStill}</Alert>
            )}

            <TextField
              variant="basic"
              mono
              label={copy.zipPackageName}
              value={zipName}
              onChange={(e) => setZipName(e.target.value)}
            />

            <label className={styles.checkboxLabel}>
              <Checkbox
                checked={includeFolder}
                onChange={(e) => setIncludeFolder(e.target.checked)}
              />
              {copy.organizeInsideAFolder}
            </label>

            <label className={styles.checkboxLabel}>
              <Checkbox
                checked={includeChecklist}
                onChange={(e) => setIncludeChecklist(e.target.checked)}
              />
              {copy.includeChecklistTxtSummary}
            </label>

            <ActionButton
              variant="primary"
              loading={busyZip}
              disabled={busyZip || Object.keys(project.assignments).length === 0}
              onClick={async () => {
                setBusyZip(true);
                try {
                  const blob = await buildSubmissionZip(project, {
                    folderName: includeFolder ? zipName : undefined,
                    includeChecklist,
                  });
                  const filename = `${zipName || "Submission_Package"}.zip`;
                  triggerDownload(blob, filename);
                  showSnackbar(
                    copy.fileDownloaded.replace("{name}", () => String(filename)),
                    "success"
                  );
                } finally {
                  setBusyZip(false);
                }
              }}
            >
              <Download size={15} />
              {busyZip ? copy.buildingZip : copy.downloadZipPackage}
            </ActionButton>

            <div className={styles.relatedLinks}>
              <strong style={{ fontSize: "0.8rem" }}>{copy.relatedRamupodTools}</strong>
              <Link href="/tools/ats-resume-checker" className={styles.relatedLink}>
                <span>{copy.atsResumeChecker}</span>
                <ArrowRight size={13} />
              </Link>
              <Link href="/tools/pas-foto-studio" className={styles.relatedLink}>
                <span>{copy.pasFotoStudio}</span>
                <ArrowRight size={13} />
              </Link>
              <Link href="/tools/job-application-tracker" className={styles.relatedLink}>
                <span>{copy.jobApplicationTracker}</span>
                <ArrowRight size={13} />
              </Link>
            </div>
          </div>
        </div>
      </div>

      {/* Template Modal */}
      <ModalDialog
        open={showTemplateModal}
        onClose={() => setShowTemplateModal(false)}
        title={copy.startFromASuggestedTemplate}
        maxWidth={640}
      >
        <div className={styles.modalBodyStack}>
          <p style={{ margin: 0, fontSize: "0.82rem", color: "var(--muted)" }}>
            {copy.templatesAreEditableStartingPoints}
          </p>
          <div className={styles.templateGrid}>
            {SUBMISSION_TEMPLATES.map((tpl) => (
              <button
                key={tpl.id}
                type="button"
                className={styles.templateCard}
                onClick={() => {
                  const next = createProjectFromTemplate(tpl.id);
                  setProjects((prev) => {
                    const list = [...prev, next];
                    saveProjectConfigs(list, next.id, privateSession);
                    return list;
                  });
                  setActiveProjectId(next.id);
                  setShowTemplateModal(false);
                  showSnackbar(
                    copy.projectCreated.replace("{name}", () =>
                      String(locale === "id" ? tpl.nameId : tpl.name)
                    ),
                    "success"
                  );
                }}
              >
                <strong>{locale === "id" ? tpl.nameId : tpl.name}</strong>
                <span className={styles.templateDesc}>
                  {locale === "id" ? tpl.descriptionId : tpl.description}
                </span>
              </button>
            ))}
          </div>
        </div>
      </ModalDialog>

      {/* Paste Requirements Modal */}
      <ModalDialog
        open={showPasteReqModal}
        onClose={() => setShowPasteReqModal(false)}
        title={copy.pasteSubmissionRequirements}
        maxWidth={600}
        footer={
          <div className={styles.modalFooter}>
            <ActionButton
              size="sm"
              variant="secondary"
              onClick={() => setShowPasteReqModal(false)}
            >
              {copy.cancel}
            </ActionButton>
            <ActionButton
              size="sm"
              variant="primary"
              disabled={parsedPreview.extracted.length === 0}
              onClick={() => {
                updateProject((p) => ({
                  ...p,
                  instructions: pastedReqText,
                  requirements: [...p.requirements, ...parsedPreview.extracted],
                }));
                setShowPasteReqModal(false);
                setPastedReqText("");
                showSnackbar(
                  copy.requirementsAdded.replace("{count}", () =>
                    String(parsedPreview.extracted.length)
                  ),
                  "success"
                );
              }}
            >
              <CheckCircle2 size={14} /> {copy.addExtractedRequirements}
            </ActionButton>
          </div>
        }
      >
        <div className={styles.modalBodyStack}>
          <TextAreaField
            variant="basic"
            label={copy.requirementsText}
            placeholder={copy.eGUploadYourCv}
            value={pastedReqText}
            onChange={(e) => setPastedReqText(e.target.value)}
          />
          {parsedPreview.extracted.length > 0 && (
            <div className={styles.modalBodyStack}>
              <strong style={{ fontSize: "0.82rem" }}>
                {copy.extractedRequirementsPreview}
              </strong>
              {parsedPreview.extracted.map((r) => (
                <div
                  key={r.id}
                  className={styles.badge}
                  style={{ justifyContent: "space-between", padding: "6px 10px" }}
                >
                  <span>{r.name}</span>
                  <span>
                    {r.acceptedFormats.join("/").toUpperCase()}
                    {r.maxSizeBytes ? ` <= ${formatBytes(r.maxSizeBytes)}` : ""}
                    {r.aspectRatio ? ` (${r.aspectRatio})` : ""}
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>
      </ModalDialog>

      {/* New Custom Requirement Modal */}
      <ModalDialog
        open={showNewReqModal}
        onClose={() => setShowNewReqModal(false)}
        title={copy.addCustomRequirement}
        maxWidth={520}
        footer={
          <div className={styles.modalFooter}>
            <ActionButton
              size="sm"
              variant="secondary"
              onClick={() => setShowNewReqModal(false)}
            >
              {copy.cancel}
            </ActionButton>
            <ActionButton
              size="sm"
              variant="primary"
              disabled={!newReqName.trim()}
              onClick={() => {
                if (!newReqName.trim()) return;
                const mb = parseFloat(newReqMaxMb.replace(",", ".")) || 2;
                const added: DocumentRequirement = {
                  id: makeReqId(),
                  name: newReqName.trim(),
                  description: "",
                  required: newReqRequired,
                  acceptedFormats: [newReqFormat],
                  maxSizeBytes: Math.round(mb * 1024 * 1024),
                  minSizeBytes: null,
                  minPages: null,
                  maxPages: null,
                  exactPages: null,
                  filenamePattern: `${newReqName.trim().replace(/\s+/g, "")}_{full_name}`,
                  aspectRatio: null,
                  minWidth: null,
                  minHeight: null,
                  backgroundNote: "",
                  requireWatermark: false,
                  manualChecklist: [],
                  aliases: [newReqName.trim().toLowerCase()],
                };
                updateProject((p) => ({
                  ...p,
                  requirements: [...p.requirements, added],
                }));
                showSnackbar(
                  copy.requirementAdded.replace("{name}", () => String(added.name)),
                  "success"
                );
                setNewReqName("");
                setShowNewReqModal(false);
              }}
            >
              {copy.add}
            </ActionButton>
          </div>
        }
      >
        <div className={styles.modalBodyStack}>
          <TextField
            variant="basic"
            label={copy.documentName}
            value={newReqName}
            onChange={(e) => setNewReqName(e.target.value)}
          />
          <div className={styles.varsGrid}>
            <CustomSelect
              variant="basic"
              layout="stacked"
              label={copy.acceptedFormat}
              value={newReqFormat}
              onChange={(val) => setNewReqFormat(val as FileFormat)}
              options={[
                { value: "pdf", label: "PDF" },
                { value: "jpg", label: "JPG / JPEG" },
                { value: "png", label: "PNG" },
                { value: "docx", label: "DOCX" },
              ]}
            />
            <TextField
              variant="basic"
              mono
              label={copy.maxSizeMb}
              value={newReqMaxMb}
              onChange={(e) => setNewReqMaxMb(e.target.value)}
            />
          </div>
          <label className={styles.checkboxLabel}>
            <Checkbox
              checked={newReqRequired}
              onChange={(e) => setNewReqRequired(e.target.checked)}
            />
            {copy.requiredDocument}
          </label>
        </div>
      </ModalDialog>

      {/* Preview Modal */}
      <ModalDialog
        open={Boolean(previewDoc && previewUrl)}
        onClose={() => setPreviewDoc(null)}
        title={
          previewDoc
            ? `${previewDoc.preparedName} (${formatBytes(previewDoc.preparedSizeBytes)})`
            : ""
        }
        maxWidth={820}
      >
        {previewDoc && previewUrl && (
          <>
            {previewDoc.preparedFormat === "pdf" ? (
              <iframe
                src={previewUrl}
                title={previewDoc.preparedName}
                className={styles.previewFrame}
              />
            ) : previewDoc.preparedFormat === "jpg" ||
              previewDoc.preparedFormat === "png" ||
              previewDoc.preparedFormat === "webp" ? (
              <img
                src={previewUrl}
                alt={previewDoc.preparedName}
                className={styles.previewImg}
              />
            ) : (
              <div style={{ padding: 20, textAlign: "center", color: "var(--muted)" }}>
                {copy.previewIsUnavailableForThis}
              </div>
            )}
          </>
        )}
      </ModalDialog>

      {/* FAQs */}
      <section aria-label={copy.frequentlyAskedQuestions}>
        <h2 style={{ fontSize: "1.15rem", fontWeight: 800, margin: "4px 0 8px" }}>
          {copy.frequentlyAskedQuestions}
        </h2>
        <div className={styles.faqGrid}>
          {copy.faqs.map((item) => (
            <article key={item.q} className={styles.faqCard}>
              <h3>{item.q}</h3>
              <p>{item.a}</p>
            </article>
          ))}
        </div>
      </section>

      <Snackbar snackbar={snackbar} onDismiss={dismissSnackbar} />
    </div>
  );
}
