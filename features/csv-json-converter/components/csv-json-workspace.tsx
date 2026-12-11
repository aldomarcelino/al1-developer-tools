"use client";

import { useCallback, useRef, useState } from "react";
import {
  ArrowLeftRight,
  Check,
  Copy,
  Download,
  Eraser,
  FileSpreadsheet,
  Sparkles,
  TableProperties,
  Trash2,
  Undo2,
  Upload,
} from "lucide-react";
import { ToolHeader } from "@/components/cummon/tool-header";
import { Checkbox } from "@/components/ui/checkbox";
import { ActionButton } from "@/components/ui/action-button";
import { CustomSelect } from "@/components/ui/custom-select";
import { DropArea } from "@/components/ui/drop-area";
import { SegmentedTabs } from "@/components/ui/segmented-tabs";
import { Snackbar } from "@/components/ui/snackbar";
import { TextAreaField } from "@/components/ui/text-field";
import { useSnackbar } from "@/hooks/use-snackbar";
import { useToolFile } from "@/hooks/use-tool-file";
import { trackToolUsed } from "@/lib/browser/analytics";
import { downloadBlob } from "@/lib/browser/download";
import { useI18n } from "@/lib/i18n/context";
import {
  convertTabular,
  detectDelimiter,
  maxInputBytes,
  parseCsvTable,
  removeDuplicateRows,
  removeEmptyRows,
  serializeCsvTable,
  tableToJson,
  trimTableWhitespace,
  type Delimiter,
  type ParsedCsvTable,
  type TabularResult,
} from "../lib/csv-json";
import { CsvTablePreview } from "./csv-table-preview";
import styles from "../styles.module.css";
import ui from "@/styles/shared/toolkit.module.css";

type WorkspaceMode = "csv-studio" | "json-to-csv";

const csvSample =
  'id,name,team,note\r\n00123,"Ari, Dev",Product,"Hello, ""Ramu""\nLine 2"\r\n00456, Dina ,Engineering, 08123456789 \r\n,,,\r\n00456, Dina ,Engineering, 08123456789 \r\n00789,Budi,QA,"Keeps leading zeros"';
const jsonSample =
  '[\n  {"id":"00123","name":"Ramu","team":"Product","note":"Hello, world"},\n  {"id":"00456","name":"Dina","team":"Engineering","note":"Keeps IDs like 00123 as text"}\n]';

