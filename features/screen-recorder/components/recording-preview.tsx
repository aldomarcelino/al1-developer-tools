"use client";

import React, { useRef, useState } from "react";
import {
  Camera,
  Clock3,
  Download,
  FileVideo,
  HardDrive,
  Monitor,
  RotateCcw,
} from "lucide-react";
import { ActionButton } from "@/components/ui/action-button";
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
  onReset: () => void;
}

export function RecordingPreview({
  previewUrl,
  duration,
  fileSize,
  mimeType,
  extension,
  onDownload,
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
        error instanceof Error && error.message
          ? error.message
          : copy.frameCaptureFailed;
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
          <span className={styles.eyebrow}>{copy.eyebrow}</span>
          <h2>{copy.title}</h2>
          <p>{copy.subtitle}</p>
        </div>

        <div className={styles.previewActions}>
          <ActionButton variant="primary" onClick={onDownload}>
            <Download size={14} />
            {copy.downloadVideo} (.{extension.toUpperCase()})
          </ActionButton>

          <ActionButton
            variant="secondary"
            loading={extractingFrame}
            disabled={playbackError || extractingFrame}
            onClick={() => void handleCaptureFrame()}
          >
            <Camera size={14} />
            {extractingFrame ? copy.capturingFrame : copy.captureFrame}
          </ActionButton>

          <ActionButton variant="secondary" onClick={onReset}>
            <RotateCcw size={14} />
            {copy.recordAnother}
          </ActionButton>
        </div>
      </div>

      {/* Video Player */}
      <div className={styles.videoContainer}>
        <video
          ref={videoRef}
          key={previewUrl}
          src={previewUrl}
          height={700}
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

      {frameNotice && (
        <p
          className={styles.note}
          role={frameNotice.kind === "error" ? "alert" : "status"}
          aria-live="polite"
        >
          {frameNotice.message}
        </p>
      )}

      {playbackError && (
        <p className={styles.note} role="alert">
          {copy.playbackError}
        </p>
      )}

      {/* Video Stats Grid */}
      <div className={styles.statsGrid}>
        <div className={styles.statCard}>
          <Clock3 size={18} />
          <div className={styles.statValue}>{formatDuration(displayDuration)}</div>
          <span className={styles.statLabel}>{copy.durationLabel}</span>
        </div>

        <div className={styles.statCard}>
          <Monitor size={18} />
          <div className={styles.statValue}>
            {resolution
              ? `${resolution.width} × ${resolution.height}`
              : copy.detectingResolution}
          </div>
          <span className={styles.statLabel}>{copy.resolutionLabel}</span>
        </div>

        <div className={styles.statCard}>
          <HardDrive size={18} />
          <div className={styles.statValue}>{formatBytes(fileSize)}</div>
          <span className={styles.statLabel}>{copy.fileSizeLabel}</span>
        </div>

        <div className={styles.statCard}>
          <FileVideo size={18} />
          <div className={styles.statValue}>.{extension.toUpperCase()}</div>
          <span className={styles.statLabel}>
            {copy.formatLabel} ({mimeType ? mimeType.split(";")[0] : "video/webm"})
          </span>
        </div>
      </div>

      <Snackbar snackbar={snackbar} onDismiss={dismissSnackbar} />
    </section>
  );
}
