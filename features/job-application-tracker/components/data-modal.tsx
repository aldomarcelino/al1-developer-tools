"use client";

import { useStagedToolFile, type StagedToolFile } from "@/hooks/use-tool-file";
import { useEffect, useRef, useState } from "react";
import { Download, FileSpreadsheet, Trash2, Upload, X } from "lucide-react";
import { ActionButton } from "@/components/ui/action-button";
import { Checkbox } from "@/components/ui/checkbox";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { CustomSelect } from "@/components/ui/custom-select";
import { downloadBlob } from "@/lib/browser/download";
import type { Dictionary } from "@/lib/i18n/dictionaries";

type TrackerCopy = Dictionary["jobApplicationTracker"];
import {
  applyCsvImport,
  exportApplicationsToCsv,
  exportStoreToJson,
  guessCsvColumnMapping,
  mergeStores,
  parseCsvText,
  parseJsonBackup,
  validateCsvImport,
  type CsvImportField,
  type ParsedCsv,
} from "../lib/import-export";
import type { TrackerStoreData } from "../types";
import styles from "../tracker.module.css";

interface DataModalProps {
  stagedFile?: StagedToolFile;
  open: boolean;
  store: TrackerStoreData;
  copy: TrackerCopy;
  onClose: () => void;
  onReplaceStore: (next: TrackerStoreData, message: string) => void;
  onClearAll: () => void;
}

const CSV_FIELDS: CsvImportField[] = [
  "ignore",
  "companyName",
  "jobTitle",
  "stage",
  "appliedDate",
  "employmentType",
  "workArrangement",
  "location",
  "expectedSalary",
  "source",
  "priority",
  "jobUrl",
  "tags",
  "notes",
];

