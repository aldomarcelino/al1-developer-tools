"use client";

import { NumberInput } from "@/components/ui/number-input";
import fieldStyles from "@/components/ui/field-control.module.css";
import { useRef, useState } from "react";
import { ActionButton } from "@/components/ui/action-button";
import { Upload, X } from "lucide-react";
import {
  dimensions,
  fonts,
  patterns,
  shapes,
  symbols,
  validDimensions,
  type Asset,
  type Brand,
  type Element,
  type Project,
  type Slide,
  type Theme,
} from "../lib/project";
import { importImage } from "../lib/assets";
import type { BrandKit } from "../lib/storage";
import { palettes } from "../lib/templates";
import { Check, Choice, Entry, Field, Slider, options } from "./fields";
import type { Dictionary } from "@/lib/i18n/dictionaries";
import styles from "../studio.module.css";

type Labels = Dictionary["linkedinCarousel"];

export function ImageInput({
  label,
  value,
  labels,
  onChange,
  onError,
}: {
  label: string;
  value: Asset | null;
  labels: Labels;
  onChange: (value: Asset | null) => void;
  onError: (value: string) => void;
}) {
  const file = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);
  async function open(source: File) {
    setBusy(true);
    try {
      onChange(await importImage(source));
    } catch {
      onError(labels.imageError);
    } finally {
      setBusy(false);
    }
  }
  return (
    <div className={styles.imageField}>
      {value && (
        <div
          className={styles.imageSwatch}
          style={{ backgroundImage: `url("${value.data}")` }}
          aria-hidden="true"
        />
      )}
      <div>
        <strong>{label}</strong>
        <p className={styles.hint}>
          {value ? `${value.width} × ${value.height} px` : "PNG · JPG · WebP"}
        </p>
      </div>
      <div className={styles.miniActions}>
        <input
          ref={file}
          type="file"
          accept="image/png,image/jpeg,image/webp"
          aria-label={label}
          hidden
          onChange={(event) => {
            const source = event.target.files?.[0];
            event.target.value = "";
            if (source) void open(source);
          }}
        />
        <ActionButton
          iconOnly
          size="sm"
          loading={busy}
          aria-label={`${labels.addImage} · ${label}`}
          onClick={() => file.current?.click()}
        >
          <Upload size={16} aria-hidden="true" />
        </ActionButton>
        {value && (
          <ActionButton
            iconOnly
            size="sm"
            aria-label={`${labels.removeImage} · ${label}`}
            onClick={() => onChange(null)}
          >
            <X size={16} aria-hidden="true" />
          </ActionButton>
        )}
      </div>
    </div>
  );
}
const colorKeys = [
  "background",
  "text",
  "primary",
  "secondary",
  "accent",
  "border",
] as const;

function ThemeFields({
  theme,
  labels,
  onChange,
  compact = false,
}: {
  theme: Theme;
  labels: Labels;
  onChange: (update: Partial<Theme>) => void;
  compact?: boolean;
}) {
  const names = {
    background: labels.background,
    text: labels.textColor,
    primary: labels.primary,
    secondary: labels.secondary,
    accent: labels.accent,
    border: labels.border,
  };
  return (
    <div className={styles.stack}>
      <div className={styles.colorGrid}>
        {(compact ? colorKeys.slice(0, 2) : colorKeys).map((key) => (
          <Field key={key} label={names[key]}>
            <input
              type="color"
              value={theme[key]}
              onChange={(event) => onChange({ [key]: event.target.value })}
            />
          </Field>
        ))}
      </div>
      <Choice
        label={labels.titleFont}
        value={theme.font}
        options={options(fonts)}
        onChange={(font) => onChange({ font })}
      />
      <Choice
        label={labels.bodyFont}
        value={theme.bodyFont}
        options={options(fonts)}
        onChange={(bodyFont) => onChange({ bodyFont })}
      />
      <Slider
        label={labels.scale}
        value={theme.scale}
        min={65}
        max={155}
        onChange={(scale) => onChange({ scale })}
      />
      <Slider
        label={labels.lineHeight}
        value={theme.lineHeight}
        min={100}
        max={170}
        onChange={(lineHeight) => onChange({ lineHeight })}
      />
      <Slider
        label={labels.tracking}
        value={theme.tracking}
        min={-4}
        max={12}
        onChange={(tracking) => onChange({ tracking })}
      />
      {!compact && (
        <>
          <Slider
            label={labels.margin}
            value={theme.spacing}
            min={4}
            max={18}
            onChange={(spacing) => onChange({ spacing })}
          />
          <Slider
            label={labels.radius}
            value={theme.radius}
            min={0}
            max={90}
            onChange={(radius) => onChange({ radius })}
          />
          <Slider
            label={labels.stroke}
            value={theme.stroke}
            min={0}
            max={12}
            onChange={(stroke) => onChange({ stroke })}
          />
          <Choice
            label={labels.pattern}
            value={theme.pattern}
            options={options(patterns)}
            onChange={(pattern) => onChange({ pattern })}
          />
        </>
      )}
    </div>
  );
}

