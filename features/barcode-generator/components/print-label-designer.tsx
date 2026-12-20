"use client";
/* eslint-disable @next/next/no-img-element -- Local SVG data URLs stay in browser. */

import { TextField } from "@/components/ui/text-field";
import { BRAND_COLORS } from "../../../lib/brand-colors.ts";

import React, { useMemo, useState } from "react";
import { AlertTriangle, FileDown, Printer } from "lucide-react";
import { type BarcodeFormatId } from "../lib/formats";
import { type BarcodeAppearanceOptions, renderBarcodeSvg } from "../lib/render";
import {
  computeLabelSheetLayout,
  DEFAULT_LABEL_CONFIG,
  exportLabelSheetPdf,
  PAPER_PRESETS,
  type LabelLayoutTemplate,
  type LabelSheetConfig,
  type PaperPresetId,
} from "../lib/labels";
import { downloadBlob } from "@/lib/browser/download";
import { CustomSelect } from "@/components/ui/custom-select";
import { NumberInput } from "@/components/ui/number-input";
import { Checkbox } from "@/components/ui/checkbox";
import { ActionButton } from "@/components/ui/action-button";
import { useI18n } from "@/lib/i18n/context";
import styles from "../styles.module.css";

interface PrintLabelDesignerProps {
  formatId: BarcodeFormatId;
  barcodeValue: string;
  appearance: BarcodeAppearanceOptions;
  onNotify: (message: string, variant?: "success" | "error" | "info") => void;
}

