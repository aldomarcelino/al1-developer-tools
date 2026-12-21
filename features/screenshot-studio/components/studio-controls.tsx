"use client";

import { ColorPicker } from "@/components/ui/color-picker";
import { BRAND_COLORS } from "../../../lib/brand-colors.ts";
import { useId } from "react";
import { Alert } from "@/components/ui/alert";
import { Checkbox } from "@/components/ui/checkbox";
import { CustomSelect } from "@/components/ui/custom-select";
import { RangeInput } from "@/components/ui/range-input";
import { SegmentedTabs } from "@/components/ui/segmented-tabs";
import { TextField } from "@/components/ui/text-field";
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
    <aside className={styles.controlsSidebar} aria-label={copy.settingsHeading}>
      <div className={styles.sidebarHeader}>
        <h2 className={styles.sidebarTitle}>{copy.settingsHeading}</h2>
      </div>

      <div className={styles.controlsBody}>
        <SegmentedTabs
          size="sm"
          value={isQaClean ? "qa" : "decorative"}
          ariaLabel={copy.settingsHeading}
          onChange={(val) =>
            onChange(
              val === "qa"
                ? { ...DEFAULT_QA_SETTINGS }
                : { ...DECORATIVE_PRESET_SETTINGS }
            )
          }
          options={[
            { value: "qa", label: copy.presetQa },
            { value: "decorative", label: copy.presetDecorative },
          ]}
        />

        <div className={styles.controlSection}>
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

          <CustomSelect
            variant="basic"
            layout="stacked"
            className={styles.fullSelect}
            label={copy.shadowLabel}
            ariaLabel={copy.shadowLabel}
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

        <div className={styles.controlSection}>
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
                    onChange({
                      ...settings,
                      background: { kind: "solid", value: bg.value },
                    })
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
              onClick={() =>
                onChange({ ...settings, background: { kind: "transparent" } })
              }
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
            <ColorPicker
              aria-label={copy.bgCustom}
              title={copy.bgCustom}
              className={styles.customColorInput}
              value={
                settings.background.kind === "solid"
                  ? settings.background.value
                  : BRAND_COLORS.lilac
              }
              onChange={(hex) =>
                onChange({
                  ...settings,
                  background: { kind: "solid", value: hex },
                })
              }
            />
          </div>
        </div>

        <div className={styles.controlSection}>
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
                variant="basic"
                layout="stacked"
                className={styles.fullSelect}
                label={copy.frameThemeLabel}
                ariaLabel={copy.frameThemeLabel}
                value={settings.frameTheme}
                onChange={(val) =>
                  onChange({ ...settings, frameTheme: val as "light" | "dark" })
                }
                options={[
                  { value: "light", label: copy.frameLight },
                  { value: "dark", label: copy.frameDark },
                ]}
              />
              <TextField
                id={frameTitleId}
                variant="basic"
                label={copy.frameTitleLabel}
                value={settings.frameTitle}
                placeholder={copy.frameTitlePlaceholder}
                onChange={(e) => onChange({ ...settings, frameTitle: e.target.value })}
              />
            </>
          )}
        </div>

        <Alert variant="info">{copy.censorNote}</Alert>
      </div>
    </aside>
  );
}
