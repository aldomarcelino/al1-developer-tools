"use client";

import React, { useState } from "react";
import { useRouter } from "next/navigation";
import {
  RotateCw,
  RotateCcw,
  FlipHorizontal,
  FlipVertical,
  Download,
  Plus,
  Trash2,
  ExternalLink,
  Archive,
} from "lucide-react";
import { ActionButton } from "@/components/ui/action-button";
import { downloadBlob } from "@/lib/browser/download";
import { prepareToolFile } from "@/lib/browser/tool-file-handoff";
import { createZip } from "@/lib/browser/zip";
import { validateCodecContainerPair } from "../lib/media-engine/capabilities";
import {
  extractFramesFromAsset,
  splitVideoSegments,
  type ExtractedFrameItem,
  type SplitSegmentSpec,
} from "../lib/media-engine/operations";
import {
  parseSubtitles,
  replaceSubtitleText,
  serializeSrt,
  serializeVtt,
  shiftSubtitles,
} from "../lib/media-engine/subtitles";
import {
  computeClipOutputDuration,
  estimateTargetVideoBitrateKbps,
  formatBytes,
  formatTimestamp,
  parseTimestamp,
} from "../lib/media-engine/time";
import {
  createDefaultAdjustments,
  createDefaultImageOverlay,
  createDefaultTextOverlay,
  createDefaultTransform,
} from "../lib/media-engine/timeline-model";
import type {
  AspectRatioPreset,
  MediaAsset,
  OverlayItem,
  ResolutionPreset,
  StudioMode,
  SubtitleSegment,
  TimelineProject,
  VideoClip,
} from "../lib/media-engine/types";
import s from "../styles.module.css";

interface ContextualPanelProps {
  activeTool: StudioMode;
  project: TimelineProject;
  assets: MediaAsset[];
  selectedClip: VideoClip | null;
  playheadTime: number;
  totalDuration: number;
  onUpdateProject: (updater: (prev: TimelineProject) => TimelineProject) => void;
  onUpdateClip: (clipId: string, updater: (clip: VideoClip) => VideoClip) => void;
  onSeek: (time: number) => void;
  onOpenExport: () => void;
  onNotice: (message: string, kind?: "info" | "error" | "success") => void;
}

const SPEED_PRESETS = [0.25, 0.5, 0.75, 1, 1.25, 1.5, 2, 3, 4];

const ASPECT_PRESETS: { value: AspectRatioPreset; label: string }[] = [
  { value: "original", label: "Original" },
  { value: "16:9", label: "16:9 Landscape" },
  { value: "9:16", label: "9:16 Vertical" },
  { value: "1:1", label: "1:1 Square" },
  { value: "4:5", label: "4:5 Portrait" },
  { value: "4:3", label: "4:3 Classic" },
  { value: "21:9", label: "21:9 Ultrawide" },
  { value: "custom", label: "Custom" },
];

const SOCIAL_PRESETS: {
  label: string;
  aspectRatio: AspectRatioPreset;
  resolutionPreset: ResolutionPreset;
}[] = [
  { label: "TikTok / Reels / Shorts", aspectRatio: "9:16", resolutionPreset: "1080p" },
  { label: "YouTube 1080p", aspectRatio: "16:9", resolutionPreset: "1080p" },
  { label: "Instagram Feed (4:5)", aspectRatio: "4:5", resolutionPreset: "1080p" },
  { label: "Instagram Square", aspectRatio: "1:1", resolutionPreset: "1080p" },
  { label: "LinkedIn Video", aspectRatio: "16:9", resolutionPreset: "720p" },
];

