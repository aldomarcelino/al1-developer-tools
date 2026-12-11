"use client";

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

type Translate = (en: string, id: string) => string;

function requirementStatusLabel(
  status: RequirementStatus,
  t: Translate
): { label: string; tone: "green" | "orange" | "yellow" | "neutral" } {
  switch (status) {
    case "ready":
      return { label: t("Ready", "Siap Dikirim"), tone: "green" };
    case "needs_attention":
      return { label: t("Needs attention", "Perlu Diperbaiki"), tone: "orange" };
    case "manual_review":
      return { label: t("Manual review", "Pemeriksaan Manual"), tone: "yellow" };
    case "uploaded":
      return { label: t("Uploaded", "Diunggah"), tone: "neutral" };
    case "optional_empty":
      return { label: t("Optional", "Opsional"), tone: "neutral" };
    case "missing":
      return { label: t("Missing", "Belum Lengkap"), tone: "orange" };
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
  const t: Translate = (en, id) => (locale === "id" ? id : en);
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
      t(
        `Added ${inspected.length} file(s).`,
        `${inspected.length} file ditambahkan.`
      ),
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
    showSnackbar(t(`Attached "${doc.originalName}".`, `"${doc.originalName}" dilampirkan.`), "success");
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
        showSnackbar(t(`Renamed to "${nextName}".`, `Diubah menjadi "${nextName}".`), "success");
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
          const msg = t(
            `Compressed to ${formatBytes(res.blob.size)}, still above ${formatBytes(req.maxSizeBytes)}. Consider splitting pages or re-exporting from source.`,
            `Dikompres ke ${formatBytes(res.blob.size)}, masih di atas batas ${formatBytes(req.maxSizeBytes)}. Pertimbangkan memisahkan halaman.`
          );
          setStatusNotice(msg);
          showSnackbar(msg, "info");
        } else {
          showSnackbar(
            t(`Compressed to ${formatBytes(res.blob.size)}.`, `Dikompres ke ${formatBytes(res.blob.size)}.`),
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
        showSnackbar(t("Image prepared.", "Gambar siap."), "success");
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
        showSnackbar(t("Converted to PDF.", "Berhasil diubah ke PDF."), "success");
      }
    } catch (err) {
      const msg = err instanceof Error ? err.message : t("Preparation failed.", "Persiapan gagal.");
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
    const msg = t(
      "Renamed assigned documents using naming patterns.",
      "Nama dokumen diperbarui sesuai pola."
    );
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
        return t("Compress PDF", "Kompres PDF");
      case "compress_image":
        return t("Compress Image", "Kompres Gambar");
      case "resize_crop_image":
        return t("Crop / Fix Ratio", "Potong / Perbaiki Rasio");
      case "convert_to_pdf":
        return t("Convert to PDF", "Ubah ke PDF");
      case "convert_to_jpg":
        return t("Convert to JPG", "Ubah ke JPG");
      case "rename_file":
        return t("Auto-Rename", "Ubah Nama Otomatis");
      case "split_pdf":
        return t("Split PDF", "Pisah PDF");
      case "add_watermark":
        return t("Watermark KTP/KK", "Tambah Watermark");
      case "check_ats_resume":
        return t("Check ATS CV", "Cek CV ATS");
    }
  };

  return (
    <div className={`workspace-page page-width ${styles.scope}`}>
      <ToolHeader
        title={t("Document Submission Assistant", "Asisten Persiapan Dokumen")}
        toolSlug="document-submission-assistant"
        icon={<FolderCheck size={24} />}
      />

      {/* Top Project Bar */}
      <div className={styles.topbar}>
        <div className={styles.topbarGroup}>
          <CustomSelect
            variant="basic"
            ariaLabel={t("Active submission project", "Proyek pengajuan aktif")}
            value={project.id}
            onChange={(val) => setActiveProjectId(val)}
            options={projects.map((p) => ({ value: p.id, label: p.title }))}
          />

          <ActionButton size="sm" variant="secondary" onClick={() => setShowTemplateModal(true)}>
            <Plus size={14} /> {t("New from Template", "Proyek Baru")}
          </ActionButton>

          <ActionButton size="sm" variant="secondary" onClick={() => setShowPasteReqModal(true)}>
            <ClipboardPaste size={14} /> {t("Paste Requirements", "Tempel Syarat")}
          </ActionButton>
        </div>

        <div className={styles.topbarGroup}>
          <label className={styles.checkboxLabel}>
            <Checkbox
              checked={privateSession}
              onChange={(e) => setPrivateSession(e.target.checked)}
            />
            {t("Private Session (No Save)", "Sesi Privat (Tanpa Simpan)")}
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
              const msg = t("All project configs cleared.", "Semua konfigurasi proyek dihapus.");
              setStatusNotice(msg);
              showSnackbar(msg, "info");
            }}
          >
            <Trash2 size={14} /> {t("Clear Data", "Hapus Data")}
          </ActionButton>
        </div>
      </div>

      {/* Readiness Hero */}
      <section className={styles.readinessHero}>
        <div className={styles.readinessCol}>
          <div className={styles.eyebrow}>
            {t("Submission Readiness", "Kesiapan Berkas")} — {project.title}
          </div>
          <div className={styles.pctRow}>
            <span className={styles.giantPct}>
              {validation.readiness.readinessPercent !== null
                ? `${validation.readiness.readinessPercent}%`
                : "—"}
            </span>
            <span className={styles.pctSub}>
              {validation.readiness.totalRequired > 0
                ? t(
                    `${validation.readiness.readyRequired} of ${validation.readiness.totalRequired} required documents ready`,
                    `${validation.readiness.readyRequired} dari ${validation.readiness.totalRequired} dokumen wajib siap`
                  )
                : t(
                    "Add required documents to track readiness",
                    "Tambahkan dokumen wajib untuk melacak kesiapan"
                  )}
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
              {t("Ready:", "Siap:")} {validation.readiness.readyRequired}
            </span>
            <span className={`${styles.badge} ${styles.badgeOrange}`}>
              {t("Needs attention:", "Perlu diperbaiki:")}{" "}
              {validation.readiness.needsAttentionCount}
            </span>
            <span className={`${styles.badge} ${styles.badgeYellow}`}>
              {t("Manual review:", "Cek manual:")} {validation.readiness.manualReviewCount}
            </span>
            <span className={styles.badge}>
              {t("Missing:", "Kurang:")} {validation.readiness.missingRequired}
            </span>
          </div>
        </div>

        <div className={styles.readinessSide}>
          <div className={styles.varsGrid}>
            <TextField
              variant="basic"
              label={t("Applicant Name (for filenames)", "Nama Lengkap (untuk nama file)")}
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
              label={t("Deadline (optional)", "Batas Waktu (opsional)")}
              value={project.deadline}
              onChange={(e) => updateProject((p) => ({ ...p, deadline: e.target.value }))}
            />
          </div>
          <div className={styles.privacyNote}>
            <Lock size={13} aria-hidden="true" />
            <span>
              {t(
                "Your documents stay on your device. Preparation and validation happen locally in your browser.",
                "Dokumen Anda tetap di perangkat Anda. Validasi dan persiapan berjalan lokal di browser."
              )}
            </span>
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
                  ["all", t("All", "Semua")],
                  ["missing", t("Missing", "Kurang")],
                  ["needs_attention", t("Needs attention", "Perlu Perbaikan")],
                  ["manual_review", t("Manual review", "Cek Manual")],
                  ["ready", t("Ready", "Siap")],
                  ["optional", t("Optional", "Opsional")],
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
                <Wand2 size={14} /> {t("Rename All", "Ubah Nama Semua")}
              </ActionButton>
              <ActionButton
                size="sm"
                variant="secondary"
                onClick={() => setShowNewReqModal(true)}
              >
                <Plus size={14} /> {t("Add Requirement", "Tambah Syarat")}
              </ActionButton>
            </div>
          </div>

          {filteredReqs.map((req) => {
            const summary = validation.byRequirement[req.id];
            const docId = project.assignments[req.id];
            const doc = docId ? docsById.get(docId) : undefined;
            const badge = requirementStatusLabel(summary.status, t);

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
                        {req.required ? t("Required", "Wajib") : t("Optional", "Opsional")}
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
                      <Upload size={13} /> {doc ? t("Replace", "Ganti") : t("Upload", "Unggah")}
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
                        <Eye size={13} /> {t("Preview", "Pratinjau")}
                      </ActionButton>
                    )}
                    <ActionButton
                      size="sm"
                      iconOnly
                      dangerHover
                      aria-label={t("Remove requirement", "Hapus syarat")}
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
                            t(`Downloading ${doc.preparedName}...`, `Mengunduh ${doc.preparedName}...`),
                            "success"
                          );
                        }}
                      >
                        <Download size={12} /> {t("Download", "Unduh")}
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
                            {t("Confirm", "Konfirmasi")}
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
                              {busyDocId === doc.id
                                ? t("Working...", "Memproses...")
                                : actionLabel(act)}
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
            <h3 className={styles.cardTitle}>
              {t("Bulk Document Upload", "Unggah Banyak Dokumen")}
            </h3>
            <DropArea
              variant="centered"
              iconTone="lime"
              title={t("Drop files to auto-match", "Letakkan file untuk dicocokkan")}
              description={t("PDF, DOCX, JPG, PNG, WebP", "PDF, DOCX, JPG, PNG, WebP")}
              accept=".pdf,.docx,.jpg,.jpeg,.png,.webp"
              fileKind="doc"
              multiple
              buttonLabel={t("Browse files", "Pilih file")}
              onFiles={handleBulkFiles}
            />

            {unassignedDocs.length > 0 && (
              <div className={styles.modalBodyStack}>
                <strong style={{ fontSize: "0.8rem" }}>
                  {t("Unassigned Documents", "Dokumen Belum Ditetapkan")} ({unassignedDocs.length})
                </strong>
                {unassignedDocs.map((d) => (
                  <div key={d.id} className={styles.unassignedRow}>
                    <span className={styles.unassignedName}>{d.originalName}</span>
                    <CustomSelect
                      variant="basic"
                      className={styles.unassignedSelect}
                      ariaLabel={t("Assign to requirement", "Tetapkan ke syarat")}
                      value=""
                      onChange={(val) => {
                        if (!val) return;
                        updateProject((p) => ({
                          ...p,
                          assignments: { ...p.assignments, [val]: d.id },
                        }));
                      }}
                      options={[
                        { value: "", label: t("Assign to...", "Tetapkan ke...") },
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
              {t("Final Submission Package", "Paket Pengajuan Akhir")}
            </h3>

            {validation.readiness.readinessPercent !== 100 && (
              <Alert variant="warning">
                {t(
                  "Some mandatory checks are still incomplete. You can still download attached files, or resolve remaining items first.",
                  "Beberapa syarat wajib belum selesai. Anda tetap bisa mengunduh file terlampir, atau selesaikan terlebih dahulu."
                )}
              </Alert>
            )}

            <TextField
              variant="basic"
              mono
              label={t("ZIP Package Name", "Nama File ZIP")}
              value={zipName}
              onChange={(e) => setZipName(e.target.value)}
            />

            <label className={styles.checkboxLabel}>
              <Checkbox
                checked={includeFolder}
                onChange={(e) => setIncludeFolder(e.target.checked)}
              />
              {t("Organize inside a folder", "Susun dalam folder")}
            </label>

            <label className={styles.checkboxLabel}>
              <Checkbox
                checked={includeChecklist}
                onChange={(e) => setIncludeChecklist(e.target.checked)}
              />
              {t("Include Checklist.txt summary", "Sertakan ringkasan Checklist.txt")}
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
                    t(`Downloaded ${filename}.`, `Berhasil mengunduh ${filename}.`),
                    "success"
                  );
                } finally {
                  setBusyZip(false);
                }
              }}
            >
              <Download size={15} />
              {busyZip
                ? t("Building ZIP...", "Membuat ZIP...")
                : t("Download ZIP Package", "Unduh Paket ZIP")}
            </ActionButton>

            <div className={styles.relatedLinks}>
              <strong style={{ fontSize: "0.8rem" }}>
                {t("Related Ramupod Tools", "Alat Terkait Ramupod")}
              </strong>
              <Link href="/tools/ats-resume-checker" className={styles.relatedLink}>
                <span>{t("ATS Resume Checker", "Pemeriksa CV ATS")}</span>
                <ArrowRight size={13} />
              </Link>
              <Link href="/tools/pas-foto-studio" className={styles.relatedLink}>
                <span>{t("Pas Foto Studio", "Studio Pas Foto")}</span>
                <ArrowRight size={13} />
              </Link>
              <Link href="/tools/job-application-tracker" className={styles.relatedLink}>
                <span>{t("Job Application Tracker", "Pelacak Lamaran Kerja")}</span>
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
        title={t("Start from a Suggested Template", "Mulai dari Template Awal")}
        maxWidth={640}
      >
        <div className={styles.modalBodyStack}>
          <p style={{ margin: 0, fontSize: "0.82rem", color: "var(--muted)" }}>
            {t(
              "Templates are editable starting points—always confirm official limits with the receiving organization.",
              "Template bersifat dapat diedit—selalu konfirmasi batas resmi dengan instansi tujuan."
            )}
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
                    t(`Created "${tpl.name}".`, `Proyek "${tpl.nameId}" dibuat.`),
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
        title={t("Paste Submission Requirements", "Tempel Syarat Dokumen")}
        maxWidth={600}
        footer={
          <div className={styles.modalFooter}>
            <ActionButton size="sm" variant="secondary" onClick={() => setShowPasteReqModal(false)}>
              {t("Cancel", "Batal")}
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
                  t(
                    `Added ${parsedPreview.extracted.length} requirement(s).`,
                    `${parsedPreview.extracted.length} syarat ditambahkan.`
                  ),
                  "success"
                );
              }}
            >
              <CheckCircle2 size={14} /> {t("Add Extracted Requirements", "Tambahkan Syarat")}
            </ActionButton>
          </div>
        }
      >
        <div className={styles.modalBodyStack}>
          <TextAreaField
            variant="basic"
            label={t("Requirements Text", "Teks Persyaratan")}
            placeholder={t(
              'e.g. "Upload your CV in PDF format, max 2 MB. Academic transcript must be PDF, max 1 MB. Passport photo must be JPG, 3x4, max 500 KB."',
              'mis. "Unggah CV format PDF maksimal 2 MB. Transkrip nilai PDF maksimal 1 MB. Pas foto JPG 3x4 maksimal 500 KB."'
            )}
            value={pastedReqText}
            onChange={(e) => setPastedReqText(e.target.value)}
          />
          {parsedPreview.extracted.length > 0 && (
            <div className={styles.modalBodyStack}>
              <strong style={{ fontSize: "0.82rem" }}>
                {t("Extracted Requirements Preview:", "Pratinjau Syarat Terdeteksi:")}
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
        title={t("Add Custom Requirement", "Tambah Syarat Dokumen")}
        maxWidth={520}
        footer={
          <div className={styles.modalFooter}>
            <ActionButton size="sm" variant="secondary" onClick={() => setShowNewReqModal(false)}>
              {t("Cancel", "Batal")}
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
                  t(`Added "${added.name}".`, `"${added.name}" ditambahkan.`),
                  "success"
                );
                setNewReqName("");
                setShowNewReqModal(false);
              }}
            >
              {t("Add", "Tambah")}
            </ActionButton>
          </div>
        }
      >
        <div className={styles.modalBodyStack}>
          <TextField
            variant="basic"
            label={t("Document Name", "Nama Dokumen")}
            value={newReqName}
            onChange={(e) => setNewReqName(e.target.value)}
          />
          <div className={styles.varsGrid}>
            <CustomSelect
              variant="basic"
              layout="stacked"
              label={t("Accepted Format", "Format")}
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
              label={t("Max Size (MB)", "Ukuran Maks (MB)")}
              value={newReqMaxMb}
              onChange={(e) => setNewReqMaxMb(e.target.value)}
            />
          </div>
          <label className={styles.checkboxLabel}>
            <Checkbox
              checked={newReqRequired}
              onChange={(e) => setNewReqRequired(e.target.checked)}
            />
            {t("Required document", "Dokumen wajib")}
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
                {t(
                  "Preview is unavailable for this format. Verify file metadata above.",
                  "Pratinjau tidak tersedia untuk format ini."
                )}
              </div>
            )}
          </>
        )}
      </ModalDialog>

      {/* FAQs */}
      <section aria-label={t("Frequently Asked Questions", "Pertanyaan Umum")}>
        <h2 style={{ fontSize: "1.15rem", fontWeight: 800, margin: "4px 0 8px" }}>
          {t("Frequently Asked Questions", "Pertanyaan Umum")}
        </h2>
        <div className={styles.faqGrid}>
          {dict.documentSubmission.faqs.map((item) => (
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
