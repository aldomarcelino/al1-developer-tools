"use client";

import { Camera, CheckCircle2, Printer, ShieldCheck, ImageIcon, Upload } from "lucide-react";
import { ActionButton } from "@/components/ui/action-button";
import { DropArea } from "@/components/ui/drop-area";
import { useI18n } from "@/lib/i18n/context";
import styles from "../studio.module.css";

interface LandingStageProps {
  onFiles: (files: File[]) => void;
  onOpenCamera: () => void;
  onTrySample: () => void;
  fileInputRef: React.RefObject<HTMLInputElement | null>;
}

export function LandingStage({
  onFiles,
  onOpenCamera,
  onTrySample,
  fileInputRef,
}: LandingStageProps) {
  const { t } = useI18n();
  const c = t.pasFotoStudio.landing;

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
