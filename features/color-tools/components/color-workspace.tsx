"use client";

import { useState } from "react";
import {
  ArrowLeftRight,
  Check,
  CircleCheck,
  CircleX,
  Copy,
  Palette,
  RotateCcw,
  Shuffle,
} from "lucide-react";
import { BRAND_COLORS } from "@/lib/brand-colors";
import { trackToolUsed } from "@/lib/browser/analytics";
import { useI18n } from "@/lib/i18n/context";
import { useSnackbar } from "@/hooks/use-snackbar";
import { ToolHeader } from "@/components/cummon/tool-header";
import { ActionButton } from "@/components/ui/action-button";
import { Alert, type AlertVariant } from "@/components/ui/alert";
import { SegmentedTabs } from "@/components/ui/segmented-tabs";
import { Snackbar } from "@/components/ui/snackbar";
import { TextField } from "@/components/ui/text-field";
import {
  colorFormats,
  contrastRatio,
  getColorHarmonies,
  getTintsAndShades,
  parseColor,
  rgbToHex,
  type Rgb,
} from "../lib/color";
import shared from "@/styles/shared/toolkit.module.css";
import s from "../styles.module.css";

const PRESETS = [
  BRAND_COLORS.ink,
  BRAND_COLORS.orange,
  BRAND_COLORS.lime,
  BRAND_COLORS.lilac,
  BRAND_COLORS.green,
] as const;

function inspectColorValue(value: string, invalidColor: string, showDetails: boolean) {
  try {
    const rgb = parseColor(value);
    return { rgb, formats: colorFormats(rgb), error: "" };
  } catch (error) {
    return {
      rgb: null,
      formats: null,
      error: showDetails && error instanceof Error ? error.message : invalidColor,
    };
  }
}

function readableOn(rgb: Rgb): string {
  const inkRgb = parseColor(BRAND_COLORS.ink);
  const surfaceRgb = parseColor(BRAND_COLORS.surface);
  return contrastRatio(rgb, inkRgb) >= contrastRatio(rgb, surfaceRgb)
    ? BRAND_COLORS.ink
    : BRAND_COLORS.surface;
}

