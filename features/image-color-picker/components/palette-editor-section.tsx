"use client";

import { BRAND_COLORS } from "../../../lib/brand-colors.ts";
import { useRef } from "react";
import {
  DndContext,
  PointerSensor,
  KeyboardSensor,
  closestCenter,
  useSensor,
  useSensors,
  type DragEndEvent,
} from "@dnd-kit/core";
import {
  SortableContext,
  arrayMove,
  rectSortingStrategy,
  sortableKeyboardCoordinates,
  useSortable,
} from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import {
  ArrowUpDown,
  Check,
  Copy,
  CopyPlus,
  GripVertical,
  Lock,
  Palette,
  Pencil,
  Plus,
  Redo2,
  RefreshCw,
  Trash2,
  Undo2,
  Unlock,
} from "lucide-react";
import { ActionButton } from "@/components/ui/action-button";
import { Checkbox } from "@/components/ui/checkbox";
import { CustomSelect } from "@/components/ui/custom-select";
import { RangeInput } from "@/components/ui/range-input";
import { useI18n } from "@/lib/i18n/context";
import { getReadableTextColor } from "../lib/color-math";
import type { ExtractedSwatch, ExtractionMode } from "../lib/palette-extractor";
import type { SortCriteria } from "../lib/palette-export";
import local from "../styles.module.css";

interface PaletteEditorSectionProps {
  swatches: ExtractedSwatch[];
  activeSwatchId: string | null;
  paletteCount: number;
  extractionMode: ExtractionMode;
  ignoreTransparent: boolean;
  excludeNearWhite: boolean;
  excludeNearBlack: boolean;
  hasRegion: boolean;
  canUndo: boolean;
  canRedo: boolean;
  copiedValue: string;
  onPaletteCountChange: (count: number) => void;
  onModeChange: (mode: ExtractionMode) => void;
  onToggleIgnoreTransparent: (val: boolean) => void;
  onToggleExcludeNearWhite: (val: boolean) => void;
  onToggleExcludeNearBlack: (val: boolean) => void;
  onRegenerate: () => void;
  onUndo: () => void;
  onRedo: () => void;
  onSort: (criteria: SortCriteria) => void;
  onReorder: (next: ExtractedSwatch[]) => void;
  onSelectSwatch: (swatch: ExtractedSwatch) => void;
  onCopyHex: (hex: string) => void;
  onEditHex: (id: string, hex: string) => void;
  onToggleLock: (id: string) => void;
  onDuplicate: (id: string) => void;
  onRemove: (id: string) => void;
  onAddCustom: (hex: string) => void;
}

interface SortableSwatchCardProps {
  swatch: ExtractedSwatch;
  isActive: boolean;
  isCopied: boolean;
  canRemove: boolean;
  onSelect: () => void;
  onCopy: () => void;
  onEdit: (hex: string) => void;
  onToggleLock: () => void;
  onDuplicate: () => void;
  onRemove: () => void;
}

