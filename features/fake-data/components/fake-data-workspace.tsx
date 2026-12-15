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
  SlidersHorizontal,
  DatabaseZap,
  Trash2,
} from "lucide-react";
import { ToolHeader } from "@/components/cummon/tool-header";
import { Checkbox } from "@/components/ui/checkbox";
import { ActionButton } from "@/components/ui/action-button";
import { CodePreview } from "@/components/ui/code-preview";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { CustomSelect } from "@/components/ui/custom-select";
import { TextField } from "@/components/ui/text-field";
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

export function FakeDataWorkspace() {
  const { t } = useI18n();
  const copy = t.fakeData.workspace;
  const [fields, setFields] = useState<Field[]>(() => loadPreset("users"));
  const [rows, setRows] = useState("10");
  const [locale, setLocale] = useState<Locale>("en_US");
  const [format, setFormat] = useState<Format>("json");
  const [pretty, setPretty] = useState(true);
  const [delimiter, setDelimiter] = useState<"," | ";">(",");
  const [table, setTable] = useState("users");
  const [safeCsv, setSafeCsv] = useState(true);
  const [started, setStarted] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [draftRows, setDraftRows] = useState(rows);
  const [draftLocale, setDraftLocale] = useState<Locale>(locale);
  const [draftFormat, setDraftFormat] = useState<Format>(format);
  const [draftPretty, setDraftPretty] = useState(pretty);
  const [draftDelimiter, setDraftDelimiter] = useState<"," | ";">(delimiter);
  const [draftTable, setDraftTable] = useState(table);
  const [draftSafeCsv, setDraftSafeCsv] = useState(safeCsv);
  const [generation, setGeneration] = useState(0);

  function openSettingsModal() {
    setDraftRows(rows);
    setDraftLocale(locale);
    setDraftFormat(format);
    setDraftPretty(pretty);
    setDraftDelimiter(delimiter);
    setDraftTable(table);
    setDraftSafeCsv(safeCsv);
    setSettingsOpen(true);
  }

  const hasSettingsChanges =
    draftRows !== rows ||
    draftLocale !== locale ||
    draftFormat !== format ||
    draftPretty !== pretty ||
    draftDelimiter !== delimiter ||
    draftTable !== table ||
    draftSafeCsv !== safeCsv;

  function applySettingsModal() {
    setError("");
    setRows(draftRows);
    setLocale(draftLocale);
    setFormat(draftFormat);
    setPretty(draftPretty);
    setDelimiter(draftDelimiter);
    setTable(draftTable);
    setSafeCsv(draftSafeCsv);
    setSettingsOpen(false);
  }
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
          setError(cause instanceof Error ? cause.message : copy.generateFailed);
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
  const templateOptions = [
    ...(activePreset ? [] : [{ value: "custom", label: "Custom", disabled: true }]),
    ...(Object.keys(presetLabels) as Preset[]).map((preset) => ({
      value: preset,
      label: presetLabels[preset],
    })),
  ];
  return (
    <div className={`workspace-page page-width ${styles.scope}`}>
      <ToolHeader
        toolSlug="fake-data-generator"
        title={copy.title}
        icon={<Dices size={24} />}
      />
      <div className={styles.topBar}>
        <div className={styles.topBarLeft}>
          <ActionButton
            variant="primary"
            onClick={() => {
              setError("");
              setStarted(true);
              setGeneration((value) => value + 1);
            }}
          >
            <DatabaseZap size={15} />
            {busy ? copy.generating : copy.generateData}
          </ActionButton>
          <ActionButton variant="secondary" onClick={openSettingsModal}>
            <SlidersHorizontal size={15} />
            {copy.outputFormat}: {format.toUpperCase()} · {rows} · {locale}
          </ActionButton>
        </div>
        <CustomSelect
          layout="side"
          label={copy.startTemplate}
          value={activePreset ?? "custom"}
          onChange={(value) => {
            if (value === "custom") return;
            const preset = value as Preset;
            setFields(loadPreset(preset));
            setTable(preset);
            setError("");
            showNotice(copy.templateLoaded.replace("{label}", presetLabels[preset]));
          }}
          options={templateOptions}
        />
      </div>
      <div className={styles.layout}>
        <section className={styles.builder} aria-label={copy.builderAria}>
          <div className={styles.panelHeading}>
            <div>
              <span className={styles.eyebrow}>{copy.stepDefine}</span>
              <h2>
                {copy.schemaBuilder}{" "}
                <span>{copy.fieldsCount.replace("{n}", String(fields.length))}</span>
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
                  <TextField
                    mono
                    hideLabel
                    label={copy.fieldName}
                    fieldClassName={styles.nameField}
                    value={entry.name}
                    maxLength={80}
                    onChange={(event) => patch(entry.id, { name: event.target.value })}
                    placeholder={copy.fieldPlaceholder}
                    spellCheck={false}
                  />
                  <div className={styles.rowActions}>
                    <ActionButton
                      size="sm"
                      variant="ghost"
                      iconOnly
                      title={copy.moveUp.replace(
                        "{name}",
                        entry.name || copy.fieldFallback
                      )}
                      disabled={index === 0}
                      onClick={() => move(index, -1)}
                    >
                      <ArrowUp size={14} />
                    </ActionButton>
                    <ActionButton
                      size="sm"
                      variant="ghost"
                      iconOnly
                      title={copy.moveDown.replace(
                        "{name}",
                        entry.name || copy.fieldFallback
                      )}
                      disabled={index === fields.length - 1}
                      onClick={() => move(index, 1)}
                    >
                      <ArrowDown size={14} />
                    </ActionButton>
                    <ActionButton
                      size="sm"
                      variant="danger"
                      iconOnly
                      title={copy.removeField.replace(
                        "{name}",
                        entry.name || copy.fieldFallback
                      )}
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
                  <TextField
                    mono
                    type="number"
                    label={copy.nullPct}
                    fieldClassName={styles.nullField}
                    min={0}
                    max={100}
                    step={1}
                    value={Number.isNaN(entry.nullPercent) ? "" : entry.nullPercent}
                    onChange={(event) =>
                      patch(entry.id, { nullPercent: event.target.valueAsNumber })
                    }
                  />
                </div>
                {entry.type === "number" && (
                  <div className={styles.range}>
                    <TextField
                      mono
                      type="number"
                      label={copy.min}
                      min={-1e9}
                      max={1e9}
                      step={1}
                      value={Number.isNaN(entry.min) ? "" : entry.min}
                      onChange={(event) =>
                        patch(entry.id, { min: event.target.valueAsNumber })
                      }
                    />
                    <TextField
                      mono
                      type="number"
                      label={copy.max}
                      min={-1e9}
                      max={1e9}
                      step={1}
                      value={Number.isNaN(entry.max) ? "" : entry.max}
                      onChange={(event) =>
                        patch(entry.id, { max: event.target.valueAsNumber })
                      }
                    />
                  </div>
                )}
              </div>
            ))}
            {!fields.length && <p className={styles.hint}>{copy.emptyHint}</p>}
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
          <CodePreview
            id="mock-output"
            ariaLabel={copy.generatedCodeLabel}
            language={format}
            value={busy ? "" : result.output}
            placeholder={busy ? copy.loadingPlaceholder : copy.emptyPlaceholder}
          />
          <div className={styles.previewMeta}>
            <span>
              {busy
                ? copy.updatingPreview
                : current && generated
                  ? copy.rowsFieldsMeta
                      .replace("{r}", generated.rows.length.toLocaleString())
                      .replace("{f}", String(fields.length))
                  : copy.readyHint}
            </span>
            <span>{copy.inBrowser}</span>
          </div>
          {(error || result.error) && (
            <p className={styles.error} role="alert">
              {error || result.error}
            </p>
          )}
          {format === "sql" && <p className={styles.hint}>{copy.sqlHint}</p>}
          {format === "csv" && <p className={styles.hint}>{copy.csvHint}</p>}
          <p className={styles.hint}>{copy.disclaimerHint}</p>
        </section>
      </div>
      <ConfirmDialog
        open={settingsOpen}
        onClose={() => setSettingsOpen(false)}
        onConfirm={applySettingsModal}
        tone="primary"
        eyebrow={copy.stepSettings}
        title={copy.outputFormat}
        confirmLabel={copy.apply}
        confirmIcon={null}
        confirmDisabled={!hasSettingsChanges}
        maxWidth={520}
      >
        <div className={styles.modalConfig}>
          <div className={styles.configGrid}>
            <TextField
              mono
              type="number"
              label={copy.rowsLabel}
              min={1}
              max={1000}
              step={1}
              value={draftRows}
              onChange={(event) => setDraftRows(event.target.value)}
            />
            <CustomSelect
              label={copy.localeLabel}
              layout="stacked"
              value={draftLocale}
              onChange={(value) => setDraftLocale(value as Locale)}
              options={[
                { value: "en_US", label: "English (en_US)" },
                { value: "id_ID", label: "Indonesia (id_ID)" },
                { value: "ja", label: "Japanese (ja)" },
              ]}
            />
            <CustomSelect
              label={copy.outputFormat}
              layout="stacked"
              value={draftFormat}
              onChange={(value) => setDraftFormat(value as Format)}
              options={[
                { value: "json", label: "JSON" },
                { value: "csv", label: "CSV" },
                { value: "sql", label: "SQL INSERT" },
                { value: "ts", label: "TypeScript" },
              ]}
            />
            {(draftFormat === "json" || draftFormat === "ts") && (
              <label className={styles.checkbox}>
                <Checkbox
                  checked={draftPretty}
                  onChange={(event) => setDraftPretty(event.target.checked)}
                />
                {copy.prettyPrint}
              </label>
            )}
            {draftFormat === "csv" && (
              <CustomSelect
                label={copy.delimiter}
                layout="stacked"
                value={draftDelimiter}
                onChange={(value) => setDraftDelimiter(value as "," | ";")}
                options={[
                  { value: ",", label: copy.comma },
                  { value: ";", label: copy.semicolon },
                ]}
              />
            )}
            {draftFormat === "sql" && (
              <TextField
                mono
                label={copy.tableName}
                value={draftTable}
                maxLength={63}
                onChange={(event) => setDraftTable(event.target.value)}
                spellCheck={false}
              />
            )}
          </div>
          {draftFormat === "csv" && (
            <label className={styles.checkbox}>
              <Checkbox
                checked={draftSafeCsv}
                onChange={(event) => setDraftSafeCsv(event.target.checked)}
              />
              {copy.protectFormulas}
            </label>
          )}
          <p className={styles.hint}>{copy.settingsHint}</p>
        </div>
      </ConfirmDialog>
      <p className={styles.hint} role="status">
        {notice}
      </p>
    </div>
  );
}
