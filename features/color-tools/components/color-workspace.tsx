"use client";

import { BRAND_COLORS } from "../../../lib/brand-colors.ts";
import { trackToolUsed } from "@/lib/browser/analytics";
import { useI18n } from "@/lib/i18n/context";
import { useState } from "react";
import { Palette, Copy, Check, ArrowLeftRight } from "lucide-react";
import { ToolHeader } from "@/components/cummon/tool-header";
import { ActionButton } from "@/components/ui/action-button";
import { Snackbar } from "@/components/ui/snackbar";
import { useSnackbar } from "@/hooks/use-snackbar";
import { parseColor, colorFormats, contrastRatio } from "../lib/color";
import styles from "@/styles/shared/toolkit.module.css";
import local from "../styles.module.css";
function inspect(value: string, invalidColor: string, showDetails: boolean) {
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
export function ColorWorkspace() {
  const { locale, t } = useI18n();
  const copy = t.colorTools;
  const inspectColor = (value: string) => inspect(value, copy.invalid, locale === "en");
  const [value, setValue] = useState(BRAND_COLORS.ink);
  const [foreground, setForeground] = useState(BRAND_COLORS.ink);
  const [background, setBackground] = useState(BRAND_COLORS.lime);
  const { snackbar, showSnackbar, dismissSnackbar } = useSnackbar();
  const [copied, setCopied] = useState("");
  const color = inspectColor(value),
    fg = inspectColor(foreground),
    bg = inspectColor(background);
  const ratio = fg.rgb && bg.rgb ? contrastRatio(fg.rgb, bg.rgb) : null;
  async function copyValue(text: string) {
    try {
      await navigator.clipboard.writeText(text);
      trackToolUsed("color-tools");
      setCopied(text);
      showSnackbar(copy.copied.replace("{value}", () => text));
    } catch {
      showSnackbar(copy.copyFailed, "error");
    }
  }
  return (
    <div className={`workspace-page page-width ${styles.toolkit}`}>
      <ToolHeader
        toolSlug="color-tools"
        title="Color Tools"
        icon={<Palette size={24} />}
      />
      <div className={`${styles.layout} ${local.layout}`}>
        <section className={`${styles.panel} ${local.panel}`} aria-label={copy.converter}>
          <div className={local.heading}>
            <h2>{copy.convert}</h2>
          </div>
          <div className={styles.colorInput}>
            <label className={styles.field}>
              {copy.formats}
              <input
                value={value}
                maxLength={100}
                spellCheck={false}
                onChange={(event) => {
                  setValue(event.target.value);
                  if (inspectColor(event.target.value)) trackToolUsed("color-tools");
                  setCopied("");
                  dismissSnackbar();
                }}
                aria-invalid={!!color.error}
              />
            </label>
            <input
              type="color"
              aria-label={copy.pick}
              value={color.formats?.hex ?? BRAND_COLORS.ink}
              onChange={(event) => setValue(event.target.value)}
            />
          </div>
          {color.formats ? (
            <>
              <div
                className={local.swatch}
                style={{ backgroundColor: color.formats.hex }}
                aria-label={copy.preview.replace("{value}", color.formats.hex)}
              />
              <div className={local.formats}>
                {Object.entries(color.formats).map(([label, text]) => (
                  <div className={`${styles.codeRow} ${local.formatRow}`} key={label}>
                    <div>
                      <small>{label.toUpperCase()}</small>
                      <code>{text}</code>
                    </div>
                    <ActionButton
                      variant="ghost"
                      size="sm"
                      iconOnly
                      success={copied === text && !!snackbar}
                      title={
                        copied === text && snackbar
                          ? copy.formatCopied.replace("{format}", label.toUpperCase())
                          : copy.copyFormat.replace("{format}", label.toUpperCase())
                      }
                      onClick={() => copyValue(text)}
                    >
                      {copied === text && snackbar ? (
                        <Check size={15} aria-hidden="true" />
                      ) : (
                        <Copy size={15} aria-hidden="true" />
                      )}
                    </ActionButton>
                  </div>
                ))}
              </div>
              <div className={local.transfer}>
                <p className={styles.hint}>{copy.tryContrast}</p>
                <div className={styles.row}>
                  <ActionButton onClick={() => setForeground(color.formats!.hex)}>
                    {copy.useText}
                  </ActionButton>
                  <ActionButton onClick={() => setBackground(color.formats!.hex)}>
                    {copy.useBackground}
                  </ActionButton>
                </div>
              </div>
            </>
          ) : (
            <p className={`${styles.hint} ${styles.error}`} role="alert">
              {color.error}
            </p>
          )}
          <p className={`${styles.hint} ${local.footer}`}>{copy.supported}</p>
        </section>
        <section className={`${styles.panel} ${local.panel}`} aria-label={copy.checker}>
          <div className={local.heading}>
            <h2>{copy.check}</h2>
          </div>
          <div className={local.contrastInputs}>
            {(
              [
                [copy.textColor, foreground, setForeground, fg],
                [copy.backgroundColor, background, setBackground, bg],
              ] as const
            ).map(([label, text, update, info]) => (
              <div className={styles.colorInput} key={label}>
                <label className={styles.field}>
                  {label}
                  <input
                    value={text}
                    maxLength={100}
                    onChange={(event) => update(event.target.value)}
                    aria-invalid={!!info.error}
                    spellCheck={false}
                  />
                </label>
                <input
                  type="color"
                  aria-label={copy.pickNamed.replace(
                    "{label}",
                    label.toLocaleLowerCase(locale)
                  )}
                  value={info.formats?.hex ?? BRAND_COLORS.surface}
                  onChange={(event) => update(event.target.value)}
                />
              </div>
            ))}
          </div>
          <div className={local.swapRow}>
            <ActionButton
              size="sm"
              onClick={() => {
                setForeground(background);
                setBackground(foreground);
              }}
            >
              <ArrowLeftRight size={14} />
              {copy.swap}
            </ActionButton>
          </div>
          {ratio !== null ? (
            <>
              <div
                className={styles.contrastPreview}
                style={{ color: fg.formats!.hex, backgroundColor: bg.formats!.hex }}
              >
                <strong>{copy.exampleHeading}</strong>
                <p>{copy.example}</p>
              </div>
              <div>
                <strong className={styles.ratio}>
                  {ratio.toLocaleString(locale === "id" ? "id-ID" : "en-US", {
                    minimumFractionDigits: 2,
                    maximumFractionDigits: 2,
                  })}
                  :1
                </strong>
                <p className={styles.hint}>{copy.ratio}</p>
              </div>
              <div className={styles.checkGrid}>
                {[
                  [copy.aaNormal, 4.5],
                  [copy.aaaNormal, 7],
                  [copy.aaLarge, 3],
                  [copy.aaaLarge, 4.5],
                ].map(([label, threshold]) => (
                  <div className={styles.check} key={label}>
                    <span>{label}</span>
                    <strong
                      className={ratio >= Number(threshold) ? styles.pass : styles.fail}
                    >
                      {ratio >= Number(threshold) ? copy.pass : copy.fail}
                    </strong>
                  </div>
                ))}
              </div>
            </>
          ) : (
            <p className={`${styles.hint} ${styles.error}`} role="alert">
              {fg.error || bg.error}
            </p>
          )}
          <p className={`${styles.hint} ${local.footer}`}>{copy.largeText}</p>
        </section>
      </div>
      <Snackbar snackbar={snackbar} onDismiss={dismissSnackbar} />
    </div>
  );
}
