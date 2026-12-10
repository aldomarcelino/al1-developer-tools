"use client";

import { BRAND_COLORS } from "../../../lib/brand-colors.ts";
import {
  Eraser,
  Plus,
  Redo2,
  RotateCcw,
  ShieldAlert,
  Trash2,
  Undo2,
} from "lucide-react";
import { Accordion } from "@/components/ui/accordion";
import { ActionButton } from "@/components/ui/action-button";
import { Checkbox } from "@/components/ui/checkbox";
import { CustomSelect } from "@/components/ui/custom-select";
import { DatePicker } from "@/components/ui/date-picker";
import { NumberInput } from "@/components/ui/number-input";
import { RangeInput } from "@/components/ui/range-input";
import { SegmentedTabs } from "@/components/ui/segmented-tabs";
import { useI18n } from "@/lib/i18n/context";
import { todayLocalIso } from "../lib/watermark-text";
import {
  DOCUMENT_CATEGORIES,
  PURPOSE_PRESETS,
  WATERMARK_LAYOUTS,
  type DocumentCategory,
  type LoadedDocument,
  type PurposePresetKey,
  type WatermarkConfig,
  type WatermarkFontFamily,
  type WatermarkFontWeight,
  type WatermarkTextAlign,
} from "../types";
import { LayoutThumbnail } from "./layout-thumbnails";
import styles from "../watermark.module.css";

interface ConfigPanelProps {
  documents: LoadedDocument[];
  activeDoc: LoadedDocument;
  activePageIndex: number;
  config: WatermarkConfig;
  redactionMode: boolean;
  redactionColor: string;
  onSelectDoc: (id: string) => void;
  onRemoveDoc: (id: string) => void;
  onAddMoreClick: () => void;
  onReplaceDocClick: () => void;
  onClearAllClick: () => void;
  onChangeDocCategory: (category: DocumentCategory) => void;
  onTogglePerDocCustom: (enabled: boolean) => void;
  onUpdateConfig: (patch: Partial<WatermarkConfig>) => void;
  onResetDefaults: () => void;
  onToggleRedactionMode: () => void;
  onChangeRedactionColor: (color: string) => void;
  onUndoRedaction: () => void;
  onRedoRedaction: () => void;
  onClearPageRedactions: () => void;
}

const COLOR_SWATCHES = [
  BRAND_COLORS.ink, // Neutral dark gray (default)
  BRAND_COLORS.ink, // Ink black
  BRAND_COLORS.error, // Crimson
  BRAND_COLORS.lilac, // Cobalt blue
  BRAND_COLORS.surface, // White
];

