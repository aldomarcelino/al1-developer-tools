"use client";

import { createElement, useRef, useState } from "react";
import Link from "next/link";
import {
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  Crop,
  Download,
  Eye,
  FileDown,
  FileText,
  ImageDown,
  Minimize2,
  Pencil,
  ScanSearch,
  Scissors,
  Stamp,
  Trash2,
  Upload,
  X,
  XCircle,
} from "lucide-react";
import { ActionButton } from "@/components/ui/action-button";
import { Checkbox } from "@/components/ui/checkbox";
import { formatBytes } from "@/lib/format/file-size";
import type { Dictionary } from "@/lib/i18n/dictionaries";
import type {
  DocumentRequirement,
  PreparationActionKind,
  RequirementStatus,
  RequirementValidationSummary,
  UploadedDocument,
} from "../lib/types";
import styles from "../styles.module.css";

type SubmissionCopy = Dictionary["documentSubmission"];

const preparationIcons = {
  compress_pdf: Minimize2,
  compress_image: Minimize2,
  resize_crop_image: Crop,
  convert_to_pdf: FileDown,
  convert_to_jpg: ImageDown,
  rename_file: Pencil,
  split_pdf: Scissors,
  add_watermark: Stamp,
  check_ats_resume: ScanSearch,
} satisfies Record<PreparationActionKind, typeof FileText>;

