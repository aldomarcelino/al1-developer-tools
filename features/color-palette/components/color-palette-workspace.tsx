"use client";

import { useEffect, useRef, useState } from "react";
import {
  ArrowLeft,
  ArrowRight,
  Blend,
  ChevronDown,
  SlidersHorizontal,
  Check,
  CodeXml,
  Copy,
  LayoutDashboard,
  Lock,
  LockOpen,
  PanelTop,
  PencilLine,
  Pipette,
  SwatchBook,
} from "lucide-react";
import { ActionButton } from "@/components/ui/action-button";
import { TextField } from "@/components/ui/text-field";
import { CustomSelect } from "@/components/ui/custom-select";
import { SegmentedTabs } from "@/components/ui/segmented-tabs";
import { colorFormats, getTintsAndShades, parseColor } from "@/lib/color";
import { useI18n } from "@/lib/i18n/context";
import {
  grayscalePalette,
  initialPalette,
  matchPrimaryColor,
  normalizeColor,
  paletteMoods,
  palettesByMood,
  paletteRoles,
  readableInk,
  type Palette,
  type Mood,
  type PaletteRole,
} from "../lib/palette";
import { ColorPalettePreview, type PaletteView } from "./color-palette-preview";
import s from "../styles.module.css";

export type PaletteLabels = ReturnType<
  typeof useI18n
>["t"]["colorTools"]["paletteRecommendation"];
type ColorFormat = keyof ReturnType<typeof colorFormats>;
type EditorMode = "manual" | "automatic";
type CopyTarget = PaletteRole | "palette" | "css" | "preview-css";
type CopyStatus = { target: CopyTarget; ok: boolean } | null;

