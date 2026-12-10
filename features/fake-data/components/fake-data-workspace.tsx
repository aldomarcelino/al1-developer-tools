"use client";

import { trackToolUsed } from "@/lib/browser/analytics";

import { useEffect, useMemo, useRef, useState } from "react";
import {
  ArrowDown,
  ArrowUp,
  Dices,
  Check,
  Copy,
  Download,
  Plus,
  Sparkles,
  Trash2,
} from "lucide-react";
import { ToolHeader } from "@/components/cummon/tool-header";
import { Checkbox } from "@/components/ui/checkbox";
import { ActionButton } from "@/components/ui/action-button";
import { CustomSelect } from "@/components/ui/custom-select";
import { useNotice } from "@/hooks/use-notice";
import { downloadBlob } from "@/lib/browser/download";
import { useI18n } from "@/lib/i18n/context";
import { generateRows } from "../lib/generate";
import { outputFiles, serializeRows } from "../lib/format";
import {
  field,
  loadPreset,
  maxFields,
  presetLabels,
  type Field,
  type Format,
  type Locale,
  type MockRow,
  type Preset,
} from "../lib/schema";
import { DataTypePicker } from "./data-type-picker";
import styles from "../styles.module.css";

type Generated = { rows: MockRow[]; fields: Field[]; key: string };

