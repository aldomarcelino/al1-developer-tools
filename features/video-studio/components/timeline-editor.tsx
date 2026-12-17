"use client";

import { useShortcutModifier } from "@/hooks/use-shortcut-modifier";
import React, { useRef, useState } from "react";
import {
  Scissors,
  Copy,
  Trash2,
  ChevronLeft,
  ChevronRight,
  ZoomIn,
  ZoomOut,
  Magnet,
  Film,
  Music,
  Captions,
} from "lucide-react";
import { ActionButton } from "@/components/ui/action-button";
import { useI18n } from "@/lib/i18n/context";
import { computeClipOutputDuration, formatTimestamp } from "../lib/media-engine/time";
import type { MediaAsset, TimelineProject, VideoClip } from "../lib/media-engine/types";
import s from "../styles.module.css";

interface TimelineEditorProps {
  project: TimelineProject;
  assetsMap: Map<string, MediaAsset>;
  selectedClipId: string | null;
  playheadTime: number;
  totalDuration: number;
  onSelectClip: (clipId: string) => void;
  onSeek: (time: number) => void;
  onSplitAtPlayhead: () => void;
  onDuplicateClip: (clipId: string) => void;
  onDeleteClip: (clipId: string) => void;
  onReorderClip: (fromIndex: number, toIndex: number) => void;
  onTrimClip: (clipId: string, inPoint: number, outPoint: number) => void;
}

