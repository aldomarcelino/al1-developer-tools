"use client";

import { BRAND_COLORS } from "../../../lib/brand-colors.ts";
import { useCallback, useEffect, useRef, useState } from "react";
import { ClipboardPaste, ImagePlus, Pipette, ImageIcon, Trash2 } from "lucide-react";
import { ToolHeader } from "@/components/cummon/tool-header";
import { ActionButton } from "@/components/ui/action-button";
import { DropArea } from "@/components/ui/drop-area";
import { Snackbar } from "@/components/ui/snackbar";
import { useShortcutModifier } from "@/hooks/use-shortcut-modifier";
import { useSnackbar } from "@/hooks/use-snackbar";
import { useToolFile } from "@/hooks/use-tool-file";
import { trackToolUsed } from "@/lib/browser/analytics";
import { useI18n } from "@/lib/i18n/context";
import {
  parseHexColor,
  rgbToHex,
  type Rgba,
} from "../lib/color-math";
import {
  createExampleImageFile,
  formatFileSize,
  ImageLoadError,
  loadImageFile,
  SUPPORTED_IMAGE_ACCEPT,
  type LoadedImageAsset,
} from "../lib/image-loader";
import {
  sortPaletteSwatches,
  type SortCriteria,
} from "../lib/palette-export";
import {
  extractPalette,
  sampleImagePixel,
  type ExtractedSwatch,
  type ExtractionMode,
  type ExtractionRegion,
  type SamplingSize,
} from "../lib/palette-extractor";
import { ColorInspectorPanel } from "./color-inspector-panel";
import { ImageCanvasStage } from "./image-canvas-stage";
import { PaletteEditorSection } from "./palette-editor-section";
import { PaletteExportSection } from "./palette-export-section";
import { PalettePreviewContrast } from "./palette-preview-contrast";
import local from "../styles.module.css";

const FLOATING_PALETTE = [
  BRAND_COLORS.orange,
  BRAND_COLORS.lilac,
  BRAND_COLORS.lime,
  BRAND_COLORS.green,
  BRAND_COLORS.ink,
];

function releaseAsset(asset: LoadedImageAsset | null) {
  if (!asset) return;
  asset.canvas.width = 0;
  asset.canvas.height = 0;
}

