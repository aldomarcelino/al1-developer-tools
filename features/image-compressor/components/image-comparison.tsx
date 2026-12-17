"use client";
/* eslint-disable @next/next/no-img-element -- Previews use local object URLs. */
import { useEffect, useState } from "react";
import { LoaderCircle, MoveHorizontal, Minimize2, Maximize2 } from "lucide-react";
import { ActionButton } from "@/components/ui/action-button";
import { RangeInput } from "@/components/ui/range-input";
import { SegmentedTabs } from "@/components/ui/segmented-tabs";
import { formatBytes } from "@/lib/format/file-size";
import { useI18n } from "@/lib/i18n/context";
import type { ImageSource, ImageResult } from "../lib/process-image";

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
  const { t } = useI18n();
  const c = t.imageCompressor.comparison;
  const [viewMode, setViewMode] = useState<"split" | "side">("side");
  const [previewExpanded, setPreviewExpanded] = useState(false);
  const [splitPos, setSplitPos] = useState(50);

  useEffect(() => {
    if (!previewExpanded) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") setPreviewExpanded(false);
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [previewExpanded]);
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
            <h2>{c.compareImages}</h2>
            <p id="compressor-compare-help">
              {viewMode === "split" && result ? c.splitHelp : c.sideHelp}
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
                {c.compressing}
              </span>
            )}
          </div>

          {/* View Switcher: Interactive Split Slider vs Side-by-Side */}
          <div className="compressor-preview-actions">
            <SegmentedTabs<"split" | "side">
              size="sm"
              className="compressor-fit-tabs"
              ariaLabel={c.viewAria}
              value={viewMode}
              onChange={(val) => setViewMode(val)}
              options={[
                {
                  value: "split",
                  label: (
                    <span
                      style={{ display: "inline-flex", alignItems: "center", gap: 5 }}
                    >
                      <MoveHorizontal size={12} /> {c.dragToCompare}
                    </span>
                  ),
                  title: c.dragDesc,
                },
                {
                  value: "side",
                  label: c.sideBySide,
                  title: c.sideDesc,
                },
              ]}
            />
            <button
              type="button"
              className="button compressor-preview-expand"
              aria-label={previewExpanded ? c.standardPreview : c.enlargePreview}
              title={previewExpanded ? c.standardPreview : c.enlargePreview}
              aria-pressed={previewExpanded}
              onClick={() => setPreviewExpanded((expanded) => !expanded)}
            >
              {previewExpanded ? <Minimize2 size={14} /> : <Maximize2 size={14} />}
            </button>
          </div>
        </div>

        {/* View Mode 1: Interactive Draggable Split Viewport */}
        {viewMode === "split" && result && (
          <>
            <div className="compressor-split-viewport">
              {/* Background: Result */}
              <div
                className="compressor-split-overlay"
                style={{ clipPath: `inset(0 0 0 ${splitPos}%)` }}
              >
                <img
                  src={result.url}
                  alt={c.compressedOutput}
                  className="compressor-split-image"
                />
              </div>

              {/* Overlay: Original Image clipped to split percentage */}
              <div
                className="compressor-split-overlay"
                style={{ clipPath: `inset(0 ${100 - splitPos}% 0 0)` }}
              >
                <img
                  src={source.url}
                  alt={c.originalImage}
                  className="compressor-split-image"
                />
              </div>

              {/* Draggable Divider Line & Knob */}
              <div
                className="compressor-split-divider"
                style={{ left: `${splitPos}%` }}
                aria-hidden="true"
              >
                <div className="compressor-split-handle">
                  <MoveHorizontal size={14} />
                </div>
              </div>

              <RangeInput
                overlay
                min={0}
                max={100}
                value={Math.round(splitPos)}
                aria-label={c.dividerAria}
                aria-describedby="compressor-compare-help"
                aria-valuetext={c.visiblePct.replace(
                  "{pct}",
                  String(Math.round(splitPos))
                )}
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
            <div className="compressor-split-controls">
              <ActionButton
                size="sm"
                onClick={() => setSplitPos(100)}
                aria-pressed={splitPos === 100}
              >
                {c.original}
                <small>{formatBytes(source.file.size)}</small>
              </ActionButton>
              <ActionButton
                size="sm"
                onClick={() => setSplitPos(50)}
                aria-pressed={splitPos === 50}
              >
                {c.centerDivider}
              </ActionButton>
              <ActionButton
                size="sm"
                onClick={() => setSplitPos(0)}
                aria-pressed={splitPos === 0}
              >
                {c.result}
                <small>{formatBytes(result.blob.size)}</small>
              </ActionButton>
            </div>
          </>
        )}

        {/* View Mode 2: Side-by-Side View */}
        {(viewMode === "side" || !result) && (
          <div className="compressor-side-by-side">
            <div className="compressor-side-card">
              <div className="compressor-side-header">
                <span>{c.original}</span>
                <span style={{ color: "var(--muted)", fontWeight: 500 }}>
                  {formatBytes(source.file.size)}
                </span>
              </div>
              <div className="compressor-side-body">
                <img src={source.url} alt={c.original} />
              </div>
              <div className="compressor-side-footer">
                <span>
                  {source.width} × {source.height} px
                </span>
                <span>{getFileFormatLabel(source.file)}</span>
              </div>
            </div>

            <div className="compressor-side-card">
              <div className="compressor-side-header" data-side="result">
                <span>{c.result}</span>
                <span style={{ color: "var(--accent)", fontWeight: 700 }}>
                  {result ? formatBytes(result.blob.size) : "-"}
                </span>
              </div>
              <div className="compressor-side-body">
                {result ? (
                  <img src={result.url} alt={c.compressedAlt} />
                ) : (
                  <span style={{ color: "var(--muted)", fontSize: "12px" }}>
                    {error ? c.sideErrorHint : busy ? c.compressing : c.processing}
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
