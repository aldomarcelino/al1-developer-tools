"use client";

import { RangeInput } from "@/components/ui/range-input";
import { BRAND_COLORS } from "../../../lib/brand-colors.ts";
import React, { useEffect, useRef, useState } from "react";
import { useI18n } from "@/lib/i18n/context";
import {
  Play,
  Pause,
  SkipBack,
  SkipForward,
  Volume2,
  VolumeX,
  Maximize,
  ZoomIn,
  ZoomOut,
} from "lucide-react";
import { formatTimestamp, resolveOutputDimensions } from "../lib/media-engine/time";
import type {
  CropRect,
  MediaAsset,
  OverlayItem,
  StudioMode,
  SubtitleSegment,
  SubtitleStyle,
  TimelineProject,
  VideoClip,
} from "../lib/media-engine/types";
import s from "../styles.module.css";

interface PreviewCanvasProps {
  project: TimelineProject;
  assetsMap: Map<string, MediaAsset>;
  activeClip: VideoClip | null;
  activeClipSourceTime: number;
  playheadTime: number;
  totalDuration: number;
  isPlaying: boolean;
  activeTool: StudioMode;
  onTogglePlay: () => void;
  onSeek: (time: number) => void;
  onStepFrame: (delta: number) => void;
  onUpdateCrop: (crop: CropRect | null) => void;
  onUpdateOverlayPosition: (overlayId: string, x: number, y: number) => void;
  videoRef: React.RefObject<HTMLVideoElement | null>;
}

