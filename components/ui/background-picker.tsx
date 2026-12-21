"use client";

import { ColorPicker } from "@/components/ui/color-picker";
import { useState } from "react";
import { IMAGE_BACKGROUND_COLORS } from "@/lib/brand-colors";
import { ActionButton } from "./action-button";
import { TextField } from "./text-field";
import styles from "./background-picker.module.css";

const modes = ["transparent", "white", "custom"] as const;
export type BackgroundMode = (typeof modes)[number];

type BackgroundPickerProps = {
  value: BackgroundMode;
  color: string;
  onChange: (mode: BackgroundMode) => void;
  onColorChange: (color: string) => void;
  labels: Record<BackgroundMode, string> & {
    background: string;
    customColor: string;
    hexColor: string;
    hexFormat: string;
  };
  disabled?: boolean;
  compact?: boolean;
};

export function BackgroundPicker({
  value,
  color,
  onChange,
  onColorChange,
  labels,
  disabled,
  compact = false,
}: BackgroundPickerProps) {
  const [hexDraft, setHexDraft] = useState<string | null>(null);
  const custom = value === "custom";

  return (
    <fieldset
      className={styles.root}
      disabled={disabled}
      data-compact={compact || undefined}
    >
      <legend>{labels.background}</legend>
      <div className={styles.controls}>
        {modes.map((mode) => (
          <ActionButton
            key={mode}
            size="sm"
            aria-pressed={value === mode}
            onClick={() => {
              setHexDraft(null);
              onChange(mode);
            }}
          >
            <span
              aria-hidden="true"
              className={styles.swatch}
              data-mode={mode}
              style={mode === "custom" ? { backgroundColor: color } : undefined}
            />
            {labels[mode]}
          </ActionButton>
        ))}
        <div className={styles.color} data-inactive={!custom || undefined}>
          <ColorPicker
            aria-label={labels.customColor}
            value={color}
            disabled={!custom}
            onChange={(hex) => {
              setHexDraft(null);
              onColorChange(hex);
            }}
          />
          <TextField
            standalone
            mono
            variant="compact"
            className={styles.hex}
            aria-label={labels.hexColor}
            aria-invalid={hexDraft !== null || undefined}
            title={labels.hexFormat}
            placeholder={IMAGE_BACKGROUND_COLORS.customExample}
            value={hexDraft ?? color.toUpperCase()}
            spellCheck={false}
            autoCapitalize="off"
            disabled={!custom}
            onBlur={() => setHexDraft(null)}
            onChange={(event) => {
              const input = event.currentTarget.value;
              const hex = input.trim().replace(/^#/, "");
              if (/^[a-f\d]{6}$/i.test(hex)) {
                setHexDraft(null);
                onColorChange("#" + hex.toLowerCase());
              } else {
                setHexDraft(input);
              }
            }}
          />
        </div>
      </div>
    </fieldset>
  );
}
