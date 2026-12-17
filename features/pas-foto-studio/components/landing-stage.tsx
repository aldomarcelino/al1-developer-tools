"use client";

import {
  Camera,
  CheckCircle2,
  ImageIcon,
  Printer,
  Ruler,
  ShieldCheck,
  Upload,
} from "lucide-react";
import { ActionButton } from "@/components/ui/action-button";
import { DropArea } from "@/components/ui/drop-area";
import { useI18n } from "@/lib/i18n/context";
import type { PhotoSizePresetId } from "../types";
import styles from "../studio.module.css";

interface LandingStageProps {
  presetId: PhotoSizePresetId;
  onChangePreset: (id: PhotoSizePresetId) => void;
  onFiles: (files: File[]) => void;
  onOpenCamera: () => void;
  onTrySample: () => void;
  fileInputRef: React.RefObject<HTMLInputElement | null>;
}

const FEATURED_PRESETS: PhotoSizePresetId[] = ["2x3", "3x4", "4x6", "35x45mm", "2x2in"];

export function LandingStage({
  presetId,
  onChangePreset,
  onFiles,
  onOpenCamera,
  onTrySample,
  fileInputRef,
}: LandingStageProps) {
  const { t } = useI18n();
  const c = t.pasFotoStudio.landing;
  const sizePresets = t.pasFotoStudio.editor.sizePresets as Record<
    string,
    { label: string; useCase: string }
  >;

  return (
    <div className={styles.landingWrap}>
      <div className={`drop-stage ${styles.dropStage}`}>
        <DropArea
          variant="stacked"
          iconTone="lime"
          icon={<Upload size={26} />}
          title={c.dropTitle}
          description={c.dropDesc}
          hint={c.dropHint}
          accept=".jpg,.jpeg,.png,.webp,.heic,.heif,image/*"
          fileKind="image"
          multiple
          inputRef={fileInputRef}
          buttonLabel={c.uploadBtn}
          buttonVariant="primary"
          onFiles={onFiles}
          actions={
            <>
              <ActionButton variant="secondary" onClick={onOpenCamera}>
                <Camera size={15} /> {c.takePhotoBtn}
              </ActionButton>
              <ActionButton variant="secondary" onClick={onTrySample}>
                <ImageIcon size={15} /> {c.trySampleBtn}
              </ActionButton>
            </>
          }
        />
      </div>

      <div
        className={styles.presetQuickBar}
        role="group"
        aria-label={t.pasFotoStudio.editor.sizeTitle}
      >
        {FEATURED_PRESETS.map((id) => {
          const info = sizePresets[id];
          const isActive = presetId === id;
          return (
            <button
              key={id}
              type="button"
              aria-pressed={isActive}
              title={info?.useCase}
              className={`${styles.presetQuickChip} ${
                isActive ? styles.presetQuickChipActive : ""
              }`}
              onClick={() => onChangePreset(id)}
            >
              <Ruler size={12} aria-hidden="true" />
              {info?.label ?? id}
            </button>
          );
        })}
      </div>

      <div className={styles.trustRow}>
        {c.trustBadges.map((badge) => (
          <span key={badge.key} className={styles.trustPill}>
            {badge.key === "print" ? (
              <Printer size={13} aria-hidden="true" />
            ) : badge.key === "device" ? (
              <ShieldCheck size={13} aria-hidden="true" />
            ) : (
              <CheckCircle2 size={13} aria-hidden="true" />
            )}
            {badge.label}
          </span>
        ))}
      </div>
    </div>
  );
}
