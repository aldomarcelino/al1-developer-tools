import { BRAND_COLORS } from "../../../lib/brand-colors.ts";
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
import { useI18n } from "@/lib/i18n/context";
import styles from "../styles.module.css";

const copyByLocale = {
  en: {
    notify: {
      loadedCsv: (rows: number, name: string) => `Loaded ${rows} rows from ${name}.`,
      csvReadFailed: "Could not read CSV file.",
      enterManual: "Enter at least one barcode value (one per line).",
      uploadCsv: "Upload a valid CSV file with at least one data row.",
      mapValueCol: "Map a column for the Barcode Value.",
      noNonEmptyCsv: "No non-empty barcode values found in the mapped column.",
      generated: (valid: number, invalid: number) =>
        `Generated ${valid} valid barcode${valid === 1 ? "" : "s"}${invalid > 0 ? ` (${invalid} invalid)` : ""}.`,
      bulkFailed: "Bulk generation failed.",
      selectAtLeastOne: "Select at least one valid barcode to export.",
      exportedZip: (count: number, fmt: string) =>
        `Exported ${count} ${fmt} barcodes as ZIP.`,
      zipFailed: "ZIP export failed.",
    },
    noneSkip: "None (Skip)",
    colPrefix: (n: number) => `Column ${n}`,
    colShort: (n: number) => `Col ${n}`,
    bulkInputTitle: "Bulk Barcode Input",
    methodAria: "Bulk input method",
    methodManual: "Manual Lines",
    methodCsv: "CSV Import",
    methodSequential: "Sequential",
    defaultFormat: "Default Barcode Format",
    manualLabel: "Barcode Values (one per line)",
    manualLinesCount: (n: number) => `${n} lines`,
    csvLoadedTitle: (name: string) => `Loaded: ${name}`,
    csvDropTitle: "Drop CSV file or click to browse",
    csvLoadedHint: (name: string, rows: number) => `Loaded: ${name} (${rows} rows)`,
    csvDropHint: "Upload a .csv file with columns like value, format, name, sku, price",
    colValue: "Value Column *",
    colFormat: "Format Column",
    colName: "Product Name Column",
    colSku: "SKU Column",
    colPrice: "Price Column",
    seqPrefix: "Prefix",
    seqSuffix: "Suffix",
    seqPadding: "Zero Padding",
    seqStart: "Starting Number",
    seqRangeMode: "Range Mode",
    seqRangeOptions: [
      { value: "quantity", label: "Quantity" },
      { value: "end", label: "Ending Number" },
    ],
    seqQuantity: "Quantity",
    seqEnd: "Ending Number",
    seqIncrement: "Increment",
    outputPreview: "Output Preview",
    generateBtn: "Generate Barcodes",
    processingBatch: "Processing batch...",
    resultsTitle: (n: number) => `Generated Barcodes (${n})`,
    zipFormatAria: "ZIP file format",
    zipOptions: [
      { value: "png", label: "PNG in ZIP" },
      { value: "svg", label: "SVG in ZIP" },
    ],
    downloadZip: (n: number) => `Download ZIP (${n})`,
    searchPlaceholder: "Search values, SKU, or product name...",
    searchAria: "Search bulk results",
    statusFilterAria: "Filter by validation status",
    allCount: (n: number) => `All (${n})`,
    validCount: (n: number) => `Valid (${n})`,
    invalidCount: (n: number) => `Invalid (${n})`,
    validLabel: "Valid",
    invalidLabel: "Invalid",
    editAria: "Edit barcode value",
    save: "Save",
    cancel: "Cancel",
    editTitle: "Edit value",
    downloadPng: "Download PNG",
    removeTitle: "Remove",
  },
  id: {
    notify: {
      loadedCsv: (rows: number, name: string) => `Berhasil memuat ${rows} baris dari ${name}.`,
      csvReadFailed: "Gagal membaca file CSV.",
      enterManual: "Masukkan minimal satu nilai barcode (satu per baris).",
      uploadCsv: "Unggah file CSV yang valid dengan minimal satu baris data.",
      mapValueCol: "Petakan kolom untuk Nilai Barcode.",
      noNonEmptyCsv: "Tidak ada nilai barcode yang terisi pada kolom yang dipilih.",
      generated: (valid: number, invalid: number) =>
        `Berhasil membuat ${valid} barcode valid${invalid > 0 ? ` (${invalid} tidak valid)` : ""}.`,
      bulkFailed: "Gagal membuat barcode secara massal.",
      selectAtLeastOne: "Pilih minimal satu barcode valid untuk diekspor.",
      exportedZip: (count: number, fmt: string) =>
        `Berhasil mengekspor ${count} barcode ${fmt} sebagai ZIP.`,
      zipFailed: "Ekspor ZIP gagal.",
    },
    noneSkip: "Tidak ada (Lewati)",
    colPrefix: (n: number) => `Kolom ${n}`,
    colShort: (n: number) => `Kol ${n}`,
    bulkInputTitle: "Input Barcode Massal",
    methodAria: "Metode input massal",
    methodManual: "Baris Manual",
    methodCsv: "Impor CSV",
    methodSequential: "Berurutan",
    defaultFormat: "Format Barcode Default",
    manualLabel: "Nilai Barcode (satu per baris)",
    manualLinesCount: (n: number) => `${n} baris`,
    csvLoadedTitle: (name: string) => `Dimuat: ${name}`,
    csvDropTitle: "Jatuhkan file CSV di sini atau klik untuk memilih",
    csvLoadedHint: (name: string, rows: number) => `Dimuat: ${name} (${rows} baris)`,
    csvDropHint: "Unggah file .csv dengan kolom seperti value, format, name, sku, price",
    colValue: "Kolom Nilai *",
    colFormat: "Kolom Format",
    colName: "Kolom Nama Produk",
    colSku: "Kolom SKU",
    colPrice: "Kolom Harga",
    seqPrefix: "Awalan (Prefix)",
    seqSuffix: "Akhiran (Suffix)",
    seqPadding: "Padding Nol",
    seqStart: "Nomor Awal",
    seqRangeMode: "Mode Rentang",
    seqRangeOptions: [
      { value: "quantity", label: "Jumlah" },
      { value: "end", label: "Nomor Akhir" },
    ],
    seqQuantity: "Jumlah",
    seqEnd: "Nomor Akhir",
    seqIncrement: "Kenaikan",
    outputPreview: "Pratinjau Output",
    generateBtn: "Buat Barcode",
    processingBatch: "Memproses batch...",
    resultsTitle: (n: number) => `Barcode Terbuat (${n})`,
    zipFormatAria: "Format file ZIP",
    zipOptions: [
      { value: "png", label: "PNG dalam ZIP" },
      { value: "svg", label: "SVG dalam ZIP" },
    ],
    downloadZip: (n: number) => `Unduh ZIP (${n})`,
    searchPlaceholder: "Cari nilai, SKU, atau nama produk...",
    searchAria: "Cari hasil massal",
    statusFilterAria: "Filter berdasarkan status validasi",
    allCount: (n: number) => `Semua (${n})`,
    validCount: (n: number) => `Valid (${n})`,
    invalidCount: (n: number) => `Tidak Valid (${n})`,
    validLabel: "Valid",
    invalidLabel: "Tidak Valid",
    editAria: "Ubah nilai barcode",
    save: "Simpan",
    cancel: "Batal",
    editTitle: "Ubah nilai",
    downloadPng: "Unduh PNG",
    removeTitle: "Hapus",
  },
} as const;

