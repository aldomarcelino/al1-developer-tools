"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import { X, Download, CheckCircle2, ChevronDown, ChevronUp } from "lucide-react";
import { ActionButton } from "@/components/ui/action-button";
import { downloadBlob } from "@/lib/browser/download";
import { OUTPUT_FORMAT_INFO, validateCodecContainerPair } from "../lib/media-engine/capabilities";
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

const STAGE_LABELS: Record<ExportStage, string> = {
  idle: "Ready",
  preparing: "1. Preparing media & local engine...",
  resolving: "2. Resolving timeline...",
  "processing-video": "3. Processing video...",
  "processing-audio": "4. Processing audio...",
  encoding: "5. Encoding output...",
  finalizing: "6. Finalizing media...",
  ready: "7. Export complete!",
  cancelled: "Export cancelled",
  error: "Export failed",
};

export function ExportModal({
  open,
  onClose,
  project,
  assets,
  onUpdateProject,
}: ExportModalProps) {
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
      videoBitrateKbps: OUTPUT_FORMAT_INFO[project.exportSettings.format]?.kind === "audio" ? 0 : vBitrate,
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
    <div className={s.modalBackdrop} role="dialog" aria-modal="true" aria-label="Export Media">
      <div className={s.modalCard}>
        <div className={s.sectionHeading}>
          <span>Export Media</span>
          <button
            type="button"
            className={s.iconBtn}
            onClick={onClose}
            disabled={isRunning}
            aria-label="Close export modal"
          >
            <X size={16} />
          </button>
        </div>

        {/* Completion Screen */}
        {stage === "ready" && result ? (
          <div style={{ display: "flex", flexDirection: "column", gap: 14 }}>
            <div className={`${s.noticeBox} ${s.noticeSuccess}`} style={{ display: "flex", alignItems: "center", gap: 8 }}>
              <CheckCircle2 size={18} />
              <span>
                <strong>Export succeeded!</strong> {result.filename}
              </span>
            </div>

            {resultUrl && result.mimeType.startsWith("video/") && (
              <video
                src={resultUrl}
                controls
                style={{ width: "100%", maxHeight: 240, borderRadius: 10, background: "var(--ink)" }}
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
                style={{ width: "100%", maxHeight: 240, objectFit: "contain", borderRadius: 10, background: "var(--ink)" }}
              />
            )}

            <div className={s.statsGrid}>
              <div className={s.statBox}>
                <div className={s.statLabel}>Output Size</div>
                <div className={s.statValue}>{formatBytes(result.sizeBytes)}</div>
              </div>
              {reductionPct !== null && (
                <div className={s.statBox}>
                  <div className={s.statLabel}>Size Change</div>
                  <div className={s.statValue}>
                    {reductionPct >= 0 ? `-${reductionPct}%` : `+${Math.abs(reductionPct)}%`}
                  </div>
                </div>
              )}
              <div className={s.statBox}>
                <div className={s.statLabel}>Duration</div>
                <div className={s.statValue}>{formatTimestamp(result.durationSeconds, true)}</div>
              </div>
              <div className={s.statBox}>
                <div className={s.statLabel}>Process Time</div>
                <div className={s.statValue}>{(result.processingTimeMs / 1000).toFixed(1)}s</div>
              </div>
            </div>

            <div style={{ display: "flex", flexWrap: "wrap", gap: 10 }}>
              <ActionButton
                variant="primary"
                onClick={() => downloadBlob(result.blob, result.filename)}
              >
                <Download size={15} />
                Download {result.filename}
              </ActionButton>
              <ActionButton
                variant="secondary"
                onClick={() => {
                  setStage("idle");
                  setResult(null);
                }}
              >
                Export Again
              </ActionButton>
              <ActionButton variant="secondary" onClick={onClose}>
                Continue Editing
              </ActionButton>
            </div>
          </div>
        ) : (
          <>
            {/* Basic Settings */}
            <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 10 }}>
              <div className={s.fieldGroup}>
                <label className={s.fieldLabel} htmlFor="export-filename">
                  Output Filename
                </label>
                <input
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
                />
              </div>

              <div className={s.fieldGroup}>
                <label className={s.fieldLabel} htmlFor="export-format">
                  Format
                </label>
                <select
                  id="export-format"
                  className={s.selectInput}
                  value={settings.format}
                  disabled={isRunning}
                  onChange={(e) =>
                    onUpdateProject((p) => ({
                      ...p,
                      exportSettings: {
                        ...p.exportSettings,
                        format: e.target.value as OutputFormat,
                        videoCodec: "auto",
                        audioCodec: "auto",
                      },
                    }))
                  }
                >
                  <option value="mp4">MP4 (Broad compatibility)</option>
                  <option value="webm">WebM (Web video)</option>
                  <option value="gif">GIF (Animated image)</option>
                  <option value="mp3">MP3 (Audio only)</option>
                  <option value="wav">WAV (Lossless audio)</option>
                  <option value="aac">AAC (Audio)</option>
                  <option value="m4a">M4A (Audio)</option>
                  <option value="ogg">OGG (Audio)</option>
                  <option value="flac">FLAC (Lossless audio)</option>
                </select>
              </div>
            </div>

            {OUTPUT_FORMAT_INFO[settings.format]?.kind === "video" && (
              <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 10 }}>
                <div className={s.fieldGroup}>
                  <label className={s.fieldLabel}>Quality Preset</label>
                  <select
                    className={s.selectInput}
                    value={settings.qualityPreset}
                    disabled={isRunning}
                    onChange={(e) =>
                      onUpdateProject((p) => ({
                        ...p,
                        exportSettings: {
                          ...p.exportSettings,
                          qualityPreset: e.target.value as "high" | "balanced" | "small" | "custom",
                        },
                      }))
                    }
                  >
                    <option value="high">High quality</option>
                    <option value="balanced">Balanced</option>
                    <option value="small">Small file</option>
                    <option value="custom">Custom</option>
                  </select>
                </div>

                <div className={s.fieldGroup}>
                  <label className={s.fieldLabel}>Audio Track</label>
                  <label style={{ display: "flex", alignItems: "center", gap: 8, paddingTop: 6, fontSize: "0.84rem" }}>
                    <input
                      type="checkbox"
                      checked={settings.includeAudio}
                      disabled={isRunning}
                      onChange={(e) =>
                        onUpdateProject((p) => ({
                          ...p,
                          exportSettings: { ...p.exportSettings, includeAudio: e.target.checked },
                        }))
                      }
                    />
                    Include audio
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
              Advanced Settings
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
                  <label className={s.fieldLabel}>Video Codec</label>
                  <select
                    className={s.selectInput}
                    value={settings.videoCodec}
                    disabled={isRunning}
                    onChange={(e) =>
                      onUpdateProject((p) => ({
                        ...p,
                        exportSettings: {
                          ...p.exportSettings,
                          videoCodec: e.target.value as "auto" | "libx264" | "libvpx" | "libvpx-vp9",
                        },
                      }))
                    }
                  >
                    <option value="auto">Auto</option>
                    <option value="libx264">H.264 (libx264)</option>
                    <option value="libvpx">VP8 (libvpx)</option>
                    <option value="libvpx-vp9">VP9 (libvpx-vp9)</option>
                  </select>
                </div>
                <div className={s.fieldGroup}>
                  <label className={s.fieldLabel}>Audio Bitrate (kbps)</label>
                  <select
                    className={s.selectInput}
                    value={settings.audioBitrateKbps}
                    disabled={isRunning}
                    onChange={(e) =>
                      onUpdateProject((p) => ({
                        ...p,
                        exportSettings: {
                          ...p.exportSettings,
                          audioBitrateKbps: Number(e.target.value),
                        },
                      }))
                    }
                  >
                    <option value={96}>96 kbps</option>
                    <option value={128}>128 kbps</option>
                    <option value={192}>192 kbps</option>
                    <option value={256}>256 kbps</option>
                  </select>
                </div>
              </div>
            )}

            {/* Export Summary */}
            <div className={s.statsGrid}>
              <div className={s.statBox}>
                <div className={s.statLabel}>Duration</div>
                <div className={s.statValue}>{formatTimestamp(totalDuration, true)}</div>
              </div>
              <div className={s.statBox}>
                <div className={s.statLabel}>Resolution</div>
                <div className={s.statValue}>
                  {dims.width}×{dims.height}
                </div>
              </div>
              <div className={s.statBox}>
                <div className={s.statLabel}>Format</div>
                <div className={s.statValue}>{settings.format.toUpperCase()}</div>
              </div>
              {estimatedBytes !== null && (
                <div className={s.statBox}>
                  <div className={s.statLabel}>Est. Size</div>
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
                  <span>{STAGE_LABELS[stage]}</span>
                  <span>{progress !== null ? `${Math.round(progress * 100)}%` : "Working..."}</span>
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
                  Cancel Export
                </ActionButton>
              ) : (
                <>
                  <ActionButton variant="secondary" onClick={onClose}>
                    Cancel
                  </ActionButton>
                  <ActionButton
                    variant="primary"
                    disabled={!codecValidation.valid || project.videoClips.length === 0}
                    onClick={() => void handleStartExport()}
                  >
                    Start Export
                  </ActionButton>
                </>
              )}
            </div>
          </>
        )}
      </div>
    </div>
  );
}
