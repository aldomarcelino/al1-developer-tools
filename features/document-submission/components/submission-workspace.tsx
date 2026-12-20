"use client";

import {
  useToolFile,
  useStagedToolFile,
  stageToolFile,
  type StagedToolFile,
} from "@/hooks/use-tool-file";
import { useEffect, useMemo, useRef, useState } from "react";
import {
  ArrowLeft,
  ClipboardPaste,
  FolderCheck,
  Plus,
  Trash2,
  Upload,
  CaseSensitive,
} from "lucide-react";
import { ToolFaq } from "@/components/cummon/tool-faq";
import { ToolHeader } from "@/components/cummon/tool-header";
import { ActionButton } from "@/components/ui/action-button";
import { Checkbox } from "@/components/ui/checkbox";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { CustomSelect } from "@/components/ui/custom-select";
import { SegmentedTabs } from "@/components/ui/segmented-tabs";
import { Snackbar } from "@/components/ui/snackbar";
import { useSnackbar } from "@/hooks/use-snackbar";
import { formatBytes } from "@/lib/format/file-size";
import { useI18n } from "@/lib/i18n/context";
import { formatMessage } from "@/lib/i18n/format-message";
import { inspectUploadedFile } from "../lib/inspector";
import { resolveFilename, suggestRequirementForDocument } from "../lib/matcher";
import {
  buildSubmissionZip,
  compressPdfToTarget,
  convertImageToPdf,
  prepareImageDocument,
} from "../lib/preparer";
import {
  clearAllProjectConfigs,
  createProjectFromTemplate,
  loadProjectConfigs,
  saveProjectConfigs,
} from "../lib/storage";
import type { SubmissionTemplateDef } from "../lib/templates";
import type {
  DocumentRequirement,
  PreparationActionKind,
  RequirementStatus,
  SubmissionProject,
  UploadedDocument,
} from "../lib/types";
import { validateProject } from "../lib/validators";
import { PackageSidebar } from "./package-sidebar";
import { ReadinessHero } from "./readiness-hero";
import { RequirementCard } from "./requirement-card";
import { StarterLanding } from "./starter-landing";
import {
  NewRequirementModal,
  PasteRequirementsModal,
  PreviewDocumentModal,
  TemplatePickerModal,
} from "./submission-modals";
import styles from "../styles.module.css";

