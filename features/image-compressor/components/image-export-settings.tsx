"use client";
import {
  ArrowRight,
  ArrowDownRight,
  ArrowUpRight,
  Download,
  LoaderCircle,
  Lock,
  Unlock,
} from "lucide-react";
import { RangeInput } from "@/components/ui/range-input";
import { NumberInput } from "@/components/ui/number-input";
import { SegmentedTabs } from "@/components/ui/segmented-tabs";
import { ActionButton } from "@/components/ui/action-button";
import { downloadBlob } from "@/lib/browser/download";
import { formatBytes } from "@/lib/format/file-size";
import type { ImageSource, ImageResult } from "../lib/process-image";
import type { ImageFormat } from "../lib/image-tools";
import type { ExportSettings } from "../lib/batch";
import { qualityToMaxColors } from "../lib/gif";
import { useI18n } from "@/lib/i18n/context";

export function ImageExportSettings({
  settings,
  onChange,
  source,
  result,
  outputName,
  nameError,
  busy,
  error,
}: {
  settings: ExportSettings;
  onChange: (patch: Partial<ExportSettings>) => void;
  source: ImageSource;
  result?: ImageResult;
  outputName?: string;
  nameError?: string;
  busy: boolean;
  error: string;
}) {
  const { t } = useI18n();
  const c = t.imageCompressor.exportSettings;
  const {
    format,
    quality,
    scaleMode,
    width: customWidth,
    height: customHeight,
    lockAspectRatio,
  } = settings;
  const setFormat = (format: ImageFormat) => onChange({ format });
  const setQuality = (quality: number) => onChange({ quality });
  const setScaleMode = (scaleMode: ExportSettings["scaleMode"]) =>
    onChange({ scaleMode });
  const setCustomWidth = (width: string) => onChange({ width });
  const setCustomHeight = (height: string) => onChange({ height });
  const setLockAspectRatio = (lockAspectRatio: boolean) => onChange({ lockAspectRatio });
  // Custom dimension change helpers (with aspect ratio lock)
  const handleWidthChange = (val: string) => {
    setCustomWidth(val);
    if (lockAspectRatio && source && Number(val) > 0) {
      const ratio = source.height / source.width;
      setCustomHeight(String(Math.round(Number(val) * ratio)));
    }
  };

  const handleHeightChange = (val: string) => {
    setCustomHeight(val);
    if (lockAspectRatio && source && Number(val) > 0) {
      const ratio = source.width / source.height;
      setCustomWidth(String(Math.round(Number(val) * ratio)));
    }
  };

  const savingsPct =
    source && result ? (1 - result.blob.size / source.file.size) * 100 : 0;
  const sizeDifference = source && result ? source.file.size - result.blob.size : 0;

  return (
    <>
      {" "}
      {/* Controls Card */}
      <div className="compressor-controls-card">
        <div className="compressor-settings-heading">
          <h2>{c.exportSettings}</h2>
          <span>{c.changesApplyAuto}</span>
        </div>
        <div className="compressor-controls-grid">
          {/* Col 1: Format Selector */}
          <div className="compressor-control-col">
            <div className="compressor-control-label">
              <span>{c.outputFormat}</span>
              <span style={{ fontSize: "11px", color: "var(--muted)" }}>
                {format === "image/webp"
                  ? c.badges.webp
                  : format === "image/jxl"
                    ? c.badges.jxl
                    : format === "image/png"
                      ? c.badges.png
                      : format === "image/gif"
                        ? c.badges.gif
                        : c.badges.jpeg}
              </span>
            </div>

            <SegmentedTabs<ImageFormat>
              className="compressor-fit-tabs"
              ariaLabel={c.outputFormat}
              value={format}
              onChange={(val) => setFormat(val)}
              options={[
                {
                  value: "image/webp",
                  label: "WebP",
                  title: c.formatTitles.webp,
                },
                {
                  value: "image/jpeg",
                  label: "JPG",
                  title: c.formatTitles.jpeg,
                },
                {
                  value: "image/png",
                  label: "PNG",
                  title: c.formatTitles.png,
                },
                {
                  value: "image/jxl",
                  label: "JXL",
                  title: c.formatTitles.jxl,
                },
                {
                  value: "image/gif",
                  label: "GIF",
                  title: c.formatTitles.gif,
                },
              ]}
            />
            <p className="compressor-control-help">
              {format === "image/webp"
                ? c.formatHelp.webp
                : format === "image/jxl"
                  ? c.formatHelp.jxl
                  : format === "image/png"
                    ? c.formatHelp.png
                    : format === "image/gif"
                      ? c.formatHelp.gif
                      : c.formatHelp.jpeg}
            </p>
          </div>

          {/* Col 2: Quality Slider & Presets */}
          <div className="compressor-control-col">
            <div className="compressor-control-label">
              <span>{c.quality}</span>
              <span style={{ color: "var(--accent)", fontWeight: 700 }}>
                {format === "image/png"
                  ? c.lossless100
                  : format === "image/gif"
                    ? c.gifColors
                        .replace("{q}", String(quality))
                        .replace("{colors}", String(qualityToMaxColors(quality)))
                    : `${quality}%`}
              </span>
            </div>

            <div className="compressor-slider-wrap">
              <RangeInput
                min={1}
                max={100}
                value={quality}
                disabled={format === "image/png"}
                onChange={(e) => setQuality(Number(e.target.value))}
                aria-label={c.qualityAria}
              />

              <div className="compressor-presets">
                {[
                  { label: c.presets.max, val: 90 },
                  { label: c.presets.balanced, val: 80 },
                  { label: c.presets.compact, val: 65 },
                  { label: c.presets.small, val: 50 },
                ].map((p) => (
                  <button
                    key={p.val}
                    type="button"
                    disabled={format === "image/png"}
                    className={`compressor-preset-btn ${quality === p.val && format !== "image/png" ? "active" : ""}`}
                    aria-pressed={quality === p.val && format !== "image/png"}
                    onClick={() => setQuality(p.val)}
                  >
                    {p.label}
                  </button>
                ))}
              </div>
            </div>
          </div>

          {/* Col 3: Resize / Scale */}
          <div className="compressor-control-col">
            <div className="compressor-control-label">
              <span>{c.resize}</span>
              <span style={{ fontSize: "11px", color: "var(--muted)" }}>
                {scaleMode !== "custom" ? `${scaleMode}%` : c.custom}
              </span>
            </div>

            <div className="compressor-presets" style={{ marginBottom: "6px" }}>
              {[
                { label: "100%", val: "100" as const },
                { label: "75%", val: "75" as const },
                { label: "50%", val: "50" as const },
                { label: c.custom, val: "custom" as const },
              ].map((s) => (
                <button
                  key={s.val}
                  type="button"
                  className={`compressor-preset-btn ${scaleMode === s.val ? "active" : ""}`}
                  aria-pressed={scaleMode === s.val}
                  onClick={() => {
                    setScaleMode(s.val);
                  }}
                >
                  {s.label}
                </button>
              ))}
            </div>

            {scaleMode === "custom" && (
              <div className="compressor-dimension-row">
                <div className="compressor-input-unit">
                  <NumberInput
                    min={1}
                    max={12000}
                    aria-label={c.widthAria}
                    placeholder={c.widthLabel}
                    value={customWidth}
                    onChange={(e) => handleWidthChange(e.target.value)}
                    title={c.widthPlaceholder}
                  />
                </div>
                <span style={{ color: "var(--muted)", fontSize: "12px" }}>×</span>
                <div className="compressor-input-unit">
                  <NumberInput
                    min={1}
                    max={12000}
                    aria-label={c.heightAria}
                    placeholder={c.heightLabel}
                    value={customHeight}
                    onChange={(e) => handleHeightChange(e.target.value)}
                    title={c.heightPlaceholder}
                  />
                </div>
                <button
                  type="button"
                  className={`compressor-lock-btn ${lockAspectRatio ? "locked" : ""}`}
                  onClick={() => setLockAspectRatio(!lockAspectRatio)}
                  aria-pressed={lockAspectRatio}
                  aria-label={c.lockAspect}
                  title={lockAspectRatio ? c.aspectLocked : c.aspectUnlocked}
                >
                  {lockAspectRatio ? <Lock size={13} /> : <Unlock size={13} />}
                </button>
              </div>
            )}
            {scaleMode === "custom" ? (
              <p className="compressor-control-help">
                {lockAspectRatio ? c.fitBoundsHelp : c.exactDimsHelp}
              </p>
            ) : null}
          </div>
        </div>
        <div className="compressor-export-footer" aria-busy={busy}>
          <div className="compressor-export-summary" role="status" aria-live="polite">
            {busy ? (
              <>
                <LoaderCircle size={18} className="counter-spinner" />
                <span>{c.preparing}</span>
              </>
            ) : result ? (
              <>
                <div className="compressor-size-stat">
                  <span>{c.original}</span>
                  <strong>{formatBytes(source.file.size)}</strong>
                </div>
                <ArrowRight
                  size={16}
                  className="compressor-size-arrow"
                  aria-hidden="true"
                />
                <div className="compressor-size-stat">
                  <span>
                    {c.result} · {result.format.split("/")[1].toUpperCase()}
                  </span>
                  <strong
                    className={`compressor-result-value ${sizeDifference > 0 ? "is-reduced" : sizeDifference < 0 ? "is-increased" : ""}`}
                  >
                    {formatBytes(result.blob.size)}
                    {sizeDifference > 0 ? (
                      <ArrowDownRight size={18} aria-label={c.sizeDecreased} />
                    ) : sizeDifference < 0 ? (
                      <ArrowUpRight size={18} aria-label={c.sizeIncreased} />
                    ) : null}
                  </strong>
                </div>
                <div className="compressor-size-detail">
                  <strong>
                    {sizeDifference > 0
                      ? `${formatBytes(sizeDifference)} ${c.saved} · ${savingsPct.toFixed(1)}%`
                      : sizeDifference < 0
                        ? `${formatBytes(-sizeDifference)} ${c.added} · ${Math.abs(savingsPct).toFixed(1)}%`
                        : c.sameSize}
                  </strong>
                  <span>
                    {sizeDifference < 0
                      ? c.trySmallerHint
                      : `${result.width} × ${result.height} px · ${c.readyToDownload}`}
                  </span>
                </div>
              </>
            ) : (
              <span>{error ? c.adjustHint : c.preparing}</span>
            )}
          </div>
          <ActionButton
            variant="primary"
            className="compressor-download"
            disabled={busy || !result || Boolean(nameError)}
            onClick={() => result && downloadBlob(result.blob, outputName || result.name)}
          >
            <Download size={15} aria-hidden="true" />
            {c.downloadImage}
          </ActionButton>
        </div>
      </div>
    </>
  );
}