export function DataModal({
  stagedFile,
  open,
  store,
  copy,
  onClose,
  onReplaceStore,
  onClearAll,
}: DataModalProps) {
  const jsonInputRef = useRef<HTMLInputElement>(null);
  const csvInputRef = useRef<HTMLInputElement>(null);
  const [jsonMode, setJsonMode] = useState<"replace" | "merge">("replace");
  const [errorMsg, setErrorMsg] = useState("");
  const [parsedCsv, setParsedCsv] = useState<ParsedCsv | null>(null);
  const [csvMapping, setCsvMapping] = useState<CsvImportField[]>([]);
  const [skipDuplicates, setSkipDuplicates] = useState(true);
  const [confirmClear, setConfirmClear] = useState(false);

  useEffect(() => {
    if (!open || confirmClear) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [open, confirmClear, onClose]);

  const validatedCsv = parsedCsv
    ? validateCsvImport(parsedCsv, csvMapping, store.applications)
    : [];
  const validRows = validatedCsv.filter((r) => !r.error);
  const duplicateRows = validRows.filter((r) => r.isDuplicate);
  const errorRows = validatedCsv.filter((r) => Boolean(r.error));
  const importableCount = skipDuplicates
    ? validRows.length - duplicateRows.length
    : validRows.length;

  const handleJsonExport = () => {
    const json = exportStoreToJson(store);
    downloadBlob(
      new Blob([json], { type: "application/json;charset=utf-8" }),
      `ramupod-job-tracker-backup-${new Date().toISOString().slice(0, 10)}.json`
    );
  };

  const handleCsvExport = () => {
    const csv = exportApplicationsToCsv(store.applications);
    downloadBlob(
      new Blob([csv], { type: "text/csv;charset=utf-8" }),
      `ramupod-job-applications-${new Date().toISOString().slice(0, 10)}.csv`
    );
  };

  const handleJsonFile = async (file: File) => {
    setErrorMsg("");
    const text = await file.text();
    const res = parseJsonBackup(text);
    if (!res.ok) {
      setErrorMsg(copy.dataModal.importError);
      return;
    }
    const next = jsonMode === "merge" ? mergeStores(store, res.data) : res.data;
    onReplaceStore(next, copy.dataModal.importSuccess);
    setIncomingBackup(undefined);
    onClose();
  };

  const handleCsvFile = async (file: File) => {
    setErrorMsg("");
    const text = await file.text();
    const parsed = parseCsvText(text);
    if (parsed.headers.length === 0) {
      setErrorMsg(copy.dataModal.importError);
      return;
    }
    setParsedCsv(parsed);
    setCsvMapping(guessCsvColumnMapping(parsed.headers));
  };

  const handleConfirmCsv = () => {
    if (!parsedCsv) return;
    const next = applyCsvImport(store, validatedCsv, skipDuplicates);
    onReplaceStore(next, copy.dataModal.importSuccess);
    setParsedCsv(null);
    onClose();
  };

  const [incomingBackup, setIncomingBackup] = useState<File>();
  useStagedToolFile(open ? stagedFile : undefined, (file, mode) => {
    if (mode === "backup") {
      setJsonMode("merge");
      setIncomingBackup(file);
    } else void handleCsvFile(file).catch(() => setErrorMsg(copy.dataModal.importError));
  });
  if (!open) return null;

  return (
    <div
      className={`${styles.backdrop} ${styles.backdropCenter}`}
      role="dialog"
      aria-modal="true"
      aria-labelledby="data-modal-title"
    >
      <div className={styles.modal}>
        <div className={styles.modalHeader}>
          <h2 id="data-modal-title" style={{ margin: 0, fontSize: 18, fontWeight: 800 }}>
            {copy.dataModal.title}
          </h2>
          <button
            type="button"
            className={styles.miniBtn}
            onClick={onClose}
            aria-label={copy.detail.close}
          >
            <X size={16} />
          </button>
        </div>

        <div className={styles.modalBody}>
          {errorMsg && (
            <div
              role="alert"
              style={{
                padding: "8px 12px",
                borderRadius: 10,
                background: "var(--error)",
                color: "var(--ink)",
                fontSize: 12,
                fontWeight: 700,
              }}
            >
              {errorMsg}
            </div>
          )}

          {/* JSON Export & Restore */}
          <div className={styles.attentionCard}>
            <strong style={{ fontSize: 14 }}>{copy.dataModal.jsonExport}</strong>
            <p className={styles.attentionMeta} style={{ margin: 0 }}>
              {copy.dataModal.jsonExportDesc}
            </p>
            <div>
              <ActionButton size="sm" variant="primary" onClick={handleJsonExport}>
                <Download size={14} /> {copy.dataModal.jsonExport}
              </ActionButton>
            </div>
          </div>

          <div className={styles.attentionCard}>
            <strong style={{ fontSize: 14 }}>{copy.dataModal.jsonRestore}</strong>
            <p className={styles.attentionMeta} style={{ margin: 0 }}>
              {copy.dataModal.jsonRestoreDesc}
            </p>
            <div
              style={{ display: "flex", flexWrap: "wrap", alignItems: "center", gap: 8 }}
            >
              <CustomSelect
                ariaLabel={copy.dataModal.jsonRestore}
                value={jsonMode}
                onChange={(val) => setJsonMode(val as "replace" | "merge")}
                options={[
                  { value: "replace", label: copy.dataModal.replaceAll },
                  { value: "merge", label: copy.dataModal.mergeNew },
                ]}
              />
              {incomingBackup && (
                <ActionButton
                  size="sm"
                  onClick={() => {
                    void handleJsonFile(incomingBackup)
                      .then(() => setIncomingBackup(undefined))
                      .catch(() => setErrorMsg(copy.dataModal.importError));
                  }}
                >
                  {copy.dataModal.jsonRestore} · {incomingBackup.name}
                </ActionButton>
              )}
              <input
                ref={jsonInputRef}
                type="file"
                accept=".json,application/json"
                hidden
                onChange={(e) => {
                  const f = e.target.files?.[0];
                  if (f) void handleJsonFile(f);
                  e.target.value = "";
                }}
              />
              <ActionButton
                size="sm"
                variant="secondary"
                onClick={() => jsonInputRef.current?.click()}
              >
                <Upload size={14} /> {copy.dataModal.jsonRestore}
              </ActionButton>
            </div>
          </div>

          {/* CSV Export & Import */}
          <div className={styles.attentionCard}>
            <strong style={{ fontSize: 14 }}>{copy.dataModal.csvExport}</strong>
            <p className={styles.attentionMeta} style={{ margin: 0 }}>
              {copy.dataModal.csvExportDesc}
            </p>
            <div style={{ display: "flex", flexWrap: "wrap", gap: 8 }}>
              <ActionButton size="sm" variant="secondary" onClick={handleCsvExport}>
                <FileSpreadsheet size={14} /> {copy.dataModal.csvExport}
              </ActionButton>
              <input
                ref={csvInputRef}
                type="file"
                accept=".csv,text/csv"
                hidden
                onChange={(e) => {
                  const f = e.target.files?.[0];
                  if (f) void handleCsvFile(f);
                  e.target.value = "";
                }}
              />
              <ActionButton
                size="sm"
                variant="secondary"
                onClick={() => csvInputRef.current?.click()}
              >
                <Upload size={14} /> {copy.dataModal.csvImport}
              </ActionButton>
            </div>

            {parsedCsv && (
              <div
                style={{
                  marginTop: 10,
                  paddingTop: 10,
                  borderTop: "1px solid var(--border)",
                  display: "flex",
                  flexDirection: "column",
                  gap: 10,
                }}
              >
                <strong style={{ fontSize: 13 }}>{copy.dataModal.csvMappingTitle}</strong>
                <div className={styles.formGrid}>
                  {parsedCsv.headers.map((header, idx) => (
                    <div key={`${header}-${idx}`} className={styles.field}>
                      <span className={styles.fieldLabel}>{header}</span>
                      <CustomSelect
                        ariaLabel={header}
                        value={csvMapping[idx] ?? "ignore"}
                        onChange={(val) => {
                          const next = [...csvMapping];
                          next[idx] = val as CsvImportField;
                          setCsvMapping(next);
                        }}
                        options={CSV_FIELDS.map((f) => ({ value: f, label: f }))}
                      />
                    </div>
                  ))}
                </div>

                <label
                  style={{ display: "flex", alignItems: "center", gap: 8, fontSize: 12 }}
                >
                  <Checkbox
                    checked={skipDuplicates}
                    onChange={(e) => setSkipDuplicates(e.target.checked)}
                  />
                  {copy.dataModal.csvSkipDuplicates}
                </label>

                <div style={{ display: "flex", flexWrap: "wrap", gap: 8, fontSize: 12 }}>
                  <span className={styles.tagPill}>
                    {copy.dataModal.csvValidRows.replace(
                      "{count}",
                      String(importableCount)
                    )}
                  </span>
                  <span className={styles.tagPill}>
                    {copy.dataModal.csvDuplicateRows.replace(
                      "{count}",
                      String(duplicateRows.length)
                    )}
                  </span>
                  <span className={styles.tagPill}>
                    {copy.dataModal.csvErrorRows.replace(
                      "{count}",
                      String(errorRows.length)
                    )}
                  </span>
                </div>

                <ActionButton
                  size="sm"
                  variant="primary"
                  disabled={importableCount === 0}
                  onClick={handleConfirmCsv}
                >
                  {copy.dataModal.csvImportConfirm.replace(
                    "{count}",
                    String(importableCount)
                  )}
                </ActionButton>
              </div>
            )}
          </div>

          {/* Clear All */}
          <div className={styles.attentionCard}>
            <strong style={{ fontSize: 14, color: "var(--error)" }}>
              {copy.dataModal.clearAll}
            </strong>
            <p className={styles.attentionMeta} style={{ margin: 0 }}>
              {copy.dataModal.clearAllDesc}
            </p>
            <div>
              <ActionButton
                size="sm"
                variant="danger"
                onClick={() => setConfirmClear(true)}
              >
                <Trash2 size={14} /> {copy.dataModal.clearAll}
              </ActionButton>
            </div>
          </div>
        </div>
      </div>

      <ConfirmDialog
        open={confirmClear}
        onClose={() => setConfirmClear(false)}
        onConfirm={() => {
          setConfirmClear(false);
          onClearAll();
          onClose();
        }}
        title={copy.dataModal.clearConfirmTitle}
        description={copy.dataModal.clearConfirmDesc}
        confirmLabel={copy.dataModal.clearConfirmBtn}
        tone="danger"
      />
    </div>
  );
}
