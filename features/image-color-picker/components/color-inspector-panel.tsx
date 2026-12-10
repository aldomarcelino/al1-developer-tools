"use client";

import { Check, Copy, Plus, Pipette } from "lucide-react";
import { ActionButton } from "@/components/ui/action-button";
import { SegmentedTabs } from "@/components/ui/segmented-tabs";
import { useI18n } from "@/lib/i18n/context";
import {
  formatAllColors,
  getReadableTextColor,
  rgbToHex,
  type Rgba,
} from "../lib/color-math";
import type { SamplingSize } from "../lib/palette-extractor";
import local from "../styles.module.css";

interface ColorInspectorPanelProps {
  selectedColor: Rgba;
  coords: { x: number; y: number } | null;
  samplingSize: SamplingSize;
  recentColors: Rgba[];
  copiedValue: string;
  onSamplingChange: (size: SamplingSize) => void;
  onCopy: (value: string) => void;
  onAddToPalette: (color: Rgba) => void;
  onSelectRecent: (color: Rgba) => void;
}

export function ColorInspectorPanel({
  selectedColor,
  coords,
  samplingSize,
  recentColors,
  copiedValue,
  onSamplingChange,
  onCopy,
  onAddToPalette,
  onSelectRecent,
}: ColorInspectorPanelProps) {
  const { t } = useI18n();
  const copy = t.imageColorPicker;
  const formats = formatAllColors(selectedColor);
  const textColor = getReadableTextColor(selectedColor);
  const alphaPct = Math.round(selectedColor.a * 100);
  const hasAlpha = selectedColor.a < 0.999;

  const formatRows = [
    { key: "hex", label: "HEX", value: formats.hex },
    { key: "hexAlpha", label: "HEXA", value: formats.hexAlpha },
    {
      key: "rgb",
      label: hasAlpha ? "RGBA" : "RGB",
      value: hasAlpha ? formats.rgba : formats.rgb,
    },
    {
      key: "hsl",
      label: hasAlpha ? "HSLA" : "HSL",
      value: hasAlpha ? formats.hsla : formats.hsl,
    },
    { key: "hsv", label: "HSV", value: formats.hsv },
    { key: "oklch", label: "OKLCH", value: formats.oklch },
    { key: "cmyk", label: "CMYK", value: formats.cmyk },
  ];

  return (
    <section className={local.card} aria-label={copy.colorInspector}>
      <div className={local.cardHeader}>
        <h2 className={local.cardTitle}>
          <Pipette size={17} />
          {copy.colorInspector}
        </h2>
        {coords && (
          <span className={local.metaBadge}>
            X:{coords.x} Y:{coords.y}
          </span>
        )}
      </div>

      {/* Large Color Preview Swatch */}
      <div className={local.inspectorSwatchWrap}>
        <div
          className={local.inspectorSwatchFill}
          style={{
            backgroundColor: formats.rgba,
            color: selectedColor.a > 0.45 ? textColor : "var(--text)",
          }}
        >
          <span className={local.inspectorHex}>{formats.hex}</span>
          <span className={local.alphaBadge}>
            {copy.alphaLabel}: {alphaPct}%
          </span>
        </div>
      </div>

      {/* Sampling Mode */}
      <div style={{ display: "grid", gap: "8px" }}>
        <span style={{ fontSize: "12px", fontWeight: 700, color: "var(--muted)" }}>
          {copy.samplingMode}
        </span>
        <SegmentedTabs
          value={String(samplingSize)}
          onChange={(val) => onSamplingChange(Number(val) as SamplingSize)}
          options={[
            { value: "1", label: copy.sample1x1 },
            { value: "3", label: copy.sample3x3 },
            { value: "5", label: copy.sample5x5 },
          ]}
        />
      </div>

      {/* Add to palette */}
      <ActionButton
        type="button"
        variant="primary"
        onClick={() => onAddToPalette(selectedColor)}
        style={{ width: "100%", justifyContent: "center" }}
      >
        <Plus size={16} />
        {copy.addToPalette}
      </ActionButton>

      {/* Color Format Rows */}
      <div className={local.formatList}>
        {formatRows.map((row) => {
          const isCopied = copiedValue === row.value;
          return (
            <div key={row.key} className={local.formatRow}>
              <span className={local.formatLabel}>{row.label}</span>
              <code className={local.formatValue} title={row.value}>
                {row.value}
              </code>
              <button
                type="button"
                className={local.iconBtn}
                onClick={() => onCopy(row.value)}
                aria-label={`${copy.copyLabel} ${row.label}`}
                title={`${copy.copyLabel} ${row.label}`}
              >
                {isCopied ? <Check size={13} /> : <Copy size={13} />}
              </button>
            </div>
          );
        })}
      </div>

      {/* Recently Picked Colors */}
      {recentColors.length > 0 && (
        <div style={{ display: "grid", gap: "8px" }}>
          <span style={{ fontSize: "12px", fontWeight: 700, color: "var(--muted)" }}>
            {copy.recentlyPicked}
          </span>
          <div className={local.recentStrip}>
            {recentColors.map((color, i) => {
              const hex = rgbToHex(color);
              return (
                <button
                  key={`${hex}-${i}`}
                  type="button"
                  className={local.recentChip}
                  style={{ backgroundColor: hex }}
                  onClick={() => onSelectRecent(color)}
                  title={hex}
                  aria-label={`${copy.selectColor} ${hex}`}
                />
              );
            })}
          </div>
        </div>
      )}
    </section>
  );
}
