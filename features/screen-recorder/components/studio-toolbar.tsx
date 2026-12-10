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

const copyByLocale = {
  en: {
    toolbarAria: "Recording studio controls",
    ready: "READY",
    startRecording: "Start recording",
    resumeAria: "Resume recording",
    pauseAria: "Pause recording",
    stop: "Stop",
    clickMarkerAria: "Click marker mode",
    zoomAria: "Zoom and focus mode",
    penAria: "Pen drawing mode",
    spotlightAria: "Toggle spotlight",
    clickHighlightsAria: "Toggle click highlights",
    undoAria: "Undo annotation",
    clearAria: "Clear annotations",
    floatAria: "Open floating studio",
    dockAria: "Move recording toolbar",
  },
  id: {
    toolbarAria: "Kontrol studio rekaman",
    ready: "SIAP",
    startRecording: "Mulai rekam",
    resumeAria: "Lanjutkan rekaman",
    pauseAria: "Jeda rekaman",
    stop: "Stop",
    clickMarkerAria: "Mode penanda klik",
    zoomAria: "Mode zoom dan fokus",
    penAria: "Mode gambar pena",
    spotlightAria: "Aktif/nonaktifkan sorotan",
    clickHighlightsAria: "Aktif/nonaktifkan sorotan klik",
    undoAria: "Batalkan anotasi",
    clearAria: "Hapus semua anotasi",
    floatAria: "Buka studio mengambang",
    dockAria: "Pindahkan bilah alat rekaman",
  },
} as const;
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
  const { locale } = useI18n();
  const copy = copyByLocale[locale];
  const active = status === "recording" || status === "paused",
    enabled = active || status === "ready";
  return (
    <div className={s.toolbar} role="group" aria-label={copy.toolbarAria}>
      <div className={s.recordStatus}>
        <CircleDot size={15} className={status === "recording" ? s.rec : s.muted} />
        <strong>{status === "ready" ? copy.ready : status.toUpperCase()}</strong>
        <time>{formatDuration(duration)}</time>
      </div>
      <div className={s.actions}>
        {status === "ready" ? (
          <ActionButton variant="primary" onClick={onStart}>
            <CircleDot size={15} />
            {copy.startRecording}
          </ActionButton>
        ) : null}
        {active ? (
          <>
            <ActionButton
              iconOnly
              aria-label={status === "paused" ? copy.resumeAria : copy.pauseAria}
              onClick={status === "paused" ? onResume : onPause}
            >
              {status === "paused" ? <Play size={16} /> : <Pause size={16} />}
            </ActionButton>
            <ActionButton variant="primary" onClick={onStop}>
              <Square size={15} />
              {copy.stop}
            </ActionButton>
          </>
        ) : null}
        <span className={s.separator} />
        <ActionButton
          iconOnly
          aria-label={copy.clickMarkerAria}
          active={mode === "pointer"}
          disabled={!enabled}
          onClick={() => onMode("pointer")}
        >
          <MousePointer2 size={16} />
        </ActionButton>
        <ActionButton
          iconOnly
          aria-label={copy.zoomAria}
          active={mode === "zoom"}
          disabled={!enabled}
          onClick={() => onMode("zoom")}
        >
          <ScanSearch size={16} />
        </ActionButton>
        <ActionButton
          iconOnly
          aria-label={copy.penAria}
          active={mode === "pen"}
          disabled={!enabled}
          onClick={() => onMode("pen")}
        >
          <Pencil size={16} />
        </ActionButton>
        <ActionButton
          iconOnly
          aria-label={copy.spotlightAria}
          active={spotlight}
          disabled={!enabled}
          onClick={onSpotlight}
        >
          <Flashlight size={16} />
        </ActionButton>
        <ActionButton
          iconOnly
          aria-label={copy.clickHighlightsAria}
          active={clicks}
          disabled={!enabled}
          onClick={onClicks}
        >
          <MousePointerClick size={16} />
        </ActionButton>
        <ActionButton
          iconOnly
          aria-label={copy.undoAria}
          disabled={!enabled}
          onClick={onUndo}
        >
          <Undo2 size={16} />
        </ActionButton>
        <ActionButton
          iconOnly
          aria-label={copy.clearAria}
          disabled={!enabled}
          onClick={onClear}
        >
          <Trash2 size={16} />
        </ActionButton>
        {canFloat ? (
          <ActionButton iconOnly aria-label={copy.floatAria} onClick={onFloat}>
            <PictureInPicture2 size={16} />
          </ActionButton>
        ) : null}
        {onDock ? (
          <ActionButton iconOnly aria-label={copy.dockAria} onClick={onDock}>
            <ArrowUpDown size={16} />
          </ActionButton>
        ) : null}
      </div>
    </div>
  );
}
