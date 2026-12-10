"use client";

import { BRAND_COLORS } from "../../../lib/brand-colors.ts";
import { useToolFile } from "@/hooks/use-tool-file";

import { trackToolUsed } from "@/lib/browser/analytics";
import { useEffect, useRef, useState } from "react";
import dynamic from "next/dynamic";
import {
  Crop,
  Download,
  LockKeyhole,
  LockKeyholeOpen,
  RotateCcw,
  Upload,
  Square,
  Circle,
  Squircle,
  Heart,
  Star,
  Hexagon,
  Diamond,
} from "lucide-react";
import { RangeInput } from "@/components/ui/range-input";
import { DropArea } from "@/components/ui/drop-area";
import { ToolHeader } from "@/components/cummon/tool-header";
import { ActionButton } from "@/components/ui/action-button";
import { CustomSelect } from "@/components/ui/custom-select";
import { formatBytes } from "@/lib/format/file-size";
import { downloadBlob } from "@/lib/browser/download";
import {
  imageFilename,
  loadImage,
  validateRasterFile,
  validateDimensions,
  type ImageMime,
} from "@/lib/browser/image-codec";
import {
  areaAroundCenter,
  centeredArea,
  fitDimensions,
  pairedDimension,
  pixelArea,
  ratioPresets,
  socialSizePresets,
  type PercentArea,
  type CropShape,
  type SizePresetSelection,
} from "../lib/geometry";
import { useI18n } from "@/lib/i18n/context";
import ui from "@/styles/shared/toolkit.module.css";
import styles from "../styles.module.css";
const ImageEditor = dynamic(() => import("./image-editor"), {
  ssr: false,
  loading: () => <p className={ui.hint}>Loading crop editor…</p>,
});

