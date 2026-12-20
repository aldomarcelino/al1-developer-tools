"use client";

import { useState } from "react";
import { Check, Copy, Download, FileCode2 } from "lucide-react";
import { ActionButton } from "@/components/ui/action-button";
import { Checkbox } from "@/components/ui/checkbox";
import { SegmentedTabs } from "@/components/ui/segmented-tabs";
import { useI18n } from "@/lib/i18n/context";
import {
  formatPaletteForCopy,
  generatePaletteCsv,
  generatePaletteSvg,
  renderPalettePngBlob,
  type CopyFormatId,
} from "../lib/palette-export";
import type { ExtractedSwatch } from "../lib/palette-extractor";
import type { LoadedImageAsset } from "../lib/image-loader";
import local from "../styles.module.css";

interface PaletteExportSectionProps {
  swatches: ExtractedSwatch[];
  asset: LoadedImageAsset;
  copiedValue: string;
  onCopy: (text: string) => void;
  onDownloadNotify: (format: string) => void;
}

function triggerDownload(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export function PaletteExportSection({
  swatches,
  asset,
  copiedValue,
  onCopy,
  onDownloadNotify,
}: PaletteExportSectionProps) {
  const { t } = useI18n();
  const copy = t.imageColorPicker;

  const [copyFormat, setCopyFormat] = useState<CopyFormatId>("css");
  const [includeImage, setIncludeImage] = useState(true);
  const [exportingPng, setExportingPng] = useState(false);

  const formattedCode = formatPaletteForCopy(swatches, copyFormat);
  const isCopied = copiedValue === formattedCode && formattedCode.length > 0;
  const baseName = asset.fileName.replace(/\.[^.]+$/, "") || "palette";

  const handleDownloadPng = async () => {
    setExportingPng(true);
    try {
      const blob = await renderPalettePngBlob(swatches, {
        title: baseName,
        sourceCanvas: includeImage ? asset.canvas : null,
      });
      triggerDownload(blob, `${baseName}-palette.png`);
      onDownloadNotify("PNG");
    } finally {
      setExportingPng(false);
    }
  };

  const handleDownloadSvg = () => {
    const svg = generatePaletteSvg(swatches, {
      title: baseName,
      imageDataUrl: includeImage ? asset.previewDataUrl : null,
    });
    triggerDownload(
      new Blob([svg], { type: "image/svg+xml" }),
      `${baseName}-palette.svg`
    );
    onDownloadNotify("SVG");
  };

  const handleDownloadJson = () => {
    const json = formatPaletteForCopy(swatches, "json");
    triggerDownload(
      new Blob([json], { type: "application/json" }),
      `${baseName}-palette.json`
    );
    onDownloadNotify("JSON");
  };

  const handleDownloadCss = () => {
    const css = formatPaletteForCopy(swatches, "css");
    triggerDownload(new Blob([css], { type: "text/css" }), `${baseName}-palette.css`);
    onDownloadNotify("CSS");
  };

  const handleDownloadCsv = () => {
    const csv = generatePaletteCsv(swatches);
    triggerDownload(new Blob([csv], { type: "text/csv" }), `${baseName}-palette.csv`);
    onDownloadNotify("CSV");
  };

  return (
    <section className={local.card} aria-label={copy.copyAndExport}>
      <div className={local.cardHeader}>
        <h2 className={local.cardTitle}>
          <FileCode2 size={17} />
          {copy.copyAndExport}
        </h2>
        <label
          style={{
            display: "inline-flex",
            alignItems: "center",
            gap: "6px",
            fontSize: "12px",
            fontWeight: 600,
            cursor: "pointer",
          }}
        >
          <Checkbox
            checked={includeImage}
            onChange={(e) => setIncludeImage(e.target.checked)}
          />
          <span>{copy.includeImageInCard}</span>
        </label>
      </div>

      <div
        style={{
          display: "flex",
          alignItems: "center",
          justifyContent: "space-between",
          flexWrap: "wrap",
          gap: "10px",
        }}
      >
        <SegmentedTabs
          value={copyFormat}
          onChange={(val) => setCopyFormat(val as CopyFormatId)}
          options={[
            { value: "css", label: "CSS" },
            { value: "tailwind", label: "Tailwind v4" },
            { value: "hex", label: "HEX" },
            { value: "rgb", label: "RGB" },
            { value: "hsl", label: "HSL" },
            { value: "gradient", label: copy.gradientLabel },
            { value: "json", label: "JSON" },
          ]}
        />

        <ActionButton
          type="button"
          variant="primary"
          onClick={() => onCopy(formattedCode)}
        >
          {isCopied ? <Check size={15} /> : <Copy size={15} />}
          {isCopied ? copy.copiedShort : copy.copyPalette}
        </ActionButton>
      </div>

      <pre className={local.codePreview}>
        <code>{formattedCode}</code>
      </pre>

      <div className={local.toolbar}>
        <ActionButton
          type="button"
          variant="secondary"
          onClick={handleDownloadPng}
          disabled={exportingPng}
        >
          <Download size={14} />
          {copy.downloadPng}
        </ActionButton>
        <ActionButton type="button" variant="secondary" onClick={handleDownloadSvg}>
          <Download size={14} />
          {copy.downloadSvg}
        </ActionButton>
        <ActionButton type="button" variant="secondary" onClick={handleDownloadJson}>
          <Download size={14} />
          {copy.downloadJson}
        </ActionButton>
        <ActionButton type="button" variant="secondary" onClick={handleDownloadCss}>
          <Download size={14} />
          {copy.downloadCss}
        </ActionButton>
        <ActionButton type="button" variant="secondary" onClick={handleDownloadCsv}>
          <Download size={14} />
          {copy.downloadCsv}
        </ActionButton>
      </div>
    </section>
  );
}