function requirementStatusMeta(
  status: RequirementStatus,
  copy: SubmissionCopy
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

function actionLabel(action: PreparationActionKind, copy: SubmissionCopy) {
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
}

interface RequirementCardProps {
  requirement: DocumentRequirement;
  summary: RequirementValidationSummary;
  doc: UploadedDocument | undefined;
  locale: "en" | "id";
  copy: SubmissionCopy;
  busy: boolean;
  onAttachFile: (reqId: string, files: File[]) => void;
  onDetachFile: (reqId: string) => void;
  onPreview: (doc: UploadedDocument) => void;
  onDownload: (doc: UploadedDocument) => void;
  onRemoveRequirement: (reqId: string) => void;
  onToggleManualCheck: (docId: string, evidenceKey: string, checked: boolean) => void;
  onRunAction: (
    req: DocumentRequirement,
    doc: UploadedDocument,
    action: PreparationActionKind
  ) => void;
}

export function RequirementCard({
  requirement,
  summary,
  doc,
  locale,
  copy,
  busy,
  onAttachFile,
  onDetachFile,
  onPreview,
  onDownload,
  onRemoveRequirement,
  onToggleManualCheck,
  onRunAction,
}: RequirementCardProps) {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [dragOver, setDragOver] = useState(false);

  const badge = requirementStatusMeta(summary.status, copy);
  const title =
    locale === "id" && requirement.nameId ? requirement.nameId : requirement.name;
  const acceptStr = requirement.acceptedFormats.map((f) => `.${f}`).join(",");
  const specParts = [
    requirement.acceptedFormats.map((f) => f.toUpperCase()).join(" / "),
    requirement.maxSizeBytes ? `≤ ${formatBytes(requirement.maxSizeBytes)}` : null,
    requirement.maxPages ? `≤ ${requirement.maxPages}p` : null,
    requirement.aspectRatio ?? null,
  ].filter(Boolean);

  return (
    <article
      className={`${styles.reqCard} ${dragOver ? styles.reqCardDrop : ""}`}
      data-tone={doc ? badge.tone : requirement.required ? "orange" : "neutral"}
      onDragOver={(e) => {
        e.preventDefault();
        setDragOver(true);
      }}
      onDragLeave={() => setDragOver(false)}
      onDrop={(e) => {
        e.preventDefault();
        setDragOver(false);
        const files = Array.from(e.dataTransfer.files);
        if (files.length > 0) onAttachFile(requirement.id, files);
      }}
    >
      <input
        ref={fileInputRef}
        type="file"
        accept={acceptStr}
        hidden
        onChange={(e) => {
          if (e.target.files) {
            onAttachFile(requirement.id, Array.from(e.target.files));
          }
          e.target.value = "";
        }}
      />

      <div className={styles.reqHeader}>
        <div className={styles.reqInfo}>
          <div className={styles.reqTitleRow}>
            <strong className={styles.reqName}>{title}</strong>
            <span
              className={requirement.required ? styles.requiredTag : styles.optionalTag}
            >
              {requirement.required ? copy.required : copy.optional}
            </span>
            {doc && (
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
            )}
          </div>

          <p className={styles.reqSpecLine}>{specParts.join(" · ")}</p>
        </div>

        <div className={styles.reqActions}>
          <ActionButton
            size="sm"
            variant={!doc && requirement.required ? "primary" : "secondary"}
            onClick={() => fileInputRef.current?.click()}
          >
            <Upload size={13} aria-hidden="true" />
            {doc ? copy.replace : copy.upload}
          </ActionButton>
          {doc && (
            <ActionButton
              size="sm"
              variant="secondary"
              iconOnly
              aria-label={copy.preview}
              onClick={() => onPreview(doc)}
            >
              <Eye size={14} aria-hidden="true" />
            </ActionButton>
          )}
          <ActionButton
            size="sm"
            variant="ghost"
            iconOnly
            dangerHover
            aria-label={copy.removeRequirement}
            onClick={() => onRemoveRequirement(requirement.id)}
          >
            <Trash2 size={14} aria-hidden="true" />
          </ActionButton>
        </div>
      </div>

      {doc && (
        <div className={styles.docBox}>
          <div className={styles.docHeader}>
            <span className={styles.docFileMeta}>
              <FileText size={14} aria-hidden="true" />
              <strong>{doc.preparedName}</strong>
              <span className={styles.docFileStats}>
                ({formatBytes(doc.preparedSizeBytes)}
                {doc.preparedPageCount ? `, ${doc.preparedPageCount}p` : ""}
                {doc.preparedWidth && doc.preparedHeight
                  ? `, ${doc.preparedWidth}×${doc.preparedHeight}`
                  : ""}
                )
              </span>
            </span>
            <div className={styles.reqActions}>
              <ActionButton size="sm" variant="secondary" onClick={() => onDownload(doc)}>
                <Download size={12} aria-hidden="true" /> {copy.download}
              </ActionButton>
              <ActionButton
                size="sm"
                variant="ghost"
                iconOnly
                dangerHover
                aria-label={copy.detachFile}
                onClick={() => onDetachFile(requirement.id)}
              >
                <X size={14} aria-hidden="true" />
              </ActionButton>
            </div>
          </div>

          <div className={styles.checksList}>
            {summary.checks.map((chk) => {
              const icon =
                chk.status === "passed" || chk.status === "manually_confirmed" ? (
                  <CheckCircle2
                    size={14}
                    className={styles.checkIconPass}
                    aria-hidden="true"
                  />
                ) : chk.status === "failed" ? (
                  <XCircle
                    size={14}
                    className={styles.checkIconFail}
                    aria-hidden="true"
                  />
                ) : (
                  <AlertTriangle
                    size={14}
                    className={styles.checkIconWarn}
                    aria-hidden="true"
                  />
                );

              return (
                <div key={chk.ruleId} className={styles.checkRow}>
                  <span className={styles.checkText}>
                    {icon}
                    <span>{locale === "id" ? chk.explanationId : chk.explanation}</span>
                  </span>

                  {chk.status === "not_checked" && (
                    <label className={styles.checkboxLabel}>
                      <Checkbox
                        checked={Boolean(doc.manualConfirmations[chk.evidence])}
                        onChange={(e) =>
                          onToggleManualCheck(doc.id, chk.evidence, e.target.checked)
                        }
                      />
                      {copy.confirm}
                    </label>
                  )}
                </div>
              );
            })}
          </div>

          {summary.recommendedActions.length > 0 && (
            <div className={styles.fixActionsRow}>
              {summary.recommendedActions.map((act) =>
                act === "add_watermark" ? (
                  <Link
                    key={act}
                    href="/tools/watermark-ktp-kk"
                    className="action-button action-button--secondary action-button--sm"
                  >
                    {actionLabel(act, copy)} <ArrowRight size={12} aria-hidden="true" />
                  </Link>
                ) : act === "split_pdf" ? (
                  <Link
                    key={act}
                    href="/tools/pdf-merge-split"
                    className="action-button action-button--secondary action-button--sm"
                  >
                    {actionLabel(act, copy)} <ArrowRight size={12} aria-hidden="true" />
                  </Link>
                ) : (
                  <ActionButton
                    key={act}
                    size="sm"
                    variant="primary"
                    disabled={busy}
                    onClick={() => onRunAction(requirement, doc, act)}
                  >
                    {createElement(preparationIcons[act], {
                      size: 12,
                      "aria-hidden": true,
                    })}
                    {busy ? copy.working : actionLabel(act, copy)}
                  </ActionButton>
                )
              )}
            </div>
          )}
        </div>
      )}
    </article>
  );
}