const SHAPE_ITEMS: {
  value: CropShape;
  label: string;
  icon: React.ComponentType<{ size?: number }>;
  description: string;
}[] = [
  { value: "rectangle", label: "Rectangle", icon: Square, description: "Standard rectangle or square" },
  { value: "circle", label: "Circle", icon: Circle, description: "Circle or oval avatar" },
  { value: "rounded", label: "Rounded", icon: Squircle, description: "Squircle with rounded corners" },
  { value: "heart", label: "Heart", icon: Heart, description: "Heart cutout for stickers and profiles" },
  { value: "star", label: "Star", icon: Star, description: "5-point star cutout" },
  { value: "hexagon", label: "Hexagon", icon: Hexagon, description: "Hexagonal polygon avatar" },
  { value: "diamond", label: "Diamond", icon: Diamond, description: "Rhombus diamond cutout" },
];
type Source = { file: File; url: string; width: number; height: number };
type Result = { blob: Blob; url: string; name: string; width: number; height: number };
export function ResizerWorkspace() {
  const { t } = useI18n();
  const [source, setSource] = useState<Source | null>(null);
  const [crop, setCrop] = useState<PercentArea>({ x: 0, y: 0, width: 100, height: 100 });
  const [sizePreset, setSizePreset] = useState<SizePresetSelection>("custom");
  const [preset, setPreset] = useState("free"),
    [customW, setCustomW] = useState("1"),
    [customH, setCustomH] = useState("1");
  const [width, setWidth] = useState(""),
    [height, setHeight] = useState(""),
    [locked, setLocked] = useState(true);
  const [zoom, setZoom] = useState(100),
    [format, setFormat] = useState<ImageMime>("image/jpeg"),
    [quality, setQuality] = useState(90);
  const [shape, setShape] = useState<CropShape>("rectangle");
  const [cornerRadius, setCornerRadius] = useState(20);
  const [bgColor, setBgColor] = useState<string>("transparent");
  const [loading, setLoading] = useState(false),
    [busy, setBusy] = useState(false);
  const [error, setError] = useState(""),
    [result, setResult] = useState<Result | null>(null);
  const version = useRef(0),
    loadVersion = useRef(0),
    alive = useRef(true);
  useEffect(() => {
    alive.current = true;
    const pendingLoad = loadVersion;
    const pendingExport = version;
    return () => {
      alive.current = false;
      pendingLoad.current++;
      pendingExport.current++;
    };
  }, []);
  useEffect(
    () => () => {
      if (source) URL.revokeObjectURL(source.url);
    },
    [source]
  );
  useEffect(
    () => () => {
      if (result) URL.revokeObjectURL(result.url);
    },
    [result]
  );
  const signature = JSON.stringify([
    source?.url,
    crop,
    width,
    height,
    format,
    quality,
    sizePreset,
    preset,
    customW,
    customH,
    shape,
    cornerRadius,
    bgColor,
  ]);
  useEffect(() => {
    version.current++;
    setResult(null);
  }, [signature]);
  const activeSocialPreset = socialSizePresets.find((p) => p.id === sizePreset);
  const customRatio = Number(customW) / Number(customH);
  const validRatioPart = (value: string) => {
    const number = Number(value);
    return Number.isFinite(number) && number >= 0.01 && number <= 1000;
  };
  const validCustomRatio = validRatioPart(customW) && validRatioPart(customH);
  const aspect = activeSocialPreset
    ? activeSocialPreset.ratio
    : preset === "custom"
      ? validCustomRatio
        ? customRatio
        : undefined
      : ratioPresets.find((p) => p.value === preset)?.ratio;
  let dimensionsError = "";
  try {
    if (source) {
      if (!width.trim() || !height.trim())
        throw new Error("Enter width and height in pixels.");
      validateDimensions(Number(width), Number(height));
      if (preset === "custom" && !aspect)
        throw new Error("Enter custom ratio values between 0.01 and 1,000.");
      const selected = pixelArea(crop, source.width, source.height);
      if (selected.width < 1 || selected.height < 1)
        throw new Error("The crop must contain at least one source pixel.");
    }
  } catch (e) {
    dimensionsError = (e as Error).message;
  }
  function setArea(
    area: PercentArea,
    image = source,
    keepPresetDimensions = Boolean(activeSocialPreset)
  ) {
    if (area.width <= 0 || area.height <= 0) return;
    setCrop(area);
    if (image && locked && !keepPresetDimensions) {
      const pixels = pixelArea(area, image.width, image.height),
        fitted = fitDimensions(
          Number(width) || pixels.width,
          ((Number(width) || pixels.width) * pixels.height) / pixels.width
        );
      setWidth(String(fitted.width));
      setHeight(String(fitted.height));
    }
  }
  async function open(file?: File) {
    if (!file) return;
    const run = ++loadVersion.current;
    setLoading(true);
    setError("");
    let url: string | undefined;
    try {
      await validateRasterFile(file);
      url = URL.createObjectURL(file);
      const img = await loadImage(url);
      if (run !== loadVersion.current || !alive.current) {
        URL.revokeObjectURL(url);
        return;
      }
      const next = { file, url, width: img.naturalWidth, height: img.naturalHeight };
      const dims = fitDimensions(next.width, next.height);
      setSource(next);
      setCrop(centeredArea(next.width, next.height));
      setSizePreset("custom");
      setPreset("free");
      setShape("rectangle");
      setCornerRadius(20);
      setBgColor("transparent");
      setZoom(100);
      setLocked(true);
      setWidth(String(dims.width));
      setHeight(String(dims.height));
    } catch (e) {
      if (url) URL.revokeObjectURL(url);
      if (run === loadVersion.current && alive.current)
        setError(e instanceof Error ? e.message : "Could not load this image.");
    } finally {
      if (run === loadVersion.current && alive.current) setLoading(false);
    }
  }
  function selectSocialPreset(nextId: SizePresetSelection) {
    if (nextId === "custom") {
      setSizePreset("custom");
      return;
    }
    const target = socialSizePresets.find((p) => p.id === nextId);
    if (!target) return;
    setSizePreset(target.id);
    setLocked(true);
    setWidth(String(target.width));
    setHeight(String(target.height));
    if (source) {
      setCrop(areaAroundCenter(source.width, source.height, target.ratio, crop));
    }
  }
  function changePreset(value: string, ratio?: number) {
    setSizePreset("custom");
    setPreset(value);
    if (source) setArea(areaAroundCenter(source.width, source.height, ratio, crop), source, false);
  }
  function dimension(value: string, axis: "width" | "height") {
    setSizePreset("custom");
    if (axis === "width") setWidth(value);
    else setHeight(value);
    if (locked && source) {
      const area = pixelArea(crop, source.width, source.height),
        next = pairedDimension(value, area.width / area.height, axis);
      if (axis === "width") setHeight(next);
      else setWidth(next);
    }
  }
  async function generate() {
    if (!source || busy || dimensionsError) return;
    const run = ++version.current;
    setBusy(true);
    setError("");
    setResult(null);
    try {
      const { exportCrop } = await import("../lib/export-image");
      const blob = await exportCrop(
        source.url,
        crop,
        Number(width),
        Number(height),
        format,
        quality,
        shape,
        cornerRadius,
        bgColor
      );
      if (run !== version.current || !alive.current) return;
      setResult({
        blob,
        url: URL.createObjectURL(blob),
        name: imageFilename(source.file.name, format),
        width: Number(width),
        height: Number(height),
      });
      trackToolUsed("image-resizer");
    } catch (e) {
      if (run === version.current && alive.current)
        setError(e instanceof Error ? e.message : "Could not export this image.");
    } finally {
      if (alive.current) setBusy(false);
    }
  }
  useToolFile("image-resizer", (source) => void open(source));

  return (
    <div className={`workspace-page page-width ${ui.toolkit} ${styles.scope}`}>
      <ToolHeader title={t.imageResizer.title} icon={<Crop size={24} />} />
      <p className={ui.hint}>{t.imageResizer.subtitle}</p>
      <DropArea
        className={ui.section}
        label={t.imageResizer.uploadLabel}
        title={source ? t.imageResizer.replaceTitle : t.imageResizer.dropTitle}
        description={t.imageResizer.dropDescription}
        icon={<Upload size={26} />}
        accept=".jpg,.jpeg,.png,.webp,image/jpeg,image/png,image/webp"
        buttonLabel={source ? t.imageResizer.replaceImage : t.imageResizer.chooseImage}
        buttonIcon={null}
        loading={loading}
        onFiles={(files) => {
          if (files.length > 1) setError(t.imageResizer.oneImageError);
          else void open(files[0]);
        }}
        actions={
          source ? (
            <ActionButton
              onClick={() => {
                loadVersion.current++;
                setLoading(false);
                setSource(null);
                setResult(null);
                setError("");
              }}
            >
              {t.imageResizer.removeImage}
            </ActionButton>
          ) : undefined
        }
      />
      {source ? (
        <div className={`${styles.layout} ${ui.section}`}>
          <section
            className={`${ui.panel} ${ui.stack}`}
            aria-label={t.imageResizer.cropEditorLabel}
          >
            <div className={ui.row}>
              <h2>{t.imageResizer.cropHeading}</h2>
              <ActionButton
                size="sm"
                iconOnly
                aria-label={t.imageResizer.resetCrop}
                tooltip={t.imageResizer.resetCrop}
                onClick={() => {
                  changePreset("free");
                  setShape("rectangle");
                  setCornerRadius(20);
                  setBgColor("transparent");
                  setZoom(100);
                }}
              >
                <RotateCcw size={16} />
              </ActionButton>
            </div>
            <p className={`${ui.hint} ${styles.filename}`}>
              {source.file.name} · {source.width} × {source.height} px ·{" "}
              {formatBytes(source.file.size)}
            </p>
            <ImageEditor
              url={source.url}
              width={source.width}
              height={source.height}
              crop={{ ...crop, unit: "%" }}
              aspect={aspect}
              zoom={zoom}
              shape={shape}
              cornerRadius={cornerRadius}
              onChange={setArea}
            />
            <p className={ui.hint}>{t.imageResizer.cropHint}</p>
            <label className={ui.field}>
              {t.imageResizer.editorZoom} · {zoom}%
              {zoom === 100 ? ` · ${t.imageResizer.fitLabel}` : ""}
              <RangeInput
                min={100}
                max={250}
                step={10}
                value={zoom}
                onChange={(e) => setZoom(Number(e.target.value))}
              />
            </label>
            <p className={ui.hint}>{t.imageResizer.zoomHint}</p>
          </section>
          <section
            className={`${ui.panel} ${ui.stack}`}
            aria-label={t.imageResizer.settingsLabel}
          >
            <h2>{t.imageResizer.sizeAndOutput}</h2>

            {/* Social media presets */}
            <div className={ui.field}>
              <span id="social-presets-label">{t.imageResizer.socialGroupLabel}</span>
              <div
                className={styles.socialPresetGrid}
                role="radiogroup"
                aria-labelledby="social-presets-label"
              >
                {socialSizePresets.map((item) => {
                  const active = sizePreset === item.id;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      role="radio"
                      aria-checked={active}
                      className={`${styles.socialPresetBtn} ${
                        active ? styles.socialPresetBtnActive : ""
                      }`}
                      onClick={() => selectSocialPreset(item.id)}
                    >
                      <span className={styles.socialPresetName}>
                        {t.imageResizer.socialPresets[item.id]}
                      </span>
                      <span className={styles.socialPresetDims}>
                        {item.width} × {item.height} px
                      </span>
                    </button>
                  );
                })}
                <button
                  type="button"
                  role="radio"
                  aria-checked={sizePreset === "custom"}
                  className={`${styles.socialPresetBtn} ${
                    sizePreset === "custom" ? styles.socialPresetBtnActive : ""
                  }`}
                  onClick={() => selectSocialPreset("custom")}
                >
                  <span className={styles.socialPresetName}>
                    {t.imageResizer.socialPresets.custom}
                  </span>
                  <span className={styles.socialPresetDims}>
                    {width && height
                      ? `${width} × ${height} px`
                      : t.imageResizer.socialPresets.customHint}
                  </span>
                </button>
              </div>
            </div>

            {/* Shape selection */}
            <div className={ui.field}>
              <span>Crop shape</span>
              <div className={styles.shapeGrid}>
                {SHAPE_ITEMS.map((item) => {
                  const Icon = item.icon;
                  return (
                    <button
                      key={item.value}
                      type="button"
                      className={`${styles.shapeBtn} ${
                        shape === item.value ? styles.shapeBtnActive : ""
                      }`}
                      onClick={() => setShape(item.value)}
                      title={item.description}
                      aria-label={item.label}
                      aria-pressed={shape === item.value}
                    >
                      <Icon size={18} />
                      <span>{item.label}</span>
                    </button>
                  );
                })}
              </div>
            </div>

            {shape === "rounded" && (
              <label className={ui.field}>
                Corner roundness · {cornerRadius}%
                <RangeInput
                  min={5}
                  max={50}
                  step={1}
                  value={cornerRadius}
                  onChange={(e) => setCornerRadius(Number(e.target.value))}
                />
              </label>
            )}

            {shape !== "rectangle" && aspect !== 1 && (
              <div className={styles.aspectTip}>
                <span>{t.imageResizer.symmetricTip}</span>
                <button
                  type="button"
                  className={styles.aspectTipBtn}
                  onClick={() => changePreset("square", 1)}
                >
                  {t.imageResizer.setSquare}
                </button>
              </div>
            )}

            {shape !== "rectangle" && (
              <div className={ui.field}>
                <span>Background fill</span>
                <div className={styles.bgOptions}>
                  {format !== "image/jpeg" && (
                    <button
                      type="button"
                      className={`${styles.bgBtn} ${
                        bgColor === "transparent" ? styles.bgBtnActive : ""
                      }`}
                      onClick={() => setBgColor("transparent")}
                    >
                      Transparent
                    </button>
                  )}
                  <button
                    type="button"
                    className={`${styles.bgBtn} ${
                      bgColor === BRAND_COLORS.surface ? styles.bgBtnActive : ""
                    }`}
                    onClick={() => setBgColor(BRAND_COLORS.surface)}
                  >
                    White
                  </button>
                  <button
                    type="button"
                    className={`${styles.bgBtn} ${
                      bgColor === BRAND_COLORS.ink ? styles.bgBtnActive : ""
                    }`}
                    onClick={() => setBgColor(BRAND_COLORS.ink)}
                  >
                    Black
                  </button>
                  <label className={styles.customColorWrap} title="Custom background color">
                    <input
                      type="color"
                      value={bgColor === "transparent" ? BRAND_COLORS.surface : bgColor}
                      onChange={(e) => setBgColor(e.target.value)}
                      className={styles.colorPicker}
                    />
                    <span>Custom</span>
                  </label>
                </div>
                <p className={ui.hint}>
                  {format === "image/jpeg"
                    ? "JPG fills areas outside the shape with this background color."
                    : "Transparent is recommended for PNG and WebP shape cutouts."}
                </p>
              </div>
            )}

            <CustomSelect
              label={t.imageResizer.cropAspectRatio}
              value={activeSocialPreset ? "social" : preset}
              onChange={(v) => {
                if (v === "social") return;
                changePreset(
                  v,
                  v === "custom"
                    ? validCustomRatio
                      ? customRatio
                      : 1
                    : ratioPresets.find((p) => p.value === v)?.ratio
                );
              }}
              options={[
                ...(activeSocialPreset
                  ? [
                      {
                        value: "social",
                        label: `${t.imageResizer.socialPresets[activeSocialPreset.id]} (${activeSocialPreset.width} × ${activeSocialPreset.height})`,
                      },
                    ]
                  : []),
                ...ratioPresets.map((p) => ({ value: p.value, label: p.label })),
              ]}
            />
            {!activeSocialPreset && preset === "custom" && (
              <div className={ui.row}>
                <label className={ui.field}>
                  {t.imageResizer.ratioWidth}
                  <input
                    type="number"
                    min={0.01}
                    max={1000}
                    step="any"
                    value={customW}
                    onChange={(e) => {
                      setCustomW(e.target.value);
                      const r = Number(e.target.value) / Number(customH);
                      if (validRatioPart(e.target.value) && validRatioPart(customH))
                        setArea(centeredArea(source.width, source.height, r));
                    }}
                  />
                </label>
                <label className={ui.field}>
                  {t.imageResizer.ratioHeight}
                  <input
                    type="number"
                    min={0.01}
                    max={1000}
                    step="any"
                    value={customH}
                    onChange={(e) => {
                      setCustomH(e.target.value);
                      const r = Number(customW) / Number(e.target.value);
                      if (validRatioPart(customW) && validRatioPart(e.target.value))
                        setArea(centeredArea(source.width, source.height, r));
                    }}
                  />
                </label>
              </div>
            )}
            <p className={ui.hint}>{t.imageResizer.aspectPrintNote}</p>
            <div className={ui.row}>
              <label className={ui.field}>
                {t.imageResizer.widthPx}
                <input
                  type="number"
                  min={1}
                  max={8192}
                  step={1}
                  value={width}
                  onChange={(e) => dimension(e.target.value, "width")}
                />
              </label>
              <label className={ui.field}>
                {t.imageResizer.heightPx}
                <input
                  type="number"
                  min={1}
                  max={8192}
                  step={1}
                  value={height}
                  onChange={(e) => dimension(e.target.value, "height")}
                />
              </label>
            </div>
            <ActionButton
              aria-pressed={locked}
              onClick={() => {
                setLocked(!locked);
                if (!locked) {
                  const a = pixelArea(crop, source.width, source.height);
                  setHeight(pairedDimension(width, a.width / a.height, "width"));
                }
              }}
            >
              {locked ? <LockKeyhole size={15} /> : <LockKeyholeOpen size={15} />}
              {locked ? t.imageResizer.ratioLocked : t.imageResizer.ratioUnlocked}
            </ActionButton>
            <p className={ui.hint}>
              {locked
                ? t.imageResizer.ratioLockedHint
                : t.imageResizer.ratioUnlockedHint}{" "}
              {t.imageResizer.maxDimensionsHint}
            </p>
            <CustomSelect
              label={t.imageResizer.outputFormat}
              value={format}
              onChange={(v) => setFormat(v as ImageMime)}
              options={[
                { value: "image/jpeg", label: "JPG" },
                { value: "image/png", label: "PNG" },
                { value: "image/webp", label: "WebP" },
              ]}
            />
            <label className={ui.field}>
              {t.imageResizer.quality} · {quality}%
              <RangeInput
                min={10}
                max={100}
                value={quality}
                disabled={format === "image/png"}
                onChange={(e) => setQuality(Number(e.target.value))}
              />
            </label>
            <p className={ui.hint}>{t.imageResizer.formatHint}</p>
            {dimensionsError && (
              <p className={`${ui.hint} ${ui.error}`} role="alert">
                {dimensionsError}
              </p>
            )}
            <ActionButton
              variant="primary"
              loading={busy}
              disabled={!!dimensionsError || loading}
              onClick={() => void generate()}
            >
              {t.imageResizer.generateImage}
            </ActionButton>
            {result && (
              <div className={styles.result} aria-live="polite">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={result.url} alt="Exported crop preview" />
                <p className={ui.hint}>
                  {result.width} × {result.height} px · {formatBytes(result.blob.size)} ·{" "}
                  {result.name}
                </p>
                <ActionButton
                  variant="primary"
                  onClick={() => downloadBlob(result.blob, result.name)}
                >
                  <Download size={15} />
                  {t.imageResizer.downloadImage}
                </ActionButton>
              </div>
            )}
          </section>
        </div>
      ) : (
        <section className={`${ui.panel} ${ui.section} ${ui.stack}`}>
          <h2>{t.imageResizer.emptyTitle}</h2>
          <p className={ui.hint}>{t.imageResizer.emptyBody}</p>
        </section>
      )}
      {error && (
        <p role="alert" className={`${ui.notice} ${ui.error}`}>
          {error}
        </p>
      )}
      <p className={`${ui.hint} ${ui.section}`}>{t.imageResizer.localNotice}</p>
    </div>
  );
}
