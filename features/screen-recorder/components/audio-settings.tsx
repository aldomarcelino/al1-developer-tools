"use client";

import React from "react";
import { Mic, Volume2, VolumeX, Layers, Info } from "lucide-react";
import { useI18n } from "@/lib/i18n/context";
import type { AudioMode } from "../hooks/use-screen-recorder";
import styles from "../styles.module.css";

const copyByLocale = {
  en: {
    noAudioLabel: "No Audio",
    noAudioDesc: "Mute video, record visual screen only",
    micLabel: "Microphone",
    micDesc: "Record narration using your microphone",
    systemLabel: "System / Tab Audio",
    systemDesc: "Capture browser tab or computer sound",
    bothLabel: "Both Audio Sources",
    bothDesc: "Mix microphone speech and system sound together",
    audioOptions: "Audio Options",
    audioSubtitle: "Select which audio channels to capture with your screen",
    radioAria: "Audio capture option",
    tipTitle: "Tip for system audio:",
  },
  id: {
    noAudioLabel: "Tanpa Audio",
    noAudioDesc: "Bisukan video, rekam tampilan layar saja",
    micLabel: "Mikrofon",
    micDesc: "Rekam suara narasi melalui mikrofon Anda",
    systemLabel: "Audio Sistem / Tab",
    systemDesc: "Tangkap suara dari tab browser atau komputer",
    bothLabel: "Kedua Sumber Audio",
    bothDesc: "Gabungkan suara mikrofon dan audio sistem sekaligus",
    audioOptions: "Opsi Audio",
    audioSubtitle: "Pilih saluran audio yang ingin direkam bersama layar",
    radioAria: "Pilihan sumber audio",
    tipTitle: "Tips untuk audio sistem:",
  },
} as const;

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
  const { locale } = useI18n();
  const copy = copyByLocale[locale];
  const options: {
    id: AudioMode;
    label: string;
    description: string;
    icon: React.ReactNode;
  }[] = [
    {
      id: "none",
      label: copy.noAudioLabel,
      description: copy.noAudioDesc,
      icon: <VolumeX size={18} />,
    },
    {
      id: "mic",
      label: copy.micLabel,
      description: copy.micDesc,
      icon: <Mic size={18} />,
    },
    {
      id: "system",
      label: copy.systemLabel,
      description: copy.systemDesc,
      icon: <Volume2 size={18} />,
    },
    {
      id: "both",
      label: copy.bothLabel,
      description: copy.bothDesc,
      icon: <Layers size={18} />,
    },
  ];

  return (
    <div className={styles.settingsSection}>
      <div className={styles.sectionHeader}>
        <div className={styles.sectionTitleWrap}>
          <Volume2 size={18} className={styles.sectionHeaderIcon} />
          <h3>{copy.audioOptions}</h3>
        </div>
        <span className={styles.sectionSubtitle}>
          {copy.audioSubtitle}
        </span>
      </div>

      <div
        className={styles.audioOptionsGrid}
        role="radiogroup"
        aria-label={copy.radioAria}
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
              <strong>{copy.tipTitle}</strong> Saat dialog browser muncul, centang opsi{" "}
              <em>&quot;Share audio&quot;</em> atau{" "}
              <em>&quot;Also share tab audio&quot;</em>.
            </span>
          ) : (
            <span>
              <strong>{copy.tipTitle}</strong> When the browser dialog appears, check
              the <em>&quot;Share audio&quot;</em> or{" "}
              <em>&quot;Also share tab audio&quot;</em> checkbox.
            </span>
          )}
        </div>
      )}
    </div>
  );
}
