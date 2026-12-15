"use client";

import { useToolFile } from "@/hooks/use-tool-file";
import React, { useCallback, useEffect, useState } from "react";
import { Check, Copy, Download, RotateCcw, Shapes, Trash2, Upload } from "lucide-react";
import { BRAND_COLORS } from "@/lib/brand-colors";
import { ToolHeader } from "@/components/cummon/tool-header";
import { ActionButton } from "@/components/ui/action-button";
import { Alert } from "@/components/ui/alert";
import { DropArea } from "@/components/ui/drop-area";
import { RangeInput } from "@/components/ui/range-input";
import { SegmentedTabs } from "@/components/ui/segmented-tabs";
import { Snackbar } from "@/components/ui/snackbar";
import { TextField } from "@/components/ui/text-field";
import { useSnackbar } from "@/hooks/use-snackbar";
import { downloadBlob } from "@/lib/browser/download";
import { createZip } from "@/lib/browser/zip";
import { trackToolUsed } from "@/lib/browser/analytics";
import { useI18n } from "@/lib/i18n/context";
import { buildIcoFromPngs } from "../lib/ico";
import shared from "@/styles/shared/toolkit.module.css";
import s from "../styles.module.css";

const EXPORT_SIZES = [
  { size: 16, name: "favicon-16x16.png" },
  { size: 32, name: "favicon-32x32.png" },
  { size: 48, name: "favicon-48x48.png" },
  { size: 180, name: "apple-touch-icon.png" },
  { size: 192, name: "android-chrome-192x192.png" },
  { size: 512, name: "android-chrome-512x512.png" },
];

const BG_PRESETS = [
  BRAND_COLORS.lime,
  BRAND_COLORS.orange,
  BRAND_COLORS.lilac,
  BRAND_COLORS.green,
  BRAND_COLORS.ink,
] as const;

const HTML_SNIPPET = `<link rel="icon" href="/favicon.ico" sizes="any">
<link rel="icon" type="image/png" sizes="32x32" href="/favicon-32x32.png">
<link rel="icon" type="image/png" sizes="16x16" href="/favicon-16x16.png">
<link rel="apple-touch-icon" sizes="180x180" href="/apple-touch-icon.png">
<link rel="manifest" href="/site.webmanifest">`;

