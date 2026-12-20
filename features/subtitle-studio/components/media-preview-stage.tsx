"use client";

import { CustomSelect } from "@/components/ui/custom-select";
import { RangeInput } from "@/components/ui/range-input";
import { useEffect, useRef, useState } from "react";
import {
  ChevronLeft,
  ChevronRight,
  Maximize2,
  Pause,
  Play,
  Repeat,
  RotateCcw,
  RotateCw,
  ShieldAlert,
  Volume2,
  VolumeX,
} from "lucide-react";
import { useI18n } from "@/lib/i18n/context";
import { formatVttTimestamp } from "../lib/formats";
import type {
  AspectRatioPreset,
  MediaMetadataInfo,
  SubtitleCue,
  SubtitleStyle,
  SubtitleTrack,
} from "../lib/types";
import local from "../styles.module.css";

interface MediaPreviewStageProps {
  mediaUrl: string | null;
  mediaMeta: MediaMetadataInfo | null;
  tracks: SubtitleTrack[];
  style: SubtitleStyle;
  currentTimeMs: number;
  isPlaying: boolean;
  selectedCue: SubtitleCue | null;
  aspectRatioPreset: AspectRatioPreset;
  showSafeArea: boolean;
  onTimeUpdateMs: (ms: number) => void;
  onPlayStateChange: (playing: boolean) => void;
  onSeekMs: (ms: number) => void;
  onAspectChange: (preset: AspectRatioPreset) => void;
  onToggleSafeArea: (val: boolean) => void;
  onStylePositionChange: (xPct: number, yPct: number) => void;
  mediaElementRef: React.RefObject<HTMLVideoElement | HTMLAudioElement | null>;
}

const SPEEDS = [0.25, 0.5, 0.75, 1, 1.25, 1.5, 2];

function hexToRgbaString(hex: string, alpha: number): string {
  const clean = hex.replace("#", "").padEnd(6, "0");
  const r = parseInt(clean.slice(0, 2), 16) || 0;
  const g = parseInt(clean.slice(2, 4), 16) || 0;
  const b = parseInt(clean.slice(4, 6), 16) || 0;
  return `rgba(${r}, ${g}, ${b}, ${alpha})`;
}

