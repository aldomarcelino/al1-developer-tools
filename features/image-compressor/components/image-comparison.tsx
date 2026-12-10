"use client";
/* eslint-disable @next/next/no-img-element -- Previews use local object URLs. */
import { useState } from "react";
import { LoaderCircle, MoveHorizontal, Minimize2, Maximize2 } from "lucide-react";
import { RangeInput } from "@/components/ui/range-input";
import { SegmentedTabs } from "@/components/ui/segmented-tabs";
import { formatBytes } from "@/lib/format/file-size";
import { useI18n } from "@/lib/i18n/context";
import type { ImageSource, ImageResult } from "../lib/process-image";

const copyByLocale = {
  en: {
    compareImages: "Compare images",
    splitHelp:
      "Drag the divider: original on the left, result on the right. Use arrow keys when focused.",
    sideHelp: "Check the original and result before downloading.",
    compressing: "Compressing…",
    viewAria: "Image comparison view",
    dragToCompare: "Drag to compare",
    dragDesc: "Draggable before/after split slider",
    sideBySide: "Side by side",
    sideDesc: "Two side-by-side viewports",
    standardPreview: "Standard preview",
    enlargePreview: "Enlarge preview",
    compressedOutput: "Compressed output",
    originalImage: "Original image",
    original: "Original",
    result: "Result",
    compressedAlt: "Compressed",
    couldNotCreateResult: "Could not create result",
    processing: "Processing…",
    dividerAria: "Image comparison divider",
    visiblePct: (pct: number) => `${pct}% original image visible`,
    sideErrorHint: "Could not create result. Check the error and adjust settings.",
  },
  id: {
    compareImages: "Bandingkan gambar",
    splitHelp:
      "Geser pembatas: asli di kiri, hasil di kanan. Bisa juga pakai tombol panah saat fokus.",
    sideHelp: "Periksa versi asli dan hasil sebelum mengunduh.",
    compressing: "Mengompres…",
    viewAria: "Tampilan perbandingan gambar",
    dragToCompare: "Geser pembatas",
    dragDesc: "Slider pembanding sebelum dan sesudah",
    sideBySide: "Berdampingan",
    sideDesc: "Dua panel berdampingan",
    standardPreview: "Pratinjau standar",
    enlargePreview: "Perbesar pratinjau",
    compressedOutput: "Hasil kompresi",
    originalImage: "Gambar asli",
    original: "Asli",
    result: "Hasil",
    compressedAlt: "Hasil kompresi",
    couldNotCreateResult: "Gagal membuat hasil",
    processing: "Memproses…",
    dividerAria: "Pembatas perbandingan gambar",
    visiblePct: (pct: number) => `${pct}% gambar asli terlihat`,
    sideErrorHint: "Gagal membuat hasil. Periksa pesan error lalu sesuaikan pengaturan.",
  },
} as const;
function getFileFormatLabel(file: File): string {
  if (file.type && file.type.includes("/")) {
    const subtype = file.type.split("/")[1];
    if (subtype) return subtype.toUpperCase();
  }
  const match = file.name.match(/\.([a-z0-9]+)$/i);
  return match ? match[1].toUpperCase() : "IMG";
}