type BulkInputMethod = "manual" | "csv" | "sequential";
type StatusFilter = "all" | "valid" | "invalid";

interface BulkGeneratorProps {
  defaultFormat: BarcodeFormatId;
  appearance: BarcodeAppearanceOptions;
  onNotify: (message: string, variant?: "success" | "error" | "info") => void;
}

export function BulkGenerator({ defaultFormat, appearance, onNotify }: BulkGeneratorProps) {
  const { locale } = useI18n();
  const c = copyByLocale[locale];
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
        onNotify(c.notify.loadedCsv(parsed.rows.length, file.name), "info");
      }
    } catch {
      onNotify(c.notify.csvReadFailed, "error");
    }
  };

  const handleGenerate = async () => {
    let items: BulkInputItem[] = [];

    if (method === "manual") {
      items = parseManualLines(manualText, batchFormat);
      if (items.length === 0) {
        onNotify(c.notify.enterManual, "error");
        return;
      }
    } else if (method === "csv") {
      if (!csvData || csvData.rows.length === 0) {
        onNotify(c.notify.uploadCsv, "error");
        return;
      }
      if (csvMapping.value < 0) {
        onNotify(c.notify.mapValueCol, "error");
        return;
      }
      items = buildBulkItemsFromCsv(csvData.rows, csvMapping, batchFormat);
      if (items.length === 0) {
        onNotify(c.notify.noNonEmptyCsv, "error");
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
        c.notify.generated(validCount, invalidCount),
        invalidCount > 0 ? "info" : "success"
      );
    } catch (err) {
      onNotify(err instanceof Error ? err.message : c.notify.bulkFailed, "error");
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
      onNotify(c.notify.selectAtLeastOne, "error");
      return;
    }

    setIsExportingZip(true);
    setProgress({ done: 0, total: targets.length });
    try {
      const blob = await exportBulkZip(
        targets,
        zipFormat,
        2,
        appearance.transparentBg ? BRAND_COLORS.surface : appearance.bgColor,
        (done, total) => setProgress({ done, total })
      );
      downloadBlob(blob, `barcodes-${zipFormat}-${targets.length}.zip`);
      onNotify(c.notify.exportedZip(targets.length, zipFormat.toUpperCase()), "success");
    } catch (err) {
      onNotify(err instanceof Error ? err.message : c.notify.zipFailed, "error");
    } finally {
      setIsExportingZip(false);
      setProgress(null);
    }
  };

  const csvHeaderOptions = useMemo(() => {
    if (!csvData) return [];
    return [
      { value: "-1", label: c.noneSkip },
      ...csvData.headers.map((h, i) => ({ value: String(i), label: h || c.colPrefix(i + 1) })),
    ];
  }, [csvData, c]);

  return (
    <div className={styles.bulkGrid}>
      <div className={styles.panel}>
        <div className={styles.panelHeader}>
          <h2 className={styles.panelTitle}>
            <span className={styles.geometricAccent} aria-hidden="true" />
            {c.bulkInputTitle}
          </h2>
          <SegmentedTabs<BulkInputMethod>
            size="sm"
            ariaLabel={c.methodAria}
            value={method}
            onChange={setMethod}
            options={[
              {
                value: "manual",
                label: (
                  <>
                    <TextQuote size={14} /> {c.methodManual}
                  </>
                ),
              },
              {
                value: "csv",
                label: (
                  <>
                    <FileSpreadsheet size={14} /> {c.methodCsv}
                  </>
                ),
              },
              {
                value: "sequential",
                label: (
                  <>
                    <ListOrdered size={14} /> {c.methodSequential}
                  </>
                ),
              },
            ]}
          />
        </div>

        <div className={styles.controlsGrid2}>
          <CustomSelect
            label={c.defaultFormat}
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
                {c.manualLabel}
              </label>
              <span className={styles.counter}>
                {c.manualLinesCount(manualText.split(/\r?\n/).filter((l) => l.trim()).length)}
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
              title={csvFilename ? c.csvLoadedTitle(csvFilename) : c.csvDropTitle}
              accept=".csv,text/csv"
              hint={
                csvFilename
                  ? c.csvLoadedHint(csvFilename, csvData?.rows.length ?? 0)
                  : c.csvDropHint
              }
              onFiles={handleCsvFile}
            />

            {csvData && csvData.headers.length > 0 && (
              <>
                <div className={styles.controlsGrid3}>
                  <CustomSelect
                    label={c.colValue}
                    layout="stacked"
                    value={String(csvMapping.value)}
                    onChange={(v) => setCsvMapping((m) => ({ ...m, value: Number(v) }))}
                    options={csvHeaderOptions}
                  />
                  <CustomSelect
                    label={c.colFormat}
                    layout="stacked"
                    value={String(csvMapping.format)}
                    onChange={(v) => setCsvMapping((m) => ({ ...m, format: Number(v) }))}
                    options={csvHeaderOptions}
                  />
                  <CustomSelect
                    label={c.colName}
                    layout="stacked"
                    value={String(csvMapping.name)}
                    onChange={(v) => setCsvMapping((m) => ({ ...m, name: Number(v) }))}
                    options={csvHeaderOptions}
                  />
                  <CustomSelect
                    label={c.colSku}
                    layout="stacked"
                    value={String(csvMapping.sku)}
                    onChange={(v) => setCsvMapping((m) => ({ ...m, sku: Number(v) }))}
                    options={csvHeaderOptions}
                  />
                  <CustomSelect
                    label={c.colPrice}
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
                          <th key={i}>{h || c.colShort(i + 1)}</th>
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
                <label className={styles.label} htmlFor="seq-prefix">{c.seqPrefix}</label>
                <input
                  id="seq-prefix"
                  type="text"
                  className={styles.textInput}
                  value={seqConfig.prefix}
                  onChange={(e) => setSeqConfig((s) => ({ ...s, prefix: e.target.value }))}
                />
              </div>
              <div className={styles.field}>
                <label className={styles.label} htmlFor="seq-suffix">{c.seqSuffix}</label>
                <input
                  id="seq-suffix"
                  type="text"
                  className={styles.textInput}
                  value={seqConfig.suffix}
                  onChange={(e) => setSeqConfig((s) => ({ ...s, suffix: e.target.value }))}
                />
              </div>
              <div className={styles.field}>
                <label className={styles.label} htmlFor="seq-padding">{c.seqPadding}</label>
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
                <label className={styles.label} htmlFor="seq-start">{c.seqStart}</label>
                <NumberInput
                  id="seq-start"
                  className={styles.textInput}
                  min={0}
                  value={seqConfig.start}
                  onChange={(e) => setSeqConfig((s) => ({ ...s, start: Number(e.target.value) || 0 }))}
                />
              </div>
              <CustomSelect
                label={c.seqRangeMode}
                layout="stacked"
                value={seqConfig.mode}
                onChange={(v) => setSeqConfig((s) => ({ ...s, mode: v as "quantity" | "end" }))}
                options={[...c.seqRangeOptions]}
              />
              {seqConfig.mode === "quantity" ? (
                <div className={styles.field}>
                  <label className={styles.label} htmlFor="seq-qty">{c.seqQuantity}</label>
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
                  <label className={styles.label} htmlFor="seq-end">{c.seqEnd}</label>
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
                <label className={styles.label} htmlFor="seq-inc">{c.seqIncrement}</label>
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
                <span>{c.outputPreview}</span>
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
            {c.generateBtn}
          </ActionButton>
        </div>

        {progress && (
          <div className={styles.field} aria-live="polite">
            <div className={styles.sliderHeader}>
              <span>{c.processingBatch}</span>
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
              {c.resultsTitle(results.length)}
            </h2>
            <div className={styles.exportActions}>
              <CustomSelect
                ariaLabel={c.zipFormatAria}
                value={zipFormat}
                onChange={(v) => setZipFormat(v as "png" | "svg")}
                options={[...c.zipOptions]}
              />
              <ActionButton
                variant="primary"
                loading={isExportingZip}
                disabled={validCount === 0}
                onClick={handleDownloadZip}
              >
                <Download size={15} />
                {c.downloadZip(selectedIds.size > 0 ? selectedIds.size : validCount)}
              </ActionButton>
            </div>
          </div>

          <div className={styles.previewToolbar}>
            <div className={styles.inputRow} style={{ flex: "1 1 240px" }}>
              <Search size={16} color="var(--muted)" aria-hidden="true" />
              <input
                type="search"
                className={styles.textInput}
                placeholder={c.searchPlaceholder}
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                aria-label={c.searchAria}
              />
            </div>

            <div className={styles.categoryPills} role="group" aria-label={c.statusFilterAria}>
              <button
                type="button"
                className={`${styles.categoryPill} ${statusFilter === "all" ? styles.categoryPillActive : ""}`}
                onClick={() => setStatusFilter("all")}
              >
                {c.allCount(results.length)}
              </button>
              <button
                type="button"
                className={`${styles.categoryPill} ${statusFilter === "valid" ? styles.categoryPillActive : ""}`}
                onClick={() => setStatusFilter("valid")}
              >
                {c.validCount(validCount)}
              </button>
              <button
                type="button"
                className={`${styles.categoryPill} ${statusFilter === "invalid" ? styles.categoryPillActive : ""}`}
                onClick={() => setStatusFilter("invalid")}
              >
                {c.invalidCount(invalidCount)}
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
                        <CheckCircle2 size={13} /> {c.validLabel}
                      </span>
                    ) : (
                      <span className={styles.statusInvalid} style={{ fontSize: "12px", fontWeight: 600 }}>
                        <AlertCircle size={13} style={{ display: "inline", verticalAlign: "-2px" }} /> {c.invalidLabel}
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
                        aria-label={c.editAria}
                      />
                      <ActionButton size="sm" variant="primary" onClick={() => handleSaveEdit(item)}>
                        {c.save}
                      </ActionButton>
                      <ActionButton size="sm" iconOnly title={c.cancel} onClick={() => setEditingId(null)}>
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
                          title={c.editTitle}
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
                            title={c.downloadPng}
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
                          title={c.removeTitle}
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