export function CsvJsonWorkspace() {
  const { locale, t } = useI18n();
  const copy = t.csvStudio;
  const { snackbar, showSnackbar, dismissSnackbar } = useSnackbar();

  const formatCount = useCallback(
    (n: number) => (locale === "id" ? n.toLocaleString("id-ID") : n.toLocaleString()),
    [locale]
  );

  const [mode, setMode] = useState<WorkspaceMode>("csv-studio");
  const [delimiter, setDelimiter] = useState<Delimiter>(",");
  const [detectedDelimiter, setDetectedDelimiter] = useState<Delimiter | null>(null);
  const [hasHeader, setHasHeader] = useState(true);
  const [spreadsheetSafe, setSpreadsheetSafe] = useState(false);

  // CSV Studio state
  const [rawCsv, setRawCsv] = useState("");
  const [sourceName, setSourceName] = useState("data.csv");
  const [table, setTable] = useState<ParsedCsvTable | null>(null);
  const [undoRows, setUndoRows] = useState<string[][] | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [copied, setCopied] = useState(false);

  // JSON -> CSV state
  const [jsonInput, setJsonInput] = useState("");
  const [jsonResult, setJsonResult] = useState<TabularResult | null>(null);

  const studioFileInputRef = useRef<HTMLInputElement>(null);
  const jsonFileInputRef = useRef<HTMLInputElement>(null);
  const readingRef = useRef(0);

  const loadCsvText = useCallback(
    async (
      text: string,
      name: string,
      overrideDelimiter?: Delimiter,
      overrideHasHeader?: boolean
    ) => {
      setLoading(true);
      setError("");
      setNotice("");
      setCopied(false);

      // Yield a frame so the browser can paint progress state on large files.
      await new Promise<void>((resolve) => setTimeout(resolve, 0));

      try {
        const chosenDelimiter = overrideDelimiter ?? detectDelimiter(text);
        const headerFlag = overrideHasHeader ?? hasHeader;
        const parsed = parseCsvTable(text, chosenDelimiter, headerFlag);
        setRawCsv(text);
        setSourceName(name);
        setDelimiter(chosenDelimiter);
        if (!overrideDelimiter) setDetectedDelimiter(chosenDelimiter);
        setTable(parsed);
        setUndoRows(null);
        const msg = copy.loadedFile
          .replace("{name}", name)
          .replace("{rows}", formatCount(parsed.rows.length))
          .replace("{cols}", String(parsed.headers.length));
        setNotice(msg);
        showSnackbar(msg, "success");
        trackToolUsed("csv-json-converter");
      } catch (err) {
        const msg = err instanceof Error ? err.message : "Could not parse CSV.";
        setError(msg);
        showSnackbar(msg, "error");
      } finally {
        setLoading(false);
      }
    },
    [copy.loadedFile, formatCount, hasHeader, showSnackbar]
  );

  const handleStudioFiles = useCallback(
    async (files: File[]) => {
      const file = files[0];
      if (!file) return;
      const id = ++readingRef.current;
      setLoading(true);
      setError("");
      try {
        if (file.size > maxInputBytes) {
          throw new Error(copy.fileTooLarge);
        }
        const text = await file.text();
        if (id !== readingRef.current) return;
        await loadCsvText(text, file.name);
      } catch (err) {
        if (id !== readingRef.current) return;
        const msg = err instanceof Error ? err.message : copy.fileTooLarge;
        setError(msg);
        showSnackbar(msg, "error");
        setLoading(false);
      }
    },
    [copy.fileTooLarge, loadCsvText, showSnackbar]
  );

  const handleJsonFiles = useCallback(
    async (file?: File) => {
      if (!file) return;
      const id = ++readingRef.current;
      setLoading(true);
      setError("");
      setNotice("");
      setJsonResult(null);
      try {
        if (file.size > maxInputBytes) throw new Error(copy.fileTooLarge);
        const text = await file.text();
        if (id === readingRef.current) {
          setJsonInput(text);
          setNotice(`Loaded ${file.name}.`);
        }
      } catch (err) {
        if (id === readingRef.current) {
          const msg = err instanceof Error ? err.message : "Could not read file.";
          setError(msg);
          showSnackbar(msg, "error");
        }
      } finally {
        if (id === readingRef.current) setLoading(false);
      }
    },
    [copy.fileTooLarge, showSnackbar]
  );

  useToolFile("csv-json-converter", (source, routeMode) => {
    if (routeMode === "json-to-csv") {
      setMode("json-to-csv");
      void handleJsonFiles(source);
    } else {
      setMode("csv-studio");
      const forcedDelimiter = routeMode === "tsv-to-json" ? "\t" : undefined;
      void handleStudioFiles([source]).then(() => {
        if (forcedDelimiter && rawCsv) {
          void loadCsvText(rawCsv, source.name, forcedDelimiter);
        }
      });
    }
  });

  const applyCleaning = (
    fn: (rows: string[][]) => { rows: string[][]; affectedRows: number },
    toastTemplate: string,
    noneText: string
  ) => {
    if (!table) return;
    const result = fn(table.rows);
    if (result.affectedRows > 0) {
      setUndoRows(table.rows);
      setTable({ ...table, rows: result.rows });
    }
    const msg =
      result.affectedRows > 0
        ? toastTemplate.replace("{count}", formatCount(result.affectedRows))
        : noneText;
    setNotice(msg);
    showSnackbar(msg, result.affectedRows > 0 ? "success" : "info");
  };

  const handleUndo = () => {
    if (!table || !undoRows) return;
    setTable({ ...table, rows: undoRows });
    setUndoRows(null);
    setNotice(copy.undoneToast);
    showSnackbar(copy.undoneToast, "info");
  };

  const handleExportStudioCsv = () => {
    if (!table) return;
    const csvOut = serializeCsvTable(
      table.headers,
      table.rows,
      delimiter,
      hasHeader,
      spreadsheetSafe
    );
    const ext = delimiter === "\t" ? "tsv" : "csv";
    const base = sourceName.replace(/\.[^.]+$/, "") || "cleaned";
    downloadBlob(
      new Blob(["\uFEFF" + csvOut], { type: "text/csv;charset=utf-8" }),
      `${base}-cleaned.${ext}`
    );
    trackToolUsed("csv-json-converter");
    showSnackbar(
      copy.exportedCsvToast.replace("{rows}", formatCount(table.rows.length)),
      "success"
    );
  };

  const handleExportStudioJson = () => {
    if (!table) return;
    const jsonOut = tableToJson(table.uniqueHeaders, table.rows);
    const base = sourceName.replace(/\.[^.]+$/, "") || "data";
    downloadBlob(
      new Blob([jsonOut], { type: "application/json;charset=utf-8" }),
      `${base}.json`
    );
    trackToolUsed("csv-json-converter");
    showSnackbar(
      copy.exportedJsonToast.replace("{rows}", formatCount(table.rows.length)),
      "success"
    );
  };

  const handleCopyStudioJson = async () => {
    if (!table) return;
    try {
      const jsonOut = tableToJson(table.uniqueHeaders, table.rows);
      await navigator.clipboard.writeText(jsonOut);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
      showSnackbar(
        copy.copiedJsonToast.replace("{rows}", formatCount(table.rows.length)),
        "success"
      );
    } catch {
      showSnackbar("Clipboard write failed.", "error");
    }
  };

  const convertJson = () => {
    setError("");
    setNotice("");
    setJsonResult(null);
    setCopied(false);
    try {
      const next = convertTabular(jsonInput, "json-to-csv", delimiter, spreadsheetSafe);
      setJsonResult(next);
      trackToolUsed("csv-json-converter");
      setNotice(
        `Converted ${next.rows.toLocaleString()} rows and ${next.columns.toLocaleString()} columns.`
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not convert JSON.");
    }
  };

  const delimiterLabelText =
    detectedDelimiter === ";"
      ? copy.delimSemicolon
      : detectedDelimiter === "\t"
        ? copy.delimTab
        : copy.delimComma;

  return (
    <div className={`workspace-page page-width utility-tool ${styles.scope}`}>
      <ToolHeader title={copy.title} icon={<TableProperties size={24} />} />

      <div className={styles.topBar}>
        <SegmentedTabs
          ariaLabel="CSV Studio mode"
          value={mode}
          onChange={(v) => {
            setMode(v as WorkspaceMode);
            setError("");
            setNotice("");
            setCopied(false);
          }}
          options={[
            { value: "csv-studio", label: copy.modeStudio },
            { value: "json-to-csv", label: copy.modeJsonToCsv },
          ]}
        />
      </div>

      {mode === "csv-studio" ? (
        <div className={styles.studioStack}>
          <input
            ref={studioFileInputRef}
            type="file"
            accept=".csv,.tsv,.txt,text/csv,text/tab-separated-values,text/plain"
            hidden
            onChange={(e) => {
              const files = e.target.files ? Array.from(e.target.files) : [];
              e.target.value = "";
              void handleStudioFiles(files);
            }}
          />

          {!table ? (
            <div className={styles.intakeGrid}>
              <DropArea
                title={copy.dropTitle}
                description={copy.dropDescription}
                hint={copy.dropHint}
                icon={<FileSpreadsheet size={24} />}
                accept=".csv,.tsv,.txt,text/csv,text/tab-separated-values,text/plain"
                buttonLabel={copy.chooseFile}
                loading={loading}
                onFiles={handleStudioFiles}
                actions={
                  <ActionButton
                    variant="secondary"
                    disabled={loading}
                    onClick={() => void loadCsvText(csvSample, "sample.csv")}
                  >
                    <Sparkles size={15} />
                    {copy.tryExample}
                  </ActionButton>
                }
              />

              <div className={styles.pastePanel}>
                <TextAreaField
                  mono
                  hideLabel
                  label={copy.pastePlaceholder}
                  fieldClassName={styles.pasteField}
                  className={styles.pasteTextarea}
                  value={rawCsv}
                  onChange={(e) => setRawCsv(e.target.value)}
                  placeholder={copy.pastePlaceholder}
                />
                <div className={styles.pasteActions}>
                  <ActionButton
                    variant="primary"
                    disabled={!rawCsv.trim() || loading}
                    onClick={() => void loadCsvText(rawCsv, "pasted.csv")}
                  >
                    <ArrowLeftRight size={15} />
                    {loading ? copy.processing : copy.loadFromPaste}
                  </ActionButton>
                </div>
              </div>
            </div>
          ) : (
            <>
              <div className={styles.studioToolbar}>
                <div className={styles.toolbarCluster}>
                  <CustomSelect
                    layout="side"
                    label={copy.delimiterLabel}
                    value={delimiter}
                    disabled={loading}
                    onChange={(v) => {
                      const nextDelim = v as Delimiter;
                      setDelimiter(nextDelim);
                      void loadCsvText(rawCsv, sourceName, nextDelim, hasHeader);
                    }}
                    options={[
                      { value: ",", label: copy.delimComma },
                      { value: ";", label: copy.delimSemicolon },
                      { value: "\t", label: copy.delimTab },
                    ]}
                  />
                  {detectedDelimiter && (
                    <span className={styles.detectedBadge}>
                      {copy.autoDetectedPrefix}: {delimiterLabelText}
                    </span>
                  )}
                  <label className={styles.checkboxLabel}>
                    <Checkbox
                      checked={hasHeader}
                      onChange={(e) => {
                        const nextHasHeader = e.target.checked;
                        setHasHeader(nextHasHeader);
                        void loadCsvText(rawCsv, sourceName, delimiter, nextHasHeader);
                      }}
                    />
                    <span>{copy.hasHeaderLabel}</span>
                  </label>
                </div>

                <div className={styles.toolbarCluster}>
                  <ActionButton
                    variant="secondary"
                    disabled={loading}
                    onClick={() => studioFileInputRef.current?.click()}
                  >
                    <Upload size={14} />
                    {copy.chooseFile}
                  </ActionButton>
                  <ActionButton
                    variant="ghost"
                    disabled={loading}
                    onClick={() => {
                      setTable(null);
                      setRawCsv("");
                      setUndoRows(null);
                      setDetectedDelimiter(null);
                      setError("");
                      setNotice("");
                    }}
                  >
                    <Trash2 size={14} />
                    {copy.clear}
                  </ActionButton>
                </div>
              </div>

              <div className={styles.cleanExportBar}>
                <div
                  className={styles.toolbarCluster}
                  role="group"
                  aria-label={copy.cleanGroupLabel}
                >
                  <ActionButton
                    variant="secondary"
                    onClick={() =>
                      applyCleaning(
                        trimTableWhitespace,
                        copy.trimmedToast,
                        copy.trimmedNone
                      )
                    }
                  >
                    <Eraser size={14} />
                    {copy.trimAction}
                  </ActionButton>
                  <ActionButton
                    variant="secondary"
                    onClick={() =>
                      applyCleaning(
                        removeEmptyRows,
                        copy.removedEmptyToast,
                        copy.removedEmptyNone
                      )
                    }
                  >
                    {copy.removeEmptyAction}
                  </ActionButton>
                  <ActionButton
                    variant="secondary"
                    onClick={() =>
                      applyCleaning(
                        removeDuplicateRows,
                        copy.removedDupesToast,
                        copy.removedDupesNone
                      )
                    }
                  >
                    {copy.removeDuplicatesAction}
                  </ActionButton>
                  <ActionButton variant="ghost" disabled={!undoRows} onClick={handleUndo}>
                    <Undo2 size={14} />
                    {copy.undoAction}
                  </ActionButton>
                </div>

                <div className={styles.toolbarCluster}>
                  <ActionButton variant="primary" onClick={handleExportStudioCsv}>
                    <Download size={14} />
                    {copy.exportCsv}
                  </ActionButton>
                  <ActionButton variant="secondary" onClick={handleExportStudioJson}>
                    <Download size={14} />
                    {copy.exportJson}
                  </ActionButton>
                  <ActionButton variant="secondary" onClick={handleCopyStudioJson}>
                    {copied ? <Check size={14} /> : <Copy size={14} />}
                    {copied ? copy.copied : copy.copyJson}
                  </ActionButton>
                </div>
              </div>

              <div className={styles.metaRow}>
                <label className={styles.checkboxLabel}>
                  <Checkbox
                    checked={spreadsheetSafe}
                    onChange={(e) => setSpreadsheetSafe(e.target.checked)}
                  />
                  <span>{copy.spreadsheetSafeLabel}</span>
                </label>
                <span className={styles.exportNote}>{copy.exportNote}</span>
              </div>

              {table.headerAdjustments.length > 0 && (
                <div className={styles.warningBanner} role="status">
                  {copy.headerAdjustmentNotice.replace(
                    "{items}",
                    table.headerAdjustments
                      .map((adj) => `"${adj.original || "(empty)"}" → "${adj.resolved}"`)
                      .join(", ")
                  )}
                </div>
              )}

              <CsvTablePreview copy={copy} headers={table.headers} rows={table.rows} />
            </>
          )}
        </div>
      ) : (
        <div className={styles.studioStack}>
          <div className="workspace-toolbar csv-json-toolbar">
            <div className="toolbar-group">
              <ActionButton
                variant="primary"
                disabled={!jsonInput.trim() || loading}
                onClick={convertJson}
              >
                <ArrowLeftRight size={15} />
                {copy.convertJsonToCsv}
              </ActionButton>
              <CustomSelect
                layout="side"
                label={copy.delimiterLabel}
                value={delimiter}
                disabled={loading}
                onChange={(v) => {
                  setDelimiter(v as Delimiter);
                  setJsonResult(null);
                }}
                options={[
                  { value: ",", label: copy.delimComma },
                  { value: ";", label: copy.delimSemicolon },
                  { value: "\t", label: copy.delimTab },
                ]}
              />
              <ActionButton
                variant="ghost"
                disabled={loading}
                onClick={() => {
                  setJsonInput(jsonSample);
                  setJsonResult(null);
                  setError("");
                }}
              >
                <Sparkles size={15} />
                {copy.tryExample}
              </ActionButton>
            </div>
            <div className="toolbar-group csv-json-file-action">
              <ActionButton
                variant="secondary"
                disabled={loading}
                onClick={() => jsonFileInputRef.current?.click()}
              >
                <Upload size={15} />
                {copy.chooseFile}
              </ActionButton>
            </div>
            <input
              ref={jsonFileInputRef}
              type="file"
              accept=".json,application/json,text/plain"
              hidden
              onChange={(e) => {
                const file = e.target.files?.[0];
                e.target.value = "";
                void handleJsonFiles(file);
              }}
            />
          </div>

          <label className={styles.checkboxLabel}>
            <Checkbox
              checked={spreadsheetSafe}
              onChange={(e) => {
                setSpreadsheetSafe(e.target.checked);
                setJsonResult(null);
              }}
            />
            <span>{copy.spreadsheetSafeLabel}</span>
          </label>

          <div className={styles.jsonGrid}>
            <div className={styles.jsonPane}>
              <div className={styles.paneHeader}>
                <span className={styles.paneLabel}>{copy.jsonInputLabel}</span>
              </div>
              <TextAreaField
                mono
                hideLabel
                label={copy.jsonInputLabel}
                fieldClassName={styles.jsonField}
                className={styles.jsonTextarea}
                value={jsonInput}
                onChange={(e) => {
                  setJsonInput(e.target.value);
                  setJsonResult(null);
                }}
                placeholder={jsonSample}
              />
            </div>

            <div className={styles.jsonPane}>
              <div className={styles.paneHeader}>
                <span className={styles.paneLabel}>{copy.csvOutputLabel}</span>
                {jsonResult && (
                  <div className={styles.toolbarCluster}>
                    <ActionButton
                      variant="secondary"
                      size="sm"
                      onClick={async () => {
                        await navigator.clipboard.writeText(jsonResult.output);
                        setCopied(true);
                        setTimeout(() => setCopied(false), 1800);
                      }}
                    >
                      {copied ? <Check size={14} /> : <Copy size={14} />}
                      {copied ? copy.copied : copy.copyCsv}
                    </ActionButton>
                    <ActionButton
                      variant="primary"
                      size="sm"
                      onClick={() => {
                        downloadBlob(
                          new Blob(["\uFEFF" + jsonResult.output], {
                            type: "text/csv;charset=utf-8",
                          }),
                          delimiter === "\t" ? "converted.tsv" : "converted.csv"
                        );
                      }}
                    >
                      <Download size={14} />
                      {copy.downloadCsv}
                    </ActionButton>
                  </div>
                )}
              </div>
              <TextAreaField
                mono
                hideLabel
                readOnly
                label={copy.csvOutputLabel}
                fieldClassName={styles.jsonField}
                className={styles.jsonTextarea}
                value={jsonResult?.output ?? ""}
                placeholder=""
              />
            </div>
          </div>
        </div>
      )}

      {loading && (
        <p className={ui.hint} role="status" aria-live="polite">
          {copy.processing}
        </p>
      )}
      {error ? (
        <p className={`${ui.notice} ${ui.error}`} role="alert">
          {error}
        </p>
      ) : notice ? (
        <p className={ui.notice} role="status">
          {notice}
        </p>
      ) : null}

      <Snackbar snackbar={snackbar} onDismiss={dismissSnackbar} />
    </div>
  );
}
