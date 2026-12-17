"use client";

import { TextField } from "@/components/ui/text-field";
import { CustomSelect } from "@/components/ui/custom-select";
import { Checkbox } from "@/components/ui/checkbox";
import React, { useEffect, useMemo, useRef, useState } from "react";
import { Download, CheckCircle2, ChevronDown, ChevronUp } from "lucide-react";
import { ModalDialog } from "@/components/ui/modal-dialog";
import { useI18n } from "@/lib/i18n/context";
import { ActionButton } from "@/components/ui/action-button";
import { downloadBlob } from "@/lib/browser/download";
import {
  OUTPUT_FORMAT_INFO,
  validateCodecContainerPair,
} from "../lib/media-engine/capabilities";
import { exportProject } from "../lib/media-engine/operations";
import {
  estimateOutputSizeBytes,
  formatBytes,
  formatTimestamp,
  resolveOutputDimensions,
} from "../lib/media-engine/time";
import { getProjectDuration } from "../lib/media-engine/timeline-model";
import type {
  ExportResult,
  ExportStage,
  MediaAsset,
  OutputFormat,
  TimelineProject,
} from "../lib/media-engine/types";
import s from "../styles.module.css";

interface ExportModalProps {
  open: boolean;
  onClose: () => void;
  project: TimelineProject;
  assets: MediaAsset[];
  onUpdateProject: (updater: (prev: TimelineProject) => TimelineProject) => void;
}