const copyByLocale = {
  en: {
    generateFailed: "Could not generate data. Try again.",
    formatFailed: "Could not format this output.",
    fieldMovedUp: "Field moved up.",
    fieldMovedDown: "Field moved down.",
    title: "Fake Data & Mock Generator",
    startTemplate: "Start with a template",
    templateLoaded: (label: string) => `${label} template loaded.`,
    builderAria: "Schema builder and settings",
    stepDefine: "01 / DEFINE YOUR DATA",
    schemaBuilder: "Schema builder",
    fieldsCount: (n: number) => `${n} fields`,
    addField: "Add field",
    fieldName: "Field name",
    fieldPlaceholder: "field_name",
    moveUp: (name: string) => `Move ${name} up`,
    moveDown: (name: string) => `Move ${name} down`,
    removeField: (name: string) => `Remove ${name}`,
    fieldFallback: "field",
    dataType: "Data type",
    nullPct: "Null %",
    min: "Minimum",
    max: "Maximum",
    emptyHint: "Add a field or choose a template to get started.",
    stepSettings: "02 / OUTPUT SETTINGS",
    rowsLabel: "Rows (1–1,000)",
    localeLabel: "Locale",
    outputFormat: "Output format",
    prettyPrint: "Pretty print",
    delimiter: "Delimiter",
    comma: "Comma (,)",
    semicolon: "Semicolon (;)",
    tableName: "Table name",
    protectFormulas: "Protect spreadsheet formulas",
    generating: "Generating…",
    generateData: "Generate Data",
    settingsHint:
      "Up to 40 fields. After the first generation, preview updates as you edit. Some locale fields fall back to English.",
    previewAria: "Live code preview",
    stepMockData: "03 / YOUR MOCK DATA",
    livePreview: "Live preview",
    copied: "Copied!",
    copyClipboard: "Copy to Clipboard",
    outputCopied: "Output copied.",
    clipboardUnavailable: "Clipboard unavailable. Select and copy the preview manually.",
    download: "Download",
    generatedCodeLabel: "Generated code",
    loadingPlaceholder: "Loading locale and generating data…",
    emptyPlaceholder:
      "Define your schema, then generate data.\nYour preview will appear here.",
    updatingPreview: "Updating preview…",
    rowsFieldsMeta: (r: string, f: number) => `${r} rows · ${f} fields`,
    readyHint: "Ready when you are",
    inBrowser: "100% in your browser",
    sqlHint:
      "Standard SQL with double-quoted identifiers and escaped strings. Review compatibility with your database before executing.",
    csvHint:
      "Null becomes an empty cell. Formula protection prefixes risky text with an apostrophe.",
    disclaimerHint:
      "Synthetic data for testing. Generated passwords, payment numbers, and identities are not production credentials. Avatar URLs are exported as text; images are not fetched.",
  },
  id: {
    generateFailed: "Gagal membuat data. Coba lagi.",
    formatFailed: "Gagal memformat hasil output.",
    fieldMovedUp: "Kolom digeser ke atas.",
    fieldMovedDown: "Kolom digeser ke bawah.",
    title: "Generator Data Dummy & Mock",
    startTemplate: "Mulai dari template",
    templateLoaded: (label: string) => `Template ${label} dimuat.`,
    builderAria: "Penyusun skema dan pengaturan",
    stepDefine: "01 / TENTUKAN STRUKTUR DATA",
    schemaBuilder: "Penyusun skema",
    fieldsCount: (n: number) => `${n} kolom`,
    addField: "Tambah kolom",
    fieldName: "Nama kolom",
    fieldPlaceholder: "nama_kolom",
    moveUp: (name: string) => `Geser ${name} ke atas`,
    moveDown: (name: string) => `Geser ${name} ke bawah`,
    removeField: (name: string) => `Hapus ${name}`,
    fieldFallback: "kolom",
    dataType: "Tipe data",
    nullPct: "Null %",
    min: "Minimum",
    max: "Maksimum",
    emptyHint: "Tambahkan kolom atau pilih template untuk memulai.",
    stepSettings: "02 / PENGATURAN OUTPUT",
    rowsLabel: "Jumlah baris (1–1.000)",
    localeLabel: "Lokal data",
    outputFormat: "Format output",
    prettyPrint: "Format rapi (pretty print)",
    delimiter: "Pemisah",
    comma: "Koma (,)",
    semicolon: "Titik koma (;)",
    tableName: "Nama tabel",
    protectFormulas: "Lindungi rumus spreadsheet",
    generating: "Membuat data…",
    generateData: "Buat Data",
    settingsHint:
      "Maksimal 40 kolom. Setelah dibuat pertama kali, pratinjau otomatis diperbarui saat mengedit. Sebagian tipe data lokal tetap memakai bahasa Inggris.",
    previewAria: "Pratinjau kode langsung",
    stepMockData: "03 / DATA MOCK ANDA",
    livePreview: "Pratinjau langsung",
    copied: "Tersalin!",
    copyClipboard: "Salin ke Clipboard",
    outputCopied: "Hasil berhasil disalin.",
    clipboardUnavailable: "Clipboard tidak tersedia. Pilih dan salin pratinjau secara manual.",
    download: "Unduh",
    generatedCodeLabel: "Kode hasil generate",
    loadingPlaceholder: "Memuat lokal dan membuat data…",
    emptyPlaceholder:
      "Tentukan skema data, lalu buat data.\nPratinjau akan muncul di sini.",
    updatingPreview: "Memperbarui pratinjau…",
    rowsFieldsMeta: (r: string, f: number) => `${r} baris · ${f} kolom`,
    readyHint: "Siap digunakan",
    inBrowser: "100% di browser Anda",
    sqlHint:
      "SQL standar dengan identifier kutip ganda dan string ter-escape. Periksa kompatibilitas dengan database Anda sebelum dijalankan.",
    csvHint:
      "Nilai null menjadi sel kosong. Proteksi rumus memberi awalan tanda petik tunggal pada teks berisiko.",
    disclaimerHint:
      "Data sintetis untuk pengujian. Kata sandi, nomor pembayaran, dan identitas yang dihasilkan bukan kredensial asli. URL avatar diekspor sebagai teks tanpa mengunduh gambar.",
  },
} as const;

