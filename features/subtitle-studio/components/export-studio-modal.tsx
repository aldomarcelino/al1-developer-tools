"use client";

import { Checkbox } from "@/components/ui/checkbox";
import { CustomSelect } from "@/components/ui/custom-select";
import { useRef, useState } from "react";
import { Copy, Download, Film, X } from "lucide-react";
import { ActionButton } from "@/components/ui/action-button";
import { useI18n } from "@/lib/i18n/context";
import { subtitleFFmpegBridge } from "@/lib/media/ffmpeg-bridge";
import {
  getFormatConversionWarnings,
  serializeAss,
  serializeCsv,
  serializeSrt,
  serializeTranscriptTxt,
  serializeVtt,
} from "../lib/formats";
import type { SubtitleFormat, SubtitleProject } from "../lib/types";
import local from "../styles.module.css";

interface ExportStudioModalProps {
  project: SubtitleProject;
  mediaFile: File | null;
  onClose: () => void;
  onNotify: (msg: string, variant?: "success" | "error" | "info") => void;
}

function triggerDownload(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export function ExportStudioModal({
  project,
  mediaFile,
  onClose,
  onNotify,
}: ExportStudioModalProps) {
  const { locale, t } = useI18n();
  const copy = t.subtitleStudio;

  const [includeSpeakers, setIncludeSpeakers] = useState(false);
  const [includeTimestamps, setIncludeTimestamps] = useState(true);
  const [videoFormat, setVideoFormat] = useState<"mp4" | "webm">("mp4");
  const [rendering, setRendering] = useState(false);
  const [progress, setProgress] = useState<number | null>(null);
  const abortRef = useRef<AbortController | null>(null);

  const activeTrack =
    project.tracks.find((tr) => tr.id === project.activeTrackId) ?? project.tracks[0];
  const cues = activeTrack?.cues ?? [];
  const baseName =
    (project.name || "subtitles").replace(/[^a-zA-Z0-9_-]/g, "-") || "subtitles";

  const downloadSubtitle = (fmt: SubtitleFormat) => {
    const warnings = getFormatConversionWarnings(fmt, project.style);
    if (warnings.length > 0) {
      onNotify(warnings[0], "info");
    }

    let content = "";
    let mime = "text/plain;charset=utf-8";
    if (fmt === "srt") content = serializeSrt(cues, includeSpeakers);
    else if (fmt === "vtt") {
      content = serializeVtt(cues, includeSpeakers);
      mime = "text/vtt;charset=utf-8";
    } else if (fmt === "ass") {
      content = serializeAss(cues, project.style, project.name);
    } else if (fmt === "csv") {
      content = serializeCsv(cues);
      mime = "text/csv;charset=utf-8";
    } else if (fmt === "json") {
      content = JSON.stringify(project, null, 2);
      mime = "application/json";
    } else {
      content = serializeTranscriptTxt(cues, {
        includeTimestamps,
        includeSpeakers,
      });
    }
    triggerDownload(new Blob([content], { type: mime }), `${baseName}.${fmt}`);
    onNotify(copy.exportedMsg);
  };

  const handleBurnInVideo = async () => {
    if (!mediaFile || project.mediaMeta?.kind !== "video") {
      onNotify(copy.needVideoForBurnIn, "error");
      return;
    }
    setRendering(true);
    setProgress(0);
    const controller = new AbortController();
    abortRef.current = controller;

    try {
      const srtText = serializeSrt(cues, includeSpeakers);
      const ext = mediaFile.name.split(".").pop()?.toLowerCase() || "mp4";
      const inputName = `input.${ext}`;
      const outputName = `output.${videoFormat}`;

      const args = [
        "-i",
        inputName,
        "-vf",
        "subtitles=subs.srt",
        ...(videoFormat === "mp4"
          ? [
              "-c:v",
              "libx264",
              "-preset",
              "veryfast",
              "-crf",
              "23",
              "-c:a",
              "aac",
              "-movflags",
              "+faststart",
            ]
          : ["-c:v", "libvpx", "-crf", "26", "-b:v", "1M", "-c:a", "libvorbis"]),
        outputName,
      ];

      const blob = await subtitleFFmpegBridge.runJob({
        inputs: [
          { name: inputName, file: mediaFile },
          { name: "subs.srt", file: new TextEncoder().encode(srtText) },
        ],
        args,
        outputName,
        mimeType: videoFormat === "mp4" ? "video/mp4" : "video/webm",
        expectedDurationSeconds: (project.mediaMeta.durationMs || 10_000) / 1000,
        onProgress: (p) => setProgress(p),
        signal: controller.signal,
      });

      triggerDownload(blob, `${baseName}-subtitled.${videoFormat}`);
      onNotify(copy.videoExportedMsg);
    } catch (error) {
      const msg = error instanceof Error ? error.message : copy.videoExportFailed;
      onNotify(msg, "error");
    } finally {
      setRendering(false);
      setProgress(null);
      abortRef.current = null;
    }
  };

  return (
    <div
      className={local.modalBackdrop}
      role="dialog"
      aria-modal="true"
      aria-label={copy.exportStudioTitle}
    >
      <div className={local.modalCard}>
        <div className={local.row} style={{ justifyContent: "space-between" }}>
          <strong style={{ fontSize: "17px" }}>{copy.exportStudioTitle}</strong>
          <button
            type="button"
            className={local.btnSmall}
            onClick={onClose}
            aria-label={copy.closeBtn}
          >
            <X size={15} />
          </button>
        </div>

        {/* Category A: Subtitle Files */}
        <div style={{ display: "grid", gap: "8px" }}>
          <strong style={{ fontSize: "13px" }}>{copy.expCategorySubtitles}</strong>
          <label
            style={{
              fontSize: "12px",
              display: "inline-flex",
              gap: "6px",
              alignItems: "center",
            }}
          >
            <Checkbox
              checked={includeSpeakers}
              onChange={(e) => setIncludeSpeakers(e.target.checked)}
            />
            {copy.includeSpeakersLabel}
          </label>
          <div className={local.row}>
            <ActionButton
              type="button"
              variant="primary"
              onClick={() => downloadSubtitle("srt")}
            >
              <Download size={14} />
              SRT
            </ActionButton>
            <ActionButton
              type="button"
              variant="secondary"
              onClick={() => downloadSubtitle("vtt")}
            >
              <Download size={14} />
              WebVTT
            </ActionButton>
            <ActionButton
              type="button"
              variant="secondary"
              onClick={() => downloadSubtitle("ass")}
            >
              <Download size={14} />
              ASS
            </ActionButton>
          </div>
          <p className={local.disclaimer}>{copy.formatCapabilityNote}</p>
        </div>

        {/* Category B: Transcript */}
        <div
          style={{
            display: "grid",
            gap: "8px",
            paddingTop: "10px",
            borderTop: "1px solid var(--border)",
          }}
        >
          <strong style={{ fontSize: "13px" }}>{copy.expCategoryTranscript}</strong>
          <label
            style={{
              fontSize: "12px",
              display: "inline-flex",
              gap: "6px",
              alignItems: "center",
            }}
          >
            <Checkbox
              checked={includeTimestamps}
              onChange={(e) => setIncludeTimestamps(e.target.checked)}
            />
            {copy.includeTimestampsLabel}
          </label>
          <div className={local.row}>
            <button
              type="button"
              className={local.btnSmall}
              onClick={() => downloadSubtitle("txt")}
            >
              <Download size={13} />
              TXT
            </button>
            <button
              type="button"
              className={local.btnSmall}
              onClick={() => downloadSubtitle("csv")}
            >
              <Download size={13} />
              CSV
            </button>
            <button
              type="button"
              className={local.btnSmall}
              onClick={() => downloadSubtitle("json")}
            >
              <Download size={13} />
              JSON
            </button>
            <button
              type="button"
              className={local.btnSmall}
              onClick={async () => {
                const txt = serializeTranscriptTxt(cues, {
                  includeTimestamps,
                  includeSpeakers,
                });
                await navigator.clipboard.writeText(txt).catch(() => {});
                onNotify(copy.copiedTranscriptMsg);
              }}
            >
              <Copy size={13} />
              {copy.copyTranscriptBtn}
            </button>
          </div>
        </div>

        {/* Category C: Burned-In Video */}
        <div
          style={{
            display: "grid",
            gap: "8px",
            paddingTop: "10px",
            borderTop: "1px solid var(--border)",
          }}
        >
          <strong
            style={{
              fontSize: "13px",
              display: "flex",
              alignItems: "center",
              gap: "6px",
            }}
          >
            <Film size={15} />
            {copy.expCategoryVideo}
          </strong>
          <div className={local.row}>
            <CustomSelect
              variant="compact"
              ariaLabel={locale === "id" ? "Format video" : "Video format"}
              disabled={rendering}
              value={videoFormat}
              onChange={(value) => setVideoFormat(value as "mp4" | "webm")}
              options={[
                { value: "mp4", label: "MP4 (H.264 + AAC)" },
                { value: "webm", label: "WebM (VP8 + Vorbis)" },
              ]}
            />
            <ActionButton
              type="button"
              variant="primary"
              onClick={handleBurnInVideo}
              disabled={rendering || !mediaFile || project.mediaMeta?.kind !== "video"}
            >
              <Download size={14} />
              {rendering
                ? `${copy.renderingLabel} ${progress !== null ? `${Math.round(progress * 100)}%` : "..."}`
                : copy.exportVideoBtn}
            </ActionButton>
            {rendering && (
              <button
                type="button"
                className={local.btnSmall}
                onClick={() => abortRef.current?.abort()}
              >
                {copy.cancelBtn}
              </button>
            )}
          </div>
          <p className={local.disclaimer}>{copy.burnInDisclaimer}</p>
        </div>
      </div>
    </div>
  );
}
