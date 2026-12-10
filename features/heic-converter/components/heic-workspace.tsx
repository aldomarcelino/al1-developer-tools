"use client";

import { useToolFile } from "@/hooks/use-tool-file";

import { trackToolUsed } from "@/lib/browser/analytics";
import { useEffect, useRef, useState } from "react";
import { Download, ImageUp, Trash2, Upload } from "lucide-react";
import { RangeInput } from "@/components/ui/range-input";
import { DropArea } from "@/components/ui/drop-area";
import { ToolHeader } from "@/components/cummon/tool-header";
import { ActionButton } from "@/components/ui/action-button";
import { CustomSelect } from "@/components/ui/custom-select";
import { downloadBlob } from "@/lib/browser/download";
import { createZip } from "@/lib/browser/zip";
import { formatBytes } from "@/lib/format/file-size";
import { imageFilename, type ImageMime } from "@/lib/browser/image-codec";
import { useI18n } from "@/lib/i18n/context";
import {
  HEIC_MAX_FILES,
  HEIC_MAX_TOTAL_BYTES,
  HEIC_MAX_RESULT_BYTES,
  validateHeicFile,
} from "../lib/validation";
import ui from "@/styles/shared/toolkit.module.css";
import styles from "../styles.module.css";

const copyByLocale = {
  en: {
    skippedMsg: (n: number) => `${n} file(s) skipped. Limit: 20 files and 100 MB total.`,
    batchExceeds: "Batch output exceeds 150 MB. Remove some files and retry.",
    conversionFailed: "Conversion failed.",
    decoderError: "Could not load the local decoder. Reload the page and try again.",
    zipError:
      "Could not create the ZIP. Download files individually or try a smaller batch.",
    introHint:
      "Make iPhone and HEIF photos easier to share. Convert one image or a batch, entirely on your device.",
    dropLabel: "Add HEIC images",
    dropTitle: "Drop HEIC or HEIF photos here",
    dropDesc: "Up to 20 files · 20 MB per file · 100 MB combined",
    chooseFiles: "Choose files",
    settingsAria: "Conversion settings",
    settingsTitle: "Conversion settings",
    outputFormat: "Output format",
    formatOptions: [
      { value: "image/jpeg", label: "JPG · smaller, easy to share" },
      { value: "image/png", label: "PNG · lossless output" },
    ],
    jpgQuality: (q: number) => `JPG quality · ${q}%`,
    qualityHint:
      "PNG is generally larger and ignores JPG quality. Conversion exports the primary still image; photo metadata and Live Photo motion are not preserved.",
    convertFiles: (n: number) => `Convert ${n > 1 ? `${n} files` : "image"}`,
    stopConversion: "Stop conversion",
    serialHint:
      "One file is processed at a time. The decoder does not report a precise per-file percentage.",
    queueAria: "File queue",
    queueTitle: (n: number) => `File queue · ${n}`,
    clearAll: "Clear all",
    clearAllFiles: "Clear all files",
    emptyQueue: "Your selected photos and converted downloads will appear here.",
    statusSummary: (ready: number, failed: number, busy: boolean) =>
      `${ready} ready · ${failed} failed${busy ? " · Converting…" : ""}`,
    progressAria: "Batch conversion progress",
    statuses: {
      queued: "Queued",
      converting: "Converting…",
      ready: "Ready",
      error: "Failed",
    },
    removeFile: (name: string) => `Remove ${name}`,
    download: "Download",
    downloadAllZip: (n: number) => `Download all (${n}) · ZIP`,
    downloadSingle: "Download converted image",
    privacyNote:
      "Your files are processed locally in your browser. They are not uploaded to our server.",
  },
  id: {
    skippedMsg: (n: number) => `${n} file dilewati. Batas: maks. 20 file dan total 100 MB.`,
    batchExceeds: "Total hasil melebihi 150 MB. Hapus beberapa file lalu coba lagi.",
    conversionFailed: "Konversi gagal.",
    decoderError: "Decoder lokal gagal dimuat. Muat ulang halaman lalu coba lagi.",
    zipError:
      "Gagal membuat arsip ZIP. Unduh file satu per satu atau kurangi jumlah file.",
    introHint:
      "Ubah foto HEIC iPhone atau HEIF agar mudah dibuka di mana saja. Konversi satuan maupun sekaligus langsung di perangkat Anda.",
    dropLabel: "Tambah gambar HEIC",
    dropTitle: "Taruh foto HEIC atau HEIF di sini",
    dropDesc: "Maks. 20 file · 20 MB per file · total 100 MB",
    chooseFiles: "Pilih file",
    settingsAria: "Pengaturan konversi",
    settingsTitle: "Pengaturan konversi",
    outputFormat: "Format hasil",
    formatOptions: [
      { value: "image/jpeg", label: "JPG · ukuran ringkas, mudah dibagikan" },
      { value: "image/png", label: "PNG · kualitas tanpa kompresi" },
    ],
    jpgQuality: (q: number) => `Kualitas JPG · ${q}%`,
    qualityHint:
      "PNG umumnya berukuran lebih besar dan mengabaikan setelan kualitas JPG. Hanya frame foto utama yang diekspor; metadata dan animasi Live Photo tidak ikut tersimpan.",
    convertFiles: (n: number) => (n > 1 ? `Konversi ${n} file` : "Konversi gambar"),
    stopConversion: "Hentikan proses",
    serialHint:
      "File diproses satu per satu secara berurutan agar tetap ringan di memori browser.",
    queueAria: "Antrean file",
    queueTitle: (n: number) => `Antrean file · ${n}`,
    clearAll: "Bersihkan semua",
    clearAllFiles: "Hapus semua file",
    emptyQueue: "Foto yang dipilih dan hasil konversinya akan muncul di sini.",
    statusSummary: (ready: number, failed: number, busy: boolean) =>
      `${ready} siap · ${failed} gagal${busy ? " · Sedang mengonversi…" : ""}`,
    progressAria: "Progres konversi batch",
    statuses: {
      queued: "Menunggu",
      converting: "Mengonversi…",
      ready: "Selesai",
      error: "Gagal",
    },
    removeFile: (name: string) => `Hapus ${name}`,
    download: "Unduh",
    downloadAllZip: (n: number) => `Unduh semua (${n}) · ZIP`,
    downloadSingle: "Unduh gambar hasil konversi",
    privacyNote:
      "Semua file diproses langsung di browser Anda tanpa pernah diunggah ke server.",
  },
} as const;