export function ColorPaletteWorkspace() {
  const { t } = useI18n();
  const labels = t.colorTools.paletteRecommendation;
  const [mode, setMode] = useState<EditorMode>("manual");
  const [view, setView] = useState<PaletteView>("website");
  const [palette, setPalette] = useState(initialPalette);
  const [drafts, setDrafts] = useState<Partial<Record<PaletteRole, string>>>({});
  const [locked, setLocked] = useState<Partial<Record<PaletteRole, boolean>>>({});
  const [mood, setMood] = useState<Mood>("vibrant");
  const [expanded, setExpanded] = useState(false);
  const toggle = useRef<HTMLButtonElement>(null);
  const [focusRequest, setFocusRequest] = useState<{ role?: PaletteRole } | null>(null);
  useEffect(() => {
    if (!focusRequest) return;
    if (focusRequest.role) {
      document.getElementById(`palette-color-${focusRequest.role}`)?.focus();
    } else {
      toggle.current?.focus();
    }
  }, [focusRequest]);

  function openEditor(nextMode: EditorMode, role?: PaletteRole) {
    setMode(nextMode);
    setExpanded(true);
    setFocusRequest({ role });
  }

  function changeView(nextView: PaletteView) {
    if (nextView === view) return;
    setView(nextView);
    window.scrollTo({ top: 0, behavior: "instant" });
  }
  const [presetIndexes, setPresetIndexes] = useState<Partial<Record<Mood, number>>>({});
  const presets = palettesByMood[mood];
  const [format, setFormat] = useState<ColorFormat>("hex");
  const [status, setStatus] = useState<CopyStatus>(null);
  const invalidRoles = paletteRoles.filter((role) => {
    const draft = drafts[role];
    return draft !== undefined && normalizeColor(draft) === null;
  });
  const hasInvalid = invalidRoles.length > 0;
  const hasUnlocked = paletteRoles.some((role) => !locked[role]);
  const canMatchPrimary =
    !invalidRoles.includes("primary") &&
    paletteRoles.some((role) => role !== "primary" && !locked[role]);
  const presetIndex = presetIndexes[mood];
  const currentPreset = presetIndex === undefined ? undefined : presets[presetIndex];
  const showPosition =
    hasUnlocked &&
    currentPreset !== undefined &&
    paletteRoles.every((role) => locked[role] || palette[role] === currentPreset[role]);
  const presetCount = labels.presetCount.replace("{count}", String(presets.length));

  function editColor(role: PaletteRole, value: string) {
    const hex = normalizeColor(value);
    setDrafts((current) => ({ ...current, [role]: value }));
    if (hex) setPalette((current) => ({ ...current, [role]: hex }));
    setStatus(null);
  }

  function commitColor(role: PaletteRole) {
    if (!invalidRoles.includes(role)) {
      setDrafts((current) => ({ ...current, [role]: undefined }));
    }
  }

  function applyPalette(next: Palette) {
    setPalette((current) => {
      const result = { ...next };
      for (const role of paletteRoles) {
        if (locked[role]) result[role] = current[role];
      }
      return result;
    });
    setDrafts((current) => {
      const result = { ...current };
      for (const role of paletteRoles) {
        if (!locked[role]) delete result[role];
      }
      return result;
    });
    setStatus(null);
  }

  function stepPreset(direction: 1 | -1) {
    const current = presetIndex ?? (direction === 1 ? -1 : 0);
    const next = (current + direction + presets.length) % presets.length;
    setPresetIndexes((indexes) => ({ ...indexes, [mood]: next }));
    applyPalette(presets[next]);
  }

  async function copy(target: CopyTarget, value: string) {
    try {
      await navigator.clipboard.writeText(value);
      setStatus({ target, ok: true });
    } catch {
      setStatus({ target, ok: false });
    }
  }

  const formatted = (role: PaletteRole) =>
    colorFormats(parseColor(palette[role]))[format];
  const css = (() => {
    const variables = paletteRoles.map(
      (role) => `  --color-${role}: ${formatted(role)};`
    );
    for (const role of ["primary", "accent"] as const) {
      const ink = colorFormats(parseColor(readableInk(palette[role])))[format];
      variables.push(`  --color-on-${role}: ${ink};`);
    }
    return [":root {", ...variables, "}"].join("\n");
  })();

  return (
    <div className={`workspace-page page-width ${s.shell}`}>
      <ColorPalettePreview
        view={view}
        palette={palette}
        labels={labels}
        locked={locked}
        onEdit={(role) => openEditor("manual", role)}
        onRecommend={() => openEditor("automatic")}
        cssPreview={css}
        copyDisabled={hasInvalid}
        onCopyCss={() => void copy("preview-css", css)}
        copyMessage={
          status?.target === "preview-css"
            ? status.ok
              ? labels.copied
              : labels.copyFailed
            : ""
        }
      />
      <div className={s.dock} data-expanded={expanded}>
        <div className={s.dockBar}>
          <SegmentedTabs
            value={view}
            onChange={changeView}
            ariaLabel={labels.previewType}
            idPrefix="palette-view"
            size="sm"
            mobileSize="xs"
            options={[
              {
                value: "website",
                label: (
                  <>
                    <PanelTop size={16} aria-hidden="true" /> {labels.previewWebsite}
                  </>
                ),
              },
              {
                value: "dashboard",
                label: (
                  <>
                    <LayoutDashboard size={16} aria-hidden="true" />{" "}
                    {labels.previewDashboard}
                  </>
                ),
              },
            ]}
          />
          <button
            ref={toggle}
            className={s.dockToggle}
            type="button"
            aria-label={expanded ? labels.minimizeEditor : labels.openEditor}
            aria-expanded={expanded}
            aria-controls="palette-editor"
            onClick={() => setExpanded((current) => !current)}
          >
            <SlidersHorizontal size={17} aria-hidden="true" />
            <span className={s.dockFullLabel}>
              {expanded ? labels.minimizeEditor : labels.openEditor}
            </span>
            <span className={s.dockShortLabel}>
              {expanded ? labels.closeShort : labels.editShort}
            </span>
            <span className={s.dockSwatches} aria-hidden="true">
              {paletteRoles.slice(0, 5).map((role) => (
                <i key={role} style={{ backgroundColor: palette[role] }} />
              ))}
            </span>
            <ChevronDown className={s.dockChevron} size={17} aria-hidden="true" />
          </button>
        </div>
        <div
          id="palette-editor"
          role="region"
          aria-label={labels.collection}
          className={s.editorBody}
          hidden={!expanded}
          onKeyDown={(event) => {
            if (event.key === "Escape" && !event.defaultPrevented) {
              toggle.current?.focus();
              setExpanded(false);
            }
          }}
        >
          <SegmentedTabs
            value={mode}
            onChange={setMode}
            ariaLabel={labels.mode}
            idPrefix="palette-mode"
            size="sm"
            options={[
              {
                value: "manual",
                label: (
                  <>
                    <PencilLine size={15} aria-hidden="true" /> {labels.manual}
                  </>
                ),
              },
              {
                value: "automatic",
                label: (
                  <>
                    <SwatchBook size={15} aria-hidden="true" /> {labels.automatic}
                  </>
                ),
              },
            ]}
          />
          <div
            id={`palette-mode-panel-${mode === "automatic" ? "manual" : "automatic"}`}
            role="tabpanel"
            hidden
          />
          <div
            id={`palette-mode-panel-${mode}`}
            role="tabpanel"
            aria-labelledby={`palette-mode-tab-${mode}`}
          >
            {mode === "automatic" ? (
              <div className={s.generator}>
                <div className={s.recommendationHeader}>
                  <CustomSelect
                    label={labels.mood}
                    layout="side"
                    variant="compact"
                    value={mood}
                    onChange={(value) => setMood(value as Mood)}
                    options={paletteMoods.map((value) => ({
                      value,
                      label: labels.moods[value],
                    }))}
                  />
                  <span className={s.recommendationPosition} role="status">
                    {showPosition && presetIndex !== undefined ? (
                      <>
                        <span aria-hidden="true">
                          {presetIndex + 1} / {presets.length}
                        </span>
                        <span className={s.srOnly}>
                          {labels.presetPosition
                            .replace("{current}", String(presetIndex + 1))
                            .replace("{total}", String(presets.length))}
                        </span>
                      </>
                    ) : (
                      presetCount
                    )}
                  </span>
                </div>
                <div className={s.recommendationActions}>
                  <div className={s.recommendationPager}>
                    <ActionButton
                      size="sm"
                      iconOnly
                      aria-label={labels.previousPalette}
                      onClick={() => stepPreset(-1)}
                      disabled={!hasUnlocked}
                    >
                      <ArrowLeft size={15} aria-hidden="true" />
                    </ActionButton>
                    <ActionButton
                      size="sm"
                      variant="primary"
                      onClick={() => stepPreset(1)}
                      disabled={!hasUnlocked}
                    >
                      {labels.generate} <ArrowRight size={15} aria-hidden="true" />
                    </ActionButton>
                  </div>
                  <ActionButton
                    size="sm"
                    variant="secondary"
                    onClick={() => applyPalette(matchPrimaryColor(palette.primary, mood))}
                    disabled={!canMatchPrimary}
                  >
                    <Blend size={14} aria-hidden="true" /> {labels.matchPrimary}
                  </ActionButton>
                </div>
              </div>
            ) : (
              <div className={s.manualActions}>
                <ActionButton
                  size="sm"
                  onClick={() => applyPalette(grayscalePalette(palette.primary))}
                  disabled={!hasUnlocked || invalidRoles.includes("primary")}
                >
                  <Blend size={14} aria-hidden="true" /> {labels.makeGrayscale}
                </ActionButton>
              </div>
            )}
            <ul className={s.paintCatalogue} aria-label={labels.currentPalette}>
              {paletteRoles.map((role) => {
                const id = `palette-color-${role}`;
                const name = labels.roles[role].name;
                const color = palette[role];
                const shades = getTintsAndShades(parseColor(color));
                const isInvalid = invalidRoles.includes(role);
                const lockLabel = labels.lockColor.replace("{role}", name);
                const copyLabel = labels.copyColor.replace("{role}", name);
                const copied = status?.target === role && status.ok;
                return (
                  <li className={s.paintCard} key={role}>
                    <div
                      className={s.paintSample}
                      style={{ backgroundColor: color, color: readableInk(color) }}
                    >
                      <input
                        type="color"
                        className={s.paintPicker}
                        aria-label={labels.chooseColor.replace("{role}", name)}
                        value={color}
                        onChange={(event) =>
                          editColor(role, event.target.value.toUpperCase())
                        }
                      />
                      <span className={s.paintPickerIcon} aria-hidden="true">
                        <Pipette size={16} />
                      </span>
                      <ActionButton
                        className={s.paintLock}
                        size="sm"
                        iconOnly
                        variant="ghost"
                        aria-label={lockLabel}
                        aria-pressed={!!locked[role]}
                        onClick={() =>
                          setLocked((current) => ({ ...current, [role]: !current[role] }))
                        }
                      >
                        {locked[role] ? (
                          <Lock size={15} aria-hidden="true" />
                        ) : (
                          <LockOpen size={15} aria-hidden="true" />
                        )}
                      </ActionButton>
                    </div>
                    <div className={s.paintShades} aria-hidden="true">
                      {shades.map((shade, index) => (
                        <span key={index} style={{ backgroundColor: shade }} />
                      ))}
                    </div>
                    <div className={s.paintLabel}>
                      <label htmlFor={id}>{name}</label>
                      <div className={s.paintCode}>
                        <TextField
                          id={id}
                          type="text"
                          value={drafts[role] ?? color}
                          onChange={(event) => editColor(role, event.target.value)}
                          onBlur={() => commitColor(role)}
                          error={isInvalid ? labels.invalid : null}
                          className={s.paintField}
                          variant="compact"
                          spellCheck={false}
                          mono
                        />
                        <ActionButton
                          className={s.paintCopy}
                          size="sm"
                          iconOnly
                          variant="ghost"
                          aria-label={copyLabel}
                          success={copied}
                          disabled={isInvalid}
                          onClick={() => void copy(role, formatted(role))}
                        >
                          {copied ? (
                            <Check size={15} aria-hidden="true" />
                          ) : (
                            <Copy size={15} aria-hidden="true" />
                          )}
                        </ActionButton>
                      </div>
                    </div>
                  </li>
                );
              })}
            </ul>
          </div>

          <footer className={s.export}>
            <div className={s.exportHeader}>
              <strong>{labels.exportTitle}</strong>
              <SegmentedTabs<ColorFormat>
                value={format}
                onChange={(value) => {
                  setFormat(value);
                  setStatus(null);
                }}
                ariaLabel={labels.format}
                size="xs"
                options={[
                  { value: "hex", label: "HEX" },
                  { value: "rgb", label: "RGB" },
                  { value: "hsl", label: "HSL" },
                ]}
              />
            </div>
            <div className={s.exportActions}>
              <ActionButton
                size="sm"
                disabled={hasInvalid}
                onClick={() =>
                  void copy("palette", paletteRoles.map(formatted).join("\n"))
                }
              >
                <Copy size={15} aria-hidden="true" /> {labels.copyPalette}
              </ActionButton>
              <ActionButton
                size="sm"
                variant="primary"
                disabled={hasInvalid}
                onClick={() => void copy("css", css)}
              >
                <CodeXml size={16} aria-hidden="true" /> {labels.copyCss}
              </ActionButton>
            </div>
            <p className={s.copyStatus} role="status">
              {status && status.target !== "preview-css"
                ? status.ok
                  ? labels.copied
                  : labels.copyFailed
                : ""}
            </p>
          </footer>
        </div>
      </div>
    </div>
  );
}