export function ImageColorPickerWorkspace() {
  const { t } = useI18n();
  const copy = t.imageColorPicker;
  const modifier = useShortcutModifier();
  const { snackbar, showSnackbar, dismissSnackbar } = useSnackbar();

  const replaceInputRef = useRef<HTMLInputElement | null>(null);
  const [asset, setAsset] = useState<LoadedImageAsset | null>(null);
  const [loading, setLoading] = useState(false);

  // Picker state
  const [samplingSize, setSamplingSize] = useState<SamplingSize>(1);
  const [selectedColor, setSelectedColor] = useState<Rgba>({ r: 29, g: 78, b: 86, a: 1 });
  const [selectedCoords, setSelectedCoords] = useState<{ x: number; y: number } | null>(null);
  const [recentColors, setRecentColors] = useState<Rgba[]>([]);
  const [copiedValue, setCopiedValue] = useState("");

  // Palette & extraction state
  const [paletteCount, setPaletteCount] = useState(5);
  const [extractionMode, setExtractionMode] = useState<ExtractionMode>("balanced");
  const [ignoreTransparent, setIgnoreTransparent] = useState(true);
  const [excludeNearWhite, setExcludeNearWhite] = useState(false);
  const [excludeNearBlack, setExcludeNearBlack] = useState(false);
  const [region, setRegion] = useState<ExtractionRegion | null>(null);

  const [swatches, setSwatches] = useState<ExtractedSwatch[]>([]);
  const [history, setHistory] = useState<{ past: ExtractedSwatch[][]; future: ExtractedSwatch[][] }>({
    past: [],
    future: [],
  });
  const [activeSwatchId, setActiveSwatchId] = useState<string | null>(null);

  const commitSwatches = useCallback((next: ExtractedSwatch[], recordHistory = true) => {
    setSwatches((prev) => {
      if (recordHistory && prev.length > 0) {
        setHistory((h) => ({
          past: [...h.past.slice(-24), prev],
          future: [],
        }));
      }
      return next;
    });
  }, []);

  const runExtraction = useCallback(
    (
      targetAsset: LoadedImageAsset,
      opts: {
        count: number;
        mode: ExtractionMode;
        ignoreTransparent: boolean;
        excludeNearWhite: boolean;
        excludeNearBlack: boolean;
        region: ExtractionRegion | null;
        currentSwatches?: ExtractedSwatch[];
        recordHistory?: boolean;
      }
    ) => {
      const existing = opts.currentSwatches ?? [];
      const locked = existing.filter((s) => s.locked);
      const needed = Math.max(0, opts.count - locked.length);

      const extracted =
        needed > 0
          ? extractPalette(targetAsset.imageData, {
              count: needed,
              mode: opts.mode,
              ignoreTransparent: opts.ignoreTransparent,
              excludeNearWhite: opts.excludeNearWhite,
              excludeNearBlack: opts.excludeNearBlack,
              region: opts.region,
              lockedColors: locked.map((s) => s.rgb),
            })
          : [];

      // Preserve locked slots in place and fill remaining slots
      const merged: ExtractedSwatch[] = [];
      let extIdx = 0;
      for (let i = 0; i < opts.count; i++) {
        const lockedAtSlot = existing[i]?.locked ? existing[i] : null;
        if (lockedAtSlot) {
          merged.push(lockedAtSlot);
        } else if (extIdx < extracted.length) {
          merged.push(extracted[extIdx++]);
        }
      }
      // Append any remaining locked swatches beyond opts.count if user reduced slider
      for (let i = opts.count; i < existing.length; i++) {
        if (existing[i]?.locked) merged.push(existing[i]);
      }

      commitSwatches(merged, opts.recordHistory ?? false);
      setActiveSwatchId(merged[0]?.id ?? null);
    },
    [commitSwatches]
  );

  const processFile = useCallback(
    async (file: File) => {
      setLoading(true);
      dismissSnackbar();
      try {
        const loaded = await loadImageFile(file);
        setAsset((prev) => {
          releaseAsset(prev);
          return loaded;
        });
        setRegion(null);
        setHistory({ past: [], future: [] });

        const centerX = Math.floor(loaded.width / 2);
        const centerY = Math.floor(loaded.height / 2);
        const initialColor = sampleImagePixel(loaded.imageData, centerX, centerY, samplingSize);
        setSelectedColor(initialColor);
        setSelectedCoords({ x: centerX, y: centerY });
        setRecentColors([initialColor]);

        runExtraction(loaded, {
          count: paletteCount,
          mode: extractionMode,
          ignoreTransparent,
          excludeNearWhite,
          excludeNearBlack,
          region: null,
          currentSwatches: [],
          recordHistory: false,
        });
        trackToolUsed("image-color-picker");
      } catch (error) {
        const message =
          error instanceof ImageLoadError ? error.message : copy.loadError;
        showSnackbar(message, "error");
      } finally {
        setLoading(false);
      }
    },
    [
      copy.loadError,
      dismissSnackbar,
      excludeNearBlack,
      excludeNearWhite,
      extractionMode,
      ignoreTransparent,
      paletteCount,
      runExtraction,
      samplingSize,
      showSnackbar,
    ]
  );

  useToolFile("image-color-picker", (file) => {
    void processFile(file);
  });

  // Global clipboard paste listener (Ctrl/Cmd + V)
  useEffect(() => {
    const handlePaste = (event: ClipboardEvent) => {
      const items = event.clipboardData?.items;
      if (!items) return;
      for (const item of items) {
        if (item.type.startsWith("image/")) {
          const file = item.getAsFile();
          if (file) {
            event.preventDefault();
            void processFile(file);
            return;
          }
        }
      }
    };
    window.addEventListener("paste", handlePaste);
    return () => window.removeEventListener("paste", handlePaste);
  }, [processFile]);

  // Cleanup canvas on unmount
  useEffect(() => {
    return () => {
      setAsset((prev) => {
        releaseAsset(prev);
        return null;
      });
    };
  }, []);

  const handleLoadExample = async () => {
    const exampleFile = await createExampleImageFile();
    await processFile(exampleFile);
  };

  const handleRemoveImage = () => {
    setAsset((prev) => {
      releaseAsset(prev);
      return null;
    });
    setSwatches([]);
    setRegion(null);
    setRecentColors([]);
    setActiveSwatchId(null);
    setHistory({ past: [], future: [] });
  };

  const handleCopy = async (text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedValue(text);
      trackToolUsed("image-color-picker");
      showSnackbar(copy.copiedMessage.replace("{value}", () => text.split("\n")[0]));
    } catch {
      showSnackbar(copy.copyFailed, "error");
    }
  };

  const handlePickColor = (color: Rgba, coords: { x: number; y: number }) => {
    setSelectedColor(color);
    setSelectedCoords(coords);
    const hex = rgbToHex(color);
    setRecentColors((prev) => {
      const filtered = prev.filter((c) => rgbToHex(c) !== hex);
      return [color, ...filtered].slice(0, 10);
    });
  };

  const handleAddToPalette = (color: Rgba) => {
    const hex = rgbToHex(color);
    const newSwatch: ExtractedSwatch = {
      id: `swatch-custom-${Date.now()}-${hex}`,
      rgb: color,
      hex,
      percentage: 0,
      locked: false,
      isExactMatch: true,
      samplePoint: selectedCoords,
    };
    commitSwatches([...swatches, newSwatch], true);
    setActiveSwatchId(newSwatch.id);
    showSnackbar(copy.addedToPalette.replace("{hex}", () => hex));
  };

  const handleUndo = () => {
    setHistory((h) => {
      if (h.past.length === 0) return h;
      const previous = h.past[h.past.length - 1];
      setSwatches(previous);
      return {
        past: h.past.slice(0, -1),
        future: [swatches, ...h.future],
      };
    });
  };

  const handleRedo = () => {
    setHistory((h) => {
      if (h.future.length === 0) return h;
      const next = h.future[0];
      setSwatches(next);
      return {
        past: [...h.past, swatches],
        future: h.future.slice(1),
      };
    });
  };

  const activeSwatch = swatches.find((s) => s.id === activeSwatchId) ?? null;

  return (
    <div className={`workspace-page page-width ${local.shell}`}>
      <ToolHeader
        toolSlug="image-color-picker"
        title={copy.title}
        icon={<Pipette size={24} />}
      />

      {!asset ? (
        <div className={local.emptyHero}>
          <DropArea
            variant="stacked"
            accept={SUPPORTED_IMAGE_ACCEPT}
            fileKind="image"
            iconTone="lime"
            showBackgroundShapes
            loading={loading}
            title={copy.dropTitle}
            description={copy.dropDescription}
            hint={
              <div className={local.emptyHint}>
                <div className={local.floatingSwatches} aria-hidden="true">
                  {FLOATING_PALETTE.map((hex) => (
                    <span
                      key={hex}
                      className={local.floatingDot}
                      style={{ backgroundColor: hex }}
                    />
                  ))}
                </div>
                <span className={local.shortcutPill}>
                  <ClipboardPaste
                    size={13}
                    className={local.shortcutIcon}
                    aria-hidden="true"
                  />
                  <span className={local.shortcutText}>{copy.pasteHint}</span>
                  <span className={local.shortcutKeys}>
                    <kbd className={local.shortcutKbd}>{modifier}</kbd>
                    <span className={local.shortcutPlus} aria-hidden="true">+</span>
                    <kbd className={local.shortcutKbd}>V</kbd>
                  </span>
                </span>
              </div>
            }
            buttonLabel={copy.browseButton}
            onFiles={(files) => {
              if (files[0]) void processFile(files[0]);
            }}
            actions={
              <ActionButton
                type="button"
                variant="secondary"
                onClick={handleLoadExample}
                disabled={loading}
              >
                <ImageIcon size={15} />
                {copy.tryExample}
              </ActionButton>
            }
          />
        </div>
      ) : (
        <div className={local.workspace}>
          {/* Image Metadata Bar */}
          <div className={local.metaBar}>
            <div className={local.metaInfo}>
              <span className={local.metaFilename} title={asset.fileName}>
                {asset.fileName}
              </span>
              <span className={local.metaBadge}>
                {asset.width} × {asset.height}
              </span>
              <span className={local.metaBadge}>
                {formatFileSize(asset.fileSize)}
              </span>
              <span className={local.metaBadge}>{asset.format}</span>
            </div>

            <div className={local.metaActions}>
              <input
                ref={replaceInputRef}
                type="file"
                accept={SUPPORTED_IMAGE_ACCEPT}
                hidden
                onChange={(e) => {
                  const file = e.target.files?.[0];
                  e.target.value = "";
                  if (file) void processFile(file);
                }}
              />
              <ActionButton
                type="button"
                variant="secondary"
                onClick={() => replaceInputRef.current?.click()}
              >
                <ImagePlus size={15} />
                {copy.replaceImage}
              </ActionButton>
              <ActionButton
                type="button"
                variant="secondary"
                onClick={handleRemoveImage}
              >
                <Trash2 size={15} />
                {copy.removeImage}
              </ActionButton>
            </div>
          </div>

          {/* Two-Column Interactive Workspace */}
          <div className={local.mainGrid}>
            <ImageCanvasStage
              asset={asset}
              samplingSize={samplingSize}
              region={region}
              activeSamplePoint={
                activeSwatch?.samplePoint
                  ? { ...activeSwatch.samplePoint, hex: activeSwatch.hex }
                  : null
              }
              onPickColor={handlePickColor}
              onRegionChange={(nextRegion) => {
                setRegion(nextRegion);
                runExtraction(asset, {
                  count: paletteCount,
                  mode: extractionMode,
                  ignoreTransparent,
                  excludeNearWhite,
                  excludeNearBlack,
                  region: nextRegion,
                  currentSwatches: swatches,
                  recordHistory: true,
                });
              }}
              onNativeEyedropperPick={(hex) => {
                const parsed = parseHexColor(hex);
                if (parsed) {
                  setSelectedColor(parsed);
                  setSelectedCoords(null);
                  setRecentColors((prev) => [parsed, ...prev].slice(0, 10));
                }
              }}
            />

            <ColorInspectorPanel
              selectedColor={selectedColor}
              coords={selectedCoords}
              samplingSize={samplingSize}
              recentColors={recentColors}
              copiedValue={copiedValue}
              onSamplingChange={setSamplingSize}
              onCopy={handleCopy}
              onAddToPalette={handleAddToPalette}
              onSelectRecent={(color) => {
                setSelectedColor(color);
                setSelectedCoords(null);
              }}
            />
          </div>

          {/* Interactive Palette Editor */}
          <PaletteEditorSection
            swatches={swatches}
            activeSwatchId={activeSwatchId}
            paletteCount={paletteCount}
            extractionMode={extractionMode}
            ignoreTransparent={ignoreTransparent}
            excludeNearWhite={excludeNearWhite}
            excludeNearBlack={excludeNearBlack}
            hasRegion={Boolean(region)}
            canUndo={history.past.length > 0}
            canRedo={history.future.length > 0}
            copiedValue={copiedValue}
            onPaletteCountChange={(nextCount) => {
              setPaletteCount(nextCount);
              runExtraction(asset, {
                count: nextCount,
                mode: extractionMode,
                ignoreTransparent,
                excludeNearWhite,
                excludeNearBlack,
                region,
                currentSwatches: swatches,
                recordHistory: true,
              });
            }}
            onModeChange={(nextMode) => {
              setExtractionMode(nextMode);
              runExtraction(asset, {
                count: paletteCount,
                mode: nextMode,
                ignoreTransparent,
                excludeNearWhite,
                excludeNearBlack,
                region,
                currentSwatches: swatches,
                recordHistory: true,
              });
            }}
            onToggleIgnoreTransparent={(val) => {
              setIgnoreTransparent(val);
              runExtraction(asset, {
                count: paletteCount,
                mode: extractionMode,
                ignoreTransparent: val,
                excludeNearWhite,
                excludeNearBlack,
                region,
                currentSwatches: swatches,
                recordHistory: true,
              });
            }}
            onToggleExcludeNearWhite={(val) => {
              setExcludeNearWhite(val);
              runExtraction(asset, {
                count: paletteCount,
                mode: extractionMode,
                ignoreTransparent,
                excludeNearWhite: val,
                excludeNearBlack,
                region,
                currentSwatches: swatches,
                recordHistory: true,
              });
            }}
            onToggleExcludeNearBlack={(val) => {
              setExcludeNearBlack(val);
              runExtraction(asset, {
                count: paletteCount,
                mode: extractionMode,
                ignoreTransparent,
                excludeNearWhite,
                excludeNearBlack: val,
                region,
                currentSwatches: swatches,
                recordHistory: true,
              });
            }}
            onRegenerate={() =>
              runExtraction(asset, {
                count: paletteCount,
                mode: extractionMode,
                ignoreTransparent,
                excludeNearWhite,
                excludeNearBlack,
                region,
                currentSwatches: swatches,
                recordHistory: true,
              })
            }
            onUndo={handleUndo}
            onRedo={handleRedo}
            onSort={(criteria: SortCriteria) =>
              commitSwatches(sortPaletteSwatches(swatches, criteria), true)
            }
            onReorder={(next) => commitSwatches(next, true)}
            onSelectSwatch={(swatch) => {
              setActiveSwatchId(swatch.id);
              setSelectedColor(swatch.rgb);
              if (swatch.samplePoint) setSelectedCoords(swatch.samplePoint);
            }}
            onCopyHex={handleCopy}
            onEditHex={(id, hex) => {
              const parsed = parseHexColor(hex);
              if (!parsed) return;
              commitSwatches(
                swatches.map((s) =>
                  s.id === id
                    ? { ...s, hex, rgb: parsed, isExactMatch: false }
                    : s
                ),
                true
              );
            }}
            onToggleLock={(id) =>
              commitSwatches(
                swatches.map((s) => (s.id === id ? { ...s, locked: !s.locked } : s)),
                true
              )
            }
            onDuplicate={(id) => {
              const idx = swatches.findIndex((s) => s.id === id);
              if (idx === -1) return;
              const target = swatches[idx];
              const clone: ExtractedSwatch = {
                ...target,
                id: `swatch-dup-${Date.now()}-${target.hex}`,
                locked: false,
              };
              const next = [...swatches];
              next.splice(idx + 1, 0, clone);
              commitSwatches(next, true);
            }}
            onRemove={(id) => {
              if (swatches.length <= 1) return;
              commitSwatches(
                swatches.filter((s) => s.id !== id),
                true
              );
            }}
            onAddCustom={(hex) => {
              const parsed = parseHexColor(hex);
              if (!parsed) return;
              handleAddToPalette(parsed);
            }}
          />

          {/* Palette Preview & Contrast Checker */}
          <PalettePreviewContrast swatches={swatches} />

          {/* Copy & Export */}
          <PaletteExportSection
            swatches={swatches}
            asset={asset}
            copiedValue={copiedValue}
            onCopy={handleCopy}
            onDownloadNotify={(fmt) =>
              showSnackbar(copy.downloadedMessage.replace("{format}", () => fmt))
            }
          />
        </div>
      )}

      <Snackbar snackbar={snackbar} onDismiss={dismissSnackbar} />
    </div>
  );
}
