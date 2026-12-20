"use client";

import { useEffect, useRef, useState } from "react";
import { Magnet, Maximize, ZoomIn, ZoomOut } from "lucide-react";
import { BRAND_COLORS } from "@/lib/brand-colors";
import { useI18n } from "@/lib/i18n/context";
import { formatVttTimestamp } from "../lib/formats";
import type { SubtitleCue } from "../lib/types";
import local from "../styles.module.css";

interface InteractiveTimelineProps {
  cues: SubtitleCue[];
  durationMs: number;
  currentTimeMs: number;
  selectedCueId: string | null;
  waveformPeaks: number[];
  waveformWarning?: string;
  onSeekMs: (ms: number) => void;
  onSelectCue: (id: string) => void;
  onUpdateCueTiming: (id: string, startMs: number, endMs: number) => void;
}

export function InteractiveTimeline({
  cues,
  durationMs,
  currentTimeMs,
  selectedCueId,
  waveformPeaks,
  waveformWarning,
  onSeekMs,
  onSelectCue,
  onUpdateCueTiming,
}: InteractiveTimelineProps) {
  const { t } = useI18n();
  const copy = t.subtitleStudio;

  const scrollRef = useRef<HTMLDivElement | null>(null);
  const waveformCanvasRef = useRef<HTMLCanvasElement | null>(null);

  const [pxPerSec, setPxPerSec] = useState(64);
  const [snapEnabled, setSnapEnabled] = useState(true);

  const effectiveDurationMs = Math.max(
    10_000,
    durationMs,
    ...cues.map((c) => c.endMs + 2000)
  );
  const totalWidthPx = Math.max(700, Math.round((effectiveDurationMs / 1000) * pxPerSec));

  // Render green audio waveform on canvas using BRAND_COLORS.green
  useEffect(() => {
    const canvas = waveformCanvasRef.current;
    if (!canvas) return;
    canvas.width = totalWidthPx;
    canvas.height = 52;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    ctx.clearRect(0, 0, canvas.width, canvas.height);
    if (waveformPeaks.length === 0) return;

    ctx.fillStyle = BRAND_COLORS.green;
    const barW = Math.max(1.5, canvas.width / waveformPeaks.length - 0.5);
    const midY = canvas.height / 2;

    waveformPeaks.forEach((peak, idx) => {
      const x = (idx / waveformPeaks.length) * canvas.width;
      const h = Math.max(2, peak * (canvas.height - 8));
      ctx.fillRect(x, midY - h / 2, barW, h);
    });
  }, [waveformPeaks, totalWidthPx]);

  const snapTime = (rawMs: number, excludeId: string): number => {
    const safe = Math.max(0, Math.round(rawMs));
    if (!snapEnabled) return safe;
    const thresholdMs = Math.max(80, Math.round((10 / pxPerSec) * 1000));

    if (Math.abs(safe - currentTimeMs) <= thresholdMs) return currentTimeMs;
    for (const c of cues) {
      if (c.id === excludeId) continue;
      if (Math.abs(safe - c.startMs) <= thresholdMs) return c.startMs;
      if (Math.abs(safe - c.endMs) <= thresholdMs) return c.endMs;
    }
    return Math.round(safe / 100) * 100;
  };

  const handleTrackSeek = (e: React.MouseEvent<HTMLDivElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const x = e.clientX - rect.left;
    const ms = Math.max(
      0,
      Math.min(effectiveDurationMs, Math.round((x / pxPerSec) * 1000))
    );
    onSeekMs(ms);
  };

  const startBlockDrag = (
    e: React.PointerEvent<HTMLDivElement>,
    cue: SubtitleCue,
    kind: "move" | "resize-left" | "resize-right"
  ) => {
    e.stopPropagation();
    e.currentTarget.setPointerCapture(e.pointerId);
    onSelectCue(cue.id);

    const startX = e.clientX;
    const origStart = cue.startMs;
    const origEnd = cue.endMs;
    const dur = origEnd - origStart;

    const onMove = (ev: PointerEvent) => {
      const deltaMs = Math.round(((ev.clientX - startX) / pxPerSec) * 1000);
      if (kind === "move") {
        const nextStart = snapTime(origStart + deltaMs, cue.id);
        onUpdateCueTiming(cue.id, nextStart, nextStart + dur);
      } else if (kind === "resize-left") {
        const nextStart = Math.min(origEnd - 200, snapTime(origStart + deltaMs, cue.id));
        onUpdateCueTiming(cue.id, nextStart, origEnd);
      } else {
        const nextEnd = Math.max(origStart + 200, snapTime(origEnd + deltaMs, cue.id));
        onUpdateCueTiming(cue.id, origStart, nextEnd);
      }
    };

    const onUp = () => {
      window.removeEventListener("pointermove", onMove);
      window.removeEventListener("pointerup", onUp);
    };
    window.addEventListener("pointermove", onMove);
    window.addEventListener("pointerup", onUp);
  };

  const tickStepSec = pxPerSec >= 90 ? 1 : pxPerSec >= 40 ? 2 : 5;
  const ticks: number[] = [];
  for (let s = 0; s <= Math.ceil(effectiveDurationMs / 1000); s += tickStepSec) {
    ticks.push(s);
  }

  return (
    <section className={local.timelineCard} aria-label={copy.timelineTitle}>
      <div className={local.row} style={{ justifyContent: "space-between" }}>
        <div className={local.row}>
          <strong style={{ fontSize: "14px" }}>{copy.timelineTitle}</strong>
          {waveformWarning && (
            <span className={local.badgeWarning}>{waveformWarning}</span>
          )}
        </div>

        <div className={local.row}>
          <button
            type="button"
            className={`${local.btnSmall} ${snapEnabled ? local.btnActive : ""}`}
            onClick={() => setSnapEnabled((s) => !s)}
          >
            <Magnet size={13} />
            {copy.snapBtn}
          </button>
          <button
            type="button"
            className={local.btnSmall}
            onClick={() => setPxPerSec((p) => Math.max(20, p - 16))}
            aria-label={copy.zoomOut}
          >
            <ZoomOut size={14} />
          </button>
          <button
            type="button"
            className={local.btnSmall}
            onClick={() => setPxPerSec((p) => Math.min(200, p + 16))}
            aria-label={copy.zoomIn}
          >
            <ZoomIn size={14} />
          </button>
          <button
            type="button"
            className={local.btnSmall}
            onClick={() => {
              const w = scrollRef.current?.clientWidth ?? 700;
              setPxPerSec(
                Math.max(20, Math.min(180, (w - 20) / (effectiveDurationMs / 1000)))
              );
            }}
            title={copy.fitTimeline}
          >
            <Maximize size={13} />
            {copy.fitTimeline}
          </button>
        </div>
      </div>

      <div ref={scrollRef} className={local.timelineScroll}>
        <div className={local.timelineCanvas} style={{ width: `${totalWidthPx}px` }}>
          {/* Ruler */}
          <div className={local.ruler} onClick={handleTrackSeek}>
            {ticks.map((sec) => (
              <div
                key={sec}
                style={{
                  position: "absolute",
                  left: `${sec * pxPerSec}px`,
                  top: 0,
                  bottom: 0,
                  borderLeft: "1px solid var(--border-strong)",
                  paddingLeft: "4px",
                  lineHeight: "24px",
                }}
              >
                {formatVttTimestamp(sec * 1000).slice(0, 8)}
              </div>
            ))}
          </div>

          {/* Audio Waveform */}
          <div className={local.waveformTrack} onClick={handleTrackSeek}>
            <canvas ref={waveformCanvasRef} className={local.waveformCanvas} />
          </div>

          {/* Subtitle Blocks Track */}
          <div className={local.subtitleTrack} onClick={handleTrackSeek}>
            {cues.map((cue) => {
              const leftPx = (cue.startMs / 1000) * pxPerSec;
              const widthPx = Math.max(18, ((cue.endMs - cue.startMs) / 1000) * pxPerSec);
              const isSelected = cue.id === selectedCueId;
              return (
                <div
                  key={cue.id}
                  className={`${local.timelineBlock} ${isSelected ? local.timelineBlockSelected : ""}`}
                  style={{ left: `${leftPx}px`, width: `${widthPx}px` }}
                  onPointerDown={(e) => startBlockDrag(e, cue, "move")}
                  onClick={(e) => {
                    e.stopPropagation();
                    onSelectCue(cue.id);
                    onSeekMs(cue.startMs);
                  }}
                  title={cue.text}
                >
                  <div
                    className={local.resizeHandleLeft}
                    onPointerDown={(e) => startBlockDrag(e, cue, "resize-left")}
                  />
                  <span
                    style={{
                      overflow: "hidden",
                      textOverflow: "ellipsis",
                      whiteSpace: "nowrap",
                    }}
                  >
                    {cue.text}
                  </span>
                  <div
                    className={local.resizeHandleRight}
                    onPointerDown={(e) => startBlockDrag(e, cue, "resize-right")}
                  />
                </div>
              );
            })}
          </div>

          {/* Orange Playhead */}
          <div
            className={local.playhead}
            style={{ left: `${(currentTimeMs / 1000) * pxPerSec}px` }}
          >
            <div className={local.playheadKnob} />
          </div>
        </div>
      </div>
    </section>
  );
}