export function ImageComparison({
  source,
  result,
  busy,
  error,
}: {
  source: ImageSource;
  result?: ImageResult;
  busy: boolean;
  error: string;
}) {
  const { locale } = useI18n();
  const copy = copyByLocale[locale];
  const [viewMode, setViewMode] = useState<"split" | "side">("side");
  const [previewExpanded, setPreviewExpanded] = useState(false);
  const [splitPos, setSplitPos] = useState(50);
  function updateSplit(input: HTMLInputElement, clientX: number) {
    const { left, width } = input.getBoundingClientRect();
    if (width > 0)
      setSplitPos(Math.max(0, Math.min(100, ((clientX - left) / width) * 100)));
  }

  return (
    <>
      {" "}
      {/* Interactive Preview Comparison Container */}
      <div
        className={`compressor-preview-container ${previewExpanded ? "is-expanded" : ""}`}
      >
        <div className="compressor-preview-header">
          <div className="compressor-preview-heading">
            <h2>{copy.compareImages}</h2>
            <p id="compressor-compare-help">
              {viewMode === "split" ? copy.splitHelp : copy.sideHelp}
            </p>
            {busy && (
              <span
                style={{
                  display: "inline-flex",
                  alignItems: "center",
                  gap: 5,
                  fontSize: "11px",
                  color: "var(--muted)",
                }}
              >
                <LoaderCircle size={12} className="counter-spinner" />
                {copy.compressing}
              </span>
            )}
          </div>

          {/* View Switcher: Interactive Split Slider vs Side-by-Side */}
          <div className="compressor-preview-actions">
            <SegmentedTabs<"split" | "side">
              size="sm"
              className="compressor-fit-tabs"
              ariaLabel={copy.viewAria}
              value={viewMode}
              onChange={(val) => setViewMode(val)}
              options={[
                {
                  value: "split",
                  label: (
                    <span
                      style={{ display: "inline-flex", alignItems: "center", gap: 5 }}
                    >
                      <MoveHorizontal size={12} /> {copy.dragToCompare}
                    </span>
                  ),
                  title: copy.dragDesc,
                },
                {
                  value: "side",
                  label: copy.sideBySide,
                  title: copy.sideDesc,
                },
              ]}
            />
            <button
              type="button"
              className="button compressor-preview-expand"
              aria-label={previewExpanded ? copy.standardPreview : copy.enlargePreview}
              title={previewExpanded ? copy.standardPreview : copy.enlargePreview}
              aria-pressed={previewExpanded}
              onClick={() => setPreviewExpanded((expanded) => !expanded)}
            >
              {previewExpanded ? <Minimize2 size={14} /> : <Maximize2 size={14} />}
            </button>
          </div>
        </div>

        {/* View Mode 1: Interactive Draggable Split Viewport */}
        {viewMode === "split" && (
          <div className="compressor-split-viewport">
            {/* Background: Result */}
            <img
              src={result ? result.url : source.url}
              alt={copy.compressedOutput}
              className="compressor-split-image"
            />

            {/* Overlay: Original Image clipped to split percentage */}
            <div
              className="compressor-split-overlay"
              style={{ clipPath: `inset(0 ${100 - splitPos}% 0 0)` }}
            >
              <img
                src={source.url}
                alt={copy.originalImage}
                className="compressor-split-image"
              />
            </div>

            {/* Draggable Divider Line & Knob */}
            <div className="compressor-split-divider" style={{ left: `${splitPos}%` }}>
              <div className="compressor-split-handle">
                <MoveHorizontal size={14} />
              </div>
            </div>

            {/* Tags on bottom corners */}
            <div className="compressor-badge-left">
              {copy.original} · {formatBytes(source.file.size)}
            </div>
            <div className="compressor-badge-right">
              {result
                ? `${copy.result} · ${formatBytes(result.blob.size)}`
                : error
                  ? copy.couldNotCreateResult
                  : copy.processing}
            </div>
            <RangeInput
              overlay
              min={0}
              max={100}
              value={Math.round(splitPos)}
              aria-label={copy.dividerAria}
              aria-describedby="compressor-compare-help"
              aria-valuetext={copy.visiblePct(Math.round(splitPos))}
              onChange={(event) => setSplitPos(event.currentTarget.valueAsNumber)}
              onPointerDown={(event) => {
                const input = event.currentTarget;
                event.preventDefault();
                input.focus();
                input.setPointerCapture(event.pointerId);
                updateSplit(input, event.clientX);
              }}
              onPointerMove={(event) => {
                if (event.currentTarget.hasPointerCapture(event.pointerId))
                  updateSplit(event.currentTarget, event.clientX);
              }}
              onKeyDown={(event) => {
                if (event.key !== "ArrowLeft" && event.key !== "ArrowRight") return;
                event.preventDefault();
                const delta = event.key === "ArrowLeft" ? -5 : 5;
                setSplitPos((position) => Math.max(0, Math.min(100, position + delta)));
              }}
            />
          </div>
        )}

        {/* View Mode 2: Side-by-Side View */}
        {viewMode === "side" && (
          <div className="compressor-side-by-side">
            <div className="compressor-side-card">
              <div className="compressor-side-header">
                <span>{copy.original}</span>
                <span style={{ color: "var(--muted)", fontWeight: 500 }}>
                  {formatBytes(source.file.size)}
                </span>
              </div>
              <div className="compressor-side-body">
                <img src={source.url} alt={copy.original} />
              </div>
              <div className="compressor-side-footer">
                <span>
                  {source.width} × {source.height} px
                </span>
                <span>{getFileFormatLabel(source.file)}</span>
              </div>
            </div>

            <div className="compressor-side-card">
              <div className="compressor-side-header">
                <span>{copy.result}</span>
                <span style={{ color: "var(--accent)", fontWeight: 700 }}>
                  {result ? formatBytes(result.blob.size) : "-"}
                </span>
              </div>
              <div className="compressor-side-body">
                {result ? (
                  <img src={result.url} alt={copy.compressedAlt} />
                ) : (
                  <span style={{ color: "var(--muted)", fontSize: "12px" }}>
                    {error ? copy.sideErrorHint : copy.compressing}
                  </span>
                )}
              </div>
              <div className="compressor-side-footer">
                <span>{result ? `${result.width} × ${result.height} px` : "-"}</span>
                <span>{result ? result.format.split("/")[1].toUpperCase() : "-"}</span>
              </div>
            </div>
          </div>
        )}
      </div>
    </>
  );
}
