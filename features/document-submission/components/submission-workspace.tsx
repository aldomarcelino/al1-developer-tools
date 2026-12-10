"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import {
  AlertTriangle,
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
  X,
} from "lucide-react";
import { ToolHeader } from "@/components/cummon/tool-header";
import { DropArea } from "@/components/ui/drop-area";
import { formatBytes } from "@/lib/format/file-size";
import { useI18n } from "@/lib/i18n/context";
import shared from "@/styles/shared/toolkit.module.css";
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

  const project =
    projects.find((p) => p.id === activeProjectId) ?? projects[0];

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
  };

  const handleAssignFileForReq = async (reqId: string, files: File[]) => {
    if (!files[0]) return;
    const doc = await inspectUploadedFile(files[0]);
    updateProject((p) => ({
      ...p,
      documents: [...p.documents, doc],
      assignments: { ...p.assignments, [reqId]: doc.id },
    }));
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
          setStatusNotice(
            t(
              `Compressed to ${formatBytes(res.blob.size)}, still above ${formatBytes(req.maxSizeBytes)}. Consider splitting pages or re-exporting from source.`,
              `Dikompres ke ${formatBytes(res.blob.size)}, masih di atas batas ${formatBytes(req.maxSizeBytes)}. Pertimbangkan memisahkan halaman.`
            )
          );
        }
      } else if (action === "compress_image" || action === "convert_to_jpg" || action === "resize_crop_image") {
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
      }
    } catch (err) {
      setStatusNotice(err instanceof Error ? err.message : "Preparation failed.");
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
    setStatusNotice(t("Renamed assigned documents using naming patterns.", "Nama dokumen diperbarui sesuai pola."));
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
    <div className={`${shared.shell} page-width ${styles.shell}`}>
      <ToolHeader
        title={t("Document Submission Assistant", "Asisten Persiapan Dokumen")}
        toolSlug="document-submission-assistant"
        icon={<FolderCheck size={22} />}
        showBreadcrumbs
      />

      {/* Top Project Bar */}
      <div className={styles.topbar}>
        <div style={{ display: "flex", flexWrap: "wrap", gap: 8, alignItems: "center" }}>
          <select
            className={styles.select}
            style={{ width: "auto", fontWeight: 800 }}
            aria-label={t("Active submission project", "Proyek pengajuan aktif")}
            value={project.id}
            onChange={(e) => setActiveProjectId(e.target.value)}
          >
            {projects.map((p) => (
              <option key={p.id} value={p.id}>
                {p.title}
              </option>
            ))}
          </select>

          <button type="button" className={styles.btn} onClick={() => setShowTemplateModal(true)}>
            <Plus size={14} /> {t("New from Template", "Proyek Baru")}
          </button>

          <button type="button" className={styles.btn} onClick={() => setShowPasteReqModal(true)}>
            <ClipboardPaste size={14} /> {t("Paste Requirements", "Tempel Syarat")}
          </button>
        </div>

        <div style={{ display: "flex", flexWrap: "wrap", gap: 8, alignItems: "center" }}>
          <label style={{ display: "flex", alignItems: "center", gap: 6, fontSize: "0.78rem", fontWeight: 700, cursor: "pointer" }}>
            <input
              type="checkbox"
              checked={privateSession}
              onChange={(e) => setPrivateSession(e.target.checked)}
            />
            {t("Private Session (No Save)", "Sesi Privat (Tanpa Simpan)")}
          </label>
          <button
            type="button"
            className={styles.btn}
            style={{ color: "var(--error)" }}
            onClick={() => {
              clearAllProjectConfigs();
              const fresh = createProjectFromTemplate("job_application");
              setProjects([fresh]);
              setActiveProjectId(fresh.id);
              setStatusNotice(t("All project configs cleared.", "Semua konfigurasi proyek dihapus."));
            }}
          >
            <Trash2 size={14} /> {t("Clear Data", "Hapus Data")}
          </button>
        </div>
      </div>

      {/* Readiness Hero */}
      <section className={styles.readinessHero}>
        <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
          <div style={{ fontSize: "0.78rem", fontWeight: 800, textTransform: "uppercase", letterSpacing: "0.06em", color: "var(--muted)" }}>
            {t("Submission Readiness", "Kesiapan Berkas")} — {project.title}
          </div>
          <div style={{ display: "flex", alignItems: "baseline", gap: 12 }}>
            <span className={styles.giantPct}>
              {validation.readiness.readinessPercent !== null
                ? `${validation.readiness.readinessPercent}%`
                : "—"}
            </span>
            <span style={{ fontSize: "0.9rem", fontWeight: 700, color: "var(--muted)" }}>
              {validation.readiness.totalRequired > 0
                ? t(
                    `${validation.readiness.readyRequired} of ${validation.readiness.totalRequired} required documents ready`,
                    `${validation.readiness.readyRequired} dari ${validation.readiness.totalRequired} dokumen wajib siap`
                  )
                : t("Add required documents to track readiness", "Tambahkan dokumen wajib untuk melacak kesiapan")}
            </span>
          </div>

          <div className={styles.progressTrack}>
            <div
              style={{
                width: `${validation.readiness.readinessPercent ?? 0}%`,
                background: "var(--palette-green)",
              }}
            />
          </div>

          <div style={{ display: "flex", flexWrap: "wrap", gap: 8 }}>
            <span className={`${styles.badge} ${styles.badgeGreen}`}>
              {t("Ready:", "Siap:")} {validation.readiness.readyRequired}
            </span>
            <span className={`${styles.badge} ${styles.badgeOrange}`}>
              {t("Needs attention:", "Perlu diperbaiki:")} {validation.readiness.needsAttentionCount}
            </span>
            <span className={`${styles.badge} ${styles.badgeYellow}`}>
              {t("Manual review:", "Cek manual:")} {validation.readiness.manualReviewCount}
            </span>
            <span className={styles.badge}>
              {t("Missing:", "Kurang:")} {validation.readiness.missingRequired}
            </span>
          </div>
        </div>

        <div style={{ display: "flex", flexDirection: "column", justifyContent: "space-between", gap: 10 }}>
          <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 8 }}>
            <label className={styles.label}>
              {t("Applicant Name (for filenames)", "Nama Lengkap (untuk nama file)")}
              <input
                type="text"
                className={styles.input}
                value={project.namingVars.fullName}
                onChange={(e) =>
                  updateProject((p) => ({
                    ...p,
                    namingVars: { ...p.namingVars, fullName: e.target.value },
                  }))
                }
              />
            </label>
            <label className={styles.label}>
              {t("Deadline (optional)", "Batas Waktu (opsional)")}
              <input
                type="date"
                className={styles.input}
                value={project.deadline}
                onChange={(e) =>
                  updateProject((p) => ({ ...p, deadline: e.target.value }))
                }
              />
            </label>
          </div>
          <div style={{ display: "flex", alignItems: "center", gap: 8, fontSize: "0.78rem", color: "var(--muted)" }}>
            <Lock size={13} color="var(--palette-green)" />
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
        <div className={styles.badge} style={{ padding: "10px 14px", borderRadius: 12 }}>
          <AlertTriangle size={14} color="var(--palette-orange)" /> {statusNotice}
        </div>
      )}

      {/* Main Workspace */}
      <div className={styles.mainGrid}>
        {/* Left: Checklist Workspace */}
        <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
          <div style={{ display: "flex", flexWrap: "wrap", justifyContent: "space-between", alignItems: "center", gap: 8 }}>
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
                <button
                  key={id}
                  type="button"
                  className={`${styles.btn} ${filterStatus === id ? styles.badgeGreen : ""}`}
                  style={{ minHeight: 30, padding: "4px 10px", fontSize: "0.78rem" }}
                  onClick={() => setFilterStatus(id)}
                >
                  {lbl}
                </button>
              ))}
            </div>

            <div style={{ display: "flex", gap: 8 }}>
              <button type="button" className={styles.btn} onClick={handleBatchRename}>
                <Wand2 size={14} /> {t("Rename All", "Ubah Nama Semua")}
              </button>
              <button type="button" className={styles.btn} onClick={() => setShowNewReqModal(true)}>
                <Plus size={14} /> {t("Add Requirement", "Tambah Syarat")}
              </button>
            </div>
          </div>

          {filteredReqs.map((req) => {
            const summary = validation.byRequirement[req.id];
            const docId = project.assignments[req.id];
            const doc = docId ? docsById.get(docId) : undefined;
            const badge = requirementStatusLabel(summary.status, t);

            return (
              <article key={req.id} className={styles.reqCard}>
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", gap: 10, flexWrap: "wrap" }}>
                  <div>
                    <div style={{ display: "flex", alignItems: "center", gap: 8, flexWrap: "wrap" }}>
                      <strong style={{ fontSize: "0.98rem" }}>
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
                    <div style={{ fontSize: "0.78rem", color: "var(--muted)", marginTop: 4 }}>
                      {req.acceptedFormats.map((f) => f.toUpperCase()).join("/")}
                      {req.maxSizeBytes ? ` • <= ${formatBytes(req.maxSizeBytes)}` : ""}
                      {req.maxPages ? ` • <= ${req.maxPages}p` : ""}
                      {req.aspectRatio ? ` • ${req.aspectRatio}` : ""}
                    </div>
                  </div>

                  <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
                    <label className={styles.btn} style={{ cursor: "pointer", minHeight: 32, padding: "4px 10px" }}>
                      <Upload size={13} /> {doc ? t("Replace", "Ganti") : t("Upload", "Unggah")}
                      <input
                        type="file"
                        hidden
                        onChange={(e) => {
                          if (e.target.files) handleAssignFileForReq(req.id, Array.from(e.target.files));
                        }}
                      />
                    </label>
                    {doc && (
                      <button
                        type="button"
                        className={styles.btn}
                        style={{ minHeight: 32, padding: "4px 10px" }}
                        onClick={() => setPreviewDoc(doc)}
                      >
                        <Eye size={13} /> {t("Preview", "Pratinjau")}
                      </button>
                    )}
                    <button
                      type="button"
                      className={styles.btn}
                      style={{ minHeight: 32, padding: "4px 8px" }}
                      aria-label={t("Remove requirement", "Hapus syarat")}
                      onClick={() =>
                        updateProject((p) => ({
                          ...p,
                          requirements: p.requirements.filter((r) => r.id !== req.id),
                        }))
                      }
                    >
                      <Trash2 size={13} />
                    </button>
                  </div>
                </div>

                {doc && (
                  <div style={{ padding: 10, borderRadius: 12, background: "var(--surface-inset)", fontSize: "0.82rem", display: "flex", flexDirection: "column", gap: 6 }}>
                    <div style={{ display: "flex", justifyContent: "space-between", flexWrap: "wrap", gap: 6 }}>
                      <span>
                        <FileText size={13} style={{ verticalAlign: "middle", marginRight: 4 }} />
                        <strong>{doc.preparedName}</strong> ({formatBytes(doc.preparedSizeBytes)}
                        {doc.preparedPageCount ? `, ${doc.preparedPageCount}p` : ""}
                        {doc.preparedWidth && doc.preparedHeight
                          ? `, ${doc.preparedWidth}×${doc.preparedHeight}`
                          : ""}
                        )
                      </span>
                      <button
                        type="button"
                        className={styles.btn}
                        style={{ minHeight: 26, padding: "2px 8px", fontSize: "0.74rem" }}
                        onClick={() =>
                          triggerDownload(doc.preparedBlob ?? doc.file!, doc.preparedName)
                        }
                      >
                        <Download size={12} /> {t("Download", "Unduh")}
                      </button>
                    </div>

                    {/* Validation Checks */}
                    {summary.checks.map((chk) => (
                      <div
                        key={chk.ruleId}
                        style={{
                          display: "flex",
                          justifyContent: "space-between",
                          alignItems: "center",
                          gap: 8,
                          flexWrap: "wrap",
                          fontSize: "0.78rem",
                        }}
                      >
                        <span>
                          {chk.status === "passed" || chk.status === "manually_confirmed"
                            ? "✓"
                            : chk.status === "failed"
                              ? "✕"
                              : "!"}{" "}
                          {locale === "id" ? chk.explanationId : chk.explanation}
                        </span>

                        {chk.status === "not_checked" && (
                          <label style={{ display: "flex", alignItems: "center", gap: 5, fontWeight: 700, cursor: "pointer" }}>
                            <input
                              type="checkbox"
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

                    {/* Integrated Fixing Actions */}
                    {summary.recommendedActions.length > 0 && (
                      <div style={{ display: "flex", flexWrap: "wrap", gap: 6, marginTop: 4 }}>
                        {summary.recommendedActions.map((act) =>
                          act === "add_watermark" ? (
                            <Link
                              key={act}
                              href="/tools/watermark-ktp-kk"
                              className={styles.btn}
                              style={{ minHeight: 28, padding: "3px 10px", fontSize: "0.76rem", textDecoration: "none" }}
                            >
                              {actionLabel(act)} <ArrowRight size={12} />
                            </Link>
                          ) : act === "split_pdf" ? (
                            <Link
                              key={act}
                              href="/tools/pdf-merge-split"
                              className={styles.btn}
                              style={{ minHeight: 28, padding: "3px 10px", fontSize: "0.76rem", textDecoration: "none" }}
                            >
                              {actionLabel(act)} <ArrowRight size={12} />
                            </Link>
                          ) : (
                            <button
                              key={act}
                              type="button"
                              className={styles.primaryBtn}
                              style={{ minHeight: 28, padding: "3px 10px", fontSize: "0.76rem" }}
                              disabled={busyDocId === doc.id}
                              onClick={() => runAction(req, doc, act)}
                            >
                              <Sparkles size={12} />
                              {busyDocId === doc.id ? t("Working...", "Memproses...") : actionLabel(act)}
                            </button>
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
        <div style={{ display: "flex", flexDirection: "column", gap: 14 }}>
          <div className={styles.card}>
            <h3 style={{ margin: 0, fontSize: "0.98rem", fontWeight: 800 }}>
              {t("Bulk Document Upload", "Unggah Banyak Dokumen")}
            </h3>
            <DropArea
              title={t("Drop files to auto-match", "Letakkan file untuk dicocokkan")}
              description={t("PDF, DOCX, JPG, PNG, WebP", "PDF, DOCX, JPG, PNG, WebP")}
              accept=".pdf,.docx,.jpg,.jpeg,.png,.webp"
              fileKind="doc"
              multiple
              buttonLabel={t("Browse files", "Pilih file")}
              onFiles={handleBulkFiles}
            />

            {unassignedDocs.length > 0 && (
              <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
                <strong style={{ fontSize: "0.8rem" }}>
                  {t("Unassigned Documents", "Dokumen Belum Ditetapkan")} ({unassignedDocs.length})
                </strong>
                {unassignedDocs.map((d) => (
                  <div key={d.id} style={{ display: "flex", gap: 6, alignItems: "center" }}>
                    <span style={{ flex: 1, fontSize: "0.78rem", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
                      {d.originalName}
                    </span>
                    <select
                      className={styles.select}
                      style={{ width: 130, minHeight: 28, fontSize: "0.74rem" }}
                      value=""
                      onChange={(e) => {
                        if (!e.target.value) return;
                        updateProject((p) => ({
                          ...p,
                          assignments: { ...p.assignments, [e.target.value]: d.id },
                        }));
                      }}
                    >
                      <option value="">{t("Assign to...", "Tetapkan ke...")}</option>
                      {project.requirements.map((r) => (
                        <option key={r.id} value={r.id}>
                          {locale === "id" && r.nameId ? r.nameId : r.name}
                        </option>
                      ))}
                    </select>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Final Submission Package */}
          <div className={styles.card}>
            <h3 style={{ margin: 0, fontSize: "0.98rem", fontWeight: 800, display: "flex", alignItems: "center", gap: 6 }}>
              <Archive size={16} color="var(--palette-orange)" />
              {t("Final Submission Package", "Paket Pengajuan Akhir")}
            </h3>

            {validation.readiness.readinessPercent !== 100 && (
              <div style={{ fontSize: "0.78rem", color: "var(--muted)" }}>
                {t(
                  "Some mandatory checks are still incomplete. You can still download attached files, or resolve remaining items first.",
                  "Beberapa syarat wajib belum selesai. Anda tetap bisa mengunduh file terlampir, atau selesaikan terlebih dahulu."
                )}
              </div>
            )}

            <label className={styles.label}>
              {t("ZIP Package Name", "Nama File ZIP")}
              <input
                type="text"
                className={styles.input}
                value={zipName}
                onChange={(e) => setZipName(e.target.value)}
              />
            </label>

            <label style={{ display: "flex", alignItems: "center", gap: 8, fontSize: "0.8rem", fontWeight: 600 }}>
              <input type="checkbox" checked={includeFolder} onChange={(e) => setIncludeFolder(e.target.checked)} />
              {t("Organize inside a folder", "Susun dalam folder")}
            </label>
            <label style={{ display: "flex", alignItems: "center", gap: 8, fontSize: "0.8rem", fontWeight: 600 }}>
              <input type="checkbox" checked={includeChecklist} onChange={(e) => setIncludeChecklist(e.target.checked)} />
              {t("Include Checklist.txt summary", "Sertakan ringkasan Checklist.txt")}
            </label>

            <button
              type="button"
              className={styles.primaryBtn}
              disabled={busyZip || Object.keys(project.assignments).length === 0}
              onClick={async () => {
                setBusyZip(true);
                try {
                  const blob = await buildSubmissionZip(project, {
                    folderName: includeFolder ? zipName : undefined,
                    includeChecklist,
                  });
                  triggerDownload(blob, `${zipName || "Submission_Package"}.zip`);
                } finally {
                  setBusyZip(false);
                }
              }}
            >
              <Download size={15} />
              {busyZip ? t("Building ZIP...", "Membuat ZIP...") : t("Download ZIP Package", "Unduh Paket ZIP")}
            </button>

            <div style={{ borderTop: "1px solid var(--border)", paddingTop: 10, display: "flex", flexDirection: "column", gap: 6 }}>
              <strong style={{ fontSize: "0.8rem" }}>{t("Related Ramupod Tools", "Alat Terkait Ramupod")}</strong>
              <Link href="/tools/ats-resume-checker" className={styles.btn} style={{ textDecoration: "none", justifyContent: "space-between" }}>
                <span>{t("ATS Resume Checker", "Pemeriksa CV ATS")}</span>
                <ArrowRight size={13} />
              </Link>
              <Link href="/tools/pas-foto-studio" className={styles.btn} style={{ textDecoration: "none", justifyContent: "space-between" }}>
                <span>{t("Pas Foto Studio", "Studio Pas Foto")}</span>
                <ArrowRight size={13} />
              </Link>
              <Link href="/tools/job-application-tracker" className={styles.btn} style={{ textDecoration: "none", justifyContent: "space-between" }}>
                <span>{t("Job Application Tracker", "Pelacak Lamaran Kerja")}</span>
                <ArrowRight size={13} />
              </Link>
            </div>
          </div>
        </div>
      </div>

      {/* Template Modal */}
      {showTemplateModal && (
        <div className={styles.modalBackdrop} onClick={() => setShowTemplateModal(false)}>
          <div className={styles.modalCard} onClick={(e) => e.stopPropagation()}>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
              <h3 style={{ margin: 0, fontWeight: 800 }}>{t("Start from a Suggested Template", "Mulai dari Template Awal")}</h3>
              <button type="button" className={styles.btn} onClick={() => setShowTemplateModal(false)}>
                <X size={15} />
              </button>
            </div>
            <p style={{ margin: 0, fontSize: "0.8rem", color: "var(--muted)" }}>
              {t(
                "Templates are editable starting points—always confirm official limits with the receiving organization.",
                "Template bersifat dapat diedit—selalu konfirmasi batas resmi dengan instansi tujuan."
              )}
            </p>
            <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 10 }}>
              {SUBMISSION_TEMPLATES.map((tpl) => (
                <button
                  key={tpl.id}
                  type="button"
                  className={styles.reqCard}
                  style={{ textAlign: "left", cursor: "pointer" }}
                  onClick={() => {
                    const next = createProjectFromTemplate(tpl.id);
                    setProjects((prev) => {
                      const list = [...prev, next];
                      saveProjectConfigs(list, next.id, privateSession);
                      return list;
                    });
                    setActiveProjectId(next.id);
                    setShowTemplateModal(false);
                  }}
                >
                  <strong>{locale === "id" ? tpl.nameId : tpl.name}</strong>
                  <span style={{ fontSize: "0.76rem", color: "var(--muted)" }}>
                    {locale === "id" ? tpl.descriptionId : tpl.description}
                  </span>
                </button>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* Paste Requirements Modal */}
      {showPasteReqModal && (
        <div className={styles.modalBackdrop} onClick={() => setShowPasteReqModal(false)}>
          <div className={styles.modalCard} onClick={(e) => e.stopPropagation()}>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
              <h3 style={{ margin: 0, fontWeight: 800 }}>{t("Paste Submission Requirements", "Tempel Syarat Dokumen")}</h3>
              <button type="button" className={styles.btn} onClick={() => setShowPasteReqModal(false)}>
                <X size={15} />
              </button>
            </div>
            <textarea
              className={styles.textarea}
              placeholder={t(
                'e.g. "Upload your CV in PDF format, max 2 MB. Academic transcript must be PDF, max 1 MB. Passport photo must be JPG, 3x4, max 500 KB."',
                'mis. "Unggah CV format PDF maksimal 2 MB. Transkrip nilai PDF maksimal 1 MB. Pas foto JPG 3x4 maksimal 500 KB."'
              )}
              value={pastedReqText}
              onChange={(e) => setPastedReqText(e.target.value)}
            />
            {parsedPreview.extracted.length > 0 && (
              <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
                <strong style={{ fontSize: "0.82rem" }}>
                  {t("Extracted Requirements Preview:", "Pratinjau Syarat Terdeteksi:")}
                </strong>
                {parsedPreview.extracted.map((r) => (
                  <div key={r.id} className={styles.badge} style={{ justifyContent: "space-between", padding: "6px 10px" }}>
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
            <div style={{ display: "flex", justifyContent: "flex-end", gap: 8 }}>
              <button type="button" className={styles.btn} onClick={() => setShowPasteReqModal(false)}>
                {t("Cancel", "Batal")}
              </button>
              <button
                type="button"
                className={styles.primaryBtn}
                disabled={parsedPreview.extracted.length === 0}
                onClick={() => {
                  updateProject((p) => ({
                    ...p,
                    instructions: pastedReqText,
                    requirements: [...p.requirements, ...parsedPreview.extracted],
                  }));
                  setShowPasteReqModal(false);
                  setPastedReqText("");
                }}
              >
                <CheckCircle2 size={14} /> {t("Add Extracted Requirements", "Tambahkan Syarat")}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* New Custom Requirement Modal */}
      {showNewReqModal && (
        <div className={styles.modalBackdrop} onClick={() => setShowNewReqModal(false)}>
          <form
            className={styles.modalCard}
            onClick={(e) => e.stopPropagation()}
            onSubmit={(e) => {
              e.preventDefault();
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
              setNewReqName("");
              setShowNewReqModal(false);
            }}
          >
            <h3 style={{ margin: 0, fontWeight: 800 }}>{t("Add Custom Requirement", "Tambah Syarat Dokumen")}</h3>
            <label className={styles.label}>
              {t("Document Name", "Nama Dokumen")}
              <input type="text" required className={styles.input} value={newReqName} onChange={(e) => setNewReqName(e.target.value)} />
            </label>
            <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 10 }}>
              <label className={styles.label}>
                {t("Accepted Format", "Format")}
                <select className={styles.select} value={newReqFormat} onChange={(e) => setNewReqFormat(e.target.value as FileFormat)}>
                  <option value="pdf">PDF</option>
                  <option value="jpg">JPG / JPEG</option>
                  <option value="png">PNG</option>
                  <option value="docx">DOCX</option>
                </select>
              </label>
              <label className={styles.label}>
                {t("Max Size (MB)", "Ukuran Maks (MB)")}
                <input type="text" className={styles.input} value={newReqMaxMb} onChange={(e) => setNewReqMaxMb(e.target.value)} />
              </label>
            </div>
            <label style={{ display: "flex", alignItems: "center", gap: 8, fontSize: "0.84rem", fontWeight: 600 }}>
              <input type="checkbox" checked={newReqRequired} onChange={(e) => setNewReqRequired(e.target.checked)} />
              {t("Required document", "Dokumen wajib")}
            </label>
            <div style={{ display: "flex", justifyContent: "flex-end", gap: 8 }}>
              <button type="button" className={styles.btn} onClick={() => setShowNewReqModal(false)}>
                {t("Cancel", "Batal")}
              </button>
              <button type="submit" className={styles.primaryBtn}>
                {t("Add", "Tambah")}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Preview Modal */}
      {previewDoc && previewUrl && (
        <div className={styles.modalBackdrop} onClick={() => setPreviewDoc(null)}>
          <div className={styles.modalCard} style={{ width: "min(820px, 100%)" }} onClick={(e) => e.stopPropagation()}>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
              <strong style={{ fontSize: "0.96rem" }}>
                {previewDoc.preparedName} ({formatBytes(previewDoc.preparedSizeBytes)})
              </strong>
              <button type="button" className={styles.btn} onClick={() => setPreviewDoc(null)}>
                <X size={15} />
              </button>
            </div>
            {previewDoc.preparedFormat === "pdf" ? (
              <iframe src={previewUrl} title={previewDoc.preparedName} style={{ width: "100%", height: 520, border: "1px solid var(--border)", borderRadius: 12 }} />
            ) : previewDoc.preparedFormat === "jpg" || previewDoc.preparedFormat === "png" || previewDoc.preparedFormat === "webp" ? (
              <img src={previewUrl} alt={previewDoc.preparedName} style={{ maxWidth: "100%", maxHeight: 520, objectFit: "contain", borderRadius: 12 }} />
            ) : (
              <div style={{ padding: 20, textAlign: "center", color: "var(--muted)" }}>
                {t("Preview is unavailable for this format. Verify file metadata above.", "Pratinjau tidak tersedia untuk format ini.")}
              </div>
            )}
          </div>
        </div>
      )}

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
    </div>
  );
}