export function ConfigPanel({
  documents,
  activeDoc,
  activePageIndex,
  config,
  redactionMode,
  redactionColor,
  onSelectDoc,
  onRemoveDoc,
  onAddMoreClick,
  onReplaceDocClick,
  onClearAllClick,
  onChangeDocCategory,
  onTogglePerDocCustom,
  onUpdateConfig,
  onResetDefaults,
  onToggleRedactionMode,
  onChangeRedactionColor,
  onUndoRedaction,
  onRedoRedaction,
  onClearPageRedactions,
}: ConfigPanelProps) {
  const { locale, t } = useI18n();
  const copy = t.watermarkKtp;
  const activePage = activeDoc.pages[activePageIndex];
  const canUndo = Boolean(activePage && activePage.redactionHistory.length > 0);
  const canRedo = Boolean(activePage && activePage.redactionFuture.length > 0);
  const hasRedactions = Boolean(activePage && activePage.redactions.length > 0);

  return (
    <div className={styles.configPanel}>
      {/* Panel 1: Dokumen & Konten Watermark */}
      <section className={styles.panel} aria-label={copy.editor.docsSummary}>
        <h2 className={styles.panelTitle}>
          <span>
            {copy.editor.docsSummary.replace("{count}", String(documents.length))}
          </span>
          <div style={{ display: "flex", gap: 6 }}>
            <button type="button" className={styles.miniBtn} onClick={onAddMoreClick}>
              <Plus size={12} /> {copy.upload.addMore}
            </button>
            <button type="button" className={styles.miniBtn} onClick={onReplaceDocClick}>
              {copy.upload.replace}
            </button>
          </div>
        </h2>

        <div className={styles.docList}>
          {documents.map((doc) => {
            const isActive = doc.id === activeDoc.id;
            return (
              <div
                key={doc.id}
                className={`${styles.docChip} ${isActive ? styles.docChipActive : ""}`}
              >
                <button
                  type="button"
                  onClick={() => onSelectDoc(doc.id)}
                  style={{
                    background: "none",
                    border: "none",
                    color: "inherit",
                    font: "inherit",
                    padding: 0,
                    cursor: "pointer",
                    overflow: "hidden",
                    textOverflow: "ellipsis",
                    whiteSpace: "nowrap",
                  }}
                >
                  <span className={styles.docChipName}>{doc.name}</span>
                </button>
                <button
                  type="button"
                  onClick={() => onRemoveDoc(doc.id)}
                  aria-label={copy.upload.removeDocAria.replace("{name}", doc.name)}
                  style={{
                    background: "none",
                    border: "none",
                    color: "inherit",
                    padding: 2,
                    cursor: "pointer",
                    display: "grid",
                    placeItems: "center",
                  }}
                >
                  ×
                </button>
              </div>
            );
          })}
        </div>

        <div
          style={{
            display: "flex",
            flexWrap: "wrap",
            alignItems: "center",
            justifyContent: "space-between",
            gap: 8,
          }}
        >
          <CustomSelect
            ariaLabel={copy.upload.categoryLabel}
            value={activeDoc.category}
            onChange={(val) => onChangeDocCategory(val as DocumentCategory)}
            options={DOCUMENT_CATEGORIES.map((cat) => ({
              value: cat,
              label: copy.categories[cat],
            }))}
          />

          <ActionButton size="sm" variant="danger" onClick={onClearAllClick}>
            <Trash2 size={13} /> {copy.upload.clearAll}
          </ActionButton>
        </div>

        {documents.length > 1 && (
          <label style={{ display: "flex", alignItems: "center", gap: 8, fontSize: 12, fontWeight: 600 }}>
            <Checkbox
              checked={Boolean(activeDoc.useCustomConfig)}
              onChange={(e) => onTogglePerDocCustom(e.target.checked)}
            />
            {copy.editor.perDocCustom}
          </label>
        )}

        <div className={styles.panelSection}>
          <SegmentedTabs
            size="sm"
            value={config.mode}
            onChange={(mode) => onUpdateConfig({ mode })}
            options={[
              { value: "quick", label: copy.editor.modeQuick },
              { value: "custom", label: copy.editor.modeCustom },
            ]}
            ariaLabel={copy.editor.modeAriaLabel}
          />

        {config.mode === "quick" ? (
          <>
            <div className={styles.field}>
              <span className={styles.fieldLabel}>{copy.editor.purposeLabel}</span>
              <div className={styles.presetGrid}>
                {PURPOSE_PRESETS.map((preset) => (
                  <button
                    key={preset}
                    type="button"
                    className={`${styles.presetBtn} ${
                      config.purpose === preset ? styles.presetBtnActive : ""
                    }`}
                    onClick={() => onUpdateConfig({ purpose: preset as PurposePresetKey })}
                  >
                    {copy.presets[preset]}
                  </button>
                ))}
              </div>
            </div>

            <label className={styles.field}>
              <span className={styles.fieldLabel}>{copy.editor.recipientLabel}</span>
              <input
                type="text"
                className={styles.input}
                placeholder={copy.editor.recipientPlaceholder}
                value={config.recipient}
                onChange={(e) => onUpdateConfig({ recipient: e.target.value })}
              />
            </label>

            <label style={{ display: "flex", alignItems: "center", gap: 8, fontSize: 12, fontWeight: 700 }}>
              <Checkbox
                checked={config.includeDate}
                onChange={(e) => onUpdateConfig({ includeDate: e.target.checked })}
              />
              {copy.editor.includeDate}
            </label>

            {config.includeDate && (
              <DatePicker
                label={copy.editor.dateLabel}
                locale={locale}
                variant="basic"
                value={config.date}
                onChange={(val) => onUpdateConfig({ date: val })}
              />
            )}

            <label className={styles.field}>
              <span className={styles.fieldLabel}>{copy.editor.notesLabel}</span>
              <input
                type="text"
                className={styles.input}
                placeholder={copy.editor.notesPlaceholder}
                value={config.notes}
                onChange={(e) => onUpdateConfig({ notes: e.target.value })}
              />
            </label>
          </>
        ) : (
          <>
            <label className={styles.field}>
              <span className={styles.fieldLabel}>{copy.editor.customTextLabel}</span>
              <textarea
                className={styles.textarea}
                placeholder={copy.editor.customTextPlaceholder}
                value={config.customText}
                onChange={(e) => onUpdateConfig({ customText: e.target.value })}
              />
            </label>

            <div style={{ display: "flex", flexWrap: "wrap", alignItems: "center", gap: 10 }}>
              <label style={{ display: "flex", alignItems: "center", gap: 6, fontSize: 12, fontWeight: 700 }}>
                <Checkbox
                  checked={config.uppercase}
                  onChange={(e) => onUpdateConfig({ uppercase: e.target.checked })}
                />
                {copy.editor.uppercase}
              </label>

              <button
                type="button"
                className={styles.miniBtn}
                onClick={() => {
                  const today = todayLocalIso();
                  const sep = config.customText.trim() ? "\n" : "";
                  onUpdateConfig({ customText: `${config.customText}${sep}${today}` });
                }}
              >
                {copy.editor.insertDate}
              </button>
            </div>

            <div className={styles.field}>
              <span className={styles.fieldLabel}>{copy.editor.textAlignLabel}</span>
              <SegmentedTabs
                size="sm"
                value={config.textAlign}
                onChange={(val) => onUpdateConfig({ textAlign: val as WatermarkTextAlign })}
                options={[
                  { value: "left", label: copy.editor.textAlignOptions.left },
                  { value: "center", label: copy.editor.textAlignOptions.center },
                  { value: "right", label: copy.editor.textAlignOptions.right },
                ]}
              />
            </div>
          </>
        )}
        </div>
      </section>

      {/* Panel 2: Tata Letak & Tampilan */}
      <section className={styles.panel} aria-label={copy.editor.layoutTitle}>
        <h2 className={styles.panelTitle}>{copy.editor.layoutTitle}</h2>
        <div className={styles.layoutGrid}>
          {WATERMARK_LAYOUTS.map((layout) => {
            const isActive = config.layout === layout;
            return (
              <button
                key={layout}
                type="button"
                className={`${styles.layoutCard} ${isActive ? styles.layoutCardActive : ""}`}
                aria-pressed={isActive}
                onClick={() => onUpdateConfig({ layout })}
              >
                <LayoutThumbnail layout={layout} />
                <span className={styles.layoutTitle}>{copy.layouts[layout].title}</span>
              </button>
            );
          })}
        </div>
        <p className={styles.hintText}>{copy.layouts[config.layout].desc}</p>

        <div className={styles.panelSection}>
          <h3 className={styles.panelTitle}>{copy.editor.appearanceTitle}</h3>

        <div className={styles.field}>
          <span className={styles.fieldLabel}>{copy.editor.colorLabel}</span>
          <div className={styles.colorSwatches}>
            {COLOR_SWATCHES.map((hex) => (
              <button
                key={hex}
                type="button"
                aria-label={copy.editor.pickColorAria.replace("{color}", hex)}
                className={`${styles.colorSwatch} ${
                  config.color.toUpperCase() === hex ? styles.colorSwatchActive : ""
                }`}
                style={{ background: hex }}
                onClick={() => onUpdateConfig({ color: hex })}
              />
            ))}
            <input
              type="color"
              aria-label={copy.editor.colorLabel}
              value={config.color}
              onChange={(e) => onUpdateConfig({ color: e.target.value })}
              style={{ width: 32, height: 28, border: "none", background: "none", cursor: "pointer" }}
            />
          </div>
        </div>

        <div className={styles.field}>
          <span className={styles.fieldLabel}>
            <span>{copy.editor.opacityLabel}</span>
            <span>{Math.round(config.opacity * 100)}%</span>
          </span>
          <div className={styles.sliderRow}>
            <RangeInput
              aria-label={copy.editor.opacityLabel}
              min={5}
              max={85}
              step={1}
              value={Math.round(config.opacity * 100)}
              onChange={(e) => onUpdateConfig({ opacity: Number(e.target.value) / 100 })}
            />
            <NumberInput
              aria-label={`${copy.editor.opacityLabel} (%)`}
              className={styles.input}
              min={5}
              max={85}
              value={Math.round(config.opacity * 100)}
              onChange={(e) => {
                const v = Math.max(5, Math.min(85, Number(e.target.value) || 25));
                onUpdateConfig({ opacity: v / 100 });
              }}
            />
          </div>
        </div>

        <div className={styles.field}>
          <span className={styles.fieldLabel}>
            <span>{copy.editor.fontSizeLabel}</span>
            <span>{Math.round(config.fontSizeScale * 100)}%</span>
          </span>
          <div className={styles.sliderRow}>
            <RangeInput
              aria-label={copy.editor.fontSizeLabel}
              min={60}
              max={180}
              step={5}
              value={Math.round(config.fontSizeScale * 100)}
              onChange={(e) => onUpdateConfig({ fontSizeScale: Number(e.target.value) / 100 })}
            />
            <NumberInput
              aria-label={`${copy.editor.fontSizeLabel} (%)`}
              className={styles.input}
              min={60}
              max={180}
              value={Math.round(config.fontSizeScale * 100)}
              onChange={(e) => {
                const v = Math.max(60, Math.min(180, Number(e.target.value) || 100));
                onUpdateConfig({ fontSizeScale: v / 100 });
              }}
            />
          </div>
        </div>

        {(config.layout === "diagonal" || config.layout === "repeated") && (
          <div className={styles.field}>
            <span className={styles.fieldLabel}>
              <span>{copy.editor.rotationLabel}</span>
              <span>{config.rotation}°</span>
            </span>
            <div className={styles.sliderRow}>
              <RangeInput
                aria-label={copy.editor.rotationLabel}
                min={-60}
                max={60}
                step={1}
                value={config.rotation}
                onChange={(e) => onUpdateConfig({ rotation: Number(e.target.value) })}
              />
              <NumberInput
                aria-label={copy.editor.rotationDegreesAria}
                className={styles.input}
                min={-60}
                max={60}
                value={config.rotation}
                onChange={(e) => {
                  const v = Math.max(-60, Math.min(60, Number(e.target.value) || 0));
                  onUpdateConfig({ rotation: v });
                }}
              />
            </div>
          </div>
        )}

        <div className={styles.field}>
          <span className={styles.fieldLabel}>{copy.editor.fontWeightLabel}</span>
          <SegmentedTabs
            size="sm"
            value={String(config.fontWeight)}
            onChange={(val) =>
              onUpdateConfig({ fontWeight: Number(val) as WatermarkFontWeight })
            }
            options={[
              { value: "500", label: copy.editor.fontWeights["500"] },
              { value: "600", label: copy.editor.fontWeights["600"] },
              { value: "700", label: copy.editor.fontWeights["700"] },
              { value: "800", label: copy.editor.fontWeights["800"] },
            ]}
          />
        </div>
        </div>
      </section>

      {/* 5. Collapsible Advanced Settings */}
      <Accordion title={copy.editor.advancedTitle}>
        <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
          {config.layout === "repeated" && (
            <>
              <div className={styles.field}>
                <span className={styles.fieldLabel}>
                  <span>{copy.editor.horizontalSpacing}</span>
                  <span>{config.horizontalSpacing.toFixed(2)}x</span>
                </span>
                <RangeInput
                  min={80}
                  max={240}
                  value={Math.round(config.horizontalSpacing * 100)}
                  onChange={(e) =>
                    onUpdateConfig({ horizontalSpacing: Number(e.target.value) / 100 })
                  }
                />
              </div>

              <div className={styles.field}>
                <span className={styles.fieldLabel}>
                  <span>{copy.editor.verticalSpacing}</span>
                  <span>{config.verticalSpacing.toFixed(2)}x</span>
                </span>
                <RangeInput
                  min={90}
                  max={260}
                  value={Math.round(config.verticalSpacing * 100)}
                  onChange={(e) =>
                    onUpdateConfig({ verticalSpacing: Number(e.target.value) / 100 })
                  }
                />
              </div>

              <div className={styles.field}>
                <span className={styles.fieldLabel}>{copy.editor.patternDensity}</span>
                <SegmentedTabs
                  size="sm"
                  value={String(config.patternDensity)}
                  onChange={(val) =>
                    onUpdateConfig({ patternDensity: Number(val) as 1 | 2 | 3 })
                  }
                  options={[
                    { value: "1", label: copy.editor.patternDensityOptions["1"] },
                    { value: "2", label: copy.editor.patternDensityOptions["2"] },
                    { value: "3", label: copy.editor.patternDensityOptions["3"] },
                  ]}
                />
              </div>
            </>
          )}

          <div className={styles.field}>
            <span className={styles.fieldLabel}>
              <span>{copy.editor.lineHeight}</span>
              <span>{config.lineHeight.toFixed(2)}</span>
            </span>
            <RangeInput
              min={100}
              max={190}
              value={Math.round(config.lineHeight * 100)}
              onChange={(e) => onUpdateConfig({ lineHeight: Number(e.target.value) / 100 })}
            />
          </div>

          <div className={styles.field}>
            <span className={styles.fieldLabel}>
              <span>{copy.editor.letterSpacing}</span>
              <span>{Math.round(config.letterSpacing * 100)}%</span>
            </span>
            <RangeInput
              min={0}
              max={20}
              value={Math.round(config.letterSpacing * 100)}
              onChange={(e) =>
                onUpdateConfig({ letterSpacing: Number(e.target.value) / 100 })
              }
            />
          </div>

          <div className={styles.field}>
            <span className={styles.fieldLabel}>{copy.editor.fontFamily}</span>
            <CustomSelect
              ariaLabel={copy.editor.fontFamily}
              value={config.fontFamily}
              onChange={(val) => onUpdateConfig({ fontFamily: val as WatermarkFontFamily })}
              options={[
                { value: "sans", label: "Manrope (Sans-serif)" },
                { value: "mono", label: "JetBrains Mono" },
                { value: "serif", label: "Georgia (Serif)" },
              ]}
            />
          </div>

          <label style={{ display: "flex", alignItems: "center", gap: 8, fontSize: 12, fontWeight: 600 }}>
            <Checkbox
              checked={config.textOutline}
              onChange={(e) => onUpdateConfig({ textOutline: e.target.checked })}
            />
            {copy.editor.textOutline}
          </label>

          <label style={{ display: "flex", alignItems: "center", gap: 8, fontSize: 12, fontWeight: 600 }}>
            <Checkbox
              checked={config.textBackground}
              onChange={(e) => onUpdateConfig({ textBackground: e.target.checked })}
            />
            {copy.editor.textBackground}
          </label>

          <ActionButton size="sm" variant="secondary" onClick={onResetDefaults}>
            <RotateCcw size={13} /> {copy.editor.resetDefaults}
          </ActionButton>
        </div>
      </Accordion>

      {/* 6. Optional Privacy Redaction */}
      <Accordion title={copy.editor.redactionTitle}>
        <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
          <p className={styles.hintText}>
            <ShieldAlert size={13} style={{ verticalAlign: "text-bottom", marginRight: 4 }} />
            {copy.editor.redactionDesc}
          </p>

          <div style={{ display: "flex", flexWrap: "wrap", alignItems: "center", gap: 8 }}>
            <ActionButton
              size="sm"
              variant={redactionMode ? "primary" : "secondary"}
              onClick={onToggleRedactionMode}
            >
              <Eraser size={13} />
              {redactionMode ? copy.editor.redactionStop : copy.editor.redactionDraw}
            </ActionButton>

            <button
              type="button"
              className={styles.miniBtn}
              disabled={!canUndo}
              onClick={onUndoRedaction}
            >
              <Undo2 size={12} /> {copy.editor.redactionUndo}
            </button>
            <button
              type="button"
              className={styles.miniBtn}
              disabled={!canRedo}
              onClick={onRedoRedaction}
            >
              <Redo2 size={12} /> {copy.editor.redactionRedo}
            </button>
            {hasRedactions && (
              <button
                type="button"
                className={styles.miniBtn}
                onClick={onClearPageRedactions}
              >
                <Trash2 size={12} /> {copy.editor.redactionClear}
              </button>
            )}
          </div>

          <div className={styles.colorSwatches}>
            <span style={{ fontSize: 12, fontWeight: 700 }}>{copy.editor.redactionColor}:</span>
            {[BRAND_COLORS.ink, BRAND_COLORS.surface].map((hex) => (
              <button
                key={hex}
                type="button"
                aria-label={copy.editor.redactionColorAria.replace("{color}", hex)}
                className={`${styles.colorSwatch} ${
                  redactionColor === hex ? styles.colorSwatchActive : ""
                }`}
                style={{ background: hex }}
                onClick={() => onChangeRedactionColor(hex)}
              />
            ))}
          </div>
        </div>
      </Accordion>
    </div>
  );
}