export function PreviewCanvas({
  project,
  assetsMap,
  activeClip,
  activeClipSourceTime,
  playheadTime,
  totalDuration,
  isPlaying,
  activeTool,
  onTogglePlay,
  onSeek,
  onStepFrame,
  onUpdateCrop,
  onUpdateOverlayPosition,
  videoRef,
}: PreviewCanvasProps) {
  const copy = useI18n().t.videoStudio.previewControls;
  const stageRef = useRef<HTMLDivElement>(null);
  const frameRef = useRef<HTMLDivElement>(null);
  const [muted, setMuted] = useState(false);
  const [volume, setVolume] = useState(1);
  const [previewScale, setPreviewScale] = useState(1);
  const [draggingOverlayId, setDraggingOverlayId] = useState<string | null>(null);
  const [cropDrag, setCropDrag] = useState<{
    mode: "move" | "se";
    startX: number;
    startY: number;
    initial: CropRect;
  } | null>(null);

  const asset = activeClip ? assetsMap.get(activeClip.assetId) : undefined;
  const outputDims = resolveOutputDimensions({
    sourceWidth: asset?.width || 1280,
    sourceHeight: asset?.height || 720,
    aspectRatio: project.canvas.aspectRatio,
    resolutionPreset: project.canvas.resolutionPreset,
    customWidth: project.canvas.customWidth,
    customHeight: project.canvas.customHeight,
  });

  // Sync video element source time when paused or seeking
  useEffect(() => {
    const video = videoRef.current;
    if (!video || !activeClip) return;
    video.playbackRate = activeClip.speed;
    video.muted = muted || activeClip.muted || !project.exportSettings.includeAudio;
    video.volume = Math.max(0, Math.min(1, volume * activeClip.volume));

    if (!isPlaying && Math.abs(video.currentTime - activeClipSourceTime) > 0.08) {
      try {
        video.currentTime = activeClipSourceTime;
      } catch {
        // Ignore seek before readyState
      }
    }
  }, [
    videoRef,
    activeClip,
    activeClipSourceTime,
    isPlaying,
    muted,
    volume,
    project.exportSettings.includeAudio,
  ]);

  useEffect(() => {
    const video = videoRef.current;
    if (!video) return;
    if (isPlaying) {
      video.play().catch(() => {
        // Autoplay policy fallback
      });
    } else {
      video.pause();
    }
  }, [isPlaying, videoRef, asset?.objectUrl]);

  const activeSubtitle: SubtitleSegment | undefined = project.subtitles.find(
    (sub) => playheadTime >= sub.startTime && playheadTime <= sub.endTime
  );

  const visibleOverlays: OverlayItem[] = project.overlays.filter((ov) => {
    if (ov.startTime !== null && playheadTime < ov.startTime) return false;
    if (ov.endTime !== null && playheadTime > ov.endTime) return false;
    return true;
  });

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    const box = frameRef.current?.getBoundingClientRect();
    if (!box || box.width <= 0 || box.height <= 0) return;

    if (draggingOverlayId) {
      const nx = Math.max(0.05, Math.min(0.95, (e.clientX - box.left) / box.width));
      const ny = Math.max(0.05, Math.min(0.95, (e.clientY - box.top) / box.height));
      onUpdateOverlayPosition(draggingOverlayId, nx, ny);
    } else if (cropDrag) {
      const dx = (e.clientX - cropDrag.startX) / box.width;
      const dy = (e.clientY - cropDrag.startY) / box.height;
      if (cropDrag.mode === "move") {
        const x = Math.max(
          0,
          Math.min(1 - cropDrag.initial.width, cropDrag.initial.x + dx)
        );
        const y = Math.max(
          0,
          Math.min(1 - cropDrag.initial.height, cropDrag.initial.y + dy)
        );
        onUpdateCrop({ ...cropDrag.initial, x, y });
      } else {
        const w = Math.max(
          0.15,
          Math.min(1 - cropDrag.initial.x, cropDrag.initial.width + dx)
        );
        const h = Math.max(
          0.15,
          Math.min(1 - cropDrag.initial.y, cropDrag.initial.height + dy)
        );
        onUpdateCrop({ ...cropDrag.initial, width: w, height: h });
      }
    }
  };

  const handlePointerUp = () => {
    setDraggingOverlayId(null);
    setCropDrag(null);
  };

  const transformCss = activeClip
    ? [
        activeClip.transform.rotation
          ? `rotate(${activeClip.transform.rotation}deg)`
          : "",
        activeClip.transform.flipH ? "scaleX(-1)" : "",
        activeClip.transform.flipV ? "scaleY(-1)" : "",
      ]
        .filter(Boolean)
        .join(" ")
    : "";

  const filterCss = activeClip
    ? [
        `brightness(${1 + activeClip.adjustments.brightness})`,
        `contrast(${activeClip.adjustments.contrast})`,
        `saturate(${activeClip.adjustments.grayscale ? 0 : activeClip.adjustments.saturation})`,
      ].join(" ")
    : "";

  const bgColor =
    project.canvas.backgroundMode === "white"
      ? BRAND_COLORS.surface
      : project.canvas.backgroundMode === "custom"
        ? project.canvas.backgroundColor
        : BRAND_COLORS.ink;

  const crop = activeClip?.transform.crop ?? { x: 0.1, y: 0.1, width: 0.8, height: 0.8 };
  const subStyle: SubtitleStyle = project.subtitleStyle;

  return (
    <div ref={stageRef} className={s.previewStage}>
      <div
        className={s.previewViewport}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerUp}
        onPointerLeave={handlePointerUp}
      >
        {asset?.objectUrl ? (
          <div
            ref={frameRef}
            className={s.previewAspectFrame}
            style={
              {
                "--preview-ratio": outputDims.width / Math.max(1, outputDims.height),
                background: bgColor,
                transform: `scale(${previewScale})`,
              } as React.CSSProperties
            }
          >
            <video
              ref={videoRef}
              src={asset.objectUrl}
              className={s.previewVideo}
              playsInline
              style={{
                transform: transformCss || undefined,
                filter: filterCss || undefined,
                objectFit:
                  project.canvas.fitMode === "fill"
                    ? "cover"
                    : project.canvas.fitMode === "stretch"
                      ? "fill"
                      : "contain",
                width: "100%",
                height: "100%",
              }}
            />

            {/* Overlays (Text & Image Watermarks) */}
            {visibleOverlays.map((ov) => {
              const imgAsset = ov.assetId ? assetsMap.get(ov.assetId) : undefined;
              return (
                <div
                  key={ov.id}
                  onPointerDown={(e) => {
                    e.stopPropagation();
                    setDraggingOverlayId(ov.id);
                  }}
                  style={{
                    position: "absolute",
                    left: `${ov.x * 100}%`,
                    top: `${ov.y * 100}%`,
                    transform: `translate(-50%, -50%) rotate(${ov.rotation}deg)`,
                    opacity: ov.opacity,
                    cursor: "grab",
                    userSelect: "none",
                    zIndex: 4,
                  }}
                  title={copy.dragReposition}
                >
                  {ov.kind === "text" ? (
                    <div
                      style={{
                        color: ov.color,
                        backgroundColor: ov.bgColor,
                        fontFamily: ov.fontFamily,
                        fontSize: `${Math.max(12, Math.round(ov.fontSize * 0.55))}px`,
                        fontWeight: ov.fontWeight,
                        padding: `${Math.round(ov.padding * 0.55)}px`,
                        borderRadius: 6,
                        textAlign: ov.align,
                        whiteSpace: "pre-wrap",
                      }}
                    >
                      {ov.text}
                    </div>
                  ) : imgAsset?.objectUrl ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img
                      src={imgAsset.objectUrl}
                      alt={copy.watermarkAlt}
                      draggable={false}
                      style={{
                        width: `${Math.max(24, ov.scale * 360)}px`,
                        height: "auto",
                        display: "block",
                      }}
                    />
                  ) : null}
                </div>
              );
            })}

            {/* Live Subtitle Preview */}
            {activeSubtitle && (
              <div
                className={s.subtitleOverlayPreview}
                style={{
                  color: subStyle.color,
                  backgroundColor: subStyle.bgColor,
                  fontFamily: subStyle.fontFamily,
                  fontSize: `${Math.max(12, Math.round(subStyle.fontSize * 0.58))}px`,
                  fontWeight: subStyle.fontWeight,
                  maxWidth: `${subStyle.maxWidthPercent}%`,
                  bottom: subStyle.position === "bottom" ? "7%" : undefined,
                  top:
                    subStyle.position === "top"
                      ? "7%"
                      : subStyle.position === "center"
                        ? "50%"
                        : undefined,
                }}
              >
                {activeSubtitle.text}
              </div>
            )}

            {/* Interactive Crop Box */}
            {activeTool === "crop" && activeClip && (
              <div
                className={s.cropBox}
                style={{
                  left: `${crop.x * 100}%`,
                  top: `${crop.y * 100}%`,
                  width: `${crop.width * 100}%`,
                  height: `${crop.height * 100}%`,
                }}
                onPointerDown={(e) => {
                  e.stopPropagation();
                  setCropDrag({
                    mode: "move",
                    startX: e.clientX,
                    startY: e.clientY,
                    initial: { ...crop },
                  });
                }}
              >
                <div
                  className={s.cropHandle}
                  style={{ right: -6, bottom: -6, cursor: "nwse-resize" }}
                  onPointerDown={(e) => {
                    e.stopPropagation();
                    setCropDrag({
                      mode: "se",
                      startX: e.clientX,
                      startY: e.clientY,
                      initial: { ...crop },
                    });
                  }}
                />
              </div>
            )}
          </div>
        ) : (
          <div style={{ color: "var(--muted)", fontSize: "0.9rem", textAlign: "center" }}>
            {copy.emptyHint}
          </div>
        )}
      </div>

      {/* Transport & Preview Controls */}
      <div className={s.previewControlsBar}>
        <div className={s.topBarGroup}>
          <button
            type="button"
            className={`${s.transportBtn} ${s.transportBtnPrimary}`}
            onClick={onTogglePlay}
            aria-label={isPlaying ? copy.pause : copy.play}
          >
            {isPlaying ? <Pause size={16} /> : <Play size={16} />}
          </button>
          <button
            type="button"
            className={s.transportBtn}
            onClick={() => onStepFrame(-1 / 30)}
            aria-label={copy.prevFrame}
            title={copy.prevFrame}
          >
            <SkipBack size={15} />
          </button>
          <button
            type="button"
            className={s.transportBtn}
            onClick={() => onStepFrame(1 / 30)}
            aria-label={copy.nextFrame}
            title={copy.nextFrame}
          >
            <SkipForward size={15} />
          </button>

          <span className={s.timecodeBadge}>
            {formatTimestamp(playheadTime, true)} / {formatTimestamp(totalDuration, true)}
          </span>
        </div>

        <RangeInput
          min={0}
          max={Math.max(0.1, totalDuration)}
          step={0.01}
          value={Math.min(playheadTime, totalDuration)}
          onChange={(e) => onSeek(Number(e.target.value))}
          aria-label={copy.seekTimeline}
          style={{ flex: 1, minWidth: 120, accentColor: BRAND_COLORS.lime }}
        />

        <div className={s.topBarGroup}>
          <span className={s.timecodeBadge} title={copy.exportResolution}>
            {outputDims.width}×{outputDims.height}
          </span>
          <button
            type="button"
            className={s.transportBtn}
            onClick={() => setMuted((m) => !m)}
            aria-label={muted ? copy.unmute : copy.mute}
          >
            {muted ? <VolumeX size={15} /> : <Volume2 size={15} />}
          </button>
          <RangeInput
            min={0}
            max={1}
            step={0.05}
            value={muted ? 0 : volume}
            onChange={(e) => {
              setMuted(false);
              setVolume(Number(e.target.value));
            }}
            aria-label={copy.previewVolume}
            style={{ width: 64, accentColor: BRAND_COLORS.lilac }}
          />
          <button
            type="button"
            className={s.transportBtn}
            onClick={() =>
              setPreviewScale((sc) => Math.max(0.5, Number((sc - 0.15).toFixed(2))))
            }
            aria-label={copy.zoomOut}
          >
            <ZoomOut size={14} />
          </button>
          <button
            type="button"
            className={s.transportBtn}
            onClick={() =>
              setPreviewScale((sc) => Math.min(1.5, Number((sc + 0.15).toFixed(2))))
            }
            aria-label={copy.zoomIn}
          >
            <ZoomIn size={14} />
          </button>
          <button
            type="button"
            className={s.transportBtn}
            onClick={() => stageRef.current?.requestFullscreen?.()}
            aria-label={copy.fullscreen}
          >
            <Maximize size={14} />
          </button>
        </div>
      </div>
    </div>
  );
}
