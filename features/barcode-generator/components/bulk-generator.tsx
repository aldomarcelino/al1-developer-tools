/* eslint-disable @next/next/no-img-element -- Local SVG data URLs stay in browser. */
"use client";

import React, { useMemo, useState } from "react";
import {
  AlertCircle,
  CheckCircle2,
  Download,
  FileSpreadsheet,
  ListOrdered,
  Package,
  Pencil,
  Search,
  TextQuote,
  Trash2,
  X,
} from "lucide-react";
import { BARCODE_FORMATS, type BarcodeFormatId } from "../lib/formats";
import { type BarcodeAppearanceOptions, renderBarcodeSvg } from "../lib/render";
import { exportSingleBarcode } from "../lib/export";
import {
  buildBulkItemsFromCsv,
  exportBulkZip,
  generateSequentialValues,
  parseCsvText,
  parseManualLines,
  processBulkBatch,
  type BulkInputItem,
  type BulkResultItem,
  type CsvColumnMapping,
  type ParsedCsvData,
  type SequentialConfig,
} from "../lib/bulk";
import { downloadBlob } from "@/lib/browser/download";
import { SegmentedTabs } from "@/components/ui/segmented-tabs";
import { CustomSelect } from "@/components/ui/custom-select";
import { NumberInput } from "@/components/ui/number-input";
import { ActionButton } from "@/components/ui/action-button";
import { DropArea } from "@/components/ui/drop-area";
import { Checkbox } from "@/components/ui/checkbox";
import styles from "../styles.module.css";

type BulkInputMethod = "manual" | "csv" | "sequential";
type StatusFilter = "all" | "valid" | "invalid";

interface BulkGeneratorProps {
  defaultFormat: BarcodeFormatId;
  appearance: BarcodeAppearanceOptions;
  onNotify: (message: string, variant?: "success" | "error" | "info") => void;
}