export function DesignPanel({
  project,
  slide,
  labels,
  selected,
  multiple,
  kits,
  onProject,
  onField,
  onOverride,
  onElement,
  onAdd,
  onDuplicate,
  onDelete,
  onLayer,
  onError,
  onTemplate,
  onReset,
  onSaveKit,
  onDeleteKit,
}: {
  project: Project;
  slide: Slide;
  labels: Labels;
  selected: Element | undefined;
  multiple: number;
  kits: BrandKit[];
  onProject: (patch: Partial<Project>, key?: string) => void;
  onField: <K extends keyof Slide>(key: K, value: Slide[K]) => void;
  onOverride: (patch: Partial<Theme>, bulk: boolean, reset?: boolean) => void;
  onElement: (patch: Partial<Element>) => void;
  onAdd: (type: Element["type"]) => void;
  onDuplicate: () => void;
  onDelete: () => void;
  onLayer: (direction: number) => void;
  onError: (value: string) => void;
  onTemplate: () => void;
  onReset: () => void;
  onSaveKit: (name: string) => void;
  onDeleteKit: (id: string) => void;
}) {
  const [kitName, setKitName] = useState("");
  const [kitId, setKitId] = useState("");
  const [bulk, setBulk] = useState(false);
  const [custom, setCustom] = useState(false);
  const [w, setW] = useState(String(project.width));
  const [h, setH] = useState(String(project.height));
  const preset = dimensions.find(
    (size) => size.width === project.width && size.height === project.height
  );
  const brandField = <K extends keyof Brand>(key: K, value: Brand[K]) =>
    onProject({ brand: { ...project.brand, [key]: value } }, `brand.${key}`);

  return (
    <div className={styles.stack}>
      <details className={styles.disclosure} open>
        <summary>{labels.overrides}</summary>
        <div className={styles.stack}>
          <Choice
            label={labels.alignment}
            value={slide.align}
            options={options(["left", "center", "right"] as const)}
            onChange={(value) => onField("align", value)}
          />
          {multiple > 1 && (
            <Check
              label={`${labels.exportSelected} (${multiple})`}
              checked={bulk}
              onChange={setBulk}
            />
          )}
          <ThemeFields
            compact
            theme={{ ...project.theme, ...slide.override }}
            labels={labels}
            onChange={(patch) => onOverride(patch, bulk)}
          />
          <ActionButton size="sm" onClick={() => onOverride({}, bulk, true)}>
            {labels.resetOverride}
          </ActionButton>
          <Check
            label={labels.hideFooter}
            checked={slide.hideFooter}
            onChange={(value) => onField("hideFooter", value)}
          />
        </div>
      </details>
      <details className={styles.disclosure}>
        <summary>{labels.image}</summary>
        <div className={styles.stack}>
          <ImageInput
            label={labels.image}
            labels={labels}
            value={slide.image}
            onChange={(value) => onField("image", value)}
            onError={onError}
          />
          <ImageInput
            label={labels.secondImage}
            labels={labels}
            value={slide.secondImage}
            onChange={(value) => onField("secondImage", value)}
            onError={onError}
          />
          {(slide.image || slide.secondImage) && (
            <>
              <Choice
                label={labels.imagePosition}
                value={slide.imagePosition}
                options={options(["bottom", "side", "full"] as const)}
                onChange={(value) => onField("imagePosition", value)}
              />
              <Slider
                label={labels.cropX}
                value={slide.cropX}
                min={0}
                max={100}
                onChange={(value) => onField("cropX", value)}
              />
              <Slider
                label={labels.cropY}
                value={slide.cropY}
                min={0}
                max={100}
                onChange={(value) => onField("cropY", value)}
              />
              <Slider
                label={labels.opacity}
                value={slide.imageOpacity}
                min={0}
                max={100}
                onChange={(value) => onField("imageOpacity", value)}
              />
              <Slider
                label={labels.imageRadius}
                value={slide.imageRadius}
                min={0}
                max={90}
                onChange={(value) => onField("imageRadius", value)}
              />
            </>
          )}
        </div>
      </details>
      <details className={styles.disclosure}>
        <summary>{labels.elements}</summary>
        <div className={styles.stack}>
          <div className={styles.miniActions}>
            {(["shape", "label", "icon", "chart"] as const).map((type) => (
              <ActionButton key={type} size="sm" onClick={() => onAdd(type)}>
                {type === "shape"
                  ? labels.addShape
                  : type === "label"
                    ? labels.addText
                    : type === "icon"
                      ? labels.addIcon
                      : labels.addChart}
              </ActionButton>
            ))}
          </div>
          {slide.elements.length > 0 && (
            <div className={styles.elementList}>
              {slide.elements.map((element, index) => (
                <button
                  type="button"
                  key={element.id}
                  aria-pressed={selected?.id === element.id}
                  onClick={() => onElement({ id: element.id })}
                >
                  {index + 1} · {element.type}
                </button>
              ))}
            </div>
          )}
          {selected && (
            <>
              <Check
                label={labels.lock}
                checked={selected.locked}
                onChange={(locked) => onElement({ locked })}
              />
              <fieldset className={styles.fieldset} disabled={selected.locked}>
                {selected.type === "shape" && (
                  <Choice
                    label={labels.addShape}
                    value={selected.shape}
                    options={options(shapes)}
                    onChange={(shape) => onElement({ shape })}
                  />
                )}
                {selected.type === "label" && (
                  <>
                    <Entry
                      label={labels.elementText}
                      value={selected.value}
                      maxLength={1000}
                      onChange={(value) => onElement({ value })}
                    />
                    <Choice
                      label={labels.bodyFont}
                      value={selected.font}
                      options={options(fonts)}
                      onChange={(font) => onElement({ font })}
                    />
                  </>
                )}
                {selected.type === "icon" && (
                  <Choice
                    label={labels.addIcon}
                    value={selected.icon}
                    options={options(symbols)}
                    onChange={(icon) => onElement({ icon })}
                  />
                )}
                {selected.type === "chart" && (
                  <>
                    <Choice
                      label={labels.addChart}
                      value={selected.chart}
                      options={options(["bar", "line", "donut", "progress"] as const)}
                      onChange={(chart) => onElement({ chart })}
                    />
                    <Entry
                      label={labels.data}
                      value={selected.value}
                      maxLength={500}
                      onChange={(value) => onElement({ value })}
                    />
                  </>
                )}
                <Field label={labels.color}>
                  <input
                    type="color"
                    value={selected.color}
                    onChange={(event) => onElement({ color: event.target.value })}
                  />
                </Field>
                {(
                  [
                    {
                      key: "x",
                      name: "X (%)",
                      min: 0,
                      max: Math.floor(100 - selected.width),
                    },
                    {
                      key: "y",
                      name: "Y (%)",
                      min: 0,
                      max: Math.floor(100 - selected.height),
                    },
                    {
                      key: "width",
                      name: labels.width,
                      min: 2,
                      max: Math.max(2, Math.floor(100 - selected.x)),
                    },
                    {
                      key: "height",
                      name: labels.height,
                      min: 2,
                      max: Math.max(2, Math.floor(100 - selected.y)),
                    },
                    { key: "rotation", name: labels.rotation, min: -180, max: 180 },
                    { key: "opacity", name: labels.opacity, min: 0, max: 100 },
                  ] as const
                ).map(({ key, name, min, max }) => (
                  <Slider
                    key={key}
                    label={name}
                    value={selected[key]}
                    min={min}
                    max={max}
                    onChange={(value) => onElement({ [key]: value })}
                  />
                ))}
                <div className={styles.miniActions}>
                  <ActionButton size="sm" onClick={() => onLayer(1)}>
                    {labels.layerForward}
                  </ActionButton>
                  <ActionButton size="sm" onClick={() => onLayer(-1)}>
                    {labels.layerBack}
                  </ActionButton>
                  <ActionButton size="sm" onClick={onDuplicate}>
                    {labels.duplicateElement}
                  </ActionButton>
                  <ActionButton size="sm" variant="danger" onClick={onDelete}>
                    {labels.removeElement}
                  </ActionButton>
                </div>
              </fieldset>
            </>
          )}
        </div>
      </details>
      <details className={styles.disclosure}>
        <summary>{labels.theme}</summary>
        <div className={styles.stack}>
          <ActionButton onClick={onTemplate}>{labels.templates}</ActionButton>
          <div className={styles.swatches}>
            {palettes.map(({ id, name, theme }) => (
              <button
                key={id}
                type="button"
                title={name}
                aria-label={name}
                onClick={() =>
                  onProject({
                    theme: {
                      ...project.theme,
                      background: theme.background,
                      text: theme.text,
                      primary: theme.primary,
                      secondary: theme.secondary,
                      accent: theme.accent,
                      border: theme.border,
                    },
                  })
                }
                style={{
                  background: `linear-gradient(135deg,${theme.background} 50%,${theme.accent} 50%)`,
                }}
              />
            ))}
          </div>
          <ThemeFields
            theme={project.theme}
            labels={labels}
            onChange={(patch) =>
              onProject(
                { theme: { ...project.theme, ...patch } },
                `theme.${Object.keys(patch)[0]}`
              )
            }
          />
          <ActionButton size="sm" onClick={onReset}>
            {labels.resetTheme}
          </ActionButton>
        </div>
      </details>
      <details className={styles.disclosure}>
        <summary>{labels.brand}</summary>
        <div className={styles.stack}>
          {(
            [
              { key: "name", label: labels.brandName },
              { key: "author", label: labels.author },
              { key: "role", label: labels.role },
              { key: "handle", label: labels.handle },
              { key: "site", label: labels.site },
            ] as const
          ).map(({ key, label }) => (
            <Entry
              key={key}
              label={label}
              value={project.brand[key]}
              maxLength={120}
              onChange={(value) => brandField(key, value)}
            />
          ))}
          <ImageInput
            label={labels.photo}
            labels={labels}
            value={project.brand.photo}
            onChange={(value) => brandField("photo", value)}
            onError={onError}
          />
          <ImageInput
            label={labels.logo}
            labels={labels}
            value={project.brand.logo}
            onChange={(value) => brandField("logo", value)}
            onError={onError}
          />
          <Check
            label={labels.footer}
            checked={project.brand.footer}
            onChange={(value) => brandField("footer", value)}
          />
          <Check
            label={labels.number}
            checked={project.brand.numbers}
            onChange={(value) => brandField("numbers", value)}
          />
          <Check
            label={labels.progressBar}
            checked={project.brand.progress}
            onChange={(value) => brandField("progress", value)}
          />
          <Entry
            label={labels.kitName}
            value={kitName}
            maxLength={80}
            onChange={setKitName}
          />
          <ActionButton
            size="sm"
            disabled={!kitName.trim()}
            onClick={() => onSaveKit(kitName.trim())}
          >
            {labels.saveKit}
          </ActionButton>
          {kits.length > 0 && (
            <>
              <Choice
                label={labels.applyKit}
                value={kitId}
                options={[
                  { value: "", label: labels.brand },
                  ...kits.map(({ id, name }) => ({ value: id, label: name })),
                ]}
                onChange={setKitId}
              />
              <div className={styles.miniActions}>
                <ActionButton
                  size="sm"
                  disabled={!kitId}
                  onClick={() => {
                    const kit = kits.find(({ id }) => id === kitId);
                    if (kit) onProject({ brand: kit.brand, theme: kit.theme });
                  }}
                >
                  {labels.applyKit}
                </ActionButton>
                <ActionButton
                  size="sm"
                  disabled={!kitId}
                  onClick={() => {
                    if (kitId) onDeleteKit(kitId);
                    setKitId("");
                  }}
                >
                  {labels.removeKit}
                </ActionButton>
              </div>
            </>
          )}
        </div>
      </details>
      <details className={styles.disclosure}>
        <summary>{labels.projectSettings}</summary>
        <div className={styles.stack}>
          <Entry
            label={labels.coverTitle}
            value={project.title}
            onChange={(title) => onProject({ title }, "title")}
          />
          <Choice
            label={labels.language}
            value={project.language}
            options={[
              { value: "en", label: "English" },
              { value: "id", label: "Bahasa Indonesia" },
            ]}
            onChange={(language) => onProject({ language })}
          />
          <Choice
            label={labels.dimensions}
            value={custom ? "custom" : (preset?.label ?? "custom")}
            options={[
              ...dimensions.map((size) => ({
                value: size.label,
                label: `${size.label} · ${size.width} × ${size.height}${size.label === "4:5" ? " ★" : ""}`,
              })),
              { value: "custom", label: labels.custom },
            ]}
            onChange={(value) => {
              const size = dimensions.find((entry) => entry.label === value);
              if (size) {
                setCustom(false);
                setW(String(size.width));
                setH(String(size.height));
                onProject({ width: size.width, height: size.height });
              } else {
                setCustom(true);
                setW(String(project.width));
                setH(String(project.height));
              }
            }}
          />
          {(custom || !preset) && (
            <>
              <div className={styles.pair}>
                <Field label={labels.width}>
                  <NumberInput
                    min={480}
                    max={2400}
                    value={w}
                    className={fieldStyles.control}
                    data-field-variant="compact"
                    onChange={(event) => setW(event.target.value)}
                  />
                </Field>
                <Field label={labels.height}>
                  <NumberInput
                    min={480}
                    max={2400}
                    value={h}
                    className={fieldStyles.control}
                    data-field-variant="compact"
                    onChange={(event) => setH(event.target.value)}
                  />
                </Field>
              </div>
              <ActionButton
                onClick={() => {
                  if (validDimensions(Number(w), Number(h)))
                    onProject({ width: Number(w), height: Number(h) });
                  else onError(labels.sizeInvalid);
                }}
              >
                {labels.applySize}
              </ActionButton>
            </>
          )}
          <p className={styles.hint}>{labels.dimensionHint}</p>
        </div>
      </details>
    </div>
  );
}
