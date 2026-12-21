"use client";

import { ColorPicker } from "@/components/ui/color-picker";
import { BRAND_COLORS } from "../../../lib/brand-colors.ts";
import { useToolFile } from "@/hooks/use-tool-file";

import { trackToolUsed } from "@/lib/browser/analytics";
import { useEffect, useMemo, useRef, useState } from "react";
import dynamic from "next/dynamic";
import {
  Crop,
  ArrowRight,
  ChevronDown,
  Download,
  Image as ImageIcon,
  LockKeyhole,
  LockKeyholeOpen,
  RotateCcw,
  Trash2,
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
import { Alert } from "@/components/ui/alert";
import { CustomSelect } from "@/components/ui/custom-select";
import { SegmentedTabs, type TabOption } from "@/components/ui/segmented-tabs";
import { Snackbar } from "@/components/ui/snackbar";
import { TextField } from "@/components/ui/text-field";
import { useSnackbar } from "@/hooks/use-snackbar";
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
import styles from "../styles.module.css";

const ImageEditor = dynamic(() => import("./image-editor"), {
  ssr: false,
  loading: () => <p className={styles.hint}>Loading crop editor…</p>,
});

const SHAPE_ICONS: {
  value: CropShape;
  icon: React.ComponentType<{ size?: number }>;
}[] = [
  { value: "rectangle", icon: Square },
  { value: "circle", icon: Circle },
  { value: "rounded", icon: Squircle },
  { value: "heart", icon: Heart },
  { value: "star", icon: Star },
  { value: "hexagon", icon: Hexagon },
  { value: "diamond", icon: Diamond },
];

const FORMAT_OPTIONS: readonly TabOption<ImageMime>[] = [
  { value: "image/jpeg", label: "JPG" },
  { value: "image/png", label: "PNG" },
  { value: "image/webp", label: "WebP" },
];

type Source = { file: File; url: string; width: number; height: number };
type Result = { blob: Blob; url: string; name: string; width: number; height: number };

export function ResizerWorkspace() {
  const { t } = useI18n();
  const c = t.imageResizer;

  const [source, setSource] = useState<Source | null>(null);
  const [crop, setCrop] = useState<PercentArea>({ x: 0, y: 0, width: 100, height: 100 });
  const [sizePreset, setSizePreset] = useState<SizePresetSelection>("custom");
  const [preset, setPreset] = useState("free");
  const [customW, setCustomW] = useState("1");
  const [customH, setCustomH] = useState("1");
  const [width, setWidth] = useState("");
  const [height, setHeight] = useState("");
  const [locked, setLocked] = useState(true);
  const [zoom, setZoom] = useState(100);
  const [format, setFormat] = useState<ImageMime>("image/jpeg");
  const [quality, setQuality] = useState(90);
  const [shape, setShape] = useState<CropShape>("rectangle");
  const [cornerRadius, setCornerRadius] = useState(20);
  const [bgColor, setBgColor] = useState<string>("transparent");
  const [loading, setLoading] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [result, setResult] = useState<Result | null>(null);

  const version = useRef(0);
  const loadVersion = useRef(0);
  const alive = useRef(true);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const { snackbar, showSnackbar, dismissSnackbar } = useSnackbar();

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
      const pixels = pixelArea(area, image.width, image.height);
      const fitted = fitDimensions(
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
      showSnackbar(c.loadedNotice.replace("{name}", file.name), "success");
    } catch (e) {
      if (url) URL.revokeObjectURL(url);
      if (run === loadVersion.current && alive.current) {
        const msg = e instanceof Error ? e.message : "Could not load this image.";
        setError(msg);
        showSnackbar(msg, "error");
      }
    } finally {
      if (run === loadVersion.current && alive.current) setLoading(false);
    }
  }

  function selectSocialPreset(nextId: SizePresetSelection) {
    if (nextId === "custom") {
      if (activeSocialPreset) {
        setPreset("custom");
        setCustomW(String(activeSocialPreset.ratio));
        setCustomH("1");
      }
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
    if (source)
      setArea(areaAroundCenter(source.width, source.height, ratio, crop), source, false);
  }

  function dimension(value: string, axis: "width" | "height") {
    selectSocialPreset("custom");
    if (axis === "width") setWidth(value);
    else setHeight(value);
    if (locked && source) {
      const area = pixelArea(crop, source.width, source.height);
      const next = pairedDimension(value, aspect ?? area.width / area.height, axis);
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
      if (run === version.current && alive.current) {
        const msg = e instanceof Error ? e.message : "Could not export this image.";
        setError(msg);
        showSnackbar(msg, "error");
      }
    } finally {
      if (alive.current) setBusy(false);
    }
  }

  useToolFile("image-resizer", (file) => void open(file));

  const aspectSelectOptions = useMemo(
    () => [
      ...(activeSocialPreset
        ? [
            {
              value: "social",
              label: `${c.socialPresets[activeSocialPreset.id]} (${activeSocialPreset.width} × ${activeSocialPreset.height})`,
            },
          ]
        : []),
      ...ratioPresets.map((p) => ({ value: p.value, label: p.label })),
    ],
    [activeSocialPreset, c.socialPresets]
  );

  return (
    <div className={`workspace-page page-width ${styles.scope}`}>
      <ToolHeader title={c.title} icon={<Crop size={24} />} />

      {!source ? (
        <div className="drop-stage">
          <DropArea
            variant="stacked"
            iconTone="lime"
            fileKind="image"
            label={c.uploadLabel}
            title={c.dropTitle}
            description={c.dropDescription}
            accept=".jpg,.jpeg,.png,.webp,image/jpeg,image/png,image/webp"
            buttonLabel={c.chooseImage}
            buttonIcon={<Upload size={15} />}
            loading={loading}
            inputRef={fileInputRef}
            onFiles={(files) => {
              if (files.length > 1) {
                setError(c.oneImageError);
                showSnackbar(c.oneImageError, "error");
              } else {
                void open(files[0]);
              }
            }}
          />
          {error ? (
            <div style={{ marginTop: 14 }}>
              <Alert variant="error">{error}</Alert>
            </div>
          ) : null}
        </div>
      ) : (
        <>
          <DropArea
            hidden
            title={c.replaceTitle}
            accept=".jpg,.jpeg,.png,.webp,image/jpeg,image/png,image/webp"
            inputRef={fileInputRef}
            onFiles={(files) => {
              if (files.length > 1) {
                setError(c.oneImageError);
                showSnackbar(c.oneImageError, "error");
              } else {
                void open(files[0]);
              }
            }}
          />

          <div className={styles.workspaceBody}>
            <div className={styles.topBar}>
              <div className={styles.fileDetails}>
                <span className={styles.fileIcon}>
                  <ImageIcon size={18} aria-hidden="true" />
                </span>
                <div className={styles.fileInfo}>
                  <strong title={source.file.name}>{source.file.name}</strong>
                  <span>
                    {source.width} × {source.height} px · {formatBytes(source.file.size)}
                  </span>
                </div>
              </div>
              <div className={styles.topBarGroup}>
                <ActionButton
                  variant="secondary"
                  size="sm"
                  loading={loading}
                  onClick={() => fileInputRef.current?.click()}
                >
                  <Upload size={14} aria-hidden="true" />
                  {c.replaceImage}
                </ActionButton>
                <ActionButton
                  variant="danger"
                  size="sm"
                  onClick={() => {
                    loadVersion.current++;
                    setLoading(false);
                    setSource(null);
                    setResult(null);
                    setError("");
                    showSnackbar(c.removedNotice, "info");
                  }}
                >
                  <Trash2 size={14} aria-hidden="true" />
                  {c.removeImage}
                </ActionButton>
              </div>
            </div>

            <div className={styles.layout}>
              {/* Left Column: Crop Editor */}
              <section className={styles.panel} aria-label={c.cropEditorLabel}>
                <div className={styles.cardHeader}>
                  <span className={styles.cardTitleGroup}>
                    <span
                      className={`${styles.partDot} ${styles.partDotEditor}`}
                      aria-hidden="true"
                    />
                    <h2>{c.cropHeading}</h2>
                  </span>
                  <ActionButton
                    variant="secondary"
                    size="sm"
                    iconOnly
                    aria-label={c.resetCrop}
                    tooltip={c.resetCrop}
                    onClick={() => {
                      changePreset("free");
                      setShape("rectangle");
                      setCornerRadius(20);
                      setBgColor("transparent");
                      setZoom(100);
                      showSnackbar(c.resetCropNotice, "info");
                    }}
                  >
                    <RotateCcw size={15} />
                  </ActionButton>
                </div>

                <div className={styles.cardBody}>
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
                  <p className={styles.hint}>{c.cropHint}</p>
                  <label className={styles.fieldGroup}>
                    <span className={styles.fieldLabel}>
                      {c.editorZoom} · {zoom}%{zoom === 100 ? ` · ${c.fitLabel}` : ""}
                    </span>
                    <RangeInput
                      min={100}
                      max={250}
                      step={10}
                      value={zoom}
                      onChange={(e) => setZoom(Number(e.target.value))}
                    />
                  </label>
                  {zoom > 100 && <p className={styles.hint}>{c.zoomHint}</p>}
                </div>
              </section>

              {/* Right Column: Size & Output Settings */}
              <section className={styles.panel} aria-label={c.settingsLabel}>
                <div className={styles.cardHeader}>
                  <span className={styles.cardTitleGroup}>
                    <span
                      className={`${styles.partDot} ${styles.partDotSettings}`}
                      aria-hidden="true"
                    />
                    <h2>{c.sizeAndOutput}</h2>
                  </span>
                </div>

                <div className={styles.cardBody}>
                  <div className={styles.numGrid}>
                    <TextField
                      variant="basic"
                      mono
                      type="number"
                      label={c.widthPx}
                      min={1}
                      max={8192}
                      step={1}
                      value={width}
                      onChange={(e) => dimension(e.target.value, "width")}
                    />
                    <TextField
                      variant="basic"
                      mono
                      type="number"
                      label={c.heightPx}
                      min={1}
                      max={8192}
                      step={1}
                      value={height}
                      onChange={(e) => dimension(e.target.value, "height")}
                    />
                  </div>

                  <ActionButton
                    variant="secondary"
                    active={locked}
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
                    {locked ? c.ratioLocked : c.ratioUnlocked}
                  </ActionButton>
                  <p className={styles.hint}>
                    {locked ? c.ratioLockedHint : c.ratioUnlockedHint}
                  </p>

                  {/* Social media presets */}
                  <div className={styles.fieldGroup}>
                    <span id="social-presets-label" className={styles.fieldLabel}>
                      {c.socialGroupLabel}
                    </span>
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
                              {c.socialPresets[item.id]}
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
                          {c.socialPresets.custom}
                        </span>
                        <span className={styles.socialPresetDims}>
                          {width && height
                            ? `${width} × ${height} px`
                            : c.socialPresets.customHint}
                        </span>
                      </button>
                    </div>
                  </div>

                  <CustomSelect
                    variant="basic"
                    label={c.cropAspectRatio}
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
                    options={aspectSelectOptions}
                  />

                  {!activeSocialPreset && preset === "custom" && (
                    <div className={styles.numGrid}>
                      <TextField
                        variant="basic"
                        mono
                        type="number"
                        label={c.ratioWidth}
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
                      <TextField
                        variant="basic"
                        mono
                        type="number"
                        label={c.ratioHeight}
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
                    </div>
                  )}

                  <div className={styles.fieldGroup}>
                    <span className={styles.fieldLabel}>{c.outputFormat}</span>
                    <SegmentedTabs
                      value={format}
                      onChange={setFormat}
                      options={FORMAT_OPTIONS}
                      size="sm"
                      ariaLabel={c.outputFormat}
                    />
                  </div>

                  {format !== "image/png" && (
                    <label className={styles.fieldGroup}>
                      <span className={styles.fieldLabel}>
                        {c.quality} · {quality}%
                      </span>
                      <RangeInput
                        min={10}
                        max={100}
                        value={quality}
                        onChange={(e) => setQuality(Number(e.target.value))}
                      />
                    </label>
                  )}

                  <details className={styles.advanced}>
                    <summary>
                      <span>{c.advancedCrop}</span>
                      <ChevronDown size={16} aria-hidden="true" />
                    </summary>
                    <div className={styles.advancedBody}>
                      {/* Shape selection */}
                      <div className={styles.fieldGroup}>
                        <span className={styles.fieldLabel}>{c.cropShape}</span>
                        <div className={styles.shapeGrid}>
                          {SHAPE_ICONS.map((item) => {
                            const Icon = item.icon;
                            const label = c.shapeLabels[item.value];
                            return (
                              <button
                                key={item.value}
                                type="button"
                                className={`${styles.shapeBtn} ${
                                  shape === item.value ? styles.shapeBtnActive : ""
                                }`}
                                onClick={() => setShape(item.value)}
                                title={label}
                                aria-label={label}
                                aria-pressed={shape === item.value}
                              >
                                <Icon size={18} />
                                <span>{label}</span>
                              </button>
                            );
                          })}
                        </div>
                      </div>

                      {shape === "rounded" && (
                        <label className={styles.fieldGroup}>
                          <span className={styles.fieldLabel}>
                            {c.cornerRoundness} · {cornerRadius}%
                          </span>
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
                          <span>{c.symmetricTip}</span>
                          <ActionButton
                            variant="secondary"
                            size="sm"
                            onClick={() => changePreset("square", 1)}
                          >
                            {c.setSquare}
                          </ActionButton>
                        </div>
                      )}

                      {shape !== "rectangle" && (
                        <div className={styles.fieldGroup}>
                          <span className={styles.fieldLabel}>{c.backgroundFill}</span>
                          <div className={styles.bgOptions}>
                            {format !== "image/jpeg" && (
                              <button
                                type="button"
                                className={`${styles.bgBtn} ${
                                  bgColor === "transparent" ? styles.bgBtnActive : ""
                                }`}
                                onClick={() => setBgColor("transparent")}
                              >
                                {c.transparent}
                              </button>
                            )}
                            <button
                              type="button"
                              className={`${styles.bgBtn} ${
                                bgColor === BRAND_COLORS.surface ? styles.bgBtnActive : ""
                              }`}
                              onClick={() => setBgColor(BRAND_COLORS.surface)}
                            >
                              {c.white}
                            </button>
                            <button
                              type="button"
                              className={`${styles.bgBtn} ${
                                bgColor === BRAND_COLORS.ink ? styles.bgBtnActive : ""
                              }`}
                              onClick={() => setBgColor(BRAND_COLORS.ink)}
                            >
                              {c.black}
                            </button>
                            <label
                              className={styles.customColorWrap}
                              title={c.customColor}
                            >
                              <ColorPicker
                                value={
                                  bgColor === "transparent"
                                    ? BRAND_COLORS.surface
                                    : bgColor
                                }
                                onChange={(hex) => setBgColor(hex)}
                                className={styles.colorPicker}
                              />
                              <span>{c.customColor}</span>
                            </label>
                          </div>
                          <p className={styles.hint}>
                            {format === "image/jpeg" ? c.jpgBgHint : c.alphaBgHint}
                          </p>
                        </div>
                      )}
                    </div>
                  </details>

                  {dimensionsError && <Alert variant="error">{dimensionsError}</Alert>}

                  <div className={styles.exportPanel}>
                    <div className={styles.dimensionsSummary}>
                      <div>
                        <span>{c.originalSize}</span>
                        <strong>
                          {source.width} × {source.height} px
                        </strong>
                      </div>
                      <ArrowRight size={16} aria-hidden="true" />
                      <div>
                        <span>{c.outputSize}</span>
                        <strong>
                          {dimensionsError ? "—" : `${width} × ${height} px`}
                        </strong>
                      </div>
                    </div>
                    {result && (
                      <div className={styles.result} aria-live="polite">
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img src={result.url} alt={c.resultPreview} />
                        <p className={styles.hint}>
                          {result.name} · {formatBytes(result.blob.size)}
                        </p>
                      </div>
                    )}
                    {result ? (
                      <ActionButton
                        variant="primary"
                        onClick={() => downloadBlob(result.blob, result.name)}
                      >
                        <Download size={16} aria-hidden="true" />
                        {c.downloadImage}
                      </ActionButton>
                    ) : (
                      <ActionButton
                        variant="primary"
                        loading={busy}
                        disabled={!!dimensionsError || loading}
                        onClick={() => void generate()}
                      >
                        {c.generateImage}
                      </ActionButton>
                    )}
                  </div>
                </div>
              </section>
            </div>

            {error && <Alert variant="error">{error}</Alert>}
          </div>
        </>
      )}

      <Snackbar snackbar={snackbar} onDismiss={dismissSnackbar} />
    </div>
  );
}
