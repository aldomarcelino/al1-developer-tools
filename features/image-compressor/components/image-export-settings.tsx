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
import { downloadBlob } from "@/lib/browser/download";
import { formatBytes } from "@/lib/format/file-size";
import type { ImageSource, ImageResult } from "../lib/process-image";
import type { ImageFormat } from "../lib/image-tools";
import type { ExportSettings } from "../lib/batch";
import { qualityToMaxColors } from "../lib/gif";
import { useI18n } from "@/lib/i18n/context";

const copyByLocale = {
  en: {
    exportSettings: "Export settings",
    changesApplyAuto: "Changes apply to all images automatically",
    outputFormat: "Output format",
    badges: {
      webp: "Recommended",
      jxl: "Next-Gen",
      png: "Lossless",
      gif: "Animated / Indexed",
      jpeg: "Photo",
    },
    formatTitles: {
      webp: "Best compression for web",
      jpeg: "Standard photographic format",
      png: "Lossless with transparency",
      jxl: "Next-gen JPEG XL with superior compression",
      gif: "Animated or static GIF",
    },
    formatHelp: {
      webp: "Small files, with transparency support.",
      jxl: "Next-gen JPEG XL. Ultra-efficient compression with high visual fidelity.",
      png: "Preserves detail and transparency. May be larger.",
      gif: "Preserves animation and transparency with indexed color palette.",
      jpeg: "Great for photos. Transparency becomes white.",
    },
    quality: "Quality",
    lossless100: "Lossless (100%)",
    gifColors: (q: number, colors: number) => `${q}% · ${colors} colors`,
    qualityAria: "Quality percentage",
    presets: {
      max: "Max (90%)",
      balanced: "Balanced (80%)",
      compact: "Compact (65%)",
      small: "Small (50%)",
    },
    resize: "Resize",
    custom: "Custom",
    widthAria: "Width in pixels",
    widthLabel: "Width",
    widthPlaceholder: "Target width in pixels",
    heightAria: "Height in pixels",
    heightLabel: "Height",
    heightPlaceholder: "Target height in pixels",
    lockAspect: "Lock aspect ratio",
    aspectLocked: "Aspect ratio locked",
    aspectUnlocked: "Aspect ratio unlocked",
    fitBoundsHelp: "Fit each image inside these bounds, preserving its aspect ratio.",
    exactDimsHelp: "Use these exact dimensions for every image.",
    preparing: "Preparing your image…",
    original: "Original",
    result: "Result",
    sizeDecreased: "File size decreased",
    sizeIncreased: "File size increased",
    saved: "saved",
    added: "added",
    sameSize: "Same file size",
    trySmallerHint: "Try WebP or a lower quality for a smaller file.",
    readyToDownload: "Ready to download",
    adjustHint: "Adjust your settings to try again.",
    downloadImage: "Download image",
  },
  id: {
    exportSettings: "Pengaturan ekspor",
    changesApplyAuto: "Perubahan otomatis diterapkan ke semua gambar",
    outputFormat: "Format output",
    badges: {
      webp: "Disarankan",
      jxl: "Generasi Baru",
      png: "Lossless",
      gif: "Animasi / Terindeks",
      jpeg: "Foto",
    },
    formatTitles: {
      webp: "Kompresi terbaik untuk web",
      jpeg: "Format foto standar",
      png: "Lossless dengan transparansi",
      jxl: "JPEG XL generasi baru dengan kompresi unggul",
      gif: "GIF animasi atau statis",
    },
    formatHelp: {
      webp: "Ukuran kecil dan mendukung transparansi.",
      jxl: "JPEG XL generasi baru. Kompresi super efisien dengan ketajaman visual tinggi.",
      png: "Menjaga detail dan transparansi. Ukuran file bisa lebih besar.",
      gif: "Menjaga animasi dan transparansi dengan palet warna terindeks.",
      jpeg: "Cocok untuk foto. Area transparan menjadi putih.",
    },
    quality: "Kualitas",
    lossless100: "Lossless (100%)",
    gifColors: (q: number, colors: number) => `${q}% · ${colors} warna`,
    qualityAria: "Persentase kualitas",
    presets: {
      max: "Maksimal (90%)",
      balanced: "Seimbang (80%)",
      compact: "Ringkas (65%)",
      small: "Kecil (50%)",
    },
    resize: "Ubah ukuran",
    custom: "Kustom",
    widthAria: "Lebar dalam piksel",
    widthLabel: "Lebar",
    widthPlaceholder: "Lebar target dalam piksel",
    heightAria: "Tinggi dalam piksel",
    heightLabel: "Tinggi",
    heightPlaceholder: "Tinggi target dalam piksel",
    lockAspect: "Kunci rasio aspek",
    aspectLocked: "Rasio aspek terkunci",
    aspectUnlocked: "Rasio aspek tidak terkunci",
    fitBoundsHelp: "Sesuaikan tiap gambar di dalam batas ini sambil menjaga rasio aspek.",
    exactDimsHelp: "Gunakan dimensi persis ini untuk semua gambar.",
    preparing: "Menyiapkan gambar…",
    original: "Asli",
    result: "Hasil",
    sizeDecreased: "Ukuran file berkurang",
    sizeIncreased: "Ukuran file bertambah",
    saved: "hemat",
    added: "bertambah",
    sameSize: "Ukuran file sama",
    trySmallerHint: "Coba WebP atau turunkan kualitas untuk ukuran lebih kecil.",
    readyToDownload: "Siap diunduh",
    adjustHint: "Sesuaikan pengaturan lalu coba lagi.",
    downloadImage: "Unduh gambar",
  },
} as const;

