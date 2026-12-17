"use client";

import { memo } from "react";
import { X } from "lucide-react";
import { useI18n } from "@/lib/i18n/context";
import styles from "../styles.module.css";

export type MascotScene = "greeting" | "writing" | "creative" | "celebrate" | "empty";

const SCENE_ASSETS: Record<MascotScene, string> = {
  greeting: "/mascot/ramu.webp",
  writing: "/mascot/ramu-mahasiswa.webp",
  creative: "/mascot/ramu-designer.webp",
  celebrate: "/mascot/ramu-content-creator.webp",
  empty: "/mascot/ramu.webp",
};

interface MascotCompanionProps {
  scene: MascotScene;
  visible: boolean;
  onDismiss?: () => void;
  compact?: boolean;
  customNote?: string;
}

/**
 * Contextual, calm Ramupod otter companion reusing official `/mascot/ramu*.webp` assets.
 * Dismissible, honors `prefers-reduced-motion`, never interrupts writing, and uses supportive neutral copy.
 */
export const MascotCompanion = memo(function MascotCompanion({
  scene,
  visible,
  onDismiss,
  compact = false,
  customNote,
}: MascotCompanionProps) {
  const { t } = useI18n();
  if (!visible) return null;

  const copy = t.journalStudio.mascot;
  const noteMap: Record<MascotScene, string> = {
    greeting: copy.greetingNote,
    writing: copy.writingNote,
    creative: copy.creativeNote,
    celebrate: copy.celebrateNote,
    empty: copy.emptyNote,
  };

  const note = customNote ?? noteMap[scene];

  return (
    <div
      className={`${styles.mascotCard} ${compact ? styles.mascotCompact : ""} ${
        scene === "celebrate" ? styles.mascotCelebrate : ""
      }`}
    >
      <div className={styles.mascotFigure}>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src={SCENE_ASSETS[scene]}
          alt=""
          aria-hidden="true"
          width={compact ? 52 : 76}
          height={compact ? 52 : 76}
          className={styles.mascotImg}
          loading="lazy"
        />
      </div>
      <div className={styles.mascotCopy}>
        <p className={styles.mascotNote}>{note}</p>
      </div>
      {onDismiss && (
        <button
          type="button"
          className={styles.mascotDismiss}
          onClick={onDismiss}
          aria-label={copy.dismiss}
          title={copy.dismiss}
        >
          <X size={13} aria-hidden="true" />
        </button>
      )}
    </div>
  );
});