export function PrintLabelDesigner({
  formatId,
  barcodeValue,
  appearance,
  onNotify,
}: PrintLabelDesignerProps) {
  const { t } = useI18n();
  const c = t.barcodeGenerator.printLabel;
  const [config, setConfig] = useState<LabelSheetConfig>(DEFAULT_LABEL_CONFIG);
  const [isExportingPdf, setIsExportingPdf] = useState(false);

  const metrics = useMemo(() => computeLabelSheetLayout(config), [config]);

  const renderedBarcode = useMemo(() => {
    if (!config.showBarcode) return null;
    const res = renderBarcodeSvg(formatId, barcodeValue, {
      ...appearance,
      transparentBg: false,
      bgColor: BRAND_COLORS.surface,
    });
    if ("error" in res) return { error: res.error };
    return {
      url: `data:image/svg+xml;charset=utf-8,${encodeURIComponent(res.svg)}`,
    };
  }, [config.showBarcode, formatId, barcodeValue, appearance]);

  const handlePresetChange = (presetId: PaperPresetId) => {
    const preset = PAPER_PRESETS.find((p) => p.id === presetId);
    if (!preset) return;
    setConfig((prev) => {
      if (preset.id === "thermal-4x6") {
        return {
          ...prev,
          paperPreset: preset.id,
          paperWidthMm: preset.widthMm,
          paperHeightMm: preset.heightMm,
          columns: 1,
          rows: 1,
          labelWidthMm: 92,
          labelHeightMm: 140,
          marginTopMm: 6,
          marginLeftMm: 4.8,
          copies: 1,
          startPosition: 1,
        };
      }
      if (preset.id === "thermal-2x1") {
        return {
          ...prev,
          paperPreset: preset.id,
          paperWidthMm: preset.widthMm,
          paperHeightMm: preset.heightMm,
          columns: 1,
          rows: 1,
          labelWidthMm: 46,
          labelHeightMm: 21,
          marginTopMm: 2.2,
          marginLeftMm: 2.4,
          copies: 1,
          startPosition: 1,
        };
      }
      return {
        ...prev,
        paperPreset: preset.id,
        paperWidthMm: preset.widthMm,
        paperHeightMm: preset.heightMm,
      };
    });
  };

  const handleExportPdf = async () => {
    setIsExportingPdf(true);
    try {
      const blob = await exportLabelSheetPdf({
        config,
        formatId,
        barcodeValue,
        appearance,
      });
      downloadBlob(blob, `barcode-labels-${config.paperPreset}.pdf`);
      onNotify(c.pdfExported, "success");
    } catch (err) {
      onNotify(err instanceof Error ? err.message : c.pdfFailed, "error");
    } finally {
      setIsExportingPdf(false);
    }
  };

  // Scale paper preview cleanly to fit container width (~420px max)
  const previewScale = Math.min(2.2, 420 / Math.max(40, config.paperWidthMm));
  const firstPageCells = metrics.cells.filter((cell) => cell.pageIndex === 0);

  return (
    <div className={styles.layoutGrid}>
      {/* Left: Label Configuration */}
      <div className={`${styles.panel} ${styles.noPrint}`}>
        <div className={styles.panelHeader}>
          <h2 className={styles.panelTitle}>
            <span className={styles.geometricAccent} aria-hidden="true" />
            {c.setupTitle}
          </h2>
        </div>

        <div className={styles.controlsGrid2}>
          <CustomSelect
            label={c.paperLayout}
            layout="stacked"
            value={config.paperPreset}
            onChange={(v) => handlePresetChange(v as PaperPresetId)}
            options={PAPER_PRESETS.map((p) => ({ value: p.id, label: p.name }))}
          />
          <CustomSelect
            label={c.labelTemplate}
            layout="stacked"
            value={config.template}
            onChange={(v) =>
              setConfig((prev) => ({ ...prev, template: v as LabelLayoutTemplate }))
            }
            options={[...c.templateOptions]}
          />
        </div>

        {config.paperPreset === "custom" && (
          <div className={styles.controlsGrid2}>
            <div className={styles.field}>
              <label className={styles.label} htmlFor="paper-w">
                {c.paperWidth}
              </label>
              <NumberInput
                id="paper-w"
                className={styles.textInput}
                min={20}
                max={600}
                value={config.paperWidthMm}
                onChange={(e) =>
                  setConfig((prev) => ({
                    ...prev,
                    paperWidthMm: Number(e.target.value) || 210,
                  }))
                }
              />
            </div>
            <div className={styles.field}>
              <label className={styles.label} htmlFor="paper-h">
                {c.paperHeight}
              </label>
              <NumberInput
                id="paper-h"
                className={styles.textInput}
                min={20}
                max={600}
                value={config.paperHeightMm}
                onChange={(e) =>
                  setConfig((prev) => ({
                    ...prev,
                    paperHeightMm: Number(e.target.value) || 297,
                  }))
                }
              />
            </div>
          </div>
        )}

        <div className={styles.controlsGrid3}>
          <div className={styles.field}>
            <label className={styles.label} htmlFor="lbl-w">
              {c.labelWidth}
            </label>
            <NumberInput
              id="lbl-w"
              className={styles.textInput}
              min={15}
              max={300}
              value={config.labelWidthMm}
              onChange={(e) =>
                setConfig((prev) => ({
                  ...prev,
                  labelWidthMm: Number(e.target.value) || 40,
                }))
              }
            />
          </div>
          <div className={styles.field}>
            <label className={styles.label} htmlFor="lbl-h">
              {c.labelHeight}
            </label>
            <NumberInput
              id="lbl-h"
              className={styles.textInput}
              min={10}
              max={300}
              value={config.labelHeightMm}
              onChange={(e) =>
                setConfig((prev) => ({
                  ...prev,
                  labelHeightMm: Number(e.target.value) || 25,
                }))
              }
            />
          </div>
          <CustomSelect
            label={c.alignment}
            layout="stacked"
            value={config.align}
            onChange={(v) =>
              setConfig((prev) => ({ ...prev, align: v as "left" | "center" | "right" }))
            }
            options={[...c.alignOptions]}
          />
          <div className={styles.field}>
            <label className={styles.label} htmlFor="lbl-cols">
              {c.columns}
            </label>
            <NumberInput
              id="lbl-cols"
              className={styles.textInput}
              min={1}
              max={12}
              value={config.columns}
              onChange={(e) =>
                setConfig((prev) => ({ ...prev, columns: Number(e.target.value) || 1 }))
              }
            />
          </div>
          <div className={styles.field}>
            <label className={styles.label} htmlFor="lbl-rows">
              {c.rows}
            </label>
            <NumberInput
              id="lbl-rows"
              className={styles.textInput}
              min={1}
              max={30}
              value={config.rows}
              onChange={(e) =>
                setConfig((prev) => ({ ...prev, rows: Number(e.target.value) || 1 }))
              }
            />
          </div>
          <div className={styles.field}>
            <label className={styles.label} htmlFor="lbl-copies">
              {c.copies}
            </label>
            <NumberInput
              id="lbl-copies"
              className={styles.textInput}
              min={1}
              max={500}
              value={config.copies}
              onChange={(e) =>
                setConfig((prev) => ({ ...prev, copies: Number(e.target.value) || 1 }))
              }
            />
          </div>
          <div className={styles.field}>
            <label className={styles.label} htmlFor="lbl-gapx">
              {c.hSpacing}
            </label>
            <NumberInput
              id="lbl-gapx"
              className={styles.textInput}
              min={0}
              max={40}
              value={config.gapXMm}
              onChange={(e) =>
                setConfig((prev) => ({ ...prev, gapXMm: Number(e.target.value) || 0 }))
              }
            />
          </div>
          <div className={styles.field}>
            <label className={styles.label} htmlFor="lbl-gapy">
              {c.vSpacing}
            </label>
            <NumberInput
              id="lbl-gapy"
              className={styles.textInput}
              min={0}
              max={40}
              value={config.gapYMm}
              onChange={(e) =>
                setConfig((prev) => ({ ...prev, gapYMm: Number(e.target.value) || 0 }))
              }
            />
          </div>
          <div className={styles.field}>
            <label className={styles.label} htmlFor="lbl-start">
              {c.startSlot}
            </label>
            <NumberInput
              id="lbl-start"
              className={styles.textInput}
              min={1}
              max={metrics.labelsPerPage}
              value={config.startPosition}
              onChange={(e) =>
                setConfig((prev) => ({
                  ...prev,
                  startPosition: Number(e.target.value) || 1,
                }))
              }
            />
          </div>
          <div className={styles.field}>
            <label className={styles.label} htmlFor="lbl-mtop">
              {c.topMargin}
            </label>
            <NumberInput
              id="lbl-mtop"
              className={styles.textInput}
              min={0}
              max={60}
              value={config.marginTopMm}
              onChange={(e) =>
                setConfig((prev) => ({
                  ...prev,
                  marginTopMm: Number(e.target.value) || 0,
                }))
              }
            />
          </div>
          <div className={styles.field}>
            <label className={styles.label} htmlFor="lbl-mleft">
              {c.leftMargin}
            </label>
            <NumberInput
              id="lbl-mleft"
              className={styles.textInput}
              min={0}
              max={60}
              value={config.marginLeftMm}
              onChange={(e) =>
                setConfig((prev) => ({
                  ...prev,
                  marginLeftMm: Number(e.target.value) || 0,
                }))
              }
            />
          </div>
        </div>

        <div className={styles.panelHeader} style={{ paddingTop: "8px" }}>
          <h3 className={styles.panelTitle}>{c.labelContent}</h3>
          <label className={styles.checkboxLabel}>
            <Checkbox
              checked={config.showBarcode}
              onChange={(e) =>
                setConfig((prev) => ({ ...prev, showBarcode: e.target.checked }))
              }
            />
            <span>{c.includeBarcode}</span>
          </label>
        </div>

        <div className={styles.controlsGrid2}>
          <div className={styles.field}>
            <TextField
              id="lbl-prod"
              className={styles.textInput}
              value={config.productName}
              onChange={(e) =>
                setConfig((prev) => ({ ...prev, productName: e.target.value }))
              }
              label={c.productName}
            />
          </div>
          <div className={styles.field}>
            <TextField
              id="lbl-sku"
              className={styles.textInput}
              value={config.sku}
              onChange={(e) => setConfig((prev) => ({ ...prev, sku: e.target.value }))}
              label={c.sku}
            />
          </div>
          <div className={styles.field}>
            <TextField
              id="lbl-price"
              className={styles.textInput}
              value={config.price}
              onChange={(e) => setConfig((prev) => ({ ...prev, price: e.target.value }))}
              label={c.price}
            />
          </div>
          <div className={styles.field}>
            <TextField
              id="lbl-custom"
              className={styles.textInput}
              placeholder={c.customPlaceholder}
              value={config.customText}
              onChange={(e) =>
                setConfig((prev) => ({ ...prev, customText: e.target.value }))
              }
              label={c.customText}
            />
          </div>
        </div>
      </div>

      {/* Right: Paper Preview & Export */}
      <div className={styles.previewColumn}>
        <div className={styles.panel}>
          <div className={styles.panelHeader}>
            <h2 className={styles.panelTitle}>
              <span className={styles.geometricAccent} aria-hidden="true" />
              {c.printPreview.replace("{pages}", String(metrics.totalPages))}
            </h2>
          </div>

          <div className={styles.metaStrip}>
            <div className={styles.metaCell}>
              <span className={styles.metaLabel}>{c.perPage}</span>
              <span className={styles.metaValue}>{metrics.labelsPerPage}</span>
            </div>
            <div className={styles.metaCell}>
              <span className={styles.metaLabel}>{c.totalLabels}</span>
              <span className={styles.metaValue}>{metrics.totalLabels}</span>
            </div>
            <div className={styles.metaCell}>
              <span className={styles.metaLabel}>{c.paperMm}</span>
              <span className={styles.metaValue}>
                {config.paperWidthMm} × {config.paperHeightMm}
              </span>
            </div>
          </div>

          {metrics.overflowWarnings.map((warn, i) => (
            <div key={i} className={styles.warningBox} role="status">
              <AlertTriangle size={16} style={{ flex: "none", marginTop: "2px" }} />
              <span>{warn}</span>
            </div>
          ))}

          {renderedBarcode && "error" in renderedBarcode && (
            <div className={styles.errorBox} role="alert">
              <span>
                {c.barcodeErrorPrefix} {renderedBarcode.error}
              </span>
            </div>
          )}

          <div className={styles.labelSheetStage}>
            <div
              className={styles.paperSheet}
              style={{
                width: `${config.paperWidthMm * previewScale}px`,
                height: `${config.paperHeightMm * previewScale}px`,
              }}
              aria-label={c.sheetPreviewAria}
            >
              {firstPageCells.map((cell) => (
                <div
                  key={cell.copyIndex}
                  className={styles.labelCell}
                  style={{
                    left: `${cell.xMm * previewScale}px`,
                    top: `${cell.yMm * previewScale}px`,
                    width: `${config.labelWidthMm * previewScale}px`,
                    height: `${config.labelHeightMm * previewScale}px`,
                    textAlign: config.align,
                    alignItems:
                      config.align === "left"
                        ? "flex-start"
                        : config.align === "right"
                          ? "flex-end"
                          : "center",
                  }}
                >
                  {config.template !== "minimal" && config.productName && (
                    <span
                      className={styles.labelCellText}
                      style={{
                        fontSize: `${Math.max(6, 3.2 * previewScale)}px`,
                        fontWeight: 700,
                      }}
                    >
                      {config.productName}
                    </span>
                  )}
                  {config.template !== "minimal" && (config.sku || config.price) && (
                    <span
                      className={styles.labelCellText}
                      style={{
                        fontSize: `${Math.max(5, 2.6 * previewScale)}px`,
                        color: "var(--muted)",
                      }}
                    >
                      {[config.sku, config.price].filter(Boolean).join(" · ")}
                    </span>
                  )}
                  {renderedBarcode && "url" in renderedBarcode && (
                    <img
                      src={renderedBarcode.url}
                      alt=""
                      style={{
                        maxWidth: "94%",
                        maxHeight: "62%",
                        objectFit: "contain",
                        marginTop: "2px",
                      }}
                    />
                  )}
                  {config.customText && (
                    <span
                      className={styles.labelCellText}
                      style={{
                        fontSize: `${Math.max(5, 2.4 * previewScale)}px`,
                        color: "var(--muted)",
                      }}
                    >
                      {config.customText}
                    </span>
                  )}
                </div>
              ))}
            </div>
          </div>

          <div className={styles.warningBox}>
            <span>
              {c.printTip1}
              <strong>{c.printTipScale}</strong>
              {c.printTip2}
            </span>
          </div>

          <div className={styles.exportActions}>
            <ActionButton
              variant="primary"
              className={styles.primaryBtnGrow}
              loading={isExportingPdf}
              onClick={handleExportPdf}
            >
              <FileDown size={16} />
              {c.exportPdf}
            </ActionButton>
            <ActionButton onClick={() => window.print()}>
              <Printer size={16} />
              {c.printSheet}
            </ActionButton>
          </div>
        </div>
      </div>
    </div>
  );
}