type Item = {
  id: string;
  file: File;
  status: "queued" | "converting" | "ready" | "error";
  error?: string;
  result?: { blob: Blob; name: string; url: string };
};
export function HeicWorkspace() {
  const { locale } = useI18n();
  const c = copyByLocale[locale];
  const [items, setItems] = useState<Item[]>([]);
  const [format, setFormat] = useState<ImageMime>("image/jpeg");
  const [quality, setQuality] = useState(90);
  const [busy, setBusy] = useState(false),
    [zipping, setZipping] = useState(false);
  const [message, setMessage] = useState("");
  const queue = useRef<Item[]>([]),
    controller = useRef<AbortController | null>(null);
  const mounted = useRef(true);
  const update = (next: Item[]) => {
    queue.current = next;
    setItems(next);
  };
  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
      controller.current?.abort();
      queue.current.forEach((i) => {
        if (i.result) URL.revokeObjectURL(i.result.url);
      });
    };
  }, []);
  function add(files: File[]) {
    if (controller.current || zipping) return;
    const next = [...queue.current];
    let bytes = next.reduce((n, i) => n + i.file.size, 0),
      skipped = 0;
    for (const file of files) {
      if (next.length >= HEIC_MAX_FILES || bytes + file.size > HEIC_MAX_TOTAL_BYTES) {
        skipped++;
        continue;
      }
      let error: string | undefined;
      try {
        validateHeicFile(file);
      } catch (e) {
        error = (e as Error).message;
      }
      next.push({
        id: crypto.randomUUID(),
        file,
        status: error ? "error" : "queued",
        error,
      });
      bytes += file.size;
    }
    update(next);
    setMessage(skipped ? c.skippedMsg(skipped) : "");
  }
  useToolFile("heic-to-jpg", (source) => add([source]));

  function remove(id?: string) {
    const removed = queue.current.filter((i) => !id || i.id === id);
    removed.forEach((i) => {
      if (i.result) URL.revokeObjectURL(i.result.url);
    });
    update(id ? queue.current.filter((i) => i.id !== id) : []);
    setMessage("");
  }
  async function convert() {
    if (controller.current) return;
    const abort = new AbortController();
    controller.current = abort;
    setBusy(true);
    setMessage("");
    // Start fresh on explicit conversion, keeping every file tied to one settings snapshot.
    queue.current.forEach((i) => {
      if (i.result) URL.revokeObjectURL(i.result.url);
    });
    update(
      queue.current.map((i) => ({
        ...i,
        result: undefined,
        error: undefined,
        status: "queued",
      }))
    );
    const used = new Set<string>();
    let bytes = 0;
    try {
      const { convertHeic } = await import("../lib/convert");
      for (const item of [...queue.current]) {
        if (abort.signal.aborted) break;
        update(
          queue.current.map((i) =>
            i.id === item.id ? { ...i, status: "converting" } : i
          )
        );
        try {
          const blob = await convertHeic(item.file, format, quality, abort.signal);
          if (abort.signal.aborted || !mounted.current) break;
          if (bytes + blob.size > HEIC_MAX_RESULT_BYTES)
            throw new Error(c.batchExceeds);
          bytes += blob.size;
          trackToolUsed("heic-to-jpg");
          const result = {
            blob,
            name: imageFilename(item.file.name, format, used),
            url: URL.createObjectURL(blob),
          };
          update(
            queue.current.map((i) =>
              i.id === item.id ? { ...i, status: "ready", result } : i
            )
          );
        } catch (e) {
          if (abort.signal.aborted || !mounted.current) break;
          update(
            queue.current.map((i) =>
              i.id === item.id
                ? {
                    ...i,
                    status: "error",
                    error: e instanceof Error ? e.message : c.conversionFailed,
                  }
                : i
            )
          );
        }
      }
    } catch {
      if (mounted.current) setMessage(c.decoderError);
    } finally {
      if (mounted.current) {
        update(
          queue.current.map((i) =>
            i.status === "converting" ? { ...i, status: "queued" } : i
          )
        );
        setBusy(false);
      }
      if (controller.current === abort) controller.current = null;
    }
  }
  const results = items.flatMap((i) => (i.result ? [i.result] : []));
  async function downloadAll() {
    setZipping(true);
    setMessage("");
    try {
      if (results.length === 1) downloadBlob(results[0].blob, results[0].name);
      else {
        const files = [];
        for (const r of results)
          files.push({ name: r.name, bytes: new Uint8Array(await r.blob.arrayBuffer()) });
        if (mounted.current)
          downloadBlob(
            new Blob([createZip(files)], { type: "application/zip" }),
            "converted-images.zip"
          );
      }
    } catch {
      if (mounted.current) setMessage(c.zipError);
    } finally {
      if (mounted.current) setZipping(false);
    }
  }
  return (
    <div className={`workspace-page page-width ${ui.toolkit} ${styles.scope}`}>
      <ToolHeader toolSlug="heic-to-jpg" title="HEIC to JPG / PNG Converter" icon={<ImageUp size={24} />} />
      <p className={ui.hint}>{c.introHint}</p>
      <DropArea
        className={styles.upload}
        label={c.dropLabel}
        title={c.dropTitle}
        description={c.dropDesc}
        icon={<Upload size={26} />}
        accept=".heic,.heif,image/heic,image/heif"
        multiple
        disabled={busy || zipping}
        buttonLabel={c.chooseFiles}
        buttonIcon={null}
        onFiles={add}
      />
      <div className={`${ui.layout} ${styles.content}`}>
        <section
          className={`${ui.panel} ${ui.stack} ${styles.panel}`}
          aria-label={c.settingsAria}
        >
          <h2>{c.settingsTitle}</h2>
          <CustomSelect
            layout="stacked"
            className={styles.formatSelect}
            label={c.outputFormat}
            value={format}
            disabled={busy || zipping}
            onChange={(v) => setFormat(v as ImageMime)}
            options={[...c.formatOptions]}
          />
          <label className={ui.field}>
            {c.jpgQuality(quality)}
            <RangeInput
              min={10}
              max={100}
              value={quality}
              disabled={format === "image/png" || busy || zipping}
              onChange={(e) => setQuality(Number(e.target.value))}
            />
          </label>
          <p className={ui.hint}>{c.qualityHint}</p>
          <div className={ui.row}>
            <ActionButton
              variant="primary"
              loading={busy}
              disabled={!items.length || zipping}
              onClick={() => void convert()}
            >
              {c.convertFiles(items.length)}
            </ActionButton>
            {busy && (
              <ActionButton onClick={() => controller.current?.abort()}>
                {c.stopConversion}
              </ActionButton>
            )}
          </div>
          <p className={ui.hint}>{c.serialHint}</p>
        </section>
        <section
          className={`${ui.panel} ${ui.stack} ${styles.panel}`}
          aria-label={c.queueAria}
        >
          <div className={`${ui.row} ${styles.queueHeading}`}>
            <h2>{c.queueTitle(items.length)}</h2>
            <ActionButton
              size="sm"
              iconOnly
              variant="danger"
              aria-label={c.clearAll}
              tooltip={c.clearAllFiles}
              disabled={!items.length || busy || zipping}
              onClick={() => remove()}
            >
              <Trash2 size={15} />
            </ActionButton>
          </div>
          {!items.length ? (
            <p className={ui.hint}>{c.emptyQueue}</p>
          ) : (
            <>
              <p className={ui.hint} role="status">
                {c.statusSummary(
                  results.length,
                  items.filter((i) => i.status === "error").length,
                  busy
                )}
              </p>
              <progress
                aria-label={c.progressAria}
                max={items.length}
                value={items.filter((i) => ["ready", "error"].includes(i.status)).length}
                className={styles.progress}
              />
            </>
          )}
          <ul className={styles.queue} hidden={!items.length}>
            {items.map((item) => (
              <li key={item.id} className={styles.item}>
                <div className={styles.file}>
                  <strong>{item.file.name}</strong>
                  <span>
                    {formatBytes(item.file.size)} · {c.statuses[item.status]}
                  </span>
                </div>
                <ActionButton
                  iconOnly
                  size="sm"
                  aria-label={c.removeFile(item.file.name)}
                  disabled={busy || zipping}
                  onClick={() => remove(item.id)}
                >
                  <Trash2 size={15} />
                </ActionButton>
                {item.error && (
                  <p className={`${ui.hint} ${ui.error} ${styles.full}`} role="alert">
                    {item.error}
                  </p>
                )}
                {item.result && (
                  <div className={`${styles.result} ${styles.full}`}>
                    <span>
                      {item.result.name} · {formatBytes(item.result.blob.size)}
                    </span>
                    <ActionButton
                      size="sm"
                      onClick={() => downloadBlob(item.result!.blob, item.result!.name)}
                    >
                      <Download size={14} />
                      {c.download}
                    </ActionButton>
                  </div>
                )}
              </li>
            ))}
          </ul>
          {!!results.length && (
            <ActionButton
              variant="primary"
              loading={zipping}
              disabled={busy}
              onClick={() => void downloadAll()}
            >
              <Download size={15} />
              {results.length > 1 ? c.downloadAllZip(results.length) : c.downloadSingle}
            </ActionButton>
          )}
        </section>
      </div>
      {message && (
        <p role="alert" className={`${ui.notice} ${ui.error}`}>
          {message}
        </p>
      )}
      <p className={`${ui.hint} ${styles.privacy}`}>{c.privacyNote}</p>
    </div>
  );
}
