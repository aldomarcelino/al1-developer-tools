"use client";

import { useMemo, useState } from "react";
import { CheckCircle2 } from "lucide-react";
import { ActionButton } from "@/components/ui/action-button";
import { Checkbox } from "@/components/ui/checkbox";
import { CustomSelect } from "@/components/ui/custom-select";
import { ModalDialog } from "@/components/ui/modal-dialog";
import { TextAreaField, TextField } from "@/components/ui/text-field";
import { formatBytes } from "@/lib/format/file-size";
import type { Dictionary } from "@/lib/i18n/dictionaries";
import { parsePastedRequirements } from "../lib/requirement-parser";
import {
  makeReqId,
  SUBMISSION_TEMPLATES,
  type SubmissionTemplateDef,
} from "../lib/templates";
import type { DocumentRequirement, FileFormat, UploadedDocument } from "../lib/types";
import styles from "../styles.module.css";

type SubmissionCopy = Dictionary["documentSubmission"];

export function TemplatePickerModal({
  open,
  locale,
  copy,
  onClose,
  onPick,
}: {
  open: boolean;
  locale: "en" | "id";
  copy: SubmissionCopy;
  onClose: () => void;
  onPick: (tpl: SubmissionTemplateDef) => void;
}) {
  return (
    <ModalDialog
      open={open}
      onClose={onClose}
      title={copy.startFromASuggestedTemplate}
      maxWidth={640}
    >
      <div className={styles.modalBodyStack}>
        <p className={styles.modalHint}>{copy.templatesAreEditableStartingPoints}</p>
        <div className={styles.templateGrid}>
          {SUBMISSION_TEMPLATES.map((tpl) => {
            const reqCount = tpl.buildRequirements().length;
            return (
              <button
                key={tpl.id}
                type="button"
                className={styles.templateCard}
                onClick={() => onPick(tpl)}
              >
                <div className={styles.templateTop}>
                  <strong>{locale === "id" ? tpl.nameId : tpl.name}</strong>
                  <span className={styles.specChip}>{reqCount}</span>
                </div>
                <span className={styles.templateDesc}>
                  {locale === "id" ? tpl.descriptionId : tpl.description}
                </span>
              </button>
            );
          })}
        </div>
      </div>
    </ModalDialog>
  );
}

export function PasteRequirementsModal({
  open,
  copy,
  onClose,
  onApply,
}: {
  open: boolean;
  copy: SubmissionCopy;
  onClose: () => void;
  onApply: (rawText: string, extracted: DocumentRequirement[]) => void;
}) {
  const [text, setText] = useState("");
  const parsedPreview = useMemo(() => parsePastedRequirements(text), [text]);

  return (
    <ModalDialog
      open={open}
      onClose={onClose}
      title={copy.pasteSubmissionRequirements}
      maxWidth={600}
      footer={
        <div className={styles.modalFooter}>
          <ActionButton size="sm" variant="secondary" onClick={onClose}>
            {copy.cancel}
          </ActionButton>
          <ActionButton
            size="sm"
            variant="primary"
            disabled={parsedPreview.extracted.length === 0}
            onClick={() => {
              onApply(text, parsedPreview.extracted);
              setText("");
            }}
          >
            <CheckCircle2 size={14} aria-hidden="true" />
            {copy.addExtractedRequirements}
          </ActionButton>
        </div>
      }
    >
      <div className={styles.modalBodyStack}>
        <TextAreaField
          label={copy.requirementsText}
          placeholder={copy.eGUploadYourCv}
          value={text}
          onChange={(e) => setText(e.target.value)}
        />
        {parsedPreview.extracted.length > 0 && (
          <div className={styles.modalBodyStack}>
            <strong className={styles.previewHeading}>
              {copy.extractedRequirementsPreview}
            </strong>
            {parsedPreview.extracted.map((r) => (
              <div key={r.id} className={styles.extractedRow}>
                <span>{r.name}</span>
                <span className={styles.specChip}>
                  {r.acceptedFormats.join("/").toUpperCase()}
                  {r.maxSizeBytes ? ` ≤ ${formatBytes(r.maxSizeBytes)}` : ""}
                  {r.aspectRatio ? ` (${r.aspectRatio})` : ""}
                </span>
              </div>
            ))}
          </div>
        )}
      </div>
    </ModalDialog>
  );
}

