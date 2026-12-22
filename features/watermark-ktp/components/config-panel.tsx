"use client";

import { useRef, useState, useSyncExternalStore } from "react";
import { ColorPicker } from "@/components/ui/color-picker";
import { BRAND_COLORS } from "../../../lib/brand-colors.ts";
import {
  Eraser,
  Files,
  LayoutGrid,
  Palette,
  Type,
  Replace,
  Plus,
  Redo2,
  RotateCcw,
  ShieldAlert,
  Trash2,
  Undo2,
  X,
} from "lucide-react";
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

const tools = [
  ["docs", Files],
  ["text", Type],
  ["layout", LayoutGrid],
  ["style", Palette],
  ["redact", Eraser],
] as const;
type Tool = (typeof tools)[number][0];

const mobileQuery = "(max-width: 960px)";
function subscribeMobile(update: () => void) {
  const media = window.matchMedia(mobileQuery);
  media.addEventListener("change", update);
  return () => media.removeEventListener("change", update);
}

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

  const mobile = useSyncExternalStore(
    subscribeMobile,
    () => window.matchMedia(mobileQuery).matches,
    () => false
  );
  const [tool, setTool] = useState<Tool | null>("text");
  const [expanded, setExpanded] = useState(false);
  const dragStart = useRef<number | null>(null);
  const body = useRef<HTMLDivElement>(null);

  function selectTool(next: Tool | null) {
    if (redactionMode && next !== "redact") onToggleRedactionMode();
    setTool(next);
    setExpanded(false);
    body.current?.scrollTo(0, 0);
  }

  const visible = (name: Tool) => !mobile || name === tool;
  const heading =
    tool === "docs"
      ? copy.editor.docsSummary.replace("{count}", String(documents.length))
      : tool
        ? copy.mobile[tool]
        : copy.mobile.tools;

  return (
    <aside
      className={styles.configSidebar}
      aria-label={mobile ? heading : copy.editor.docsSummary}
      data-tool={tool}
      data-size={!tool ? "closed" : expanded ? "expanded" : "normal"}
    >
      {mobile && tool && (
        <div className={styles.sheetHeader}>
          <strong>{heading}</strong>
          <button
            type="button"
            className={styles.sheetHandle}
            aria-label={expanded ? copy.mobile.reduce : copy.mobile.expand}
            aria-expanded={expanded}
            onPointerDown={(event) => {
              event.currentTarget.setPointerCapture(event.pointerId);
              dragStart.current = event.clientY;
            }}
            onPointerCancel={() => {
              dragStart.current = null;
            }}
            onPointerUp={(event) => {
              if (dragStart.current === null) return;
              const distance = event.clientY - dragStart.current;
              dragStart.current = null;
              if (distance < -24) setExpanded(true);
              else if (distance > 24) {
                if (expanded && distance < 110) setExpanded(false);
                else selectTool(null);
              } else setExpanded(!expanded);
            }}
            onClick={(event) => {
              if (event.detail === 0) setExpanded(!expanded);
            }}
          />
          <ActionButton
            size="sm"
            variant="ghost"
            iconOnly
            aria-label={copy.mobile.close}
            onClick={() => selectTool(null)}
          >
            <X size={18} />
          </ActionButton>
        </div>
      )}
      {visible("docs") && (
        <div className={styles.sidebarHeader}>
          {!mobile && (
            <span className={styles.sidebarTitle}>
              {copy.editor.docsSummary.replace("{count}", String(documents.length))}
            </span>
          )}
          <div className={styles.sidebarHeaderActions}>
            <ActionButton
              size="sm"
              variant="secondary"
              iconOnly={!mobile}
              aria-label={copy.upload.addMore}
              tooltip={copy.upload.addMore}
              onClick={onAddMoreClick}
            >
              <Plus size={16} /> {mobile && copy.upload.addMore}
            </ActionButton>
            <ActionButton
              size="sm"
              variant="ghost"
              iconOnly={!mobile}
              aria-label={copy.upload.replace}
              tooltip={copy.upload.replace}
              onClick={onReplaceDocClick}
            >
              <Replace size={16} /> {mobile && copy.upload.replace}
            </ActionButton>
          </div>
        </div>
      )}
      <div ref={body} className={styles.configSidebarBody}>
        {/* Document List & Category */}
        {visible("docs") && (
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
                      aria-pressed={isActive}
                      title={doc.name}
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
                      <X size={14} />
                    </button>
                  </div>
                );
              })}
            </div>

            <div className={styles.docControlsRow}>
              <CustomSelect
                variant="basic"
                layout="stacked"
                ariaLabel={copy.upload.categoryLabel}
                value={activeDoc.category}
                onChange={(val) => onChangeDocCategory(val as DocumentCategory)}
                options={DOCUMENT_CATEGORIES.map((cat) => ({
                  value: cat,
                  label: copy.categories[cat],
                }))}
              />

              <ActionButton
                size="sm"
                variant="danger"
                iconOnly
                aria-label={copy.upload.clearAll}
                tooltip={copy.upload.clearAll}
                onClick={onClearAllClick}
              >
                <Trash2 size={16} />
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
        )}
        {/* Watermark Text Content */}
        {visible("text") && (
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

                <div className={styles.dateRow}>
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
                </div>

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
                      onUpdateConfig({
                        customText: `${config.customText}${sep}${today}`,
                      });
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
        )}
        {/* Layout & Appearance */}
        {visible("layout") && (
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
                    aria-label={copy.layouts[layout].title}
                    title={copy.layouts[layout].title}
                    aria-pressed={isActive}
                    onClick={() => onUpdateConfig({ layout })}
                  >
                    <LayoutThumbnail layout={layout} />
                  </button>
                );
              })}
            </div>
            <p className={styles.hintText}>
              <strong>{copy.layouts[config.layout].title}</strong> ·{" "}
              {copy.layouts[config.layout].desc}
            </p>
          </div>
        )}
        {visible("style") && (
          <>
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

              <div className={styles.sliderRow}>
                <span className={styles.fieldLabel}>{copy.editor.opacityLabel}</span>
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
                <span aria-hidden="true">%</span>
              </div>

              <div className={styles.sliderRow}>
                <span className={styles.fieldLabel}>{copy.editor.fontSizeLabel}</span>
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
                <span aria-hidden="true">%</span>
              </div>

              {(config.layout === "diagonal" || config.layout === "repeated") && (
                <div className={styles.sliderRow}>
                  <span className={styles.fieldLabel}>{copy.editor.rotationLabel}</span>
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
                  <span aria-hidden="true">°</span>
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
            <Accordion variant="inline" title={copy.editor.advancedTitle}>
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
                          onUpdateConfig({
                            horizontalSpacing: Number(e.target.value) / 100,
                          })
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
                          onUpdateConfig({
                            verticalSpacing: Number(e.target.value) / 100,
                          })
                        }
                      />
                    </div>

                    <div className={styles.field}>
                      <span className={styles.fieldLabel}>
                        {copy.editor.patternDensity}
                      </span>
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
          </>
        )}
        {/* Optional Privacy Redaction */}
        {visible("redact") && (
          <Accordion
            key={mobile ? "mobile" : "desktop"}
            open={mobile || undefined}
            className={styles.redactSection}
            variant="inline"
            title={copy.editor.redactionTitle}
          >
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
                  <ActionButton
                    size="sm"
                    variant="danger"
                    onClick={onClearPageRedactions}
                  >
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
        )}
      </div>
      {mobile && (
        <nav className={styles.mobileTools} aria-label={copy.mobile.tools}>
          {tools.map(([name, Icon]) => (
            <button
              key={name}
              type="button"
              aria-pressed={tool === name}
              onClick={() => selectTool(tool === name ? null : name)}
            >
              <span className={styles.toolIcon}>
                <Icon size={19} aria-hidden="true" />
              </span>
              {copy.mobile[name]}
            </button>
          ))}
        </nav>
      )}
    </aside>
  );
}