export function FaviconWorkspace() {
  const { t } = useI18n();
  const copy = t.faviconGenerator;

  const [sourceMode, setSourceMode] = useState<"monogram" | "image">("monogram");
  const [text, setText] = useState("R");
  const [appName, setAppName] = useState("Ramupod");
  const [bgColor, setBgColor] = useState(BRAND_COLORS.lime);
  const [fgColor, setFgColor] = useState(BRAND_COLORS.ink);
  const [radiusPct, setRadiusPct] = useState(24);
  const [imageUrl, setImageUrl] = useState<string | null>(null);
  const [imageName, setImageName] = useState<string>("");
  const [previewUrl, setPreviewUrl] = useState<string>("");
  const [copiedHtml, setCopiedHtml] = useState(false);
  const [errorMessage, setErrorMessage] = useState("");
  const { snackbar, showSnackbar, dismissSnackbar } = useSnackbar();

  const renderIconToCanvas = useCallback(
    async (size: number): Promise<HTMLCanvasElement> => {
      const canvas = document.createElement("canvas");
      canvas.width = size;
      canvas.height = size;
      const ctx = canvas.getContext("2d")!;

      const r = (radiusPct / 100) * (size / 2);
      ctx.beginPath();
      ctx.roundRect(0, 0, size, size, r);
      ctx.clip();

      ctx.fillStyle = bgColor;
      ctx.fillRect(0, 0, size, size);

      if (sourceMode === "image" && imageUrl) {
        const img = await new Promise<HTMLImageElement>((resolve, reject) => {
          const el = new Image();
          el.onload = () => resolve(el);
          el.onerror = () => reject(new Error(copy.imageLoadFailed));
          el.src = imageUrl;
        });
        const pad = size * 0.1;
        ctx.drawImage(img, pad, pad, size - pad * 2, size - pad * 2);
      } else {
        ctx.fillStyle = fgColor;
        ctx.font = `800 ${Math.round(size * 0.56)}px Manrope, sans-serif`;
        ctx.textAlign = "center";
        ctx.textBaseline = "middle";
        ctx.fillText(text.slice(0, 2) || "R", size / 2, size / 2 + size * 0.03);
      }
      return canvas;
    },
    [bgColor, copy.imageLoadFailed, fgColor, imageUrl, radiusPct, sourceMode, text]
  );

  useEffect(() => {
    let active = true;
    void renderIconToCanvas(128)
      .then((canvas) => {
        if (active) {
          setPreviewUrl(canvas.toDataURL("image/png"));
          setErrorMessage("");
        }
      })
      .catch((err) => {
        if (active) {
          setErrorMessage(err instanceof Error ? err.message : copy.imageLoadFailed);
        }
      });
    return () => {
      active = false;
    };
  }, [renderIconToCanvas, copy.imageLoadFailed]);

  useEffect(() => {
    return () => {
      if (imageUrl) URL.revokeObjectURL(imageUrl);
    };
  }, [imageUrl]);

  const handleImageFile = (file: File) => {
    if (imageUrl) URL.revokeObjectURL(imageUrl);
    setImageUrl(URL.createObjectURL(file));
    setImageName(file.name);
    setSourceMode("image");
    setErrorMessage("");
    trackToolUsed("favicon-generator");
  };

  const handleRemoveImage = () => {
    if (imageUrl) URL.revokeObjectURL(imageUrl);
    setImageUrl(null);
    setImageName("");
    setSourceMode("monogram");
  };

  const handleReset = () => {
    if (imageUrl) URL.revokeObjectURL(imageUrl);
    setImageUrl(null);
    setImageName("");
    setSourceMode("monogram");
    setText("R");
    setAppName("Ramupod");
    setBgColor(BRAND_COLORS.lime);
    setFgColor(BRAND_COLORS.ink);
    setRadiusPct(24);
    setCopiedHtml(false);
    setErrorMessage("");
    showSnackbar(copy.resetDone, "info");
  };

  const handleCopyHtml = async () => {
    try {
      await navigator.clipboard.writeText(HTML_SNIPPET);
      setCopiedHtml(true);
      trackToolUsed("favicon-generator");
      showSnackbar(copy.htmlCopied, "success");
    } catch {
      showSnackbar(copy.copyFailed, "error");
    }
  };

  const handleDownloadZip = async () => {
    try {
      const files: { name: string; bytes: Uint8Array }[] = [];
      const icoEntries: { width: number; height: number; pngBytes: Uint8Array }[] = [];

      for (const spec of EXPORT_SIZES) {
        const canvas = await renderIconToCanvas(spec.size);
        const blob = await new Promise<Blob>((resolve) =>
          canvas.toBlob((b) => resolve(b!), "image/png")
        );
        const bytes = new Uint8Array(await blob.arrayBuffer());
        files.push({ name: spec.name, bytes });
        if (spec.size <= 48) {
          icoEntries.push({ width: spec.size, height: spec.size, pngBytes: bytes });
        }
      }

      files.push({ name: "favicon.ico", bytes: buildIcoFromPngs(icoEntries) });
      const resolvedName = appName.trim() || "App";
      const manifest = JSON.stringify(
        {
          name: resolvedName,
          short_name: resolvedName,
          icons: [
            { src: "/android-chrome-192x192.png", sizes: "192x192", type: "image/png" },
            { src: "/android-chrome-512x512.png", sizes: "512x512", type: "image/png" },
          ],
          theme_color: bgColor,
          background_color: bgColor,
          display: "standalone",
        },
        null,
        2
      );
      files.push({ name: "site.webmanifest", bytes: new TextEncoder().encode(manifest) });

      const zip = createZip(files);
      downloadBlob(new Blob([zip], { type: "application/zip" }), "ramupod-favicons.zip");
      trackToolUsed("favicon-generator");
      showSnackbar(copy.zipDownloaded, "success");
    } catch (err) {
      const msg = err instanceof Error ? err.message : copy.zipFailed;
      setErrorMessage(msg);
      showSnackbar(msg, "error");
    }
  };

  const tabLabel = copy.tabTitle.replace("{name}", appName.trim() || "App");

  useToolFile("favicon-generator", handleImageFile);

  return (
    <div className={`workspace-page page-width ${shared.toolkit} ${s.shell}`}>
      <ToolHeader
        title={copy.title}
        toolSlug="favicon-generator"
        icon={<Shapes size={22} />}
      />

      <div className={`workspace-toolbar ${s.toolbar}`}>
        <div className="toolbar-group">
          <SegmentedTabs
            size="sm"
            ariaLabel={copy.modeLabel}
            value={sourceMode}
            onChange={(next) => setSourceMode(next)}
            options={[
              { value: "monogram", label: copy.modeMonogram },
              { value: "image", label: copy.modeImage },
            ]}
          />
        </div>

        <div className={`toolbar-group ${s.presetGroup}`}>
          <span className={s.presetLabel}>{copy.presets}</span>
          {BG_PRESETS.map((preset) => {
            const isActive = bgColor.toUpperCase() === preset.toUpperCase();
            return (
              <button
                key={preset}
                type="button"
                className={[s.presetDot, isActive && s.presetDotActive]
                  .filter(Boolean)
                  .join(" ")}
                style={{ backgroundColor: preset }}
                aria-label={preset}
                title={preset}
                onClick={() => {
                  setBgColor(preset);
                  if (preset === BRAND_COLORS.ink) setFgColor(BRAND_COLORS.lime);
                  else if (fgColor === BRAND_COLORS.lime) setFgColor(BRAND_COLORS.ink);
                }}
              />
            );
          })}
          <ActionButton size="sm" variant="ghost" onClick={handleReset}>
            <RotateCcw size={14} aria-hidden="true" />
            {copy.reset}
          </ActionButton>
        </div>
      </div>

      <div className={s.grid}>
        <section className={s.card} aria-label={copy.designSection}>
          <div className={s.cardHeader}>
            <span className={s.sectionPill}>{copy.designSection}</span>
          </div>

          {sourceMode === "image" ? (
            imageUrl ? (
              <div className={s.uploadedRow}>
                <div className={s.uploadedPreview}>
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={imageUrl} alt={imageName} className={s.uploadedThumb} />
                  <span className={s.uploadedLabel}>{imageName}</span>
                </div>
                <ActionButton
                  size="sm"
                  variant="ghost"
                  dangerHover
                  onClick={handleRemoveImage}
                >
                  <Trash2 size={14} aria-hidden="true" />
                  {copy.removeImage}
                </ActionButton>
              </div>
            ) : (
              <DropArea
                variant="compact"
                fileKind="image"
                iconTone="lime"
                accept="image/png,image/jpeg,image/webp,image/svg+xml"
                title={copy.dropTitle}
                description={copy.dropDesc}
                buttonLabel={copy.uploadLogo}
                buttonIcon={<Upload size={14} />}
                privacyLabel={false}
                showBackgroundShapes={false}
                onFiles={(files) => {
                  if (files[0]) handleImageFile(files[0]);
                }}
              />
            )
          ) : (
            <div className={s.row2}>
              <TextField
                variant="basic"
                label={copy.monogramLabel}
                maxLength={2}
                value={text}
                onChange={(e) => setText(e.target.value)}
              />
              <TextField
                variant="basic"
                label={copy.appNameLabel}
                maxLength={40}
                value={appName}
                onChange={(e) => setAppName(e.target.value)}
              />
            </div>
          )}

          {sourceMode === "image" && (
            <TextField
              variant="basic"
              label={copy.appNameLabel}
              maxLength={40}
              value={appName}
              onChange={(e) => setAppName(e.target.value)}
            />
          )}

          <div className={s.row2}>
            <div className={s.colorField}>
              <span className={s.fieldLabel}>{copy.bgColor}</span>
              <div className={s.colorPickerRow}>
                <input
                  type="color"
                  className={s.colorPicker}
                  aria-label={copy.bgColor}
                  value={bgColor}
                  onChange={(e) => setBgColor(e.target.value.toUpperCase())}
                />
                <span className={s.colorHex}>{bgColor.toUpperCase()}</span>
              </div>
            </div>

            {sourceMode === "monogram" && (
              <div className={s.colorField}>
                <span className={s.fieldLabel}>{copy.textColor}</span>
                <div className={s.colorPickerRow}>
                  <input
                    type="color"
                    className={s.colorPicker}
                    aria-label={copy.textColor}
                    value={fgColor}
                    onChange={(e) => setFgColor(e.target.value.toUpperCase())}
                  />
                  <span className={s.colorHex}>{fgColor.toUpperCase()}</span>
                </div>
              </div>
            )}
          </div>

          <div className={s.rangeField}>
            <div className={s.rangeHeader}>
              <span className={s.fieldLabel}>{copy.cornerRadius}</span>
              <span className={s.rangeBadge}>{radiusPct}%</span>
            </div>
            <RangeInput
              min={0}
              max={100}
              value={radiusPct}
              aria-label={copy.cornerRadius}
              onChange={(e) => setRadiusPct(Number(e.target.value))}
            />
          </div>

          <div className={s.codeSection}>
            <div className={s.codeHeader}>
              <span className={s.fieldLabel}>{copy.htmlHeadTags}</span>
              <ActionButton
                size="sm"
                variant="ghost"
                success={copiedHtml && !!snackbar}
                onClick={() => void handleCopyHtml()}
              >
                {copiedHtml && snackbar ? (
                  <Check size={14} aria-hidden="true" />
                ) : (
                  <Copy size={14} aria-hidden="true" />
                )}
                {copiedHtml && snackbar ? copy.copied : copy.copy}
              </ActionButton>
            </div>
            <pre className={s.codeBox}>{HTML_SNIPPET}</pre>
          </div>
        </section>

        <section className={s.card} aria-label={copy.previewSection}>
          <div className={s.cardHeader}>
            <span className={`${s.sectionPill} ${s.sectionPillGreen}`}>
              {copy.livePreviews}
            </span>
          </div>

          <div className={s.previewGrid}>
            {previewUrl &&
              [16, 32, 48, 96].map((sz) => (
                <div key={sz} className={s.previewItem}>
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={previewUrl} alt={`${sz}px`} width={sz} height={sz} />
                  <span className={s.previewSize}>{sz}px</span>
                </div>
              ))}
          </div>

          {previewUrl && (
            <div className={s.tabPreviewGroup}>
              <span className={s.fieldLabel}>{copy.browserTabPreview}</span>
              <div className={s.tabBar}>
                <div className={s.browserTab}>
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={previewUrl} alt="" width={16} height={16} />
                  <span className={s.browserTabTitle}>{tabLabel}</span>
                </div>
              </div>
              <div className={`${s.tabBar} ${s.tabBarDark}`}>
                <div className={s.browserTab}>
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={previewUrl} alt="" width={16} height={16} />
                  <span className={s.browserTabTitle}>{tabLabel}</span>
                </div>
              </div>
            </div>
          )}

          <div className={s.cardFooter}>
            <ActionButton
              variant="primary"
              className={s.downloadBtn}
              onClick={() => void handleDownloadZip()}
            >
              <Download size={15} aria-hidden="true" />
              {copy.downloadZip}
            </ActionButton>
          </div>
        </section>
      </div>

      <Alert variant={errorMessage ? "error" : "info"} className={s.statusAlert}>
        {errorMessage || copy.packageInfo}
      </Alert>

      <Snackbar snackbar={snackbar} onDismiss={dismissSnackbar} />
    </div>
  );
}