function SortableSwatchCard({
  swatch,
  isActive,
  isCopied,
  canRemove,
  onSelect,
  onCopy,
  onEdit,
  onToggleLock,
  onDuplicate,
  onRemove,
}: SortableSwatchCardProps) {
  const { t } = useI18n();
  const copy = t.imageColorPicker;
  const colorInputRef = useRef<HTMLInputElement | null>(null);
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } =
    useSortable({ id: swatch.id });

  const textColor = getReadableTextColor(swatch.rgb);
  const style: React.CSSProperties = {
    transform: CSS.Transform.toString(transform),
    transition,
    opacity: isDragging ? 0.6 : 1,
    zIndex: isDragging ? 10 : undefined,
  };

  return (
    <div
      ref={setNodeRef}
      style={style}
      className={`${local.swatchCard} ${isActive ? local.swatchCardActive : ""}`}
    >
      <div
        className={local.swatchColorArea}
        style={{ backgroundColor: swatch.hex, color: textColor }}
        onClick={onSelect}
        role="button"
        tabIndex={0}
        onKeyDown={(e) => {
          if (e.key === "Enter" || e.key === " ") {
            e.preventDefault();
            onSelect();
          }
        }}
        aria-label={`${copy.selectSwatch} ${swatch.hex}`}
      >
        <div className={local.swatchTopBar}>
          <button
            type="button"
            className={local.swatchIconBtn}
            {...attributes}
            {...listeners}
            onClick={(e) => e.stopPropagation()}
            aria-label={copy.dragReorder}
            title={copy.dragReorder}
          >
            <GripVertical size={14} />
          </button>
          <button
            type="button"
            className={local.swatchIconBtn}
            onClick={(e) => {
              e.stopPropagation();
              onToggleLock();
            }}
            aria-label={swatch.locked ? copy.unlockSwatch : copy.lockSwatch}
            title={swatch.locked ? copy.unlockSwatch : copy.lockSwatch}
          >
            {swatch.locked ? <Lock size={13} /> : <Unlock size={13} />}
          </button>
        </div>

        <div
          style={{
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
            fontSize: "11px",
            fontWeight: 700,
          }}
        >
          <span>{swatch.isExactMatch ? copy.sampledPixel : copy.clusterColor}</span>
          {swatch.locked && <span>{copy.lockedBadge}</span>}
        </div>
      </div>

      <div className={local.swatchMeta}>
        <div className={local.swatchHexRow}>
          <span className={local.swatchHexText}>{swatch.hex}</span>
          {swatch.percentage > 0 && (
            <span className={local.swatchPct}>{swatch.percentage.toFixed(1)}%</span>
          )}
        </div>

        <div className={local.swatchActions}>
          <button
            type="button"
            className={local.swatchActionBtn}
            onClick={onCopy}
            title={copy.copyLabel}
            aria-label={`${copy.copyLabel} ${swatch.hex}`}
          >
            {isCopied ? <Check size={13} /> : <Copy size={13} />}
          </button>
          <button
            type="button"
            className={local.swatchActionBtn}
            onClick={() => colorInputRef.current?.click()}
            title={copy.editSwatch}
            aria-label={`${copy.editSwatch} ${swatch.hex}`}
          >
            <Pencil size={13} />
          </button>
          <input
            ref={colorInputRef}
            type="color"
            className={local.hiddenColorInput}
            value={swatch.hex}
            onChange={(e) => onEdit(e.target.value.toUpperCase())}
            aria-label={`${copy.editSwatch} ${swatch.hex}`}
          />
          <button
            type="button"
            className={local.swatchActionBtn}
            onClick={onDuplicate}
            title={copy.duplicateSwatch}
            aria-label={`${copy.duplicateSwatch} ${swatch.hex}`}
          >
            <CopyPlus size={13} />
          </button>
          <button
            type="button"
            className={local.swatchActionBtn}
            onClick={onRemove}
            disabled={!canRemove}
            title={copy.removeSwatch}
            aria-label={`${copy.removeSwatch} ${swatch.hex}`}
          >
            <Trash2 size={13} />
          </button>
        </div>
      </div>
    </div>
  );
}

