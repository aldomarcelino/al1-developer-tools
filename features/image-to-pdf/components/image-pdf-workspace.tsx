"use client";

import { useToolFile } from "@/hooks/use-tool-file";
import { useEffect, useMemo, useRef, useState } from "react";
import {
  Download,
  FileImage,
  Images,
  Plus,
  Trash2,
  Upload,
} from "lucide-react";
import { ToolHeader } from "@/components/cummon/tool-header";
import { ActionButton } from "@/components/ui/action-button";
import { Alert } from "@/components/ui/alert";
import { CustomSelect } from "@/components/ui/custom-select";
import { DropArea } from "@/components/ui/drop-area";
import { Snackbar } from "@/components/ui/snackbar";
import { useSnackbar } from "@/hooks/use-snackbar";
import { trackToolUsed } from "@/lib/browser/analytics";
import { downloadBlob } from "@/lib/browser/download";
import { formatBytes } from "@/lib/format/file-size";
import { useI18n } from "@/lib/i18n/context";
import { usePdfImages } from "../hooks/use-pdf-images";
import type { PageOptions } from "../lib/image-pdf";
import local from "../styles.module.css";
import { PdfImageList } from "./pdf-image-list";

export function ImagePdfWorkspace() {
  const { locale, t } = useI18n();
  const copy = t.imagePdf;
  const errors: Record<string, string> = copy.errors;
  const queue = usePdfImages();
  const { snackbar, showSnackbar, dismissSnackbar } = useSnackbar();

  const [options, setOptions] = useState<PageOptions>({
    size: "a4",
    orientation: "auto",
    margin: 24,
  });
  const [exporting, setExporting] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const addMoreInputRef = useRef<HTMLInputElement | null>(null);
  const prevNoticeRef = useRef("");

  const busy = queue.loading || exporting;

  const totalSourceBytes = useMemo(
    () => queue.images.reduce((acc, img) => acc + img.sourceBytes, 0),
    [queue.images]
  );

  useEffect(() => {
    if (queue.notice && queue.notice !== prevNoticeRef.current) {
      prevNoticeRef.current = queue.notice;
      showSnackbar(queue.notice, "info");
    }
  }, [queue.notice, showSnackbar]);

  async function handleAddFiles(files: File[]) {
    setError("");
    setNotice("");
    await queue.add(files);
  }

  function handleRemoveImage(id: string, name: string) {
    queue.remove(id);
    showSnackbar(copy.removedMsg.replace("{name}", name), "info");
  }

  function handleClearAll() {
    queue.clear();
    setError("");
    setNotice("");
    prevNoticeRef.current = "";
    showSnackbar(copy.clearedMsg, "info");
  }

  async function exportPdf() {
    setExporting(true);
    setError("");
    setNotice("");
    try {
      const { createImagePdf } = await import("../lib/image-pdf");
      const bytes = await createImagePdf(queue.images, options);
      downloadBlob(new Blob([bytes], { type: "application/pdf" }), "images.pdf");
      trackToolUsed("image-to-pdf");
      const doneMsg = copy.downloaded.replace("{pages}", String(queue.images.length));
      setNotice(doneMsg);
      showSnackbar(doneMsg, "success");
    } catch (cause) {
      const message = cause instanceof Error ? cause.message : "";
      const localizedErr =
        locale === "en" ? message || copy.failure : errors[message] ?? copy.failure;
      setError(localizedErr);
      showSnackbar(localizedErr, "error");
    } finally {
      setExporting(false);
    }
  }

  useToolFile("image-to-pdf", (file) => void handleAddFiles([file]));

  return (
    <div className={`workspace-page page-width ${local.scope}`}>
      <ToolHeader
        toolSlug="image-to-pdf"
        title="Image to PDF"
        icon={<FileImage size={24} />}
      />

      {!queue.images.length ? (
        <div className="drop-stage">
          <DropArea
            variant="stacked"
            iconTone="lime"
            fileKind="image"
            label={copy.fileLabel}
            title={copy.dropTitle}
            description={copy.dropDesc}
            hint={copy.limits}
            privacyLabel={copy.privacyNote}
            accept="image/jpeg,image/png,.jpg,.jpeg,.png"
            multiple
            buttonLabel={copy.add}
            buttonIcon={<Upload size={15} />}
            loading={queue.loading}
            disabled={exporting}
            onFiles={(files) => void handleAddFiles(files)}
          />
          {error && (
            <div className={local.dropErrorWrap}>
              <Alert variant="error" onDismiss={() => setError("")}>
                {error}
              </Alert>
            </div>
          )}
        </div>
      ) : (
        <div className={local.workspaceBody}>
          {/* Top Queue Summary Bar */}
          <div className={local.topBar}>
            <div className={local.topBarMeta}>
              <div className={local.topBarIcon} aria-hidden="true">
                <Images size={19} />
              </div>
              <div className={local.topBarText}>
                <div className={local.topBarTitle}>
                  {copy.pagesCount.replace("{n}", String(queue.images.length))}
                </div>
                <div className={local.topBarSub}>{formatBytes(totalSourceBytes)}</div>
              </div>
            </div>

            <div className={local.actionsGroup}>
              <input
                ref={addMoreInputRef}
                type="file"
                accept="image/jpeg,image/png,.jpg,.jpeg,.png"
                multiple
                style={{ display: "none" }}
                onChange={(e) => {
                  const list = e.target.files ? Array.from(e.target.files) : [];
                  if (list.length > 0) void handleAddFiles(list);
                  e.target.value = "";
                }}
              />
              <ActionButton
                variant="secondary"
                size="sm"
                loading={queue.loading}
                disabled={busy || queue.images.length >= 20}
                onClick={() => addMoreInputRef.current?.click()}
              >
                <Plus size={15} /> {copy.add}
              </ActionButton>
              <ActionButton
                variant="secondary"
                size="sm"
                dangerHover
                disabled={busy}
                onClick={handleClearAll}
              >
                <Trash2 size={14} /> {copy.clear}
              </ActionButton>
            </div>
          </div>

          {/* Single-Row Page Settings & Export Bar */}
          <section className={local.settingsBar} aria-label={copy.settings}>
            <div className={local.settingsGroup}>
              <CustomSelect
                variant="basic"
                layout="side"
                label={copy.pageSize}
                ariaLabel={copy.pageSize}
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

              <CustomSelect
                variant="basic"
                layout="side"
                label={copy.orientation}
                ariaLabel={copy.orientation}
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

              <CustomSelect
                variant="basic"
                layout="side"
                label={copy.margin}
                ariaLabel={copy.margin}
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
            </div>

            <div className={local.settingsAction}>
              <ActionButton
                variant="primary"
                loading={exporting}
                disabled={!queue.images.length || queue.loading}
                onClick={exportPdf}
              >
                <Download size={15} />{" "}
                {copy.download.replace("{pages}", String(queue.images.length))}
              </ActionButton>
            </div>
          </section>

          {/* Pages & Order Editor */}
          <section className={local.panel} aria-label={copy.order}>
            <div className={local.panelHeader}>
              <h2 className={local.panelTitle}>
                <span className={`${local.geoAccent} ${local.accentGreen}`} />
                <Images size={16} />
                {copy.order}
                <span className={local.countBadge}>{queue.images.length}</span>
              </h2>
              {queue.images.length > 1 && (
                <p className={local.settingHint}>{copy.dragHint}</p>
              )}
            </div>

            <PdfImageList
              images={queue.images}
              disabled={busy}
              reorder={queue.reorder}
              remove={handleRemoveImage}
            />
          </section>

          {/* Inline status/validation alerts placed below the two-column workspace */}
          {(error || notice || queue.notice) && (
            <div className={local.alertsStack}>
              {error && (
                <Alert variant="error" onDismiss={() => setError("")}>
                  {error}
                </Alert>
              )}
              {!error && notice && (
                <Alert variant="success" onDismiss={() => setNotice("")}>
                  {notice}
                </Alert>
              )}
              {!error && !notice && queue.notice && (
                <Alert variant="info">{queue.notice}</Alert>
              )}
            </div>
          )}
        </div>
      )}

      <Snackbar snackbar={snackbar} onDismiss={dismissSnackbar} />
    </div>
  );
}
