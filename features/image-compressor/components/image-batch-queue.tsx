"use client";
/* eslint-disable @next/next/no-img-element -- Local image previews. */
import { useState } from "react";
import {
  ArrowRight,
  ChevronDown,
  Download,
  Images,
  LoaderCircle,
  Plus,
  RotateCcw,
  Trash2,
} from "lucide-react";
import { InlineTitleInput } from "@/components/ui/inline-title-input";
import { RenameIcon } from "./rename-icon";
import { ActionButton } from "@/components/ui/action-button";
import { Checkbox } from "@/components/ui/checkbox";
import { TextField } from "@/components/ui/text-field";
import { formatBytes } from "@/lib/format/file-size";
import { downloadBlob } from "@/lib/browser/download";
import { useI18n } from "@/lib/i18n/context";
import type { BatchItem, BatchStatus } from "../hooks/use-image-batch";
import {
  defaultCompressedRename,
  type RenameOptions,
  type ResolvedCompressedName,
} from "../lib/batch";
import type { ImageSource, ImageResult } from "../lib/process-image";

type Props = {
  items: BatchItem[];
  sources: Record<string, ImageSource>;
  results: Record<string, ImageResult>;
  statuses: Record<string, BatchStatus>;
  errors: Record<string, string>;
  selectedId?: string;
  busy: boolean;
  zipping: boolean;
  renameOptions: RenameOptions;
  resolvedNames: Record<string, ResolvedCompressedName>;
  hasNameError: boolean;
  onRenameOptionsChange: (next: RenameOptions) => void;
  onRenameOverride: (id: string, value: string | null) => void;
  onResetRename: () => void;
  onSelect: (id: string) => void;
  onAdd: () => void;
  onRemove: (id: string) => void;
  onClear: () => void;
  onRetry: () => void;
  onDownloadAll: () => void;
};
export function ImageBatchQueue(props: Props) {
  const { locale, t } = useI18n();
  const c = t.imageCompressor.batchQueue;
  const {
    items,
    sources,
    results,
    statuses,
    errors,
    selectedId,
    busy,
    renameOptions,
    resolvedNames,
    hasNameError,
  } = props;
  const [editing, setEditing] = useState<{ id: string; previous: string | null } | null>(
    null
  );
  const ready = Object.keys(results).length;
  const failed = Object.keys(errors).length;
  const hasCustomRename =
    renameOptions.prefix !== defaultCompressedRename.prefix ||
    renameOptions.suffix !== defaultCompressedRename.suffix ||
    renameOptions.find !== defaultCompressedRename.find ||
    renameOptions.replacement !== defaultCompressedRename.replacement ||
    renameOptions.numbered !== defaultCompressedRename.numbered ||
    Object.values(resolvedNames).some((entry) => entry.overridden);
  const originalSize = items.reduce(
    (sum, item) => sum + (results[item.id] ? item.file.size : 0),
    0
  );
  const outputSize = Object.values(results).reduce(
    (sum, result) => sum + result.blob.size,
    0
  );
  const formatPercent = new Intl.NumberFormat(locale, {
    style: "percent",
    maximumFractionDigits: 1,
  });
  const sizeChange = (before: number, after: number) => {
    if (before === after || before === 0) return null;
    const smaller = after < before;
    const percent = Math.abs(after - before) / before;
    return {
      smaller,
      label: (smaller ? c.smaller : c.larger).replace(
        "{percent}",
        percent < 0.001
          ? `<${formatPercent.format(0.001)}`
          : formatPercent.format(percent)
      ),
    };
  };
  const batchChange = sizeChange(originalSize, outputSize);
  const renameFields = [
    { key: "find", label: c.renameFind, placeholder: "IMG_" },
    { key: "replacement", label: c.renameReplace, placeholder: "photo-" },
    { key: "prefix", label: c.renamePrefix, placeholder: "web-" },
    { key: "suffix", label: c.renameSuffix, placeholder: "-compressed" },
  ] as const;

  const getNameErrorText = (code: string) =>
    code === "duplicate" ? c.renameDuplicate : c.renameInvalid;

  return (
    <section className="compressor-batch" aria-label={c.queueAria}>
      <div className="compressor-batch-heading">
        <div>
          <h2>
            <Images size={17} /> {items.length}{" "}
            {items.length === 1 ? c.imageSingular : c.imagePlural}
          </h2>
          <p role="status">
            {busy
              ? c.processing
                  .replace("{done}", String(ready + failed))
                  .replace("{total}", String(items.length))
              : failed > 0
                ? c.readyCountWithFailed
                    .replace("{ready}", String(ready))
                    .replace("{failed}", String(failed))
                : c.readyCount.replace("{ready}", String(ready))}{" "}
            · {c.settingsApplyAll}
          </p>
        </div>
        <div className="compressor-batch-actions">
          <ActionButton size="sm" onClick={props.onAdd}>
            <Plus /> {c.addImages}
          </ActionButton>
          {failed > 0 && !busy ? (
            <ActionButton size="sm" onClick={props.onRetry}>
              <RotateCcw /> {c.retry}
            </ActionButton>
          ) : null}
          <ActionButton
            size="sm"
            variant="danger"
            iconOnly
            title={c.clearTitle}
            onClick={props.onClear}
          >
            <Trash2 />
          </ActionButton>
          <ActionButton
            size="sm"
            variant="primary"
            disabled={busy || !ready || props.zipping || hasNameError}
            onClick={props.onDownloadAll}
          >
            {props.zipping ? <LoaderCircle className="counter-spinner" /> : <Download />}{" "}
            {props.zipping ? c.creatingZip : c.downloadAllZip}
          </ActionButton>
        </div>
      </div>

      {/* Bulk output file rename rules scoped to this batch */}
      <details className="compressor-rename-details">
        <summary className="compressor-rename-summary">
          <RenameIcon size={16} />
          <span>{c.renameTitle}</span>
          {hasCustomRename && (
            <span className="compressor-rename-badge">{c.renameCustomBadge}</span>
          )}
          <ChevronDown
            size={14}
            className="compressor-rename-chevron"
            aria-hidden="true"
          />
        </summary>
        <div className="compressor-rename-body">
          <div className="compressor-rename-grid">
            {renameFields.map(({ key, label, placeholder }) => (
              <TextField
                key={key}
                variant="basic"
                mono
                label={label}
                value={renameOptions[key]}
                placeholder={placeholder}
                maxLength={120}
                onChange={(event) =>
                  props.onRenameOptionsChange({
                    ...renameOptions,
                    [key]: event.target.value,
                  })
                }
              />
            ))}
          </div>
          <div className="compressor-rename-footer">
            <label className="compressor-rename-check">
              <Checkbox
                checked={renameOptions.numbered}
                onChange={(event) =>
                  props.onRenameOptionsChange({
                    ...renameOptions,
                    numbered: event.target.checked,
                  })
                }
              />
              <span>{c.renameNumbered}</span>
            </label>
            <span className="compressor-rename-hint">{c.renameHint}</span>
            {hasCustomRename && (
              <ActionButton size="sm" variant="ghost" onClick={props.onResetRename}>
                <RotateCcw size={13} aria-hidden="true" />
                {c.renameReset}
              </ActionButton>
            )}
          </div>
        </div>
      </details>

      {busy && (
        <progress
          className="compressor-batch-progress"
          max={items.length}
          value={ready + failed}
          aria-label={c.processedAria}
        />
      )}
      <div className="compressor-batch-list">
        {items.map((item) => {
          const source = sources[item.id],
            result = results[item.id];
          const resolved = resolvedNames[item.id];
          const outputName = resolved?.name ?? result?.name ?? item.file.name;
          const outputExtMatch = (outputName || result?.name || "").match(
            /\.([a-z0-9]+)$/i
          );
          const outputExt = outputExtMatch ? `.${outputExtMatch[1]}` : "";
          const outputStem = outputExt
            ? outputName.slice(0, -outputExt.length)
            : outputName;
          const status = statuses[item.id] ?? "queued";
          const selected = selectedId === item.id;
          const isEditing = editing?.id === item.id;
          const change = result ? sizeChange(item.file.size, result.blob.size) : null;
          return (
            <div
              key={item.id}
              className={`compressor-batch-row ${selectedId === item.id ? "is-selected" : ""}`}
            >
              {isEditing ? (
                <div className="compressor-batch-select compressor-batch-edit-wrap">
                  {source ? (
                    <img src={source.url} alt="" />
                  ) : (
                    <span className="compressor-batch-placeholder">
                      <Images size={18} />
                    </span>
                  )}
                  <div className="compressor-batch-name">
                    <div className="compressor-batch-rename-row">
                      <InlineTitleInput
                        size="sm"
                        mono
                        aria-invalid={Boolean(resolved?.error)}
                        onFocus={(event) => event.currentTarget.select()}
                        aria-label={c.renameInputAria.replace("{name}", item.file.name)}
                        value={outputStem}
                        maxLength={200}
                        autoFocus
                        onChange={(event) =>
                          props.onRenameOverride(item.id, event.target.value)
                        }
                        onKeyDown={(event) => {
                          if (event.nativeEvent.isComposing) return;
                          if (event.key === "Escape") {
                            event.preventDefault();
                            props.onRenameOverride(item.id, editing.previous);
                            setEditing(null);
                          } else if (event.key === "Enter" && !resolved?.error) {
                            event.preventDefault();
                            setEditing(null);
                          }
                        }}
                      />
                      {outputExt && (
                        <span className="compressor-batch-ext">{outputExt}</span>
                      )}
                      {resolved?.overridden && (
                        <ActionButton
                          size="sm"
                          variant="ghost"
                          iconOnly
                          title={c.renameResetSingle}
                          onClick={() => {
                            props.onRenameOverride(item.id, null);
                            setEditing(null);
                          }}
                        >
                          <RotateCcw size={13} aria-hidden="true" />
                        </ActionButton>
                      )}
                    </div>
                    {resolved?.error && (
                      <span className="compressor-batch-name-error">
                        {getNameErrorText(resolved.error)}
                      </span>
                    )}
                  </div>
                </div>
              ) : (
                <button
                  type="button"
                  className="compressor-batch-select"
                  disabled={!source}
                  aria-pressed={selectedId === item.id}
                  onClick={() => props.onSelect(item.id)}
                >
                  {source ? (
                    <img src={source.url} alt="" />
                  ) : (
                    <span className="compressor-batch-placeholder">
                      <Images size={18} />
                    </span>
                  )}
                  <span className="compressor-batch-name">
                    <strong title={item.file.name}>{item.file.name}</strong>
                    <span
                      className={
                        resolved?.error ? "compressor-batch-name-error" : undefined
                      }
                      title={outputName}
                    >
                      {resolved?.error
                        ? getNameErrorText(resolved.error)
                        : `→ ${outputName}`}
                    </span>
                    <span>
                      {formatBytes(item.file.size)}
                      {result
                        ? ` → ${formatBytes(result.blob.size)} · ${result.format.split("/")[1].toUpperCase()}`
                        : ""}
                    </span>
                  </span>
                  {selected && (
                    <span className="compressor-batch-selected">{c.selected}</span>
                  )}
                </button>
              )}
              <span
                className={`compressor-batch-status is-${status}`}
                data-change={change ? (change.smaller ? "smaller" : "larger") : undefined}
              >
                {status === "processing" ? (
                  <LoaderCircle size={13} className="counter-spinner" />
                ) : null}
                {status === "error"
                  ? errors[item.id]
                  : status === "ready"
                    ? (change?.label ?? c.statusReady)
                    : status === "processing"
                      ? c.statusProcessing
                      : c.statusQueued}
              </span>
              <div className="compressor-batch-actions">
                <ActionButton
                  size="sm"
                  variant="ghost"
                  iconOnly
                  title={c.renameSingleTitle.replace("{name}", item.file.name)}
                  onClick={() =>
                    setEditing(
                      isEditing
                        ? null
                        : {
                            id: item.id,
                            previous: resolved?.overridden ? outputStem : null,
                          }
                    )
                  }
                >
                  <RenameIcon />
                </ActionButton>
                <ActionButton
                  size="sm"
                  variant="ghost"
                  iconOnly
                  title={c.downloadTitle.replace("{name}", outputName)}
                  disabled={!result || Boolean(resolved?.error)}
                  onClick={() => result && downloadBlob(result.blob, outputName)}
                >
                  <Download />
                </ActionButton>
                <ActionButton
                  size="sm"
                  variant="danger"
                  iconOnly
                  title={c.removeTitle.replace("{name}", item.file.name)}
                  onClick={() => props.onRemove(item.id)}
                >
                  <Trash2 />
                </ActionButton>
              </div>
            </div>
          );
        })}
      </div>
      {ready > 0 && (
        <div className="compressor-batch-summary">
          <span>{c.totalSize}</span>
          <strong>
            {formatBytes(originalSize)} <ArrowRight size={13} aria-hidden="true" />{" "}
            {formatBytes(outputSize)}
          </strong>
          {batchChange && (
            <span
              className="compressor-batch-status"
              data-change={batchChange.smaller ? "smaller" : "larger"}
            >
              {batchChange.label}
            </span>
          )}
        </div>
      )}
    </section>
  );
}
