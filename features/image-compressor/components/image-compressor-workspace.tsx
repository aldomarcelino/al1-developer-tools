"use client";

import { useShortcutModifier } from "@/hooks/use-shortcut-modifier";
import { formatMessage } from "@/lib/i18n/format-message";
import { useToolFile } from "@/hooks/use-tool-file";

import styles from "../styles.module.css";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { ImageIcon, Upload, Images, FolderOpen } from "lucide-react";

import { downloadBlob } from "@/lib/browser/download";
import { DropArea } from "@/components/ui/drop-area";
import { ActionButton } from "@/components/ui/action-button";
import { Alert } from "@/components/ui/alert";
import { Snackbar } from "@/components/ui/snackbar";
import { ToolHeader } from "@/components/cummon/tool-header";
import { useSnackbar } from "@/hooks/use-snackbar";

import { useImageBatch, type BatchItem } from "../hooks/use-image-batch";
import { ImageBatchQueue } from "./image-batch-queue";
import { createSampleImage } from "../lib/sample-image";
import { createZip } from "@/lib/browser/zip";
import {
  defaultCompressedRename,
  defaultFormatForFilename,
  resolveCompressedNames,
  type ExportSettings,
  type RenameOptions,
} from "../lib/batch";
import type { ImageFormat } from "../lib/image-tools";
import { ImageExportSettings } from "./image-export-settings";
import { ImageComparison } from "./image-comparison";

import { useI18n } from "@/lib/i18n/context";

