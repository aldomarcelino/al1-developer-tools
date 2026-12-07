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
import { BulkGenerator } from "./bulk-generator";
import { PrintLabelDesigner } from "./print-label-designer";
import { BarcodeGuide } from "./barcode-guide";
import styles from "../styles.module.css";

type WorkspaceMode = "single" | "bulk" | "labels";

const PREFS_STORAGE_KEY = "ramupod-barcode-prefs";
const FG_SWATCHES = ["#191a15", "#0f172a", "#1e3a8a", "#14532d", "#7c2d12"];
const BG_SWATCHES = ["#ffffff", "#f8fafc", "#fefce8", "#f0fdf4"];

export function BarcodeWorkspace() {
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
    showSnackbar("Appearance preferences reset to defaults.", "info");
  };

  const handleDownload = async () => {
    if ("error" in rendered) {
      showSnackbar("Fix invalid barcode input before downloading.", "error");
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
        bgColor: appearance.transparentBg ? "#ffffff" : appearance.bgColor,
        transparentBg: appearance.transparentBg,
      });
      trackToolUsed("barcode-generator");
      showSnackbar(`Downloaded ${exportFormat.toUpperCase()} barcode.`, "success");
    } catch (err) {
      showSnackbar(err instanceof Error ? err.message : "Export failed.", "error");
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
        appearance.transparentBg ? "#ffffff" : appearance.bgColor
      );
      setCopiedPng(true);
      setTimeout(() => setCopiedPng(false), 1800);
      trackToolUsed("barcode-generator");
      showSnackbar("Barcode PNG copied to clipboard.", "success");
    } catch (err) {
      showSnackbar(err instanceof Error ? err.message : "Clipboard copy failed.", "error");
    }
  };

  return (
    <main className={`workspace-page page-width ${styles.workspace}`} ref={workspaceTopRef}>
      <div className={styles.noPrint}>
        <ToolHeader
          title="Barcode Generator"
          toolSlug="barcode-generator"
          icon={<BarcodeIcon size={20} />}
        />
      </div>

      <div className={`${styles.modeBar} ${styles.noPrint}`}>
        <SegmentedTabs<WorkspaceMode>
          ariaLabel="Generation mode"
          value={mode}
          onChange={setMode}
          options={[
            { value: "single", label: "Single Barcode" },
            { value: "bulk", label: "Bulk Generate" },
            { value: "labels", label: "Print Labels" },
          ]}
        />
      </div>

      {mode === "single" && (
        <div className={styles.layoutGrid}>
          {/* Left Panel — Configuration */}
          <section className={`${styles.panel} ${styles.noPrint}`} aria-label="Barcode configuration">
            <div className={styles.panelHeader}>
              <h2 className={styles.panelTitle}>
                <span className={styles.geometricAccent} aria-hidden="true" />
                Configuration
              </h2>
              <ActionButton
                size="sm"
                variant="ghost"
                onClick={handleResetAppearance}
                title="Clear saved preferences and reset appearance"
              >
                <RotateCcw size={14} />
                Reset Defaults
              </ActionButton>
            </div>

            {/* Category filter + Format Selector */}
            <div className={styles.field}>
              <span className={styles.label}>Format Category</span>
              <div className={styles.categoryPills} role="group" aria-label="Barcode category">
                <button
                  type="button"
                  className={`${styles.categoryPill} ${categoryFilter === "all" ? styles.categoryPillActive : ""}`}
                  onClick={() => setCategoryFilter("all")}
                >
                  All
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
              label="Barcode Format"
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
                  <strong>Use case:</strong> {currentFormat.useCase}
                </span>
              </div>
              <div className={styles.formatMetaRow}>
                <span>
                  <strong>Example:</strong> <code>{currentFormat.example}</code>
                </span>
              </div>
            </div>

            {/* Barcode Content */}
            <div className={styles.field}>
              <div className={styles.fieldHeader}>
                <label className={styles.label} htmlFor="barcode-content-input">
                  Barcode Content
                </label>
                <span className={styles.counter}>{value.length} chars</span>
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
                    title="Clear input"
                    onClick={() => setValue("")}
                  >
                    <X size={15} />
                  </ActionButton>
                )}
                <ActionButton
                  iconOnly
                  title="Generate sample data"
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
                      ? `Auto-calculated check digit: ${rendered.validation.checkDigit} (encoded as ${rendered.validation.normalizedValue})`
                      : `Valid check digit: ${rendered.validation.checkDigit}`}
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
                  <label className={styles.label} htmlFor="ctrl-bar-width">Bar Width</label>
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
                  <label className={styles.label} htmlFor="ctrl-height">Height</label>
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
                  <label className={styles.label} htmlFor="ctrl-quiet">Quiet Zone</label>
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
              title="Advanced Appearance & Typography"
              description="Colors, transparency, font size, alignment, and text spacing"
              icon={<SlidersHorizontal size={16} />}
            >
              <div className={styles.field} style={{ gap: "16px" }}>
                <div className={styles.controlsGrid2}>
                  <div className={styles.field}>
                    <label className={styles.label} htmlFor="ctrl-fg-color">
                      Foreground Color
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
                          aria-label={`Set foreground color ${hex}`}
                          onClick={() => setAppearance((a) => ({ ...a, fgColor: hex }))}
                        />
                      ))}
                    </div>
                  </div>

                  <div className={styles.field}>
                    <label className={styles.label} htmlFor="ctrl-bg-color">
                      Background Color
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
                          aria-label={`Set background color ${hex}`}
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
                    <span>Transparent background (SVG & PNG)</span>
                  </label>
                  <label className={styles.checkboxLabel}>
                    <Checkbox
                      checked={appearance.showText}
                      onChange={(e) =>
                        setAppearance((a) => ({ ...a, showText: e.target.checked }))
                      }
                    />
                    <span>Show human-readable text</span>
                  </label>
                </div>

                {appearance.showText && (
                  <div className={styles.controlsGrid2}>
                    <div className={styles.sliderField}>
                      <div className={styles.sliderHeader}>
                        <label className={styles.label} htmlFor="ctrl-font-size">Font Size</label>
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
                        <label className={styles.label} htmlFor="ctrl-text-gap">Text Spacing</label>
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
                      label="Text Alignment"
                      layout="stacked"
                      value={appearance.textAlign}
                      onChange={(v) =>
                        setAppearance((a) => ({
                          ...a,
                          textAlign: v as "left" | "center" | "right",
                        }))
                      }
                      options={[
                        { value: "left", label: "Left" },
                        { value: "center", label: "Center" },
                        { value: "right", label: "Right" },
                      ]}
                    />

                    <CustomSelect
                      label="Text Position"
                      layout="stacked"
                      disabled={!currentFormat.supportsTextPosition}
                      value={currentFormat.supportsTextPosition ? appearance.textPosition : "bottom"}
                      onChange={(v) =>
                        setAppearance((a) => ({
                          ...a,
                          textPosition: v as "bottom" | "top",
                        }))
                      }
                      options={[
                        { value: "bottom", label: "Below Bars" },
                        { value: "top", label: "Above Bars" },
                      ]}
                    />
                  </div>
                )}
              </div>
            </Accordion>
          </section>

          {/* Right Panel — Live Preview & Export */}
          <section className={styles.previewColumn} aria-label="Live barcode preview">
            <div className={styles.panel}>
              <div className={styles.previewToolbar}>
                <h2 className={styles.panelTitle}>
                  <span className={styles.geometricAccent} aria-hidden="true" />
                  Live Preview
                </h2>
                <div className={styles.zoomGroup}>
                  <ActionButton
                    size="sm"
                    iconOnly
                    title="Zoom out"
                    onClick={() => {
                      setFitToBox(false);
                      setZoom((z) => Math.max(0.5, Number((z - 0.25).toFixed(2))));
                    }}
                  >
                    <ZoomOut size={14} />
                  </ActionButton>
                  <span className={styles.zoomLabel}>
                    {fitToBox ? "Fit" : `${Math.round(zoom * 100)}%`}
                  </span>
                  <ActionButton
                    size="sm"
                    iconOnly
                    title="Zoom in"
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
                    Fit
                  </ActionButton>
                  <ActionButton
                    size="sm"
                    iconOnly
                    title={
                      previewSurface === "light"
                        ? "Switch to dark preview surface"
                        : "Switch to light preview surface"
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
                    title="Fullscreen preview"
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
                    alt={`${currentFormat.name} barcode for ${rendered.validation.normalizedValue}`}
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
                    <strong style={{ color: "var(--text)" }}>Cannot render barcode</strong>
                    <span>{"error" in rendered ? rendered.error : ""}</span>
                  </div>
                )}
              </div>

              <div className={styles.metaStrip}>
                <div className={styles.metaCell}>
                  <span className={styles.metaLabel}>Dimensions</span>
                  <span className={styles.metaValue}>
                    {isValid ? `${rendered.width} × ${rendered.height} px` : "—"}
                  </span>
                </div>
                <div className={styles.metaCell}>
                  <span className={styles.metaLabel}>Format</span>
                  <span className={styles.metaValue}>{currentFormat.shortName}</span>
                </div>
                <div className={styles.metaCell}>
                  <span className={styles.metaLabel}>Status</span>
                  <span
                    className={`${styles.metaValue} ${
                      isValid ? styles.statusValid : styles.statusInvalid
                    }`}
                  >
                    {isValid ? "Valid" : "Invalid"}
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
                      Filename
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
                    label="Format"
                    layout="stacked"
                    value={exportFormat}
                    onChange={(v) => setExportFormat(v as BarcodeExportFormat)}
                    options={[
                      { value: "png", label: "PNG (Raster)" },
                      { value: "svg", label: "SVG (Vector)" },
                      { value: "jpeg", label: "JPEG (Raster)" },
                      { value: "pdf", label: "PDF (Document)" },
                    ]}
                  />
                  <CustomSelect
                    label="Resolution"
                    layout="stacked"
                    disabled={exportFormat === "svg" || exportFormat === "pdf"}
                    value={exportScale}
                    onChange={setExportScale}
                    options={[
                      { value: "1", label: "1x (Standard)" },
                      { value: "2", label: "2x (Retina)" },
                      { value: "3", label: "3x (High-Res)" },
                      { value: "4", label: "4x (Print)" },
                    ]}
                  />
                </div>

                {appearance.transparentBg && (exportFormat === "jpeg" || exportFormat === "pdf") && (
                  <p className={styles.formatInfoDesc} style={{ fontSize: "12px" }}>
                    Note: {exportFormat.toUpperCase()} does not support transparency; a solid white
                    background will be used. Choose SVG or PNG for transparent backgrounds.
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
                    Download {exportFormat.toUpperCase()}
                  </ActionButton>
                  <ActionButton
                    disabled={!isValid}
                    success={copiedPng}
                    onClick={handleCopyPng}
                  >
                    {copiedPng ? <Check size={15} /> : <Copy size={15} />}
                    {copiedPng ? "Copied" : "Copy PNG"}
                  </ActionButton>
                  <ActionButton
                    disabled={!isValid}
                    onClick={() => window.print()}
                  >
                    <Printer size={15} />
                    Print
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
          aria-label="Fullscreen barcode preview"
          onClick={() => setFullscreen(false)}
        >
          <div className={styles.fullscreenCard} onClick={(e) => e.stopPropagation()}>
            <div className={styles.panelHeader}>
              <h3 className={styles.panelTitle}>
                {currentFormat.name} — {rendered.validation.normalizedValue}
              </h3>
              <ActionButton size="sm" iconOnly title="Close fullscreen" onClick={() => setFullscreen(false)}>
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
                alt={`${currentFormat.name} fullscreen preview`}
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
