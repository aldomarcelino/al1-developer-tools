"use client";
/* eslint-disable @next/next/no-img-element -- Local image previews. */
import { Download, Images, LoaderCircle, Plus, RotateCcw, Trash2 } from "lucide-react";
import { ActionButton } from "@/components/ui/action-button";
import { formatBytes } from "@/lib/format/file-size";
import { downloadBlob } from "@/lib/browser/download";
import { useI18n } from "@/lib/i18n/context";

const copyByLocale = {
  en: {
    queueAria: "Image queue",
    imageSingular: "image",
    imagePlural: "images",
    processing: (done: number, total: number) => `Processing · ${done} of ${total} finished`,
    readyCount: (ready: number, failed: number) =>
      `${ready} ready${failed ? ` · ${failed} failed` : ""}`,
    settingsApplyAll: "Settings apply to every image",
    addImages: "Add images",
    retry: "Retry",
    clearTitle: "Clear image queue",
    creatingZip: "Creating ZIP…",
    downloadAllZip: "Download all (.zip)",
    processedAria: "Images processed",
    statusReady: "Ready",
    statusProcessing: "Processing…",
    statusQueued: "Queued",
    downloadTitle: (name: string) => `Download ${name}`,
    removeTitle: (name: string) => `Remove ${name}`,
    footerHint: "Click an image to compare its original and result.",
    summaryReady: (ready: number) => `${ready} ready`,
  },
  id: {
    queueAria: "Antrean gambar",
    imageSingular: "gambar",
    imagePlural: "gambar",
    processing: (done: number, total: number) => `Memproses · ${done} dari ${total} selesai`,
    readyCount: (ready: number, failed: number) =>
      `${ready} siap${failed ? ` · ${failed} gagal` : ""}`,
    settingsApplyAll: "Pengaturan berlaku untuk semua gambar",
    addImages: "Tambah gambar",
    retry: "Coba lagi",
    clearTitle: "Kosongkan antrean gambar",
    creatingZip: "Membuat ZIP…",
    downloadAllZip: "Unduh semua (.zip)",
    processedAria: "Gambar diproses",
    statusReady: "Siap",
    statusProcessing: "Memproses…",
    statusQueued: "Dalam antrean",
    downloadTitle: (name: string) => `Unduh ${name}`,
    removeTitle: (name: string) => `Hapus ${name}`,
    footerHint: "Klik gambar untuk membandingkan versi asli dan hasilnya.",
    summaryReady: (ready: number) => `${ready} siap`,
  },
} as const;
import type { BatchItem, BatchStatus } from "../hooks/use-image-batch";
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
  onSelect: (id: string) => void;
  onAdd: () => void;
  onRemove: (id: string) => void;
  onClear: () => void;
  onRetry: () => void;
  onDownloadAll: () => void;
};
export function ImageBatchQueue(props: Props) {
  const { locale } = useI18n();
  const copy = copyByLocale[locale];
  const { items, sources, results, statuses, errors, selectedId, busy } = props;
  const ready = Object.keys(results).length;
  const failed = Object.keys(errors).length;
  const originalSize = items.reduce(
    (sum, item) => sum + (results[item.id] ? item.file.size : 0),
    0
  );
  const outputSize = Object.values(results).reduce(
    (sum, result) => sum + result.blob.size,
    0
  );
  return (
    <section className="compressor-batch" aria-label={copy.queueAria}>
      <div className="compressor-batch-heading">
        <div>
          <h2>
            <Images size={17} /> {items.length} {items.length === 1 ? copy.imageSingular : copy.imagePlural}
          </h2>
          <p role="status">
            {busy
              ? copy.processing(ready + failed, items.length)
              : copy.readyCount(ready, failed)}{" "}
            · {copy.settingsApplyAll}
          </p>
        </div>
        <div className="compressor-batch-actions">
          <ActionButton size="sm" onClick={props.onAdd}>
            <Plus /> {copy.addImages}
          </ActionButton>
          {failed > 0 && !busy ? (
            <ActionButton size="sm" onClick={props.onRetry}>
              <RotateCcw /> {copy.retry}
            </ActionButton>
          ) : null}
          <ActionButton
            size="sm"
            variant="danger"
            iconOnly
            title={copy.clearTitle}
            onClick={props.onClear}
          >
            <Trash2 />
          </ActionButton>
          <ActionButton
            size="sm"
            variant="primary"
            disabled={busy || !ready || props.zipping}
            onClick={props.onDownloadAll}
          >
            {props.zipping ? <LoaderCircle className="counter-spinner" /> : <Download />}{" "}
            {props.zipping ? copy.creatingZip : copy.downloadAllZip}
          </ActionButton>
        </div>
      </div>
      <progress
        className="compressor-batch-progress"
        max={items.length}
        value={ready + failed}
        aria-label={copy.processedAria}
      />
      <div className="compressor-batch-list">
        {items.map((item) => {
          const source = sources[item.id],
            result = results[item.id];
          const status = statuses[item.id] ?? "queued";
          return (
            <div
              key={item.id}
              className={`compressor-batch-row ${selectedId === item.id ? "is-selected" : ""}`}
            >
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
                  <strong>{item.file.name}</strong>
                  <span>
                    {formatBytes(item.file.size)}
                    {result
                      ? ` → ${formatBytes(result.blob.size)} · ${result.format.split("/")[1].toUpperCase()}`
                      : ""}
                  </span>
                </span>
              </button>
              <span className={`compressor-batch-status is-${status}`}>
                {status === "processing" ? (
                  <LoaderCircle size={13} className="counter-spinner" />
                ) : null}
                {status === "error"
                  ? errors[item.id]
                  : status === "ready"
                    ? copy.statusReady
                    : status === "processing"
                      ? copy.statusProcessing
                      : copy.statusQueued}
              </span>
              <div className="compressor-batch-actions">
                <ActionButton
                  size="sm"
                  variant="ghost"
                  iconOnly
                  title={copy.downloadTitle(item.file.name)}
                  disabled={!result}
                  onClick={() => result && downloadBlob(result.blob, result.name)}
                >
                  <Download />
                </ActionButton>
                <ActionButton
                  size="sm"
                  variant="danger"
                  iconOnly
                  title={copy.removeTitle(item.file.name)}
                  onClick={() => props.onRemove(item.id)}
                >
                  <Trash2 />
                </ActionButton>
              </div>
            </div>
          );
        })}
      </div>
      <div className="compressor-batch-summary">
        <span>{copy.footerHint}</span>
        {ready ? (
          <strong>
            {formatBytes(originalSize)} → {formatBytes(outputSize)} · {copy.summaryReady(ready)}
          </strong>
        ) : null}
      </div>
    </section>
  );
}