export function TimelineEditor({
  project,
  assetsMap,
  selectedClipId,
  playheadTime,
  totalDuration,
  onSelectClip,
  onSeek,
  onSplitAtPlayhead,
  onDuplicateClip,
  onDeleteClip,
  onReorderClip,
  onTrimClip,
}: TimelineEditorProps) {
  const copy = useI18n().t.videoStudio;
  const modifier = useShortcutModifier();
  const [pxPerSecond, setPxPerSecond] = useState(40);
  const [snapEnabled, setSnapEnabled] = useState(true);
  const canvasRef = useRef<HTMLDivElement>(null);
  const [trimDrag, setTrimDrag] = useState<{
    clip: VideoClip;
    edge: "left" | "right";
    startX: number;
    maxDuration: number;
  } | null>(null);

  const displayDuration = Math.max(10, totalDuration + 2);
  const trackWidth = Math.max(600, Math.round(displayDuration * pxPerSecond));
  const selectedIndex = project.videoClips.findIndex((c) => c.id === selectedClipId);

  const handleRulerPointer = (e: React.PointerEvent<HTMLDivElement>) => {
    const rect = canvasRef.current?.getBoundingClientRect();
    if (!rect) return;
    const x = Math.max(0, e.clientX - rect.left);
    let time = Math.min(totalDuration, x / pxPerSecond);

    if (snapEnabled) {
      for (const clip of project.videoClips) {
        const end =
          clip.startTime +
          computeClipOutputDuration(clip.inPoint, clip.outPoint, clip.speed);
        if (Math.abs(time - clip.startTime) < 0.25) time = clip.startTime;
        if (Math.abs(time - end) < 0.25) time = end;
      }
    }
    onSeek(Math.max(0, time));
  };

  const handleTrimMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!trimDrag) return;
    const dx = e.clientX - trimDrag.startX;
    const dt = (dx / pxPerSecond) * trimDrag.clip.speed;

    if (trimDrag.edge === "left") {
      const nextIn = Math.max(
        0,
        Math.min(trimDrag.clip.outPoint - 0.2, trimDrag.clip.inPoint + dt)
      );
      onTrimClip(trimDrag.clip.id, Number(nextIn.toFixed(2)), trimDrag.clip.outPoint);
    } else {
      const nextOut = Math.min(
        trimDrag.maxDuration,
        Math.max(trimDrag.clip.inPoint + 0.2, trimDrag.clip.outPoint + dt)
      );
      onTrimClip(trimDrag.clip.id, trimDrag.clip.inPoint, Number(nextOut.toFixed(2)));
    }
  };

  const tickStep = pxPerSecond >= 60 ? 2 : pxPerSecond >= 30 ? 5 : 10;
  const ticks: number[] = [];
  for (let t = 0; t <= displayDuration; t += tickStep) {
    ticks.push(t);
  }

  return (
    <section
      className={s.timelineCard}
      aria-label={copy.timeline}
      onPointerMove={handleTrimMove}
      onPointerUp={() => setTrimDrag(null)}
      onPointerLeave={() => setTrimDrag(null)}
    >
      <div className={s.timelineToolbar}>
        <div className={s.topBarGroup}>
          <h2>{copy.timeline}</h2>
          <ActionButton
            size="sm"
            variant="ghost"
            onClick={onSplitAtPlayhead}
            disabled={project.videoClips.length === 0}
            title={copy.timelineControls.splitTooltip}
          >
            <Scissors size={14} />
            {copy.splitClip}
          </ActionButton>
          <ActionButton
            size="sm"
            variant="ghost"
            onClick={() => selectedClipId && onDuplicateClip(selectedClipId)}
            disabled={!selectedClipId}
            title={`${copy.duplicateClip} (${modifier}+D)`}
          >
            <Copy size={14} />
            {copy.duplicateClip}
          </ActionButton>
          <ActionButton
            size="sm"
            variant="ghost"
            onClick={() => selectedClipId && onDeleteClip(selectedClipId)}
            disabled={!selectedClipId || project.videoClips.length <= 1}
            title={copy.timelineControls.deleteTooltip}
          >
            <Trash2 size={14} />
            {copy.deleteClip}
          </ActionButton>
          <ActionButton
            size="sm"
            variant="ghost"
            onClick={() =>
              selectedIndex > 0 && onReorderClip(selectedIndex, selectedIndex - 1)
            }
            disabled={selectedIndex <= 0}
            iconOnly
            aria-label={copy.timelineControls.moveEarlier}
            title={copy.timelineControls.moveEarlier}
          >
            <ChevronLeft size={14} />
          </ActionButton>
          <ActionButton
            size="sm"
            variant="ghost"
            onClick={() =>
              selectedIndex >= 0 &&
              selectedIndex < project.videoClips.length - 1 &&
              onReorderClip(selectedIndex, selectedIndex + 1)
            }
            disabled={selectedIndex < 0 || selectedIndex >= project.videoClips.length - 1}
            iconOnly
            aria-label={copy.timelineControls.moveLater}
            title={copy.timelineControls.moveLater}
          >
            <ChevronRight size={14} />
          </ActionButton>
        </div>

        <div className={s.topBarGroup}>
          <ActionButton
            size="sm"
            variant="ghost"
            aria-pressed={snapEnabled}
            onClick={() => setSnapEnabled((v) => !v)}
            title={copy.timelineControls.snapTooltip}
          >
            <Magnet size={14} />
            {copy.snapTimeline}
          </ActionButton>
          <ActionButton
            size="sm"
            variant="ghost"
            onClick={() => setPxPerSecond((z) => Math.max(15, z - 10))}
            iconOnly
            aria-label={copy.timelineControls.zoomOut}
          >
            <ZoomOut size={14} />
          </ActionButton>
          <ActionButton
            size="sm"
            variant="ghost"
            onClick={() => setPxPerSecond((z) => Math.min(120, z + 10))}
            iconOnly
            aria-label={copy.timelineControls.zoomIn}
          >
            <ZoomIn size={14} />
          </ActionButton>
        </div>
      </div>

      <div className={s.timelineScrollArea}>
        <div className={s.timelineTrackLabels} aria-hidden="true">
          <div className={s.timeRuler} />
          <div className={s.trackRow}>
            <Film size={14} /> {copy.videoTrack}
          </div>
          {project.audioClips.length > 0 && (
            <div className={`${s.trackRow} ${s.trackRowCompact}`}>
              <Music size={14} /> {copy.audioTools}
            </div>
          )}
          {project.subtitles.length > 0 && (
            <div className={`${s.trackRow} ${s.trackRowCompact}`}>
              <Captions size={14} /> {copy.subtitleTrack}
            </div>
          )}
        </div>
        <div ref={canvasRef} className={s.timelineCanvas} style={{ width: trackWidth }}>
          {/* Time Ruler */}
          <div className={s.timeRuler} onPointerDown={handleRulerPointer}>
            {ticks.map((t) => (
              <div key={t} className={s.rulerTick} style={{ left: t * pxPerSecond }}>
                {formatTimestamp(t)}
              </div>
            ))}
          </div>

          {/* Primary Video Track (Orange) */}
          <div className={s.trackRow} aria-label={copy.videoTrack}>
            {project.videoClips.map((clip, idx) => {
              const asset = assetsMap.get(clip.assetId);
              const outDur = computeClipOutputDuration(
                clip.inPoint,
                clip.outPoint,
                clip.speed
              );
              const left = clip.startTime * pxPerSecond;
              const width = Math.max(36, outDur * pxPerSecond);
              const selected = clip.id === selectedClipId;
              const maxDur = asset?.duration || clip.outPoint;

              return (
                <div
                  key={clip.id}
                  className={`${s.clipBlock} ${s.clipVideo} ${selected ? s.clipSelected : ""}`}
                  style={{ left, width }}
                  onClick={() => onSelectClip(clip.id)}
                  role="button"
                  tabIndex={0}
                  aria-label={copy.timelineControls.clipAria
                    .replace("{index}", String(idx + 1))
                    .replace("{name}", asset?.name ?? copy.timelineControls.videoDefault)}
                  onKeyDown={(e) => {
                    if (e.key === "Enter" || e.key === " ") {
                      e.preventDefault();
                      onSelectClip(clip.id);
                    }
                  }}
                >
                  {selected && (
                    <div
                      className={`${s.trimHandle} ${s.trimHandleLeft}`}
                      title={copy.timelineControls.trimStart}
                      onPointerDown={(e) => {
                        e.stopPropagation();
                        setTrimDrag({
                          clip,
                          edge: "left",
                          startX: e.clientX,
                          maxDuration: maxDur,
                        });
                      }}
                    />
                  )}
                  <div
                    style={{
                      display: "flex",
                      alignItems: "center",
                      gap: 6,
                      overflow: "hidden",
                      width: "100%",
                      paddingLeft: selected ? 8 : 0,
                      paddingRight: selected ? 8 : 0,
                    }}
                  >
                    {asset?.thumbnails[0] && (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img
                        src={asset.thumbnails[0]}
                        alt=""
                        style={{
                          width: 34,
                          height: 26,
                          objectFit: "cover",
                          borderRadius: 4,
                          border: "1px solid rgba(0,0,0,0.25)",
                          flexShrink: 0,
                        }}
                      />
                    )}
                    <span
                      style={{
                        fontSize: "0.75rem",
                        fontWeight: 700,
                        whiteSpace: "nowrap",
                        overflow: "hidden",
                        textOverflow: "ellipsis",
                      }}
                    >
                      {asset?.name ?? copy.timelineControls.clipDefault} (
                      {formatTimestamp(outDur)})
                    </span>
                  </div>
                  {selected && (
                    <div
                      className={`${s.trimHandle} ${s.trimHandleRight}`}
                      title={copy.timelineControls.trimEnd}
                      onPointerDown={(e) => {
                        e.stopPropagation();
                        setTrimDrag({
                          clip,
                          edge: "right",
                          startX: e.clientX,
                          maxDuration: maxDur,
                        });
                      }}
                    />
                  )}
                </div>
              );
            })}
          </div>

          {/* Background Audio Track (Lavender) */}
          {project.audioClips.length > 0 && (
            <div
              className={`${s.trackRow} ${s.trackRowCompact}`}
              aria-label={copy.audioTools}
            >
              {project.audioClips.map((ac) => {
                const asset = assetsMap.get(ac.assetId);
                const dur = Math.max(0.5, ac.outPoint - ac.inPoint);
                return (
                  <div
                    key={ac.id}
                    className={`${s.clipBlock} ${s.clipAudio}`}
                    style={{
                      left: ac.startTime * pxPerSecond,
                      width: Math.max(48, dur * pxPerSecond),
                    }}
                  >
                    <span
                      style={{
                        fontSize: "0.72rem",
                        fontWeight: 700,
                        whiteSpace: "nowrap",
                      }}
                    >
                      ♪ {asset?.name ?? copy.timelineControls.audioDefault}
                    </span>
                  </div>
                );
              })}
            </div>
          )}

          {/* Subtitle Track (Soft Pink) */}
          {project.subtitles.length > 0 && (
            <div
              className={`${s.trackRow} ${s.trackRowCompact}`}
              aria-label={copy.subtitleTrack}
            >
              {project.subtitles.map((sub) => (
                <div
                  key={sub.id}
                  className={`${s.clipBlock} ${s.clipSubtitle}`}
                  style={{
                    left: sub.startTime * pxPerSecond,
                    width: Math.max(24, (sub.endTime - sub.startTime) * pxPerSecond),
                  }}
                  onClick={() => onSeek(sub.startTime)}
                  title={sub.text}
                >
                  <span
                    style={{
                      fontSize: "0.7rem",
                      fontWeight: 700,
                      whiteSpace: "nowrap",
                      overflow: "hidden",
                      textOverflow: "ellipsis",
                    }}
                  >
                    {sub.text}
                  </span>
                </div>
              ))}
            </div>
          )}

          {/* Playhead */}
          <div className={s.playheadLine} style={{ left: playheadTime * pxPerSecond }}>
            <div className={s.playheadKnob} />
          </div>
        </div>
      </div>
    </section>
  );
}
