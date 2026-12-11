"use client";
import {
  CircleDot,
  Play,
  Pause,
  Square,
  MousePointer2,
  ScanSearch,
  Pencil,
  Flashlight,
  MousePointerClick,
  Undo2,
  Trash2,
  PictureInPicture2,
  ArrowUpDown,
} from "lucide-react";
import { ActionButton } from "@/components/ui/action-button";
import type { RecordingStatus } from "../hooks/use-screen-recorder";
import type { DrawingTool } from "../lib/studio-scene";
import { formatDuration } from "../lib/format-time";
import { useI18n } from "@/lib/i18n/context";
import s from "../studio.module.css";

export function StudioToolbar({
  status,
  duration,
  mode,
  onMode,
  clicks,
  onClicks,
  spotlight,
  onSpotlight,
  onStart,
  onPause,
  onResume,
  onStop,
  onClear,
  onUndo,
  canFloat,
  onFloat,
  onDock,
}: {
  status: RecordingStatus;
  duration: number;
  mode: DrawingTool;
  onMode: (mode: DrawingTool) => void;
  clicks: boolean;
  onClicks: () => void;
  spotlight: boolean;
  onSpotlight: () => void;
  onStart: () => void;
  onPause: () => void;
  onResume: () => void;
  onStop: () => void;
  onClear: () => void;
  onUndo: () => void;
  canFloat?: boolean;
  onFloat?: () => void;
  onDock?: () => void;
}) {
  const { t } = useI18n();
  const c = t.screenRecorder.toolbar;
  const active = status === "recording" || status === "paused",
    enabled = active || status === "ready";
  return (
    <div className={s.toolbar} role="group" aria-label={c.toolbarAria}>
      <div className={s.recordStatus}>
        <CircleDot size={15} className={status === "recording" ? s.rec : s.muted} />
        <strong>{status === "ready" ? c.ready : status.toUpperCase()}</strong>
        <time>{formatDuration(duration)}</time>
      </div>
      <div className={s.actions}>
        {status === "ready" ? (
          <ActionButton variant="primary" onClick={onStart}>
            <CircleDot size={15} />
            {c.startRecording}
          </ActionButton>
        ) : null}
        {active ? (
          <>
            <ActionButton
              iconOnly
              aria-label={status === "paused" ? c.resumeAria : c.pauseAria}
              onClick={status === "paused" ? onResume : onPause}
            >
              {status === "paused" ? <Play size={16} /> : <Pause size={16} />}
            </ActionButton>
            <ActionButton variant="primary" onClick={onStop}>
              <Square size={15} />
              {c.stop}
            </ActionButton>
          </>
        ) : null}
        <span className={s.separator} />
        <ActionButton
          iconOnly
          aria-label={c.clickMarkerAria}
          active={mode === "pointer"}
          disabled={!enabled}
          onClick={() => onMode("pointer")}
        >
          <MousePointer2 size={16} />
        </ActionButton>
        <ActionButton
          iconOnly
          aria-label={c.zoomAria}
          active={mode === "zoom"}
          disabled={!enabled}
          onClick={() => onMode("zoom")}
        >
          <ScanSearch size={16} />
        </ActionButton>
        <ActionButton
          iconOnly
          aria-label={c.penAria}
          active={mode === "pen"}
          disabled={!enabled}
          onClick={() => onMode("pen")}
        >
          <Pencil size={16} />
        </ActionButton>
        <ActionButton
          iconOnly
          aria-label={c.spotlightAria}
          active={spotlight}
          disabled={!enabled}
          onClick={onSpotlight}
        >
          <Flashlight size={16} />
        </ActionButton>
        <ActionButton
          iconOnly
          aria-label={c.clickHighlightsAria}
          active={clicks}
          disabled={!enabled}
          onClick={onClicks}
        >
          <MousePointerClick size={16} />
        </ActionButton>
        <ActionButton
          iconOnly
          aria-label={c.undoAria}
          disabled={!enabled}
          onClick={onUndo}
        >
          <Undo2 size={16} />
        </ActionButton>
        <ActionButton
          iconOnly
          aria-label={c.clearAria}
          disabled={!enabled}
          onClick={onClear}
        >
          <Trash2 size={16} />
        </ActionButton>
        {canFloat ? (
          <ActionButton iconOnly aria-label={c.floatAria} onClick={onFloat}>
            <PictureInPicture2 size={16} />
          </ActionButton>
        ) : null}
        {onDock ? (
          <ActionButton iconOnly aria-label={c.dockAria} onClick={onDock}>
            <ArrowUpDown size={16} />
          </ActionButton>
        ) : null}
      </div>
    </div>
  );
}
