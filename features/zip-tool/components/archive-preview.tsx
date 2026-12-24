"use client";

import { useEffect, useState } from "react";
import { Download, File, FileText, LoaderCircle, X } from "lucide-react";
import { ActionButton } from "@/components/ui/action-button";
import { Alert } from "@/components/ui/alert";
import { PdfPagePreview } from "@/components/ui/pdf-page-preview";
import { formatBytes } from "@/lib/format/file-size";
import { useI18n } from "@/lib/i18n/context";
import type { ArchiveItem } from "../lib/archive";
import { classifyArchivePreview, decodeSafeText } from "../lib/preview";
import styles from "../styles.module.css";

type PreviewState =
  | { kind: "loading" }
  | { kind: "image"; url: string }
  | { kind: "text"; content: string; truncated: boolean }
  | { kind: "pdf"; blob: Blob }
  | { kind: "binary" }
  | { kind: "tooLarge" }
  | { kind: "error"; message: string };

interface ArchivePreviewProps {
  item: ArchiveItem;
  outputName: string;
  nameError: string;
  busy: boolean;
  onDownload: () => void;
  onClose: () => void;
}

export function ArchivePreview({
  item,
  outputName,
  nameError,
  busy,
  onDownload,
  onClose,
}: ArchivePreviewProps) {
  const { t } = useI18n();
  const copy = t.zipTool;
  const [state, setState] = useState<PreviewState>({ kind: "loading" });

  useEffect(() => {
    if (item.entry.directory || item.issue || !item.path) {
      setState({ kind: "binary" });
      return;
    }

    const classified = classifyArchivePreview(
      item.entry.filename,
      item.entry.uncompressedSize
    );
    if (classified.kind === "binary" || classified.kind === "tooLarge") {
      setState({ kind: classified.kind });
      return;
    }

    const controller = new AbortController();
    let objectUrl: string | undefined;
    setState({ kind: "loading" });

    void (async () => {
      try {
        const { extractFile } = await import("../lib/archive");
        const rawBlob = await extractFile(item, controller.signal);
        controller.signal.throwIfAborted();

        if (classified.kind === "image") {
          const typed = new Blob([rawBlob], { type: classified.mime });
          objectUrl = URL.createObjectURL(typed);
          setState({ kind: "image", url: objectUrl });
          return;
        }

        if (classified.kind === "pdf") {
          const typed = new Blob([rawBlob], { type: "application/pdf" });
          setState({ kind: "pdf", blob: typed });
          return;
        }

        const bytes = new Uint8Array(await rawBlob.arrayBuffer());
        controller.signal.throwIfAborted();
        const decoded = decodeSafeText(bytes);
        if (!decoded) {
          setState({ kind: "binary" });
          return;
        }
        setState({
          kind: "text",
          content: decoded.text,
          truncated: decoded.truncated,
        });
      } catch {
        if (!controller.signal.aborted) {
          setState({ kind: "error", message: copy.previewFailed });
        }
      }
    })();

    return () => {
      controller.abort();
      if (objectUrl) URL.revokeObjectURL(objectUrl);
    };
  }, [item, copy.previewFailed]);

  const canDownload = !item.entry.directory && !item.issue && !nameError;

  return (
    <aside
      className={`${styles.card} ${styles.previewCard}`}
      aria-labelledby="zip-preview-title"
    >
      <div className={styles.cardHeader}>
        <span className={styles.cardTitleGroup}>
          <span
            className={`${styles.partDot} ${styles.partDotPreview}`}
            aria-hidden="true"
          />
          <h2 id="zip-preview-title">{copy.previewTitle}</h2>
        </span>
        <div className={styles.previewHeaderActions}>
          {canDownload && (
            <ActionButton
              variant="primary"
              size="sm"
              disabled={busy}
              onClick={onDownload}
            >
              <Download size={14} aria-hidden="true" />
              {copy.previewDownload}
            </ActionButton>
          )}
          <ActionButton
            variant="ghost"
            size="sm"
            iconOnly
            title={copy.closePreview}
            aria-label={copy.closePreview}
            onClick={onClose}
          >
            <X size={15} aria-hidden="true" />
          </ActionButton>
        </div>
      </div>

      <div className={styles.cardBody}>
        <div className={styles.previewMeta}>
          <div className={styles.previewTitleRow}>
            <strong
              className={styles.previewFileName}
              title={outputName || item.entry.filename}
            >
              {outputName || item.entry.filename}
            </strong>
            <span className={styles.size}>
              {formatBytes(item.entry.uncompressedSize)}
            </span>
          </div>
          {outputName && outputName !== item.entry.filename && (
            <div className={styles.previewMetaRow}>
              <span title={item.entry.filename}>{item.entry.filename}</span>
            </div>
          )}
          {nameError && <span className={styles.entryError}>{nameError}</span>}
        </div>

        <div className={styles.previewSurface}>
          {state.kind === "loading" && (
            <div className={styles.previewPlaceholder} role="status">
              <LoaderCircle size={20} className="counter-spinner" aria-hidden="true" />
              <span>{copy.previewLoading}</span>
            </div>
          )}

          {state.kind === "error" && (
            <Alert variant="error" size="sm">
              {state.message}
            </Alert>
          )}

          {state.kind === "image" && (
            <div className={styles.previewImageWrap}>
              {/* Local blob preview extracted strictly inside the browser */}
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={state.url}
                alt={outputName || item.entry.filename}
                className={styles.previewImage}
              />
            </div>
          )}

          {state.kind === "text" && (
            <div className={styles.previewTextWrap}>
              {state.truncated && (
                <p className={styles.previewTruncated}>{copy.previewTruncated}</p>
              )}
              <pre className={styles.previewText}>
                {state.content || copy.previewEmptyText}
              </pre>
            </div>
          )}

          {state.kind === "pdf" && (
            <PdfPagePreview
              pdf={state.blob}
              className={styles.previewPdfCanvas}
              label={copy.previewTitle}
              copy={{
                loadingPreview: copy.previewLoading,
                failedPreview: copy.previewFailed,
                previous: copy.previewPrevPage,
                next: copy.previewNextPage,
                page: copy.previewPageLabel,
              }}
            />
          )}

          {state.kind === "tooLarge" && (
            <div className={styles.previewPlaceholder}>
              <FileText size={26} aria-hidden="true" />
              <p>{copy.previewTooLarge}</p>
            </div>
          )}

          {state.kind === "binary" && (
            <div className={styles.previewPlaceholder}>
              <File size={26} aria-hidden="true" />
              <p>{copy.previewBinary}</p>
            </div>
          )}
        </div>
      </div>
    </aside>
  );
}
