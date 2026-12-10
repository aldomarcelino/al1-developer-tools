"use client";

import { BRAND_COLORS } from "../../../lib/brand-colors.ts";
import { useId } from "react";
import { Checkbox } from "@/components/ui/checkbox";
import { RangeInput } from "@/components/ui/range-input";
import { CustomSelect } from "@/components/ui/custom-select";
import type { Dictionary } from "@/lib/i18n/dictionaries";
import {
  DEFAULT_QA_SETTINGS,
  DECORATIVE_PRESET_SETTINGS,
  GRADIENT_BACKGROUNDS,
  SOLID_BACKGROUNDS,
  type ShadowPreset,
  type StudioSettings,
} from "../lib/types";
import styles from "../screenshot-studio.module.css";

type StudioCopy = Dictionary["screenshotStudio"];

type Props = {
  copy: StudioCopy;
  settings: StudioSettings;
  onChange: (next: StudioSettings) => void;
};

export function StudioControls({ copy, settings, onChange }: Props) {
  const paddingId = useId();
  const radiusId = useId();
  const frameTitleId = useId();
  const frameToggleId = useId();

  const isQaClean =
    !settings.browserFrame &&
    settings.background.kind === "solid" &&
    settings.padding <= 24;

  return (
    <aside className={styles.controlsPanel} aria-label={copy.settingsHeading}>
      <h2>{copy.settingsHeading}</h2>

      <div className={styles.presetRow} role="group" aria-label={copy.settingsHeading}>
        <button
          type="button"
          className={styles.presetBtn}
          aria-pressed={isQaClean}
          onClick={() => onChange({ ...DEFAULT_QA_SETTINGS })}
        >
          {copy.presetQa}
        </button>
        <button
          type="button"
          className={styles.presetBtn}
          aria-pressed={!isQaClean}
          onClick={() => onChange({ ...DECORATIVE_PRESET_SETTINGS })}
        >
          {copy.presetDecorative}
        </button>
      </div>

      <div className={styles.controlGroup}>
        <div className={styles.controlHeader}>
          <label htmlFor={paddingId}>{copy.paddingLabel}</label>
          <span className={styles.controlValue}>{settings.padding} px</span>
        </div>
        <RangeInput
          id={paddingId}
          min={0}
          max={96}
          step={4}
          value={settings.padding}
          onChange={(e) => onChange({ ...settings, padding: Number(e.target.value) })}
          className={styles.rangeInput}
        />
      </div>

      <div className={styles.controlGroup}>
        <div className={styles.controlHeader}>
          <label htmlFor={radiusId}>{copy.radiusLabel}</label>
          <span className={styles.controlValue}>{settings.borderRadius} px</span>
        </div>
        <RangeInput
          id={radiusId}
          min={0}
          max={32}
          step={2}
          value={settings.borderRadius}
          onChange={(e) =>
            onChange({ ...settings, borderRadius: Number(e.target.value) })
          }
          className={styles.rangeInput}
        />
      </div>

      <div className={styles.controlGroup}>
        <span className={styles.controlHeader}>{copy.shadowLabel}</span>
        <CustomSelect
          label={copy.shadowLabel}
          value={settings.shadow}
          onChange={(val) => onChange({ ...settings, shadow: val as ShadowPreset })}
          options={[
            { value: "none", label: copy.shadowNone },
            { value: "subtle", label: copy.shadowSubtle },
            { value: "medium", label: copy.shadowMedium },
            { value: "deep", label: copy.shadowDeep },
          ]}
        />
      </div>

      <div className={styles.controlGroup}>
        <span className={styles.controlHeader}>{copy.backgroundLabel}</span>
        <div className={styles.bgGrid}>
          {SOLID_BACKGROUNDS.map((bg) => {
            const active =
              settings.background.kind === "solid" &&
              settings.background.value.toLowerCase() === bg.value.toLowerCase();
            return (
              <button
                key={bg.id}
                type="button"
                className={styles.bgSwatch}
                style={{ background: bg.value }}
                aria-label={bg.label}
                aria-pressed={active}
                onClick={() =>
                  onChange({ ...settings, background: { kind: "solid", value: bg.value } })
                }
              />
            );
          })}
          <button
            type="button"
            className={`${styles.bgSwatch} ${styles.bgTransparentBtn}`}
            aria-label={copy.bgTransparent}
            title={copy.bgTransparent}
            aria-pressed={settings.background.kind === "transparent"}
            onClick={() => onChange({ ...settings, background: { kind: "transparent" } })}
          />
          {GRADIENT_BACKGROUNDS.map((grad) => {
            const active =
              settings.background.kind === "gradient" &&
              settings.background.from === grad.from &&
              settings.background.to === grad.to;
            return (
              <button
                key={grad.id}
                type="button"
                className={styles.bgSwatch}
                style={{
                  background: `linear-gradient(${grad.angle}deg, ${grad.from}, ${grad.to})`,
                }}
                aria-label={grad.label}
                aria-pressed={active}
                onClick={() =>
                  onChange({
                    ...settings,
                    background: {
                      kind: "gradient",
                      from: grad.from,
                      to: grad.to,
                      angle: grad.angle,
                    },
                  })
                }
              />
            );
          })}
          <input
            type="color"
            aria-label={copy.bgCustom}
            title={copy.bgCustom}
            className={styles.customColorInput}
            value={
              settings.background.kind === "solid" ? settings.background.value : BRAND_COLORS.lilac
            }
            onChange={(e) =>
              onChange({
                ...settings,
                background: { kind: "solid", value: e.target.value },
              })
            }
          />
        </div>
      </div>

      <div className={styles.controlGroup}>
        <label htmlFor={frameToggleId} className={styles.checkboxRow}>
          <Checkbox
            id={frameToggleId}
            checked={settings.browserFrame}
            onChange={(e) => onChange({ ...settings, browserFrame: e.target.checked })}
          />
          <span>{copy.browserFrameLabel}</span>
        </label>

        {settings.browserFrame && (
          <>
            <CustomSelect
              label={copy.frameThemeLabel}
              value={settings.frameTheme}
              onChange={(val) =>
                onChange({ ...settings, frameTheme: val as "light" | "dark" })
              }
              options={[
                { value: "light", label: copy.frameLight },
                { value: "dark", label: copy.frameDark },
              ]}
            />
            <div className={styles.controlGroup}>
              <label htmlFor={frameTitleId} className={styles.controlHeader}>
                {copy.frameTitleLabel}
              </label>
              <input
                id={frameTitleId}
                type="text"
                className={styles.textInput}
                value={settings.frameTitle}
                placeholder={copy.frameTitlePlaceholder}
                onChange={(e) => onChange({ ...settings, frameTitle: e.target.value })}
              />
            </div>
          </>
        )}
      </div>

      <p className={styles.infoNote}>{copy.censorNote}</p>
    </aside>
  );
}