export function PaletteEditorSection({
  swatches,
  activeSwatchId,
  paletteCount,
  extractionMode,
  ignoreTransparent,
  excludeNearWhite,
  excludeNearBlack,
  hasRegion,
  canUndo,
  canRedo,
  copiedValue,
  onPaletteCountChange,
  onModeChange,
  onToggleIgnoreTransparent,
  onToggleExcludeNearWhite,
  onToggleExcludeNearBlack,
  onRegenerate,
  onUndo,
  onRedo,
  onSort,
  onReorder,
  onSelectSwatch,
  onCopyHex,
  onEditHex,
  onToggleLock,
  onDuplicate,
  onRemove,
  onAddCustom,
}: PaletteEditorSectionProps) {
  const { t } = useI18n();
  const copy = t.imageColorPicker;
  const addColorInputRef = useRef<HTMLInputElement | null>(null);

  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 5 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates })
  );

  const handleDragEnd = (event: DragEndEvent) => {
    const { active, over } = event;
    if (!over || active.id === over.id) return;
    const oldIndex = swatches.findIndex((s) => s.id === active.id);
    const newIndex = swatches.findIndex((s) => s.id === over.id);
    if (oldIndex !== -1 && newIndex !== -1) {
      onReorder(arrayMove(swatches, oldIndex, newIndex));
    }
  };

  return (
    <section className={local.card} aria-label={copy.extractedPalette}>
      <div className={local.cardHeader}>
        <h2 className={local.cardTitle}>
          <Palette size={17} />
          {copy.extractedPalette}
          {hasRegion && <span className={local.metaBadge}>{copy.regionActive}</span>}
        </h2>
        <div className={local.toolbar}>
          <button
            type="button"
            className={local.iconBtn}
            onClick={onUndo}
            disabled={!canUndo}
            title={copy.undo}
            aria-label={copy.undo}
          >
            <Undo2 size={14} />
          </button>
          <button
            type="button"
            className={local.iconBtn}
            onClick={onRedo}
            disabled={!canRedo}
            title={copy.redo}
            aria-label={copy.redo}
          >
            <Redo2 size={14} />
          </button>
          <button
            type="button"
            className={local.iconBtn}
            onClick={() => addColorInputRef.current?.click()}
            title={copy.addCustomColor}
          >
            <Plus size={14} />
            {copy.addCustomColor}
          </button>
          <input
            ref={addColorInputRef}
            type="color"
            className={local.hiddenColorInput}
            defaultValue={BRAND_COLORS.orange}
            onChange={(e) => onAddCustom(e.target.value.toUpperCase())}
            aria-label={copy.addCustomColor}
          />
          <ActionButton type="button" variant="primary" onClick={onRegenerate}>
            <RefreshCw size={14} />
            {copy.regenerate}
          </ActionButton>
        </div>
      </div>

      {/* Extraction Controls */}
      <div className={local.paletteControls}>
        <div className={local.controlGroup}>
          <label
            style={{
              display: "flex",
              alignItems: "center",
              gap: "10px",
              fontSize: "12px",
              fontWeight: 700,
            }}
          >
            <span>
              {copy.paletteSize}: {paletteCount}
            </span>
            <RangeInput
              min={3}
              max={12}
              step={1}
              value={paletteCount}
              onChange={(e) => onPaletteCountChange(Number(e.target.value))}
              aria-label={copy.paletteSize}
              style={{ width: "120px" }}
            />
          </label>

          <CustomSelect
            value={extractionMode}
            onChange={(val) => onModeChange(val as ExtractionMode)}
            aria-label={copy.extractionMode}
            options={[
              { value: "balanced", label: copy.modeBalanced },
              { value: "dominant", label: copy.modeDominant },
              { value: "vibrant", label: copy.modeVibrant },
              { value: "muted", label: copy.modeMuted },
              { value: "light", label: copy.modeLight },
              { value: "dark", label: copy.modeDark },
            ]}
          />

          <div style={{ display: "inline-flex", alignItems: "center", gap: "6px" }}>
            <ArrowUpDown size={14} color="var(--muted)" />
            <CustomSelect
              value=""
              onChange={(val) => {
                if (val) onSort(val as SortCriteria);
              }}
              aria-label={copy.sortPalette}
              options={[
                { value: "", label: copy.sortPalette },
                { value: "dominance", label: copy.sortDominance },
                { value: "hue", label: copy.sortHue },
                { value: "brightness", label: copy.sortBrightness },
                { value: "saturation", label: copy.sortSaturation },
              ]}
            />
          </div>
        </div>

        <div className={local.controlGroup}>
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
              checked={ignoreTransparent}
              onChange={(e) => onToggleIgnoreTransparent(e.target.checked)}
            />
            <span>{copy.ignoreTransparent}</span>
          </label>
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
              checked={excludeNearWhite}
              onChange={(e) => onToggleExcludeNearWhite(e.target.checked)}
            />
            <span>{copy.excludeNearWhite}</span>
          </label>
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
              checked={excludeNearBlack}
              onChange={(e) => onToggleExcludeNearBlack(e.target.checked)}
            />
            <span>{copy.excludeNearBlack}</span>
          </label>
        </div>
      </div>

      {/* Swatch Grid */}
      <DndContext
        sensors={sensors}
        collisionDetection={closestCenter}
        onDragEnd={handleDragEnd}
      >
        <SortableContext items={swatches.map((s) => s.id)} strategy={rectSortingStrategy}>
          <div className={local.swatchGrid}>
            {swatches.map((swatch) => (
              <SortableSwatchCard
                key={swatch.id}
                swatch={swatch}
                isActive={activeSwatchId === swatch.id}
                isCopied={copiedValue === swatch.hex}
                canRemove={swatches.length > 1}
                onSelect={() => onSelectSwatch(swatch)}
                onCopy={() => onCopyHex(swatch.hex)}
                onEdit={(hex) => onEditHex(swatch.id, hex)}
                onToggleLock={() => onToggleLock(swatch.id)}
                onDuplicate={() => onDuplicate(swatch.id)}
                onRemove={() => onRemove(swatch.id)}
              />
            ))}
          </div>
        </SortableContext>
      </DndContext>
    </section>
  );
}
