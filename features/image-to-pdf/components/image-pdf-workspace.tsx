"use client";

import { trackToolUsed } from "@/lib/browser/analytics";
import { useI18n } from "@/lib/i18n/context";
import { useState } from "react";
import { FileImage, Upload, Download, Trash2 } from "lucide-react";
import { DropArea } from "@/components/ui/drop-area";
import { ToolHeader } from "@/components/cummon/tool-header";
import { ActionButton } from "@/components/ui/action-button";
import { CustomSelect } from "@/components/ui/custom-select";
import { downloadBlob } from "@/lib/browser/download";
import { usePdfImages } from "../hooks/use-pdf-images";
import type { PageOptions } from "../lib/image-pdf";
import { PdfImageList } from "./pdf-image-list";
import styles from "@/styles/shared/toolkit.module.css";
import local from "../styles.module.css";

export function ImagePdfWorkspace() {
  const { locale, t } = useI18n();
  const copy = t.imagePdf;
  const errors: Record<string, string> = copy.errors;
  const queue = usePdfImages();
  const [options, setOptions] = useState<PageOptions>({
    size: "a4",
    orientation: "auto",
    margin: 24,
  });
  const [exporting, setExporting] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const busy = queue.loading || exporting;
  async function exportPdf() {
    setExporting(true);
    setError("");
    setNotice("");
    try {
      const { createImagePdf } = await import("../lib/image-pdf");
      const bytes = await createImagePdf(queue.images, options);
      downloadBlob(new Blob([bytes], { type: "application/pdf" }), "images.pdf");
      trackToolUsed("image-to-pdf");
      setNotice(
        copy.downloaded.replace("{pages}", String(queue.images.length))
      );
    } catch (cause) {
      const message = cause instanceof Error ? cause.message : "";
      setError(locale === "en" ? message || copy.failure : errors[message] ?? copy.failure);
    } finally {
      setExporting(false);
    }
  }
  return (
    <div className={`workspace-page page-width ${styles.toolkit}`}>
      <ToolHeader toolSlug="image-to-pdf" title="Image to PDF" icon={<FileImage size={24} />} />
      <div className={!queue.images.length ? "drop-stage" : undefined}>
        <DropArea
          variant={!queue.images.length ? "stacked" : "inline"}
          iconTone="lime"
          label={copy.fileLabel}
          title={copy.dropTitle}
          description={copy.dropDesc}
          accept="image/jpeg,image/png,.jpg,.jpeg,.png"
          multiple
          buttonLabel={copy.add}
          buttonIcon={<Upload size={15} />}
          loading={queue.loading}
          disabled={exporting}
          onFiles={(files) => {
            setError("");
            setNotice("");
            void queue.add(files);
          }}
        />
      </div>
      <p className={`${styles.hint} ${styles.section}`}>
        {copy.limits}
      </p>
      <section
        className={`${styles.panel} ${styles.section} ${local.settings}`}
        aria-label={copy.settings}
      >
        <div className={local.settingsHeading}>
          <h2>{copy.pageSettings}</h2>
          <p className={styles.hint}>{copy.settingsHint}</p>
        </div>
        <div className={local.settingsGrid}>
          <div className={local.settingField}>
            <CustomSelect
              layout="stacked"
              label={copy.pageSize}
              value={options.size}
              disabled={busy}
              onChange={(value) =>
                setOptions((prev) => ({ ...prev, size: value as PageOptions["size"] }))
              }
              options={[
                { value: "a4", label: "A4" },
                { value: "letter", label: "US Letter" },
                { value: "image", label: copy.fitImage },
              ]}
            />
            <p className={styles.hint}>
              {options.size === "image"
                ? copy.fitHelp
                : options.size === "a4"
                  ? copy.a4Help
                  : copy.letterHelp}
            </p>
          </div>
          <div className={local.settingField}>
            <CustomSelect
              layout="stacked"
              label={copy.orientation}
              value={options.orientation}
              disabled={busy || options.size === "image"}
              onChange={(value) =>
                setOptions((prev) => ({
                  ...prev,
                  orientation: value as PageOptions["orientation"],
                }))
              }
              options={[
                { value: "auto", label: copy.auto },
                { value: "portrait", label: copy.portrait },
                { value: "landscape", label: copy.landscape },
              ]}
            />
            <p className={styles.hint}>
              {options.size === "image"
                ? copy.orientationHelp
                : copy.autoHelp}
            </p>
          </div>
          <div className={local.settingField}>
            <CustomSelect
              layout="stacked"
              label={copy.margin}
              value={String(options.margin)}
              disabled={busy}
              onChange={(value) =>
                setOptions((prev) => ({ ...prev, margin: Number(value) }))
              }
              options={[
                { value: "0", label: copy.none },
                { value: "12", label: copy.small },
                { value: "24", label: copy.normal },
                { value: "36", label: copy.wide },
              ]}
            />
            <p className={styles.hint}>{copy.marginHelp}</p>
          </div>
        </div>
        <div className={local.settingsFooter}>
          <p className={styles.hint}>
            {copy.fit}
          </p>
          <div className={local.settingsActions}>
            <ActionButton
              variant="primary"
              loading={exporting}
              disabled={!queue.images.length || queue.loading}
              onClick={exportPdf}
            >
              <Download size={15} /> {copy.download.replace("{pages}", String(queue.images.length))}
            </ActionButton>
            <ActionButton
              variant="danger"
              disabled={busy || !queue.images.length}
              onClick={() => {
                queue.clear();
                setError("");
                setNotice("");
              }}
            >
              <Trash2 size={15} /> {copy.clear}
            </ActionButton>
          </div>
        </div>
      </section>
      <PdfImageList
        images={queue.images}
        disabled={busy}
        move={queue.move}
        remove={queue.remove}
      />
      {error && (
        <p className={`${styles.notice} ${styles.error}`} role="alert">
          {error}
        </p>
      )}
      <p className={styles.notice} role="status">
        {notice ||
          queue.notice ||
          copy.empty}
      </p>
    </div>
  );
}