export function BulkGenerator({ defaultFormat, appearance, onNotify }: BulkGeneratorProps) {
  const [method, setMethod] = useState<BulkInputMethod>("manual");
  const [batchFormat, setBatchFormat] = useState<BarcodeFormatId>(defaultFormat);

  // Manual input
  const [manualText, setManualText] = useState("SKU-00001\nSKU-00002\nSKU-00003");

  // CSV input
  const [csvData, setCsvData] = useState<ParsedCsvData | null>(null);
  const [csvFilename, setCsvFilename] = useState("");
  const [csvMapping, setCsvMapping] = useState<CsvColumnMapping>({
    value: 0,
    format: -1,
    name: -1,
    sku: -1,
    price: -1,
  });

  // Sequential input
  const [seqConfig, setSeqConfig] = useState<SequentialConfig>({
    prefix: "SKU-",
    suffix: "",
    start: 1,
    mode: "quantity",
    quantity: 25,
    end: 25,
    increment: 1,
    padding: 5,
  });

  // Results & progress
  const [results, setResults] = useState<BulkResultItem[]>([]);
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());
  const [isGenerating, setIsGenerating] = useState(false);
  const [progress, setProgress] = useState<{ done: number; total: number } | null>(null);
  const [zipFormat, setZipFormat] = useState<"png" | "svg">("png");
  const [isExportingZip, setIsExportingZip] = useState(false);

  // Filtering & inline edit
  const [searchQuery, setSearchQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState<StatusFilter>("all");
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editValue, setEditValue] = useState("");

  const formatOptions = useMemo(
    () => BARCODE_FORMATS.map((f) => ({ value: f.id, label: f.name })),
    []
  );

  const sequentialPreview = useMemo(() => {
    const res = generateSequentialValues({ ...seqConfig, quantity: Math.min(3, seqConfig.quantity) });
    return res;
  }, [seqConfig]);

  const handleCsvFile = async (files: File[]) => {
    const file = files[0];
    if (!file) return;
    try {
      const text = await file.text();
      const parsed = parseCsvText(text);
      setCsvData(parsed);
      setCsvFilename(file.name);
      setCsvMapping(parsed.mapping);
      if (parsed.errors.length > 0) {
        onNotify(parsed.errors[0], "error");
      } else {
        onNotify(`Loaded ${parsed.rows.length} rows from ${file.name}.`, "info");
      }
    } catch {
      onNotify("Could not read CSV file.", "error");
    }
  };

  const handleGenerate = async () => {
    let items: BulkInputItem[] = [];

    if (method === "manual") {
      items = parseManualLines(manualText, batchFormat);
      if (items.length === 0) {
        onNotify("Enter at least one barcode value (one per line).", "error");
        return;
      }
    } else if (method === "csv") {
      if (!csvData || csvData.rows.length === 0) {
        onNotify("Upload a valid CSV file with at least one data row.", "error");
        return;
      }
      if (csvMapping.value < 0) {
        onNotify("Map a column for the Barcode Value.", "error");
        return;
      }
      items = buildBulkItemsFromCsv(csvData.rows, csvMapping, batchFormat);
      if (items.length === 0) {
        onNotify("No non-empty barcode values found in the mapped column.", "error");
        return;
      }
    } else {
      const seq = generateSequentialValues(seqConfig);
      if (seq.error) {
        onNotify(seq.error, "error");
        return;
      }
      items = seq.values.map((value, idx) => ({
        id: `seq-${idx}-${value}`,
        value,
        format: batchFormat,
      }));
    }

    setIsGenerating(true);
    setProgress({ done: 0, total: items.length });

    try {
      const batchResults = await processBulkBatch(items, appearance, (done, total) => {
        setProgress({ done, total });
      });
      setResults(batchResults);
      setSelectedIds(new Set(batchResults.filter((r) => r.valid).map((r) => r.id)));
      const validCount = batchResults.filter((r) => r.valid).length;
      const invalidCount = batchResults.length - validCount;
      onNotify(
        `Generated ${validCount} valid barcode${validCount === 1 ? "" : "s"}${
          invalidCount > 0 ? ` (${invalidCount} invalid)` : ""
        }.`,
        invalidCount > 0 ? "info" : "success"
      );
    } catch (err) {
      onNotify(err instanceof Error ? err.message : "Bulk generation failed.", "error");
    } finally {
      setIsGenerating(false);
      setProgress(null);
    }
  };

  const filteredResults = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return results.filter((item) => {
      if (statusFilter === "valid" && !item.valid) return false;
      if (statusFilter === "invalid" && item.valid) return false;
      if (!q) return true;
      return (
        item.value.toLowerCase().includes(q) ||
        item.normalizedValue.toLowerCase().includes(q) ||
        (item.name?.toLowerCase().includes(q) ?? false) ||
        (item.sku?.toLowerCase().includes(q) ?? false)
      );
    });
  }, [results, searchQuery, statusFilter]);

  const validCount = useMemo(() => results.filter((r) => r.valid).length, [results]);
  const invalidCount = results.length - validCount;

  const handleSaveEdit = (item: BulkResultItem) => {
    const rendered = renderBarcodeSvg(item.format, editValue, appearance);
    setResults((prev) =>
      prev.map((entry) => {
        if (entry.id !== item.id) return entry;
        if ("error" in rendered) {
          return {
            ...entry,
            value: editValue,
            valid: false,
            normalizedValue: rendered.validation.normalizedValue,
            svg: undefined,
            error: rendered.error,
            warnings: rendered.validation.warnings,
          };
        }
        return {
          ...entry,
          value: editValue,
          valid: true,
          normalizedValue: rendered.validation.normalizedValue,
          svg: rendered.svg,
          width: rendered.width,
          height: rendered.height,
          error: undefined,
          warnings: rendered.validation.warnings,
        };
      })
    );
    setEditingId(null);
  };

  const handleRemoveItem = (id: string) => {
    setResults((prev) => prev.filter((item) => item.id !== id));
    setSelectedIds((prev) => {
      const next = new Set(prev);
      next.delete(id);
      return next;
    });
  };

  const handleDownloadZip = async () => {
    const targets = results.filter((r) => r.valid && (selectedIds.size === 0 || selectedIds.has(r.id)));
    if (targets.length === 0) {
      onNotify("Select at least one valid barcode to export.", "error");
      return;
    }

    setIsExportingZip(true);
    setProgress({ done: 0, total: targets.length });
    try {
      const blob = await exportBulkZip(
        targets,
        zipFormat,
        2,
        appearance.transparentBg ? "#ffffff" : appearance.bgColor,
        (done, total) => setProgress({ done, total })
      );
      downloadBlob(blob, `barcodes-${zipFormat}-${targets.length}.zip`);
      onNotify(`Exported ${targets.length} ${zipFormat.toUpperCase()} barcodes as ZIP.`, "success");
    } catch (err) {
      onNotify(err instanceof Error ? err.message : "ZIP export failed.", "error");
    } finally {
      setIsExportingZip(false);
      setProgress(null);
    }
  };

  const csvHeaderOptions = useMemo(() => {
    if (!csvData) return [];
    return [
      { value: "-1", label: "None (Skip)" },
      ...csvData.headers.map((h, i) => ({ value: String(i), label: h || `Column ${i + 1}` })),
    ];
  }, [csvData]);

  return (
    <div className={styles.bulkGrid}>
      <div className={styles.panel}>
        <div className={styles.panelHeader}>
          <h2 className={styles.panelTitle}>
            <span className={styles.geometricAccent} aria-hidden="true" />
            Bulk Barcode Input
          </h2>
          <SegmentedTabs<BulkInputMethod>
            size="sm"
            ariaLabel="Bulk input method"
            value={method}
            onChange={setMethod}
            options={[
              {
                value: "manual",
                label: (
                  <>
                    <TextQuote size={14} /> Manual Lines
                  </>
                ),
              },
              {
                value: "csv",
                label: (
                  <>
                    <FileSpreadsheet size={14} /> CSV Import
                  </>
                ),
              },
              {
                value: "sequential",
                label: (
                  <>
                    <ListOrdered size={14} /> Sequential
                  </>
                ),
              },
            ]}
          />
        </div>

        <div className={styles.controlsGrid2}>
          <CustomSelect
            label="Default Barcode Format"
            layout="stacked"
            value={batchFormat}
            onChange={(v) => setBatchFormat(v as BarcodeFormatId)}
            options={formatOptions}
          />
        </div>

        {method === "manual" && (
          <div className={styles.field}>
            <div className={styles.fieldHeader}>
              <label className={styles.label} htmlFor="bulk-manual-textarea">
                Barcode Values (one per line)
              </label>
              <span className={styles.counter}>
                {manualText.split(/\r?\n/).filter((l) => l.trim()).length} lines
              </span>
            </div>
            <textarea
              id="bulk-manual-textarea"
              className={styles.textarea}
              value={manualText}
              onChange={(e) => setManualText(e.target.value)}
              placeholder={"SKU-00001\nSKU-00002\nSKU-00003"}
            />
          </div>
        )}

        {method === "csv" && (
          <div className={styles.field} style={{ gap: "14px" }}>
            <DropArea
              title={csvFilename ? `Loaded: ${csvFilename}` : "Drop CSV file or click to browse"}
              accept=".csv,text/csv"
              hint={csvFilename ? `Loaded: ${csvFilename} (${csvData?.rows.length ?? 0} rows)` : "Upload a .csv file with columns like value, format, name, sku, price"}
              onFiles={handleCsvFile}
            />

            {csvData && csvData.headers.length > 0 && (
              <>
                <div className={styles.controlsGrid3}>
                  <CustomSelect
                    label="Value Column *"
                    layout="stacked"
                    value={String(csvMapping.value)}
                    onChange={(v) => setCsvMapping((m) => ({ ...m, value: Number(v) }))}
                    options={csvHeaderOptions}
                  />
                  <CustomSelect
                    label="Format Column"
                    layout="stacked"
                    value={String(csvMapping.format)}
                    onChange={(v) => setCsvMapping((m) => ({ ...m, format: Number(v) }))}
                    options={csvHeaderOptions}
                  />
                  <CustomSelect
                    label="Product Name Column"
                    layout="stacked"
                    value={String(csvMapping.name)}
                    onChange={(v) => setCsvMapping((m) => ({ ...m, name: Number(v) }))}
                    options={csvHeaderOptions}
                  />
                  <CustomSelect
                    label="SKU Column"
                    layout="stacked"
                    value={String(csvMapping.sku)}
                    onChange={(v) => setCsvMapping((m) => ({ ...m, sku: Number(v) }))}
                    options={csvHeaderOptions}
                  />
                  <CustomSelect
                    label="Price Column"
                    layout="stacked"
                    value={String(csvMapping.price)}
                    onChange={(v) => setCsvMapping((m) => ({ ...m, price: Number(v) }))}
                    options={csvHeaderOptions}
                  />
                </div>

                <div className={styles.csvPreviewTableWrap}>
                  <table className={styles.dataTable}>
                    <thead>
                      <tr>
                        {csvData.headers.map((h, i) => (
                          <th key={i}>{h || `Col ${i + 1}`}</th>
                        ))}
                      </tr>
                    </thead>
                    <tbody>
                      {csvData.rows.slice(0, 5).map((row, rIdx) => (
                        <tr key={rIdx}>
                          {csvData.headers.map((_, cIdx) => (
                            <td key={cIdx}>{row[cIdx] ?? ""}</td>
                          ))}
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </>
            )}
          </div>
        )}

        {method === "sequential" && (
          <div className={styles.field} style={{ gap: "14px" }}>
            <div className={styles.controlsGrid3}>
              <div className={styles.field}>
                <label className={styles.label} htmlFor="seq-prefix">Prefix</label>
                <input
                  id="seq-prefix"
                  type="text"
                  className={styles.textInput}
                  value={seqConfig.prefix}
                  onChange={(e) => setSeqConfig((s) => ({ ...s, prefix: e.target.value }))}
                />
              </div>
              <div className={styles.field}>
                <label className={styles.label} htmlFor="seq-suffix">Suffix</label>
                <input
                  id="seq-suffix"
                  type="text"
                  className={styles.textInput}
                  value={seqConfig.suffix}
                  onChange={(e) => setSeqConfig((s) => ({ ...s, suffix: e.target.value }))}
                />
              </div>
              <div className={styles.field}>
                <label className={styles.label} htmlFor="seq-padding">Zero Padding</label>
                <NumberInput
                  id="seq-padding"
                  className={styles.textInput}
                  min={0}
                  max={20}
                  value={seqConfig.padding}
                  onChange={(e) => setSeqConfig((s) => ({ ...s, padding: Number(e.target.value) || 0 }))}
                />
              </div>
              <div className={styles.field}>
                <label className={styles.label} htmlFor="seq-start">Starting Number</label>
                <NumberInput
                  id="seq-start"
                  className={styles.textInput}
                  min={0}
                  value={seqConfig.start}
                  onChange={(e) => setSeqConfig((s) => ({ ...s, start: Number(e.target.value) || 0 }))}
                />
              </div>
              <CustomSelect
                label="Range Mode"
                layout="stacked"
                value={seqConfig.mode}
                onChange={(v) => setSeqConfig((s) => ({ ...s, mode: v as "quantity" | "end" }))}
                options={[
                  { value: "quantity", label: "Quantity" },
                  { value: "end", label: "Ending Number" },
                ]}
              />
              {seqConfig.mode === "quantity" ? (
                <div className={styles.field}>
                  <label className={styles.label} htmlFor="seq-qty">Quantity</label>
                  <NumberInput
                    id="seq-qty"
                    className={styles.textInput}
                    min={1}
                    max={2500}
                    value={seqConfig.quantity}
                    onChange={(e) => setSeqConfig((s) => ({ ...s, quantity: Number(e.target.value) || 1 }))}
                  />
                </div>
              ) : (
                <div className={styles.field}>
                  <label className={styles.label} htmlFor="seq-end">Ending Number</label>
                  <NumberInput
                    id="seq-end"
                    className={styles.textInput}
                    min={0}
                    value={seqConfig.end}
                    onChange={(e) => setSeqConfig((s) => ({ ...s, end: Number(e.target.value) || 0 }))}
                  />
                </div>
              )}
              <div className={styles.field}>
                <label className={styles.label} htmlFor="seq-inc">Increment</label>
                <NumberInput
                  id="seq-inc"
                  className={styles.textInput}
                  min={1}
                  value={seqConfig.increment}
                  onChange={(e) => setSeqConfig((s) => ({ ...s, increment: Math.max(1, Number(e.target.value) || 1) }))}
                />
              </div>
            </div>

            <div className={styles.formatInfoCard}>
              <div className={styles.formatInfoTitle}>
                <span>Output Preview</span>
              </div>
              {sequentialPreview.error ? (
                <span className={styles.statusInvalid}>{sequentialPreview.error}</span>
              ) : (
                <div className={styles.formatMetaRow}>
                  {sequentialPreview.values.map((val, idx) => (
                    <code key={idx}>{val}</code>
                  ))}
                  <span>...</span>
                </div>
              )}
            </div>
          </div>
        )}

        <div className={styles.exportActions}>
          <ActionButton variant="primary" loading={isGenerating} onClick={handleGenerate}>
            <Package size={16} />
            Generate Barcodes
          </ActionButton>
        </div>

        {progress && (
          <div className={styles.field} aria-live="polite">
            <div className={styles.sliderHeader}>
              <span>Processing batch...</span>
              <span className={styles.sliderValue}>
                {progress.done} / {progress.total}
              </span>
            </div>
            <div className={styles.progressTrack}>
              <div
                className={styles.progressFill}
                style={{ width: `${Math.round((progress.done / Math.max(1, progress.total)) * 100)}%` }}
              />
            </div>
          </div>
        )}
      </div>

      {/* Results Section */}
      {results.length > 0 && (
        <div className={styles.panel}>
          <div className={styles.panelHeader}>
            <h2 className={styles.panelTitle}>
              <span className={styles.geometricAccent} aria-hidden="true" />
              Generated Barcodes ({results.length})
            </h2>
            <div className={styles.exportActions}>
              <CustomSelect
                ariaLabel="ZIP file format"
                value={zipFormat}
                onChange={(v) => setZipFormat(v as "png" | "svg")}
                options={[
                  { value: "png", label: "PNG in ZIP" },
                  { value: "svg", label: "SVG in ZIP" },
                ]}
              />
              <ActionButton
                variant="primary"
                loading={isExportingZip}
                disabled={validCount === 0}
                onClick={handleDownloadZip}
              >
                <Download size={15} />
                Download ZIP ({selectedIds.size > 0 ? selectedIds.size : validCount})
              </ActionButton>
            </div>
          </div>

          <div className={styles.previewToolbar}>
            <div className={styles.inputRow} style={{ flex: "1 1 240px" }}>
              <Search size={16} color="var(--muted)" aria-hidden="true" />
              <input
                type="search"
                className={styles.textInput}
                placeholder="Search values, SKU, or product name..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                aria-label="Search bulk results"
              />
            </div>

            <div className={styles.categoryPills} role="group" aria-label="Filter by validation status">
              <button
                type="button"
                className={`${styles.categoryPill} ${statusFilter === "all" ? styles.categoryPillActive : ""}`}
                onClick={() => setStatusFilter("all")}
              >
                All ({results.length})
              </button>
              <button
                type="button"
                className={`${styles.categoryPill} ${statusFilter === "valid" ? styles.categoryPillActive : ""}`}
                onClick={() => setStatusFilter("valid")}
              >
                Valid ({validCount})
              </button>
              <button
                type="button"
                className={`${styles.categoryPill} ${statusFilter === "invalid" ? styles.categoryPillActive : ""}`}
                onClick={() => setStatusFilter("invalid")}
              >
                Invalid ({invalidCount})
              </button>
            </div>
          </div>

          <div className={styles.bulkResultsGrid}>
            {filteredResults.map((item) => {
              const isEditing = editingId === item.id;
              const isSelected = selectedIds.has(item.id);
              const svgUrl = item.svg
                ? `data:image/svg+xml;charset=utf-8,${encodeURIComponent(item.svg)}`
                : null;

              return (
                <article key={item.id} className={styles.bulkCard}>
                  <div className={styles.bulkCardMeta}>
                    <label className={styles.checkboxLabel}>
                      <Checkbox
                        checked={isSelected}
                        disabled={!item.valid}
                        onChange={(e) => {
                          setSelectedIds((prev) => {
                            const next = new Set(prev);
                            if (e.target.checked) next.add(item.id);
                            else next.delete(item.id);
                            return next;
                          });
                        }}
                      />
                      <span>{item.format.toUpperCase()}</span>
                    </label>
                    {item.valid ? (
                      <span className={styles.checksumPill}>
                        <CheckCircle2 size={13} /> Valid
                      </span>
                    ) : (
                      <span className={styles.statusInvalid} style={{ fontSize: "12px", fontWeight: 600 }}>
                        <AlertCircle size={13} style={{ display: "inline", verticalAlign: "-2px" }} /> Invalid
                      </span>
                    )}
                  </div>

                  <div className={styles.bulkCardPreview}>
                    {svgUrl ? (
                      <img src={svgUrl} alt={`Barcode ${item.normalizedValue}`} />
                    ) : (
                      <span className={styles.statusInvalid} style={{ fontSize: "12px", textAlign: "center" }}>
                        {item.error}
                      </span>
                    )}
                  </div>

                  {isEditing ? (
                    <div className={styles.inputRow}>
                      <input
                        type="text"
                        className={styles.textInput}
                        value={editValue}
                        onChange={(e) => setEditValue(e.target.value)}
                        aria-label="Edit barcode value"
                      />
                      <ActionButton size="sm" variant="primary" onClick={() => handleSaveEdit(item)}>
                        Save
                      </ActionButton>
                      <ActionButton size="sm" iconOnly title="Cancel" onClick={() => setEditingId(null)}>
                        <X size={14} />
                      </ActionButton>
                    </div>
                  ) : (
                    <div className={styles.bulkCardMeta}>
                      <span className={styles.bulkCardValue} title={item.normalizedValue || item.value}>
                        {item.normalizedValue || item.value}
                      </span>
                      <div className={styles.zoomGroup}>
                        <ActionButton
                          size="sm"
                          iconOnly
                          title="Edit value"
                          onClick={() => {
                            setEditingId(item.id);
                            setEditValue(item.value);
                          }}
                        >
                          <Pencil size={13} />
                        </ActionButton>
                        {item.valid && item.svg && (
                          <ActionButton
                            size="sm"
                            iconOnly
                            title="Download PNG"
                            onClick={() =>
                              exportSingleBarcode({
                                svg: item.svg!,
                                width: item.width ?? 240,
                                height: item.height ?? 100,
                                format: "png",
                                filename: item.sku || item.normalizedValue,
                                scale: 2,
                                bgColor: appearance.bgColor,
                              })
                            }
                          >
                            <Download size={13} />
                          </ActionButton>
                        )}
                        <ActionButton
                          size="sm"
                          iconOnly
                          dangerHover
                          title="Remove"
                          onClick={() => handleRemoveItem(item.id)}
                        >
                          <Trash2 size={13} />
                        </ActionButton>
                      </div>
                    </div>
                  )}

                  {(item.name || item.sku || item.price) && (
                    <div className={styles.formatMetaRow}>
                      {item.name && <span>{item.name}</span>}
                      {item.sku && <span>SKU: {item.sku}</span>}
                      {item.price && <span>{item.price}</span>}
                    </div>
                  )}
                </article>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}
