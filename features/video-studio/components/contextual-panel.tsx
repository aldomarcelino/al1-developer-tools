"use client";

import { TextField, TextAreaField } from "@/components/ui/text-field";
import { Checkbox } from "@/components/ui/checkbox";
import { NumberInput } from "@/components/ui/number-input";
import { CustomSelect } from "@/components/ui/custom-select";
import { RangeInput } from "@/components/ui/range-input";
import React, { useState } from "react";
import { useRouter } from "next/navigation";
import { useI18n } from "@/lib/i18n/context";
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

const ASPECT_PRESETS: AspectRatioPreset[] = [
  "original",
  "16:9",
  "9:16",
  "1:1",
  "4:5",
  "4:3",
  "21:9",
  "custom",
];

const SOCIAL_PRESETS: {
  key: "tiktok" | "youtube" | "igFeed" | "igSquare" | "linkedin";
  aspectRatio: AspectRatioPreset;
  resolutionPreset: ResolutionPreset;
}[] = [
  { key: "tiktok", aspectRatio: "9:16", resolutionPreset: "1080p" },
  { key: "youtube", aspectRatio: "16:9", resolutionPreset: "1080p" },
  { key: "igFeed", aspectRatio: "4:5", resolutionPreset: "1080p" },
  { key: "igSquare", aspectRatio: "1:1", resolutionPreset: "1080p" },
  { key: "linkedin", aspectRatio: "16:9", resolutionPreset: "720p" },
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
  const videoStudio = useI18n().t.videoStudio;
  const copy = videoStudio.panel;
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
      <aside className={s.panelCard} aria-label={copy.propertiesAria}>
        <div className={s.panelBody}>
          <p className={s.fieldLabel}>{copy.propertiesAria}</p>
          <p style={{ fontSize: "0.85rem", color: "var(--muted)" }}>
            {copy.selectClipHint}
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
      onNotice(copy.splitNeedTwo, "error");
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
      onNotice(copy.splitDone.replace("{count}", String(res.length)), "success");
    } catch (err) {
      onNotice(err instanceof Error ? err.message : copy.splitFailed, "error");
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
    downloadBlob(
      new Blob([zipBytes], { type: "application/zip" }),
      "ramupod-split-videos.zip"
    );
  };

  const handleExtractFrames = async () => {
    setFramesBusy(true);
    try {
      const dur = selectedAsset.duration || clipOutDur;
      let timestamps: number[] = [];
      if (frameMode === "current") {
        const localOffset =
          Math.max(0, playheadTime - selectedClip.startTime) * selectedClip.speed;
        timestamps = [selectedClip.inPoint + localOffset];
      } else if (frameMode === "interval") {
        const step = Math.max(0.5, frameParam);
        for (
          let t = selectedClip.inPoint;
          t <= selectedClip.outPoint && timestamps.length < 50;
          t += step
        ) {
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
      onNotice(copy.framesExtracted.replace("{count}", String(frames.length)), "success");
    } catch (err) {
      onNotice(err instanceof Error ? err.message : copy.framesFailed, "error");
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
    const url = prepareToolFile({ tool: target, label: copy.openFrameLabel }, file);
    router.push(url);
  };

  return (
    <aside className={s.panelCard} aria-label={copy.contextualAria}>
      <div className={s.panelBody}>
        {/* TRIM */}
        {(activeTool === "trim" || activeTool === "studio") && (
          <div className={s.fieldGroup}>
            <div className={s.sectionHeading}>
              <span>{copy.trimClipTitle}</span>
              <span className={s.timecodeBadge} style={{ color: "var(--muted)" }}>
                {formatTimestamp(clipOutDur, true)}
              </span>
            </div>

            <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 8 }}>
              <div className={s.fieldGroup}>
                <TextField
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
                  label={copy.startLabel}
                />
                <button
                  type="button"
                  className={s.presetChip}
                  onClick={() => {
                    const local =
                      selectedClip.inPoint +
                      Math.max(0, playheadTime - selectedClip.startTime) *
                        selectedClip.speed;
                    if (local < selectedClip.outPoint - 0.1) {
                      onUpdateClip(selectedClip.id, (c) => ({ ...c, inPoint: local }));
                    }
                  }}
                >
                  {copy.setStartPlayhead}
                </button>
              </div>

              <div className={s.fieldGroup}>
                <TextField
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
                  label={copy.endLabel}
                />
                <button
                  type="button"
                  className={s.presetChip}
                  onClick={() => {
                    const local =
                      selectedClip.inPoint +
                      Math.max(0, playheadTime - selectedClip.startTime) *
                        selectedClip.speed;
                    if (local > selectedClip.inPoint + 0.1) {
                      onUpdateClip(selectedClip.id, (c) => ({ ...c, outPoint: local }));
                    }
                  }}
                >
                  {copy.setEndPlayhead}
                </button>
              </div>
            </div>

            {activeTool === "trim" && (
              <>
                <label
                  style={{
                    display: "flex",
                    alignItems: "center",
                    gap: 8,
                    fontSize: "0.8rem",
                  }}
                >
                  <Checkbox
                    checked={project.exportSettings.fastTrim}
                    onChange={(e) =>
                      onUpdateProject((p) => ({
                        ...p,
                        exportSettings: {
                          ...p.exportSettings,
                          fastTrim: e.target.checked,
                        },
                      }))
                    }
                  />
                  {copy.fastTrimLabel}
                </label>
                <p className={s.noticeBox}>
                  {project.exportSettings.fastTrim
                    ? copy.fastTrimNote
                    : copy.preciseTrimNote}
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
                  {copy.resetTrim}
                </button>
              </>
            )}
          </div>
        )}

        {/* SPLIT */}
        {activeTool === "split" && (
          <div className={s.fieldGroup}>
            <div className={s.sectionHeading}>{copy.splitTitle}</div>
            <div className={s.presetChips}>
              <button
                type="button"
                className={`${s.presetChip} ${splitMode === "equal" ? s.presetChipActive : ""}`}
                onClick={() => setSplitMode("equal")}
              >
                {copy.equalParts}
              </button>
              <button
                type="button"
                className={`${s.presetChip} ${splitMode === "interval" ? s.presetChipActive : ""}`}
                onClick={() => setSplitMode("interval")}
              >
                {copy.everyNSec}
              </button>
            </div>
            <NumberInput
              min={splitMode === "equal" ? 2 : 1}
              max={splitMode === "equal" ? 20 : 600}
              value={splitValue}
              onChange={(e) => setSplitValue(Number(e.target.value) || 2)}
              className={`${s.textInput} ${s.monoInput}`}
              style={{ width: 90 }}
              label={splitMode === "equal" ? copy.numParts : copy.segDuration}
              fieldClassName={s.fieldLabel}
            />

            <div className={s.noticeBox}>
              <strong>
                {copy.expectedSegments.replace("{count}", String(buildSegments().length))}
              </strong>
              <ul style={{ margin: "6px 0 0", paddingLeft: 18 }}>
                {buildSegments().map((seg) => (
                  <li key={seg.index}>
                    {copy.partLabel.replace(
                      "{index}",
                      String(seg.index + 1).padStart(2, "0")
                    )}{" "}
                    {formatTimestamp(seg.startTime)}–{formatTimestamp(seg.endTime)}
                  </li>
                ))}
              </ul>
            </div>

            <ActionButton
              variant="primary"
              loading={splitBusy}
              onClick={() => void handleRunSplit()}
            >
              {copy.splitNow}
            </ActionButton>

            {splitResults.length > 0 && (
              <div className={s.fieldGroup}>
                <ActionButton
                  variant="secondary"
                  onClick={() => void handleDownloadSplitZip()}
                >
                  <Archive size={14} />
                  {copy.downloadAllZip}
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
            <div className={s.sectionHeading}>{copy.compressTitle}</div>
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
                  {videoStudio.exportModal.qualities[preset]}
                </button>
              ))}
            </div>

            <div className={s.fieldGroup}>
              <label className={s.fieldLabel}>{copy.targetSizeLabel}</label>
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
              <NumberInput
                min={1}
                max={2000}
                placeholder={copy.customMbPlaceholder}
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
                aria-label={copy.customMbPlaceholder}
              />
            </div>

            {project.exportSettings.targetSizeMb && (
              <p className={s.noticeBox}>
                {copy.estBitratePrefix}{" "}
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
                {copy.estBitrateSuffix}
              </p>
            )}

            <ActionButton variant="primary" onClick={onOpenExport}>
              {copy.compressExport}
            </ActionButton>
          </div>
        )}

        {/* CONVERT */}
        {activeTool === "convert" && (
          <div className={s.fieldGroup}>
            <div className={s.sectionHeading}>{copy.convertTitle}</div>
            {(
              [
                { format: "mp4", desc: copy.convertOptions.mp4 },
                { format: "webm", desc: copy.convertOptions.webm },
                { format: "gif", desc: copy.convertOptions.gif },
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
                {copy.incompatibleCodec.replace(
                  "{format}",
                  project.exportSettings.format.toUpperCase()
                )}
              </p>
            )}

            <ActionButton variant="primary" onClick={onOpenExport}>
              {copy.convertExport}
            </ActionButton>
          </div>
        )}

        {/* RESIZE & CROP & ROTATE */}
        {(activeTool === "resize" || activeTool === "crop") && (
          <div className={s.fieldGroup}>
            <div className={s.sectionHeading}>
              {activeTool === "crop" ? copy.cropTransformTitle : copy.resizeAspectTitle}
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
                  {copy.centerCrop}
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
                  {copy.resetCrop}
                </button>
              </div>
            )}

            <label className={s.fieldLabel}>{copy.aspectRatioLabel}</label>
            <div className={s.presetChips}>
              {ASPECT_PRESETS.map((ap) => (
                <button
                  key={ap}
                  type="button"
                  className={`${s.presetChip} ${
                    project.canvas.aspectRatio === ap ? s.presetChipActive : ""
                  }`}
                  onClick={() =>
                    onUpdateProject((p) => ({
                      ...p,
                      canvas: { ...p.canvas, aspectRatio: ap },
                    }))
                  }
                >
                  {copy.aspectPresets[ap]}
                </button>
              ))}
            </div>

            <label className={s.fieldLabel}>{copy.socialPresetsLabel}</label>
            <div className={s.presetChips}>
              {SOCIAL_PRESETS.map((sp) => (
                <button
                  key={sp.key}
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
                  {copy.socialPresets[sp.key]}
                </button>
              ))}
            </div>

            <CustomSelect
              label={copy.resolutionLabel}
              layout="stacked"
              value={project.canvas.resolutionPreset}
              onChange={(value) =>
                onUpdateProject((p) => ({
                  ...p,
                  canvas: {
                    ...p.canvas,
                    resolutionPreset: value as ResolutionPreset,
                  },
                }))
              }
              options={[
                { value: "original", label: copy.resolutionOptions.original },
                { value: "2160p", label: copy.resolutionOptions["2160p"] },
                { value: "1440p", label: copy.resolutionOptions["1440p"] },
                { value: "1080p", label: copy.resolutionOptions["1080p"] },
                { value: "720p", label: copy.resolutionOptions["720p"] },
                { value: "480p", label: copy.resolutionOptions["480p"] },
                { value: "360p", label: copy.resolutionOptions["360p"] },
                { value: "custom", label: copy.resolutionOptions.custom },
              ]}
            />

            {project.canvas.resolutionPreset === "custom" && (
              <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 8 }}>
                <NumberInput
                  min={64}
                  max={3840}
                  value={project.canvas.customWidth}
                  onChange={(e) =>
                    onUpdateProject((p) => ({
                      ...p,
                      canvas: {
                        ...p.canvas,
                        customWidth: Number(e.target.value) || 1280,
                      },
                    }))
                  }
                  className={`${s.textInput} ${s.monoInput}`}
                  aria-label={copy.customWidth}
                />
                <NumberInput
                  min={64}
                  max={2160}
                  value={project.canvas.customHeight}
                  onChange={(e) =>
                    onUpdateProject((p) => ({
                      ...p,
                      canvas: {
                        ...p.canvas,
                        customHeight: Number(e.target.value) || 720,
                      },
                    }))
                  }
                  className={`${s.textInput} ${s.monoInput}`}
                  aria-label={copy.customHeight}
                />
              </div>
            )}

            <label className={s.fieldLabel}>{copy.canvasFitLabel}</label>
            <div className={s.presetChips}>
              {(["fit", "fill", "stretch"] as const).map((fm) => (
                <button
                  key={fm}
                  type="button"
                  className={`${s.presetChip} ${
                    project.canvas.fitMode === fm ? s.presetChipActive : ""
                  }`}
                  onClick={() =>
                    onUpdateProject((p) => ({
                      ...p,
                      canvas: { ...p.canvas, fitMode: fm },
                    }))
                  }
                >
                  {copy.fitModes[fm]}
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
                  {copy.bgModes[bm]}
                </button>
              ))}
            </div>

            <label className={s.fieldLabel}>{copy.rotateFlipLabel}</label>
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
                      rotation: ((c.transform.rotation + 270) % 360) as
                        0 | 90 | 180 | 270,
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
                <FlipHorizontal size={14} /> {copy.flipH}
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
                <FlipVertical size={14} /> {copy.flipV}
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
                {copy.reset}
              </button>
            </div>
          </div>
        )}

        {/* SPEED */}
        {activeTool === "speed" && (
          <div className={s.fieldGroup}>
            <div className={s.sectionHeading}>{copy.speedTitle}</div>
            <div className={s.presetChips}>
              {SPEED_PRESETS.map((sp) => (
                <button
                  key={sp}
                  type="button"
                  className={`${s.presetChip} ${
                    Math.abs(selectedClip.speed - sp) < 0.01 ? s.presetChipActive : ""
                  }`}
                  onClick={() =>
                    onUpdateClip(selectedClip.id, (c) => ({ ...c, speed: sp }))
                  }
                >
                  {sp}×
                </button>
              ))}
            </div>
            <p className={s.noticeBox}>
              {copy.speedNote
                .replace(
                  "{orig}",
                  formatTimestamp(selectedClip.outPoint - selectedClip.inPoint, true)
                )
                .replace("{next}", formatTimestamp(clipOutDur, true))}
            </p>
          </div>
        )}

        {/* VIDEO TO GIF */}
        {activeTool === "gif" && (
          <div className={s.fieldGroup}>
            <div className={s.sectionHeading}>{copy.gifTitle}</div>
            <label className={s.fieldLabel}>{copy.fpsLabel}</label>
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

            <label
              style={{
                display: "flex",
                alignItems: "center",
                gap: 8,
                fontSize: "0.82rem",
              }}
            >
              <Checkbox
                checked={project.exportSettings.gifLoop}
                onChange={(e) =>
                  onUpdateProject((p) => ({
                    ...p,
                    exportSettings: {
                      ...p.exportSettings,
                      format: "gif",
                      gifLoop: e.target.checked,
                    },
                  }))
                }
              />
              {copy.gifLoop}
            </label>

            <p className={s.noticeBox}>{copy.gifNote}</p>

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
              {copy.exportGif}
            </ActionButton>
          </div>
        )}

        {/* EXTRACT AUDIO / REMOVE AUDIO */}
        {(activeTool === "extract-audio" || activeTool === "remove-audio") && (
          <div className={s.fieldGroup}>
            <div className={s.sectionHeading}>
              {activeTool === "extract-audio"
                ? copy.extractAudioTitle
                : copy.audioControlsTitle}
            </div>
            {!selectedAsset.hasAudio && (
              <p className={`${s.noticeBox} ${s.noticeError}`}>{copy.noAudioNotice}</p>
            )}

            {activeTool === "extract-audio" ? (
              <>
                <label className={s.fieldLabel}>{copy.audioFormatLabel}</label>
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
                  {copy.extractAudioBtn}
                </ActionButton>
              </>
            ) : (
              <>
                <label
                  style={{
                    display: "flex",
                    alignItems: "center",
                    gap: 8,
                    fontSize: "0.85rem",
                  }}
                >
                  <Checkbox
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
                  {copy.removeAudioCheck}
                </label>

                <label className={s.fieldLabel}>
                  {copy.clipVolume.replace(
                    "{pct}",
                    String(Math.round(selectedClip.volume * 100))
                  )}
                </label>
                <RangeInput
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
                  {copy.exportVideoBtn}
                </ActionButton>
              </>
            )}
          </div>
        )}

        {/* EXTRACT FRAMES */}
        {activeTool === "extract-frames" && (
          <div className={s.fieldGroup}>
            <div className={s.sectionHeading}>{copy.extractFramesTitle}</div>
            <div className={s.presetChips}>
              {(
                [
                  { id: "current", label: copy.frameModes.current },
                  { id: "interval", label: copy.frameModes.interval },
                  { id: "count", label: copy.frameModes.count },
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
              <NumberInput
                min={1}
                max={40}
                value={frameParam}
                onChange={(e) => setFrameParam(Number(e.target.value) || 4)}
                className={`${s.textInput} ${s.monoInput}`}
                style={{ width: 90 }}
                label={frameMode === "interval" ? copy.intervalSeconds : copy.numFrames}
                fieldClassName={s.fieldLabel}
              />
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
              {copy.extractFramesBtn}
            </ActionButton>

            {extractedFrames.length > 0 && (
              <div className={s.fieldGroup}>
                {extractedFrames.length > 1 && (
                  <ActionButton
                    variant="secondary"
                    onClick={() => void handleDownloadFramesZip()}
                  >
                    <Archive size={14} />
                    {copy.downloadZip.replace("{count}", String(extractedFrames.length))}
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
                      style={{
                        width: 48,
                        height: 32,
                        objectFit: "cover",
                        borderRadius: 4,
                      }}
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
                      aria-label={copy.downloadFrame}
                    >
                      <Download size={13} />
                    </button>
                    <button
                      type="button"
                      className={s.iconBtn}
                      onClick={() => handleOpenFrameInTool(frame, "image-compressor")}
                      title={copy.openInCompressor}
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
            <div className={s.sectionHeading}>{copy.watermarkTitle}</div>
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
                <Plus size={14} /> {copy.addTextBtn}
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
                  <span>
                    {ov.kind === "text"
                      ? copy.textOverlayLabel
                      : copy.imageWatermarkLabel}
                  </span>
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
                    <TextField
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
                      standalone
                    />
                    <div
                      style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 6 }}
                    >
                      <input
                        type="color"
                        value={ov.color}
                        onChange={(e) =>
                          onUpdateProject((p) => ({
                            ...p,
                            overlays: p.overlays.map((item) =>
                              item.id === ov.id
                                ? { ...item, color: e.target.value }
                                : item
                            ),
                          }))
                        }
                        aria-label={copy.textColorAria}
                      />
                      <NumberInput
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
                        aria-label={copy.fontSizeAria}
                      />
                    </div>
                  </>
                )}

                <label className={s.fieldLabel}>
                  {copy.opacityLabel.replace(
                    "{pct}",
                    String(Math.round(ov.opacity * 100))
                  )}
                  <RangeInput
                    min={0.1}
                    max={1}
                    step={0.05}
                    value={ov.opacity}
                    onChange={(e) =>
                      onUpdateProject((p) => ({
                        ...p,
                        overlays: p.overlays.map((item) =>
                          item.id === ov.id
                            ? { ...item, opacity: Number(e.target.value) }
                            : item
                        ),
                      }))
                    }
                  />
                </label>
                <p style={{ fontSize: "0.74rem", color: "var(--muted)", margin: 0 }}>
                  {copy.overlayTip}
                </p>
              </div>
            ))}
          </div>
        )}

        {/* SUBTITLES */}
        {activeTool === "subtitles" && (
          <div className={s.fieldGroup}>
            <div className={s.sectionHeading}>{copy.subtitlesTitle}</div>
            <div className={s.presetChips}>
              <label className={s.iconBtn} style={{ cursor: "pointer" }}>
                {copy.importSubtitles}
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
                    onNotice(
                      copy.importedSubtitlesNotice.replace(
                        "{count}",
                        String(parsed.length)
                      ),
                      "success"
                    );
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
                    text: copy.newSubtitleText,
                  };
                  onUpdateProject((p) => ({
                    ...p,
                    subtitles: [...p.subtitles, newSeg].sort(
                      (a, b) => a.startTime - b.startTime
                    ),
                  }));
                }}
              >
                <Plus size={14} /> {copy.addSubtitleBtn}
              </button>
              {project.subtitles.length > 0 && (
                <>
                  <button
                    type="button"
                    className={s.presetChip}
                    onClick={() =>
                      downloadBlob(
                        new Blob([serializeSrt(project.subtitles)], {
                          type: "text/plain",
                        }),
                        "subtitles.srt"
                      )
                    }
                  >
                    {copy.downloadSrt}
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
                    {copy.downloadVtt}
                  </button>
                </>
              )}
            </div>

            {project.subtitles.length > 0 && (
              <>
                <div style={{ display: "flex", gap: 6, alignItems: "center" }}>
                  <NumberInput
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
                    {copy.shiftAll}
                  </button>
                </div>

                <div style={{ display: "flex", gap: 6 }}>
                  <TextField
                    className={s.textInput}
                    placeholder={copy.findPlaceholder}
                    value={subSearch}
                    onChange={(e) => setSubSearch(e.target.value)}
                    standalone
                    aria-label={copy.findPlaceholder}
                  />
                  <TextField
                    className={s.textInput}
                    placeholder={copy.replacePlaceholder}
                    value={subReplace}
                    onChange={(e) => setSubReplace(e.target.value)}
                    standalone
                    aria-label={copy.replacePlaceholder}
                  />
                  <button
                    type="button"
                    className={s.presetChip}
                    onClick={() =>
                      onUpdateProject((p) => ({
                        ...p,
                        subtitles: replaceSubtitleText(
                          p.subtitles,
                          subSearch,
                          subReplace
                        ),
                      }))
                    }
                  >
                    {copy.replaceBtn}
                  </button>
                </div>

                <label
                  style={{
                    display: "flex",
                    alignItems: "center",
                    gap: 8,
                    fontSize: "0.8rem",
                  }}
                >
                  <Checkbox
                    checked={project.exportSettings.burnSubtitles}
                    onChange={(e) =>
                      onUpdateProject((p) => ({
                        ...p,
                        exportSettings: {
                          ...p.exportSettings,
                          burnSubtitles: e.target.checked,
                        },
                      }))
                    }
                  />
                  {copy.burnSubtitles}
                </label>

                <div
                  style={{
                    display: "flex",
                    flexDirection: "column",
                    gap: 6,
                    maxHeight: 220,
                    overflowY: "auto",
                  }}
                >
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
                      <div
                        style={{
                          display: "flex",
                          justifyContent: "space-between",
                          fontSize: "0.72rem",
                        }}
                      >
                        <button
                          type="button"
                          className={s.presetChip}
                          onClick={() => onSeek(seg.startTime)}
                        >
                          {formatTimestamp(seg.startTime, true)} →{" "}
                          {formatTimestamp(seg.endTime, true)}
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
                      <TextAreaField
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
                        standalone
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
              <span>{copy.visualAdjustmentsTitle}</span>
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
                {copy.reset}
              </button>
            </div>
            <label className={s.fieldLabel}>
              {copy.brightness.replace(
                "{val}",
                selectedClip.adjustments.brightness.toFixed(2)
              )}
              <RangeInput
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
              {copy.contrast.replace(
                "{val}",
                selectedClip.adjustments.contrast.toFixed(2)
              )}
              <RangeInput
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
              {copy.saturation.replace(
                "{val}",
                selectedClip.adjustments.saturation.toFixed(2)
              )}
              <RangeInput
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
            <label
              style={{
                display: "flex",
                alignItems: "center",
                gap: 8,
                fontSize: "0.82rem",
              }}
            >
              <Checkbox
                checked={selectedClip.adjustments.grayscale}
                onChange={(e) =>
                  onUpdateClip(selectedClip.id, (c) => ({
                    ...c,
                    adjustments: { ...c.adjustments, grayscale: e.target.checked },
                  }))
                }
              />
              {copy.grayscale}
            </label>
          </div>
        )}
      </div>
    </aside>
  );
}
