"use client";

import { useShortcutModifier } from "@/hooks/use-shortcut-modifier";
import { formatMessage } from "@/lib/i18n/format-message";
import { useCallback, useEffect, useRef, useState } from "react";
import {
  Aperture,
  ClipboardPaste,
  Download,
  Image as ImageIcon,
  MapPin,
  ShieldCheck,
  Trash2,
  Upload,
} from "lucide-react";
import { ToolHeader } from "@/components/cummon/tool-header";
import { ActionButton } from "@/components/ui/action-button";
import { Alert } from "@/components/ui/alert";
import { DropArea } from "@/components/ui/drop-area";
import { Snackbar } from "@/components/ui/snackbar";
import { useSnackbar } from "@/hooks/use-snackbar";
import { useToolFile } from "@/hooks/use-tool-file";
import { trackToolUsed } from "@/lib/browser/analytics";
import { downloadBlob } from "@/lib/browser/download";
import { loadImage, MAX_IMAGE_BYTES } from "@/lib/browser/image-codec";
import { formatBytes } from "@/lib/format/file-size";
import { useI18n } from "@/lib/i18n/context";
import {
  applyOrientationTransform,
  buildCleanJpeg,
  cleanJpegFilename,
  type CleanJpegResult,
} from "../lib/jpeg-cleaner";
import { parseJpegMetadata, type JpegMetadataReport } from "../lib/jpeg-metadata";
import styles from "../styles.module.css";

type LoadedPhoto = {
  name: string;
  size: number;
  url: string;
  bytes: Uint8Array;
  report: JpegMetadataReport;
};