export function ImageExportSettings({
  settings,
  onChange,
  source,
  result,
  busy,
  error,
}: {
  settings: ExportSettings;
  onChange: (patch: Partial<ExportSettings>) => void;
  source: ImageSource;
  result?: ImageResult;
  busy: boolean;
  error: string;
}) {
  const { locale } = useI18n();
  const copy = copyByLocale[locale];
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
          <h2>{copy.exportSettings}</h2>
          <span>{copy.changesApplyAuto}</span>
        </div>
        <div className="compressor-controls-grid">
          {/* Col 1: Format Selector */}
          <div className="compressor-control-col">
            <div className="compressor-control-label">
              <span>{copy.outputFormat}</span>
              <span style={{ fontSize: "11px", color: "var(--muted)" }}>
                {format === "image/webp"
                  ? copy.badges.webp
                  : format === "image/jxl"
                    ? copy.badges.jxl
                    : format === "image/png"
                      ? copy.badges.png
                      : format === "image/gif"
                        ? copy.badges.gif
                        : copy.badges.jpeg}
              </span>
            </div>

            <SegmentedTabs<ImageFormat>
              className="compressor-fit-tabs"
              ariaLabel={copy.outputFormat}
              value={format}
              onChange={(val) => setFormat(val)}
              options={[
                {
                  value: "image/webp",
                  label: "WebP",
                  title: copy.formatTitles.webp,
                },
                {
                  value: "image/jpeg",
                  label: "JPG",
                  title: copy.formatTitles.jpeg,
                },
                {
                  value: "image/png",
                  label: "PNG",
                  title: copy.formatTitles.png,
                },
                {
                  value: "image/jxl",
                  label: "JXL",
                  title: copy.formatTitles.jxl,
                },
                {
                  value: "image/gif",
                  label: "GIF",
                  title: copy.formatTitles.gif,
                },
              ]}
            />
            <p className="compressor-control-help">
              {format === "image/webp"
                ? copy.formatHelp.webp
                : format === "image/jxl"
                  ? copy.formatHelp.jxl
                  : format === "image/png"
                    ? copy.formatHelp.png
                    : format === "image/gif"
                      ? copy.formatHelp.gif
                      : copy.formatHelp.jpeg}
            </p>
          </div>

          {/* Col 2: Quality Slider & Presets */}
          <div className="compressor-control-col">
            <div className="compressor-control-label">
              <span>{copy.quality}</span>
              <span style={{ color: "var(--accent)", fontWeight: 700 }}>
                {format === "image/png"
                  ? copy.lossless100
                  : format === "image/gif"
                    ? copy.gifColors(quality, qualityToMaxColors(quality))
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
                aria-label={copy.qualityAria}
              />

              <div className="compressor-presets">
                {[
                  { label: copy.presets.max, val: 90 },
                  { label: copy.presets.balanced, val: 80 },
                  { label: copy.presets.compact, val: 65 },
                  { label: copy.presets.small, val: 50 },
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
              <span>{copy.resize}</span>
              <span style={{ fontSize: "11px", color: "var(--muted)" }}>
                {scaleMode !== "custom" ? `${scaleMode}%` : copy.custom}
              </span>
            </div>

            <div className="compressor-presets" style={{ marginBottom: "6px" }}>
              {[
                { label: "100%", val: "100" as const },
                { label: "75%", val: "75" as const },
                { label: "50%", val: "50" as const },
                { label: copy.custom, val: "custom" as const },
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
                    aria-label={copy.widthAria}
                    placeholder={copy.widthLabel}
                    value={customWidth}
                    onChange={(e) => handleWidthChange(e.target.value)}
                    title={copy.widthPlaceholder}
                  />
                </div>
                <span style={{ color: "var(--muted)", fontSize: "12px" }}>×</span>
                <div className="compressor-input-unit">
                  <NumberInput
                    min={1}
                    max={12000}
                    aria-label={copy.heightAria}
                    placeholder={copy.heightLabel}
                    value={customHeight}
                    onChange={(e) => handleHeightChange(e.target.value)}
                    title={copy.heightPlaceholder}
                  />
                </div>
                <button
                  type="button"
                  className={`compressor-lock-btn ${lockAspectRatio ? "locked" : ""}`}
                  onClick={() => setLockAspectRatio(!lockAspectRatio)}
                  aria-pressed={lockAspectRatio}
                  aria-label={copy.lockAspect}
                  title={
                    lockAspectRatio ? copy.aspectLocked : copy.aspectUnlocked
                  }
                >
                  {lockAspectRatio ? <Lock size={13} /> : <Unlock size={13} />}
                </button>
              </div>
            )}
            {scaleMode === "custom" ? (
              <p className="compressor-control-help">
                {lockAspectRatio
                  ? copy.fitBoundsHelp
                  : copy.exactDimsHelp}
              </p>
            ) : null}
          </div>
        </div>
        <div className="compressor-export-footer" aria-busy={busy}>
          <div className="compressor-export-summary" role="status" aria-live="polite">
            {busy ? (
              <>
                <LoaderCircle size={18} className="counter-spinner" />
                <span>{copy.preparing}</span>
              </>
            ) : result ? (
              <>
                <div className="compressor-size-stat">
                  <span>{copy.original}</span>
                  <strong>{formatBytes(source.file.size)}</strong>
                </div>
                <ArrowRight
                  size={16}
                  className="compressor-size-arrow"
                  aria-hidden="true"
                />
                <div className="compressor-size-stat">
                  <span>{copy.result} · {result.format.split("/")[1].toUpperCase()}</span>
                  <strong
                    className={`compressor-result-value ${sizeDifference > 0 ? "is-reduced" : sizeDifference < 0 ? "is-increased" : ""}`}
                  >
                    {formatBytes(result.blob.size)}
                    {sizeDifference > 0 ? (
                      <ArrowDownRight size={18} aria-label={copy.sizeDecreased} />
                    ) : sizeDifference < 0 ? (
                      <ArrowUpRight size={18} aria-label={copy.sizeIncreased} />
                    ) : null}
                  </strong>
                </div>
                <div className="compressor-size-detail">
                  <strong>
                    {sizeDifference > 0
                      ? `${formatBytes(sizeDifference)} ${copy.saved} · ${savingsPct.toFixed(1)}%`
                      : sizeDifference < 0
                        ? `${formatBytes(-sizeDifference)} ${copy.added} · ${Math.abs(savingsPct).toFixed(1)}%`
                        : copy.sameSize}
                  </strong>
                  <span>
                    {sizeDifference < 0
                      ? copy.trySmallerHint
                      : `${result.width} × ${result.height} px · ${copy.readyToDownload}`}
                  </span>
                </div>
              </>
            ) : (
              <span>
                {error ? copy.adjustHint : copy.preparing}
              </span>
            )}
          </div>
          <button
            type="button"
            className="button primary compressor-download"
            disabled={busy || !result}
            onClick={() => result && downloadBlob(result.blob, result.name)}
          >
            <Download size={15} /> {copy.downloadImage}
          </button>
        </div>
      </div>
    </>
  );
}
