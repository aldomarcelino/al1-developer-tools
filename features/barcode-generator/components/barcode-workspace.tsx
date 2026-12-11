import { BRAND_COLORS } from "../../../lib/brand-colors.ts";
/* eslint-disable @next/next/no-img-element -- Local SVG data URLs stay in browser without server image optimization. */
"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import {
  AlertCircle,
  AlertTriangle,
  Barcode as BarcodeIcon,
  Check,
  CheckCircle2,
  Copy,
  Download,
  Maximize2,
  Minimize2,
  Moon,
  Printer,
  RotateCcw,
  SlidersHorizontal,
  Sun,
  WandSparkles,
  X,
  ZoomIn,
  ZoomOut,
} from "lucide-react";
import {
  BARCODE_CATEGORY_LABELS,
  BARCODE_FORMATS,
  generateSampleForFormat,
  getBarcodeFormat,
  type BarcodeCategory,
  type BarcodeFormatId,
} from "../lib/formats";
import { evaluateScanReliability } from "../lib/validation";
import {
  DEFAULT_BARCODE_APPEARANCE,
  renderBarcodeSvg,
  type BarcodeAppearanceOptions,
} from "../lib/render";
import {
  copyBarcodePngToClipboard,
  exportSingleBarcode,
  type BarcodeExportFormat,
} from "../lib/export";
import { ToolHeader } from "@/components/cummon/tool-header";
import { SegmentedTabs } from "@/components/ui/segmented-tabs";
import { CustomSelect } from "@/components/ui/custom-select";
import { RangeInput } from "@/components/ui/range-input";
import { Checkbox } from "@/components/ui/checkbox";
import { Accordion } from "@/components/ui/accordion";
import { ActionButton } from "@/components/ui/action-button";
import { Snackbar } from "@/components/ui/snackbar";
import { useSnackbar } from "@/hooks/use-snackbar";
import { trackToolUsed } from "@/lib/browser/analytics";
import { useI18n } from "@/lib/i18n/context";
import { BulkGenerator } from "./bulk-generator";
import { PrintLabelDesigner } from "./print-label-designer";
import { BarcodeGuide } from "./barcode-guide";
import styles from "../styles.module.css";

type WorkspaceMode = "single" | "bulk" | "labels";

const PREFS_STORAGE_KEY = "ramupod-barcode-prefs";
const FG_SWATCHES = [BRAND_COLORS.ink, BRAND_COLORS.ink, BRAND_COLORS.lilac, BRAND_COLORS.success, BRAND_COLORS.error];
const BG_SWATCHES = [BRAND_COLORS.surface, BRAND_COLORS.lilac, BRAND_COLORS.lime, BRAND_COLORS.green];