export function ColorWorkspace({
  initialValue,
  initialForeground,
  initialBackground,
}: {
  initialValue?: string;
  initialForeground?: string;
  initialBackground?: string;
}) {
  const { locale, t } = useI18n();
  const copy = t.colorTools;
  const [value, setValue] = useState<string>(
    initialValue && inspectColorValue(initialValue, "", false).rgb
      ? initialValue
      : BRAND_COLORS.ink
  );
  const [foreground, setForeground] = useState<string>(
    initialForeground && inspectColorValue(initialForeground, "", false).rgb
      ? initialForeground
      : BRAND_COLORS.ink
  );
  const [background, setBackground] = useState<string>(
    initialBackground && inspectColorValue(initialBackground, "", false).rgb
      ? initialBackground
      : BRAND_COLORS.lime
  );
  const [paletteMode, setPaletteMode] = useState<"shades" | "harmonies">("shades");
  const [copied, setCopied] = useState("");
  const { snackbar, showSnackbar, dismissSnackbar } = useSnackbar();

  const inspect = (raw: string) => inspectColorValue(raw, copy.invalid, locale === "en");
  const color = inspect(value);
  const fg = inspect(foreground);
  const bg = inspect(background);
  const ratio = fg.rgb && bg.rgb ? contrastRatio(fg.rgb, bg.rgb) : null;

  const formattedRatio =
    ratio !== null
      ? ratio.toLocaleString(locale === "id" ? "id-ID" : "en-US", {
          minimumFractionDigits: 2,
          maximumFractionDigits: 2,
        })
      : null;

  const swatches = color.rgb
    ? paletteMode === "shades"
      ? getTintsAndShades(color.rgb)
      : getColorHarmonies(color.rgb)
    : [];

  async function copyValue(text: string) {
    try {
      await navigator.clipboard.writeText(text);
      trackToolUsed("color-tools");
      setCopied(text);
      showSnackbar(
        copy.copied.replace("{value}", () => text),
        "success"
      );
    } catch {
      showSnackbar(copy.copyFailed, "error");
    }
  }

  function handleRandom() {
    const randomRgb: Rgb = {
      r: Math.floor(Math.random() * 256),
      g: Math.floor(Math.random() * 256),
      b: Math.floor(Math.random() * 256),
    };
    setValue(rgbToHex(randomRgb));
    setCopied("");
    trackToolUsed("color-tools");
  }

  function handleReset() {
    setValue(BRAND_COLORS.ink);
    setForeground(BRAND_COLORS.ink);
    setBackground(BRAND_COLORS.lime);
    setCopied("");
    showSnackbar(copy.resetDone, "info");
  }

  let statusVariant: AlertVariant = "info";
  let statusMessage = "";
  if (fg.error || bg.error) {
    statusVariant = "error";
    statusMessage = fg.error || bg.error;
  } else if (ratio !== null && formattedRatio !== null) {
    if (ratio >= 7) {
      statusVariant = "success";
      statusMessage = copy.statusAaa.replace("{ratio}", formattedRatio);
    } else if (ratio >= 4.5) {
      statusVariant = "success";
      statusMessage = copy.statusAa.replace("{ratio}", formattedRatio);
    } else if (ratio >= 3) {
      statusVariant = "warning";
      statusMessage = copy.statusLargeOnly.replace("{ratio}", formattedRatio);
    } else {
      statusVariant = "error";
      statusMessage = copy.statusFail.replace("{ratio}", formattedRatio);
    }
  }

  return (
    <div className={`workspace-page page-width ${shared.toolkit} ${s.shell}`}>
      <ToolHeader
        toolSlug="color-tools"
        title={copy.toolTitle}
        icon={<Palette size={22} />}
      />
      <div className={`workspace-toolbar ${s.toolbar}`}>
        <div className={`toolbar-group ${s.presetGroup}`}>
          <span className={s.presetLabel}>{copy.presets}</span>
          {PRESETS.map((preset) => {
            const isActive = color.formats?.hex.toUpperCase() === preset.toUpperCase();
            return (
              <button
                key={preset}
                type="button"
                className={[s.presetDot, isActive && s.presetDotActive]
                  .filter(Boolean)
                  .join(" ")}
                style={{ backgroundColor: preset }}
                aria-label={copy.applySwatch.replace("{value}", preset)}
                title={preset}
                onClick={() => {
                  setValue(preset);
                  setCopied("");
                  trackToolUsed("color-tools");
                }}
              />
            );
          })}
        </div>

        <div className="toolbar-group">
          <ActionButton size="sm" onClick={handleRandom}>
            <Shuffle size={14} aria-hidden="true" />
            {copy.random}
          </ActionButton>
          <ActionButton size="sm" variant="ghost" onClick={handleReset}>
            <RotateCcw size={14} aria-hidden="true" />
            {copy.reset}
          </ActionButton>
        </div>
      </div>

      <div className={s.grid2}>
        <section className={s.panel} aria-label={copy.converter}>
          <div className={s.panelHeader}>
            <span className={s.sectionPill}>{copy.convert}</span>
          </div>

          <div className={s.inputRow}>
            <TextField
              variant="basic"
              mono
              label={copy.formats}
              placeholder={copy.formatPlaceholder}
              fieldClassName={s.inputField}
              value={value}
              maxLength={100}
              spellCheck={false}
              error={color.error || undefined}
              onChange={(event) => {
                setValue(event.target.value);
                if (inspect(event.target.value).rgb) trackToolUsed("color-tools");
                setCopied("");
                dismissSnackbar();
              }}
            />
            <div className={s.colorPickerWrap}>
              <input
                type="color"
                className={s.colorPicker}
                aria-label={copy.pick}
                value={color.formats?.hex ?? BRAND_COLORS.ink}
                onChange={(event) => {
                  setValue(event.target.value.toUpperCase());
                  setCopied("");
                  trackToolUsed("color-tools");
                }}
              />
            </div>
          </div>

          {color.formats && color.rgb ? (
            <>
              <div
                className={s.swatch}
                style={{
                  backgroundColor: color.formats.hex,
                  color: readableOn(color.rgb),
                }}
                aria-label={copy.preview.replace("{value}", color.formats.hex)}
              >
                <span className={s.swatchHex}>{color.formats.hex}</span>
                <span className={s.swatchMeta}>{color.formats.hsl}</span>
              </div>

              <div className={s.formats}>
                {Object.entries(color.formats).map(([label, text]) => {
                  const isCopied = copied === text && !!snackbar;
                  return (
                    <div className={s.formatCard} key={label}>
                      <div className={s.formatInfo}>
                        <span className={s.formatLabel}>{label.toUpperCase()}</span>
                        <code className={s.formatValue}>{text}</code>
                      </div>
                      <ActionButton
                        variant="ghost"
                        size="sm"
                        iconOnly
                        success={isCopied}
                        title={
                          isCopied
                            ? copy.formatCopied.replace("{format}", label.toUpperCase())
                            : copy.copyFormat.replace("{format}", label.toUpperCase())
                        }
                        onClick={() => copyValue(text)}
                      >
                        {isCopied ? (
                          <Check size={15} aria-hidden="true" />
                        ) : (
                          <Copy size={15} aria-hidden="true" />
                        )}
                      </ActionButton>
                    </div>
                  );
                })}
              </div>

              <div className={s.paletteSection}>
                <div className={s.paletteHeader}>
                  <SegmentedTabs
                    size="sm"
                    ariaLabel={copy.paletteMode}
                    value={paletteMode}
                    onChange={setPaletteMode}
                    options={[
                      { value: "shades", label: copy.shadesTab },
                      { value: "harmonies", label: copy.harmoniesTab },
                    ]}
                  />
                </div>
                <div className={s.swatchStrip}>
                  {swatches.map((hex, index) => {
                    const swatchRgb = parseColor(hex);
                    return (
                      <button
                        key={`${hex}-${index}`}
                        type="button"
                        className={s.miniSwatch}
                        style={{
                          backgroundColor: hex,
                          color: readableOn(swatchRgb),
                        }}
                        aria-label={copy.applySwatch.replace("{value}", hex)}
                        title={hex}
                        onClick={() => {
                          setValue(hex);
                          setCopied("");
                          trackToolUsed("color-tools");
                        }}
                      >
                        <span className={s.miniSwatchHex}>{hex}</span>
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className={s.panelFooter}>
                <div className={s.panelActions}>
                  <ActionButton
                    size="sm"
                    onClick={() => setForeground(color.formats!.hex)}
                  >
                    {copy.useText}
                  </ActionButton>
                  <ActionButton
                    size="sm"
                    onClick={() => setBackground(color.formats!.hex)}
                  >
                    {copy.useBackground}
                  </ActionButton>
                </div>
                <p className={s.footnote}>{copy.supported}</p>
              </div>
            </>
          ) : (
            <div className={s.panelFooter}>
              <p className={s.footnote}>{copy.supported}</p>
            </div>
          )}
        </section>

        <section
          id="contrast-checker"
          className={`${s.panel} ${s.checker}`}
          aria-label={copy.checker}
        >
          <div className={s.panelHeader}>
            <span className={`${s.sectionPill} ${s.sectionPillLilac}`}>{copy.check}</span>
            <ActionButton
              size="sm"
              onClick={() => {
                setForeground(background);
                setBackground(foreground);
                trackToolUsed("color-tools");
              }}
            >
              <ArrowLeftRight size={14} aria-hidden="true" />
              {copy.swap}
            </ActionButton>
          </div>

          <div className={s.contrastInputs}>
            {(
              [
                [copy.textColor, foreground, setForeground, fg],
                [copy.backgroundColor, background, setBackground, bg],
              ] as const
            ).map(([label, text, update, info]) => (
              <div className={s.inputRow} key={label}>
                <TextField
                  variant="basic"
                  mono
                  label={label}
                  fieldClassName={s.inputField}
                  value={text}
                  maxLength={100}
                  spellCheck={false}
                  error={info.error || undefined}
                  onChange={(event) => {
                    update(event.target.value);
                    trackToolUsed("color-tools");
                  }}
                />
                <div className={s.colorPickerWrap}>
                  <input
                    type="color"
                    className={s.colorPicker}
                    aria-label={copy.pickNamed.replace(
                      "{label}",
                      label.toLocaleLowerCase(locale)
                    )}
                    value={info.formats?.hex ?? BRAND_COLORS.surface}
                    onChange={(event) => {
                      update(event.target.value.toUpperCase());
                      trackToolUsed("color-tools");
                    }}
                  />
                </div>
              </div>
            ))}
          </div>

          {statusMessage && <Alert variant={statusVariant}>{statusMessage}</Alert>}

          {ratio !== null && formattedRatio !== null && (
            <>
              <div
                className={s.contrastPreview}
                style={{ color: fg.formats!.hex, backgroundColor: bg.formats!.hex }}
              >
                <strong>{copy.exampleHeading}</strong>
                <p>{copy.example}</p>
              </div>

              <div className={s.ratioRow}>
                <strong className={s.ratioValue}>{formattedRatio}:1</strong>
                <p className={s.ratioHint}>{copy.ratio}</p>
              </div>

              <div className={s.checkGrid}>
                {[
                  [copy.aaNormal, 4.5],
                  [copy.aaaNormal, 7],
                  [copy.aaLarge, 3],
                  [copy.aaaLarge, 4.5],
                ].map(([label, threshold]) => {
                  const passed = ratio >= Number(threshold);
                  return (
                    <div className={s.checkCard} key={label}>
                      <span>{label}</span>
                      <span className={`${s.checkBadge} ${passed ? s.pass : s.fail}`}>
                        {passed ? (
                          <CircleCheck size={14} aria-hidden="true" />
                        ) : (
                          <CircleX size={14} aria-hidden="true" />
                        )}
                        {passed ? copy.pass : copy.fail}
                      </span>
                    </div>
                  );
                })}
              </div>
            </>
          )}

          <div className={s.panelFooter}>
            <p className={s.footnote}>{copy.largeText}</p>
          </div>
        </section>
      </div>

      {color.error && (
        <Alert variant="error" className={s.statusAlert}>
          {color.error}
        </Alert>
      )}

      <Snackbar snackbar={snackbar} onDismiss={dismissSnackbar} />
    </div>
  );
}