export function ExifWorkspace() {
  const { t } = useI18n();
  const copy = t.exifViewerRemover;
  const modifier = useShortcutModifier();
  const { snackbar, showSnackbar, dismissSnackbar } = useSnackbar();

  const [photo, setPhoto] = useState<LoadedPhoto | null>(null);
  const [cleanResult, setCleanResult] = useState<CleanJpegResult | null>(null);
  const [loading, setLoading] = useState(false);
  const [cleaning, setCleaning] = useState(false);
  const [error, setError] = useState("");

  const replaceInputRef = useRef<HTMLInputElement>(null);
  const loadVersionRef = useRef(0);

  useEffect(() => {
    return () => {
      if (photo) URL.revokeObjectURL(photo.url);
    };
  }, [photo]);

  const openJpegFile = useCallback(
    async (file: File) => {
      const version = ++loadVersionRef.current;
      setLoading(true);
      setError("");
      setCleanResult(null);

      let objectUrl = "";
      try {
        if (file.name && !/\.(jpe?g)$/i.test(file.name)) {
          throw new Error(copy.invalidExtensionError);
        }
        if (!file.size || file.size > MAX_IMAGE_BYTES) {
          throw new Error(copy.tooLargeError);
        }

        const bytes = new Uint8Array(await file.arrayBuffer());
        const report = parseJpegMetadata(bytes);

        objectUrl = URL.createObjectURL(file);
        await loadImage(objectUrl);

        if (loadVersionRef.current !== version) {
          URL.revokeObjectURL(objectUrl);
          return;
        }

        setPhoto({
          name: file.name || "photo.jpg",
          size: file.size,
          url: objectUrl,
          bytes,
          report,
        });
        showSnackbar(copy.loadedToast, "success");
      } catch (err) {
        if (objectUrl) URL.revokeObjectURL(objectUrl);
        if (loadVersionRef.current !== version) return;
        const msg =
          err instanceof Error
            ? err.message.includes("40 megapixels")
              ? copy.pixelLimitError
              : err.message
            : copy.invalidJpegError;
        setError(msg);
        showSnackbar(msg, "error");
      } finally {
        if (loadVersionRef.current === version) setLoading(false);
      }
    },
    [
      copy.invalidExtensionError,
      copy.invalidJpegError,
      copy.loadedToast,
      copy.pixelLimitError,
      copy.tooLargeError,
      showSnackbar,
    ]
  );

  useToolFile("exif-viewer-remover", (file) => {
    void openJpegFile(file);
  });

  const handleFiles = useCallback(
    (files: File[]) => {
      if (!files.length) return;
      if (files.length > 1) {
        setError(copy.multiFileError);
        showSnackbar(copy.multiFileError, "error");
        return;
      }
      void openJpegFile(files[0]);
    },
    [copy.multiFileError, openJpegFile, showSnackbar]
  );

  useEffect(() => {
    const onPaste = (event: ClipboardEvent) => {
      const items = event.clipboardData?.items;
      if (!items?.length) return;
      const jpegItem = Array.from(items).find((item) => item.type === "image/jpeg");
      if (!jpegItem) return;
      const file = jpegItem.getAsFile();
      if (!file) return;
      event.preventDefault();
      const named =
        file.name && /\.(jpe?g)$/i.test(file.name)
          ? file
          : new File([file], "pasted-photo.jpg", { type: "image/jpeg" });
      void openJpegFile(named);
    };
    window.addEventListener("paste", onPaste);
    return () => window.removeEventListener("paste", onPaste);
  }, [openJpegFile]);

  const handlePasteButton = async () => {
    if (!navigator.clipboard?.read) {
      showSnackbar(formatMessage(copy.clipboardDeniedError, { modifier }), "error");
      return;
    }
    try {
      const items = await navigator.clipboard.read();
      for (const item of items) {
        if (item.types.includes("image/jpeg")) {
          const blob = await item.getType("image/jpeg");
          await openJpegFile(
            new File([blob], "clipboard-photo.jpg", { type: "image/jpeg" })
          );
          return;
        }
      }
      showSnackbar(copy.clipboardEmptyError, "error");
    } catch {
      showSnackbar(formatMessage(copy.clipboardDeniedError, { modifier }), "error");
    }
  };

  const reencodeWithOrientation = useCallback(
    async (orientation: number, sofWidth: number, sofHeight: number) => {
      if (!photo) throw new Error("No photo loaded.");
      const swaps = orientation >= 5 && orientation <= 8;
      const outW = swaps ? sofHeight : sofWidth;
      const outH = swaps ? sofWidth : sofHeight;

      const canvas = document.createElement("canvas");
      canvas.width = outW;
      canvas.height = outH;
      const ctx = canvas.getContext("2d");
      if (!ctx) throw new Error("Could not initialize 2D canvas context.");

      const blob = new Blob([new Uint8Array(photo.bytes)], { type: "image/jpeg" });
      let usedBitmap = false;
      if (typeof createImageBitmap === "function") {
        try {
          const bitmap = await createImageBitmap(blob, { imageOrientation: "none" });
          try {
            applyOrientationTransform(ctx, orientation, sofWidth, sofHeight);
            ctx.drawImage(bitmap, 0, 0);
            usedBitmap = true;
          } finally {
            bitmap.close();
          }
        } catch {
          usedBitmap = false;
        }
      }

      if (!usedBitmap) {
        const img = await loadImage(photo.url);
        ctx.drawImage(img, 0, 0, outW, outH);
      }

      const outBlob = await new Promise<Blob | null>((resolve) =>
        canvas.toBlob(resolve, "image/jpeg", 0.95)
      );
      if (!outBlob) throw new Error("Failed to encode normalized JPEG.");
      return new Uint8Array(await outBlob.arrayBuffer());
    },
    [photo]
  );

  const handleDownloadClean = async () => {
    if (!photo) return;
    setCleaning(true);
    setError("");
    try {
      const result = await buildCleanJpeg(photo.bytes, reencodeWithOrientation);
      setCleanResult(result);
      downloadBlob(
        new Blob([new Uint8Array(result.bytes)], { type: "image/jpeg" }),
        cleanJpegFilename(photo.name)
      );
      trackToolUsed("exif-viewer-remover");
      showSnackbar(copy.cleanSuccessToast, "success");
    } catch (err) {
      const msg = err instanceof Error ? err.message : copy.invalidJpegError;
      setError(msg);
      showSnackbar(msg, "error");
    } finally {
      setCleaning(false);
    }
  };

  const report = photo?.report;
  const needsOrientationNormalization =
    report?.orientation !== undefined && report.orientation >= 2 && report.orientation <= 8;

  const detectedBlocks: Array<{ label: string; sensitive: boolean }> = report
    ? [
        ...(report.hasExif ? [{ label: "EXIF", sensitive: false }] : []),
        ...(report.hasGps ? [{ label: "GPS", sensitive: true }] : []),
        ...(report.hasThumbnail ? [{ label: "Thumbnail", sensitive: false }] : []),
        ...(report.hasXmp ? [{ label: "XMP", sensitive: false }] : []),
        ...(report.hasIptc ? [{ label: "IPTC", sensitive: false }] : []),
        ...(report.hasComment ? [{ label: "COM", sensitive: false }] : []),
      ]
    : [];

  return (
    <div className={`workspace-page page-width ${styles.scope}`}>
      <ToolHeader title={copy.title} icon={<Aperture size={24} />} />

      <input
        ref={replaceInputRef}
        type="file"
        accept=".jpg,.jpeg,image/jpeg"
        hidden
        onChange={(e) => {
          const list = e.target.files ? Array.from(e.target.files) : [];
          e.target.value = "";
          handleFiles(list);
        }}
      />

      {!photo || !report ? (
        <div className="drop-stage">
          <DropArea
            variant="stacked"
            iconTone="lime"
            fileKind="image"
            title={formatMessage(copy.dropTitle, { modifier })}
            description={copy.dropDescription}
            hint={copy.dropHint}
            accept=".jpg,.jpeg,image/jpeg"
            buttonLabel={copy.chooseFile}
            buttonIcon={<Upload size={15} />}
            loading={loading}
            onFiles={handleFiles}
            actions={
              <ActionButton
                variant="secondary"
                disabled={loading}
                onClick={handlePasteButton}
              >
                <ClipboardPaste size={15} />
                {copy.pasteButton}
              </ActionButton>
            }
          />
          {error ? (
            <div style={{ marginTop: 14 }}>
              <Alert variant="error">{error}</Alert>
            </div>
          ) : null}
        </div>
      ) : (
        <div className={styles.workspace}>
          <div className={styles.topBar}>
            <div className={styles.topBarGroup}>
              <span className={styles.fileBadge}>
                <span className={styles.fileBadgeIcon} aria-hidden="true">
                  <ImageIcon size={13} />
                </span>
                {photo.name} · {formatBytes(photo.size)}
              </span>
              <ActionButton
                variant="secondary"
                size="sm"
                disabled={cleaning}
                onClick={() => replaceInputRef.current?.click()}
              >
                <Upload size={14} />
                {copy.replaceFile}
              </ActionButton>
            </div>

            <div className={styles.topBarGroup}>
              <ActionButton
                variant="primary"
                size="sm"
                loading={cleaning}
                onClick={handleDownloadClean}
              >
                <Download size={14} />
                {cleaning ? copy.cleaning : copy.downloadClean}
              </ActionButton>
              <ActionButton
                variant="danger"
                size="sm"
                disabled={cleaning}
                onClick={() => {
                  setPhoto(null);
                  setCleanResult(null);
                  setError("");
                  showSnackbar(copy.clearedToast, "info");
                }}
              >
                <Trash2 size={14} />
                {copy.clear}
              </ActionButton>
            </div>
          </div>

          <div className={styles.layoutGrid}>
            <section className={styles.card} aria-label={copy.previewSectionTitle}>
              <div className={styles.cardHeader}>
                <span className={styles.cardTitleGroup}>
                  <span className={`${styles.partDot} ${styles.partDotPreview}`} aria-hidden="true" />
                  <h2>{copy.previewSectionTitle}</h2>
                </span>
              </div>

              <div className={styles.cardBody}>
                <div className={styles.previewFrame}>
                  {/* eslint-disable-next-line @next/next/no-img-element -- Local JPEG preview stays in browser memory. */}
                  <img src={photo.url} alt={photo.name} className={styles.previewImg} />
                </div>

                <div className={styles.quickStats}>
                  <div className={styles.statItem}>
                    <span className={styles.statLabel}>{copy.dimensionsLabel}</span>
                    <span className={styles.statValue}>
                      {report.visualWidth}×{report.visualHeight}
                    </span>
                  </div>
                  <div className={styles.statItem}>
                    <span className={styles.statLabel}>{copy.fileSizeLabel}</span>
                    <span className={styles.statValue}>{formatBytes(photo.size)}</span>
                  </div>
                  <div className={styles.statItem}>
                    <span className={styles.statLabel}>{copy.iccLabel}</span>
                    <span className={styles.statValue}>
                      {report.hasIccProfile
                        ? copy.iccPresent.replace("{desc}", report.iccDescription || copy.iccEmbedded)
                        : copy.iccMissing}
                    </span>
                  </div>
                </div>

                {needsOrientationNormalization && (
                  <Alert variant="info">{copy.orientationReencodeNotice}</Alert>
                )}

                {cleanResult && (
                  <Alert variant="success" title={copy.cleanSummaryTitle}>
                    <ul className={styles.cleanList}>
                      <li>
                        {cleanResult.removedCategories.length
                          ? `${copy.cleanRemovedPrefix}: ${cleanResult.removedCategories.join(", ")}`
                          : copy.cleanNoneRemoved}
                      </li>
                      {cleanResult.iccPreserved && <li>{copy.cleanIccKept}</li>}
                      <li>
                        {cleanResult.reencoded
                          ? copy.cleanReencodedNote
                          : copy.cleanLosslessNote}
                      </li>
                      <li>{copy.cleanVerifiedNote}</li>
                    </ul>
                  </Alert>
                )}
              </div>
            </section>

            <section className={styles.card} aria-label={copy.metadataSectionTitle}>
              <div className={styles.cardHeader}>
                <span className={styles.cardTitleGroup}>
                  <span className={`${styles.partDot} ${styles.partDotMetadata}`} aria-hidden="true" />
                  <h2>{copy.metadataSectionTitle}</h2>
                </span>
              </div>

              <div className={styles.cardBody}>
                {report.hasGps && report.gps && (
                  <Alert
                    variant="warning"
                    title={copy.gpsAlertTitle}
                    icon={<MapPin size={16} />}
                  >
                    {copy.gpsAlertBody}
                  </Alert>
                )}

                {report.metadataParseError && (
                  <Alert variant="error" title={copy.parseErrorTitle}>
                    {copy.parseErrorBody}
                  </Alert>
                )}

                {!report.hasAnyMetadata && !report.metadataParseError && (
                  <Alert
                    variant="success"
                    title={copy.noMetadataTitle}
                    icon={<ShieldCheck size={16} />}
                  >
                    {copy.noMetadataBody}
                  </Alert>
                )}

                {detectedBlocks.length > 0 && (
                  <div className={styles.badgeList} aria-label={copy.detectedBlocks}>
                    {detectedBlocks.map((b) => (
                      <span
                        key={b.label}
                        className={styles.badge}
                        data-sensitive={b.sensitive}
                      >
                        {b.label}
                      </span>
                    ))}
                  </div>
                )}

                <dl className={styles.metaGrid}>
                  <div className={styles.metaRow}>
                    <dt>{copy.cameraMake}</dt>
                    <dd>{report.make ?? copy.notAvailable}</dd>
                  </div>
                  <div className={styles.metaRow}>
                    <dt>{copy.cameraModel}</dt>
                    <dd>{report.model ?? copy.notAvailable}</dd>
                  </div>
                  <div className={styles.metaRow}>
                    <dt>{copy.captureTime}</dt>
                    <dd>{report.dateTime ?? copy.notAvailable}</dd>
                  </div>
                  <div className={styles.metaRow}>
                    <dt>{copy.orientation}</dt>
                    <dd>{report.orientationLabel ?? copy.notAvailable}</dd>
                  </div>
                  <div className={styles.metaRow}>
                    <dt>{copy.gpsCoords}</dt>
                    <dd>
                      {report.gps
                        ? `${report.gps.latitude.toFixed(6)}, ${report.gps.longitude.toFixed(6)}`
                        : copy.notAvailable}
                    </dd>
                  </div>
                  <div className={styles.metaRow}>
                    <dt>{copy.software}</dt>
                    <dd>{report.software ?? copy.notAvailable}</dd>
                  </div>
                  {report.commentPreview && (
                    <div className={styles.metaRow}>
                      <dt>{copy.comment}</dt>
                      <dd>{report.commentPreview}</dd>
                    </div>
                  )}
                </dl>
              </div>
            </section>
          </div>

          {error ? <Alert variant="error">{error}</Alert> : null}
        </div>
      )}

      <Snackbar snackbar={snackbar} onDismiss={dismissSnackbar} />
    </div>
  );
}
