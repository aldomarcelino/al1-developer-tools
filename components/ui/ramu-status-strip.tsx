"use client";

import { memo, useEffect } from "react";
import { X } from "lucide-react";
import { ActionButton } from "@/components/ui/action-button";
import styles from "./ramu-status-strip.module.css";

export type RamuMood =
  "idle" | "scanning" | "processing" | "success" | "empty" | "warning" | "error";

const MASCOT_ASSETS: Record<RamuMood, string> = {
  idle: "/mascot/ramu.webp",
  scanning: "/mascot/ramu-loading-v2.webp",
  processing: "/mascot/ramu-loading-v2.webp",
  success: "/mascot/ramu-graetful.webp",
  empty: "/mascot/ramu-coffe.webp",
  warning: "/mascot/ramu-designer.webp",
  error: "/mascot/ramu.webp",
};

const UNIQUE_MASCOT_ASSETS = Array.from(new Set(Object.values(MASCOT_ASSETS)));

export interface RamuStatusProgress {
  label: string;
  percent: number;
  ariaLabel: string;
  cancelLabel: string;
  onCancel: () => void;
}

export interface RamuStatusStripProps {
  mood: RamuMood;
  message: string;
  progress?: RamuStatusProgress;
}

/**
 * Unified contextual Ramu mascot & progress bar reusing official `/mascot/ramu*.webp` assets.
 * Follows Ramupod Playful Minimalism and honors `prefers-reduced-motion`.
 */
export const RamuStatusStrip = memo(function RamuStatusStrip({
  mood,
  message,
  progress,
}: RamuStatusStripProps) {
  useEffect(() => {
    for (const src of UNIQUE_MASCOT_ASSETS) {
      const img = new Image();
      img.src = src;
    }
  }, []);

  return (
    <div className={styles.mascotStrip} data-mood={mood}>
      <div className={styles.mascotAvatar}>
        {/* Local official mascot asset */}
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src={MASCOT_ASSETS[mood]}
          alt=""
          aria-hidden="true"
          width={44}
          height={44}
          className={styles.mascotImg}
          loading="eager"
          decoding="sync"
        />
      </div>
      <div className={styles.mascotContent}>
        <div className={styles.mascotHeader}>
          <div className={styles.mascotHeading}>
            <p className={styles.mascotText} role="status" aria-live="polite">
              {message}
            </p>
            {progress && (
              <span className={styles.progressLabel} title={progress.label}>
                {progress.label}
              </span>
            )}
          </div>
          {progress && (
            <ActionButton
              size="sm"
              variant="ghost"
              className={styles.mascotCancelBtn}
              onClick={progress.onCancel}
            >
              <X size={13} aria-hidden="true" />
              <span>{progress.cancelLabel}</span>
            </ActionButton>
          )}
        </div>
        {progress && (
          <progress
            className={styles.progressBar}
            aria-label={progress.ariaLabel}
            value={progress.percent > 0 ? progress.percent : undefined}
            max={100}
          />
        )}
      </div>
    </div>
  );
});