export function ContextualPanel({
  activeTool,
  project,
  assets,
  selectedClip,
  playheadTime,
  totalDuration,
  onUpdateProject,
  onUpdateClip,
  onSeek,
  onOpenExport,
  onNotice,
}: ContextualPanelProps) {
  const router = useRouter();
  const assetsMap = new Map(assets.map((a) => [a.id, a]));
  const selectedAsset = selectedClip ? assetsMap.get(selectedClip.assetId) : undefined;

  // Local states for Split, Extract Frames, and Subtitles
  const [startInput, setStartInput] = useState("");
  const [endInput, setEndInput] = useState("");
  const [splitMode, setSplitMode] = useState<"interval" | "equal">("equal");
  const [splitValue, setSplitValue] = useState(2);
  const [splitBusy, setSplitBusy] = useState(false);
  const [splitResults, setSplitResults] = useState<{ name: string; blob: Blob }[]>([]);

  const [frameMode, setFrameMode] = useState<"current" | "interval" | "count">("current");
  const [frameParam, setFrameParam] = useState(5);
  const [frameFormat, setFrameFormat] = useState<"png" | "jpeg" | "webp">("png");
  const [framesBusy, setFramesBusy] = useState(false);
  const [extractedFrames, setExtractedFrames] = useState<ExtractedFrameItem[]>([]);

  const [subSearch, setSubSearch] = useState("");
  const [subReplace, setSubReplace] = useState("");
  const [subShift, setSubShift] = useState(0.5);

  if (!selectedClip || !selectedAsset) {
    return (
      <aside className={s.panelCard} aria-label="Properties">
        <div className={s.panelBody}>
          <p className={s.fieldLabel}>Inspector</p>
          <p style={{ fontSize: "0.85rem", color: "var(--muted)" }}>
            Select a clip on the timeline to edit its properties.
          </p>
        </div>
      </aside>
    );
  }

  const clipOutDur = computeClipOutputDuration(
    selectedClip.inPoint,
    selectedClip.outPoint,
    selectedClip.speed
  );

  // Compute expected split segments
  const buildSegments = (): SplitSegmentSpec[] => {
    const dur = Math.max(0.5, selectedClip.outPoint - selectedClip.inPoint);
    const specs: SplitSegmentSpec[] = [];
    if (splitMode === "equal") {
      const count = Math.max(2, Math.min(20, Math.round(splitValue)));
      const partDur = dur / count;
      for (let i = 0; i < count; i++) {
        specs.push({
          index: i,
          startTime: selectedClip.inPoint + i * partDur,
          endTime:
            i === count - 1
              ? selectedClip.outPoint
              : selectedClip.inPoint + (i + 1) * partDur,
        });
      }
    } else {
      const interval = Math.max(1, splitValue);
      let cursor = selectedClip.inPoint;
      let idx = 0;
      while (cursor < selectedClip.outPoint - 0.1 && idx < 25) {
        const end = Math.min(selectedClip.outPoint, cursor + interval);
        specs.push({ index: idx++, startTime: cursor, endTime: end });
        cursor = end;
      }
    }
    return specs;
  };

  const handleRunSplit = async () => {
    const segs = buildSegments();
    if (segs.length < 2) {
      onNotice("Need at least 2 segments to split.", "error");
      return;
    }
    setSplitBusy(true);
    try {
      const res = await splitVideoSegments(
        selectedAsset,
        segs,
        project.exportSettings.fastTrim
      );
      setSplitResults(res);
      onNotice(`Split into ${res.length} segments.`, "success");
    } catch (err) {
      onNotice(err instanceof Error ? err.message : "Split failed.", "error");
    } finally {
      setSplitBusy(false);
    }
  };

  const handleDownloadSplitZip = async () => {
    if (!splitResults.length) return;
    const files = await Promise.all(
      splitResults.map(async (item) => ({
        name: item.name,
        bytes: new Uint8Array(await item.blob.arrayBuffer()),
      }))
    );
    const zipBytes = createZip(files);
    downloadBlob(new Blob([zipBytes], { type: "application/zip" }), "ramupod-split-videos.zip");
  };

  const handleExtractFrames = async () => {
    setFramesBusy(true);
    try {
      const dur = selectedAsset.duration || clipOutDur;
      let timestamps: number[] = [];
      if (frameMode === "current") {
        const localOffset = Math.max(0, playheadTime - selectedClip.startTime) * selectedClip.speed;
        timestamps = [selectedClip.inPoint + localOffset];
      } else if (frameMode === "interval") {
        const step = Math.max(0.5, frameParam);
        for (let t = selectedClip.inPoint; t <= selectedClip.outPoint && timestamps.length < 50; t += step) {
          timestamps.push(t);
        }
      } else {
        const count = Math.max(1, Math.min(40, Math.round(frameParam)));
        const span = Math.max(0.1, selectedClip.outPoint - selectedClip.inPoint);
        for (let i = 0; i < count; i++) {
          timestamps.push(
            count === 1
              ? selectedClip.inPoint + span / 2
              : selectedClip.inPoint + (span * i) / (count - 1)
          );
        }
      }

      if (!timestamps.length && dur > 0) timestamps = [0];
      const frames = await extractFramesFromAsset(selectedAsset, timestamps, frameFormat);
      setExtractedFrames(frames);
      onNotice(`Extracted ${frames.length} frame(s).`, "success");
    } catch (err) {
      onNotice(err instanceof Error ? err.message : "Frame extraction failed.", "error");
    } finally {
      setFramesBusy(false);
    }
  };

  const handleDownloadFramesZip = async () => {
    if (!extractedFrames.length) return;
    const files = await Promise.all(
      extractedFrames.map(async (f) => ({
        name: f.filename,
        bytes: new Uint8Array(await f.blob.arrayBuffer()),
      }))
    );
    const zipBytes = createZip(files);
    downloadBlob(new Blob([zipBytes], { type: "application/zip" }), "ramupod-frames.zip");
  };

  const handleOpenFrameInTool = (
    frame: ExtractedFrameItem,
    target: "image-compressor" | "image-resizer" | "screenshot-studio"
  ) => {
    const file = new File([frame.blob], frame.filename, { type: frame.blob.type });
    const url = prepareToolFile({ tool: target, label: "Open frame" }, file);
    router.push(url);
  };

  return (
    <aside className={s.panelCard} aria-label="Contextual Properties">
      <div className={s.panelBody}>
        {/* TRIM */}
        {(activeTool === "trim" || activeTool === "studio") && (
          <div className={s.fieldGroup}>
            <div className={s.sectionHeading}>
              <span>Trim Clip</span>
              <span className={s.timecodeBadge} style={{ color: "var(--muted)" }}>
                {formatTimestamp(clipOutDur, true)}
              </span>
            </div>

            <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 8 }}>
              <div className={s.fieldGroup}>
                <label className={s.fieldLabel} htmlFor="trim-in-input">
                  Start
                </label>
                <input
                  id="trim-in-input"
                  className={`${s.textInput} ${s.monoInput}`}
                  placeholder={formatTimestamp(selectedClip.inPoint, true)}
                  value={startInput}
                  onChange={(e) => setStartInput(e.target.value)}
                  onBlur={() => {
                    const parsed = parseTimestamp(startInput);
                    if (parsed !== null && parsed < selectedClip.outPoint - 0.1) {
                      onUpdateClip(selectedClip.id, (c) => ({ ...c, inPoint: parsed }));
                    }
                    setStartInput("");
                  }}
                />
                <button
                  type="button"
                  className={s.presetChip}
                  onClick={() => {
                    const local =
                      selectedClip.inPoint +
                      Math.max(0, playheadTime - selectedClip.startTime) * selectedClip.speed;
                    if (local < selectedClip.outPoint - 0.1) {
                      onUpdateClip(selectedClip.id, (c) => ({ ...c, inPoint: local }));
                    }
                  }}
                >
                  Set Start at Playhead
                </button>
              </div>

              <div className={s.fieldGroup}>
                <label className={s.fieldLabel} htmlFor="trim-out-input">
                  End
                </label>
                <input
                  id="trim-out-input"
                  className={`${s.textInput} ${s.monoInput}`}
                  placeholder={formatTimestamp(selectedClip.outPoint, true)}
                  value={endInput}
                  onChange={(e) => setEndInput(e.target.value)}
                  onBlur={() => {
                    const parsed = parseTimestamp(endInput);
                    if (
                      parsed !== null &&
                      parsed > selectedClip.inPoint + 0.1 &&
                      parsed <= (selectedAsset.duration || parsed)
                    ) {
                      onUpdateClip(selectedClip.id, (c) => ({ ...c, outPoint: parsed }));
                    }
                    setEndInput("");
                  }}
                />
                <button
                  type="button"
                  className={s.presetChip}
                  onClick={() => {
                    const local =
                      selectedClip.inPoint +
                      Math.max(0, playheadTime - selectedClip.startTime) * selectedClip.speed;
                    if (local > selectedClip.inPoint + 0.1) {
                      onUpdateClip(selectedClip.id, (c) => ({ ...c, outPoint: local }));
                    }
                  }}
                >
                  Set End at Playhead
                </button>
              </div>
            </div>

            {activeTool === "trim" && (
              <>
                <label style={{ display: "flex", alignItems: "center", gap: 8, fontSize: "0.8rem" }}>
                  <input
                    type="checkbox"
                    checked={project.exportSettings.fastTrim}
                    onChange={(e) =>
                      onUpdateProject((p) => ({
                        ...p,
                        exportSettings: { ...p.exportSettings, fastTrim: e.target.checked },
                      }))
                    }
                  />
                  Fast trim (stream copy, keyframe-aligned)
                </label>
                <p className={s.noticeBox}>
                  {project.exportSettings.fastTrim
                    ? "Fast trim copies streams without re-encoding. Exact cut points depend on nearest keyframes."
                    : "Precise trim re-encodes the selected range for accurate cut boundaries."}
                </p>
                <button
                  type="button"
                  className={s.presetChip}
                  onClick={() =>
                    onUpdateClip(selectedClip.id, (c) => ({
                      ...c,
                      inPoint: 0,
                      outPoint: selectedAsset.duration || c.outPoint,
                    }))
                  }
                >
                  Reset Trim
                </button>
              </>
            )}
          </div>
        )}

        {/* SPLIT */}
        {activeTool === "split" && (
          <div className={s.fieldGroup}>
            <div className={s.sectionHeading}>Split Video</div>
            <div className={s.presetChips}>
              <button
                type="button"
                className={`${s.presetChip} ${splitMode === "equal" ? s.presetChipActive : ""}`}
                onClick={() => setSplitMode("equal")}
              >
                Equal parts
              </button>
              <button
                type="button"
                className={`${s.presetChip} ${splitMode === "interval" ? s.presetChipActive : ""}`}
                onClick={() => setSplitMode("interval")}
              >
                Every N seconds
              </button>
            </div>
            <label className={s.fieldLabel}>
              {splitMode === "equal" ? "Number of parts" : "Segment duration (seconds)"}
              <input
                type="number"
                min={splitMode === "equal" ? 2 : 1}
                max={splitMode === "equal" ? 20 : 600}
                value={splitValue}
                onChange={(e) => setSplitValue(Number(e.target.value) || 2)}
                className={`${s.textInput} ${s.monoInput}`}
                style={{ width: 90 }}
              />
            </label>

            <div className={s.noticeBox}>
              <strong>Expected segments ({buildSegments().length}):</strong>
              <ul style={{ margin: "6px 0 0", paddingLeft: 18 }}>
                {buildSegments().map((seg) => (
                  <li key={seg.index}>
                    Part {String(seg.index + 1).padStart(2, "0")} — {formatTimestamp(seg.startTime)}–
                    {formatTimestamp(seg.endTime)}
                  </li>
                ))}
              </ul>
            </div>

            <ActionButton variant="primary" loading={splitBusy} onClick={() => void handleRunSplit()}>
              Split Video Now
            </ActionButton>

            {splitResults.length > 0 && (
              <div className={s.fieldGroup}>
                <ActionButton variant="secondary" onClick={() => void handleDownloadSplitZip()}>
                  <Archive size={14} />
                  Download All as ZIP
                </ActionButton>
                {splitResults.map((res) => (
                  <button
                    key={res.name}
                    type="button"
                    className={s.iconBtn}
                    onClick={() => downloadBlob(res.blob, res.name)}
                  >
                    <Download size={13} />
                    {res.name} ({formatBytes(res.blob.size)})
                  </button>
                ))}
              </div>
            )}
          </div>
        )}

        {/* COMPRESS */}
        {activeTool === "compress" && (
          <div className={s.fieldGroup}>
            <div className={s.sectionHeading}>Compress Video</div>
            <div className={s.presetChips}>
              {(["high", "balanced", "small"] as const).map((preset) => (
                <button
                  key={preset}
                  type="button"
                  className={`${s.presetChip} ${
                    project.exportSettings.qualityPreset === preset &&
                    !project.exportSettings.targetSizeMb
                      ? s.presetChipActive
                      : ""
                  }`}
                  onClick={() =>
                    onUpdateProject((p) => ({
                      ...p,
                      exportSettings: {
                        ...p.exportSettings,
                        qualityPreset: preset,
                        targetSizeMb: null,
                      },
                    }))
                  }
                >
                  {preset === "high" ? "High Quality" : preset === "balanced" ? "Balanced" : "Small File"}
                </button>
              ))}
            </div>

            <div className={s.fieldGroup}>
              <label className={s.fieldLabel}>Target file size (MB, optional)</label>
              <div className={s.presetChips}>
                {[10, 25, 50, 100].map((mb) => (
                  <button
                    key={mb}
                    type="button"
                    className={`${s.presetChip} ${
                      project.exportSettings.targetSizeMb === mb ? s.presetChipActive : ""
                    }`}
                    onClick={() =>
                      onUpdateProject((p) => ({
                        ...p,
                        exportSettings: {
                          ...p.exportSettings,
                          qualityPreset: "custom",
                          targetSizeMb: mb,
                        },
                      }))
                    }
                  >
                    {mb} MB
                  </button>
                ))}
              </div>
              <input
                type="number"
                min={1}
                max={2000}
                placeholder="Custom MB (e.g. 15)"
                value={project.exportSettings.targetSizeMb ?? ""}
                onChange={(e) => {
                  const val = e.target.value ? Number(e.target.value) : null;
                  onUpdateProject((p) => ({
                    ...p,
                    exportSettings: {
                      ...p.exportSettings,
                      qualityPreset: val ? "custom" : "balanced",
                      targetSizeMb: val,
                    },
                  }));
                }}
                className={`${s.textInput} ${s.monoInput}`}
              />
            </div>

            {project.exportSettings.targetSizeMb && (
              <p className={s.noticeBox}>
                Estimated video bitrate:{" "}
                <strong>
                  {
                    estimateTargetVideoBitrateKbps({
                      targetSizeMb: project.exportSettings.targetSizeMb,
                      durationSeconds: totalDuration,
                      audioBitrateKbps: project.exportSettings.audioBitrateKbps,
                      includeAudio: project.exportSettings.includeAudio,
                    }).videoBitrateKbps
                  }{" "}
                  kbps
                </strong>
                . Target size is an estimate and cannot be guaranteed byte-exact.
              </p>
            )}

            <ActionButton variant="primary" onClick={onOpenExport}>
              Compress & Export
            </ActionButton>
          </div>
        )}

        {/* CONVERT */}
        {activeTool === "convert" && (
          <div className={s.fieldGroup}>
            <div className={s.sectionHeading}>Convert Format</div>
            {(
              [
                { format: "mp4", desc: "MP4 — Broad device compatibility (H.264 + AAC)" },
                { format: "webm", desc: "WebM — Web-oriented video format (VP8/VP9 + Opus)" },
                { format: "gif", desc: "GIF — Animated image without audio" },
              ] as const
            ).map((opt) => (
              <button
                key={opt.format}
                type="button"
                className={`${s.quickActionTile} ${
                  project.exportSettings.format === opt.format ? s.iconBtnActive : ""
                }`}
                onClick={() =>
                  onUpdateProject((p) => ({
                    ...p,
                    exportSettings: {
                      ...p.exportSettings,
                      format: opt.format,
                      videoCodec: "auto",
                      audioCodec: "auto",
                    },
                  }))
                }
              >
                <span>{opt.desc}</span>
              </button>
            ))}

            {!validateCodecContainerPair(
              project.exportSettings.format,
              project.exportSettings.videoCodec,
              project.exportSettings.audioCodec
            ).valid && (
              <p className={`${s.noticeBox} ${s.noticeError}`}>
                Selected codec combination is incompatible with {project.exportSettings.format.toUpperCase()}.
              </p>
            )}

            <ActionButton variant="primary" onClick={onOpenExport}>
              Convert & Export
            </ActionButton>
          </div>
        )}

        {/* RESIZE & CROP & ROTATE */}
        {(activeTool === "resize" || activeTool === "crop") && (
          <div className={s.fieldGroup}>
            <div className={s.sectionHeading}>
              {activeTool === "crop" ? "Crop & Transform" : "Resize & Aspect Ratio"}
            </div>

            {activeTool === "crop" && (
              <div className={s.presetChips}>
                <button
                  type="button"
                  className={s.presetChip}
                  onClick={() =>
                    onUpdateClip(selectedClip.id, (c) => ({
                      ...c,
                      transform: {
                        ...c.transform,
                        crop: { x: 0.1, y: 0.1, width: 0.8, height: 0.8 },
                      },
                    }))
                  }
                >
                  Center Crop
                </button>
                <button
                  type="button"
                  className={s.presetChip}
                  onClick={() =>
                    onUpdateClip(selectedClip.id, (c) => ({
                      ...c,
                      transform: { ...c.transform, crop: null },
                    }))
                  }
                >
                  Reset Crop
                </button>
              </div>
            )}

            <label className={s.fieldLabel}>Aspect Ratio</label>
            <div className={s.presetChips}>
              {ASPECT_PRESETS.map((ap) => (
                <button
                  key={ap.value}
                  type="button"
                  className={`${s.presetChip} ${
                    project.canvas.aspectRatio === ap.value ? s.presetChipActive : ""
                  }`}
                  onClick={() =>
                    onUpdateProject((p) => ({
                      ...p,
                      canvas: { ...p.canvas, aspectRatio: ap.value },
                    }))
                  }
                >
                  {ap.label}
                </button>
              ))}
            </div>

            <label className={s.fieldLabel}>Social Presets</label>
            <div className={s.presetChips}>
              {SOCIAL_PRESETS.map((sp) => (
                <button
                  key={sp.label}
                  type="button"
                  className={s.presetChip}
                  onClick={() =>
                    onUpdateProject((p) => ({
                      ...p,
                      canvas: {
                        ...p.canvas,
                        aspectRatio: sp.aspectRatio,
                        resolutionPreset: sp.resolutionPreset,
                      },
                    }))
                  }
                >
                  {sp.label}
                </button>
              ))}
            </div>

            <label className={s.fieldLabel}>Resolution</label>
            <select
              className={s.selectInput}
              value={project.canvas.resolutionPreset}
              onChange={(e) =>
                onUpdateProject((p) => ({
                  ...p,
                  canvas: {
                    ...p.canvas,
                    resolutionPreset: e.target.value as ResolutionPreset,
                  },
                }))
              }
            >
              <option value="original">Original (no upscaling)</option>
              <option value="2160p">2160p / 4K</option>
              <option value="1440p">1440p</option>
              <option value="1080p">1080p</option>
              <option value="720p">720p</option>
              <option value="480p">480p</option>
              <option value="360p">360p</option>
              <option value="custom">Custom dimensions</option>
            </select>

            {project.canvas.resolutionPreset === "custom" && (
              <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 8 }}>
                <input
                  type="number"
                  min={64}
                  max={3840}
                  value={project.canvas.customWidth}
                  onChange={(e) =>
                    onUpdateProject((p) => ({
                      ...p,
                      canvas: { ...p.canvas, customWidth: Number(e.target.value) || 1280 },
                    }))
                  }
                  className={`${s.textInput} ${s.monoInput}`}
                  aria-label="Custom width"
                />
                <input
                  type="number"
                  min={64}
                  max={2160}
                  value={project.canvas.customHeight}
                  onChange={(e) =>
                    onUpdateProject((p) => ({
                      ...p,
                      canvas: { ...p.canvas, customHeight: Number(e.target.value) || 720 },
                    }))
                  }
                  className={`${s.textInput} ${s.monoInput}`}
                  aria-label="Custom height"
                />
              </div>
            )}

            <label className={s.fieldLabel}>Canvas Fit & Background</label>
            <div className={s.presetChips}>
              {(["fit", "fill", "stretch"] as const).map((fm) => (
                <button
                  key={fm}
                  type="button"
                  className={`${s.presetChip} ${
                    project.canvas.fitMode === fm ? s.presetChipActive : ""
                  }`}
                  onClick={() =>
                    onUpdateProject((p) => ({ ...p, canvas: { ...p.canvas, fitMode: fm } }))
                  }
                >
                  {fm === "fit" ? "Fit with padding" : fm === "fill" ? "Fill (crop)" : "Stretch"}
                </button>
              ))}
            </div>

            <div className={s.presetChips}>
              {(["black", "white", "blur", "custom"] as const).map((bm) => (
                <button
                  key={bm}
                  type="button"
                  className={`${s.presetChip} ${
                    project.canvas.backgroundMode === bm ? s.presetChipActive : ""
                  }`}
                  onClick={() =>
                    onUpdateProject((p) => ({
                      ...p,
                      canvas: { ...p.canvas, backgroundMode: bm },
                    }))
                  }
                >
                  {bm}
                </button>
              ))}
            </div>

            <label className={s.fieldLabel}>Rotate & Flip</label>
            <div className={s.presetChips}>
              <button
                type="button"
                className={s.iconBtn}
                onClick={() =>
                  onUpdateClip(selectedClip.id, (c) => ({
                    ...c,
                    transform: {
                      ...c.transform,
                      rotation: ((c.transform.rotation + 90) % 360) as 0 | 90 | 180 | 270,
                    },
                  }))
                }
              >
                <RotateCw size={14} /> 90°
              </button>
              <button
                type="button"
                className={s.iconBtn}
                onClick={() =>
                  onUpdateClip(selectedClip.id, (c) => ({
                    ...c,
                    transform: {
                      ...c.transform,
                      rotation: ((c.transform.rotation + 270) % 360) as 0 | 90 | 180 | 270,
                    },
                  }))
                }
              >
                <RotateCcw size={14} /> -90°
              </button>
              <button
                type="button"
                className={`${s.iconBtn} ${selectedClip.transform.flipH ? s.iconBtnActive : ""}`}
                onClick={() =>
                  onUpdateClip(selectedClip.id, (c) => ({
                    ...c,
                    transform: { ...c.transform, flipH: !c.transform.flipH },
                  }))
                }
              >
                <FlipHorizontal size={14} /> Flip H
              </button>
              <button
                type="button"
                className={`${s.iconBtn} ${selectedClip.transform.flipV ? s.iconBtnActive : ""}`}
                onClick={() =>
                  onUpdateClip(selectedClip.id, (c) => ({
                    ...c,
                    transform: { ...c.transform, flipV: !c.transform.flipV },
                  }))
                }
              >
                <FlipVertical size={14} /> Flip V
              </button>
              <button
                type="button"
                className={s.presetChip}
                onClick={() =>
                  onUpdateClip(selectedClip.id, (c) => ({
                    ...c,
                    transform: createDefaultTransform(),
                  }))
                }
              >
                Reset
              </button>
            </div>
          </div>
        )}

        {/* SPEED */}
        {activeTool === "speed" && (
          <div className={s.fieldGroup}>
            <div className={s.sectionHeading}>Playback Speed</div>
            <div className={s.presetChips}>
              {SPEED_PRESETS.map((sp) => (
                <button
                  key={sp}
                  type="button"
                  className={`${s.presetChip} ${
                    Math.abs(selectedClip.speed - sp) < 0.01 ? s.presetChipActive : ""
                  }`}
                  onClick={() => onUpdateClip(selectedClip.id, (c) => ({ ...c, speed: sp }))}
                >
                  {sp}×
                </button>
              ))}
            </div>
            <p className={s.noticeBox}>
              Original clip: {formatTimestamp(selectedClip.outPoint - selectedClip.inPoint, true)} →
              New duration: <strong>{formatTimestamp(clipOutDur, true)}</strong>. Audio pitch is
              preserved using FFmpeg atempo filtering.
            </p>
          </div>
        )}

        {/* VIDEO TO GIF */}
        {activeTool === "gif" && (
          <div className={s.fieldGroup}>
            <div className={s.sectionHeading}>Video to GIF</div>
            <label className={s.fieldLabel}>Frame Rate (FPS)</label>
            <div className={s.presetChips}>
              {[5, 10, 15, 20, 24].map((fps) => (
                <button
                  key={fps}
                  type="button"
                  className={`${s.presetChip} ${
                    project.exportSettings.gifFps === fps ? s.presetChipActive : ""
                  }`}
                  onClick={() =>
                    onUpdateProject((p) => ({
                      ...p,
                      exportSettings: { ...p.exportSettings, format: "gif", gifFps: fps },
                    }))
                  }
                >
                  {fps} FPS
                </button>
              ))}
            </div>

            <label style={{ display: "flex", alignItems: "center", gap: 8, fontSize: "0.82rem" }}>
              <input
                type="checkbox"
                checked={project.exportSettings.gifLoop}
                onChange={(e) =>
                  onUpdateProject((p) => ({
                    ...p,
                    exportSettings: { ...p.exportSettings, format: "gif", gifLoop: e.target.checked },
                  }))
                }
              />
              Loop GIF infinitely
            </label>

            <p className={s.noticeBox}>
              Uses adaptive palette generation and Bayer dithering. GIF files are larger than MP4 or
              WebM for the same clip.
            </p>

            <ActionButton
              variant="primary"
              onClick={() => {
                onUpdateProject((p) => ({
                  ...p,
                  exportSettings: { ...p.exportSettings, format: "gif" },
                }));
                onOpenExport();
              }}
            >
              Export GIF
            </ActionButton>
          </div>
        )}

        {/* EXTRACT AUDIO / REMOVE AUDIO */}
        {(activeTool === "extract-audio" || activeTool === "remove-audio") && (
          <div className={s.fieldGroup}>
            <div className={s.sectionHeading}>
              {activeTool === "extract-audio" ? "Extract Audio" : "Audio Controls"}
            </div>
            {!selectedAsset.hasAudio && (
              <p className={`${s.noticeBox} ${s.noticeError}`}>
                This video does not appear to contain an audio track.
              </p>
            )}

            {activeTool === "extract-audio" ? (
              <>
                <label className={s.fieldLabel}>Audio Format</label>
                <div className={s.presetChips}>
                  {(["mp3", "wav", "aac", "m4a", "ogg", "flac"] as const).map((fmt) => (
                    <button
                      key={fmt}
                      type="button"
                      className={`${s.presetChip} ${
                        project.exportSettings.format === fmt ? s.presetChipActive : ""
                      }`}
                      onClick={() =>
                        onUpdateProject((p) => ({
                          ...p,
                          exportSettings: { ...p.exportSettings, format: fmt },
                        }))
                      }
                    >
                      {fmt.toUpperCase()}
                    </button>
                  ))}
                </div>
                <ActionButton
                  variant="primary"
                  disabled={!selectedAsset.hasAudio}
                  onClick={onOpenExport}
                >
                  Extract & Download Audio
                </ActionButton>
              </>
            ) : (
              <>
                <label style={{ display: "flex", alignItems: "center", gap: 8, fontSize: "0.85rem" }}>
                  <input
                    type="checkbox"
                    checked={selectedClip.muted || !project.exportSettings.includeAudio}
                    onChange={(e) => {
                      const mute = e.target.checked;
                      onUpdateClip(selectedClip.id, (c) => ({ ...c, muted: mute }));
                      onUpdateProject((p) => ({
                        ...p,
                        exportSettings: { ...p.exportSettings, includeAudio: !mute },
                      }));
                    }}
                  />
                  Remove audio track on export
                </label>

                <label className={s.fieldLabel}>
                  Clip Volume ({Math.round(selectedClip.volume * 100)}%)
                </label>
                <input
                  type="range"
                  min={0}
                  max={2}
                  step={0.05}
                  value={selectedClip.volume}
                  onChange={(e) =>
                    onUpdateClip(selectedClip.id, (c) => ({
                      ...c,
                      volume: Number(e.target.value),
                    }))
                  }
                />

                <ActionButton variant="primary" onClick={onOpenExport}>
                  Export Video
                </ActionButton>
              </>
            )}
          </div>
        )}

        {/* EXTRACT FRAMES */}
        {activeTool === "extract-frames" && (
          <div className={s.fieldGroup}>
            <div className={s.sectionHeading}>Extract Video Frames</div>
            <div className={s.presetChips}>
              {(
                [
                  { id: "current", label: "Current frame" },
                  { id: "interval", label: "Every N sec" },
                  { id: "count", label: "N evenly spaced" },
                ] as const
              ).map((m) => (
                <button
                  key={m.id}
                  type="button"
                  className={`${s.presetChip} ${frameMode === m.id ? s.presetChipActive : ""}`}
                  onClick={() => setFrameMode(m.id)}
                >
                  {m.label}
                </button>
              ))}
            </div>

            {frameMode !== "current" && (
              <label className={s.fieldLabel}>
                {frameMode === "interval" ? "Interval (seconds)" : "Number of frames"}
                <input
                  type="number"
                  min={1}
                  max={40}
                  value={frameParam}
                  onChange={(e) => setFrameParam(Number(e.target.value) || 4)}
                  className={`${s.textInput} ${s.monoInput}`}
                  style={{ width: 90 }}
                />
              </label>
            )}

            <div className={s.presetChips}>
              {(["png", "jpeg", "webp"] as const).map((fmt) => (
                <button
                  key={fmt}
                  type="button"
                  className={`${s.presetChip} ${frameFormat === fmt ? s.presetChipActive : ""}`}
                  onClick={() => setFrameFormat(fmt)}
                >
                  {fmt === "jpeg" ? "JPG" : fmt.toUpperCase()}
                </button>
              ))}
            </div>

            <ActionButton
              variant="primary"
              loading={framesBusy}
              onClick={() => void handleExtractFrames()}
            >
              Extract Frames
            </ActionButton>

            {extractedFrames.length > 0 && (
              <div className={s.fieldGroup}>
                {extractedFrames.length > 1 && (
                  <ActionButton variant="secondary" onClick={() => void handleDownloadFramesZip()}>
                    <Archive size={14} />
                    Download ZIP ({extractedFrames.length})
                  </ActionButton>
                )}
                {extractedFrames.slice(0, 8).map((frame) => (
                  <div
                    key={frame.filename}
                    style={{
                      display: "flex",
                      alignItems: "center",
                      justifyContent: "space-between",
                      gap: 8,
                      padding: 6,
                      borderRadius: 8,
                      border: "1px solid var(--border)",
                      background: "var(--surface-inset)",
                    }}
                  >
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={frame.url}
                      alt={frame.filename}
                      style={{ width: 48, height: 32, objectFit: "cover", borderRadius: 4 }}
                    />
                    <div style={{ flex: 1, minWidth: 0 }}>
                      <div className={s.mediaMetaTitle}>{frame.filename}</div>
                      <div className={s.mediaMetaSub}>
                        {frame.width}×{frame.height}
                      </div>
                    </div>
                    <button
                      type="button"
                      className={s.iconBtn}
                      onClick={() => downloadBlob(frame.blob, frame.filename)}
                      aria-label="Download frame"
                    >
                      <Download size={13} />
                    </button>
                    <button
                      type="button"
                      className={s.iconBtn}
                      onClick={() => handleOpenFrameInTool(frame, "image-compressor")}
                      title="Open in Image Compressor"
                    >
                      <ExternalLink size={13} />
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {/* WATERMARK & TEXT OVERLAY */}
        {activeTool === "watermark" && (
          <div className={s.fieldGroup}>
            <div className={s.sectionHeading}>Text & Watermarks</div>
            <div className={s.presetChips}>
              <button
                type="button"
                className={s.iconBtn}
                onClick={() =>
                  onUpdateProject((p) => ({
                    ...p,
                    overlays: [...p.overlays, createDefaultTextOverlay("Ramupod")],
                  }))
                }
              >
                <Plus size={14} /> Add Text
              </button>
              {assets
                .filter((a) => a.kind === "image")
                .map((img) => (
                  <button
                    key={img.id}
                    type="button"
                    className={s.iconBtn}
                    onClick={() =>
                      onUpdateProject((p) => ({
                        ...p,
                        overlays: [...p.overlays, createDefaultImageOverlay(img.id)],
                      }))
                    }
                  >
                    <Plus size={14} /> {img.name.slice(0, 12)}
                  </button>
                ))}
            </div>

            {project.overlays.map((ov: OverlayItem) => (
              <div
                key={ov.id}
                style={{
                  padding: 10,
                  borderRadius: 10,
                  border: "1px solid var(--border-strong)",
                  background: "var(--surface-inset)",
                  display: "flex",
                  flexDirection: "column",
                  gap: 8,
                }}
              >
                <div className={s.sectionHeading}>
                  <span>{ov.kind === "text" ? "Text Overlay" : "Image Watermark"}</span>
                  <button
                    type="button"
                    className={s.iconBtn}
                    onClick={() =>
                      onUpdateProject((p) => ({
                        ...p,
                        overlays: p.overlays.filter((item) => item.id !== ov.id),
                      }))
                    }
                  >
                    <Trash2 size={13} />
                  </button>
                </div>

                {ov.kind === "text" && (
                  <>
                    <input
                      className={s.textInput}
                      value={ov.text}
                      onChange={(e) =>
                        onUpdateProject((p) => ({
                          ...p,
                          overlays: p.overlays.map((item) =>
                            item.id === ov.id ? { ...item, text: e.target.value } : item
                          ),
                        }))
                      }
                    />
                    <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 6 }}>
                      <input
                        type="color"
                        value={ov.color}
                        onChange={(e) =>
                          onUpdateProject((p) => ({
                            ...p,
                            overlays: p.overlays.map((item) =>
                              item.id === ov.id ? { ...item, color: e.target.value } : item
                            ),
                          }))
                        }
                        aria-label="Text color"
                      />
                      <input
                        type="number"
                        min={14}
                        max={120}
                        value={ov.fontSize}
                        onChange={(e) =>
                          onUpdateProject((p) => ({
                            ...p,
                            overlays: p.overlays.map((item) =>
                              item.id === ov.id
                                ? { ...item, fontSize: Number(e.target.value) || 32 }
                                : item
                            ),
                          }))
                        }
                        className={s.textInput}
                        aria-label="Font size"
                      />
                    </div>
                  </>
                )}

                <label className={s.fieldLabel}>
                  Opacity ({Math.round(ov.opacity * 100)}%)
                  <input
                    type="range"
                    min={0.1}
                    max={1}
                    step={0.05}
                    value={ov.opacity}
                    onChange={(e) =>
                      onUpdateProject((p) => ({
                        ...p,
                        overlays: p.overlays.map((item) =>
                          item.id === ov.id ? { ...item, opacity: Number(e.target.value) } : item
                        ),
                      }))
                    }
                  />
                </label>
                <p style={{ fontSize: "0.74rem", color: "var(--muted)", margin: 0 }}>
                  Tip: Drag the overlay directly on the video preview canvas to reposition it.
                </p>
              </div>
            ))}
          </div>
        )}

        {/* SUBTITLES */}
        {activeTool === "subtitles" && (
          <div className={s.fieldGroup}>
            <div className={s.sectionHeading}>Subtitles</div>
            <div className={s.presetChips}>
              <label className={s.iconBtn} style={{ cursor: "pointer" }}>
                Import SRT/VTT
                <input
                  type="file"
                  accept=".srt,.vtt"
                  hidden
                  onChange={async (e) => {
                    const file = e.target.files?.[0];
                    if (!file) return;
                    const text = await file.text();
                    const parsed = parseSubtitles(text);
                    onUpdateProject((p) => ({ ...p, subtitles: parsed }));
                    onNotice(`Imported ${parsed.length} subtitle segments.`, "success");
                  }}
                />
              </label>
              <button
                type="button"
                className={s.iconBtn}
                onClick={() => {
                  const newSeg: SubtitleSegment = {
                    id: `sub-${Date.now()}`,
                    startTime: playheadTime,
                    endTime: Math.min(totalDuration, playheadTime + 2.5),
                    text: "New subtitle",
                  };
                  onUpdateProject((p) => ({
                    ...p,
                    subtitles: [...p.subtitles, newSeg].sort((a, b) => a.startTime - b.startTime),
                  }));
                }}
              >
                <Plus size={14} /> Add
              </button>
              {project.subtitles.length > 0 && (
                <>
                  <button
                    type="button"
                    className={s.presetChip}
                    onClick={() =>
                      downloadBlob(
                        new Blob([serializeSrt(project.subtitles)], { type: "text/plain" }),
                        "subtitles.srt"
                      )
                    }
                  >
                    Download SRT
                  </button>
                  <button
                    type="button"
                    className={s.presetChip}
                    onClick={() =>
                      downloadBlob(
                        new Blob([serializeVtt(project.subtitles)], { type: "text/vtt" }),
                        "subtitles.vtt"
                      )
                    }
                  >
                    Download VTT
                  </button>
                </>
              )}
            </div>

            {project.subtitles.length > 0 && (
              <>
                <div style={{ display: "flex", gap: 6, alignItems: "center" }}>
                  <input
                    type="number"
                    step={0.1}
                    value={subShift}
                    onChange={(e) => setSubShift(Number(e.target.value) || 0)}
                    className={`${s.textInput} ${s.monoInput}`}
                    style={{ width: 80 }}
                  />
                  <button
                    type="button"
                    className={s.presetChip}
                    onClick={() =>
                      onUpdateProject((p) => ({
                        ...p,
                        subtitles: shiftSubtitles(p.subtitles, subShift),
                      }))
                    }
                  >
                    Shift All (s)
                  </button>
                </div>

                <div style={{ display: "flex", gap: 6 }}>
                  <input
                    className={s.textInput}
                    placeholder="Find..."
                    value={subSearch}
                    onChange={(e) => setSubSearch(e.target.value)}
                  />
                  <input
                    className={s.textInput}
                    placeholder="Replace..."
                    value={subReplace}
                    onChange={(e) => setSubReplace(e.target.value)}
                  />
                  <button
                    type="button"
                    className={s.presetChip}
                    onClick={() =>
                      onUpdateProject((p) => ({
                        ...p,
                        subtitles: replaceSubtitleText(p.subtitles, subSearch, subReplace),
                      }))
                    }
                  >
                    Replace
                  </button>
                </div>

                <label style={{ display: "flex", alignItems: "center", gap: 8, fontSize: "0.8rem" }}>
                  <input
                    type="checkbox"
                    checked={project.exportSettings.burnSubtitles}
                    onChange={(e) =>
                      onUpdateProject((p) => ({
                        ...p,
                        exportSettings: { ...p.exportSettings, burnSubtitles: e.target.checked },
                      }))
                    }
                  />
                  Burn subtitles into video on export
                </label>

                <div style={{ display: "flex", flexDirection: "column", gap: 6, maxHeight: 220, overflowY: "auto" }}>
                  {project.subtitles.map((seg) => (
                    <div
                      key={seg.id}
                      style={{
                        padding: 6,
                        borderRadius: 8,
                        border: "1px solid var(--border)",
                        background: "var(--surface-inset)",
                        display: "flex",
                        flexDirection: "column",
                        gap: 4,
                      }}
                    >
                      <div style={{ display: "flex", justifyContent: "space-between", fontSize: "0.72rem" }}>
                        <button
                          type="button"
                          className={s.presetChip}
                          onClick={() => onSeek(seg.startTime)}
                        >
                          {formatTimestamp(seg.startTime, true)} → {formatTimestamp(seg.endTime, true)}
                        </button>
                        <button
                          type="button"
                          className={s.iconBtn}
                          onClick={() =>
                            onUpdateProject((p) => ({
                              ...p,
                              subtitles: p.subtitles.filter((x) => x.id !== seg.id),
                            }))
                          }
                        >
                          <Trash2 size={12} />
                        </button>
                      </div>
                      <textarea
                        rows={2}
                        className={s.textareaInput}
                        value={seg.text}
                        onChange={(e) =>
                          onUpdateProject((p) => ({
                            ...p,
                            subtitles: p.subtitles.map((x) =>
                              x.id === seg.id ? { ...x, text: e.target.value } : x
                            ),
                          }))
                        }
                      />
                    </div>
                  ))}
                </div>
              </>
            )}
          </div>
        )}

        {/* ADJUSTMENTS (in Studio or Merge) */}
        {(activeTool === "studio" || activeTool === "merge") && (
          <div className={s.fieldGroup}>
            <div className={s.sectionHeading}>
              <span>Visual Adjustments</span>
              <button
                type="button"
                className={s.presetChip}
                onClick={() =>
                  onUpdateClip(selectedClip.id, (c) => ({
                    ...c,
                    adjustments: createDefaultAdjustments(),
                  }))
                }
              >
                Reset
              </button>
            </div>
            <label className={s.fieldLabel}>
              Brightness ({selectedClip.adjustments.brightness.toFixed(2)})
              <input
                type="range"
                min={-0.4}
                max={0.4}
                step={0.05}
                value={selectedClip.adjustments.brightness}
                onChange={(e) =>
                  onUpdateClip(selectedClip.id, (c) => ({
                    ...c,
                    adjustments: { ...c.adjustments, brightness: Number(e.target.value) },
                  }))
                }
              />
            </label>
            <label className={s.fieldLabel}>
              Contrast ({selectedClip.adjustments.contrast.toFixed(2)})
              <input
                type="range"
                min={0.5}
                max={1.5}
                step={0.05}
                value={selectedClip.adjustments.contrast}
                onChange={(e) =>
                  onUpdateClip(selectedClip.id, (c) => ({
                    ...c,
                    adjustments: { ...c.adjustments, contrast: Number(e.target.value) },
                  }))
                }
              />
            </label>
            <label className={s.fieldLabel}>
              Saturation ({selectedClip.adjustments.saturation.toFixed(2)})
              <input
                type="range"
                min={0}
                max={2}
                step={0.05}
                value={selectedClip.adjustments.saturation}
                onChange={(e) =>
                  onUpdateClip(selectedClip.id, (c) => ({
                    ...c,
                    adjustments: { ...c.adjustments, saturation: Number(e.target.value) },
                  }))
                }
              />
            </label>
            <label style={{ display: "flex", alignItems: "center", gap: 8, fontSize: "0.82rem" }}>
              <input
                type="checkbox"
                checked={selectedClip.adjustments.grayscale}
                onChange={(e) =>
                  onUpdateClip(selectedClip.id, (c) => ({
                    ...c,
                    adjustments: { ...c.adjustments, grayscale: e.target.checked },
                  }))
                }
              />
              Grayscale
            </label>
          </div>
        )}
      </div>
    </aside>
  );
}