export function BarcodeWorkspace() {
  const { t } = useI18n();
  const c = t.barcodeGenerator.workspace;
  const [mode, setMode] = useState<WorkspaceMode>("single");
  const [categoryFilter, setCategoryFilter] = useState<BarcodeCategory | "all">("all");
  const [formatId, setFormatId] = useState<BarcodeFormatId>("code128");
  const [value, setValue] = useState("RAMUPOD-2026");
  const [appearance, setAppearance] = useState<BarcodeAppearanceOptions>(DEFAULT_BARCODE_APPEARANCE);

  // Preview controls
  const [zoom, setZoom] = useState(1);
  const [fitToBox, setFitToBox] = useState(true);
  const [previewSurface, setPreviewSurface] = useState<"light" | "dark">("light");
  const [fullscreen, setFullscreen] = useState(false);

  // Export controls
  const [filename, setFilename] = useState("barcode-ramupod-2026");
  const [exportFormat, setExportFormat] = useState<BarcodeExportFormat>("png");
  const [exportScale, setExportScale] = useState("2");
  const [isExporting, setIsExporting] = useState(false);
  const [copiedPng, setCopiedPng] = useState(false);

  const workspaceTopRef = useRef<HTMLDivElement>(null);
  const { snackbar, showSnackbar, dismissSnackbar } = useSnackbar();

  // Load saved appearance preferences (never barcode content)
  useEffect(() => {
    try {
      const raw = localStorage.getItem(PREFS_STORAGE_KEY);
      if (!raw) return;
      const parsed = JSON.parse(raw) as Partial<BarcodeAppearanceOptions>;
      setAppearance((prev) => ({ ...prev, ...parsed }));
    } catch {
      // Ignore malformed storage
    }
  }, []);

  // Persist appearance preferences locally
  useEffect(() => {
    try {
      localStorage.setItem(PREFS_STORAGE_KEY, JSON.stringify(appearance));
    } catch {
      // Ignore storage quota errors
    }
  }, [appearance]);

  const currentFormat = useMemo(() => getBarcodeFormat(formatId), [formatId]);

  const formatOptions = useMemo(() => {
    const list =
      categoryFilter === "all"
        ? BARCODE_FORMATS
        : BARCODE_FORMATS.filter((f) => f.category === categoryFilter);
    return list.map((f) => ({
      value: f.id,
      label: `${f.name} (${BARCODE_CATEGORY_LABELS[f.category]})`,
    }));
  }, [categoryFilter]);

  const rendered = useMemo(
    () => renderBarcodeSvg(formatId, value, appearance),
    [formatId, value, appearance]
  );

  const isValid = !("error" in rendered);
  const svgDataUrl = useMemo(() => {
    if ("error" in rendered) return null;
    return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(rendered.svg)}`;
  }, [rendered]);

  const reliabilityWarnings = useMemo(() => {
    const appWarnings = evaluateScanReliability({
      barWidth: appearance.barWidth,
      height: appearance.height,
      quietZone: appearance.quietZone,
      fgColor: appearance.fgColor,
      bgColor: appearance.bgColor,
      transparentBg: appearance.transparentBg,
    });
    const valWarnings = rendered.validation.warnings;
    return [...valWarnings, ...appWarnings];
  }, [appearance, rendered.validation.warnings]);

  const handleSelectFormat = (nextId: BarcodeFormatId, populateSample = false) => {
    setFormatId(nextId);
    const spec = getBarcodeFormat(nextId);
    if (populateSample || value.trim() === "") {
      setValue(spec.example);
      setFilename(`barcode-${spec.id}`);
    }
  };

  const handleUseFormatFromGuide = (nextId: BarcodeFormatId) => {
    setMode("single");
    setCategoryFilter("all");
    handleSelectFormat(nextId, true);
    workspaceTopRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
  };

  const handleResetAppearance = () => {
    setAppearance(DEFAULT_BARCODE_APPEARANCE);
    try {
      localStorage.removeItem(PREFS_STORAGE_KEY);
    } catch {
      // Ignore
    }
    showSnackbar(c.snack.resetDefaults, "info");
  };

  const handleDownload = async () => {
    if ("error" in rendered) {
      showSnackbar(c.snack.fixInvalid, "error");
      return;
    }
    setIsExporting(true);
    try {
      await exportSingleBarcode({
        svg: rendered.svg,
        width: rendered.width,
        height: rendered.height,
        format: exportFormat,
        filename: filename || `barcode-${rendered.validation.normalizedValue}`,
        scale: Number(exportScale) || 2,
        bgColor: appearance.transparentBg ? BRAND_COLORS.surface : appearance.bgColor,
        transparentBg: appearance.transparentBg,
      });
      trackToolUsed("barcode-generator");
      showSnackbar(c.snack.downloaded.replace("{fmt}", exportFormat.toUpperCase()), "success");
    } catch (err) {
      showSnackbar(err instanceof Error ? err.message : c.snack.exportFailed, "error");
    } finally {
      setIsExporting(false);
    }
  };

  const handleCopyPng = async () => {
    if ("error" in rendered) return;
    try {
      await copyBarcodePngToClipboard(
        rendered.svg,
        rendered.width,
        rendered.height,
        appearance.transparentBg ? BRAND_COLORS.surface : appearance.bgColor
      );
      setCopiedPng(true);
      setTimeout(() => setCopiedPng(false), 1800);
      trackToolUsed("barcode-generator");
      showSnackbar(c.snack.copiedPng, "success");
    } catch (err) {
      showSnackbar(err instanceof Error ? err.message : c.snack.copyFailed, "error");
    }
  };

  return (
    <main className={`workspace-page page-width ${styles.workspace}`} ref={workspaceTopRef}>
      <div className={styles.noPrint}>
        <ToolHeader
          title={c.toolTitle}
          toolSlug="barcode-generator"
          icon={<BarcodeIcon size={20} />}
        />
      </div>

      <div className={`${styles.modeBar} ${styles.noPrint}`}>
        <SegmentedTabs<WorkspaceMode>
          ariaLabel={c.modeAria}
          value={mode}
          onChange={setMode}
          options={[...c.modes] as { value: WorkspaceMode; label: string }[]}
        />
      </div>

      {mode === "single" && (
        <div className={styles.layoutGrid}>
          {/* Left Panel — Configuration */}
          <section className={`${styles.panel} ${styles.noPrint}`} aria-label={c.configAria}>
            <div className={styles.panelHeader}>
              <h2 className={styles.panelTitle}>
                <span className={styles.geometricAccent} aria-hidden="true" />
                {c.configTitle}
              </h2>
              <ActionButton
                size="sm"
                variant="ghost"
                onClick={handleResetAppearance}
                title={c.resetTitle}
              >
                <RotateCcw size={14} />
                {c.resetDefaults}
              </ActionButton>
            </div>

            {/* Category filter + Format Selector */}
            <div className={styles.field}>
              <span className={styles.label}>{c.formatCategory}</span>
              <div className={styles.categoryPills} role="group" aria-label={c.categoryAria}>
                <button
                  type="button"
                  className={`${styles.categoryPill} ${categoryFilter === "all" ? styles.categoryPillActive : ""}`}
                  onClick={() => setCategoryFilter("all")}
                >
                  {c.allCategories}
                </button>
                {(Object.keys(BARCODE_CATEGORY_LABELS) as BarcodeCategory[]).map((cat) => (
                  <button
                    key={cat}
                    type="button"
                    className={`${styles.categoryPill} ${categoryFilter === cat ? styles.categoryPillActive : ""}`}
                    onClick={() => {
                      setCategoryFilter(cat);
                      const first = BARCODE_FORMATS.find((f) => f.category === cat);
                      if (first && currentFormat.category !== cat) {
                        handleSelectFormat(first.id);
                      }
                    }}
                  >
                    {BARCODE_CATEGORY_LABELS[cat]}
                  </button>
                ))}
              </div>
            </div>

            <CustomSelect
              label={c.barcodeFormat}
              layout="stacked"
              value={formatId}
              onChange={(v) => handleSelectFormat(v as BarcodeFormatId)}
              options={formatOptions}
            />

            <div className={styles.formatInfoCard}>
              <div className={styles.formatInfoTitle}>
                <span>{currentFormat.name}</span>
                <span className={styles.formatBadge}>
                  {BARCODE_CATEGORY_LABELS[currentFormat.category]}
                </span>
              </div>
              <p className={styles.formatInfoDesc}>{currentFormat.description}</p>
              <div className={styles.formatMetaRow}>
                <span>
                  <strong>{c.useCaseLabel}</strong> {currentFormat.useCase}
                </span>
              </div>
              <div className={styles.formatMetaRow}>
                <span>
                  <strong>{c.exampleLabel}</strong> <code>{currentFormat.example}</code>
                </span>
              </div>
            </div>

            {/* Barcode Content */}
            <div className={styles.field}>
              <div className={styles.fieldHeader}>
                <label className={styles.label} htmlFor="barcode-content-input">
                  {c.barcodeContent}
                </label>
                <span className={styles.counter}>{c.charCount.replace("{n}", String(value.length))}</span>
              </div>
              <div className={styles.inputRow}>
                <input
                  id="barcode-content-input"
                  type="text"
                  inputMode={currentFormat.numericOnly ? "numeric" : "text"}
                  className={`${styles.textInput} ${!isValid ? styles.textInputInvalid : ""}`}
                  value={value}
                  placeholder={currentFormat.placeholder}
                  onChange={(e) => setValue(e.target.value)}
                  aria-invalid={!isValid}
                  aria-describedby={!isValid ? "barcode-error-msg" : undefined}
                />
                {value && (
                  <ActionButton
                    iconOnly
                    title={c.clearInput}
                    onClick={() => setValue("")}
                  >
                    <X size={15} />
                  </ActionButton>
                )}
                <ActionButton
                  iconOnly
                  title={c.generateSample}
                  onClick={() => {
                    const sample = generateSampleForFormat(formatId);
                    setValue(sample);
                    setFilename(`barcode-${sample}`);
                  }}
                >
                  <WandSparkles size={15} />
                </ActionButton>
              </div>

              {isValid && rendered.validation.checkDigit !== undefined && (
                <div className={styles.checksumPill}>
                  <CheckCircle2 size={14} />
                  <span>
                    {rendered.validation.checkDigitAutoCalculated
                      ? c.autoCheckDigit
                          .replace("{digit}", String(rendered.validation.checkDigit))
                          .replace("{val}", rendered.validation.normalizedValue)
                      : c.validCheckDigit.replace("{digit}", String(rendered.validation.checkDigit))}
                  </span>
                </div>
              )}

              {!isValid && (
                <div id="barcode-error-msg" className={styles.errorBox} role="alert">
                  <AlertCircle size={16} style={{ flex: "none", marginTop: "2px" }} />
                  <span>{"error" in rendered ? rendered.error : ""}</span>
                </div>
              )}
            </div>

            {/* Primary Appearance */}
            <div className={styles.controlsGrid3}>
              <div className={styles.sliderField}>
                <div className={styles.sliderHeader}>
                  <label className={styles.label} htmlFor="ctrl-bar-width">{c.barWidth}</label>
                  <span className={styles.sliderValue}>{appearance.barWidth}x</span>
                </div>
                <RangeInput
                  id="ctrl-bar-width"
                  min={1}
                  max={5}
                  step={1}
                  value={appearance.barWidth}
                  onChange={(e) =>
                    setAppearance((a) => ({ ...a, barWidth: Number(e.target.value) }))
                  }
                />
              </div>

              <div className={styles.sliderField}>
                <div className={styles.sliderHeader}>
                  <label className={styles.label} htmlFor="ctrl-height">{c.height}</label>
                  <span className={styles.sliderValue}>{appearance.height} mm</span>
                </div>
                <RangeInput
                  id="ctrl-height"
                  min={5}
                  max={40}
                  step={1}
                  value={appearance.height}
                  onChange={(e) =>
                    setAppearance((a) => ({ ...a, height: Number(e.target.value) }))
                  }
                />
              </div>

              <div className={styles.sliderField}>
                <div className={styles.sliderHeader}>
                  <label className={styles.label} htmlFor="ctrl-quiet">{c.quietZone}</label>
                  <span className={styles.sliderValue}>{appearance.quietZone}</span>
                </div>
                <RangeInput
                  id="ctrl-quiet"
                  min={0}
                  max={20}
                  step={1}
                  value={appearance.quietZone}
                  onChange={(e) =>
                    setAppearance((a) => ({ ...a, quietZone: Number(e.target.value) }))
                  }
                />
              </div>
            </div>

            {/* Collapsible Advanced Appearance */}
            <Accordion
              title={c.advancedTitle}
              description={c.advancedDesc}
              icon={<SlidersHorizontal size={16} />}
            >
              <div className={styles.field} style={{ gap: "16px" }}>
                <div className={styles.controlsGrid2}>
                  <div className={styles.field}>
                    <label className={styles.label} htmlFor="ctrl-fg-color">
                      {c.fgColor}
                    </label>
                    <div className={styles.colorRow}>
                      <input
                        id="ctrl-fg-color"
                        type="color"
                        className={styles.colorInput}
                        value={appearance.fgColor}
                        onChange={(e) =>
                          setAppearance((a) => ({ ...a, fgColor: e.target.value }))
                        }
                      />
                      {FG_SWATCHES.map((hex) => (
                        <button
                          key={hex}
                          type="button"
                          className={`${styles.swatch} ${
                            appearance.fgColor.toLowerCase() === hex ? styles.swatchActive : ""
                          }`}
                          style={{ backgroundColor: hex }}
                          aria-label={c.setFgColor.replace("{hex}", hex)}
                          onClick={() => setAppearance((a) => ({ ...a, fgColor: hex }))}
                        />
                      ))}
                    </div>
                  </div>

                  <div className={styles.field}>
                    <label className={styles.label} htmlFor="ctrl-bg-color">
                      {c.bgColor}
                    </label>
                    <div className={styles.colorRow}>
                      <input
                        id="ctrl-bg-color"
                        type="color"
                        disabled={appearance.transparentBg}
                        className={styles.colorInput}
                        value={appearance.bgColor}
                        onChange={(e) =>
                          setAppearance((a) => ({ ...a, bgColor: e.target.value }))
                        }
                      />
                      {BG_SWATCHES.map((hex) => (
                        <button
                          key={hex}
                          type="button"
                          disabled={appearance.transparentBg}
                          className={`${styles.swatch} ${
                            !appearance.transparentBg && appearance.bgColor.toLowerCase() === hex
                              ? styles.swatchActive
                              : ""
                          }`}
                          style={{ backgroundColor: hex }}
                          aria-label={c.setBgColor.replace("{hex}", hex)}
                          onClick={() => setAppearance((a) => ({ ...a, bgColor: hex }))}
                        />
                      ))}
                    </div>
                  </div>
                </div>

                <div className={styles.controlsGrid2}>
                  <label className={styles.checkboxLabel}>
                    <Checkbox
                      checked={appearance.transparentBg}
                      onChange={(e) =>
                        setAppearance((a) => ({ ...a, transparentBg: e.target.checked }))
                      }
                    />
                    <span>{c.transparentBg}</span>
                  </label>
                  <label className={styles.checkboxLabel}>
                    <Checkbox
                      checked={appearance.showText}
                      onChange={(e) =>
                        setAppearance((a) => ({ ...a, showText: e.target.checked }))
                      }
                    />
                    <span>{c.showText}</span>
                  </label>
                </div>

                {appearance.showText && (
                  <div className={styles.controlsGrid2}>
                    <div className={styles.sliderField}>
                      <div className={styles.sliderHeader}>
                        <label className={styles.label} htmlFor="ctrl-font-size">{c.fontSize}</label>
                        <span className={styles.sliderValue}>{appearance.fontSize} pt</span>
                      </div>
                      <RangeInput
                        id="ctrl-font-size"
                        min={6}
                        max={22}
                        step={1}
                        value={appearance.fontSize}
                        onChange={(e) =>
                          setAppearance((a) => ({ ...a, fontSize: Number(e.target.value) }))
                        }
                      />
                    </div>

                    <div className={styles.sliderField}>
                      <div className={styles.sliderHeader}>
                        <label className={styles.label} htmlFor="ctrl-text-gap">{c.textSpacing}</label>
                        <span className={styles.sliderValue}>{appearance.textSpacing}</span>
                      </div>
                      <RangeInput
                        id="ctrl-text-gap"
                        min={0}
                        max={10}
                        step={1}
                        value={appearance.textSpacing}
                        onChange={(e) =>
                          setAppearance((a) => ({ ...a, textSpacing: Number(e.target.value) }))
                        }
                      />
                    </div>

                    <CustomSelect
                      label={c.textAlignment}
                      layout="stacked"
                      value={appearance.textAlign}
                      onChange={(v) =>
                        setAppearance((a) => ({
                          ...a,
                          textAlign: v as "left" | "center" | "right",
                        }))
                      }
                      options={[...c.alignOptions]}
                    />

                    <CustomSelect
                      label={c.textPosition}
                      layout="stacked"
                      disabled={!currentFormat.supportsTextPosition}
                      value={currentFormat.supportsTextPosition ? appearance.textPosition : "bottom"}
                      onChange={(v) =>
                        setAppearance((a) => ({
                          ...a,
                          textPosition: v as "bottom" | "top",
                        }))
                      }
                      options={[...c.positionOptions]}
                    />
                  </div>
                )}
              </div>
            </Accordion>
          </section>

          {/* Right Panel — Live Preview & Export */}
          <section className={styles.previewColumn} aria-label={c.previewAria}>
            <div className={styles.panel}>
              <div className={styles.previewToolbar}>
                <h2 className={styles.panelTitle}>
                  <span className={styles.geometricAccent} aria-hidden="true" />
                  {c.livePreview}
                </h2>
                <div className={styles.zoomGroup}>
                  <ActionButton
                    size="sm"
                    iconOnly
                    title={c.zoomOut}
                    onClick={() => {
                      setFitToBox(false);
                      setZoom((z) => Math.max(0.5, Number((z - 0.25).toFixed(2))));
                    }}
                  >
                    <ZoomOut size={14} />
                  </ActionButton>
                  <span className={styles.zoomLabel}>
                    {fitToBox ? c.fit : `${Math.round(zoom * 100)}%`}
                  </span>
                  <ActionButton
                    size="sm"
                    iconOnly
                    title={c.zoomIn}
                    onClick={() => {
                      setFitToBox(false);
                      setZoom((z) => Math.min(2.5, Number((z + 0.25).toFixed(2))));
                    }}
                  >
                    <ZoomIn size={14} />
                  </ActionButton>
                  <ActionButton
                    size="sm"
                    onClick={() => {
                      setFitToBox(true);
                      setZoom(1);
                    }}
                  >
                    {c.fit}
                  </ActionButton>
                  <ActionButton
                    size="sm"
                    iconOnly
                    title={
                      previewSurface === "light"
                        ? c.switchDarkSurface
                        : c.switchLightSurface
                    }
                    onClick={() =>
                      setPreviewSurface((s) => (s === "light" ? "dark" : "light"))
                    }
                  >
                    {previewSurface === "light" ? <Moon size={14} /> : <Sun size={14} />}
                  </ActionButton>
                  <ActionButton
                    size="sm"
                    iconOnly
                    title={c.fullscreenPreview}
                    disabled={!isValid}
                    onClick={() => setFullscreen(true)}
                  >
                    <Maximize2 size={14} />
                  </ActionButton>
                </div>
              </div>

              <div
                className={`${styles.previewStage} ${
                  previewSurface === "light" ? styles.previewStageLight : styles.previewStageDark
                }`}
              >
                {svgDataUrl ? (
                  <img
                    src={svgDataUrl}
                    alt={c.barcodeAlt
                      .replace("{name}", currentFormat.name)
                      .replace("{val}", rendered.validation.normalizedValue)}
                    className={styles.barcodeImage}
                    style={
                      fitToBox
                        ? undefined
                        : { transform: `scale(${zoom})`, maxWidth: "none" }
                    }
                  />
                ) : (
                  <div className={styles.previewEmpty} role="status">
                    <AlertCircle size={28} color="var(--error)" />
                    <strong style={{ color: "var(--text)" }}>{c.cannotRender}</strong>
                    <span>{"error" in rendered ? rendered.error : ""}</span>
                  </div>
                )}
              </div>

              <div className={styles.metaStrip}>
                <div className={styles.metaCell}>
                  <span className={styles.metaLabel}>{c.dimensions}</span>
                  <span className={styles.metaValue}>
                    {isValid ? `${rendered.width} × ${rendered.height} px` : "—"}
                  </span>
                </div>
                <div className={styles.metaCell}>
                  <span className={styles.metaLabel}>{c.formatLabel}</span>
                  <span className={styles.metaValue}>{currentFormat.shortName}</span>
                </div>
                <div className={styles.metaCell}>
                  <span className={styles.metaLabel}>{c.statusLabel}</span>
                  <span
                    className={`${styles.metaValue} ${
                      isValid ? styles.statusValid : styles.statusInvalid
                    }`}
                  >
                    {isValid ? c.valid : c.invalid}
                  </span>
                </div>
              </div>

              {reliabilityWarnings.length > 0 && (
                <div className={styles.field} style={{ gap: "6px" }}>
                  {reliabilityWarnings.map((warn, i) => (
                    <div key={i} className={styles.warningBox}>
                      <AlertTriangle size={15} style={{ flex: "none", marginTop: "2px" }} />
                      <span>{warn}</span>
                    </div>
                  ))}
                </div>
              )}

              {/* Download & Export */}
              <div className={`${styles.exportBox} ${styles.noPrint}`}>
                <div className={styles.controlsGrid3}>
                  <div className={styles.field}>
                    <label className={styles.label} htmlFor="export-filename">
                      {c.filename}
                    </label>
                    <input
                      id="export-filename"
                      type="text"
                      className={styles.textInput}
                      value={filename}
                      onChange={(e) => setFilename(e.target.value)}
                      placeholder="barcode"
                    />
                  </div>
                  <CustomSelect
                    label={c.formatLabel}
                    layout="stacked"
                    value={exportFormat}
                    onChange={(v) => setExportFormat(v as BarcodeExportFormat)}
                    options={[...c.exportFormatOptions]}
                  />
                  <CustomSelect
                    label={c.resolution}
                    layout="stacked"
                    disabled={exportFormat === "svg" || exportFormat === "pdf"}
                    value={exportScale}
                    onChange={setExportScale}
                    options={[...c.resolutionOptions]}
                  />
                </div>

                {appearance.transparentBg && (exportFormat === "jpeg" || exportFormat === "pdf") && (
                  <p className={styles.formatInfoDesc} style={{ fontSize: "12px" }}>
                    {c.transparentWarning.replace("{fmt}", exportFormat.toUpperCase())}
                  </p>
                )}

                <div className={styles.exportActions}>
                  <ActionButton
                    variant="primary"
                    className={styles.primaryBtnGrow}
                    disabled={!isValid}
                    loading={isExporting}
                    onClick={handleDownload}
                  >
                    <Download size={16} />
                    {c.downloadFmt.replace("{fmt}", exportFormat.toUpperCase())}
                  </ActionButton>
                  <ActionButton
                    disabled={!isValid}
                    success={copiedPng}
                    onClick={handleCopyPng}
                  >
                    {copiedPng ? <Check size={15} /> : <Copy size={15} />}
                    {copiedPng ? c.copied : c.copyPng}
                  </ActionButton>
                  <ActionButton
                    disabled={!isValid}
                    onClick={() => window.print()}
                  >
                    <Printer size={15} />
                    {c.print}
                  </ActionButton>
                </div>
              </div>
            </div>
          </section>
        </div>
      )}

      {mode === "bulk" && (
        <BulkGenerator
          defaultFormat={formatId}
          appearance={appearance}
          onNotify={showSnackbar}
        />
      )}

      {mode === "labels" && (
        <PrintLabelDesigner
          formatId={formatId}
          barcodeValue={value}
          appearance={appearance}
          onNotify={showSnackbar}
        />
      )}

      <BarcodeGuide activeFormat={formatId} onUseFormat={handleUseFormatFromGuide} />

      {/* Fullscreen Preview Overlay */}
      {fullscreen && svgDataUrl && (
        <div
          className={`${styles.fullscreenOverlay} ${styles.noPrint}`}
          role="dialog"
          aria-modal="true"
          aria-label={c.fullscreenAria}
          onClick={() => setFullscreen(false)}
        >
          <div className={styles.fullscreenCard} onClick={(e) => e.stopPropagation()}>
            <div className={styles.panelHeader}>
              <h3 className={styles.panelTitle}>
                {currentFormat.name} — {rendered.validation.normalizedValue}
              </h3>
              <ActionButton size="sm" iconOnly title={c.closeFullscreen} onClick={() => setFullscreen(false)}>
                <Minimize2 size={16} />
              </ActionButton>
            </div>
            <div
              className={`${styles.previewStage} ${
                previewSurface === "light" ? styles.previewStageLight : styles.previewStageDark
              }`}
              style={{ minHeight: "360px" }}
            >
              <img
                src={svgDataUrl}
                alt={c.fullscreenAlt.replace("{name}", currentFormat.name)}
                style={{ width: "min(100%, 640px)", height: "auto" }}
              />
            </div>
          </div>
        </div>
      )}

      <Snackbar snackbar={snackbar} onDismiss={dismissSnackbar} />
    </main>
  );
}