export function NewRequirementModal({
  open,
  copy,
  onClose,
  onAdd,
}: {
  open: boolean;
  copy: SubmissionCopy;
  onClose: () => void;
  onAdd: (req: DocumentRequirement) => void;
}) {
  const [name, setName] = useState("");
  const [maxMb, setMaxMb] = useState("2");
  const [format, setFormat] = useState<FileFormat>("pdf");
  const [required, setRequired] = useState(true);

  const handleAdd = () => {
    if (!name.trim()) return;
    const mb = parseFloat(maxMb.replace(",", ".")) || 2;
    const added: DocumentRequirement = {
      id: makeReqId(),
      name: name.trim(),
      description: "",
      required,
      acceptedFormats: [format],
      maxSizeBytes: Math.round(mb * 1024 * 1024),
      minSizeBytes: null,
      minPages: null,
      maxPages: null,
      exactPages: null,
      filenamePattern: `${name.trim().replace(/\s+/g, "")}_{full_name}`,
      aspectRatio: null,
      minWidth: null,
      minHeight: null,
      backgroundNote: "",
      requireWatermark: false,
      manualChecklist: [],
      aliases: [name.trim().toLowerCase()],
    };
    onAdd(added);
    setName("");
  };

  return (
    <ModalDialog
      open={open}
      onClose={onClose}
      title={copy.addCustomRequirement}
      maxWidth={500}
      footer={
        <div className={styles.modalFooter}>
          <ActionButton size="sm" variant="secondary" onClick={onClose}>
            {copy.cancel}
          </ActionButton>
          <ActionButton
            size="sm"
            variant="primary"
            disabled={!name.trim()}
            onClick={handleAdd}
          >
            {copy.add}
          </ActionButton>
        </div>
      }
    >
      <div className={styles.modalBodyStack}>
        <TextField
          label={copy.documentName}
          value={name}
          onChange={(e) => setName(e.target.value)}
        />
        <div className={styles.varsGrid}>
          <CustomSelect
            layout="stacked"
            label={copy.acceptedFormat}
            value={format}
            onChange={(val) => setFormat(val as FileFormat)}
            options={[
              { value: "pdf", label: "PDF" },
              { value: "jpg", label: "JPG / JPEG" },
              { value: "png", label: "PNG" },
              { value: "docx", label: "DOCX" },
            ]}
          />
          <TextField
            mono
            label={copy.maxSizeMb}
            value={maxMb}
            onChange={(e) => setMaxMb(e.target.value)}
          />
        </div>
        <label className={styles.checkboxLabel}>
          <Checkbox checked={required} onChange={(e) => setRequired(e.target.checked)} />
          {copy.requiredDocument}
        </label>
      </div>
    </ModalDialog>
  );
}

export function PreviewDocumentModal({
  doc,
  url,
  copy,
  onClose,
}: {
  doc: UploadedDocument | null;
  url: string | null;
  copy: SubmissionCopy;
  onClose: () => void;
}) {
  return (
    <ModalDialog
      open={Boolean(doc && url)}
      onClose={onClose}
      title={doc ? `${doc.preparedName} (${formatBytes(doc.preparedSizeBytes)})` : ""}
      maxWidth={820}
    >
      {doc && url && (
        <>
          {doc.preparedFormat === "pdf" ? (
            <iframe src={url} title={doc.preparedName} className={styles.previewFrame} />
          ) : doc.preparedFormat === "jpg" ||
            doc.preparedFormat === "png" ||
            doc.preparedFormat === "webp" ? (
            // Local object URL preview of user-uploaded image
            // eslint-disable-next-line @next/next/no-img-element
            <img src={url} alt={doc.preparedName} className={styles.previewImg} />
          ) : (
            <div className={styles.previewUnavailable}>
              {copy.previewIsUnavailableForThis}
            </div>
          )}
        </>
      )}
    </ModalDialog>
  );
}