export function ImageCompressorWorkspace() {
  const { t } = useI18n();
  const c = t.imageCompressor.workspace;
  const modifier = useShortcutModifier();
  const [settings, setSettings] = useState<ExportSettings>({
    format: "image/webp",
    quality: 80,
    scaleMode: "100",
    width: "",
    height: "",
    lockAspectRatio: true,
  });
  const [renameOptions, setRenameOptions] = useState<RenameOptions>(
    defaultCompressedRename
  );
  const [nameOverrides, setNameOverrides] = useState<Record<string, string>>({});
  const [selectedId, setSelectedId] = useState<string>();
  const [formatOverrides, setFormatOverrides] = useState<Record<string, ImageFormat>>({});
  const [nonGifFormat, setNonGifFormat] = useState<ImageFormat>("image/webp");
  const [gifFormat, setGifFormat] = useState<ImageFormat>("image/gif");
  const [zipping, setZipping] = useState(false);
  const { snackbar, showSnackbar, dismissSnackbar } = useSnackbar();

  const fileInputRef = useRef<HTMLInputElement>(null);

  const getItemFormat = useCallback(
    (item: BatchItem): ImageFormat => {
      if (formatOverrides[item.id]) {
        return formatOverrides[item.id];
      }
      const isGif =
        defaultFormatForFilename(item.file.name, item.file.type) === "image/gif";
      return isGif ? gifFormat : nonGifFormat;
    },
    [formatOverrides, gifFormat, nonGifFormat]
  );

  const batch = useImageBatch(settings, getItemFormat);
  const { addFiles } = batch;

  const resolvedNames = useMemo(
    () =>
      resolveCompressedNames(
        batch.items.map((item) => ({
          id: item.id,
          originalName: item.file.name,
          format: batch.results[item.id]?.format ?? getItemFormat(item),
        })),
        renameOptions,
        nameOverrides
      ),
    [batch.items, batch.results, getItemFormat, renameOptions, nameOverrides]
  );

  const activeItem =
    batch.items.find((item) => item.id === selectedId && batch.sources[item.id]) ??
    batch.items.find((item) => batch.sources[item.id]);
  const source = activeItem ? batch.sources[activeItem.id] : undefined;
  const result = activeItem ? batch.results[activeItem.id] : undefined;
  const activeResolvedName = activeItem ? resolvedNames[activeItem.id] : undefined;
  const busy = activeItem
    ? batch.statuses[activeItem.id] === "processing" ||
      batch.statuses[activeItem.id] === "queued"
    : batch.busy;
  const error = activeItem ? batch.errors[activeItem.id] || "" : "";

  // The format displayed for the current/active image
  const activeFormat = activeItem ? getItemFormat(activeItem) : "image/webp";

  const handleSettingsChange = (patch: Partial<ExportSettings>) => {
    if (patch.format && activeItem) {
      const isGif =
        defaultFormatForFilename(activeItem.file.name, activeItem.file.type) ===
        "image/gif";
      if (isGif) {
        setGifFormat(patch.format);
      } else {
        setNonGifFormat(patch.format);
      }
      setFormatOverrides((prev) => ({
        ...prev,
        [activeItem.id]: patch.format!,
      }));
    }
    setSettings((previous) => ({ ...previous, ...patch }));
  };

  const handleRemove = (id: string) => {
    setFormatOverrides((prev) => {
      const copy = { ...prev };
      delete copy[id];
      return copy;
    });
    setNameOverrides((prev) => {
      const copy = { ...prev };
      delete copy[id];
      return copy;
    });
    batch.remove(id);
  };

  const handleClear = () => {
    setFormatOverrides({});
    setNameOverrides({});
    setRenameOptions(defaultCompressedRename);
    setGifFormat("image/gif");
    setNonGifFormat("image/webp");
    batch.clear();
  };

  const handleRenameOverride = (id: string, value: string | null) => {
    setNameOverrides((prev) => {
      const next = { ...prev };
      if (value === null) delete next[id];
      else next[id] = value;
      return next;
    });
  };

  const handleResetRename = () => {
    setRenameOptions(defaultCompressedRename);
    setNameOverrides({});
  };

  const hasReadyNameError = batch.items.some(
    (item) => batch.results[item.id] && Boolean(resolvedNames[item.id]?.error)
  );

  const downloadAll = async () => {
    if (hasReadyNameError) {
      showSnackbar(c.fixNamesError, "error");
      return;
    }
    setZipping(true);
    try {
      const readyEntries = Object.entries(batch.results);
      const files = [];
      for (const [id, output] of readyEntries)
        files.push({
          name: resolvedNames[id]?.name || output.name,
          bytes: new Uint8Array(await output.blob.arrayBuffer()),
        });
      const archive = createZip(files);
      downloadBlob(
        new Blob([archive], { type: "application/zip" }),
        "ramupod-images.zip"
      );
      showSnackbar(
        c.downloadedZip.replace("{count}", String(readyEntries.length)),
        "success"
      );
    } catch (error) {
      showSnackbar(error instanceof Error ? error.message : c.zipError, "error");
    } finally {
      setZipping(false);
    }
  };

  useEffect(() => {
    const handlePaste = (event: ClipboardEvent) => {
      const files = Array.from(event.clipboardData?.files ?? []).filter((file) =>
        file.type.startsWith("image/")
      );
      if (files.length) {
        event.preventDefault();
        addFiles(files);
      }
    };
    window.addEventListener("paste", handlePaste);
    return () => window.removeEventListener("paste", handlePaste);
  }, [addFiles]);

  useToolFile("image-compressor", (source) => addFiles([source]));

  return (
    <div
      className={`workspace-page page-width utility-tool ${styles.scope}`}
      onDragOver={(e) => {
        if (batch.items.length) e.preventDefault();
      }}
      onDrop={(e) => {
        if (batch.items.length) {
          e.preventDefault();
          addFiles(Array.from(e.dataTransfer.files));
        }
      }}
    >
      <ToolHeader
        toolSlug="image-compressor"
        title={c.title}
        icon={<ImageIcon size={24} />}
      />

      {batch.items.length > 0 ? (
        <ImageBatchQueue
          items={batch.items}
          sources={batch.sources}
          results={batch.results}
          statuses={batch.statuses}
          errors={batch.errors}
          selectedId={activeItem?.id}
          busy={batch.busy}
          zipping={zipping}
          renameOptions={renameOptions}
          resolvedNames={resolvedNames}
          hasNameError={hasReadyNameError}
          onRenameOptionsChange={setRenameOptions}
          onRenameOverride={handleRenameOverride}
          onResetRename={handleResetRename}
          onSelect={setSelectedId}
          onAdd={() => fileInputRef.current?.click()}
          onRemove={handleRemove}
          onClear={handleClear}
          onRetry={batch.retry}
          onDownloadAll={() => void downloadAll()}
        />
      ) : null}
      {batch.notice ? (
        <Alert variant="info" className={styles.statusAlert}>
          {batch.notice}
        </Alert>
      ) : null}
      {batch.items.length === 0 ? (
        <div className="drop-stage">
          <DropArea
            variant="stacked"
            className={styles.dropArea}
            label={c.dropLabel}
            inputRef={fileInputRef}
            accept="image/*,.jpg,.jpeg,.png,.webp,.avif,.bmp,.gif"
            multiple
            icon={<Upload size={28} />}
            title={c.dropTitle}
            description={c.dropDesc}
            hint={formatMessage(c.dropHint, { modifier })}
            buttonLabel={c.browseImages}
            buttonIcon={<FolderOpen size={14} />}
            onFiles={addFiles}
            actions={
              <ActionButton
                onClick={async () => {
                  const sample = await createSampleImage();
                  addFiles([
                    sample,
                    new File([sample], "sample-mountains.jpg", { type: sample.type }),
                    new File([sample], "sample-sunset.jpg", { type: sample.type }),
                  ]);
                  showSnackbar(c.samplesAdded, "success");
                }}
              >
                <Images size={14} />
                {c.trySample}
              </ActionButton>
            }
          />
        </div>
      ) : (
        <DropArea
          hidden
          inputRef={fileInputRef}
          accept="image/*,.jpg,.jpeg,.png,.webp,.avif,.bmp,.gif"
          multiple
          title={c.dropTitle}
          onFiles={addFiles}
        />
      )}
      {batch.items.length > 0 && source ? (
        /* Image Loaded View: Two-column editor (Preview left, Export Settings right) */
        <>
          <p className="compressor-selected-label">
            {c.comparing} <strong>{source.file.name}</strong>
          </p>

          <div className={styles.editorGrid}>
            <ImageComparison source={source} result={result} busy={busy} error={error} />

            <ImageExportSettings
              settings={{ ...settings, format: activeFormat }}
              onChange={handleSettingsChange}
              source={source}
              result={result}
              outputName={activeResolvedName?.name}
              nameError={activeResolvedName?.error}
              busy={busy}
              error={error}
            />
          </div>
        </>
      ) : null}

      {error && (
        <Alert variant="error" className={styles.statusAlert}>
          {error}
        </Alert>
      )}

      <Snackbar snackbar={snackbar} onDismiss={dismissSnackbar} />
    </div>
  );
}
