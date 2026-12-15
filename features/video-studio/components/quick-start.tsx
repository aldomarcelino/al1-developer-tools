"use client";

import { useRef } from "react";
import { ArrowRight, Clapperboard, FolderOpen, ShieldCheck } from "lucide-react";
import { ToolHeader } from "@/components/cummon/tool-header";
import { ActionButton } from "@/components/ui/action-button";
import { DropArea } from "@/components/ui/drop-area";
import { useI18n } from "@/lib/i18n/context";
import type { StudioMode } from "../lib/media-engine/types";
import { MEDIA_ACCEPT, STUDIO_TOOL_GROUPS } from "./studio-tools";
import s from "../styles.module.css";

interface QuickStartProps {
  onFilesSelected: (files: File[], targetMode?: StudioMode) => void;
  importing: boolean;
  hasSavedProject: boolean;
  onRestoreProject: () => void;
  onResume?: () => void;
}

export function QuickStart({
  onFilesSelected,
  importing,
  hasSavedProject,
  onRestoreProject,
  onResume,
}: QuickStartProps) {
  const { t } = useI18n();
  const copy = t.videoStudio;
  const inputRef = useRef<HTMLInputElement>(null);
  const pendingModeRef = useRef<StudioMode>("studio");

  return (
    <div className={s.quickStart}>
      <div className={s.heroHeader}>
        <div className={s.heroTitleGroup}>
          <ToolHeader title={copy.eyebrow} toolSlug="video-studio" />
          <p className={s.heroSubtitle}>{copy.subheadline}</p>
          <p className={s.privacyNote}>
            <ShieldCheck size={16} aria-hidden="true" />
            {copy.privacyBadge}
          </p>
          {(onResume || hasSavedProject) && (
            <ActionButton
              onClick={onResume ?? onRestoreProject}
              disabled={importing}
              className={s.resumeButton}
            >
              {onResume ? <ArrowRight size={16} /> : <FolderOpen size={16} />}
              {onResume ? copy.resumeEditor : copy.restoreProject}
            </ActionButton>
          )}
        </div>

        <DropArea
          className={s.studioDrop}
          variant="stacked"
          title={copy.dropTitle}
          hint={copy.dropHint}
          icon={<Clapperboard size={30} />}
          iconTone="lilac"
          accept={MEDIA_ACCEPT}
          multiple
          onFiles={(files) => onFilesSelected(files)}
          buttonLabel={importing ? copy.inspecting : copy.browseFiles}
          loading={importing}
          privacyLabel={false}
          showBackgroundShapes={false}
        />
      </div>

      <section className={s.quickActionsSection} aria-labelledby="video-quick-actions">
        <h2 id="video-quick-actions">{copy.quickActionsTitle}</h2>
        <div className={s.quickActionsGrid}>
          {STUDIO_TOOL_GROUPS.map(({ label, tools }) => (
            <section key={label} className={s.quickActionGroup} aria-label={copy[label]}>
              <h3>{copy[label]}</h3>
              {tools.map(({ mode, Icon }) => (
                <ActionButton
                  key={mode}
                  variant="ghost"
                  className={s.quickActionTile}
                  disabled={importing}
                  onClick={() => {
                    pendingModeRef.current = mode;
                    inputRef.current?.click();
                  }}
                >
                  <Icon size={16} aria-hidden="true" />
                  <span>{copy.actions[mode]}</span>
                  <ArrowRight
                    size={14}
                    aria-hidden="true"
                    className={s.quickActionArrow}
                  />
                </ActionButton>
              ))}
            </section>
          ))}
        </div>
      </section>

      <input
        ref={inputRef}
        type="file"
        multiple
        accept={MEDIA_ACCEPT}
        hidden
        onChange={(event) => {
          const files = Array.from(event.currentTarget.files ?? []);
          event.currentTarget.value = "";
          if (files.length) onFilesSelected(files, pendingModeRef.current);
        }}
      />
    </div>
  );
}
