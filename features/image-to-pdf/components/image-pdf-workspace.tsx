"use client";

import { useToolFile } from "@/hooks/use-tool-file";
import { useEffect, useMemo, useRef, useState } from "react";
import { Download, FileImage, Images, Plus, Trash2, Upload } from "lucide-react";
import { ToolHeader } from "@/components/cummon/tool-header";
import { ActionButton } from "@/components/ui/action-button";
import { Alert } from "@/components/ui/alert";
import { compression, prepareImage } from "../lib/prepare-image";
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
    size: "image",
    orientation: "auto",
    margin: 0,
    fill: true,
  });
  const [quality, setQuality] = useState<keyof typeof compression>("balanced");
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
    prevNoticeRef.current = "";
    setError("");
    setNotice("");
    await queue.add(files);
  }

  function handleRemoveImage(id: string, name: string) {
    setError("");
    setNotice("");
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
      const prepared = [];
      for (const image of queue.images) prepared.push(await prepareImage(image, quality));
      const bytes = await createImagePdf(prepared, options);
      downloadBlob(new Blob([bytes], { type: "application/pdf" }), "images.pdf");
      trackToolUsed("image-to-pdf");
      const doneMsg =
        copy.downloaded.replace("{pages}", String(queue.images.length)) +
        " · " +
        formatBytes(totalSourceBytes) +
        " → " +
        formatBytes(bytes.byteLength);
      setNotice(doneMsg);
      showSnackbar(doneMsg, "success");
    } catch (cause) {
      const message = cause instanceof Error ? cause.message : "";
      const localizedErr =
        locale === "en" ? message || copy.failure : (errors[message] ?? copy.failure);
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
          {queue.notice && <Alert variant="error">{queue.notice}</Alert>}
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

          <div className={local.editor}>
            <section
              className={local.settingsBar}
              aria-label={copy.settings}
              onChange={() => {
                setNotice("");
                setError("");
              }}
            >
              <h2 className={local.panelTitle}>{copy.settings}</h2>
              <Choices
                label={copy.pageSize}
                value={options.size}
                disabled={busy}
                items={[
                  ["image", copy.fitImage],
                  ["a4", "A4"],
                  ["letter", "US Letter"],
                ]}
                change={(size) => setOptions({ ...options, size })}
              />
              <p className={local.settingHint}>
                {options.size === "image"
                  ? copy.fitHelp
                  : options.size === "a4"
                    ? copy.a4Help
                    : copy.letterHelp}
              </p>
              {options.size !== "image" && (
                <>
                  <Choices
                    label={copy.orientation}
                    value={options.orientation}
                    disabled={busy}
                    items={[
                      ["auto", copy.auto],
                      ["portrait", copy.portrait],
                      ["landscape", copy.landscape],
                    ]}
                    change={(orientation) => setOptions({ ...options, orientation })}
                  />
                  <Choices
                    label={copy.placement}
                    value={options.fill ? "fill" : "contain"}
                    disabled={busy}
                    items={[
                      ["fill", copy.fill],
                      ["contain", copy.contain],
                    ]}
                    change={(value) => setOptions({ ...options, fill: value === "fill" })}
                  />
                  <p className={local.settingHint}>
                    {options.fill ? copy.cropHelp : copy.containHelp}
                  </p>
                </>
              )}
              <Choices
                label={copy.margin}
                value={String(options.margin)}
                disabled={busy}
                items={[
                  ["0", copy.none],
                  ["12", "12 pt"],
                  ["24", "24 pt"],
                  ["36", "36 pt"],
                ]}
                change={(value) => setOptions({ ...options, margin: Number(value) })}
              />
              <Choices
                label={copy.quality}
                value={quality}
                disabled={busy}
                items={[
                  ["compact", copy.compact],
                  ["balanced", copy.balanced],
                  ["high", copy.high],
                ]}
                change={setQuality}
              />
              <p className={local.settingHint}>
                {copy.compressHelp.replace("{edge}", String(compression[quality].edge))}
              </p>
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
                options={options}
                disabled={busy}
                reorder={(from, to) => {
                  setNotice("");
                  queue.reorder(from, to);
                }}
                remove={handleRemoveImage}
              />
            </section>
          </div>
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

function Choices<T extends string>({
  label,
  value,
  disabled,
  items,
  change,
}: {
  label: string;
  value: T;
  disabled: boolean;
  items: [T, string][];
  change: (value: T) => void;
}) {
  return (
    <fieldset className={local.choices} disabled={disabled}>
      <legend>{label}</legend>
      <div>
        {items.map(([key, title]) => (
          <label key={key}>
            <input
              type="radio"
              name={label}
              value={key}
              checked={key === value}
              onChange={() => change(key)}
            />
            {title}
          </label>
        ))}
      </div>
    </fieldset>
  );
}
