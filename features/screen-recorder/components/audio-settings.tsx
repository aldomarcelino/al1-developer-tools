"use client";

import React from "react";
import { Mic, Volume2, VolumeX, Layers, Info } from "lucide-react";
import { useI18n } from "@/lib/i18n/context";
import type { AudioMode } from "../hooks/use-screen-recorder";
import styles from "../styles.module.css";

interface AudioSettingsProps {
  mode: AudioMode;
  onChange: (mode: AudioMode) => void;
  disabled?: boolean;
  systemAudioNotice?: string | null;
}

export function AudioSettings({
  mode,
  onChange,
  disabled = false,
  systemAudioNotice,
}: AudioSettingsProps) {
  const { locale, t } = useI18n();
  const c = t.screenRecorder.audio;
  const options: {
    id: AudioMode;
    label: string;
    description: string;
    icon: React.ReactNode;
  }[] = [
    {
      id: "none",
      label: c.noAudioLabel,
      description: c.noAudioDesc,
      icon: <VolumeX size={18} />,
    },
    {
      id: "mic",
      label: c.micLabel,
      description: c.micDesc,
      icon: <Mic size={18} />,
    },
    {
      id: "system",
      label: c.systemLabel,
      description: c.systemDesc,
      icon: <Volume2 size={18} />,
    },
    {
      id: "both",
      label: c.bothLabel,
      description: c.bothDesc,
      icon: <Layers size={18} />,
    },
  ];

  return (
    <div className={styles.settingsSection}>
      <div className={styles.sectionHeader}>
        <div className={styles.sectionTitleWrap}>
          <Volume2 size={18} className={styles.sectionHeaderIcon} />
          <h3>{c.audioOptions}</h3>
        </div>
        <span className={styles.sectionSubtitle}>
          {c.audioSubtitle}
        </span>
      </div>

      <div
        className={styles.audioOptionsGrid}
        role="radiogroup"
        aria-label={c.radioAria}
      >
        {options.map((opt) => {
          const isSelected = mode === opt.id;
          return (
            <button
              key={opt.id}
              type="button"
              role="radio"
              aria-checked={isSelected}
              disabled={disabled}
              className={`${styles.audioCard} ${isSelected ? styles.audioCardSelected : ""}`}
              onClick={() => onChange(opt.id)}
            >
              <div className={styles.audioCardHeader}>
                <span className={styles.audioCardIcon}>{opt.icon}</span>
                <span className={styles.audioCardLabel}>{opt.label}</span>
                <span className={styles.radioIndicator}>
                  {isSelected && <span className={styles.radioDot} />}
                </span>
              </div>
              <p className={styles.audioCardDescription}>{opt.description}</p>
            </button>
          );
        })}
      </div>

      {systemAudioNotice && (
        <div className={styles.audioNotice} role="status">
          <Info size={16} />
          <span>{systemAudioNotice}</span>
        </div>
      )}

      {(mode === "system" || mode === "both") && !systemAudioNotice && (
        <div className={styles.audioTip}>
          <Info size={15} />
          {locale === "id" ? (
            <span>
              <strong>{c.tipTitle}</strong> Saat dialog browser muncul, centang opsi{" "}
              <em>&quot;Share audio&quot;</em> atau{" "}
              <em>&quot;Also share tab audio&quot;</em>.
            </span>
          ) : (
            <span>
              <strong>{c.tipTitle}</strong> When the browser dialog appears, check
              the <em>&quot;Share audio&quot;</em> or{" "}
              <em>&quot;Also share tab audio&quot;</em> checkbox.
            </span>
          )}
        </div>
      )}
    </div>
  );
}