export function FakeDataWorkspace() {
  const { locale: uiLocale } = useI18n();
  const copy = copyByLocale[uiLocale];
  const [fields, setFields] = useState<Field[]>(() => loadPreset("users"));
  const [rows, setRows] = useState("10");
  const [locale, setLocale] = useState<Locale>("en_US");
  const [format, setFormat] = useState<Format>("json");
  const [pretty, setPretty] = useState(true);
  const [delimiter, setDelimiter] = useState<"," | ";">(",");
  const [table, setTable] = useState("users");
  const [safeCsv, setSafeCsv] = useState(true);
  const [started, setStarted] = useState(false);
  const [generation, setGeneration] = useState(0);
  const [generated, setGenerated] = useState<Generated | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [copied, showCopied] = useNotice("", 2000);
  const [notice, showNotice] = useNotice();
  const sequence = useRef(0);
  const key = JSON.stringify({ fields, rows, locale, generation });
  const current = generated?.key === key;
  useEffect(() => {
    if (!started) return;
    const controller = new AbortController();
    const timer = setTimeout(async () => {
      setLoading(true);
      setError("");
      try {
        const data = await generateRows(fields, Number(rows), locale, controller.signal);
        if (!controller.signal.aborted) {
          setGenerated({ rows: data, fields, key });
          trackToolUsed("fake-data-generator");
        }
      } catch (cause) {
        if (!controller.signal.aborted) {
          setGenerated(null);
          setError(
            cause instanceof Error ? cause.message : copy.generateFailed
          );
        }
      } finally {
        if (!controller.signal.aborted) setLoading(false);
      }
    }, 250);
    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [fields, rows, locale, generation, key, started, copy.generateFailed]);
  const result = useMemo(() => {
    if (!current || !generated) return { output: "", error: "" };
    try {
      return {
        output: serializeRows(generated.rows, generated.fields, {
          format,
          pretty,
          delimiter,
          table,
          safeCsv,
        }),
        error: "",
      };
    } catch (cause) {
      return {
        output: "",
        error: cause instanceof Error ? cause.message : copy.formatFailed,
      };
    }
  }, [generated, current, format, pretty, delimiter, table, safeCsv, copy.formatFailed]);
  function patch(id: string, changes: Partial<Field>) {
    setError("");
    setFields((old) =>
      old.map((entry) => (entry.id === id ? { ...entry, ...changes } : entry))
    );
  }
  function move(index: number, offset: number) {
    setFields((old) => {
      const next = [...old];
      [next[index], next[index + offset]] = [next[index + offset], next[index]];
      return next;
    });
    showNotice(offset < 0 ? copy.fieldMovedUp : copy.fieldMovedDown);
  }
  const busy = started && (!current || loading) && !error;
  const activePreset = (Object.keys(presetLabels) as Preset[]).find(
    (preset) => JSON.stringify(loadPreset(preset)) === JSON.stringify(fields)
  );
  return (
    <div className={`workspace-page page-width ${styles.scope}`}>
      <ToolHeader toolSlug="fake-data-generator" title={copy.title} icon={<Dices size={24} />} />
      <div className={styles.templates}>
        <span>{copy.startTemplate}</span>
        {(Object.keys(presetLabels) as Preset[]).map((preset) => (
          <ActionButton
            key={preset}
            size="sm"
            variant="secondary"
            active={activePreset === preset}
            aria-pressed={activePreset === preset}
            onClick={() => {
              setFields(loadPreset(preset));
              setTable(preset);
              setError("");
              showNotice(copy.templateLoaded(presetLabels[preset]));
            }}
          >
            {activePreset === preset && <Check size={13} aria-hidden="true" />}
            {presetLabels[preset]}
          </ActionButton>
        ))}
      </div>
      <div className={styles.layout}>
        <section className={styles.builder} aria-label={copy.builderAria}>
          <div className={styles.panelHeading}>
            <div>
              <span className={styles.eyebrow}>{copy.stepDefine}</span>
              <h2>
                {copy.schemaBuilder} <span>{copy.fieldsCount(fields.length)}</span>
              </h2>
            </div>
            <ActionButton
              variant="secondary"
              size="sm"
              disabled={fields.length >= maxFields}
              onClick={() => {
                const id = `custom-${++sequence.current}`;
                const names = new Set(fields.map((entry) => entry.name));
                let name = `field_${fields.length + 1}`;
                while (names.has(name)) name += "_";
                setError("");
                setFields((old) => [...old, field(id, name, "fullName")]);
              }}
            >
              <Plus size={14} />
              {copy.addField}
            </ActionButton>
          </div>
          <div className={styles.fields}>
            {fields.map((entry, index) => (
              <div className={styles.field} key={entry.id}>
                <div className={styles.fieldTop}>
                  <span className={styles.index}>
                    {String(index + 1).padStart(2, "0")}
                  </span>
                  <label className={styles.nameLabel}>
                    <span>{copy.fieldName}</span>
                    <input
                      value={entry.name}
                      maxLength={80}
                      onChange={(event) => patch(entry.id, { name: event.target.value })}
                      placeholder={copy.fieldPlaceholder}
                      spellCheck={false}
                    />
                  </label>
                  <div className={styles.rowActions}>
                    <ActionButton
                      size="sm"
                      variant="ghost"
                      iconOnly
                      title={copy.moveUp(entry.name || copy.fieldFallback)}
                      disabled={index === 0}
                      onClick={() => move(index, -1)}
                    >
                      <ArrowUp size={14} />
                    </ActionButton>
                    <ActionButton
                      size="sm"
                      variant="ghost"
                      iconOnly
                      title={copy.moveDown(entry.name || copy.fieldFallback)}
                      disabled={index === fields.length - 1}
                      onClick={() => move(index, 1)}
                    >
                      <ArrowDown size={14} />
                    </ActionButton>
                    <ActionButton
                      size="sm"
                      variant="danger"
                      iconOnly
                      title={copy.removeField(entry.name || copy.fieldFallback)}
                      onClick={() => {
                        setError("");
                        setFields((old) => old.filter((item) => item.id !== entry.id));
                      }}
                    >
                      <Trash2 size={14} />
                    </ActionButton>
                  </div>
                </div>
                <div className={styles.fieldOptions}>
                  <div className={styles.typeLabel}>
                    <span>{copy.dataType}</span>
                    <DataTypePicker
                      value={entry.type}
                      fieldName={entry.name}
                      onChange={(type) => patch(entry.id, { type })}
                    />
                  </div>
                  <label className={styles.nullLabel}>
                    <span>{copy.nullPct}</span>
                    <input
                      type="number"
                      min={0}
                      max={100}
                      step={1}
                      value={Number.isNaN(entry.nullPercent) ? "" : entry.nullPercent}
                      onChange={(event) =>
                        patch(entry.id, { nullPercent: event.target.valueAsNumber })
                      }
                    />
                  </label>
                </div>
                {entry.type === "number" && (
                  <div className={styles.range}>
                    <label>
                      {copy.min}
                      <input
                        type="number"
                        min={-1e9}
                        max={1e9}
                        step={1}
                        value={Number.isNaN(entry.min) ? "" : entry.min}
                        onChange={(event) =>
                          patch(entry.id, { min: event.target.valueAsNumber })
                        }
                      />
                    </label>
                    <label>
                      {copy.max}
                      <input
                        type="number"
                        min={-1e9}
                        max={1e9}
                        step={1}
                        value={Number.isNaN(entry.max) ? "" : entry.max}
                        onChange={(event) =>
                          patch(entry.id, { max: event.target.valueAsNumber })
                        }
                      />
                    </label>
                  </div>
                )}
              </div>
            ))}
            {!fields.length && (
              <p className={styles.hint}>
                {copy.emptyHint}
              </p>
            )}
          </div>
          <div className={styles.config}>
            <span className={styles.eyebrow}>{copy.stepSettings}</span>
            <div className={styles.configGrid}>
              <label>
                {copy.rowsLabel}
                <input
                  type="number"
                  min={1}
                  max={1000}
                  step={1}
                  value={rows}
                  onChange={(event) => {
                    setError("");
                    setRows(event.target.value);
                  }}
                />
              </label>
              <CustomSelect
                label={copy.localeLabel}
                layout="stacked"
                value={locale}
                onChange={(value) => {
                  setError("");
                  setLocale(value as Locale);
                }}
                options={[
                  { value: "en_US", label: "English (en_US)" },
                  { value: "id_ID", label: "Indonesia (id_ID)" },
                  { value: "ja", label: "Japanese (ja)" },
                ]}
              />
              <CustomSelect
                label={copy.outputFormat}
                layout="stacked"
                value={format}
                onChange={(value) => setFormat(value as Format)}
                options={[
                  { value: "json", label: "JSON" },
                  { value: "csv", label: "CSV" },
                  { value: "sql", label: "SQL INSERT" },
                  { value: "ts", label: "TypeScript" },
                ]}
              />
              {(format === "json" || format === "ts") && (
                <label className={styles.checkbox}>
                  <Checkbox
                    checked={pretty}
                    onChange={(event) => setPretty(event.target.checked)}
                  />
                  {copy.prettyPrint}
                </label>
              )}
              {format === "csv" && (
                <CustomSelect
                  label={copy.delimiter}
                  layout="stacked"
                  value={delimiter}
                  onChange={(value) => setDelimiter(value as "," | ";")}
                  options={[
                    { value: ",", label: copy.comma },
                    { value: ";", label: copy.semicolon },
                  ]}
                />
              )}
              {format === "sql" && (
                <label>
                  {copy.tableName}
                  <input
                    value={table}
                    maxLength={63}
                    onChange={(event) => setTable(event.target.value)}
                    spellCheck={false}
                  />
                </label>
              )}
            </div>
            {format === "csv" && (
              <label className={styles.checkbox}>
                <Checkbox
                  checked={safeCsv}
                  onChange={(event) => setSafeCsv(event.target.checked)}
                />
                {copy.protectFormulas}
              </label>
            )}
            <ActionButton
              variant="primary"
              onClick={() => {
                setError("");
                setStarted(true);
                setGeneration((value) => value + 1);
              }}
            >
              <Sparkles size={15} />
              {busy ? copy.generating : copy.generateData}
            </ActionButton>
            <p className={styles.hint}>
              {copy.settingsHint}
            </p>
          </div>
        </section>
        <section
          className={styles.preview}
          aria-label={copy.previewAria}
          aria-busy={busy}
        >
          <div className={styles.previewHeading}>
            <div>
              <span className={styles.eyebrow}>{copy.stepMockData}</span>
              <h2>
                {copy.livePreview}{" "}
                <span className={styles.formatBadge}>{format.toUpperCase()}</span>
              </h2>
            </div>
            <div className={styles.previewActions}>
              <ActionButton
                variant="ghost"
                size="sm"
                iconOnly
                title={copied ? copy.copied : copy.copyClipboard}
                success={Boolean(copied)}
                disabled={!result.output || busy}
                onClick={async () => {
                  try {
                    await navigator.clipboard.writeText(result.output);
                    showCopied("copied");
                    showNotice(copy.outputCopied);
                  } catch {
                    showNotice(copy.clipboardUnavailable);
                  }
                }}
              >
                {copied ? <Check size={16} /> : <Copy size={16} />}
              </ActionButton>
              <ActionButton
                variant="secondary"
                size="sm"
                disabled={!result.output || busy}
                onClick={() => {
                  const file = outputFiles[format];
                  downloadBlob(
                    new Blob([result.output], { type: `${file.mime};charset=utf-8` }),
                    `mock-data.${file.extension}`
                  );
                }}
              >
                <Download size={14} />
                {copy.download}
              </ActionButton>
            </div>
          </div>
          <label className="sr-only" htmlFor="mock-output">
            {copy.generatedCodeLabel}
          </label>
          <textarea
            id="mock-output"
            value={busy ? "" : result.output}
            readOnly
            spellCheck={false}
            placeholder={
              busy ? copy.loadingPlaceholder : copy.emptyPlaceholder
            }
          />
          <div className={styles.previewMeta}>
            <span>
              {busy
                ? copy.updatingPreview
                : current && generated
                  ? copy.rowsFieldsMeta(generated.rows.length.toLocaleString(), fields.length)
                  : copy.readyHint}
            </span>
            <span>{copy.inBrowser}</span>
          </div>
          {(error || result.error) && (
            <p className={styles.error} role="alert">
              {error || result.error}
            </p>
          )}
          {format === "sql" && (
            <p className={styles.hint}>
              {copy.sqlHint}
            </p>
          )}
          {format === "csv" && (
            <p className={styles.hint}>
              {copy.csvHint}
            </p>
          )}
          <p className={styles.hint}>
            {copy.disclaimerHint}
          </p>
        </section>
      </div>
      <p className={styles.hint} role="status">
        {notice}
      </p>
    </div>
  );
}
