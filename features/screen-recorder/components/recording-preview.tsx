"use client";

import React, { useRef, useState } from "react";
import { Camera, Download, Scissors, Trash2, Upload } from "lucide-react";
import { ActionButton } from "@/components/ui/action-button";
import { Alert } from "@/components/ui/alert";
import { StatTile } from "@/components/ui/stat-tile";
import { Snackbar } from "@/components/ui/snackbar";
import { useSnackbar } from "@/hooks/use-snackbar";
import { downloadBlob } from "@/lib/browser/download";
import { useI18n } from "@/lib/i18n/context";
import { extractVideoFrameAsPng } from "../lib/extract-frame";
import { formatDuration } from "../lib/format-time";
import { formatBytes } from "../lib/format-bytes";
import styles from "../studio.module.css";

interface RecordingPreviewProps {
  previewUrl: string;
  duration: number;
  fileSize: number;
  mimeType: string;
  extension: "webm" | "mp4";
  onDownload: () => void;
  onLoadAnother: () => void;
  onEdit?: () => void;
  onReset: () => void;
}

export function RecordingPreview({
  previewUrl,
  duration,
  fileSize,
  mimeType,
  extension,
  onDownload,
  onLoadAnother,
  onEdit,
  onReset,
}: RecordingPreviewProps) {
  const { t } = useI18n();
  const { snackbar, showSnackbar, dismissSnackbar } = useSnackbar();
  const videoRef = useRef<HTMLVideoElement>(null);
  const capturingRef = useRef(false);
  const [playbackError, setPlaybackError] = useState(false);
  const [extractingFrame, setExtractingFrame] = useState(false);
  const [frameNotice, setFrameNotice] = useState<{
    kind: "success" | "error";
    message: string;
  } | null>(null);
  const [mediaDuration, setMediaDuration] = useState<number | null>(null);
  const [resolution, setResolution] = useState<{ width: number; height: number } | null>(
    null
  );

  const displayDuration = mediaDuration !== null ? mediaDuration : duration;
  const copy = t.screenRecorder.preview;
  const workspaceCopy = t.recorderWorkspace;

  async function handleCaptureFrame() {
    if (capturingRef.current) return;
    const video = videoRef.current;
    if (!video || playbackError || video.readyState < 2) {
      setFrameNotice({ kind: "error", message: copy.frameNotReady });
      showSnackbar(copy.frameNotReady, "error");
      return;
    }

    capturingRef.current = true;
    setExtractingFrame(true);
    setFrameNotice(null);

    try {
      const result = await extractVideoFrameAsPng(video);
      downloadBlob(result.blob, result.filename);
      const message = copy.frameCapturedTemplate
        .replace("{width}", String(result.width))
        .replace("{height}", String(result.height))
        .replace("{filename}", result.filename);
      setFrameNotice({ kind: "success", message });
      showSnackbar(message, "success");
    } catch (error) {
      const message =
        error instanceof Error && error.message ? error.message : copy.frameCaptureFailed;
      setFrameNotice({ kind: "error", message });
      showSnackbar(message, "error");
    } finally {
      capturingRef.current = false;
      setExtractingFrame(false);
    }
  }

  return (
    <section className={styles.previewCard} aria-label={copy.title}>
      <div className={styles.previewHeader}>
        <div className={styles.previewHeaderTitle}>
          <h2>{copy.title}</h2>
          <p>{workspaceCopy.localReady}</p>
        </div>

        <div className={styles.previewActions}>
          <ActionButton variant="primary" onClick={onDownload}>
            <Download size={14} />
            <span>
              {copy.downloadVideo}
              <span className={styles.downloadFormat}> (.{extension.toUpperCase()})</span>
            </span>
          </ActionButton>

          <ActionButton
            variant="secondary"
            loading={extractingFrame}
            disabled={playbackError || extractingFrame}
            onClick={() => void handleCaptureFrame()}
            className={styles.compactPreviewAction}
            aria-label={extractingFrame ? copy.capturingFrame : copy.captureFrame}
          >
            {!extractingFrame && <Camera size={14} />}
            <span>{extractingFrame ? copy.capturingFrame : copy.captureFrame}</span>
          </ActionButton>

          {onEdit && (
            <ActionButton
              onClick={onEdit}
              className={styles.compactPreviewAction}
              aria-label="Video Studio"
            >
              <Scissors size={14} />
              <span>Video Studio</span>
            </ActionButton>
          )}

          <ActionButton
            iconOnly
            onClick={onLoadAnother}
            aria-label={workspaceCopy.loadAnother}
          >
            <Upload size={14} />
          </ActionButton>
          <ActionButton
            iconOnly
            dangerHover
            onClick={onReset}
            aria-label={workspaceCopy.clear}
          >
            <Trash2 size={14} />
          </ActionButton>
        </div>
      </div>

      <div className={styles.previewLayout}>
        <div
          className={styles.videoContainer}
          style={
            resolution
              ? {
                  aspectRatio: Math.max(
                    1,
                    Math.min(2.4, resolution.width / resolution.height)
                  ),
                }
              : undefined
          }
        >
          <video
            ref={videoRef}
            key={previewUrl}
            src={previewUrl}
            aria-label={copy.title}
            controls
            playsInline
            className={styles.videoElement}
            preload="metadata"
            onLoadedMetadata={(e) => {
              const d = e.currentTarget.duration;
              if (Number.isFinite(d) && d > 0) {
                setMediaDuration(Math.round(d * 1000));
              }
              if (e.currentTarget.videoWidth && e.currentTarget.videoHeight) {
                setResolution({
                  width: e.currentTarget.videoWidth,
                  height: e.currentTarget.videoHeight,
                });
              }
            }}
            onLoadedData={(e) => {
              if (e.currentTarget.videoWidth && e.currentTarget.videoHeight) {
                setResolution({
                  width: e.currentTarget.videoWidth,
                  height: e.currentTarget.videoHeight,
                });
              }
            }}
            onError={() => setPlaybackError(true)}
          />
        </div>

        <div className={styles.statsGrid}>
          <StatTile
            label={copy.durationLabel}
            value={formatDuration(displayDuration)}
            tone="lime"
          />
          <StatTile
            label={copy.resolutionLabel}
            value={
              resolution
                ? `${resolution.width} × ${resolution.height}`
                : copy.detectingResolution
            }
            tone="lilac"
          />
          <StatTile label={copy.fileSizeLabel} value={formatBytes(fileSize)} />
          <StatTile
            label={`${copy.formatLabel} (${mimeType ? mimeType.split(";")[0] : "video/webm"})`}
            value={`.${extension.toUpperCase()}`}
          />
        </div>
      </div>

      {frameNotice && (
        <Alert size="sm" variant={frameNotice.kind}>
          {frameNotice.message}
        </Alert>
      )}

      {playbackError && (
        <Alert size="sm" variant="error">
          {copy.playbackError}
        </Alert>
      )}

      <Snackbar snackbar={snackbar} onDismiss={dismissSnackbar} />
    </section>
  );
}