type FilterValue = RequirementStatus | "all" | "optional";
type ViewStage = "start" | "workspace";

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

  const [viewStage, setViewStage] = useState<ViewStage>("start");
  const [hasSavedConfig, setHasSavedConfig] = useState(false);
  const [projects, setProjects] = useState<SubmissionProject[]>(() => [
    createProjectFromTemplate("job_application"),
  ]);
  const [activeProjectId, setActiveProjectId] = useState<string>(
    () => projects[0]?.id ?? ""
  );
  const [privateSession, setPrivateSession] = useState(false);

  const [filterStatus, setFilterStatus] = useState<FilterValue>("all");
  const [bulkDragOver, setBulkDragOver] = useState(false);
  const [busyDocId, setBusyDocId] = useState<string | null>(null);
  const [busyZip, setBusyZip] = useState(false);

  const [showTemplateModal, setShowTemplateModal] = useState(false);
  const [showPasteReqModal, setShowPasteReqModal] = useState(false);
  const [showNewReqModal, setShowNewReqModal] = useState(false);
  const [confirmClearOpen, setConfirmClearOpen] = useState(false);

  const [previewDoc, setPreviewDoc] = useState<UploadedDocument | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [zipName, setZipName] = useState("Submission_Package");
  const [includeFolder, setIncludeFolder] = useState(true);
  const [includeChecklist, setIncludeChecklist] = useState(false);

  const bulkInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    const loaded = loadProjectConfigs();
    if (loaded) {
      setProjects(loaded.projects);
      setActiveProjectId(loaded.activeProjectId);
      setHasSavedConfig(true);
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
      setHasSavedConfig(!privateSession);
      return next;
    });
  };

  const startFromTemplate = (tpl: SubmissionTemplateDef) => {
    const cleanTitle =
      tpl.id === "custom"
        ? locale === "id"
          ? tpl.nameId
          : tpl.name
        : (locale === "id" ? tpl.nameId : tpl.name).replace(/\s*\([^)]*\)/, "");
    const next = createProjectFromTemplate(tpl.id, cleanTitle);
    setProjects((prev) => {
      const list = hasSavedConfig ? [...prev, next] : [next];
      saveProjectConfigs(list, next.id, privateSession);
      return list;
    });
    setHasSavedConfig(!privateSession);
    setActiveProjectId(next.id);
    setFilterStatus("all");
    setViewStage("workspace");
    showSnackbar(
      copy.projectCreated.replace("{name}", () => String(cleanTitle)),
      "success"
    );
  };

  const validation = useMemo(() => validateProject(project), [project]);

  const handleBulkFiles = async (files: File[]) => {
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
            resolveFilename(
              r.filenamePattern,
              r,
              p.namingVars,
              doc.preparedFormat,
              idx + 1
            )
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
    showSnackbar(copy.renamedAssignedDocumentsUsingNaming, "success");
  };

  const docsById = new Map(project.documents.map((d) => [d.id, d]));
  const assignedDocIds = new Set(Object.values(project.assignments));
  const unassignedDocs = project.documents.filter((d) => !assignedDocIds.has(d.id));
  const assignedDocs = project.requirements
    .map((r) => {
      const id = project.assignments[r.id];
      return id ? docsById.get(id) : undefined;
    })
    .filter((d): d is UploadedDocument => Boolean(d));

  const sortedRequirements = [...project.requirements].sort(
    (a, b) => Number(b.required) - Number(a.required)
  );
  const filteredReqs = sortedRequirements.filter((req) => {
    const val = validation.byRequirement[req.id];
    if (filterStatus === "all") return true;
    if (filterStatus === "optional") return !req.required;
    return val?.status === filterStatus;
  });

  const optionalCount = project.requirements.filter((r) => !r.required).length;
  const filterOptions: Array<{ value: FilterValue; label: string; badge: number }> = [
    { value: "all", label: copy.all, badge: project.requirements.length },
    ...(validation.readiness.missingRequired > 0
      ? [
          {
            value: "missing" as const,
            label: copy.missingFilter,
            badge: validation.readiness.missingRequired,
          },
        ]
      : []),
    ...(validation.readiness.needsAttentionCount > 0
      ? [
          {
            value: "needs_attention" as const,
            label: copy.needsFixFilterCount,
            badge: validation.readiness.needsAttentionCount,
          },
        ]
      : []),
    ...(validation.readiness.manualReviewCount > 0
      ? [
          {
            value: "manual_review" as const,
            label: copy.manualReviewFilter,
            badge: validation.readiness.manualReviewCount,
          },
        ]
      : []),
    ...(validation.readiness.readyRequired > 0
      ? [
          {
            value: "ready" as const,
            label: copy.readyFilter,
            badge: validation.readiness.readyRequired,
          },
        ]
      : []),
    ...(optionalCount > 0
      ? [{ value: "optional" as const, label: copy.optional, badge: optionalCount }]
      : []),
  ];

  const [stagedFile, setStagedFile] = useState<StagedToolFile>();
  const [incomingName, setIncomingName] = useState("");
  useToolFile("document-submission-assistant", (file) => {
    setStagedFile(stageToolFile(file));
    setIncomingName(file.name);
  });
  useStagedToolFile(viewStage === "workspace" ? stagedFile : undefined, (file) => {
    setIncomingName("");
    void handleBulkFiles([file]);
  });

  const activeFilter = filterOptions.some((o) => o.value === filterStatus)
    ? filterStatus
    : "all";

  return (
    <div className={`workspace-page page-width ${styles.scope}`}>
      {viewStage === "start" && incomingName && (
        <p role="status">
          {incomingName} · {dict.common.chooseFileDestination}
        </p>
      )}
      {viewStage === "start" ? (
        <StarterLanding
          locale={locale}
          copy={copy}
          savedProject={hasSavedConfig ? project : null}
          onSelectTemplate={startFromTemplate}
          onPasteRequirements={() => setShowPasteReqModal(true)}
          onResumeSaved={() => setViewStage("workspace")}
        />
      ) : (
        <>
          <ToolHeader
            title={copy.documentSubmissionAssistant}
            toolSlug="document-submission-assistant"
            icon={<FolderCheck size={24} />}
          />

          {/* Calm Top Utility Row */}
          <div className={styles.topbar}>
            <div className={styles.topbarGroup}>
              <ActionButton
                size="sm"
                variant="secondary"
                onClick={() => setViewStage("start")}
              >
                <ArrowLeft size={14} aria-hidden="true" /> {copy.changeGoal}
              </ActionButton>

              {projects.length > 1 && (
                <CustomSelect
                  variant="compact"
                  ariaLabel={copy.activeSubmissionProject}
                  value={project.id}
                  onChange={(val) => setActiveProjectId(val)}
                  options={projects.map((p) => ({ value: p.id, label: p.title }))}
                />
              )}

              <ActionButton
                size="sm"
                variant="ghost"
                onClick={() => setShowTemplateModal(true)}
              >
                <Plus size={14} aria-hidden="true" /> {copy.newFromTemplate}
              </ActionButton>
            </div>

            <div className={styles.topbarGroup}>
              <ActionButton
                size="sm"
                variant="ghost"
                onClick={() => setShowPasteReqModal(true)}
              >
                <ClipboardPaste size={14} aria-hidden="true" /> {copy.pasteRequirements}
              </ActionButton>

              <label className={styles.checkboxLabel}>
                <Checkbox
                  checked={privateSession}
                  onChange={(e) => setPrivateSession(e.target.checked)}
                />
                {copy.privateSessionNoSave}
              </label>

              <ActionButton
                size="sm"
                variant="ghost"
                dangerHover
                aria-label={copy.clearData}
                onClick={() => setConfirmClearOpen(true)}
              >
                <Trash2 size={14} aria-hidden="true" /> {copy.clearData}
              </ActionButton>
            </div>
          </div>

          {/* Concise Readiness & Name Header */}
          <ReadinessHero
            project={project}
            readiness={validation.readiness}
            hasAttachedFiles={assignedDocs.length > 0}
            copy={copy}
            onUpdateName={(fullName) =>
              updateProject((p) => ({
                ...p,
                namingVars: { ...p.namingVars, fullName },
              }))
            }
            onUpdateDeadline={(deadline) => updateProject((p) => ({ ...p, deadline }))}
          />

          {/* Main 2-Column Workspace */}
          <div className={styles.mainGrid}>
            <div className={styles.checklistCol}>
              {/* Compact Bulk Drop Strip */}
              <div
                className={`${styles.bulkDropStrip} ${bulkDragOver ? styles.bulkDropStripActive : ""}`}
                onDragOver={(e) => {
                  e.preventDefault();
                  setBulkDragOver(true);
                }}
                onDragLeave={() => setBulkDragOver(false)}
                onDrop={(e) => {
                  e.preventDefault();
                  setBulkDragOver(false);
                  const files = Array.from(e.dataTransfer.files);
                  if (files.length > 0) handleBulkFiles(files);
                }}
              >
                <input
                  ref={bulkInputRef}
                  type="file"
                  accept=".pdf,.docx,.jpg,.jpeg,.png,.webp"
                  multiple
                  hidden
                  onChange={(e) => {
                    if (e.target.files?.length) {
                      handleBulkFiles(Array.from(e.target.files));
                    }
                    e.target.value = "";
                  }}
                />
                <div className={styles.bulkDropCopy}>
                  <Upload size={16} aria-hidden="true" />
                  <span>{copy.bulkDropHelp}</span>
                </div>
                <ActionButton
                  size="sm"
                  variant="secondary"
                  onClick={() => bulkInputRef.current?.click()}
                >
                  {copy.browseFiles}
                </ActionButton>
              </div>

              <div className={styles.checklistToolbar}>
                {filterOptions.length > 1 ? (
                  <SegmentedTabs<FilterValue>
                    size="xs"
                    ariaLabel={copy.submissionReadiness}
                    value={activeFilter}
                    onChange={setFilterStatus}
                    options={filterOptions}
                  />
                ) : (
                  <span className={styles.toolbarSpacer} />
                )}

                <div className={styles.topbarGroup}>
                  {assignedDocs.length > 0 && (
                    <ActionButton
                      size="sm"
                      variant="secondary"
                      onClick={handleBatchRename}
                    >
                      <CaseSensitive size={14} aria-hidden="true" /> {copy.renameAll}
                    </ActionButton>
                  )}
                  <ActionButton
                    size="sm"
                    variant="secondary"
                    onClick={() => setShowNewReqModal(true)}
                  >
                    <Plus size={14} aria-hidden="true" /> {copy.addRequirement}
                  </ActionButton>
                </div>
              </div>

              {project.requirements.length === 0 ? (
                <div className={styles.emptyCard}>
                  <h3>{copy.emptyChecklistTitle}</h3>
                  <p>{copy.emptyChecklistDesc}</p>
                  <div className={styles.topbarGroup}>
                    <ActionButton
                      size="sm"
                      variant="primary"
                      onClick={() => setShowTemplateModal(true)}
                    >
                      <Plus size={14} aria-hidden="true" /> {copy.newFromTemplate}
                    </ActionButton>
                    <ActionButton
                      size="sm"
                      variant="secondary"
                      onClick={() => setShowPasteReqModal(true)}
                    >
                      <ClipboardPaste size={14} aria-hidden="true" />{" "}
                      {copy.pasteRequirements}
                    </ActionButton>
                    <ActionButton
                      size="sm"
                      variant="secondary"
                      onClick={() => setShowNewReqModal(true)}
                    >
                      {copy.addRequirement}
                    </ActionButton>
                  </div>
                </div>
              ) : filteredReqs.length === 0 ? (
                <div className={styles.emptyCard}>
                  <h3>{copy.noMatchingTitle}</h3>
                  <ActionButton
                    size="sm"
                    variant="secondary"
                    onClick={() => setFilterStatus("all")}
                  >
                    {copy.showAllRequirements}
                  </ActionButton>
                </div>
              ) : (
                <div className={styles.reqList}>
                  {filteredReqs.map((req) => {
                    const summary = validation.byRequirement[req.id];
                    const docId = project.assignments[req.id];
                    const doc = docId ? docsById.get(docId) : undefined;
                    return (
                      <RequirementCard
                        key={req.id}
                        requirement={req}
                        summary={summary}
                        doc={doc}
                        locale={locale}
                        copy={copy}
                        busy={Boolean(doc && busyDocId === doc.id)}
                        onAttachFile={handleAssignFileForReq}
                        onDetachFile={(reqId) =>
                          updateProject((p) => {
                            const nextAssignments = { ...p.assignments };
                            delete nextAssignments[reqId];
                            return { ...p, assignments: nextAssignments };
                          })
                        }
                        onPreview={setPreviewDoc}
                        onDownload={(d) => {
                          triggerDownload(d.preparedBlob ?? d.file!, d.preparedName);
                          showSnackbar(
                            copy.downloadingFile.replace("{name}", () =>
                              String(d.preparedName)
                            ),
                            "success"
                          );
                        }}
                        onRemoveRequirement={(reqId) =>
                          updateProject((p) => {
                            const nextAssignments = { ...p.assignments };
                            delete nextAssignments[reqId];
                            return {
                              ...p,
                              requirements: p.requirements.filter((r) => r.id !== reqId),
                              assignments: nextAssignments,
                            };
                          })
                        }
                        onToggleManualCheck={(docIdToUpdate, evidenceKey, checked) =>
                          updateProject((p) => ({
                            ...p,
                            documents: p.documents.map((d) =>
                              d.id === docIdToUpdate
                                ? {
                                    ...d,
                                    manualConfirmations: {
                                      ...d.manualConfirmations,
                                      [evidenceKey]: checked,
                                    },
                                  }
                                : d
                            ),
                          }))
                        }
                        onRunAction={runAction}
                      />
                    );
                  })}
                </div>
              )}
            </div>

            <PackageSidebar
              project={project}
              unassignedDocs={unassignedDocs}
              assignedDocs={assignedDocs}
              readinessPercent={validation.readiness.readinessPercent}
              zipName={zipName}
              includeFolder={includeFolder}
              includeChecklist={includeChecklist}
              busyZip={busyZip}
              locale={locale}
              copy={copy}
              onAssignDoc={(reqId, docId) =>
                updateProject((p) => ({
                  ...p,
                  assignments: { ...p.assignments, [reqId]: docId },
                }))
              }
              onRemoveUnassignedDoc={(docId) =>
                updateProject((p) => ({
                  ...p,
                  documents: p.documents.filter((d) => d.id !== docId),
                }))
              }
              onZipNameChange={setZipName}
              onToggleFolder={setIncludeFolder}
              onToggleChecklist={setIncludeChecklist}
              onDownloadZip={async () => {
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
            />
          </div>
        </>
      )}

      {/* FAQs */}
      <div className={styles.faqWrap}>
        <ToolFaq
          title={copy.frequentlyAskedQuestions}
          items={copy.faqs.map((item, idx) => ({
            id: `submission-faq-${idx + 1}`,
            question: item.q,
            answer: item.a,
          }))}
        />
      </div>

      {/* Modals */}
      <TemplatePickerModal
        open={showTemplateModal}
        locale={locale}
        copy={copy}
        onClose={() => setShowTemplateModal(false)}
        onPick={(tpl) => {
          startFromTemplate(tpl);
          setShowTemplateModal(false);
        }}
      />

      <PasteRequirementsModal
        open={showPasteReqModal}
        copy={copy}
        onClose={() => setShowPasteReqModal(false)}
        onApply={(rawText, extracted) => {
          if (viewStage === "start") {
            const customTitle =
              locale === "id" ? "Daftar Syarat Portal" : "Custom Portal Checklist";
            const next: SubmissionProject = {
              ...createProjectFromTemplate("custom", customTitle),
              instructions: rawText,
              requirements: extracted,
            };
            setProjects((prev) => {
              const list = hasSavedConfig ? [...prev, next] : [next];
              saveProjectConfigs(list, next.id, privateSession);
              return list;
            });
            setHasSavedConfig(!privateSession);
            setActiveProjectId(next.id);
            setFilterStatus("all");
            setViewStage("workspace");
          } else {
            updateProject((p) => ({
              ...p,
              instructions: rawText,
              requirements: [...p.requirements, ...extracted],
            }));
          }
          setShowPasteReqModal(false);
          showSnackbar(
            copy.requirementsAdded.replace("{count}", () => String(extracted.length)),
            "success"
          );
        }}
      />

      <NewRequirementModal
        open={showNewReqModal}
        copy={copy}
        onClose={() => setShowNewReqModal(false)}
        onAdd={(added) => {
          updateProject((p) => ({
            ...p,
            requirements: [...p.requirements, added],
          }));
          showSnackbar(
            copy.requirementAdded.replace("{name}", () => String(added.name)),
            "success"
          );
          setShowNewReqModal(false);
        }}
      />

      <PreviewDocumentModal
        doc={previewDoc}
        url={previewUrl}
        copy={copy}
        onClose={() => setPreviewDoc(null)}
      />

      <ConfirmDialog
        open={confirmClearOpen}
        onClose={() => setConfirmClearOpen(false)}
        title={copy.clearConfirmTitle}
        description={copy.clearConfirmDesc}
        confirmLabel={copy.clearData}
        onConfirm={() => {
          clearAllProjectConfigs();
          const fresh = createProjectFromTemplate("job_application");
          setProjects([fresh]);
          setActiveProjectId(fresh.id);
          setHasSavedConfig(false);
          setFilterStatus("all");
          setConfirmClearOpen(false);
          setViewStage("start");
          showSnackbar(copy.allProjectConfigsCleared, "info");
        }}
      />

      <Snackbar snackbar={snackbar} onDismiss={dismissSnackbar} />
    </div>
  );
}
