"use client";

import { BRAND_COLORS } from "../../../lib/brand-colors.ts";
import { useState } from "react";
import { ArrowLeftRight, Eye, ShieldCheck } from "lucide-react";
import { CustomSelect } from "@/components/ui/custom-select";
import { SegmentedTabs } from "@/components/ui/segmented-tabs";
import { useI18n } from "@/lib/i18n/context";
import {
  evaluateWcagContrast,
  getReadableTextColor,
  parseHexColor,
} from "../lib/color-math";
import type { ExtractedSwatch } from "../lib/palette-extractor";
import local from "../styles.module.css";

type PreviewMode = "geometric" | "ui" | "typography" | "gradient";

interface PalettePreviewContrastProps {
  swatches: ExtractedSwatch[];
}

export function PalettePreviewContrast({ swatches }: PalettePreviewContrastProps) {
  const { t } = useI18n();
  const copy = t.imageColorPicker;

  const [previewMode, setPreviewMode] = useState<PreviewMode>("geometric");
  const [roleIndices, setRoleIndices] = useState({
    background: 0,
    foreground: 1,
    primary: 2,
    secondary: 3,
    accent: 4,
  });

  const [fgIndex, setFgIndex] = useState(1);
  const [bgIndex, setBgIndex] = useState(0);

  const colorOptions = swatches.map((swatch, index) => ({
    value: String(index),
    label: `#${index + 1} ${swatch.hex}`,
  }));

  const safeColor = (idx: number) => {
    if (swatches.length === 0)
      return { hex: BRAND_COLORS.ink, rgb: { r: 25, g: 26, b: 21, a: 1 } };
    const item = swatches[idx % swatches.length];
    return item;
  };

  const bg = safeColor(roleIndices.background);
  const fg = safeColor(roleIndices.foreground);
  const primary = safeColor(roleIndices.primary);
  const secondary = safeColor(roleIndices.secondary);
  const accent = safeColor(roleIndices.accent);

  const wcagFg = safeColor(fgIndex);
  const wcagBg = safeColor(bgIndex);
  const wcag = evaluateWcagContrast(wcagFg.rgb, wcagBg.rgb);

  const renderPreview = () => {
    if (previewMode === "geometric") {
      return (
        <div
          className={local.previewStage}
          style={{
            backgroundColor: bg.hex,
            color: fg.hex,
            position: "relative",
            overflow: "hidden",
            alignContent: "center",
          }}
        >
          <div
            style={{
              display: "flex",
              alignItems: "center",
              justifyContent: "space-between",
              gap: "16px",
              flexWrap: "wrap",
            }}
          >
            <div style={{ display: "grid", gap: "8px", maxWidth: "240px" }}>
              <span
                style={{
                  display: "inline-block",
                  width: "fit-content",
                  padding: "3px 10px",
                  borderRadius: "999px",
                  backgroundColor: accent.hex,
                  color: getReadableTextColor(accent.rgb),
                  fontSize: "11px",
                  fontWeight: 700,
                }}
              >
                {copy.roleAccent}
              </span>
              <strong style={{ fontSize: "20px", letterSpacing: "-0.4px" }}>
                {copy.previewHeadline}
              </strong>
              <span style={{ fontSize: "13px", opacity: 0.85 }}>
                {copy.previewSubhead}
              </span>
            </div>
            <div style={{ display: "flex", alignItems: "center", gap: "10px" }}>
              <div
                style={{
                  width: "54px",
                  height: "54px",
                  borderRadius: "14px",
                  backgroundColor: primary.hex,
                }}
              />
              <div
                style={{
                  width: "54px",
                  height: "54px",
                  borderRadius: "999px",
                  backgroundColor: secondary.hex,
                }}
              />
              <div
                style={{
                  width: "44px",
                  height: "44px",
                  transform: "rotate(45deg)",
                  borderRadius: "8px",
                  backgroundColor: accent.hex,
                }}
              />
            </div>
          </div>
        </div>
      );
    }

    if (previewMode === "ui") {
      const primaryText = getReadableTextColor(primary.rgb);
      const secondaryText = getReadableTextColor(secondary.rgb);
      return (
        <div
          className={local.previewStage}
          style={{ backgroundColor: bg.hex, color: fg.hex }}
        >
          <div
            style={{
              display: "flex",
              alignItems: "center",
              justifyContent: "space-between",
            }}
          >
            <strong style={{ fontSize: "14px" }}>{copy.previewUiBrand}</strong>
            <div style={{ display: "flex", gap: "6px" }}>
              <span
                style={{
                  width: "8px",
                  height: "8px",
                  borderRadius: "999px",
                  backgroundColor: primary.hex,
                }}
              />
              <span
                style={{
                  width: "8px",
                  height: "8px",
                  borderRadius: "999px",
                  backgroundColor: secondary.hex,
                }}
              />
              <span
                style={{
                  width: "8px",
                  height: "8px",
                  borderRadius: "999px",
                  backgroundColor: accent.hex,
                }}
              />
            </div>
          </div>
          <div style={{ display: "grid", gap: "6px" }}>
            <div style={{ fontSize: "18px", fontWeight: 800 }}>
              {copy.previewHeadline}
            </div>
            <div style={{ fontSize: "13px", opacity: 0.82 }}>{copy.previewSubhead}</div>
          </div>
          <div style={{ display: "flex", gap: "10px", flexWrap: "wrap" }}>
            <span
              style={{
                padding: "8px 16px",
                borderRadius: "999px",
                backgroundColor: primary.hex,
                color: primaryText,
                fontSize: "12px",
                fontWeight: 700,
              }}
            >
              {copy.rolePrimary}
            </span>
            <span
              style={{
                padding: "8px 16px",
                borderRadius: "999px",
                backgroundColor: secondary.hex,
                color: secondaryText,
                fontSize: "12px",
                fontWeight: 700,
              }}
            >
              {copy.roleSecondary}
            </span>
          </div>
        </div>
      );
    }

    if (previewMode === "typography") {
      return (
        <div
          className={local.previewStage}
          style={{ backgroundColor: bg.hex, color: fg.hex }}
        >
          <div
            style={{
              fontSize: "26px",
              fontWeight: 800,
              letterSpacing: "-0.6px",
              lineHeight: 1.15,
            }}
          >
            Aa Bb Cc 123
          </div>
          <p style={{ margin: 0, fontSize: "14px", lineHeight: 1.55 }}>
            {copy.previewTypographySample}
          </p>
          <div
            style={{ display: "flex", gap: "12px", fontSize: "12px", fontWeight: 700 }}
          >
            <span style={{ color: primary.hex }}>{primary.hex}</span>
            <span style={{ color: secondary.hex }}>{secondary.hex}</span>
            <span style={{ color: accent.hex }}>{accent.hex}</span>
          </div>
        </div>
      );
    }

    const stops =
      swatches.length >= 2
        ? swatches.map((s) => s.hex).join(", ")
        : `${bg.hex}, ${primary.hex}`;
    return (
      <div
        className={local.previewStage}
        style={{
          background: `linear-gradient(135deg, ${stops})`,
          color: getReadableTextColor(parseHexColor(bg.hex) ?? bg.rgb),
          alignContent: "end",
        }}
      >
        <div
          style={{
            padding: "10px 14px",
            borderRadius: "12px",
            backgroundColor: "rgba(25, 26, 21, 0.72)",
            color: BRAND_COLORS.surface,
            fontFamily: "var(--font-code)",
            fontSize: "11px",
          }}
        >
          linear-gradient(135deg, {stops})
        </div>
      </div>
    );
  };

  return (
    <div className={local.bottomGrid}>
      {/* Palette Preview Card */}
      <section className={local.card} aria-label={copy.palettePreview}>
        <div className={local.cardHeader}>
          <h2 className={local.cardTitle}>
            <Eye size={17} />
            {copy.palettePreview}
          </h2>
          <SegmentedTabs
            value={previewMode}
            onChange={(val) => setPreviewMode(val as PreviewMode)}
            options={[
              { value: "geometric", label: copy.previewGeometric },
              { value: "ui", label: copy.previewUi },
              { value: "typography", label: copy.previewTypography },
              { value: "gradient", label: copy.previewGradient },
            ]}
          />
        </div>

        {renderPreview()}

        <div className={local.roleSelectors}>
          {(
            [
              ["background", copy.roleBackground],
              ["foreground", copy.roleForeground],
              ["primary", copy.rolePrimary],
              ["secondary", copy.roleSecondary],
              ["accent", copy.roleAccent],
            ] as const
          ).map(([key, label]) => (
            <CustomSelect
              key={key}
              label={label}
              layout="stacked"
              variant="compact"
              value={String(roleIndices[key] % Math.max(1, swatches.length))}
              onChange={(value) =>
                setRoleIndices((prev) => ({ ...prev, [key]: Number(value) }))
              }
              options={colorOptions}
            />
          ))}
        </div>
      </section>

      {/* Accessibility & Contrast Checker Card */}
      <section className={local.card} aria-label={copy.contrastChecker}>
        <div className={local.cardHeader}>
          <h2 className={local.cardTitle}>
            <ShieldCheck size={17} />
            {copy.contrastChecker}
          </h2>
          <button
            type="button"
            className={local.iconBtn}
            onClick={() => {
              setFgIndex(bgIndex);
              setBgIndex(fgIndex);
            }}
          >
            <ArrowLeftRight size={14} />
            {copy.swapColors}
          </button>
        </div>

        <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "12px" }}>
          <CustomSelect
            label={copy.roleForeground}
            layout="stacked"
            value={String(fgIndex % Math.max(1, swatches.length))}
            onChange={(value) => setFgIndex(Number(value))}
            options={colorOptions}
          />
          <CustomSelect
            label={copy.roleBackground}
            layout="stacked"
            value={String(bgIndex % Math.max(1, swatches.length))}
            onChange={(value) => setBgIndex(Number(value))}
            options={colorOptions}
          />
        </div>

        <div
          className={local.contrastRatioBox}
          style={{ backgroundColor: wcagBg.hex, color: wcagFg.hex }}
        >
          <div>
            <div style={{ fontSize: "12px", fontWeight: 700, opacity: 0.85 }}>
              {copy.wcagRatio}
            </div>
            <div className={local.ratioValue}>{wcag.ratio.toFixed(2)}:1</div>
          </div>
          <div style={{ textAlign: "right", fontSize: "13px", fontWeight: 700 }}>
            <div>{copy.sampleNormalText}</div>
            <div style={{ fontSize: "18px", fontWeight: 800 }}>
              {copy.sampleLargeText}
            </div>
          </div>
        </div>

        <div className={local.wcagGrid}>
          {[
            { label: "AA Normal (4.5:1)", pass: wcag.aaNormal },
            { label: "AA Large (3.0:1)", pass: wcag.aaLarge },
            { label: "AAA Normal (7.0:1)", pass: wcag.aaaNormal },
            { label: "AAA Large (4.5:1)", pass: wcag.aaaLarge },
          ].map((item) => (
            <div key={item.label} className={local.wcagCell}>
              <span>{item.label}</span>
              <span className={item.pass ? local.wcagPass : local.wcagFail}>
                {item.pass ? copy.passLabel : copy.failLabel}
              </span>
            </div>
          ))}
        </div>

        <p className={local.disclaimer}>{copy.contrastDisclaimer}</p>
      </section>
    </div>
  );
}
