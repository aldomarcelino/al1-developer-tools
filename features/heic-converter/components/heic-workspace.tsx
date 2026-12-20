"use client";

import { useToolFile } from "@/hooks/use-tool-file";

import { trackToolUsed } from "@/lib/browser/analytics";
import { useEffect, useMemo, useRef, useState } from "react";
import { Download, Images, ImageUp, Plus, Trash2, Upload } from "lucide-react";
import { RangeInput } from "@/components/ui/range-input";
import { DropArea } from "@/components/ui/drop-area";
import { ToolHeader } from "@/components/cummon/tool-header";
import { ActionButton } from "@/components/ui/action-button";
import { Alert } from "@/components/ui/alert";
import { SegmentedTabs, type TabOption } from "@/components/ui/segmented-tabs";
import { Snackbar } from "@/components/ui/snackbar";
import { useSnackbar } from "@/hooks/use-snackbar";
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
import styles from "../styles.module.css";

type Item = {
  id: string;
  file: File;
  status: "queued" | "converting" | "ready" | "error";
  error?: string;
  result?: { blob: Blob; name: string; url: string };
};

export function HeicWorkspace() {
  const { t } = useI18n();
  const c = t.heicConverter;
  const [items, setItems] = useState<Item[]>([]);
  const [format, setFormat] = useState<ImageMime>("image/jpeg");
  const [quality, setQuality] = useState(90);
  const [busy, setBusy] = useState(false);
  const [zipping, setZipping] = useState(false);
  const [message, setMessage] = useState("");
  const queue = useRef<Item[]>([]);
  const controller = useRef<AbortController | null>(null);
  const mounted = useRef(true);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const { snackbar, showSnackbar, dismissSnackbar } = useSnackbar();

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
    let bytes = next.reduce((n, i) => n + i.file.size, 0);
    let skipped = 0;
    let added = 0;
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
      added++;
    }
    update(next);
    if (skipped) {
      const msg = c.skippedMsg.replace("{n}", String(skipped));
      setMessage(msg);
      showSnackbar(msg, "error");
    } else {
      setMessage("");
      if (added > 0) {
        showSnackbar(c.addedNotice.replace("{n}", String(added)), "success");
      }
    }
  }

  useToolFile("heic-to-jpg", (source) => add([source]));

  function remove(id?: string) {
    const removed = queue.current.filter((i) => !id || i.id === id);
    removed.forEach((i) => {
      if (i.result) URL.revokeObjectURL(i.result.url);
    });
    update(id ? queue.current.filter((i) => i.id !== id) : []);
    setMessage("");
    if (!id) showSnackbar(c.clearedNotice, "info");
  }

  async function convert() {
    if (controller.current) return;
    const abort = new AbortController();
    controller.current = abort;
    setBusy(true);
    setMessage("");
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
    let readyCount = 0;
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
          if (bytes + blob.size > HEIC_MAX_RESULT_BYTES) throw new Error(c.batchExceeds);
          bytes += blob.size;
          readyCount++;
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
      if (mounted.current && readyCount > 0 && !abort.signal.aborted) {
        showSnackbar(c.convertedNotice.replace("{ready}", String(readyCount)), "success");
      }
    } catch {
      if (mounted.current) {
        setMessage(c.decoderError);
        showSnackbar(c.decoderError, "error");
      }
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
  const totalBytes = useMemo(
    () => items.reduce((sum, item) => sum + item.file.size, 0),
    [items]
  );

  const formatTabOptions: TabOption<ImageMime>[] = useMemo(
    () => [
      { value: "image/jpeg", label: c.formatJpg },
      { value: "image/png", label: c.formatPng },
    ],
    [c.formatJpg, c.formatPng]
  );

  async function downloadAll() {
    setZipping(true);
    setMessage("");
    try {
      if (results.length === 1) {
        downloadBlob(results[0].blob, results[0].name);
      } else {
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
      if (mounted.current) {
        setMessage(c.zipError);
        showSnackbar(c.zipError, "error");
      }
    } finally {
      if (mounted.current) setZipping(false);
    }
  }

  return (
    <div className={`workspace-page page-width ${styles.scope}`}>
      <ToolHeader
        toolSlug="heic-to-jpg"
        title="HEIC to JPG / PNG Converter"
        icon={<ImageUp size={24} />}
      />

      {!items.length ? (
        <div className="drop-stage">
          <DropArea
            variant="stacked"
            iconTone="lime"
            fileKind="image"
            label={c.dropLabel}
            title={c.dropTitle}
            description={c.dropDesc}
            accept=".heic,.heif,image/heic,image/heif"
            multiple
            disabled={busy || zipping}
            buttonLabel={c.chooseFiles}
            buttonIcon={<Upload size={15} />}
            inputRef={fileInputRef}
            onFiles={add}
          />
        </div>
      ) : (
        <>
          <DropArea
            hidden
            title={c.dropTitle}
            accept=".heic,.heif,image/heic,image/heif"
            multiple
            disabled={busy || zipping}
            inputRef={fileInputRef}
            onFiles={add}
          />

          <div className={styles.workspaceBody}>
            <div className={styles.topBar}>
              <div className={styles.topBarGroup}>
                <span className={styles.fileBadge}>
                  <span className={styles.fileBadgeIcon} aria-hidden="true">
                    <Images size={13} />
                  </span>
                  {items.length} file · {formatBytes(totalBytes)}
                </span>
                <ActionButton
                  variant="secondary"
                  size="sm"
                  disabled={busy || zipping}
                  onClick={() => fileInputRef.current?.click()}
                >
                  <Plus size={14} aria-hidden="true" />
                  {c.dropLabel}
                </ActionButton>
              </div>
              <ActionButton
                variant="danger"
                size="sm"
                disabled={busy || zipping}
                onClick={() => remove()}
              >
                <Trash2 size={14} aria-hidden="true" />
                {c.clearAll}
              </ActionButton>
            </div>

            <div className={styles.layout}>
              {/* Left Column: Conversion Settings */}
              <section className={styles.panel} aria-label={c.settingsAria}>
                <div className={styles.cardHeader}>
                  <span className={styles.cardTitleGroup}>
                    <span
                      className={`${styles.partDot} ${styles.partDotSettings}`}
                      aria-hidden="true"
                    />
                    <h2>{c.settingsTitle}</h2>
                  </span>
                </div>

                <div className={styles.cardBody}>
                  <div className={styles.fieldGroup}>
                    <span className={styles.fieldLabel}>{c.outputFormat}</span>
                    <SegmentedTabs
                      value={format}
                      onChange={setFormat}
                      options={formatTabOptions}
                      size="sm"
                      ariaLabel={c.outputFormat}
                    />
                  </div>

                  <label className={styles.fieldGroup}>
                    <span className={styles.fieldLabel}>
                      {c.jpgQuality.replace("{q}", String(quality))}
                    </span>
                    <RangeInput
                      min={10}
                      max={100}
                      value={quality}
                      disabled={format === "image/png" || busy || zipping}
                      onChange={(e) => setQuality(Number(e.target.value))}
                    />
                  </label>
                  <p className={styles.hint}>{c.qualityHint}</p>

                  <div className={styles.actionsRow}>
                    <ActionButton
                      variant="primary"
                      loading={busy}
                      disabled={!items.length || zipping}
                      onClick={() => void convert()}
                    >
                      {items.length > 1
                        ? c.convertMultiple.replace("{n}", String(items.length))
                        : c.convertSingle}
                    </ActionButton>
                    {busy && (
                      <ActionButton
                        variant="secondary"
                        onClick={() => controller.current?.abort()}
                      >
                        {c.stopConversion}
                      </ActionButton>
                    )}
                  </div>
                  <p className={styles.hint}>{c.serialHint}</p>
                </div>
              </section>

              {/* Right Column: File Queue & Downloads */}
              <section className={styles.panel} aria-label={c.queueAria}>
                <div className={styles.cardHeader}>
                  <span className={styles.cardTitleGroup}>
                    <span
                      className={`${styles.partDot} ${styles.partDotQueue}`}
                      aria-hidden="true"
                    />
                    <h2>{c.queueTitle.replace("{n}", String(items.length))}</h2>
                  </span>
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

                <div className={styles.cardBody}>
                  {(() => {
                    const doneCount = items.filter((i) =>
                      ["ready", "error"].includes(i.status)
                    ).length;
                    const pct = items.length
                      ? Math.round((doneCount / items.length) * 100)
                      : 0;
                    return (
                      <div className={styles.progressWrap}>
                        <div className={styles.progressHeader}>
                          <p className={styles.hint} role="status">
                            {(busy ? c.statusSummaryBusy : c.statusSummary)
                              .replace("{ready}", String(results.length))
                              .replace(
                                "{failed}",
                                String(items.filter((i) => i.status === "error").length)
                              )}
                          </p>
                          <span className={styles.progressPct}>
                            {doneCount}/{items.length} ({pct}%)
                          </span>
                        </div>
                        <div
                          className={styles.progressTrack}
                          role="progressbar"
                          aria-label={c.progressAria}
                          aria-valuemin={0}
                          aria-valuemax={items.length}
                          aria-valuenow={doneCount}
                        >
                          <div
                            className={styles.progressFill}
                            style={{ width: `${pct}%` }}
                          />
                        </div>
                      </div>
                    );
                  })()}

                  <ul className={styles.queue}>
                    {items.map((item) => (
                      <li key={item.id} className={styles.item}>
                        <div className={styles.file}>
                          <strong>{item.file.name}</strong>
                          <span className={styles.fileMeta}>
                            <span>{formatBytes(item.file.size)}</span>
                            <span className={styles.statusPill} data-status={item.status}>
                              {c.statuses[item.status]}
                            </span>
                          </span>
                        </div>
                        <ActionButton
                          iconOnly
                          variant="danger"
                          size="sm"
                          aria-label={c.removeFile.replace("{name}", item.file.name)}
                          disabled={busy || zipping}
                          onClick={() => remove(item.id)}
                        >
                          <Trash2 size={14} />
                        </ActionButton>
                        {item.error && (
                          <div className={styles.full}>
                            <Alert variant="error">{item.error}</Alert>
                          </div>
                        )}
                        {item.result && (
                          <div className={`${styles.result} ${styles.full}`}>
                            <span>
                              {item.result.name} · {formatBytes(item.result.blob.size)}
                            </span>
                            <ActionButton
                              variant="secondary"
                              size="sm"
                              onClick={() =>
                                downloadBlob(item.result!.blob, item.result!.name)
                              }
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
                      {results.length > 1
                        ? c.downloadAllZip.replace("{n}", String(results.length))
                        : c.downloadSingle}
                    </ActionButton>
                  )}
                </div>
              </section>
            </div>

            {message ? (
              <Alert variant="error">{message}</Alert>
            ) : (
              <Alert variant="info">{c.privacyNote}</Alert>
            )}
          </div>
        </>
      )}

      <Snackbar snackbar={snackbar} onDismiss={dismissSnackbar} />
    </div>
  );
}