export function MediaPreviewStage({
  mediaUrl,
  mediaMeta,
  tracks,
  style,
  currentTimeMs,
  isPlaying,
  selectedCue,
  aspectRatioPreset,
  showSafeArea,
  onTimeUpdateMs,
  onPlayStateChange,
  onSeekMs,
  onAspectChange,
  onToggleSafeArea,
  onStylePositionChange,
  mediaElementRef,
}: MediaPreviewStageProps) {
  const { t } = useI18n();
  const copy = t.subtitleStudio;
  const previewBoxRef = useRef<HTMLDivElement | null>(null);
  const frameRef = useRef<HTMLDivElement | null>(null);

  const [playbackRate, setPlaybackRate] = useState(1);
  const [muted, setMuted] = useState(false);
  const [loopSelected, setLoopSelected] = useState(false);

  // Authoritative playback clock sync
  useEffect(() => {
    const el = mediaElementRef.current;
    if (!el || !isPlaying) return;
    let rafId = 0;
    const tick = () => {
      const ms = Math.round(el.currentTime * 1000);
      if (loopSelected && selectedCue && ms >= selectedCue.endMs) {
        el.currentTime = selectedCue.startMs / 1000;
        onTimeUpdateMs(selectedCue.startMs);
      } else {
        onTimeUpdateMs(ms);
      }
      rafId = requestAnimationFrame(tick);
    };
    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
  }, [isPlaying, loopSelected, selectedCue, mediaElementRef, onTimeUpdateMs]);

  const togglePlay = () => {
    const el = mediaElementRef.current;
    if (!el) return;
    if (el.paused) {
      void el.play();
      onPlayStateChange(true);
    } else {
      el.pause();
      onPlayStateChange(false);
    }
  };

  const activeCues = tracks
    .filter((tr) => tr.visible)
    .flatMap((tr) =>
      tr.cues.filter((c) => currentTimeMs >= c.startMs && currentTimeMs <= c.endMs)
    );

  const totalDurationMs =
    mediaMeta?.durationMs ||
    Math.max(10_000, ...tracks.flatMap((tr) => tr.cues.map((c) => c.endMs)));

  const aspectStyle: React.CSSProperties =
    aspectRatioPreset === "9:16"
      ? { aspectRatio: "9 / 16", height: "390px" }
      : aspectRatioPreset === "16:9"
        ? { aspectRatio: "16 / 9", width: "100%" }
        : aspectRatioPreset === "1:1"
          ? { aspectRatio: "1 / 1", height: "360px" }
          : aspectRatioPreset === "4:5"
            ? { aspectRatio: "4 / 5", height: "380px" }
            : { width: "100%", height: "100%" };

  const handleOverlayPointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    const frame = frameRef.current;
    if (!frame) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    const rect = frame.getBoundingClientRect();

    const onMove = (ev: PointerEvent) => {
      const xPct = Math.max(
        5,
        Math.min(95, ((ev.clientX - rect.left) / rect.width) * 100)
      );
      const yPct = Math.max(
        8,
        Math.min(94, ((ev.clientY - rect.top) / rect.height) * 100)
      );
      onStylePositionChange(Math.round(xPct), Math.round(yPct));
    };
    const onUp = () => {
      window.removeEventListener("pointermove", onMove);
      window.removeEventListener("pointerup", onUp);
    };
    window.addEventListener("pointermove", onMove);
    window.addEventListener("pointerup", onUp);
  };

  const bgCss =
    style.backgroundMode === "none"
      ? "transparent"
      : hexToRgbaString(
          style.backgroundColor,
          style.backgroundMode === "translucent" ? style.backgroundOpacity : 1
        );

  const textTransform =
    style.textCase === "uppercase"
      ? "uppercase"
      : style.textCase === "lowercase"
        ? "lowercase"
        : "none";

  return (
    <section className={local.panel} aria-label={copy.mediaPreviewTitle}>
      <div className={local.row} style={{ justifyContent: "space-between" }}>
        <strong style={{ fontSize: "14px" }}>{copy.mediaPreviewTitle}</strong>
        <div className={local.row}>
          <CustomSelect
            variant="compact"
            ariaLabel={copy.aspectRatioLabel}
            value={aspectRatioPreset}
            onChange={(value) => onAspectChange(value as AspectRatioPreset)}
            options={[
              { value: "original", label: copy.aspectOriginal },
              { value: "9:16", label: "9:16 (Reels/Shorts)" },
              { value: "16:9", label: "16:9 (YouTube)" },
              { value: "1:1", label: "1:1 (Square)" },
              { value: "4:5", label: "4:5 (Portrait)" },
            ]}
          />
          <button
            type="button"
            className={`${local.btnSmall} ${showSafeArea ? local.btnActive : ""}`}
            onClick={() => onToggleSafeArea(!showSafeArea)}
          >
            <ShieldAlert size={13} />
            {copy.safeAreaBtn}
          </button>
        </div>
      </div>

      {/* Preview Stage */}
      <div ref={previewBoxRef} className={local.previewBox}>
        <div ref={frameRef} className={local.aspectFrame} style={aspectStyle}>
          {mediaUrl && mediaMeta?.kind === "video" ? (
            <video
              ref={mediaElementRef as React.RefObject<HTMLVideoElement>}
              src={mediaUrl}
              className={local.videoEl}
              playsInline
              muted={muted}
              onTimeUpdate={(e) =>
                onTimeUpdateMs(Math.round(e.currentTarget.currentTime * 1000))
              }
              onEnded={() => onPlayStateChange(false)}
              onClick={togglePlay}
            />
          ) : mediaUrl && mediaMeta?.kind === "audio" ? (
            <div
              style={{
                display: "grid",
                placeItems: "center",
                gap: "10px",
                padding: "24px",
                color: "var(--surface)",
              }}
            >
              <audio
                ref={mediaElementRef as React.RefObject<HTMLAudioElement>}
                src={mediaUrl}
                muted={muted}
                onTimeUpdate={(e) =>
                  onTimeUpdateMs(Math.round(e.currentTarget.currentTime * 1000))
                }
                onEnded={() => onPlayStateChange(false)}
              />
              <Volume2 size={36} />
              <strong style={{ fontSize: "14px" }}>{mediaMeta.fileName}</strong>
            </div>
          ) : (
            <div
              style={{
                padding: "24px",
                textAlign: "center",
                color: "var(--muted)",
                fontSize: "13px",
              }}
            >
              {copy.noMediaPreviewHint}
            </div>
          )}

          {showSafeArea && <div className={local.safeAreaOverlay} aria-hidden="true" />}

          {/* Real-Time Subtitle Overlay */}
          {activeCues.length > 0 && (
            <div
              className={local.subtitleOverlayWrap}
              style={{
                left: `${style.offsetXPct}%`,
                top: `${style.offsetYPct}%`,
                textAlign: style.textAlign,
              }}
              onPointerDown={handleOverlayPointerDown}
              title={copy.dragSubtitleHint}
            >
              {activeCues.map((cue) => (
                <div
                  key={cue.id}
                  style={{
                    fontFamily:
                      style.fontFamily === "serif"
                        ? "Georgia, serif"
                        : style.fontFamily === "mono"
                          ? "var(--font-code)"
                          : "var(--font-ui)",
                    fontSize: `${style.fontSizePx}px`,
                    fontWeight: style.fontWeight,
                    fontStyle: style.italic ? "italic" : "normal",
                    letterSpacing: `${style.letterSpacingPx}px`,
                    lineHeight: style.lineHeight,
                    textTransform,
                    color: style.textColor,
                    backgroundColor: bgCss,
                    padding:
                      style.backgroundMode === "none"
                        ? "2px 4px"
                        : `${style.paddingPx}px ${style.paddingPx + 4}px`,
                    borderRadius: `${style.borderRadiusPx}px`,
                    WebkitTextStroke:
                      style.outlineWidthPx > 0
                        ? `${style.outlineWidthPx * 0.6}px ${style.outlineColor}`
                        : undefined,
                    textShadow:
                      style.shadowBlurPx > 0
                        ? `0 2px ${style.shadowBlurPx}px ${hexToRgbaString(style.outlineColor, style.shadowOpacity)}`
                        : undefined,
                    whiteSpace: "pre-wrap",
                  }}
                >
                  {cue.text}
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Seek & Playback Controls */}
      <div style={{ display: "grid", gap: "8px" }}>
        <RangeInput
          min={0}
          max={Math.max(100, totalDurationMs)}
          value={Math.min(currentTimeMs, totalDurationMs)}
          onChange={(e) => onSeekMs(Number(e.target.value))}
          aria-label={copy.seekBarAria}
        />

        <div className={local.row} style={{ justifyContent: "space-between" }}>
          <div className={local.row}>
            <button
              type="button"
              className={local.btnSmall}
              onClick={togglePlay}
              disabled={!mediaUrl}
              aria-label={isPlaying ? copy.pauseBtn : copy.playBtn}
            >
              {isPlaying ? <Pause size={14} /> : <Play size={14} />}
            </button>
            <button
              type="button"
              className={local.btnSmall}
              onClick={() => onSeekMs(Math.max(0, currentTimeMs - 5000))}
              title="-5s"
            >
              <RotateCcw size={13} />
            </button>
            <button
              type="button"
              className={local.btnSmall}
              onClick={() => onSeekMs(Math.max(0, currentTimeMs - 33))}
              title="-1 frame"
            >
              <ChevronLeft size={13} />
            </button>
            <button
              type="button"
              className={local.btnSmall}
              onClick={() => onSeekMs(currentTimeMs + 33)}
              title="+1 frame"
            >
              <ChevronRight size={13} />
            </button>
            <button
              type="button"
              className={local.btnSmall}
              onClick={() => onSeekMs(currentTimeMs + 5000)}
              title="+5s"
            >
              <RotateCw size={13} />
            </button>
            <span className={local.inputMono}>
              {formatVttTimestamp(currentTimeMs)} / {formatVttTimestamp(totalDurationMs)}
            </span>
          </div>

          <div className={local.row}>
            <button
              type="button"
              className={`${local.btnSmall} ${loopSelected ? local.btnActive : ""}`}
              onClick={() => setLoopSelected((p) => !p)}
              disabled={!selectedCue}
              title={copy.loopCueBtn}
            >
              <Repeat size={13} />
            </button>
            <CustomSelect
              variant="compact"
              ariaLabel={copy.playbackSpeedLabel}
              value={String(playbackRate)}
              onChange={(value) => {
                const r = Number(value);
                setPlaybackRate(r);
                if (mediaElementRef.current) mediaElementRef.current.playbackRate = r;
              }}
              options={[...SPEEDS.map((s) => ({ value: String(s), label: `${s}×` }))]}
            />
            <button
              type="button"
              className={local.btnSmall}
              onClick={() => setMuted((m) => !m)}
              aria-label={muted ? copy.unmuteBtn : copy.muteBtn}
            >
              {muted ? <VolumeX size={14} /> : <Volume2 size={14} />}
            </button>
            {mediaMeta?.kind === "video" && (
              <button
                type="button"
                className={local.btnSmall}
                onClick={() =>
                  previewBoxRef.current?.requestFullscreen?.().catch(() => {})
                }
                aria-label={copy.fullscreenBtn}
              >
                <Maximize2 size={13} />
              </button>
            )}
          </div>
        </div>
      </div>
    </section>
  );
}
