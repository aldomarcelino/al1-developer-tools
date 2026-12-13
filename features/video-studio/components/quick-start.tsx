"use client";

import React, { useRef, useState } from "react";
import {
  Scissors,
  Split,
  Combine,
  Minimize2,
  RefreshCw,
  Maximize2,
  Crop,
  Film,
  Music,
  VolumeX,
  Gauge,
  Type,
  Captions,
  Images,
  Upload,
  ShieldCheck,
  Sparkles,
} from "lucide-react";
import { ActionButton } from "@/components/ui/action-button";
import type { StudioMode } from "../lib/media-engine/types";
import s from "../styles.module.css";

interface QuickStartProps {
  onFilesSelected: (files: FileList | File[], targetMode?: StudioMode) => void;
  hasSavedProject: boolean;
  onRestoreProject: () => void;
  copy: {
    eyebrow: string;
    headline: string;
    subheadline: string;
    privacyBadge: string;
    dropTitle: string;
    dropHint: string;
    browseFiles: string;
    restoreProject: string;
    quickActionsTitle: string;
    actions: Record<Exclude<StudioMode, "studio">, string>;
  };
}

const QUICK_ACTIONS: {
  mode: Exclude<StudioMode, "studio">;
  icon: React.ReactNode;
  accent: string;
}[] = [
  { mode: "trim", icon: <Scissors size={16} />, accent: s.accentOrange },
  { mode: "split", icon: <Split size={16} />, accent: s.accentYellow },
  { mode: "merge", icon: <Combine size={16} />, accent: s.accentOrange },
  { mode: "compress", icon: <Minimize2 size={16} />, accent: s.accentGreen },
  { mode: "convert", icon: <RefreshCw size={16} />, accent: s.accentYellow },
  { mode: "resize", icon: <Maximize2 size={16} />, accent: s.accentLilac },
  { mode: "crop", icon: <Crop size={16} />, accent: s.accentOrange },
  { mode: "gif", icon: <Film size={16} />, accent: s.accentPink },
  { mode: "extract-audio", icon: <Music size={16} />, accent: s.accentLilac },
  { mode: "extract-frames", icon: <Images size={16} />, accent: s.accentYellow },
  { mode: "remove-audio", icon: <VolumeX size={16} />, accent: s.accentLilac },
  { mode: "speed", icon: <Gauge size={16} />, accent: s.accentOrange },
  { mode: "watermark", icon: <Type size={16} />, accent: s.accentPink },
  { mode: "subtitles", icon: <Captions size={16} />, accent: s.accentPink },
];

export function QuickStart({
  onFilesSelected,
  hasSavedProject,
  onRestoreProject,
  copy,
}: QuickStartProps) {
  const inputRef = useRef<HTMLInputElement>(null);
  const pendingModeRef = useRef<StudioMode>("studio");
  const [dragActive, setDragActive] = useState(false);

  const openPicker = (mode: StudioMode) => {
    pendingModeRef.current = mode;
    inputRef.current?.click();
  };

  return (
    <section className={s.quickStartCard} aria-label="Video Studio Quick Start">
      <div className={s.heroHeader}>
        <div className={s.heroTitleGroup}>
          <span className={s.heroEyebrow}>
            <Sparkles size={13} />
            {copy.eyebrow}
          </span>
          <h1 className={`tool-page-title ${s.heroTitle}`}>{copy.headline}</h1>
          <p className={s.heroSubtitle}>{copy.subheadline}</p>
        </div>

        <div className={s.privacyPill}>
          <ShieldCheck size={16} />
          <span>{copy.privacyBadge}</span>
        </div>
      </div>

      <div
        className={`${s.uploadDropZone} ${dragActive ? s.uploadDropZoneActive : ""}`}
        onDragOver={(e) => {
          e.preventDefault();
          setDragActive(true);
        }}
        onDragLeave={() => setDragActive(false)}
        onDrop={(e) => {
          e.preventDefault();
          setDragActive(false);
          if (e.dataTransfer.files.length > 0) {
            onFilesSelected(e.dataTransfer.files, "studio");
          }
        }}
        onClick={() => openPicker("studio")}
        role="button"
        tabIndex={0}
        onKeyDown={(e) => {
          if (e.key === "Enter" || e.key === " ") {
            e.preventDefault();
            openPicker("studio");
          }
        }}
      >
        <div className={s.uploadIconBadge}>
          <Upload size={24} />
        </div>
        <p className={s.uploadTitle}>{copy.dropTitle}</p>
        <p className={s.uploadHint}>{copy.dropHint}</p>
        <div className={s.uploadActionsRow} onClick={(e) => e.stopPropagation()}>
          <ActionButton variant="primary" onClick={() => openPicker("studio")}>
            <Upload size={15} />
            {copy.browseFiles}
          </ActionButton>
          {hasSavedProject && (
            <ActionButton variant="secondary" onClick={onRestoreProject}>
              {copy.restoreProject}
            </ActionButton>
          )}
        </div>
      </div>

      <input
        ref={inputRef}
        type="file"
        multiple
        accept="video/*,audio/*,image/png,image/jpeg,image/webp,.mp4,.webm,.mov,.mkv,.avi,.m4v,.mp3,.wav,.aac,.m4a,.ogg,.flac"
        hidden
        onChange={(e) => {
          if (e.target.files && e.target.files.length > 0) {
            onFilesSelected(e.target.files, pendingModeRef.current);
          }
          e.target.value = "";
        }}
      />

      <div className={s.quickActionsSection}>
        <h2 className={s.sectionHeading}>{copy.quickActionsTitle}</h2>
        <div className={s.quickActionsGrid}>
          {QUICK_ACTIONS.map(({ mode, icon, accent }) => (
            <button
              key={mode}
              type="button"
              className={s.quickActionTile}
              onClick={() => openPicker(mode)}
            >
              <span className={`${s.quickActionIcon} ${accent}`}>{icon}</span>
              <span>{copy.actions[mode]}</span>
            </button>
          ))}
        </div>
      </div>
    </section>
  );
}
