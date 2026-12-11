"use client";

import { useId, useState, type DragEvent } from "react";
import { Check, Copy, Download } from "lucide-react";
import { ActionButton } from "@/components/ui/action-button";
import { SegmentedTabs, type TabOption } from "@/components/ui/segmented-tabs";
import { useI18n } from "@/lib/i18n/context";
import type { ConfigFormat } from "../lib/config-format";
import styles from "../styles.module.css";

type ConverterEditorProps = {
  label: string;
  format: ConfigFormat;
  formatOptions: readonly TabOption<ConfigFormat>[];
  onFormatChange: (format: ConfigFormat) => void;
  value: string;
  placeholder: string;
  readOnly?: boolean;
  copied: boolean;
  dropHint?: string;
  onChange?: (value: string) => void;
  onDropFile?: (file: File) => void;
  onCopy: () => void;
  onDownload: () => void;
};

export function ConverterEditor({
  label,
  format,
  formatOptions,
  onFormatChange,
  value,
  placeholder,
  readOnly = false,
  copied,
  dropHint,
  onChange,
  onDropFile,
  onCopy,
  onDownload,
}: ConverterEditorProps) {
  const { locale, t } = useI18n();
  const c = t.jsonYamlConverter;
  const isId = locale === "id";
  const id = useId();
  const [dragging, setDragging] = useState(false);

  const lineCount = value ? value.split(/\r\n|\r|\n/).length : 0;

  const handleDragOver = (event: DragEvent<HTMLElement>) => {
    if (readOnly || !onDropFile) return;
    event.preventDefault();
    setDragging(true);
  };

  const handleDragLeave = (event: DragEvent<HTMLElement>) => {
    if (readOnly || !onDropFile) return;
    if (!event.currentTarget.contains(event.relatedTarget as Node | null)) {
      setDragging(false);
    }
  };

  const handleDrop = (event: DragEvent<HTMLElement>) => {
    if (readOnly || !onDropFile) return;
    event.preventDefault();
    setDragging(false);
    const file = event.dataTransfer.files?.[0];
    if (file) onDropFile(file);
  };

  return (
    <section
      className={[styles.editorPanel, dragging && styles.editorPanelDrag]
        .filter(Boolean)
        .join(" ")}
      aria-label={label}
      onDragOver={handleDragOver}
      onDragLeave={handleDragLeave}
      onDrop={handleDrop}
    >
      {dragging && dropHint ? <div className={styles.dropOverlay}>{dropHint}</div> : null}
      <div className={styles.editorHeader}>
        <div className={styles.editorTitleGroup}>
          <label
            htmlFor={id}
            className={[styles.sectionPill, readOnly && styles.sectionPillOutput]
              .filter(Boolean)
              .join(" ")}
          >
            {label}
          </label>
          <SegmentedTabs
            size="xs"
            value={format}
            onChange={onFormatChange}
            options={formatOptions}
            ariaLabel={label}
          />
        </div>
        <div className={styles.editorActions}>
          <ActionButton
            variant="ghost"
            size="sm"
            iconOnly
            disabled={!value}
            success={copied}
            title={
              copied
                ? isId
                  ? `${label} tersalin`
                  : `${label} copied`
                : isId
                  ? `Salin ${label}`
                  : `Copy ${label}`
            }
            onClick={onCopy}
          >
            {copied ? (
              <Check size={15} aria-hidden="true" />
            ) : (
              <Copy size={15} aria-hidden="true" />
            )}
          </ActionButton>
          <ActionButton
            variant="ghost"
            size="sm"
            iconOnly
            disabled={!value}
            title={isId ? `Unduh ${label}` : `Download ${label}`}
            onClick={onDownload}
          >
            <Download size={15} aria-hidden="true" />
          </ActionButton>
        </div>
      </div>
      <textarea
        id={id}
        className={styles.editorInput}
        value={value}
        readOnly={readOnly}
        spellCheck={false}
        maxLength={readOnly ? undefined : 524288}
        placeholder={placeholder}
        onChange={onChange ? (event) => onChange(event.target.value) : undefined}
      />
      <div className={styles.editorFooter}>
        <span>
          {lineCount.toLocaleString()} {c.linesLabel} · {value.length.toLocaleString()}{" "}
          {c.charsLabel}
        </span>
        <span>
          {readOnly
            ? isId
              ? "Hanya baca"
              : "Read-only"
            : isId
              ? "Dapat diedit"
              : "Editable"}
        </span>
      </div>
    </section>
  );
}
