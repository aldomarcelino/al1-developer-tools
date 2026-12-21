"use client";

import { ColorPicker } from "@/components/ui/color-picker";
import { BRAND_COLORS } from "../../../lib/brand-colors.ts";
import { Eraser, Plus, Redo2, RotateCcw, ShieldAlert, Trash2, Undo2 } from "lucide-react";
import { Accordion } from "@/components/ui/accordion";
import { ActionButton } from "@/components/ui/action-button";
import { Checkbox } from "@/components/ui/checkbox";
import { CustomSelect } from "@/components/ui/custom-select";
import { DatePicker } from "@/components/ui/date-picker";
import { NumberInput } from "@/components/ui/number-input";
import { RangeInput } from "@/components/ui/range-input";
import { SegmentedTabs } from "@/components/ui/segmented-tabs";
import { TextAreaField, TextField } from "@/components/ui/text-field";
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
  BRAND_COLORS.gray700, // Neutral dark gray
  BRAND_COLORS.ink, // Ink black
  BRAND_COLORS.error, // Crimson
  BRAND_COLORS.lilac, // Cobalt / lilac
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
    <aside className={styles.configSidebar} aria-label={copy.editor.docsSummary}>
      <div className={styles.sidebarHeader}>
        <span className={styles.sidebarTitle}>
          {copy.editor.docsSummary.replace("{count}", String(documents.length))}
        </span>
        <div className={styles.sidebarHeaderActions}>
          <ActionButton size="sm" variant="secondary" onClick={onAddMoreClick}>
            <Plus size={13} /> {copy.upload.addMore}
          </ActionButton>
          <ActionButton size="sm" variant="ghost" onClick={onReplaceDocClick}>
            {copy.upload.replace}
          </ActionButton>
        </div>
      </div>

      <div className={styles.configSidebarBody}>
        {/* Document List & Category */}
        <div className={styles.configGroup}>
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
                    className={styles.docChipBtn}
                  >
                    <span className={styles.docChipName}>{doc.name}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => onRemoveDoc(doc.id)}
                    aria-label={copy.upload.removeDocAria.replace("{name}", doc.name)}
                    className={styles.docChipRemove}
                  >
                    ×
                  </button>
                </div>
              );
            })}
          </div>

          <div className={styles.docControlsRow}>
            <CustomSelect
              variant="basic"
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
            <label className={styles.checkRow}>
              <Checkbox
                checked={Boolean(activeDoc.useCustomConfig)}
                onChange={(e) => onTogglePerDocCustom(e.target.checked)}
              />
              <span>{copy.editor.perDocCustom}</span>
            </label>
          )}
        </div>

        {/* Watermark Text Content */}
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
              <CustomSelect
                variant="basic"
                layout="stacked"
                className={styles.fullSelect}
                label={copy.editor.purposeLabel}
                ariaLabel={copy.editor.purposeLabel}
                value={config.purpose}
                onChange={(val) => onUpdateConfig({ purpose: val as PurposePresetKey })}
                options={PURPOSE_PRESETS.map((preset) => ({
                  value: preset,
                  label: copy.presets[preset],
                }))}
              />

              <TextField
                variant="basic"
                label={copy.editor.recipientLabel}
                placeholder={copy.editor.recipientPlaceholder}
                value={config.recipient}
                onChange={(e) => onUpdateConfig({ recipient: e.target.value })}
              />

              <label className={styles.checkRow}>
                <Checkbox
                  checked={config.includeDate}
                  onChange={(e) => onUpdateConfig({ includeDate: e.target.checked })}
                />
                <span>{copy.editor.includeDate}</span>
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

              <TextField
                variant="basic"
                label={copy.editor.notesLabel}
                placeholder={copy.editor.notesPlaceholder}
                value={config.notes}
                onChange={(e) => onUpdateConfig({ notes: e.target.value })}
              />
            </>
          ) : (
            <>
              <TextAreaField
                variant="basic"
                label={copy.editor.customTextLabel}
                placeholder={copy.editor.customTextPlaceholder}
                value={config.customText}
                onChange={(e) => onUpdateConfig({ customText: e.target.value })}
              />

              <div className={styles.inlineRow}>
                <label className={styles.checkRow}>
                  <Checkbox
                    checked={config.uppercase}
                    onChange={(e) => onUpdateConfig({ uppercase: e.target.checked })}
                  />
                  <span>{copy.editor.uppercase}</span>
                </label>

                <ActionButton
                  size="sm"
                  variant="secondary"
                  onClick={() => {
                    const today = todayLocalIso();
                    const sep = config.customText.trim() ? "\n" : "";
                    onUpdateConfig({ customText: `${config.customText}${sep}${today}` });
                  }}
                >
                  {copy.editor.insertDate}
                </ActionButton>
              </div>

              <div className={styles.field}>
                <span className={styles.fieldLabel}>{copy.editor.textAlignLabel}</span>
                <SegmentedTabs
                  size="sm"
                  value={config.textAlign}
                  onChange={(val) =>
                    onUpdateConfig({ textAlign: val as WatermarkTextAlign })
                  }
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

        {/* Layout & Appearance */}
        <div className={styles.panelSection}>
          <h3 className={styles.sectionHeading}>{copy.editor.layoutTitle}</h3>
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
        </div>

        <div className={styles.panelSection}>
          <h3 className={styles.sectionHeading}>{copy.editor.appearanceTitle}</h3>

          <div className={styles.field}>
            <span className={styles.fieldLabel}>{copy.editor.colorLabel}</span>
            <div className={styles.colorSwatches}>
              {COLOR_SWATCHES.map((hex) => (
                <button
                  key={hex}
                  type="button"
                  aria-label={copy.editor.pickColorAria.replace("{color}", hex)}
                  className={`${styles.colorSwatch} ${
                    config.color.toUpperCase() === hex.toUpperCase()
                      ? styles.colorSwatchActive
                      : ""
                  }`}
                  style={{ background: hex }}
                  onClick={() => onUpdateConfig({ color: hex })}
                />
              ))}
              <ColorPicker
                aria-label={copy.editor.colorLabel}
                value={config.color}
                onChange={(hex) => onUpdateConfig({ color: hex })}
                className={styles.colorNativeInput}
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
                onChange={(e) =>
                  onUpdateConfig({ opacity: Number(e.target.value) / 100 })
                }
              />
              <NumberInput
                aria-label={`${copy.editor.opacityLabel} (%)`}
                variant="compact"
                className={styles.compactNumInput}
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
                onChange={(e) =>
                  onUpdateConfig({ fontSizeScale: Number(e.target.value) / 100 })
                }
              />
              <NumberInput
                aria-label={`${copy.editor.fontSizeLabel} (%)`}
                variant="compact"
                className={styles.compactNumInput}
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
                  variant="compact"
                  className={styles.compactNumInput}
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

        {/* Collapsible Advanced Settings */}
        <Accordion title={copy.editor.advancedTitle}>
          <div className={styles.accordionStack}>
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
                onChange={(e) =>
                  onUpdateConfig({ lineHeight: Number(e.target.value) / 100 })
                }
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

            <CustomSelect
              variant="basic"
              layout="stacked"
              className={styles.fullSelect}
              label={copy.editor.fontFamily}
              ariaLabel={copy.editor.fontFamily}
              value={config.fontFamily}
              onChange={(val) =>
                onUpdateConfig({ fontFamily: val as WatermarkFontFamily })
              }
              options={[
                { value: "sans", label: "Manrope (Sans-serif)" },
                { value: "mono", label: "JetBrains Mono" },
                { value: "serif", label: "Georgia (Serif)" },
              ]}
            />

            <label className={styles.checkRow}>
              <Checkbox
                checked={config.textOutline}
                onChange={(e) => onUpdateConfig({ textOutline: e.target.checked })}
              />
              <span>{copy.editor.textOutline}</span>
            </label>

            <label className={styles.checkRow}>
              <Checkbox
                checked={config.textBackground}
                onChange={(e) => onUpdateConfig({ textBackground: e.target.checked })}
              />
              <span>{copy.editor.textBackground}</span>
            </label>

            <ActionButton size="sm" variant="secondary" onClick={onResetDefaults}>
              <RotateCcw size={13} /> {copy.editor.resetDefaults}
            </ActionButton>
          </div>
        </Accordion>

        {/* Optional Privacy Redaction */}
        <Accordion title={copy.editor.redactionTitle}>
          <div className={styles.accordionStack}>
            <p className={styles.hintText}>
              <ShieldAlert
                size={13}
                style={{ verticalAlign: "text-bottom", marginRight: 4 }}
              />
              {copy.editor.redactionDesc}
            </p>

            <div className={styles.inlineRow}>
              <ActionButton
                size="sm"
                variant={redactionMode ? "primary" : "secondary"}
                onClick={onToggleRedactionMode}
              >
                <Eraser size={13} />
                {redactionMode ? copy.editor.redactionStop : copy.editor.redactionDraw}
              </ActionButton>

              <ActionButton
                size="sm"
                variant="secondary"
                iconOnly
                disabled={!canUndo}
                onClick={onUndoRedaction}
                title={copy.editor.redactionUndo}
                aria-label={copy.editor.redactionUndo}
              >
                <Undo2 size={13} />
              </ActionButton>
              <ActionButton
                size="sm"
                variant="secondary"
                iconOnly
                disabled={!canRedo}
                onClick={onRedoRedaction}
                title={copy.editor.redactionRedo}
                aria-label={copy.editor.redactionRedo}
              >
                <Redo2 size={13} />
              </ActionButton>
              {hasRedactions && (
                <ActionButton size="sm" variant="danger" onClick={onClearPageRedactions}>
                  <Trash2 size={12} /> {copy.editor.redactionClear}
                </ActionButton>
              )}
            </div>

            <div className={styles.colorSwatches}>
              <span style={{ fontSize: 12, fontWeight: 700 }}>
                {copy.editor.redactionColor}:
              </span>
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
    </aside>
  );
}
