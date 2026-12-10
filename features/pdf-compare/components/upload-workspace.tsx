"use client";

import { useRef } from "react";
import { ArrowLeftRight, Lock, Sparkles, Trash2, Upload } from "lucide-react";
import { ActionButton } from "@/components/ui/action-button";
import { DropArea } from "@/components/ui/drop-area";
import { formatBytes } from "@/lib/format/file-size";
import { useI18n } from "@/lib/i18n/context";
import type { Dictionary } from "@/lib/i18n/dictionaries";
import type { DocumentSide } from "../hooks/use-pdf-compare";
import type { PdfFileMeta } from "../types";

type PdfCompareCopy = Dictionary["pdfCompare"];
import styles from "../styles.module.css";

const privacyByLocale = {
  en: "Your file stays on this device",
  id: "File Anda tetap di perangkat ini",
} as const;

type Props = {
  copy: PdfCompareCopy;
  metaA: PdfFileMeta | null;
  metaB: PdfFileMeta | null;
  busy: boolean;
  onSelectFile: (side: DocumentSide, file: File) => void;
  onSelectBoth: (fileA: File, fileB: File) => void;
  onRemoveFile: (side: DocumentSide) => void;
  onSwap: () => void;
  onLoadSample: () => void;
};

function GeometricDocIllustration({ variant }: { variant: "original" | "revised" }) {
  return (
    <svg
      width="28"
      height="28"
      viewBox="0 0 28 28"
      fill="none"
      aria-hidden="true"
    >
      <rect
        x="4"
        y="3"
        width="16"
        height="21"
        rx="4"
        fill="var(--surface)"
        stroke="var(--ink)"
        strokeWidth="1.6"
      />
      <line
        x1="8"
        y1="9"
        x2="16"
        y2="9"
        stroke="var(--ink)"
        strokeWidth="1.6"
        strokeLinecap="round"
      />
      <line
        x1="8"
        y1="13.5"
        x2="15"
        y2="13.5"
        stroke="var(--ink)"
        strokeWidth="1.6"
        strokeLinecap="round"
      />
      {variant === "original" ? (
        <circle
          cx="20.5"
          cy="19.5"
          r="5"
          fill="var(--palette-lime)"
          stroke="var(--ink)"
          strokeWidth="1.6"
        />
      ) : (
        <rect
          x="15.5"
          y="14.5"
          width="9"
          height="9"
          rx="2.5"
          fill="var(--palette-lilac)"
          stroke="var(--ink)"
          strokeWidth="1.6"
        />
      )}
    </svg>
  );
}

function DocumentSlot({
  side,
  label,
  description,
  meta,
  copy,
  busy,
  onSelectFile,
  onSelectBoth,
  onRemoveFile,
}: {
  side: DocumentSide;
  label: string;
  description: string;
  meta: PdfFileMeta | null;
  copy: PdfCompareCopy;
  busy: boolean;
  onSelectFile: (side: DocumentSide, file: File) => void;
  onSelectBoth: (fileA: File, fileB: File) => void;
  onRemoveFile: (side: DocumentSide) => void;
}) {
  const { locale } = useI18n();
  const privacyLabel = privacyByLocale[locale];
  const replaceRef = useRef<HTMLInputElement>(null);

  const handleFiles = (files: File[]) => {
    if (files.length >= 2) {
      onSelectBoth(files[0], files[1]);
    } else if (files.length === 1) {
      onSelectFile(side, files[0]);
    }
  };

  if (!meta) {
    return (
      <DropArea
        variant="stacked"
        title={label}
        description={description}
        icon={<GeometricDocIllustration variant={side === "A" ? "original" : "revised"} />}
        iconTone={side === "A" ? "lime" : "lilac"}
        accept=".pdf,application/pdf"
        multiple
        buttonLabel={copy.browseFile}
        buttonVariant={side === "A" ? "secondary" : "primary"}
        disabled={busy}
        privacyLabel={privacyLabel}
        onFiles={handleFiles}
        className={styles.geoDropArea}
      />
    );
  }

  return (
    <section className={styles.selectedPanel} aria-label={label}>
      <input
        ref={replaceRef}
        type="file"
        accept=".pdf,application/pdf"
        hidden
        onChange={(e) => {
          const files = e.target.files ? Array.from(e.target.files) : [];
          e.target.value = "";
          handleFiles(files);
        }}
      />
      <div className={styles.selectedHeader}>
        <span className={styles.sideBadge} data-side={side}>
          {side} · {label}
        </span>
        <span className={styles.privacyMini}>
          <Lock size={11} aria-hidden="true" />
          {privacyLabel}
        </span>
      </div>

      <div className={styles.selectedCard}>
        {meta.thumbnailUrl ? (
          // eslint-disable-next-line @next/next/no-img-element -- Local data URL thumbnail
          <img src={meta.thumbnailUrl} alt={meta.name} className={styles.thumbImg} />
        ) : (
          <div className={styles.thumbImg} />
        )}
        <div className={styles.fileInfo}>
          <span className={styles.fileName} title={meta.name}>
            {meta.name}
          </span>
          <span className={styles.fileMeta}>
            {formatBytes(meta.size)} ·{" "}
            {(meta.pageCount === 1 ? copy.pagesSingular : copy.pagesPlural).replace(
              "{n}",
              String(meta.pageCount),
            )}
          </span>
          <div className={styles.cardActions}>
            <ActionButton
              variant="secondary"
              disabled={busy}
              onClick={() => replaceRef.current?.click()}
            >
              <Upload size={13} />
              {copy.replaceFile}
            </ActionButton>
            <ActionButton
              variant="ghost"
              disabled={busy}
              onClick={() => onRemoveFile(side)}
            >
              <Trash2 size={13} />
              {copy.removeFile}
            </ActionButton>
          </div>
        </div>
      </div>
    </section>
  );
}

export function UploadWorkspace({
  copy,
  metaA,
  metaB,
  busy,
  onSelectFile,
  onSelectBoth,
  onRemoveFile,
  onSwap,
  onLoadSample,
}: Props) {
  return (
    <div className={styles.root}>
      <div className={styles.uploadGrid}>
        <DocumentSlot
          side="A"
          label={copy.originalLabel}
          description={copy.originalDesc}
          meta={metaA}
          copy={copy}
          busy={busy}
          onSelectFile={onSelectFile}
          onSelectBoth={onSelectBoth}
          onRemoveFile={onRemoveFile}
        />

        <div className={styles.swapColumn}>
          <span className={styles.connectorLine} aria-hidden="true" />
          <ActionButton
            variant="secondary"
            disabled={busy || (!metaA && !metaB)}
            onClick={onSwap}
            aria-label={copy.swapDocs}
            className={styles.swapBtn}
          >
            <ArrowLeftRight size={15} />
            <span>{copy.swapDocs}</span>
          </ActionButton>
          <span className={styles.connectorLine} aria-hidden="true" />
        </div>

        <DocumentSlot
          side="B"
          label={copy.revisedLabel}
          description={copy.revisedDesc}
          meta={metaB}
          copy={copy}
          busy={busy}
          onSelectFile={onSelectFile}
          onSelectBoth={onSelectBoth}
          onRemoveFile={onRemoveFile}
        />
      </div>

      <div className={styles.sampleBar}>
        <div className={styles.sampleCopy}>
          <span className={styles.sampleDot} aria-hidden="true" />
          <span>{copy.dropHint}</span>
        </div>
        <ActionButton variant="secondary" disabled={busy} onClick={onLoadSample}>
          <Sparkles size={14} />
          {copy.trySample}
        </ActionButton>
      </div>
    </div>
  );
}