export function ExportModal({
  open,
  onClose,
  project,
  assets,
  onUpdateProject,
}: ExportModalProps) {
  const { t } = useI18n();
  const copy = t.videoStudio.exportModal;
  const [stage, setStage] = useState<ExportStage>("idle");
  const [progress, setProgress] = useState<number | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [result, setResult] = useState<ExportResult | null>(null);
  const [resultUrl, setResultUrl] = useState<string | null>(null);
  const [showAdvanced, setShowAdvanced] = useState(false);
  const abortRef = useRef<AbortController | null>(null);

  useEffect(() => {
    return () => {
      if (resultUrl) URL.revokeObjectURL(resultUrl);
    };
  }, [resultUrl]);

  const totalDuration = getProjectDuration(project);
  const firstAsset = assets.find((a) => a.id === project.videoClips[0]?.assetId);
  const dims = resolveOutputDimensions({
    sourceWidth: firstAsset?.width || 1280,
    sourceHeight: firstAsset?.height || 720,
    aspectRatio: project.canvas.aspectRatio,
    resolutionPreset: project.canvas.resolutionPreset,
    customWidth: project.canvas.customWidth,
    customHeight: project.canvas.customHeight,
  });

  const estimatedBytes = useMemo(() => {
    if (project.exportSettings.format === "gif") return null;
    const vBitrate =
      project.exportSettings.videoBitrateKbps ??
      (project.exportSettings.qualityPreset === "high"
        ? 3500
        : project.exportSettings.qualityPreset === "small"
          ? 800
          : 1800);
    return estimateOutputSizeBytes({
      durationSeconds: totalDuration,
      videoBitrateKbps:
        OUTPUT_FORMAT_INFO[project.exportSettings.format]?.kind === "audio"
          ? 0
          : vBitrate,
      audioBitrateKbps: project.exportSettings.audioBitrateKbps,
      includeAudio: project.exportSettings.includeAudio,
    });
  }, [project.exportSettings, totalDuration]);

  if (!open) return null;

  const settings = project.exportSettings;
  const isRunning =
    stage === "preparing" ||
    stage === "resolving" ||
    stage === "processing-video" ||
    stage === "processing-audio" ||
    stage === "encoding" ||
    stage === "finalizing";

  const codecValidation = validateCodecContainerPair(
    settings.format,
    settings.videoCodec,
    settings.audioCodec
  );

  const handleStartExport = async () => {
    setErrorMsg(null);
    if (resultUrl) {
      URL.revokeObjectURL(resultUrl);
      setResultUrl(null);
    }
    setResult(null);
    setProgress(null);
    setStage("preparing");

    const controller = new AbortController();
    abortRef.current = controller;

    try {
      const res = await exportProject(project, assets, {
        signal: controller.signal,
        onStage: setStage,
        onProgress: setProgress,
      });
      setResult(res);
      setResultUrl(URL.createObjectURL(res.blob));
      setStage("ready");
      setProgress(1);
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Export failed.";
      if (msg.toLowerCase().includes("cancel")) {
        setStage("cancelled");
      } else {
        setStage("error");
        setErrorMsg(msg);
      }
    } finally {
      abortRef.current = null;
    }
  };

  const handleCancel = () => {
    abortRef.current?.abort();
  };

  const reductionPct =
    result && result.originalSizeBytes && result.originalSizeBytes > 0
      ? Math.round((1 - result.sizeBytes / result.originalSizeBytes) * 100)
      : null;

  return (
    <ModalDialog
      open={open}
      onClose={onClose}
      title={t.videoStudio.exportTitle}
      maxWidth={640}
      dismissible={!isRunning}
    >
      {/* Completion Screen */}
      {stage === "ready" && result ? (
        <div style={{ display: "flex", flexDirection: "column", gap: 14 }}>
          <div
            className={`${s.noticeBox} ${s.noticeSuccess}`}
            style={{ display: "flex", alignItems: "center", gap: 8 }}
          >
            <CheckCircle2 size={18} />
            <span>
              <strong>{copy.exportSucceeded}</strong> {result.filename}
            </span>
          </div>

          {resultUrl && result.mimeType.startsWith("video/") && (
            <video
              src={resultUrl}
              controls
              style={{
                width: "100%",
                maxHeight: 240,
                borderRadius: 10,
                background: "var(--ink)",
              }}
            />
          )}
          {resultUrl && result.mimeType.startsWith("audio/") && (
            <audio src={resultUrl} controls style={{ width: "100%" }} />
          )}
          {resultUrl && result.mimeType === "image/gif" && (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={resultUrl}
              alt={result.filename}
              style={{
                width: "100%",
                maxHeight: 240,
                objectFit: "contain",
                borderRadius: 10,
                background: "var(--ink)",
              }}
            />
          )}

          <div className={s.statsGrid}>
            <div className={s.statBox}>
              <div className={s.statLabel}>{copy.outputSize}</div>
              <div className={s.statValue}>{formatBytes(result.sizeBytes)}</div>
            </div>
            {reductionPct !== null && (
              <div className={s.statBox}>
                <div className={s.statLabel}>{copy.sizeChange}</div>
                <div className={s.statValue}>
                  {reductionPct >= 0
                    ? `-${reductionPct}%`
                    : `+${Math.abs(reductionPct)}%`}
                </div>
              </div>
            )}
            <div className={s.statBox}>
              <div className={s.statLabel}>{copy.duration}</div>
              <div className={s.statValue}>
                {formatTimestamp(result.durationSeconds, true)}
              </div>
            </div>
            <div className={s.statBox}>
              <div className={s.statLabel}>{copy.processTime}</div>
              <div className={s.statValue}>
                {(result.processingTimeMs / 1000).toFixed(1)}s
              </div>
            </div>
          </div>

          <div style={{ display: "flex", flexWrap: "wrap", gap: 10 }}>
            <ActionButton
              variant="primary"
              onClick={() => downloadBlob(result.blob, result.filename)}
            >
              <Download size={15} />
              {copy.downloadFile.replace("{name}", result.filename)}
            </ActionButton>
            <ActionButton
              variant="secondary"
              onClick={() => {
                setStage("idle");
                setResult(null);
              }}
            >
              {copy.exportAgain}
            </ActionButton>
            <ActionButton variant="secondary" onClick={onClose}>
              {copy.continueEditing}
            </ActionButton>
          </div>
        </div>
      ) : (
        <>
          {/* Basic Settings */}
          <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 10 }}>
            <div className={s.fieldGroup}>
              <TextField
                id="export-filename"
                className={s.textInput}
                value={settings.filename}
                disabled={isRunning}
                onChange={(e) =>
                  onUpdateProject((p) => ({
                    ...p,
                    exportSettings: { ...p.exportSettings, filename: e.target.value },
                  }))
                }
                label={copy.outputFilename}
              />
            </div>

            <div className={s.fieldGroup}>
              <CustomSelect
                label={copy.formatLabel}
                layout="stacked"
                id="export-format"
                disabled={isRunning}
                value={settings.format}
                onChange={(value) =>
                  onUpdateProject((p) => ({
                    ...p,
                    exportSettings: {
                      ...p.exportSettings,
                      format: value as OutputFormat,
                      videoCodec: "auto",
                      audioCodec: "auto",
                    },
                  }))
                }
                options={[
                  { value: "mp4", label: copy.formats.mp4 },
                  { value: "webm", label: copy.formats.webm },
                  { value: "gif", label: copy.formats.gif },
                  { value: "mp3", label: copy.formats.mp3 },
                  { value: "wav", label: copy.formats.wav },
                  { value: "aac", label: copy.formats.aac },
                  { value: "m4a", label: copy.formats.m4a },
                  { value: "ogg", label: copy.formats.ogg },
                  { value: "flac", label: copy.formats.flac },
                ]}
              />
            </div>
          </div>

          {OUTPUT_FORMAT_INFO[settings.format]?.kind === "video" && (
            <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 10 }}>
              <div className={s.fieldGroup}>
                <CustomSelect
                  label={copy.qualityPreset}
                  layout="stacked"
                  disabled={isRunning}
                  value={settings.qualityPreset}
                  onChange={(value) =>
                    onUpdateProject((p) => ({
                      ...p,
                      exportSettings: {
                        ...p.exportSettings,
                        qualityPreset: value as "high" | "balanced" | "small" | "custom",
                      },
                    }))
                  }
                  options={[
                    { value: "high", label: copy.qualities.high },
                    { value: "balanced", label: copy.qualities.balanced },
                    { value: "small", label: copy.qualities.small },
                    { value: "custom", label: copy.qualities.custom },
                  ]}
                />
              </div>

              <div className={s.fieldGroup}>
                <label className={s.fieldLabel}>{copy.audioTrackLabel}</label>
                <label
                  style={{
                    display: "flex",
                    alignItems: "center",
                    gap: 8,
                    paddingTop: 6,
                    fontSize: "0.84rem",
                  }}
                >
                  <Checkbox
                    checked={settings.includeAudio}
                    disabled={isRunning}
                    onChange={(e) =>
                      onUpdateProject((p) => ({
                        ...p,
                        exportSettings: {
                          ...p.exportSettings,
                          includeAudio: e.target.checked,
                        },
                      }))
                    }
                  />
                  {copy.includeAudio}
                </label>
              </div>
            </div>
          )}

          {/* Collapsible Advanced Settings */}
          <button
            type="button"
            className={s.iconBtn}
            onClick={() => setShowAdvanced((v) => !v)}
            style={{ alignSelf: "flex-start" }}
          >
            {showAdvanced ? <ChevronUp size={14} /> : <ChevronDown size={14} />}
            {copy.advancedSettings}
          </button>

          {showAdvanced && (
            <div
              style={{
                display: "grid",
                gridTemplateColumns: "1fr 1fr",
                gap: 10,
                padding: 12,
                borderRadius: 10,
                border: "1px solid var(--border)",
                background: "var(--surface-inset)",
              }}
            >
              <div className={s.fieldGroup}>
                <CustomSelect
                  label={copy.videoCodec}
                  layout="stacked"
                  disabled={isRunning}
                  value={settings.videoCodec}
                  onChange={(value) =>
                    onUpdateProject((p) => ({
                      ...p,
                      exportSettings: {
                        ...p.exportSettings,
                        videoCodec: value as "auto" | "libx264" | "libvpx" | "libvpx-vp9",
                      },
                    }))
                  }
                  options={[
                    { value: "auto", label: copy.codecs.auto },
                    { value: "libx264", label: copy.codecs.libx264 },
                    { value: "libvpx", label: copy.codecs.libvpx },
                    { value: "libvpx-vp9", label: copy.codecs["libvpx-vp9"] },
                  ]}
                />
              </div>
              <div className={s.fieldGroup}>
                <CustomSelect
                  label={copy.audioBitrate}
                  layout="stacked"
                  disabled={isRunning}
                  value={String(settings.audioBitrateKbps)}
                  onChange={(value) =>
                    onUpdateProject((p) => ({
                      ...p,
                      exportSettings: {
                        ...p.exportSettings,
                        audioBitrateKbps: Number(value),
                      },
                    }))
                  }
                  options={[
                    { value: String(96), label: "96 kbps" },
                    { value: String(128), label: "128 kbps" },
                    { value: String(192), label: "192 kbps" },
                    { value: String(256), label: "256 kbps" },
                  ]}
                />
              </div>
            </div>
          )}

          {/* Export Summary */}
          <div className={s.statsGrid}>
            <div className={s.statBox}>
              <div className={s.statLabel}>{copy.duration}</div>
              <div className={s.statValue}>{formatTimestamp(totalDuration, true)}</div>
            </div>
            <div className={s.statBox}>
              <div className={s.statLabel}>{copy.resolution}</div>
              <div className={s.statValue}>
                {dims.width}×{dims.height}
              </div>
            </div>
            <div className={s.statBox}>
              <div className={s.statLabel}>{copy.formatLabel}</div>
              <div className={s.statValue}>{settings.format.toUpperCase()}</div>
            </div>
            {estimatedBytes !== null && (
              <div className={s.statBox}>
                <div className={s.statLabel}>{copy.estSize}</div>
                <div className={s.statValue}>~{formatBytes(estimatedBytes)}</div>
              </div>
            )}
          </div>

          {!codecValidation.valid && (
            <p className={`${s.noticeBox} ${s.noticeError}`}>{codecValidation.reason}</p>
          )}

          {/* Progress */}
          {isRunning && (
            <div className={s.fieldGroup} aria-live="polite">
              <div className={s.fieldLabel}>
                <span>{copy.stages[stage]}</span>
                <span>
                  {progress !== null ? `${Math.round(progress * 100)}%` : copy.working}
                </span>
              </div>
              <div className={s.progressTrack}>
                <div
                  className={s.progressFill}
                  style={{
                    width: progress !== null ? `${Math.round(progress * 100)}%` : "45%",
                  }}
                />
              </div>
            </div>
          )}

          {errorMsg && <p className={`${s.noticeBox} ${s.noticeError}`}>{errorMsg}</p>}

          <div style={{ display: "flex", justifyContent: "flex-end", gap: 10 }}>
            {isRunning ? (
              <ActionButton variant="secondary" onClick={handleCancel}>
                {copy.cancelExport}
              </ActionButton>
            ) : (
              <>
                <ActionButton variant="secondary" onClick={onClose}>
                  {copy.cancel}
                </ActionButton>
                <ActionButton
                  variant="primary"
                  disabled={!codecValidation.valid || project.videoClips.length === 0}
                  onClick={() => void handleStartExport()}
                >
                  {copy.startExport}
                </ActionButton>
              </>
            )}
          </div>
        </>
      )}
    </ModalDialog>
  );
}
