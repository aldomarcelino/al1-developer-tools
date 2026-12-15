"use client";

import { useId, useState } from "react";
import { Archive, ChevronDown, Download, FileCheck2, FileText, X } from "lucide-react";
import { ActionButton } from "@/components/ui/action-button";
import { Alert } from "@/components/ui/alert";
import { Checkbox } from "@/components/ui/checkbox";
import { CustomSelect } from "@/components/ui/custom-select";
import { TextField } from "@/components/ui/text-field";
import { formatBytes } from "@/lib/format/file-size";
import { formatMessage } from "@/lib/i18n/format-message";
import type { Dictionary } from "@/lib/i18n/dictionaries";
import type { SubmissionProject, UploadedDocument } from "../lib/types";
import styles from "../styles.module.css";

type SubmissionCopy = Dictionary["documentSubmission"];

interface PackageSidebarProps {
  project: SubmissionProject;
  unassignedDocs: UploadedDocument[];
  assignedDocs: UploadedDocument[];
  readinessPercent: number | null;
  zipName: string;
  includeFolder: boolean;
  includeChecklist: boolean;
  busyZip: boolean;
  locale: "en" | "id";
  copy: SubmissionCopy;
  onAssignDoc: (reqId: string, docId: string) => void;
  onRemoveUnassignedDoc: (docId: string) => void;
  onZipNameChange: (name: string) => void;
  onToggleFolder: (checked: boolean) => void;
  onToggleChecklist: (checked: boolean) => void;
  onDownloadZip: () => void;
}

export function PackageSidebar({
  project,
  unassignedDocs,
  assignedDocs,
  readinessPercent,
  zipName,
  includeFolder,
  includeChecklist,
  busyZip,
  locale,
  copy,
  onAssignDoc,
  onRemoveUnassignedDoc,
  onZipNameChange,
  onToggleFolder,
  onToggleChecklist,
  onDownloadZip,
}: PackageSidebarProps) {
  const [optionsOpen, setOptionsOpen] = useState(false);
  const optionsPanelId = useId();
  const hasFiles = assignedDocs.length > 0;

  return (
    <aside className={styles.sidebarCol} aria-label={copy.finalSubmissionPackage}>
      {unassignedDocs.length > 0 && (
        <section className={styles.card}>
          <h3 className={styles.cardTitle}>
            {copy.unassignedDocuments} ({unassignedDocs.length})
          </h3>
          <div className={styles.unassignedList}>
            {unassignedDocs.map((d) => (
              <div key={d.id} className={styles.unassignedItem}>
                <div className={styles.unassignedItemTop}>
                  <FileText
                    size={14}
                    aria-hidden="true"
                    className={styles.unassignedIcon}
                  />
                  <span className={styles.unassignedName} title={d.originalName}>
                    {d.originalName}
                  </span>
                  <span className={styles.unassignedSize}>
                    {formatBytes(d.preparedSizeBytes)}
                  </span>
                  <ActionButton
                    size="sm"
                    variant="ghost"
                    iconOnly
                    dangerHover
                    aria-label={copy.detachFile}
                    onClick={() => onRemoveUnassignedDoc(d.id)}
                  >
                    <X size={13} aria-hidden="true" />
                  </ActionButton>
                </div>
                <CustomSelect
                  variant="compact"
                  className={styles.unassignedSelect}
                  ariaLabel={copy.assignToRequirement}
                  value=""
                  onChange={(val) => {
                    if (val) onAssignDoc(val, d.id);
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
        </section>
      )}

      <section className={`${styles.card} ${styles.packageCard}`}>
        <div className={styles.packageHead}>
          <h3 className={styles.cardTitle}>
            <Archive size={16} aria-hidden="true" />
            {copy.finalSubmissionPackage}
          </h3>
        </div>

        {!hasFiles ? (
          <p className={styles.packageEmptyText}>{copy.packagePreviewEmpty}</p>
        ) : (
          <>
            {readinessPercent === 100 ? (
              <Alert variant="success">{copy.allReadyMessage}</Alert>
            ) : (
              <Alert variant="warning">{copy.someMandatoryChecksAreStill}</Alert>
            )}

            <div className={styles.packageManifest}>
              <span className={styles.manifestTitle}>
                {formatMessage(copy.packageFilesCount, { count: assignedDocs.length })}
              </span>
              <ul className={styles.manifestList}>
                {assignedDocs.map((d) => (
                  <li key={d.id}>
                    <FileCheck2 size={13} aria-hidden="true" />
                    <span>
                      {includeFolder ? `${zipName || "Submission_Package"}/` : ""}
                      {d.preparedName}
                    </span>
                  </li>
                ))}
                {includeChecklist && (
                  <li>
                    <FileCheck2 size={13} aria-hidden="true" />
                    <span>
                      {includeFolder ? `${zipName || "Submission_Package"}/` : ""}
                      Checklist.txt
                    </span>
                  </li>
                )}
              </ul>
            </div>

            <div className={styles.zipOptionsWrap}>
              <button
                type="button"
                className={styles.zipOptionsToggle}
                aria-expanded={optionsOpen}
                aria-controls={optionsPanelId}
                onClick={() => setOptionsOpen((prev) => !prev)}
              >
                <span>{copy.zipOptions}</span>
                <ChevronDown
                  size={14}
                  aria-hidden="true"
                  className={optionsOpen ? styles.chevronRotated : undefined}
                />
              </button>

              {optionsOpen && (
                <div id={optionsPanelId} className={styles.zipOptionsPanel}>
                  <TextField
                    mono
                    label={copy.zipPackageName}
                    value={zipName}
                    onChange={(e) => onZipNameChange(e.target.value)}
                  />

                  <div className={styles.packageChecks}>
                    <label className={styles.checkboxLabel}>
                      <Checkbox
                        checked={includeFolder}
                        onChange={(e) => onToggleFolder(e.target.checked)}
                      />
                      {copy.organizeInsideAFolder}
                    </label>

                    <label className={styles.checkboxLabel}>
                      <Checkbox
                        checked={includeChecklist}
                        onChange={(e) => onToggleChecklist(e.target.checked)}
                      />
                      {copy.includeChecklistTxtSummary}
                    </label>
                  </div>
                </div>
              )}
            </div>
          </>
        )}

        <ActionButton
          variant="primary"
          loading={busyZip}
          disabled={busyZip || !hasFiles}
          onClick={onDownloadZip}
        >
          <Download size={15} aria-hidden="true" />
          {busyZip ? copy.buildingZip : copy.downloadZipPackage}
        </ActionButton>
      </section>
    </aside>
  );
}
